import type { Example, ExportFormat, ScanResult } from '../types';

const API_BASE = `${import.meta.env.BASE_URL}api`.replace(/\/$/, '');

/** The scan never began: this visitor has reached a limit, or the site is busy. The message says when to try again. */
export class NotStarted extends Error {}

export async function startScan(repoUrl: string): Promise<ScanResult> {
  const res = await fetch(`${API_BASE}/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo_url: repoUrl }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Scan failed' }));
    const message = err.error || `Scan failed (${res.status})`;
    throw res.status === 429 || res.status === 503 ? new NotStarted(message) : new Error(message);
  }
  return res.json();
}

export async function getReportFile(scanId: string, format: ExportFormat): Promise<string> {
  const res = await fetch(`${API_BASE}/report/${encodeURIComponent(scanId)}?format=${format}`);
  if (!res.ok) throw new Error('Failed to fetch the report');
  return res.text();
}

/** A stored result by ID, or null if the server no longer has it. */
export async function getScan(scanId: string): Promise<ScanResult | null> {
  const res = await fetch(`${API_BASE}/scan/${encodeURIComponent(scanId)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to load scan (${res.status})`);
  return res.json();
}

export interface HealthInfo {
  status: string;
  version: string;
  engine?: { name: string; version: string | null };
}

export async function getHealth(): Promise<HealthInfo> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function getExamples(): Promise<Example[]> {
  const res = await fetch(`${API_BASE}/examples`);
  if (!res.ok) throw new Error('Failed to load the examples');
  return res.json();
}
