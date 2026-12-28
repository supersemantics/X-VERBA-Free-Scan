// ── X-VERBA Free Scan API types ─────────────────────────────────────────────

/**
 * The report `x-verba scan --format json` writes (report_version 4). The API
 * passes it on untouched; the web app has the full shape (web/src/types.ts).
 */
export interface Report {
  report_version: string;
  project: { name: string; frameworks: string[]; language: string; files_read: number };
  overview: { headline: string; actions: number; [key: string]: unknown };
  [key: string]: unknown;
}

export interface ScanResult {
  scan_id: string;
  /** The link the visitor pasted. */
  repo: string;
  repo_name: string;
  /** Branch scanned, when the link named one (…/tree/<branch>). */
  branch?: string;
  /** Folder scanned, when the link pointed at one (…/tree/<branch>/<folder>). */
  subdir?: string;
  /** The exact version scanned. */
  commit?: string;
  /** GitHub address the report's file locations are relative to. */
  source_base: string;
  scan_date: string;
  scan_duration_ms: number;
  engine_version?: string;
  app_version: string;
  report: Report;
}
