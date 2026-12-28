import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Examples } from './examples.js';
import type { ScanResult } from './types.js';

const scan = (scan_id: string, actions = 3): ScanResult => ({
  scan_id, repo: 'x', repo_name: 'x', source_base: '', scan_date: '2026-12-28T00:00:00Z', scan_duration_ms: 1, app_version: '0', commit: 'abc', engine_version: '0.9.0',
  report: { report_version: '4', project: { name: 'x', frameworks: ['CrewAI'], language: 'Python', files_read: 1 }, overview: { headline: '', actions, that_matter: 1, that_matter_with_a_check_we_recognised: 0 } },
});
const examples = () => new Examples([{ slug: 'shop', title: 'Shop', blurb: '', repo: 'https://github.com/acme/shop/tree/main/bots', result: scan('ours') }]);

test('a visitor scan of an example joins its history, newest first', () => {
  const all = examples();
  all.record('github.com/Acme/shop/tree/main/bots/', scan('theirs', 4));
  all.record('https://github.com/acme/shop/tree/main/bots');
  const [shop] = all.list(() => true);
  assert.deepEqual(shop.history.map((h) => [h.by, h.finished, h.actions]), [['visitor', false, undefined], ['visitor', true, 4], ['us', true, 3]]);
  assert.equal(shop.scan_id, 'ours'); // the published report stays the one we checked
  assert.equal(shop.actions, 3);
});

test('scans of anything else are never listed', () => {
  const all = examples();
  all.record('https://github.com/acme/private-thing', scan('x'));
  all.record('https://github.com/acme/shop', scan('y'));
  all.record('nonsense');
  assert.equal(all.list(() => true)[0].history.length, 1);
});

test('the history is bounded, keeps our scan, and links only to reports we still have', () => {
  const all = examples();
  for (let i = 0; i < 50; i++) all.record('https://github.com/acme/shop/tree/main/bots', scan(`v${i}`));
  const { history } = all.list((id) => id === 'ours')[0];
  assert.equal(history.length, 21);
  assert.deepEqual(history.at(-1)!.scan_id, 'ours');
  assert.equal(history[0].scan_id, undefined);
});
