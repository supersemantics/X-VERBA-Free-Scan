// The whole path, with the real x-verba: copy a repository, scan it, read the report, download it.
// "GitHub" is a folder on this computer, so these tests need no network.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ScanResult } from './types.js';

const hub = mkdtempSync(join(tmpdir(), 'hub-'));
const repo = join(hub, 'acme', 'shop.git');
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

before(async () => {
  mkdirSync(join(repo, 'bots'), { recursive: true });
  writeFileSync(join(repo, 'bots', 'agent.py'), AGENT);
  writeFileSync(join(repo, 'README.md'), 'shop');
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf-8' });
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-q', '-m', 'first');
  commit = git('rev-parse', 'HEAD').trim();
  Object.assign(process.env, {
    PORT: '0', SCAN_RATE_MAX: '100',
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

const scan = (repo_url: string) => fetch(`${base}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ repo_url }) });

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
