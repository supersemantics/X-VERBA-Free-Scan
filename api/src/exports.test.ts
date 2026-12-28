import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BusyError, FileMaker } from './exports.js';

const soon = () => new Promise((r) => setImmediate(r));

test('a file is made once, even when many ask at the same time', async () => {
  const files = new FileMaker();
  let made = 0;
  const make = async () => { made++; await soon(); return 'report'; };
  assert.deepEqual(await Promise.all([files.get('a', make), files.get('a', make), files.get('a', make)]), ['report', 'report', 'report']);
  await files.get('a', make);
  assert.equal(made, 1);
});

test('only a few are made at once, a few wait, and the rest are told it is busy', async () => {
  const files = new FileMaker({ maxKept: 10, maxRunning: 2, maxQueued: 1 });
  let running = 0, most = 0;
  const make = async () => { most = Math.max(most, ++running); await soon(); running--; return 'x'; };
  const results = await Promise.allSettled(['a', 'b', 'c', 'd'].map((k) => files.get(k, make)));
  assert.deepEqual(results.map((r) => r.status), ['fulfilled', 'fulfilled', 'fulfilled', 'rejected']);
  assert.ok((results[3] as PromiseRejectedResult).reason instanceof BusyError);
  assert.equal(most, 2);
  assert.equal(await files.get('d', make), 'x');
});

test('a failure is not kept, and frees its place', async () => {
  const files = new FileMaker({ maxKept: 10, maxRunning: 1, maxQueued: 0 });
  await assert.rejects(files.get('a', async () => { throw new Error('no'); }));
  assert.equal(await files.get('a', async () => 'yes'), 'yes');
});

test('the oldest files go first', async () => {
  const files = new FileMaker({ maxKept: 1, maxRunning: 1, maxQueued: 0 });
  let made = 0;
  const make = async () => String(++made);
  await files.get('a', make); await files.get('b', make);
  assert.equal(await files.get('a', make), '3');
});
