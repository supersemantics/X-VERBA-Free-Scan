import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Report, ScanResult } from './types.js';
import { buildTarget, commitOf, parseLsRemote, parseRepoUrl, resolveRef, type ParsedRepo, type RepoTarget } from './repoUrl.js';
import { MESSAGES, ScanError, gitError, stoppedError } from './errors.js';
import { RunError, run, type RunOptions } from './run.js';
import { APP_VERSION } from './version.js';

// Never let git wait for credentials: a private or missing repo must fail
// fast with "not found", not hang or pop up a credential manager.
//
// Running Free Scan on your own machine, you can let git use the GitHub login
// it already has stored (e.g. Git Credential Manager), so private repos you
// can access scan too: set GIT_USE_LOCAL_CREDENTIALS=1. Leave it off on any
// shared or public deployment. git still never prompts either way.
export const USE_LOCAL_CREDENTIALS = process.env.GIT_USE_LOCAL_CREDENTIALS === '1';

const GIT_ENV = USE_LOCAL_CREDENTIALS
  ? { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
  : { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASKPASS: '', SSH_ASKPASS: '' };
const GIT_NO_CREDENTIALS = USE_LOCAL_CREDENTIALS ? [] : ['-c', 'credential.helper=', '-c', 'core.askPass='];

function git(args: string[], timeout: number, more: Partial<RunOptions> = {}): Promise<string> {
  return run('git', [...GIT_NO_CREDENTIALS, ...args], { timeout, env: GIT_ENV, ...more });
}

const envMb = (name: string, fallback: number) => (parseInt(process.env[name] ?? '', 10) || fallback) * 1024 * 1024;
/** How much we download of one project, and how large its files may be once unpacked. */
const MAX_DOWNLOAD = envMb('SCAN_MAX_DOWNLOAD_MB', 300);
const MAX_UNPACKED = envMb('SCAN_MAX_UNPACKED_MB', 1024);

async function folderSize(dir: string): Promise<number> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const sizes = await Promise.all(entries.map((e) => (e.isDirectory() ? folderSize(join(dir, e.name)) : stat(join(dir, e.name)).then((s) => s.size, () => 0))));
  return sizes.reduce((sum, size) => sum + size, 0);
}

/** Copies the project to `dir`. It stops when the download gets too big, and checks the size of the files before it unpacks them. */
async function copyRepo(target: RepoTarget, dir: string, signal?: AbortSignal): Promise<string> {
  // core.longpaths: on Windows, deep paths (e.g. in large JS monorepos) otherwise fail. No effect elsewhere.
  // core.symlinks=false: a link in the repo must never lead the scan to a file outside it.
  const safe = ['-c', 'core.longpaths=true', '-c', 'core.symlinks=false'];
  const branchArgs = target.branch ? ['--branch', target.branch] : [];
  await git([...safe, 'clone', '--depth', '1', '--single-branch', '--no-checkout', ...branchArgs, '--', target.cloneUrl, dir], 90000, {
    signal, tooBig: async () => (await folderSize(join(dir, '.git'))) > MAX_DOWNLOAD,
  });
  // Again at the end: a quick download can finish between two looks.
  if ((await folderSize(join(dir, '.git'))) > MAX_DOWNLOAD) throw new RunError('stopped: too_big', '', undefined, 'too_big');
  const files = await git(['-C', dir, 'ls-tree', '-r', '-l', '-z', 'HEAD'], 30000, { signal, maxOutput: 64 * 1024 * 1024 });
  const unpacked = files.split('\0').reduce((sum, line) => sum + (parseInt(/^\S+ blob \S+ +(\d+)\t/.exec(line)?.[1] ?? '', 10) || 0), 0);
  if (unpacked > MAX_UNPACKED) throw new RunError('stopped: too_big', '', undefined, 'too_big');
  await git(['-C', dir, ...safe, 'reset', '-q', '--hard', 'HEAD'], 60000, { signal });
  return (await git(['-C', dir, 'rev-parse', 'HEAD'], 10000, { signal })).trim();
}

// The real scan engine — github.com/supersemantics/X-verba-CLI (`pip install
// x-verba`). This API is a thin wrapper around it, not a reimplementation:
// it clones the target repo, runs `x-verba scan --format json` on it, and
// passes the report on unchanged. It never runs the repo's own code. Override X_VERBA_BIN if the CLI isn't on PATH as `x-verba`
// (e.g. `py -m x_verba.cli` in a venv that hasn't installed the console
// script entry point).
const XVERBA_BIN = process.env.X_VERBA_BIN || 'x-verba';

// The engine's own version (`x-verba --version`), read once and recorded on
// every report so a result always says which engine produced it.
let engineVersionPromise: Promise<string | undefined> | undefined;
export function engineVersion(): Promise<string | undefined> {
  engineVersionPromise ??= run(XVERBA_BIN, ['--version'], { timeout: 30000 })
    .then((stdout) => /version\s+(\S+)/i.exec(stdout)?.[1] ?? (stdout.trim() || undefined))
    .catch((err) => {
      console.error('Could not read x-verba version:', err instanceof Error ? err.message : err);
      engineVersionPromise = undefined; // retry next time
      return undefined;
    });
  return engineVersionPromise;
}

/** Check the repo is public and work out which branch, folder and version the link means. */
export async function resolveTarget(parsed: ParsedRepo, signal?: AbortSignal): Promise<{ target: RepoTarget; commit?: string }> {
  const cloneUrl = buildTarget(parsed).cloneUrl;
  if (parsed.refSegments.length === 0) {
    try {
      return { target: buildTarget(parsed), commit: commitOf(await git(['ls-remote', '--', cloneUrl, 'HEAD'], 30000, { signal })) };
    } catch (err) {
      throw gitError(err);
    }
  }
  let refs: string;
  try {
    refs = await git(['ls-remote', '--heads', '--tags', '--', cloneUrl], 30000, { signal });
  } catch (err) {
    throw gitError(err);
  }
  const resolved = resolveRef(parsed, parseLsRemote(refs));
  if (!resolved) throw new ScanError(404, MESSAGES.branchNotFound(parsed.refSegments.join('/')));
  return { target: buildTarget(parsed, resolved.branch, resolved.subdir), commit: commitOf(refs, resolved.branch) };
}

// ── Export formats ───────────────────────────────────────────────────────────

export const FORMATS = { md: 'text/markdown', json: 'application/json', yaml: 'text/yaml', toml: 'application/toml' } as const;
export type Format = keyof typeof FORMATS;

/** Write a stored report in another format. The CLI does it, so a file from here matches one from the CLI. */
export async function renderReport(report: Report, format: Format): Promise<string> {
  if (format === 'json') return JSON.stringify(report, null, 2) + '\n';
  const tempDir = await mkdtemp(join(tmpdir(), 'xverba-'));
  try {
    const saved = join(tempDir, 'report.json');
    const out = join(tempDir, 'out');
    await writeFile(saved, JSON.stringify(report), 'utf-8');
    await run(XVERBA_BIN, ['scan', saved, '--format', format, '-o', out], { timeout: 30000 });
    return await readFile(out, 'utf-8');
  } finally {
    rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

// ── Main scan entry point ────────────────────────────────────────────────

export interface ScanOptions {
  /** Stops the scan when the visitor has gone. */
  signal?: AbortSignal;
  /** Looks for a report we already have of exactly this code. */
  find?: (wanted: Pick<ScanResult, 'source_base' | 'repo_name' | 'engine_version'>) => ScanResult | undefined;
}

export async function runScan(repoUrl: string, { signal, find }: ScanOptions = {}): Promise<ScanResult> {
  const startedAt = Date.now();
  const scanId = randomUUID();
  const parsed = parseRepoUrl(repoUrl);
  if (!parsed) throw new ScanError(400, MESSAGES.invalidUrl);
  const { target, commit: latest } = await resolveTarget(parsed, signal);
  const about = async (commit: string) => ({
    scan_id: scanId, repo: repoUrl, repo_name: target.displayName, branch: target.branch, subdir: target.subdir, commit,
    source_base: buildTarget(parsed, target.branch, target.subdir, commit).sourceBase,
    scan_date: new Date().toISOString(), scan_duration_ms: Date.now() - startedAt, engine_version: await engineVersion(), app_version: APP_VERSION,
  });
  // GitHub just told us the newest version. If we have read exactly that with this scanner, reading it again would say the same.
  if (latest && find) {
    const now = await about(latest);
    const known = find(now);
    if (known) return { ...now, report: known.report };
  }
  const tempDir = await mkdtemp(join(tmpdir(), 'xverba-'));
  // The report is titled after the folder it reads, so name the folder after the repo.
  const folder = (target.displayName.split('/').pop() ?? '').replace(/[^\w.-]/g, '-');
  const cloneDir = join(tempDir, 'clone', /^\.*$/.test(folder) ? 'repo' : folder);
  const reportPath = join(tempDir, 'report.json');

  try {
    // Clone the repo (the named branch or tag, if the link had one).
    let commit: string;
    try {
      commit = await copyRepo(target, cloneDir, signal);
    } catch (err) {
      throw gitError(err, target.branch);
    }

    // A folder link scans just that folder; its report paths are then
    // relative to it, which sourceBase already accounts for.
    const scanDir = target.subdir ? join(cloneDir, ...target.subdir.split('/')) : cloneDir;
    if (target.subdir) {
      const info = await stat(scanDir).catch(() => undefined);
      if (!info?.isDirectory()) throw new ScanError(404, MESSAGES.folderNotFound(target.subdir));
    }

    // Read the clone with the real CLI. It parses the code; it never runs it.
    try {
      await run(XVERBA_BIN, ['scan', scanDir, '--format', 'json', '-o', reportPath], { timeout: 150000, signal });
    } catch (err) {
      const detail = `${err instanceof RunError ? err.stderr : ''}\n${err instanceof Error ? err.message : ''}`;
      throw stoppedError(err) ?? new ScanError(500, MESSAGES.engine, detail);
    }

    const report: Report = JSON.parse(await readFile(reportPath, 'utf-8'));
    return { ...(await about(commit)), report };
  } catch (err: unknown) {
    if (err instanceof ScanError) throw err;
    throw new ScanError(500, MESSAGES.generic, err instanceof Error ? err.stack : String(err));
  } finally {
    rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
