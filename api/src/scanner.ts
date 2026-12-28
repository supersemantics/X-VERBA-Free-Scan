import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Report, ScanResult } from './types.js';
import { buildTarget, parseLsRemote, parseRepoUrl, resolveRef, type ParsedRepo, type RepoTarget } from './repoUrl.js';
import { MESSAGES, ScanError, gitError, isTimeout } from './errors.js';
import { APP_VERSION } from './version.js';

const execFileAsync = promisify(execFile);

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

function git(args: string[], timeout: number) {
  return execFileAsync('git', [...GIT_NO_CREDENTIALS, ...args], {
    timeout,
    env: GIT_ENV,
    maxBuffer: 1024 * 1024 * 16,
  });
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
  engineVersionPromise ??= execFileAsync(XVERBA_BIN, ['--version'], { timeout: 30000 })
    .then(({ stdout }) => /version\s+(\S+)/i.exec(stdout)?.[1] ?? (stdout.trim() || undefined))
    .catch((err) => {
      console.error('Could not read x-verba version:', err instanceof Error ? err.message : err);
      engineVersionPromise = undefined; // retry next time
      return undefined;
    });
  return engineVersionPromise;
}

/** Check the repo is public and work out which branch and folder the link means. */
export async function resolveTarget(parsed: ParsedRepo): Promise<RepoTarget> {
  const cloneUrl = buildTarget(parsed).cloneUrl;
  if (parsed.refSegments.length === 0) {
    try {
      await git(['ls-remote', '--', cloneUrl, 'HEAD'], 30000);
    } catch (err) {
      throw gitError(err);
    }
    return buildTarget(parsed);
  }
  let refs: Set<string>;
  try {
    const { stdout } = await git(['ls-remote', '--heads', '--tags', '--', cloneUrl], 30000);
    refs = parseLsRemote(stdout);
  } catch (err) {
    throw gitError(err);
  }
  const resolved = resolveRef(parsed, refs);
  if (!resolved) throw new ScanError(404, MESSAGES.branchNotFound(parsed.refSegments.join('/')));
  return buildTarget(parsed, resolved.branch, resolved.subdir);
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
    await execFileAsync(XVERBA_BIN, ['scan', saved, '--format', format, '-o', out], { timeout: 30000 });
    return await readFile(out, 'utf-8');
  } finally {
    rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

// ── Main scan entry point ────────────────────────────────────────────────

export async function runScan(repoUrl: string): Promise<ScanResult> {
  const startedAt = Date.now();
  const scanId = randomUUID();
  const parsed = parseRepoUrl(repoUrl);
  if (!parsed) throw new ScanError(400, MESSAGES.invalidUrl);
  const target = await resolveTarget(parsed);
  const tempDir = await mkdtemp(join(tmpdir(), 'xverba-'));
  // The report is titled after the folder it reads, so name the folder after the repo.
  const folder = (target.displayName.split('/').pop() ?? '').replace(/[^\w.-]/g, '-');
  const cloneDir = join(tempDir, 'clone', /^\.*$/.test(folder) ? 'repo' : folder);
  const reportPath = join(tempDir, 'report.json');

  try {
    // Clone the repo (the named branch or tag, if the link had one).
    const branchArgs = target.branch ? ['--branch', target.branch] : [];
    try {
      // core.longpaths: on Windows, deep paths (e.g. in large JS monorepos)
      // otherwise fail the checkout. No effect elsewhere.
      // core.symlinks=false: a link in the repo must never lead the scan to a file outside it.
      await git(
        ['-c', 'core.longpaths=true', '-c', 'core.symlinks=false', 'clone', '--depth', '1', '--single-branch', ...branchArgs, '--', target.cloneUrl, cloneDir],
        90000,
      );
    } catch (err) {
      throw gitError(err, target.branch);
    }

    const commit = (await git(['-C', cloneDir, 'rev-parse', 'HEAD'], 10000)).stdout.trim();

    // A folder link scans just that folder; its report paths are then
    // relative to it, which sourceBase already accounts for.
    const scanDir = target.subdir ? join(cloneDir, ...target.subdir.split('/')) : cloneDir;
    if (target.subdir) {
      const info = await stat(scanDir).catch(() => undefined);
      if (!info?.isDirectory()) throw new ScanError(404, MESSAGES.folderNotFound(target.subdir));
    }

    // Read the clone with the real CLI. It parses the code; it never runs it.
    try {
      await execFileAsync(
        XVERBA_BIN,
        ['scan', scanDir, '--format', 'json', '-o', reportPath],
        { timeout: 150000, maxBuffer: 1024 * 1024 * 32 },
      );
    } catch (err) {
      const detail = `${(err as { stderr?: string }).stderr ?? ''}\n${err instanceof Error ? err.message : ''}`;
      throw new ScanError(isTimeout(err) ? 504 : 500, isTimeout(err) ? MESSAGES.timeout : MESSAGES.engine, detail);
    }

    const report: Report = JSON.parse(await readFile(reportPath, 'utf-8'));
    return {
      scan_id: scanId,
      repo: repoUrl,
      repo_name: target.displayName,
      branch: target.branch,
      subdir: target.subdir,
      commit,
      source_base: buildTarget(parsed, target.branch, target.subdir, commit).sourceBase,
      scan_date: new Date().toISOString(),
      scan_duration_ms: Date.now() - startedAt,
      engine_version: await engineVersion(),
      app_version: APP_VERSION,
      report,
    };
  } catch (err: unknown) {
    if (err instanceof ScanError) throw err;
    throw new ScanError(500, MESSAGES.generic, err instanceof Error ? err.stack : String(err));
  } finally {
    rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
