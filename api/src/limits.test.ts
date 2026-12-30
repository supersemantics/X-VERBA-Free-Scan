import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, ScanLimiter, addressOf, networkOf } from './limits.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const roomy = { perIpWindowMs: MINUTE, perIpMax: 1000, perIpDailyMax: 1000, siteHourlyMax: 1000, maxConcurrent: 1000, maxQueued: 1000 };

/** A limiter with its own clock, and a scan that starts and finishes at once. */
function setUp(opts: Partial<typeof roomy>) {
  const clock = { now: 0 };
  const limiter = new ScanLimiter({ ...roomy, ...opts }, () => clock.now);
  const scan = (ip = '1.1.1.1') => {
    const a = limiter.admit(ip);
    if (a.ok) a.release();
    return a.ok ? 'ok' : a;
  };
  return { clock, limiter, scan };
}

test('the site starts with one scan a minute and 30 a day for each visitor', () => {
  assert.deepEqual([LIMITS.perIpMax, LIMITS.perIpWindowMs, LIMITS.perIpDailyMax], [1, MINUTE, 30]);
  const { clock, scan } = setUp(LIMITS);
  let started = 0;
  for (; clock.now < 24 * HOUR; clock.now += 10_000) if (scan() === 'ok') started++;
  assert.equal(started, 30, 'someone who tries every 10 seconds all day');
});

test('one scan a minute, and it says how long to wait', () => {
  const { clock, scan } = setUp({ perIpMax: 1 });
  assert.equal(scan(), 'ok');
  clock.now = 18_000;
  assert.deepEqual(scan(), { ok: false, status: 429, retryAfterSec: 42, message: 'You can start one scan a minute. Try again in 42 seconds.' });
  assert.equal(scan('2.2.2.2'), 'ok', 'another visitor is not held up');
  clock.now = MINUTE;
  assert.equal(scan(), 'ok');
});

test('the daily limit counts the last 24 hours, and points to the CLI', () => {
  const { clock, scan } = setUp({ perIpDailyMax: 3 });
  for (const hour of [0, 1, 2]) {
    clock.now = hour * HOUR;
    assert.equal(scan(), 'ok');
  }
  clock.now = 19 * HOUR;
  const no = scan();
  assert.ok(no !== 'ok' && no.status === 429 && no.retryAfterSec === 5 * 3600);
  assert.match(no.message, /3 free scans for today\. Try again in about 5 hours, or run the x-verba CLI/);
  clock.now = 24 * HOUR;
  assert.equal(scan(), 'ok');
  assert.notEqual(scan(), 'ok');
});

test('a refused scan does not count', () => {
  const { clock, scan } = setUp({ perIpMax: 1, perIpDailyMax: 2 });
  assert.equal(scan(), 'ok');
  for (let i = 0; i < 50; i++) assert.notEqual(scan(), 'ok');
  clock.now = MINUTE;
  assert.equal(scan(), 'ok');
});

test('many visitors together have an hourly limit', () => {
  const { clock, scan } = setUp({ siteHourlyMax: 5 });
  for (let i = 0; i < 5; i++) assert.equal(scan(`10.0.0.${i}`), 'ok');
  clock.now = 50 * MINUTE;
  const no = scan('10.0.0.99');
  assert.ok(no !== 'ok' && no.status === 503 && no.retryAfterSec === 600);
  assert.match(no.message, /about 10 minutes/);
  clock.now = HOUR;
  assert.equal(scan('10.0.0.99'), 'ok');
});

test('one scan at a time for each visitor', () => {
  const { limiter, scan } = setUp({});
  const a = limiter.admit('1.1.1.1');
  const no = scan();
  assert.ok(a.ok && no !== 'ok' && no.status === 429);
  a.release();
  assert.equal(scan(), 'ok');
});

test('a few scans at once for the whole site, a short queue, then "busy"', async () => {
  const { limiter } = setUp({ maxConcurrent: 1, maxQueued: 1 });
  const a = limiter.admit('a');
  const b = limiter.admit('b');
  const c = limiter.admit('c');
  assert.ok(a.ok && b.ok);
  assert.ok(!c.ok && c.status === 503);
  let bStarted = false;
  void b.wait.then(() => { bStarted = true; });
  await new Promise((r) => setImmediate(r));
  assert.equal(bStarted, false);
  a.release();
  a.release(); // a second time changes nothing
  await new Promise((r) => setImmediate(r));
  assert.equal(bStarted, true);
  assert.deepEqual(limiter.stats, { running: 1, queued: 0 });
});

test('someone who leaves the queue gives up their place, and nobody else loses theirs', async () => {
  const { limiter } = setUp({ maxConcurrent: 1, maxQueued: 2 });
  const [a, b, c] = ['a', 'b', 'c'].map((ip) => limiter.admit(ip));
  assert.ok(a.ok && b.ok && c.ok);
  b.release();
  assert.deepEqual(limiter.stats, { running: 1, queued: 1 });
  let cStarted = false;
  void c.wait.then(() => { cStarted = true; });
  a.release();
  await new Promise((r) => setImmediate(r));
  assert.equal(cStarted, true);
  c.release();
  assert.deepEqual(limiter.stats, { running: 0, queued: 0 });
});

test('visitors are forgotten after a day', () => {
  const { clock, limiter, scan } = setUp({});
  scan('a');
  clock.now = 23 * HOUR;
  scan('b');
  const known = () => (limiter as unknown as { recent: Map<string, number[]> }).recent;
  limiter.prune();
  assert.equal(known().size, 2);
  assert.ok(![...known().keys()].some((key) => key === 'a' || key === 'b'), 'addresses are kept scrambled');
  clock.now = 24 * HOUR;
  limiter.prune();
  assert.equal(known().size, 1);
});

test('all the addresses of one IPv6 connection are one visitor', () => {
  assert.equal(networkOf('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
  assert.equal(networkOf('2001:0DB8:1:2::9'), '2001:db8:1:2::/64');
  assert.equal(networkOf('2001:db8::1'), '2001:db8:0:0::/64');
  assert.notEqual(networkOf('2001:db8:1:3::9'), networkOf('2001:db8:1:2::9'));
  assert.equal(networkOf('::ffff:203.0.113.9'), '203.0.113.9');
  assert.equal(networkOf('203.0.113.9'), '203.0.113.9');
  const { scan } = setUp({ perIpMax: 1 });
  assert.equal(scan('2001:db8:1:1::1'), 'ok');
  assert.notEqual(scan('2001:db8:1:1::2'), 'ok');
});

test('the address comes from Railway’s own header on Railway, and nowhere else', () => {
  const headers = { 'x-real-ip': '203.0.113.9' };
  assert.equal(addressOf(headers, '10.0.0.1', { RAILWAY_PROJECT_ID: 'x' }), '203.0.113.9');
  assert.equal(addressOf(headers, '10.0.0.1', {}), '10.0.0.1');
  assert.equal(addressOf(headers, '10.0.0.1', { RAILWAY_PROJECT_ID: 'x', CLIENT_IP_HEADER: '' }), '10.0.0.1');
  assert.equal(addressOf({}, '10.0.0.1', { RAILWAY_PROJECT_ID: 'x' }), '10.0.0.1');
});
