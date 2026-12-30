// The whole path, with the real x-verba: copy a repository, scan it, read the report, download it.
// "GitHub" is a folder on this computer, so these tests need no network.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ScanResult } from './types.js';

const hub = mkdtempSync(join(tmpdir(), 'hub-'));
const AGENT = `import os
from agents import Agent, function_tool

@function_tool
def delete_file(path: str):
    os.remove(path)

agent = Agent(name="Files", tools=[delete_file])
`;
let base = '';
let commit = '';
let server: import('node:http').Server;

/** Puts a project on our pretend GitHub, or a new version of one, and gives back its version. */
function publish(name: string, files: Record<string, string | Buffer>): string {
  const repo = join(hub, 'acme', `${name}.git`);
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf-8' });
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), content);
  }
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'a version');
  return git('rev-parse', 'HEAD').trim();
}

before(async () => {
  commit = publish('shop', { 'bots/agent.py': AGENT, 'README.md': 'shop' });
  publish('big-download', { 'noise.bin': randomBytes(2 * 1024 * 1024) });
  publish('big-inside', { 'zeros.bin': Buffer.alloc(3 * 1024 * 1024) }); // small to download, large once unpacked
  Object.assign(process.env, {
    PORT: '0', CLIENT_IP_HEADER: 'x-real-ip', SCAN_MAX_DOWNLOAD_MB: '1', SCAN_MAX_UNPACKED_MB: '2',
    GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.${pathToFileURL(hub).href}/.insteadOf`, GIT_CONFIG_VALUE_0: 'https://github.com/',
  });
  ({ server } = await import('./server.js'));
  if (!server.listening) await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(() => {
  server?.close();
  server?.closeAllConnections();
  rmSync(hub, { recursive: true, force: true, maxRetries: 5 });
});

let visitors = 0;
/** Each scan comes from a new visitor, unless the test names one. */
const scan = (repo_url: string, visitor = `10.0.0.${++visitors}`, signal?: AbortSignal) =>
  fetch(`${base}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Real-IP': visitor }, body: JSON.stringify({ repo_url }), signal });

test('scans a folder, and links to the exact version it read', async () => {
  const res = await scan('https://github.com/acme/shop/tree/main/bots');
  const result = (await res.json()) as ScanResult;
  assert.equal(res.status, 200, JSON.stringify(result));
  assert.equal(result.commit, commit);
  assert.equal(result.source_base, `https://github.com/acme/shop/blob/${commit}/bots`);
  assert.equal(result.report.overview.that_matter, 1);
  assert.match(result.report.overview.headline, /1 looks like it changes something/);

  assert.deepEqual(await (await fetch(`${base}/scan/${result.scan_id}`)).json(), result);
  for (const [format, starts] of [['md', '# Scan report: bots'], ['json', '{'], ['yaml', 'report_version:'], ['toml', 'report_version =']]) {
    const file = await fetch(`${base}/report/${result.scan_id}?format=${format}`);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('x-content-type-options'), 'nosniff');
    assert.ok((await file.text()).startsWith(starts), format);
  }
  assert.equal((await fetch(`${base}/report/${result.scan_id}?format=exe`)).status, 400);
});

test('lists the example reports, and each one opens', async () => {
  const list = (await (await fetch(`${base}/examples`)).json()) as { slug: string; scan_id: string; history: { by: string }[] }[];
  assert.ok(list.length >= 15);
  assert.equal(new Set(list.map((e) => e.scan_id)).size, list.length);
  for (const e of list) {
    assert.equal(e.history[0].by, 'us');
    assert.equal((await fetch(`${base}/scan/${e.scan_id}`)).status, 200, e.slug);
  }
});

test('says plainly what went wrong', async () => {
  for (const [link, status, says] of [
    ['https://example.com/a/b', 400, /GitHub repository link/],
    ['acme/nothing', 502, /scan failed|not found/i],
    ['https://github.com/acme/shop/tree/nope', 404, /nope/],
    ['https://github.com/acme/shop/tree/main/nope', 404, /Folder/],
  ] as const) {
    const res = await scan(link);
    assert.match(((await res.json()) as { error: string }).error, says);
    if (link !== 'acme/nothing') assert.equal(res.status, status);
  }
});

test('no answer shows how the server is set up', async () => {
  const bad = await fetch(`${base}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  const none = await fetch(`${base}/nothing/here`);
  assert.deepEqual([bad.status, none.status], [400, 404]);
  for (const res of [bad, none]) {
    assert.match(res.headers.get('content-type') ?? '', /json/);
    assert.deepEqual(Object.keys((await res.json()) as object), ['error']);
  }
});

test('a visitor can start one scan a minute, and is told when to try again', async () => {
  assert.equal((await scan('acme/shop', '192.0.2.1')).status, 200);
  const again = await scan('acme/shop', '192.0.2.1');
  assert.equal(again.status, 429);
  assert.match(((await again.json()) as { error: string }).error, /^You can start one scan a minute\. Try again in \d+ seconds\.$/);
  const wait = Number(again.headers.get('retry-after'));
  assert.ok(wait > 0 && wait <= 60);
});

test('the same version is not read twice, and a new version is', async () => {
  const link = 'https://github.com/acme/twice';
  const first = publish('twice', { 'agent.py': AGENT });
  const read = async () => (await (await scan(link)).json()) as ScanResult;
  const one = await read();
  const two = await read();
  assert.notEqual(one.scan_id, two.scan_id);
  assert.deepEqual([two.commit, two.source_base, two.report], [first, one.source_base, one.report]);
  assert.ok(two.scan_duration_ms < one.scan_duration_ms / 2, `${two.scan_duration_ms} ms, after ${one.scan_duration_ms} ms`);

  const second = publish('twice', { 'agent.py': AGENT.replaceAll('delete_file', 'wipe_file') });
  const three = await read();
  assert.equal(three.commit, second);
  assert.match(JSON.stringify(three.report), /wipe_file/);
  assert.doesNotMatch(JSON.stringify(three.report), /delete_file/);
});

test('a project that is too large is refused, by its download or by what is inside', async () => {
  for (const name of ['big-download', 'big-inside']) {
    const res = await scan(`acme/${name}`);
    assert.equal(res.status, 413, name);
    assert.match(((await res.json()) as { error: string }).error, /too large for Free Scan/);
  }
});

test('leaving during a scan stops it and frees the place', async () => {
  publish('slow', { 'agent.py': AGENT });
  const running = async () => ((await (await fetch(`${base}/health`)).json()) as { scans: { running: number; queued: number } }).scans;
  const window = new AbortController();
  const left = assert.rejects(scan('acme/slow', undefined, window.signal));
  while ((await running()).running === 0) await new Promise((r) => setTimeout(r, 5));
  window.abort();
  await left;
  for (let i = 0; i < 100 && (await running()).running > 0; i++) await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(await running(), { running: 0, queued: 0 });
});

test('other websites are not given permission to call us', async () => {
  const res = await fetch(`${base}/scan`, { method: 'OPTIONS', headers: { Origin: 'https://example.com', 'Access-Control-Request-Method': 'POST' } });
  assert.equal(res.headers.get('access-control-allow-origin'), null);
  assert.equal((await fetch(`${base}/health`, { headers: { Origin: 'https://example.com' } })).headers.get('access-control-allow-origin'), null);
});
