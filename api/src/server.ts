import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORMATS, USE_LOCAL_CREDENTIALS, engineVersion, renderReport, runScan, type Format } from './scanner.js';
import { parseRepoUrl } from './repoUrl.js';
import * as db from './db.js';
import { Examples } from './examples.js';
import { MESSAGES, ScanError } from './errors.js';
import { BusyError, FileMaker } from './exports.js';
import { ScanLimiter, addressOf } from './limits.js';
import { APP_VERSION } from './version.js';

const app = express();
const api = express.Router();
const PORT = parseInt(process.env.PORT || '3001', 10);
const webDist = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const webIndex = join(webDist, 'index.html');
const limiter = new ScanLimiter();
const files = new FileMaker();
setInterval(() => limiter.prune(), 60_000).unref();

const examples = Examples.load(new URL('../data/featured-scans.json', import.meta.url));
const getScan = (id: string) => examples.result(id) ?? db.getScan(id);

// Behind a proxy, req.ip must come from X-Forwarded-For, or every visitor would
// share one rate limit. TRUST_PROXY = number of proxy hops. On Railway the
// address comes from X-Real-IP instead: see addressOf in limits.ts.
app.set('trust proxy', parseInt(process.env.TRUST_PROXY ?? '1', 10) || false);
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff'); // a report is text, never a page
  next();
});
// Only our own pages may call the API from a browser: there are no CORS headers, on purpose.
app.use(express.json({ limit: '16kb' }));

// Keep the scan UI and its API under /scan when hosted alongside the main site.
app.use('/api', api);
app.use('/scan/api', api);

// ── POST /api/scan ───────────────────────────────────────────────────────────
api.post('/scan', async (req, res) => {
  const repo_url = req.body?.repo_url;

  if (!repo_url || typeof repo_url !== 'string' || repo_url.length > 500) {
    res.status(400).json({ error: 'Paste a GitHub repository link to scan.' });
    return;
  }
  if (!parseRepoUrl(repo_url)) {
    res.status(400).json({ error: MESSAGES.invalidUrl });
    return;
  }

  const admission = limiter.admit(addressOf(req.headers, req.ip));
  if (!admission.ok) {
    res.set('Retry-After', String(admission.retryAfterSec));
    res.status(admission.status).json({ error: admission.message });
    return;
  }

  // The visitor closed the window or left the page: stop the work, and give the place to the next one.
  const gone = new AbortController();
  res.on('close', () => {
    if (res.writableFinished) return;
    gone.abort();
    admission.release();
  });

  try {
    await admission.wait;
    const result = await runScan(repo_url, { signal: gone.signal, find: (wanted) => db.findScan(wanted) ?? examples.find(wanted) });
    db.saveScan(result);
    examples.record(repo_url, result);
    res.json(result);
  } catch (err: unknown) {
    if (gone.signal.aborted) return; // nobody is there to read an answer
    const scanErr = err instanceof ScanError ? err : new ScanError(500, MESSAGES.generic, String(err));
    examples.record(repo_url);
    // Full detail stays in the server log; the visitor gets the plain message.
    console.error(`Scan failed (${scanErr.status}) for ${repo_url}: ${scanErr.publicMessage}\n${scanErr.detail ?? ''}`);
    res.status(scanErr.status).json({ error: scanErr.publicMessage });
  } finally {
    admission.release();
  }
});

// ── GET /api/examples ────────────────────────────────────────────────────────
api.get('/examples', (_req, res) => {
  res.json(examples.list((id) => getScan(id) !== undefined));
});

// ── GET /api/scan/:scan_id ───────────────────────────────────────────────────
// Lets a results link be refreshed or shared while the server still holds it.
api.get('/scan/:scan_id', (req, res) => {
  const scan = getScan(req.params.scan_id);
  if (!scan) {
    res.status(404).json({ error: 'Scan not found' });
    return;
  }
  res.json(scan);
});

// ── GET /api/report/:scan_id?format=md|json|yaml|toml ─────────────────────────
api.get('/report/:scan_id', async (req, res) => {
  const scan = getScan(req.params.scan_id);
  if (!scan) {
    res.status(404).json({ error: 'Scan not found' });
    return;
  }
  const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'md';
  if (!Object.hasOwn(FORMATS, format)) {
    res.status(400).json({ error: 'Unknown format. Use md, json, yaml or toml.' });
    return;
  }
  try {
    const text = await files.get(`${scan.scan_id}.${format}`, () => renderReport(scan.report, format as Format));
    res.type(FORMATS[format as Format]).send(text);
  } catch (err) {
    if (err instanceof BusyError) {
      res.set('Retry-After', '60').status(503).json({ error: MESSAGES.busy });
      return;
    }
    console.error('Export failed:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: MESSAGES.generic });
  }
});

// ── Health check ─────────────────────────────────────────────────────────────
api.get('/health', async (_req, res) => {
  res.json({
    status: 'ok',
    version: APP_VERSION,
    engine: { name: 'x-verba', version: (await engineVersion()) ?? null },
    scans: limiter.stats,
    featured_scans: examples.size,
  });
});

api.use((_req, res) => {
  res.status(404).json({ error: MESSAGES.notFoundHere });
});

if (existsSync(webIndex)) {
  app.use(express.static(webDist));
  app.use((req, res, next) => {
    if (
      req.method !== 'GET' ||
      req.path === '/api' ||
      req.path.startsWith('/api/') ||
      req.path === '/scan/api' ||
      req.path.startsWith('/scan/api/') ||
      /\.[^/]+$/.test(req.path)
    ) {
      next();
      return;
    }
    res.sendFile(webIndex, (err) => {
      if (err) next(err);
    });
  });
}

// Last: anything that went wrong gets a plain message. The details, which can name server folders, stay in the log.
app.use((err: { status?: number; message?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const status = err.status && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error('Request failed:', err.message ?? err);
  res.status(status).json({ error: status === 500 ? MESSAGES.generic : MESSAGES.badRequest });
});

export const server = app.listen(PORT, '0.0.0.0', async () => {
  console.log(`X-VERBA Free Scan ${APP_VERSION} API running on port ${PORT}`);
  console.log(`Scan engine: x-verba ${(await engineVersion()) ?? '(not found — set X_VERBA_BIN)'}; example reports: ${examples.size}`);
  if (USE_LOCAL_CREDENTIALS) {
    console.log('GIT_USE_LOCAL_CREDENTIALS=1: git may use this machine’s stored GitHub login (private repos). Never enable on a public deployment.');
  }
});
