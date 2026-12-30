// ── Errors a visitor can read ───────────────────────────────────────────────
// Raw git / CLI output carries server paths and internals, so it is logged
// server-side only. What goes back to the browser is one of these.

import { RunError } from './run.js';

export class ScanError extends Error {
  constructor(
    public readonly status: number,
    public readonly publicMessage: string,
    public readonly detail?: string,
  ) {
    super(publicMessage);
  }
}

export const MESSAGES = {
  invalidUrl:
    'That doesn’t look like a GitHub repository link. Paste something like https://github.com/org/repo, or a branch link (…/tree/<branch>).',
  notFound:
    'Repository not found, or it’s private. Free Scan can only scan public GitHub repositories. To scan a private repo, run the x-verba CLI locally.',
  branchNotFound: (ref: string) => `Branch or tag “${ref}” wasn’t found in this repository.`,
  folderNotFound: (dir: string) => `Folder “${dir}” wasn’t found on that branch.`,
  timeout: 'The repository took too long to download or scan. Very large repositories may not finish on Free Scan; try a branch or folder link, or run the x-verba CLI locally.',
  tooBig: 'This project is too large for Free Scan. Run the x-verba CLI on your own computer, where size doesn’t matter.',
  left: 'The visitor left before the scan finished.',
  engine: 'The scan engine couldn’t analyse this repository. Please try again, or run the x-verba CLI locally to see the full error.',
  busy: 'Free Scan is busy right now. Please try again in a minute.',
  badRequest: 'We couldn’t read that request.',
  notFoundHere: 'There’s nothing at this address.',
  generic: 'The scan failed. Please try again in a moment.',
} as const;

function stderrOf(err: unknown): string {
  return `${err instanceof RunError ? err.stderr : ''}\n${err instanceof Error ? err.message : ''}`;
}

/** When we stopped git or x-verba ourselves, this says why. Anything else is undefined. */
export function stoppedError(err: unknown): ScanError | undefined {
  const why = err instanceof RunError ? err.stopped : undefined;
  if (why === 'timeout') return new ScanError(504, MESSAGES.timeout, stderrOf(err));
  if (why === 'too_big') return new ScanError(413, MESSAGES.tooBig, stderrOf(err));
  if (why === 'left') return new ScanError(499, MESSAGES.left);
  return undefined;
}

/** Turn a failed `git ls-remote` / `git clone` into a ScanError. */
export function gitError(err: unknown, ref?: string): ScanError {
  const text = stderrOf(err);
  const stopped = stoppedError(err);
  if (stopped) return stopped;
  if (/Remote branch .* not found|couldn't find remote ref/i.test(text) && ref) {
    return new ScanError(404, MESSAGES.branchNotFound(ref), text);
  }
  if (
    /Repository not found|could not read Username|Authentication failed|terminal prompts disabled|returned error: 40[134]|not found/i.test(
      text,
    )
  ) {
    return new ScanError(404, MESSAGES.notFound, text);
  }
  return new ScanError(502, MESSAGES.generic, text);
}
