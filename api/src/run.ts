// ── Running git and x-verba, with an off switch ─────────────────────────────
// Both start helpers of their own. Stopping only the first program would leave
// the helpers downloading, so we stop the whole group.

import { spawn, spawnSync } from 'node:child_process';

export type Stopped = 'timeout' | 'left' | 'too_big';

export class RunError extends Error {
  constructor(message: string, readonly stderr: string, readonly code?: number | string, readonly stopped?: Stopped) {
    super(message);
  }
}

export interface RunOptions {
  timeout: number;
  env?: NodeJS.ProcessEnv;
  /** Stops the program when the visitor has gone. */
  signal?: AbortSignal;
  /** Asked twice a second. The program is stopped when it answers true. */
  tooBig?: () => Promise<boolean>;
  maxOutput?: number;
}

const WINDOWS = process.platform === 'win32';

function stopGroup(pid: number): void {
  try {
    if (WINDOWS) spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-pid, 'SIGKILL');
  } catch {
    // It had already finished.
  }
}

/** Runs a program and gives back what it printed. */
export function run(command: string, args: string[], { timeout, env, signal, tooBig, maxOutput = 16 * 1024 * 1024 }: RunOptions): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new RunError('stopped: left', '', undefined, 'left'));
      return;
    }
    const child = spawn(command, args, { env, detached: !WINDOWS, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stopped: Stopped | undefined;
    let size = 0;
    const out: Buffer[] = [];
    let err = '';
    const stop = (why: Stopped) => {
      if (stopped) return;
      stopped = why;
      if (child.pid) stopGroup(child.pid);
    };
    const left = () => stop('left');
    const clock = setTimeout(() => stop('timeout'), timeout);
    const watch = tooBig && setInterval(() => void tooBig().then((yes) => { if (yes) stop('too_big'); }, () => {}), 500);
    signal?.addEventListener('abort', left, { once: true });
    const tidy = () => {
      clearTimeout(clock);
      clearInterval(watch);
      signal?.removeEventListener('abort', left);
    };

    child.stdout.on('data', (part: Buffer) => {
      size += part.length;
      if (size > maxOutput) stop('too_big');
      else out.push(part);
    });
    child.stderr.on('data', (part: Buffer) => { if (err.length < 20_000) err += part.toString('utf-8'); });
    child.on('error', (e: NodeJS.ErrnoException) => {
      tidy();
      reject(new RunError(e.message, err, e.code));
    });
    child.on('close', (code) => {
      tidy();
      if (stopped) reject(new RunError(`stopped: ${stopped}`, err, undefined, stopped));
      else if (code !== 0) reject(new RunError(`${command} ended with code ${code}`, err, code ?? undefined));
      else resolve(Buffer.concat(out).toString('utf-8'));
    });
  });
}
