#!/usr/bin/env node
// Scan the example projects again through a running Free Scan API, and write
// the reports to api/data/featured-scans.json, which the API loads at startup.
//
// Usage (run the API first, with SCAN_RATE_MAX=100):
//   node api/scripts/refresh-featured.mjs [http://localhost:3001] [slug ...]
// Name one or more examples to scan only those.
//
// To add an example, add { slug, title, blurb, repo } to the file and run this.
// Read its report against the real code before publishing it: these are other
// people's projects. Each example keeps its scan_id, so links keep working, and
// an earlier scan moves to its history when the result, code or engine changed.

import { readFileSync, writeFileSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://localhost:3001').replace(/\/$/, '');
const only = process.argv.slice(3);
const path = new URL('../data/featured-scans.json', import.meta.url);
const examples = JSON.parse(readFileSync(path, 'utf-8'));

const summary = (r) => ({
  date: r.scan_date, by: 'us', finished: true, commit: r.commit, engine_version: r.engine_version,
  actions: r.report.overview.actions, that_matter: r.report.overview.that_matter, recognised: r.report.overview.that_matter_with_a_check_we_recognised,
});
const same = (a, b) => JSON.stringify({ ...a, date: '' }) === JSON.stringify({ ...b, date: '' });

for (const e of examples) {
  if (only.length && !only.includes(e.slug)) continue;
  const res = await fetch(`${base}/api/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo_url: e.repo }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`${e.slug}: ${res.status} ${body.error}`);
  if (e.result && !same(summary(e.result), summary(body))) e.history = [...(e.history ?? []), summary(e.result)].slice(-10);
  e.result = { ...body, scan_id: e.result?.scan_id ?? body.scan_id };
  console.log(`${e.slug}: ${body.report.overview.headline}`);
}
writeFileSync(path, JSON.stringify(examples, null, 1) + '\n');
