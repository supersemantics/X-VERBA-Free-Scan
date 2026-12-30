// ── Keeping a public scan endpoint usable for everyone ──────────────────────
// Each scan clones a repo and runs the engine, so the site caps:
//   - scans per visitor in a minute and in a day,
//   - one scan at a time per visitor,
//   - scans across the site in an hour,
//   - scans running at once across the site, with a short queue behind them.
// There is no login, so a visitor is an internet address. We keep a scrambled
// form of it in memory only, and drop it after a day.
// All limits are environment-tunable; defaults suit one small container.

import { createHmac, randomBytes } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import { isIPv6 } from 'node:net';

function envInt(name: string, fallback: number): number {
  const n = parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const LIMITS = {
  perIpWindowMs: envInt('SCAN_RATE_WINDOW_MS', 60 * 1000),
  perIpMax: envInt('SCAN_RATE_MAX', 1),
  perIpDailyMax: envInt('SCAN_DAILY_MAX', 30),
  siteHourlyMax: envInt('SCAN_SITE_HOURLY_MAX', 120),
  maxConcurrent: envInt('SCAN_MAX_CONCURRENT', 2),
  maxQueued: envInt('SCAN_MAX_QUEUED', 6),
};

const LOCALLY = 'or run the x-verba CLI on your own computer, which has no limit.';

/** "40 seconds", "12 minutes", "5 hours": rounded up, so waiting that long is always enough. */
function inWords(seconds: number): string {
  const [n, unit] = seconds < 100 ? [seconds, 'second'] : seconds < 100 * 60 ? [Math.ceil(seconds / 60), 'minute'] : [Math.ceil(seconds / 3600), 'hour'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/**
 * The visitor's address. Behind Railway it is in X-Real-IP, which Railway sets
 * itself; how many proxies X-Forwarded-For passes through there isn't fixed.
 * Anywhere else that header could be made up, so it is only read when told to.
 */
export function addressOf(headers: IncomingHttpHeaders, fallback: string | undefined, env = process.env): string {
  const name = (env.CLIENT_IP_HEADER ?? (env.RAILWAY_PROJECT_ID ? 'x-real-ip' : '')).toLowerCase();
  const given = name ? headers[name] : undefined;
  return (Array.isArray(given) ? given[0] : given)?.trim() || fallback || 'unknown';
}

/** One home or office has a whole block of IPv6 addresses (a /64), so the block counts as one visitor. */
export function networkOf(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!isIPv6(ip)) return ip;
  const [head, tail] = ip.split('%')[0].toLowerCase().split('::');
  const first = head ? head.split(':') : [];
  const last = tail ? tail.split(':') : [];
  const full = tail === undefined ? first : [...first, ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'), ...last];
  return `${full.slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(':')}::/64`;
}

const secret = randomBytes(32); // new at every start, and never stored
const scramble = (ip: string) => createHmac('sha256', secret).update(networkOf(ip)).digest('base64url').slice(0, 22);

export type Admission =
  | { ok: true; release: () => void; wait: Promise<void> }
  | { ok: false; status: 429 | 503; message: string; retryAfterSec: number };

export class ScanLimiter {
  private recent = new Map<string, number[]>(); // when each visitor's scans of the last day began
  private site: number[] = []; // the same for the whole site, for the last hour
  private inFlight = new Set<string>();
  private running = 0;
  private queue: (() => void)[] = [];

  constructor(
    private readonly opts = LIMITS,
    private readonly now: () => number = Date.now,
  ) {}

  /** Ask to start a scan for this visitor. On success, await `wait`, then call `release` when done, or to give up waiting. */
  admit(ip: string): Admission {
    const t = this.now();
    const { perIpWindowMs, perIpMax, perIpDailyMax, siteHourlyMax, maxConcurrent, maxQueued } = this.opts;
    const who = scramble(ip);
    const times = (this.recent.get(who) ?? []).filter((x) => t - x < DAY);
    this.site = this.site.filter((x) => t - x < HOUR);
    const refuse = (status: 429 | 503, retryAfterSec: number, message: (wait: string) => string): Admission =>
      ({ ok: false, status, retryAfterSec, message: message(inWords(retryAfterSec)) });
    /** Seconds until the oldest of these is no longer counted. */
    const until = (oldest: number, windowMs: number) => Math.max(1, Math.ceil((oldest + windowMs - t) / 1000));

    if (this.inFlight.has(who)) return refuse(429, 15, () => 'You already have a scan running. The next one can start when it’s done.');
    if (times.length >= perIpDailyMax) {
      return refuse(429, until(times[times.length - perIpDailyMax], DAY), (wait) => `You’ve used your ${perIpDailyMax} free scans for today. Try again in about ${wait}, ${LOCALLY}`);
    }
    const lately = times.filter((x) => t - x < perIpWindowMs);
    if (lately.length >= perIpMax) {
      const every = perIpWindowMs === 60_000 ? 'a minute' : `every ${inWords(Math.ceil(perIpWindowMs / 1000))}`;
      return refuse(429, until(lately[lately.length - perIpMax], perIpWindowMs), (wait) => `You can start ${perIpMax === 1 ? 'one scan' : `${perIpMax} scans`} ${every}. Try again in ${wait}.`);
    }
    if (this.site.length >= siteHourlyMax) {
      return refuse(503, until(this.site[this.site.length - siteHourlyMax], HOUR), (wait) => `Free Scan has had a lot of visitors this hour. Try again in about ${wait}, ${LOCALLY}`);
    }
    if (this.running >= maxConcurrent && this.queue.length >= maxQueued) {
      return refuse(503, 30, () => 'Free Scan is busy right now. Please try again in a minute.');
    }

    this.recent.set(who, [...times, t]);
    this.site.push(t);
    this.inFlight.add(who);

    let place: (() => void) | undefined; // this scan's place in the queue, while it has one
    let wait = Promise.resolve();
    if (this.running < maxConcurrent) {
      this.running++;
    } else {
      wait = new Promise<void>((resolve) => {
        place = () => {
          place = undefined;
          this.running++;
          resolve();
        };
        this.queue.push(place);
      });
    }

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.inFlight.delete(who);
      if (place) {
        this.queue.splice(this.queue.indexOf(place), 1); // gave up before its turn
        return;
      }
      this.running--;
      this.queue.shift()?.();
    };
    return { ok: true, release, wait };
  }

  /** Forget visitors whose last scan was over a day ago. */
  prune(): void {
    const t = this.now();
    for (const [who, times] of this.recent) {
      if (times.every((x) => t - x >= DAY)) this.recent.delete(who);
    }
  }

  get stats() {
    return { running: this.running, queued: this.queue.length };
  }
}
