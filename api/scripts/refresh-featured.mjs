#!/usr/bin/env node
// Re-scan the home page's example repos through a running Free Scan API and
// write the results:
//   api/data/featured-scans.json     full reports, loaded by the API at startup
//   web/src/data/featuredScans.json  small summaries for the home page cards
//
// Usage (run the API first, ideally the Docker image, which matches Railway):
//   node api/scripts/refresh-featured.mjs [http://localhost:3001]
//
// Each example keeps its scan_id, so links to it keep working.

import { readFileSync, writeFileSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://localhost:3001').replace(/\/$/, '');
const fullPath = new URL('../data/featured-scans.json', import.meta.url);
const summaryPath = new URL('../../web/src/data/featuredScans.json', import.meta.url);

const featured = JSON.parse(readFileSync(fullPath, 'utf-8'));

for (const f of featured) {
  const res = await fetch(`${base}/api/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo_url: f.repo }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`${f.slug}: ${res.status} ${body.error}`);
  f.result = { ...body, scan_id: f.result?.scan_id ?? body.scan_id };
  console.log(`${f.slug}: ${body.report.overview.headline}`);
}

writeFileSync(fullPath, JSON.stringify(featured, null, 2) + '\n');
const summary = featured.map(({ slug, title, blurb, result: r }) => {
  const { actions, that_matter, that_matter_with_a_check_we_recognised: recognised } = r.report.overview;
  return { slug, title, blurb, scan_id: r.scan_id, frameworks: r.report.project.frameworks, actions, that_matter, recognised };
});
writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + '\n');
