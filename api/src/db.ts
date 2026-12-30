import type { ScanResult } from './types.js';

// ── In-memory store, bounded ─────────────────────────────────────────────────
// Free Scan keeps results only in memory: they are cleared on every redeploy,
// and the oldest are dropped once MAX_STORED_SCANS is reached, so a public
// site can't grow without limit. The example reports are kept in examples.ts
// and are never dropped.

function envInt(name: string, fallback: number): number {
  const n = parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const MAX_SCANS = envInt('MAX_STORED_SCANS', 500);

const scanStore = new Map<string, ScanResult>(); // insertion order = age

export function saveScan(result: ScanResult): void {
  scanStore.delete(result.scan_id);
  scanStore.set(result.scan_id, result);
  while (scanStore.size > MAX_SCANS) {
    const oldest = scanStore.keys().next().value;
    if (oldest === undefined) break;
    scanStore.delete(oldest);
  }
}

/** A report we already have for exactly this code: same project, branch, folder and version, read by the same scanner. */
export function sameScan(a: ScanResult, b: Pick<ScanResult, 'source_base' | 'repo_name' | 'engine_version'>): boolean {
  return Boolean(a.commit && a.engine_version) && a.source_base === b.source_base && a.repo_name === b.repo_name && a.engine_version === b.engine_version;
}

export function findScan(wanted: Parameters<typeof sameScan>[1]): ScanResult | undefined {
  return [...scanStore.values()].reverse().find((scan) => sameScan(scan, wanted));
}

export function getScan(scanId: string): ScanResult | undefined {
  return scanStore.get(scanId);
}
