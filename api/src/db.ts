import { readFileSync } from 'node:fs';
import type { ScanResult } from './types.js';

// ── In-memory store, bounded ─────────────────────────────────────────────────
// Free Scan keeps results only in memory: they are cleared on every redeploy,
// and the oldest are dropped once MAX_STORED_SCANS is reached, so a public
// site can't grow without limit. Featured scans are loaded from the bundled
// JSON at startup and are never evicted.

function envInt(name: string, fallback: number): number {
  const n = parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const MAX_SCANS = envInt('MAX_STORED_SCANS', 500);

const scanStore = new Map<string, ScanResult>(); // insertion order = age
const featuredStore = new Map<string, ScanResult>();

export function saveScan(result: ScanResult): void {
  scanStore.delete(result.scan_id);
  scanStore.set(result.scan_id, result);
  while (scanStore.size > MAX_SCANS) {
    const oldest = scanStore.keys().next().value;
    if (oldest === undefined) break;
    scanStore.delete(oldest);
  }
}

export function getScan(scanId: string): ScanResult | undefined {
  return featuredStore.get(scanId) ?? scanStore.get(scanId);
}

/** Load the home page's featured scans (api/data/featured-scans.json). Returns how many loaded. */
export function loadFeaturedScans(path: URL): number {
  try {
    const featured = JSON.parse(readFileSync(path, 'utf-8')) as { result?: ScanResult }[];
    for (const f of featured) if (f.result) featuredStore.set(f.result.scan_id, f.result);
    return featuredStore.size;
  } catch (err) {
    console.error('Could not load featured scans:', err instanceof Error ? err.message : err);
    return 0;
  }
}
