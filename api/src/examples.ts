// ── Example reports and their scan history ───────────────────────────────────
// The examples and our own scans of them ship with the site (api/data/
// featured-scans.json). When a visitor scans one again, that attempt joins its
// history. We note when and what came out, and nothing about who asked.
// Like every visitor scan, those entries last until the site is next deployed.

import { readFileSync } from 'node:fs';
import { parseRepoUrl } from './repoUrl.js';
import { sameScan } from './db.js';
import type { ScanResult } from './types.js';

export interface HistoryEntry {
  date: string;
  by: 'us' | 'visitor';
  /** False when the scan didn't finish. The rest is then empty. */
  finished: boolean;
  scan_id?: string;
  commit?: string;
  engine_version?: string;
  actions?: number;
  that_matter?: number;
  recognised?: number;
}

export interface StoredExample {
  slug: string;
  title: string;
  blurb: string;
  repo: string;
  /** Our published scan. */
  result?: ScanResult;
  /** Our earlier scans, oldest first. */
  history?: HistoryEntry[];
}

const MAX_VISITOR_ENTRIES = 20;

export function summarise(scan: ScanResult, by: HistoryEntry['by']): HistoryEntry {
  const view = scan.report.overview as unknown as { actions: number; that_matter: number; that_matter_with_a_check_we_recognised: number };
  return {
    date: scan.scan_date, by, finished: true, scan_id: scan.scan_id, commit: scan.commit, engine_version: scan.engine_version,
    actions: view.actions, that_matter: view.that_matter, recognised: view.that_matter_with_a_check_we_recognised,
  };
}

/** The same repository, branch and folder give the same key, however the link was typed. */
function keyOf(link: string): string | undefined {
  const parsed = parseRepoUrl(link);
  return parsed ? JSON.stringify(parsed).toLowerCase() : undefined;
}

export class Examples {
  private readonly byKey = new Map<string, { example: StoredExample; visitors: HistoryEntry[] }>();

  constructor(examples: StoredExample[]) {
    for (const example of examples) {
      const key = keyOf(example.repo);
      if (key && example.result) this.byKey.set(key, { example, visitors: [] });
    }
  }

  static load(path: URL): Examples {
    try {
      return new Examples(JSON.parse(readFileSync(path, 'utf-8')) as StoredExample[]);
    } catch (err) {
      console.error('Could not load the example reports:', err instanceof Error ? err.message : err);
      return new Examples([]);
    }
  }

  get size() {
    return this.byKey.size;
  }

  result(scanId: string): ScanResult | undefined {
    for (const { example } of this.byKey.values()) if (example.result?.scan_id === scanId) return example.result;
    return undefined;
  }

  find(wanted: Parameters<typeof sameScan>[1]): ScanResult | undefined {
    for (const { example } of this.byKey.values()) if (example.result && sameScan(example.result, wanted)) return example.result;
    return undefined;
  }

  /** Note a visitor's scan, if it was of an example. Pass no result when the scan didn't finish. */
  record(link: string, scan?: ScanResult): void {
    const found = this.byKey.get(keyOf(link) ?? '');
    if (!found) return;
    found.visitors.push(scan ? summarise(scan, 'visitor') : { date: new Date().toISOString(), by: 'visitor', finished: false });
    if (found.visitors.length > MAX_VISITOR_ENTRIES) found.visitors.shift();
  }

  /** Everything the Example reports page shows, newest scan first. `stored` says whether a report can still be opened. */
  list(stored: (scanId: string) => boolean) {
    return [...this.byKey.values()].map(({ example, visitors }) => {
      const published = summarise(example.result!, 'us');
      const history = [...(example.history ?? []), published, ...visitors]
        .reverse()
        .map(({ scan_id, ...entry }) => ({ ...entry, ...(scan_id && stored(scan_id) && { scan_id }) }));
      return {
        slug: example.slug, title: example.title, blurb: example.blurb, repo: example.repo,
        frameworks: example.result!.report.project.frameworks, language: example.result!.report.project.language,
        scan_id: published.scan_id, actions: published.actions, that_matter: published.that_matter, recognised: published.recognised,
        /** It pauses for a person, but we couldn't tell which actions that covers. */
        pauses: Boolean(example.result!.report.overview.pauses_we_could_not_match),
        history,
      };
    });
  }
}
