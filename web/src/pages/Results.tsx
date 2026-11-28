import { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import GammaGauge from '../components/GammaGauge';
import FindingCard from '../components/FindingCard';
import TrendChart from '../components/TrendChart';
import GlossaryTerm from '../components/GlossaryTerm';
import { useSpotlight } from '../hooks/useSpotlight';
import { getContract, getScan, getScanHistory } from '../api/client';
import type {
  AgentActions,
  BreakdownItem,
  HumanAuthorisation,
  ScanResult,
  UngovernedNode,
  ScanHistoryEntry,
  ExportFormat,
  VslSummary,
} from '../types';
import SourceLink from '../components/SourceLink';

type Tab = 'overview' | 'findings' | 'history';
type SortKey = 'severity' | 'file' | 'type';
/** Which findings to show when a number on the overview is clicked. */
type FindingsFilter = { severity?: 'critical' | 'high' | 'medium'; driftClass?: string; file?: string; label?: string };

const severityOrder = { critical: 0, high: 1, medium: 2 };

const EXPORT_FORMATS: { value: ExportFormat; label: string; mime: string; ext: string }[] = [
  { value: 'yaml', label: 'YAML', mime: 'text/yaml', ext: 'yaml' },
  { value: 'json', label: 'JSON', mime: 'application/json', ext: 'json' },
  { value: 'txt', label: 'TXT', mime: 'text/plain', ext: 'txt' },
  { value: 'md', label: 'MD report', mime: 'text/markdown', ext: 'md' },
];

function sortNodes(nodes: UngovernedNode[], sortKey: SortKey): UngovernedNode[] {
  return [...nodes].sort((a, b) => {
    if (sortKey === 'severity') return severityOrder[a.severity] - severityOrder[b.severity];
    if (sortKey === 'file') return a.file.localeCompare(b.file);
    return a.drift_class.localeCompare(b.drift_class);
  });
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'findings', label: 'Recommended fixes' },
  { key: 'history', label: 'History' },
];

export default function Results() {
  const { scanId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const stateResult = (location.state as { result?: ScanResult })?.result;
  // Opened from a link or refreshed: there's no in-page result, so ask the
  // server, which keeps recent results until it's redeployed.
  const [fetched, setFetched] = useState<ScanResult | null>(null);
  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'missing' | 'error'>(stateResult ? 'idle' : 'loading');
  useEffect(() => {
    if (stateResult || !scanId) return;
    let cancelled = false;
    setLoadState('loading');
    getScan(scanId)
      .then((r) => {
        if (cancelled) return;
        setFetched(r);
        setLoadState(r ? 'idle' : 'missing');
      })
      .catch(() => !cancelled && setLoadState('error'));
    return () => {
      cancelled = true;
    };
  }, [scanId, stateResult]);
  const result = stateResult ?? fetched ?? undefined;
  const [tab, setTab] = useState<Tab>('overview');
  const [findingsFilter, setFindingsFilter] = useState<FindingsFilter>({});
  const [findingsSort, setFindingsSort] = useState<SortKey>('severity');

  const openFindings = (filter: FindingsFilter = {}, sort: SortKey = 'severity') => {
    setFindingsFilter(filter);
    setFindingsSort(sort);
    setTab('findings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!result) {
    if (loadState === 'loading') {
      return <div className="text-center py-20 text-verba-muted">Loading report…</div>;
    }
    return (
      <div className="text-center py-20 max-w-md mx-auto">
        <p className="text-white font-medium mb-2">
          {loadState === 'error' ? 'Couldn’t reach Free Scan to load this report.' : 'This report is no longer available.'}
        </p>
        <p className="text-sm text-verba-muted">
          {loadState === 'error'
            ? 'Check your connection and refresh the page.'
            : 'Free Scan keeps recent results for a limited time, and clears them when the site is updated. Scan the repository again to get a fresh report, or download the contract next time to keep a copy.'}
        </p>
        <button onClick={() => navigate('/')} className="mt-4 text-verba-accent hover:underline">
          Start a new scan
        </button>
      </div>
    );
  }

  const noAi = result.gamma_status === 'NO_AI_INTEGRATIONS';

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 text-sm text-verba-muted mb-1">
          <Link to="/" className="hover:text-white transition-colors">Home</Link>
          <span>/</span>
          <span className="text-white">{result.repo_name}</span>
        </div>
        <h1 className="font-display text-2xl text-white">X-VERBA Governance Report</h1>
        {(result.branch || result.subdir) && (
          <p className="text-xs text-verba-muted mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {result.branch && (
              <span>
                Branch <span className="font-mono text-white bg-verba-bg border border-verba-border px-1.5 py-0.5 rounded">{result.branch}</span>
              </span>
            )}
            {result.subdir && (
              <span>
                Folder <span className="font-mono text-white bg-verba-bg border border-verba-border px-1.5 py-0.5 rounded">{result.subdir}/</span>
              </span>
            )}
          </p>
        )}
        <p className="text-sm text-verba-muted mt-1">
          Scanned {result.files_scanned} files &middot; {new Date(result.scan_date).toLocaleDateString()}
          {result.scan_duration_ms > 0 && <> &middot; {(result.scan_duration_ms / 1000).toFixed(1)}s</>}
          {' '}&middot; {result.engine_version ? <>x-verba {result.engine_version}</> : <>engine version not recorded</>}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-verba-border mb-8">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => {
              if (key === 'findings') setFindingsFilter({});
              setTab(key);
            }}
            className={`text-sm pb-3 -mb-px border-b-2 transition-colors ${
              tab === key
                ? 'border-verba-accent text-white font-medium'
                : 'border-transparent text-verba-muted hover:text-white'
            }`}
          >
            {label}
            {key === 'findings' && result.ungoverned_nodes.length > 0 && (
              <span className="ml-2 text-xs bg-verba-red/20 text-verba-red px-1.5 py-0.5 rounded-sm">
                {result.ungoverned_nodes.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <OverviewTab result={result} noAi={noAi} navigate={navigate} openFindings={openFindings} />
      )}
      {tab === 'findings' && (
        <FindingsTab
          result={result}
          scanId={scanId!}
          filter={findingsFilter}
          clearFilter={() => setFindingsFilter({})}
          sortKey={findingsSort}
          setSortKey={setFindingsSort}
        />
      )}
      {tab === 'history' && <HistoryTab repoName={result.repo_name} />}
    </div>
  );
}

// ── Agent actions + VSL gates ─────────────────────────────────────────────────

type Spotlight = ReturnType<typeof useSpotlight>;

function AgentActionsCard({
  actions,
  items,
  spotlight,
  showItem,
}: {
  actions: AgentActions;
  items: BreakdownItem[];
  spotlight: Spotlight;
  showItem: (item: BreakdownItem | null) => void;
}) {
  const { total, tools, model_calls } = actions;
  const allGoverned = total.governed === total.total;
  return (
    <div
      onMouseMove={spotlight.onMouseMove}
      className={`bg-verba-surface border border-verba-border rounded-lg p-5 ${spotlight.className}`}
    >
      <h3 className="text-sm font-medium text-white mb-3">Agent Actions Governed</h3>
      <button
        type="button"
        onClick={() => showItem(null)}
        className={`text-3xl font-medium hover:underline ${allGoverned ? 'text-verba-green' : total.governed === 0 ? 'text-verba-red' : 'text-verba-amber'}`}
        title="Show every agent action in the breakdown"
      >
        {total.governed} / {total.total}
      </button>
      <div className="text-xs text-verba-muted mt-2">
        Tools the agent can call {tools.governed}/{tools.total} &middot; Model calls {model_calls.governed}/{model_calls.total}
      </div>
      {items.length > 0 && (
        <ul className="mt-3 space-y-1">
          {items.map((item) => (
            <li key={`${item.file}:${item.line}`}>
              <button
                type="button"
                onClick={() => showItem(item)}
                className="w-full flex items-center gap-2 text-left text-xs hover:bg-verba-bg rounded px-1 py-0.5"
              >
                <StatusIcon governed={item.governed} />
                <span className="font-mono text-gray-200 truncate">{item.kind === 'model_call' ? item.name : `${item.name}()`}</span>
                <span className="ml-auto text-verba-muted whitespace-nowrap">{item.governed ? 'governed' : 'not governed'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatusIcon({ governed }: { governed: boolean }) {
  return governed ? (
    <span className="text-verba-green" aria-label="Governed">&#x2713;</span>
  ) : (
    <span className="text-verba-red" aria-label="Not governed">&#x2715;</span>
  );
}

// ── The decision points behind the Governance Score ──────────────────────────

const KIND_LABELS: Record<string, string> = {
  agent_tool: 'Tool the agent can call',
  model_call: 'AI model call',
};

const CONSEQUENCE_LABELS: Record<string, string> = {
  external_api_call: 'External API call',
  state_mutation: 'Changes stored data',
  database_write: 'Database write',
  file_write: 'File write',
  irreversible_action: 'Irreversible action',
};

const GOVERNED_BAR = 0.7;
/** The one checkpoint type Structural Gamma counts (x-verba 0.8.0). */
const STRUCTURAL_CHECKPOINT = 'vsl_gate';

function structuralCount(items: BreakdownItem[]): number {
  return items.filter((i) => i.governed && i.checkpoint?.type === STRUCTURAL_CHECKPOINT).length;
}
const BREAKDOWN_PAGE = 100;

function isAgentAction(item: BreakdownItem): boolean {
  return item.kind === 'agent_tool' || item.kind === 'model_call';
}

function kindLabel(item: BreakdownItem): string {
  if (KIND_LABELS[item.kind]) return KIND_LABELS[item.kind];
  const consequence = item.consequence_types[0] ?? item.kind;
  if (CONSEQUENCE_LABELS[consequence]) return CONSEQUENCE_LABELS[consequence];
  const text = consequence.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function checkpointText(item: BreakdownItem): string {
  const cp = item.checkpoint;
  if (item.governed) {
    return cp?.evidence ? `Governed by ${cp.evidence}` : 'Governed by a checkpoint';
  }
  // The engine reports the decorator that registers a tool (e.g. "@tool") as
  // a weak checkpoint. It only makes the function callable by the agent; it
  // checks nothing, so don't call it a checkpoint.
  if (cp?.evidence && /^@[\w.]+$/.test(cp.evidence.trim())) {
    return `No checkpoint in front of it. (${cp.evidence.trim()} only registers it as a tool the agent can call.)`;
  }
  if (cp?.evidence && cp.strength !== null) {
    return (
      `Checkpoint found (${cp.evidence}) but it does not count as governance: ` +
      `strength ${cp.strength.toFixed(1)}, ${GOVERNED_BAR.toFixed(1)} needed.`
    );
  }
  return 'No checkpoint in front of it.';
}

function itemId(item: BreakdownItem): string {
  return `bd-${item.file}-${item.line}`.replace(/[^A-Za-z0-9_-]/g, '-');
}

type BreakdownView = 'all' | 'ungoverned' | 'governed';

function GovernanceBreakdown({
  items,
  view,
  setView,
  highlight,
}: {
  items: BreakdownItem[];
  view: BreakdownView;
  setView: (v: BreakdownView) => void;
  highlight: string | null;
}) {
  const governed = items.filter((i) => i.governed).length;
  const [showAll, setShowAll] = useState(false);
  // Agent actions first (they're what an agent can actually do), then what
  // isn't governed, so the important rows aren't buried in long repos.
  const rank = (i: BreakdownItem) => (isAgentAction(i) ? 0 : 2) + (i.governed ? 1 : 0);
  const matching = items
    .filter((i) => (view === 'all' ? true : view === 'governed' ? i.governed : !i.governed))
    .sort((a, b) => rank(a) - rank(b));
  const highlighted = highlight ? matching.findIndex((i) => itemId(i) === highlight) : -1;
  const limit = showAll || highlighted >= BREAKDOWN_PAGE ? matching.length : BREAKDOWN_PAGE;
  const shown = matching.slice(0, limit);
  const agentCount = items.filter(isAgentAction).length;
  const views: { key: BreakdownView; label: string }[] = [
    { key: 'all', label: `All ${items.length}` },
    { key: 'ungoverned', label: `Not governed ${items.length - governed}` },
    { key: 'governed', label: `Governed ${governed}` },
  ];
  return (
    <section id="breakdown" className="bg-verba-surface border border-verba-border rounded-lg p-5 mb-6 scroll-mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h3 className="text-sm font-medium text-white">What the Governance Score counts</h3>
        <div className="flex gap-1">
          {views.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => setView(v.key)}
              className={`text-xs px-2.5 py-1 rounded-none transition-all ${
                view === v.key
                  ? 'bg-verba-accent text-verba-bg font-medium'
                  : 'bg-verba-bg border border-verba-border text-verba-muted hover:text-white'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-verba-muted mb-4">
        {governed} of {items.length} consequential decision points have a checkpoint: places where code calls a model,
        runs an agent tool, or changes data, files or outside systems. Provisional Γ = {governed} &divide; {items.length}
        {structuralCount(items) > 0 && (
          <>; Structural Γ counts the {structuralCount(items)} behind a VSL gate</>
        )}
        .{agentCount > 0 && <> The agent&apos;s own actions ({agentCount}) are listed first.</>}
      </p>
      {shown.length === 0 && <p className="text-xs text-verba-muted">Nothing in this view.</p>}
      <ul className="divide-y divide-verba-border">
        {shown.map((item) => {
          const id = itemId(item);
          return (
            <li
              key={id}
              id={id}
              className={`py-3 flex gap-3 scroll-mt-24 rounded transition-colors ${highlight === id ? 'bg-verba-accent/10' : ''}`}
            >
              <div className="pt-0.5 w-4 text-center"><StatusIcon governed={item.governed} /></div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm text-white font-mono break-all">
                    {item.kind === 'agent_tool' ? `${item.name}()` : item.name}
                  </span>
                  <span className="text-xs text-verba-muted">{kindLabel(item)}</span>
                  {item.checkpoint?.type === STRUCTURAL_CHECKPOINT && (
                    <span className="label-mono !text-verba-accent">VSL gate</span>
                  )}
                </div>
                <div className={`text-xs mt-1 ${item.governed ? 'text-verba-green' : 'text-verba-amber'}`}>
                  {checkpointText(item)}
                </div>
                <SourceLink file={item.file} line={item.line} url={item.source_url} className="text-xs mt-1" />
              </div>
            </li>
          );
        })}
      </ul>
      {matching.length > shown.length && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-3 text-xs text-verba-accent hover:underline"
        >
          Show all {matching.length} ({matching.length - shown.length} more)
        </button>
      )}
    </section>
  );
}

function VslGatesCard({
  vsl,
  items,
  spotlight,
  showItem,
}: {
  vsl: VslSummary;
  items: BreakdownItem[];
  spotlight: Spotlight;
  showItem: (item: BreakdownItem) => void;
}) {
  const kinds = Object.entries(vsl.gates_by_kind).sort(([a], [b]) => a.localeCompare(b));
  return (
    <div
      onMouseMove={spotlight.onMouseMove}
      className={`bg-verba-surface border border-verba-accent/40 rounded-lg p-5 ${spotlight.className}`}
    >
      <h3 className="text-sm font-medium text-white mb-3">VSL Gates Recognised</h3>
      <div className="flex items-baseline gap-3">
        <div className="text-3xl font-medium text-verba-accent">{vsl.gates_total}</div>
        <div className="text-xs text-verba-muted">{kinds.map(([k, n]) => `${n} ${k}`).join(' · ')}</div>
      </div>
      <ul className="mt-3 space-y-2">
        {vsl.gates.map((g) => {
          const guarded = g.name ? items.filter((i) => i.checkpoint?.evidence?.includes(`'${g.name}'`)) : [];
          return (
            <li key={`${g.kind}-${g.location}`} className="text-xs text-gray-300">
              <span className="text-verba-muted">{g.kind}</span> {g.name ?? '(unnamed)'}
              <SourceLink file={g.location.replace(/:\d+$/, '')} line={Number(g.location.split(':').pop())} url={g.source_url} className="ml-1" compact />
              {guarded.length > 0 && (
                <div className="text-verba-muted mt-0.5">
                  Guards:{' '}
                  {guarded.map((i, n) => (
                    <span key={`${i.file}:${i.line}`}>
                      {n > 0 && ', '}
                      <button type="button" onClick={() => showItem(i)} className="font-mono text-verba-accent hover:underline">
                        {i.kind === 'agent_tool' ? `${i.name}()` : i.name}
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-verba-muted mt-3">
        {vsl.records_actions
          ? 'The code records gate decisions and actions, so a VSL ledger can show whether each gate decided before its action ran.'
          : vsl.records_gate_decisions
            ? 'The code records gate decisions but not the actions, so a ledger cannot yet show that each gate decided first.'
            : 'Credited from their wiring, and counted in Structural Γ. Whether they hold at runtime is shown by a VSL ledger, not by a scan.'}
      </p>
    </div>
  );
}

function HumanAuthorisationCard({ items, spotlight }: { items: HumanAuthorisation[]; spotlight: Spotlight }) {
  return (
    <div
      onMouseMove={spotlight.onMouseMove}
      className={`bg-verba-surface border border-verba-green/40 rounded-lg p-5 ${spotlight.className}`}
    >
      <h3 className="text-sm font-medium text-white mb-3">Human Authorisation</h3>
      <ul className="space-y-2">
        {items.map((h) => (
          <li key={`${h.kind}-${h.location}`} className="text-xs text-gray-300">
            <span className="text-verba-green">{h.kind}</span>
            <div className="text-verba-muted">{h.evidence}</div>
            <SourceLink file={h.location.replace(/:\d+$/, '')} line={Number(h.location.split(':').pop())} url={h.source_url} />
          </li>
        ))}
      </ul>
      <p className="text-xs text-verba-muted mt-3">
        Recognised from the code: an action that cannot run without a person&apos;s approval.
      </p>
    </div>
  );
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  ABOVE_THRESHOLD: { label: 'Well governed', className: 'text-verba-green' },
  PARTIAL_COVERAGE: { label: 'Partial coverage', className: 'text-verba-amber' },
  BELOW_THRESHOLD: { label: 'Significant gaps', className: 'text-verba-red' },
  NO_CONSEQUENTIAL_ACTIONS: { label: 'Nothing to score', className: 'text-verba-muted' },
};

/**
 * The Structural Gamma line: a score where the code declares VSL gates, "not
 * available" where it declares none, or nothing for scans from before 0.8.0.
 */
function StructuralLine({ result, breakdown }: { result: ScanResult; breakdown: BreakdownItem[] }) {
  if (result.structural_gamma === undefined) return null;
  if (result.structural_gamma === null) {
    return (
      <li className="text-verba-muted">
        <GlossaryTerm id="STRUCTURAL_GAMMA">Structural Γ</GlossaryTerm>: not available. The code declares no VSL gates,
        the only checkpoints that count toward it.
      </li>
    );
  }
  const behindGate = structuralCount(breakdown);
  return (
    <li>
      <strong className="text-white">{behindGate} of {breakdown.length}</strong> are behind a declared VSL gate, so{' '}
      <GlossaryTerm id="STRUCTURAL_GAMMA">Structural Γ</GlossaryTerm> is{' '}
      <strong className="text-white">{result.structural_gamma.toFixed(2)}</strong>.
    </li>
  );
}

// ── Overview tab ──────────────────────────────────────────────────────────────

const FILES_SHOWN = 5;

const BAND_TEXT: Record<string, string> = {
  ABOVE_THRESHOLD: 'Γ is 0.9 or more, the bar for well governed.',
  PARTIAL_COVERAGE: 'Γ is between 0.5 and 0.9; 0.9 or more counts as well governed.',
  BELOW_THRESHOLD: 'Γ is below 0.5; 0.9 or more counts as well governed.',
  NO_CONSEQUENTIAL_ACTIONS: 'No consequential decision points were found, so there is nothing to score. That is not a failing score.',
};

/** "0.75", or "n/a" when there was nothing to score. */
function gammaText(result: ScanResult): string {
  return result.gamma_status === 'NO_CONSEQUENTIAL_ACTIONS' ? 'n/a' : result.gamma.toFixed(2);
}

function fixesBySeverity(result: ScanResult): string {
  return (['critical', 'high', 'medium'] as const)
    .filter((sev) => result.severity_breakdown[sev])
    .map((sev) => `${result.severity_breakdown[sev]} ${sev}`)
    .join(', ');
}

// One verdict for the whole report, worked out from the same numbers as the
// Governance Score, so the top of the page can never contradict the score.
function Verdict({
  result,
  breakdown,
  showUngoverned,
  openFindings,
}: {
  result: ScanResult;
  breakdown: BreakdownItem[];
  showUngoverned: () => void;
  openFindings: () => void;
}) {
  const governed = breakdown.filter((i) => i.governed).length;
  const ungoverned = breakdown.length - governed;
  const fixes = result.ungoverned_nodes.length;
  const actions = result.agent_actions?.total;
  const allClear = result.gamma_status === 'ABOVE_THRESHOLD' && ungoverned === 0 && fixes === 0;
  const status = STATUS_LABELS[result.gamma_status] ?? STATUS_LABELS.BELOW_THRESHOLD;
  const border = allClear
    ? 'border-verba-green/40'
    : result.gamma_status === 'NO_CONSEQUENTIAL_ACTIONS'
      ? 'border-verba-border'
      : result.gamma_status === 'PARTIAL_COVERAGE'
        ? 'border-verba-amber/40'
        : 'border-verba-red/40';

  return (
    <div className={`mb-6 bg-verba-surface border rounded-lg p-6 ${border}`}>
      <h2 className={`font-display text-lg mb-2 ${allClear ? 'text-verba-green' : status.className}`}>
        {allClear ? 'No governance gaps found' : status.label}
      </h2>
      <ul className="text-sm text-gray-300 space-y-1">
        {breakdown.length > 0 ? (
          <li>
            <strong className="text-white">{governed} of {breakdown.length}</strong> consequential decision points have a
            checkpoint the scan can see, so the Governance Score (
            <GlossaryTerm id="GAMMA">Provisional Γ</GlossaryTerm>) is{' '}
            <strong className="text-white">{gammaText(result)}</strong>.{' '}
            <span className="text-verba-muted">{BAND_TEXT[result.gamma_status] ?? ''}</span>
          </li>
        ) : (
          <li>
            Governance Score (<GlossaryTerm id="GAMMA">Provisional Γ</GlossaryTerm>){' '}
            <strong className="text-white">{gammaText(result)}</strong>.{' '}
            <span className="text-verba-muted">{BAND_TEXT[result.gamma_status] ?? ''}</span>
          </li>
        )}
        <StructuralLine result={result} breakdown={breakdown} />
        {actions && actions.total > 0 && (
          <li>
            <strong className={actions.governed === actions.total ? 'text-verba-green' : actions.governed === 0 ? 'text-verba-red' : 'text-verba-amber'}>
              {actions.governed} of {actions.total}
            </strong>{' '}
            actions the agent can take (tools it can call and model calls) are governed.
          </li>
        )}
        {fixes > 0 ? (
          <li>
            X-VERBA has <strong className="text-white">{fixes} recommended {fixes === 1 ? 'fix' : 'fixes'}</strong> ({fixesBySeverity(result)}).
          </li>
        ) : ungoverned > 0 ? (
          <li className="text-verba-muted">
            X-VERBA has no specific fix recommendations for this code, but the {ungoverned} decision points without a check
            are listed below.
          </li>
        ) : null}
      </ul>
      {!allClear && (ungoverned > 0 || fixes > 0) && (
        <div className="flex flex-wrap gap-3 mt-4">
          {ungoverned > 0 && (
            <button
              type="button"
              onClick={showUngoverned}
              className="bg-verba-accent hover:bg-verba-accent-hover text-verba-bg px-4 py-2 rounded-none text-sm font-medium"
            >
              See what isn&apos;t governed ({ungoverned})
            </button>
          )}
          {fixes > 0 && (
            <button
              type="button"
              onClick={openFindings}
              className="border border-verba-border hover:border-verba-accent text-white px-4 py-2 rounded-lg text-sm"
            >
              View recommended fixes ({fixes})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function OverviewTab({
  result,
  noAi,
  navigate,
  openFindings,
}: {
  result: ScanResult;
  noAi: boolean;
  navigate: ReturnType<typeof useNavigate>;
  openFindings: (filter?: FindingsFilter, sort?: SortKey) => void;
}) {
  const dcEntries = Object.entries(result.drift_class_summary).sort((a, b) => b[1] - a[1]);
  const spotlight = useSpotlight();
  const breakdown = result.breakdown ?? [];
  const agentItems = breakdown.filter((i) => i.kind === 'agent_tool' || i.kind === 'model_call');
  const governedCount = breakdown.filter((i) => i.governed).length;
  const [view, setView] = useState<BreakdownView>('all');
  const [highlight, setHighlight] = useState<string | null>(null);

  // Open the breakdown, optionally on one item, and scroll to it.
  const showItem = (item: BreakdownItem | null, nextView: BreakdownView = 'all') => {
    setView(nextView);
    const id = item ? itemId(item) : 'breakdown';
    setHighlight(item ? id : null);
    // One item: centre it. The whole list: start at its heading (centring a
    // long section would land halfway down the list).
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: item ? 'center' : 'start' }),
    );
  };

  if (noAi) {
    return (
      <div className="bg-verba-surface border border-verba-border rounded-lg p-8 text-center">
        <div className="text-4xl mb-4">&#x1F50D;</div>
        <h2 className="font-display text-lg text-white mb-2">No AI Integrations Detected</h2>
        <p className="text-sm text-verba-muted max-w-md mx-auto mb-4">
          X-Verba scanned <strong className="text-white">{result.files_scanned} files</strong> in{' '}
          <strong className="text-white">{result.repo_name}</strong> and found no AI SDK calls.
        </p>
        <button
          onClick={() => navigate('/')}
          className="bg-verba-accent hover:bg-verba-accent-hover text-verba-bg px-6 py-2.5 rounded-none transition-all text-sm font-medium"
        >
          Scan Another Repo
        </button>
      </div>
    );
  }

  return (
    <div>
      <Verdict
        result={result}
        breakdown={breakdown}
        showUngoverned={() => showItem(null, 'ungoverned')}
        openFindings={() => openFindings()}
      />

      {/* Score + summary grid */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div
          onMouseMove={spotlight.onMouseMove}
          className={`bg-verba-surface border border-verba-border rounded-lg p-4 sm:col-span-1 transition-transform hover:-translate-y-0.5 ${spotlight.className}`}
        >
          <p className="label-mono mb-2">Governance Score</p>
          <GammaGauge
            value={result.gamma_status === 'NO_CONSEQUENTIAL_ACTIONS' ? null : result.gamma}
            size="sm"
            label="Provisional Γ"
          />
          {result.structural_gamma !== undefined && (
            <div className="mt-1">
              <GammaGauge
                value={result.structural_gamma}
                size="sm"
                label="Structural Γ"
                glossaryId="STRUCTURAL_GAMMA"
              />
            </div>
          )}
          <div className="text-xs text-verba-muted mt-2">
            Share of consequential decision points with a checkpoint; Structural counts declared VSL gates only
          </div>
          {breakdown.length > 0 && (
            <button type="button" onClick={() => showItem(null)} className="text-xs text-verba-accent hover:underline mt-1">
              {governedCount} of {breakdown.length} governed &rarr; see which
            </button>
          )}
        </div>
        {breakdown.length > 0 ? (
          <button
            type="button"
            onMouseMove={spotlight.onMouseMove}
            onClick={() => showItem(null, 'ungoverned')}
            disabled={breakdown.length === governedCount}
            className={`flex flex-col items-start justify-start text-left bg-verba-surface border border-verba-border rounded-lg p-4 transition-transform enabled:hover:-translate-y-0.5 enabled:hover:border-verba-accent ${spotlight.className}`}
          >
            <div className={`text-3xl font-medium ${breakdown.length === governedCount ? 'text-verba-green' : 'text-white'}`}>
              {breakdown.length - governedCount}
            </div>
            <div className="text-sm text-verba-muted">Not governed</div>
            <div className="text-xs text-verba-muted mt-1">decision points with no governance check</div>
            {breakdown.length > governedCount && <div className="text-xs text-verba-accent mt-1">See which &rarr;</div>}
          </button>
        ) : (
          <div className="bg-verba-surface border border-verba-border rounded-lg p-4">
            <div className="text-sm text-verba-muted">Not governed</div>
            <div className="text-xs text-verba-muted mt-1">
              Not reported for this scan (needs x-verba 0.7.0 or later).
            </div>
          </div>
        )}
        <div
          onMouseMove={spotlight.onMouseMove}
          className={`bg-verba-surface border border-verba-border rounded-lg p-4 transition-transform hover:-translate-y-0.5 ${spotlight.className}`}
        >
          <button
            type="button"
            onClick={() => openFindings()}
            disabled={result.ungoverned_nodes.length === 0}
            className="text-left enabled:hover:underline"
          >
            <div className="text-3xl font-medium text-white">{result.ungoverned_nodes.length}</div>
            <div className="text-sm text-verba-muted">Recommended fixes</div>
          </button>
          {result.ungoverned_nodes.length > 0 && (
            <>
              <div className="text-xs text-verba-muted mt-1">
                in {result.files_affected} {result.files_affected === 1 ? 'file' : 'files'}
              </div>
              <ul className="mt-1 space-y-0.5">
                {Array.from(new Set(result.ungoverned_nodes.map((n) => n.file)))
                  .slice(0, FILES_SHOWN)
                  .map((file) => (
                    <li key={file}>
                      <button
                        type="button"
                        onClick={() => openFindings({ file, label: file }, 'file')}
                        className="text-xs font-mono text-verba-accent hover:underline break-all text-left"
                      >
                        {file}
                      </button>
                    </li>
                  ))}
                {result.files_affected > FILES_SHOWN && (
                  <li>
                    <button type="button" onClick={() => openFindings()} className="text-xs text-verba-accent hover:underline">
                      and {result.files_affected - FILES_SHOWN} more &rarr;
                    </button>
                  </li>
                )}
              </ul>
            </>
          )}
        </div>
        <div
          onMouseMove={spotlight.onMouseMove}
          className={`bg-verba-surface border border-verba-border rounded-lg p-4 transition-transform hover:-translate-y-0.5 ${spotlight.className}`}
        >
          <div className={`text-xl font-medium ${(STATUS_LABELS[result.gamma_status] ?? STATUS_LABELS.BELOW_THRESHOLD).className}`}>
            {STATUS_LABELS[result.gamma_status]?.label ?? result.gamma_status}
          </div>
          <div className="text-sm text-verba-muted">Governance Status</div>
          <div className="text-xs text-verba-muted mt-1">
            From the score: below 0.5 significant gaps, 0.5 to 0.9 partial, 0.9 or more well governed.
          </div>
        </div>
      </div>

      {/* Agent actions, VSL gates, human authorisation (CLI 0.7.0+) */}
      {(result.agent_actions?.total.total || result.vsl?.detected || result.human_authorisations?.length) ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {result.agent_actions && result.agent_actions.total.total > 0 && (
            <AgentActionsCard actions={result.agent_actions} items={agentItems} spotlight={spotlight} showItem={showItem} />
          )}
          {result.vsl?.detected && <VslGatesCard vsl={result.vsl} items={breakdown} spotlight={spotlight} showItem={showItem} />}
          {result.human_authorisations && result.human_authorisations.length > 0 && (
            <HumanAuthorisationCard items={result.human_authorisations} spotlight={spotlight} />
          )}
        </div>
      ) : null}

      {breakdown.length > 0 && (
        <GovernanceBreakdown items={breakdown} view={view} setView={setView} highlight={highlight} />
      )}

      {/* Severity + Agent Frameworks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div
          onMouseMove={spotlight.onMouseMove}
          className={`bg-verba-surface border border-verba-border rounded-lg p-5 ${spotlight.className}`}
        >
          <h3 className="text-sm font-medium text-white mb-3">Recommended fixes by severity</h3>
          <div className="space-y-2">
            {(['critical', 'high', 'medium'] as const).map((sev) => {
              const count = result.severity_breakdown[sev] || 0;
              const max = Math.max(1, ...Object.values(result.severity_breakdown));
              const color = sev === 'critical' ? 'bg-verba-red' : sev === 'high' ? 'bg-verba-amber' : 'bg-verba-muted';
              return (
                <button
                  key={sev}
                  type="button"
                  disabled={count === 0}
                  onClick={() => openFindings({ severity: sev, label: `${sev} severity` })}
                  className="w-full flex items-center gap-3 rounded enabled:hover:bg-verba-bg enabled:cursor-pointer"
                  title={count ? `Show the ${sev} findings` : undefined}
                >
                  <span className="w-16 text-left text-xs text-verba-muted capitalize">{sev}</span>
                  <div className="flex-1 h-2 bg-verba-bg rounded-sm overflow-hidden">
                    <div className={`h-full ${color}`} style={{ width: `${(count / max) * 100}%` }} />
                  </div>
                  <span className={`text-xs w-4 text-right ${count ? 'text-verba-accent' : 'text-white'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scoped to the 3 agentic frameworks this tool governs (LangChain,
            LangGraph, OpenAI Agents SDK) — no raw provider SDK badges (no
            Anthropic/Google/Cohere/etc.), since a direct provider API call
            isn't an agent-orchestration pattern this tool is about. */}
        <div
          onMouseMove={spotlight.onMouseMove}
          className={`bg-verba-surface border border-verba-border rounded-lg p-5 ${spotlight.className}`}
        >
          <h3 className="text-sm font-medium text-white mb-3">Agent Frameworks Detected</h3>
          <div className="flex flex-wrap gap-2">
            {result.frameworks_detected.length === 0 && (
              <span className="text-xs text-verba-muted">No agent frameworks detected</span>
            )}
            {result.frameworks_detected.map((fw) => (
              <span key={fw} className="text-xs bg-verba-bg border border-verba-border text-gray-300 px-2 py-1 rounded-sm">
                {fw}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Drift class breakdown */}
      {dcEntries.length > 0 && (
        <div
          onMouseMove={spotlight.onMouseMove}
          className={`bg-verba-surface border border-verba-border rounded-lg p-5 mb-6 ${spotlight.className}`}
        >
          <h3 className="text-sm font-medium text-white mb-3">Recommended fixes by drift class</h3>
          <div className="space-y-2">
            {dcEntries.map(([code, count]) => {
              const node = result.ungoverned_nodes.find((n) => n.drift_class === code);
              return (
                <div key={code} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GlossaryTerm id={code}>
                      <span className="font-mono text-sm text-verba-accent">{code}</span>
                    </GlossaryTerm>
                    <span className="text-sm text-gray-400">{node?.drift_class_name || code}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openFindings({ driftClass: code, label: node?.drift_class_name || code })}
                    className="text-sm text-verba-accent font-mono hover:underline"
                  >
                    {count} {count === 1 ? 'instance' : 'instances'} &rarr;
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CTA */}
      {result.ungoverned_nodes.length > 0 && (
        <div className="bg-verba-surface border-2 border-verba-accent/60 rounded-lg p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-white font-medium mb-1">
              {result.ungoverned_nodes.length} recommended {result.ungoverned_nodes.length === 1 ? 'fix' : 'fixes'}
              {' '}
              <span className="text-verba-muted font-normal">({fixesBySeverity(result)})</span>
            </h3>
            <p className="text-sm text-verba-muted">
              Each comes with a plain-English explanation and a suggested change. Export them as a governance contract
              to work through.
            </p>
          </div>
          <button
            onClick={() => openFindings()}
            className="bg-verba-accent hover:bg-verba-accent-hover text-verba-bg px-5 py-2.5 rounded-none transition-all text-sm font-medium whitespace-nowrap"
          >
            View recommended fixes
          </button>
        </div>
      )}
    </div>
  );
}

// ── Findings tab (findings list + export) ────────────────────────────────────

function FindingsTab({
  result,
  scanId,
  filter,
  clearFilter,
  sortKey,
  setSortKey,
}: {
  result: ScanResult;
  scanId: string;
  filter: FindingsFilter;
  clearFilter: () => void;
  sortKey: SortKey;
  setSortKey: (key: SortKey) => void;
}) {
  const [format, setFormat] = useState<ExportFormat>('yaml');
  const [contract, setContract] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setContract(null);
    getContract(scanId, format)
      .then(setContract)
      .catch(() => setContract('Failed to load contract. Try scanning again.'));
  }, [scanId, format]);

  const filtered = result.ungoverned_nodes.filter(
    (n) =>
      (!filter.severity || n.severity === filter.severity) &&
      (!filter.driftClass || n.drift_class === filter.driftClass) &&
      (!filter.file || n.file === filter.file),
  );
  const sorted = sortNodes(filtered, sortKey);
  const filtering = Boolean(filter.severity || filter.driftClass || filter.file);
  const formatMeta = EXPORT_FORMATS.find((f) => f.value === format)!;

  const handleDownload = () => {
    if (!contract) return;
    const blob = new Blob([contract], { type: formatMeta.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `governance.${formatMeta.ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (!contract) return;
    await navigator.clipboard.writeText(contract);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (result.ungoverned_nodes.length === 0) {
    const ungoverned = (result.breakdown ?? []).filter((i) => !i.governed).length;
    return (
      <p className="text-sm text-verba-muted">
        X-VERBA has no specific fix recommendations for this code.
        {ungoverned > 0 && (
          <>
            {' '}That doesn&apos;t mean it&apos;s fully governed: {ungoverned} decision points have no governance check. See
            &ldquo;What the Governance Score counts&rdquo; on the Overview tab.
          </>
        )}
      </p>
    );
  }

  return (
    <div>
      {/* Contract stats + export — placed above the findings list so it's
          visible without scrolling past every finding card first. */}
      <div className="bg-verba-surface border border-verba-border rounded-lg p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex gap-6 text-sm">
            <div>
              <div className="text-verba-muted text-xs">Contract size</div>
              <div className="text-white font-mono">{result.contract_size_kb} KB</div>
            </div>
            <div>
              <div className="text-verba-muted text-xs">Pre-Nodes</div>
              <div className="text-white font-mono">{result.pre_nodes_count}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-verba-bg border border-verba-border rounded-lg p-1">
              {EXPORT_FORMATS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFormat(f.value)}
                  className={`text-xs px-3 py-1.5 rounded-none transition-all ${
                    format === f.value
                      ? 'bg-verba-accent text-verba-bg font-medium'
                      : 'text-verba-muted hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              onClick={handleDownload}
              disabled={!contract}
              className="bg-verba-accent hover:bg-verba-accent-hover disabled:opacity-50 text-verba-bg px-4 py-2 rounded-none transition-all text-sm font-medium"
            >
              Export
            </button>
            <button
              onClick={handleCopy}
              disabled={!contract}
              className="bg-verba-bg border border-verba-border hover:border-verba-accent disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-all text-sm"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button
              onClick={() => setShowPreview(!showPreview)}
              className="text-verba-muted hover:text-white text-sm px-2"
            >
              {showPreview ? 'Hide' : 'Preview'}
            </button>
          </div>
        </div>

        {showPreview && contract && (
          <pre className="bg-verba-bg border border-verba-border rounded-lg p-4 overflow-x-auto text-xs font-mono text-gray-300 max-h-96 overflow-y-auto">
            {contract}
          </pre>
        )}
      </div>

      {filtering && (
        <div className="flex flex-wrap items-center gap-2 mb-4 text-sm">
          <span className="text-verba-muted">
            Showing {sorted.length} of {result.ungoverned_nodes.length} findings:
          </span>
          <span className={`text-white ${filter.file ? 'font-mono break-all' : 'capitalize'}`}>{filter.label}</span>
          <button type="button" onClick={clearFilter} className="text-xs text-verba-accent hover:underline">
            Show all
          </button>
        </div>
      )}

      {/* Sort controls */}
      <div className="flex items-center gap-2 mb-6">
        <span className="text-xs text-verba-muted">Sort by:</span>
        {(['severity', 'file', 'type'] as SortKey[]).map((key) => (
          <button
            key={key}
            onClick={() => setSortKey(key)}
            className={`text-xs px-3 py-1 rounded-none transition-all ${
              sortKey === key
                ? 'bg-verba-accent text-verba-bg font-medium'
                : 'bg-verba-surface border border-verba-border text-verba-muted hover:text-white'
            }`}
          >
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>

      {/* Finding cards */}
      <div className="space-y-4 mb-8">
        {sorted.map((node, i) => (
          // Keyed by file+line+drift_class, not just file+line: a single call
          // site typically produces BOTH a DC-I11 and a DC-S7 finding at the
          // same location, so file:line alone collided into duplicate React
          // keys. With duplicate keys, React's reconciliation doesn't reorder
          // the DOM correctly when the sort key changes — this was the actual
          // cause of "Sort by" appearing to do nothing. The engine can also
          // report two gaps of one type on one line (AutoGPT does), so the
          // finding's position in the scan result makes the key unique while
          // still following the finding through a re-sort.
          <FindingCard
            key={`${node.file}:${node.line}:${node.drift_class}:${result.ungoverned_nodes.indexOf(node)}`}
            node={node}
            index={i}
          />
        ))}
      </div>
    </div>
  );
}

// ── History tab ───────────────────────────────────────────────────────────────

function HistoryTab({ repoName }: { repoName: string }) {
  const [entries, setEntries] = useState<ScanHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getScanHistory(repoName)
      .then(setEntries)
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [repoName]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin text-verba-accent text-2xl">&#x25CE;</div>
      </div>
    );
  }

  if (entries.length < 2) {
    return (
      <div className="bg-verba-surface border border-verba-border rounded-lg p-8 text-center text-verba-muted text-sm">
        Run a second scan on this repo to start tracking your Gamma trend here.
      </div>
    );
  }

  const current = entries[entries.length - 1];
  const prev = entries[entries.length - 2];
  const delta = current.gamma - prev.gamma;
  const trend = delta > 0 ? 'Improving' : delta < 0 ? 'Degrading' : 'Stable';

  return (
    <div>
      <div className="mb-6">
        <TrendChart entries={entries} />
      </div>

      <div className="space-y-3 mb-6">
        {[...entries].reverse().map((entry) => (
          <div
            key={entry.scan_id}
            className="bg-verba-surface border border-verba-border rounded-lg p-4 flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-300">
                {new Date(entry.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
              </span>
              <GammaGauge value={entry.gamma} size="sm" />
            </div>
            <span className="text-sm text-verba-muted">{entry.node_count} ungoverned nodes</span>
          </div>
        ))}
      </div>

      <div className="bg-verba-surface border border-verba-border rounded-lg p-4">
        <span className="text-sm text-verba-muted">Trend: </span>
        <span className={`text-sm font-medium ${delta > 0 ? 'text-verba-green' : delta < 0 ? 'text-verba-red' : 'text-verba-muted'}`}>
          {trend} ({delta > 0 ? '+' : ''}{delta.toFixed(2)} this scan)
        </span>
      </div>
    </div>
  );
}
