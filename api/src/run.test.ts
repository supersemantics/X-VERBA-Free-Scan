import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RunError, run, type Stopped } from './run.js';

const node = (code: string, opts: Partial<Parameters<typeof run>[2]> = {}, ...args: string[]) => run(process.execPath, ['-e', code, ...args], { timeout: 20_000, ...opts });
const stoppedBy = (why: Stopped) => (err: unknown) => err instanceof RunError && err.stopped === why;
const FOREVER = 'setInterval(() => {}, 1000)';

test('gives back what was printed, or why it failed', async () => {
  assert.equal(await node('process.stdout.write("héllo")'), 'héllo');
  await assert.rejects(node('console.error("no such thing"); process.exit(3)'), (err) => err instanceof RunError && err.code === 3 && /no such thing/.test(err.stderr) && !err.stopped);
  await assert.rejects(run('no-such-program', [], { timeout: 1000 }), (err) => err instanceof RunError && err.code === 'ENOENT');
});

test('stops when it takes too long, prints too much, or gets too big', async () => {
  await Promise.all([
    assert.rejects(node(FOREVER, { timeout: 300 }), stoppedBy('timeout')),
    assert.rejects(node('setInterval(() => process.stdout.write("x".repeat(10000)), 1)', { maxOutput: 50_000 }), stoppedBy('too_big')),
    assert.rejects(node(FOREVER, { tooBig: async () => true }), stoppedBy('too_big')),
  ]);
});

test('when the visitor leaves, the program and the helpers it started all stop', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'run-'));
  const beats = join(dir, 'beats');
  const helper = `setInterval(() => require('fs').appendFileSync(process.argv[1], '.'), 20)`;
  const parent = `require('child_process').spawn(process.execPath, ['-e', ${JSON.stringify(helper)}, process.argv[1]], { stdio: 'ignore' }); ${FOREVER}`;
  const count = () => { try { return readFileSync(beats).length; } catch { return 0; } };
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const visitor = new AbortController();
  const running = assert.rejects(node(parent, { signal: visitor.signal }, beats), stoppedBy('left'));
  for (let i = 0; i < 200 && count() < 3; i++) await pause(50);
  assert.ok(count() >= 3, 'the helper is running');
  visitor.abort();
  await running;
  await pause(200);
  const after = count();
  await pause(300);
  assert.equal(count(), after, 'the helper has stopped too');
  await assert.rejects(node(FOREVER, { signal: visitor.signal }), stoppedBy('left'), 'nothing starts once they have gone');
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});
