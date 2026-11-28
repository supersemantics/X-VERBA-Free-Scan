import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import GammaGauge from '../components/GammaGauge';
import { getRecentScans } from '../lib/recentScans';
import { FEATURED_SCANS } from '../data/featuredScans';
import { useSpotlight } from '../hooks/useSpotlight';

const CLI_URL = 'https://github.com/supersemantics/X-verba-CLI';

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return 'just now';
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// ── Content: How to, How it works, What it supports ─────────────────────────

const HOW_TO: { title: string; body: ReactNode }[] = [
  {
    title: 'Paste a GitHub link',
    body: (
      <>
        A public repository, a branch (<code className="font-mono text-verba-olive whitespace-nowrap">…/tree/branch</code>), a folder,
        or just <code className="font-mono text-verba-olive whitespace-nowrap">org/repo</code>.
      </>
    ),
  },
  {
    title: 'Press Scan',
    body: 'Nothing to install and no sign-in. Large repositories can take a couple of minutes; the copy of your code is deleted when the scan ends.',
  },
  {
    title: 'Read the report',
    body: 'See which actions have a checkpoint and which do not, with a fix for each gap. Export it as YAML, JSON, Markdown or text, or share the link.',
  },
];

const PIPELINE: { step: string; title: string; body: string }[] = [
  {
    step: 'Clone',
    title: 'Fetch a read-only copy',
    body: 'A shallow clone of the link you gave. It is deleted as soon as the scan finishes.',
  },
  {
    step: 'Find',
    title: 'Find what the agent can do',
    body: 'Every consequential decision point: model calls, tools the model can call, and code with side effects such as writes, payments, emails and external calls.',
  },
  {
    step: 'Check',
    title: 'Look for a checkpoint in front',
    body: 'A guard that stops the action before it runs: a permission or validation check, a human approval, or a declared VSL gate.',
  },
  {
    step: 'Score',
    title: 'Report Gamma (Γ) and the gaps',
    body: 'Γ is the share of those decision points with a checkpoint. Each gap comes with where it is and what to add.',
  },
];

const SUPPORTS: { title: string; items: { name: string; note?: string }[]; foot?: ReactNode }[] = [
  {
    title: 'Languages',
    items: [
      { name: 'Python', note: 'full analysis of the syntax tree' },
      { name: 'TypeScript / JavaScript', note: 'pattern analysis, JSX and TSX included' },
      { name: 'C#', note: 'pattern analysis' },
      { name: 'Go, Rust', note: 'pattern analysis' },
    ],
    foot: 'Java, Ruby and PHP files are counted but not analysed.',
  },
  {
    title: 'AI frameworks',
    items: [
      { name: 'OpenAI', note: 'including the OpenAI Agents SDK' },
      { name: 'LangChain' },
      { name: 'LangGraph', note: 'Python and LangGraph.js' },
      {
        name: 'Agent tools',
        note: 'also from Microsoft Agent Framework, Vercel AI SDK, Mastra, Semantic Kernel and MCP servers',
      },
    ],
    foot: (
      <>
        Anthropic, Gemini, Bedrock, Mistral and others: run the{' '}
        <a href={CLI_URL} target="_blank" rel="noopener noreferrer" className="text-verba-accent hover:underline">
          x-verba CLI
        </a>{' '}
        with <code className="font-mono text-verba-olive whitespace-nowrap">--all-frameworks</code>.
      </>
    ),
  },
  {
    title: 'VSL gates',
    items: [
      { name: 'Python', note: 'vsl-core, LangGraph, LangChain, Microsoft Agent Framework, Agent Governance Toolkit, ROS 2' },
      { name: 'TypeScript', note: 'vsl-core, LangGraph.js' },
      { name: 'C#', note: 'VSL-Core.NET, Microsoft Agent Framework' },
    ],
    foot: 'Gates are credited from their wiring, and are the only checkpoints that count toward Structural Γ.',
  },
  {
    title: 'Scope',
    items: [
      { name: 'Public GitHub repositories', note: 'repo, branch, tag or folder links' },
      { name: 'Static analysis', note: 'the code is read, never run' },
      { name: 'Fair use', note: 'up to 8 scans per visitor every 10 minutes' },
    ],
    foot: (
      <>
        Private code or CI: run the open-source{' '}
        <a href={CLI_URL} target="_blank" rel="noopener noreferrer" className="text-verba-accent hover:underline">
          x-verba CLI
        </a>{' '}
        locally (<code className="font-mono text-verba-olive whitespace-nowrap">pip install x-verba</code>).
      </>
    ),
  },
];

// ── Pieces ─────────────────────────────────────────────────────────────────────

function SectionHeading({ id, label, title, children }: { id: string; label: string; title: string; children?: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 mb-8 max-w-2xl">
      <p className="label-mono mb-3">{label}</p>
      <h2 className="font-display text-3xl sm:text-4xl text-white">{title}</h2>
      {children && <p className="text-base text-verba-muted mt-4">{children}</p>}
    </div>
  );
}

/** A fine-line diagram of the four steps, drawn to match the website's graphics. */
function PipelineDiagram() {
  const boxes = PIPELINE.map((p) => p.step);
  return (
    <svg viewBox="0 0 880 72" className="w-full h-auto hidden md:block mb-8" role="img" aria-label="Clone, find, check, score">
      <defs>
        <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M0,0 L8,4 L0,8" fill="none" stroke="#646A5B" strokeWidth="1" />
        </marker>
      </defs>
      {boxes.map((label, i) => {
        const x = 8 + i * 220;
        const last = i === boxes.length - 1;
        return (
          <g key={label}>
            <rect
              x={x}
              y={12}
              width={180}
              height={48}
              rx={8}
              fill={last ? 'rgba(208,250,130,0.06)' : 'none'}
              stroke={last ? '#D0FA82' : 'rgba(240,240,231,0.22)'}
              strokeWidth={1}
            />
            <text x={x + 16} y={41} fill={last ? '#D0FA82' : '#F0F0E7'} fontFamily="IBM Plex Mono, monospace" fontSize="13" letterSpacing="1">
              {`0${i + 1}  ${label.toUpperCase()}`}
            </text>
            {!last && (
              <line x1={x + 186} y1={36} x2={x + 214} y2={36} stroke="#646A5B" strokeWidth={1} markerEnd="url(#arrow)" />
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function Landing() {
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState('');
  const [openingFeatured, setOpeningFeatured] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const recentScans = getRecentScans();
  const spotlight = useSpotlight();

  // Header links (/#how-it-works, /#supports) land on their section.
  useEffect(() => {
    if (!location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  }, [location.hash]);

  // The server loads the same featured results at startup, so export,
  // history and the shareable link all work without uploading anything.
  const openFeatured = (slug: string) => {
    const featured = FEATURED_SCANS.find((f) => f.slug === slug);
    if (!featured) return;
    setOpeningFeatured(slug);
    // Only a summary is bundled; the report page fetches the full result.
    navigate(`/results/${featured.result.scan_id}`);
  };

  const handleScan = () => {
    const trimmed = repoUrl.trim();
    if (!trimmed) {
      setError('Paste a GitHub repository link to scan');
      return;
    }
    // Light check only: the server understands every shape GitHub links come
    // in (org/repo, github.com/…, branch, folder and file links) and gives a
    // precise message when it can't use one.
    if (!/github\.com[/:]/i.test(trimmed) && !/^[\w.-]+\/[\w.-]+\/?$/.test(trimmed)) {
      setError('Paste a GitHub link, e.g. https://github.com/org/repo, a branch link (…/tree/<branch>), or just org/repo');
      return;
    }
    setError('');
    navigate('/scanning', { state: { repoUrl: trimmed } });
  };

  return (
    <div className="space-y-24">
      {/* Hero: what it is, the scan box, and how to use it */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-10 lg:gap-14 items-start pt-6">
        <div>
          <p className="label-mono mb-5">
            X-VERBA Free Scan <span className="text-verba-olive-dark">/</span> open-source engine
          </p>
          <h1 className="font-display text-5xl sm:text-6xl text-white mb-6">
            See which of your AI agent&apos;s actions are governed<span className="text-verba-accent">.</span>
          </h1>
          <p className="text-lg text-verba-muted max-w-xl mb-8">
            Paste a public GitHub link. X-VERBA finds every action your agent can take, from model calls and tools to
            writes and payments, and shows which ones have a checkpoint in front of them.
          </p>

          <div
            onMouseMove={spotlight.onMouseMove}
            className={`bg-verba-surface border border-verba-border rounded-lg p-5 max-w-xl ${spotlight.className}`}
          >
            <label htmlFor="repo-url" className="label-mono block mb-2">
              GitHub link
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="repo-url"
                type="text"
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={repoUrl}
                onChange={(e) => {
                  setRepoUrl(e.target.value);
                  setError('');
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                placeholder="https://github.com/org/repo  or  org/repo"
                className="flex-1 min-w-0 bg-verba-bg border border-verba-border rounded-none px-4 py-3 text-white placeholder-verba-olive-dark focus:outline-none focus:border-verba-accent transition-colors font-mono text-sm"
              />
              <button onClick={handleScan} className="btn-primary px-8 py-3 text-sm">
                Scan
              </button>
            </div>
            {error && <p className="text-verba-red text-xs mt-2">{error}</p>}
            <p className="mt-3 text-xs text-verba-muted">
              Public repositories only. No sign-in. For private code, run the{' '}
              <a href={CLI_URL} target="_blank" rel="noopener noreferrer" className="text-verba-accent hover:underline">
                x-verba CLI
              </a>{' '}
              locally.
            </p>
          </div>

          {/* Your recent scans: this browser's own history only */}
          {recentScans.length > 0 && (
            <div className="max-w-xl mt-6">
              <p className="label-mono mb-2">Your recent scans</p>
              <div className="space-y-1">
                {recentScans.map((scan) => (
                  <button
                    key={scan.repoUrl}
                    onClick={() => setRepoUrl(scan.repoUrl)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-verba-surface border border-transparent hover:border-verba-border transition-colors text-left"
                  >
                    <span className="text-sm text-white">
                      {scan.repoName} <span className="text-xs text-verba-muted">({timeAgo(scan.scannedAt)})</span>
                    </span>
                    <GammaGauge value={scan.gamma} size="sm" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* How to */}
        <aside id="how-to" className="scroll-mt-24 bg-verba-surface border border-verba-border rounded-lg p-6 sm:p-8">
          <p className="label-mono mb-6">How to</p>
          <ol className="space-y-7">
            {HOW_TO.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-3">
                <span className="font-mono text-sm text-verba-accent pt-0.5">0{i + 1}</span>
                <div>
                  <h3 className="text-lg text-white font-medium tracking-heading leading-snug">{s.title}</h3>
                  <p className="text-sm text-verba-muted mt-1">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="border-t border-verba-border mt-8 pt-5">
            <p className="text-xs text-verba-muted">
              No repo to hand? Open one of the{' '}
              <a href="#featured" className="text-verba-accent hover:underline">
                scans of real agents
              </a>{' '}
              below.
            </p>
          </div>
        </aside>
      </section>

      {/* How it works */}
      <section>
        <SectionHeading id="how-it-works" label="How it works" title="Four steps, from link to score">
          X-VERBA reads the code. It never runs it, and it never needs your keys.
        </SectionHeading>
        <PipelineDiagram />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PIPELINE.map((p, i) => (
            <div key={p.step} className="border-t border-verba-border pt-5">
              <p className="font-mono text-xs text-verba-accent mb-2">
                0{i + 1} <span className="text-verba-olive">{p.step.toUpperCase()}</span>
              </p>
              <h3 className="text-base text-white font-medium tracking-heading">{p.title}</h3>
              <p className="text-sm text-verba-muted mt-2">{p.body}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-12">
          <div className="bg-verba-surface border border-verba-border rounded-lg p-6">
            <p className="label-mono mb-3">Provisional Γ</p>
            <h3 className="text-xl text-white font-medium tracking-heading mb-2">Every checkpoint the scan can see</h3>
            <p className="text-sm text-verba-muted">
              Guards it infers from the code, such as a permission check that raises before the action, plus declared VSL
              gates. Available for any repository. A good sign, not a guarantee: the scan cannot tell whether a guard
              stops the action or only logs it.
            </p>
          </div>
          <div className="bg-verba-surface border border-verba-accent/40 rounded-lg p-6">
            <p className="label-mono mb-3 !text-verba-accent">Structural Γ</p>
            <h3 className="text-xl text-white font-medium tracking-heading mb-2">Declared VSL gates only</h3>
            <p className="text-sm text-verba-muted">
              A VSL gate is named and wired in front of a specific action, so only it counts here. Code without VSL gates
              shows <span className="font-mono text-verba-olive">n/a</span>: no declared gates, not a score of zero.
            </p>
          </div>
        </div>
        <p className="text-xs text-verba-muted mt-4">
          Bands for both: 0.9 or more is well governed, 0.5 to 0.9 partial, below 0.5 significant gaps. Static analysis
          shows structure, not runtime behaviour.
        </p>
      </section>

      {/* What it supports */}
      <section>
        <SectionHeading id="supports" label="What it supports" title="Languages, frameworks and VSL" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SUPPORTS.map((group) => (
            <div key={group.title} className="bg-verba-surface border border-verba-border rounded-lg p-5 flex flex-col">
              <p className="label-mono mb-4">{group.title}</p>
              <ul className="space-y-3 flex-1">
                {group.items.map((item) => (
                  <li key={item.name}>
                    <span className="text-sm text-white">{item.name}</span>
                    {item.note && <span className="block text-xs text-verba-muted">{item.note}</span>}
                  </li>
                ))}
              </ul>
              {group.foot && <p className="text-xs text-verba-muted border-t border-verba-border pt-3 mt-4">{group.foot}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Featured scans: real, pre-computed results on real public agent apps */}
      <section>
        <SectionHeading id="featured" label="Examples" title="See it on real AI agents">
          Scans of public agent applications built on these frameworks, run with the same engine as your scan.
        </SectionHeading>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FEATURED_SCANS.map(({ slug, blurb, result }) => (
            <button
              key={slug}
              onClick={() => openFeatured(slug)}
              onMouseMove={spotlight.onMouseMove}
              disabled={openingFeatured !== null}
              className={`text-left bg-verba-surface border border-verba-border hover:border-verba-accent rounded-lg p-5 transition-colors disabled:opacity-60 ${spotlight.className}`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-base text-white font-medium tracking-heading">{result.repo_name}</span>
                <GammaGauge value={result.gamma} size="sm" />
              </div>
              <p className="text-sm text-verba-muted mb-4">{blurb}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs">
                {result.agent_actions && result.agent_actions.total.total > 0 ? (
                  <span
                    className={
                      result.agent_actions.total.governed === result.agent_actions.total.total
                        ? 'text-verba-green'
                        : 'text-verba-red'
                    }
                  >
                    {result.agent_actions.total.governed}/{result.agent_actions.total.total} agent actions governed
                  </span>
                ) : (
                  <span className="text-verba-red">{result.severity_breakdown.critical} critical</span>
                )}
                <span className="text-verba-muted">{result.files_scanned.toLocaleString()} files</span>
              </div>
              {openingFeatured === slug && <p className="text-xs text-verba-accent mt-2">Loading&hellip;</p>}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
