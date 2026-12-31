import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { getReportFile, getScan } from '../api/client';
import { sourceUrl } from '../components/SourceLink';
import { Code, Out, Rich } from '../components/Text';
import VslDemo from '../components/VslDemo';
import { mistakeUrl, READS_TODAY, type Framework } from '../data/links';
import { getRecentScans } from '../lib/recentScans';
import { TABS, tabFrom, tabUrl, useShell, type Tab } from '../lib/shell';
import type { Action, AiCall, CheckKind, ExportFormat, Group, Report, ScanResult } from '../types';

/** Opens a tab. `show` picks a group in What we found, or a step in How to fix it. */
type Open = (tab: Tab, show?: string) => void;

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'md', label: 'Markdown' }, { value: 'json', label: 'JSON' }, { value: 'yaml', label: 'YAML' }, { value: 'toml', label: 'TOML' },
];

const GROUPS: { key: Group; title: string; intro: string }[] = [
  { key: 'changes_something', title: 'Looks like it changes something', intro: '' },
  { key: 'runs_code', title: 'Runs code or commands', intro: '' },
  { key: 'you_decide', title: 'You decide', intro: 'The code doesn’t say clearly enough. Do any of these change something?' },
  { key: 'hands_over', title: 'Hands over to another agent', intro: 'The next agent may be able to do things this one can’t.' },
  { key: 'asks_a_person', title: 'Asks a person', intro: '' },
  { key: 'only_calls_ai', title: 'Only calls the AI', intro: '' },
  { key: 'only_reads', title: 'Only reads', intro: '' },
];

const CHECKS: Record<CheckKind, string> = {
  person_approves: 'Pauses for a person', framework_guardrail: 'Framework guardrail', vsl_gate: 'VSL gate',
  own_rule: 'Its own code', cannot_match: 'Can’t tell', not_recognised: 'We didn’t recognise one',
};

export default function Results() {
  const { scanId } = useParams();
  const passed = (useLocation().state as { result?: ScanResult } | null)?.result;
  // Opened from a link or refreshed: ask the server, which keeps recent
  // results until it is redeployed.
  const [fetched, setFetched] = useState<ScanResult | null>(null);
  const [problem, setProblem] = useState<'' | 'missing' | 'error'>('');
  const result = passed?.scan_id === scanId ? passed : fetched?.scan_id === scanId ? fetched : null;

  useEffect(() => {
    if (result || !scanId) return;
    let stale = false;
    setProblem('');
    getScan(scanId)
      .then((r) => { if (!stale) { setFetched(r); if (!r) setProblem('missing'); } })
      .catch(() => { if (!stale) setProblem('error'); });
    return () => { stale = true; };
  }, [scanId, result]);

  if (!result) {
    if (!problem) return <p className="py-20 text-center text-soft">Loading the report</p>;
    const again = problem === 'missing' && getRecentScans().find((r) => r.scanId === scanId);
    return (
      <div className="py-20 max-w-md mx-auto text-center">
        <h1 className="text-3xl font-medium tracking-[-0.035em] text-white">{problem === 'error' ? 'We couldn’t load this report' : 'This report is gone'}</h1>
        <p className="mt-3 text-soft">
          {problem === 'error' ? 'Check your connection and refresh the page.' : 'We keep reports for a short time only. Scan the repository again to get a fresh one.'}
        </p>
        {again
          ? <Link to="/scanning" state={{ repoUrl: again.repoUrl }} className="btn mt-6">Scan {again.repoName} again</Link>
          : <Link to="/" className="btn mt-6">New scan</Link>}
      </div>
    );
  }
  return <ReportView key={result.scan_id} scan={result} />;
}

function ReportView({ scan }: { scan: ScanResult }) {
  const { report } = scan;
  const { setReport, actions } = useShell();
  const [params, setParams] = useSearchParams();
  const tab = tabFrom(params);
  useEffect(() => {
    setReport(scan);
    return () => setReport(null);
  }, [scan, setReport]);
  // A new tab is a new step for the Back button; a filter inside one isn't.
  const open: Open = (next, show) => {
    setParams({ ...(next !== 'overview' && { tab: next }), ...(show && { show }) }, { replace: next === tab, state: { result: scan } });
    if (next === tab) window.scrollTo({ top: 0 });
  };

  return (
    <div>
      {actions && createPortal(
        <>
          <Out href={mistakeUrl(scan)} className="bar hidden md:inline-block">Tell us what we missed</Out>
          <Link to="/scanning" state={{ repoUrl: scan.repo }} className="bar hidden sm:inline-block">Rescan</Link>
          <Exports scan={scan} />
        </>, actions)}
      <h1 className="sr-only print:not-sr-only">Scan report: {scan.repo_name}</h1>
      <p className="text-xs text-soft break-words">
        {report.project.files_read ? `${report.project.files_read} ${report.project.language} ${report.project.files_read === 1 ? 'file' : 'files'}` : 'No files'} read &middot; {new Date(scan.scan_date).toLocaleDateString()}{scan.commit && <> &middot; version {scan.commit.slice(0, 7)}</>}
      </p>
      {/* The side panel has these links too. On a small screen it is closed, so they are also here. */}
      <nav aria-label="Report pages" className="mt-3 grid grid-cols-2 gap-x-6 border-b border-line text-sm sm:flex sm:gap-7 lg:hidden print:hidden">
        {TABS.map(({ key, label }) => (
          <Link
            key={key} to={tabUrl(scan.scan_id, key)} state={{ result: scan }} aria-current={tab === key ? 'page' : undefined}
            className={`whitespace-nowrap border-b-2 py-2.5 ${tab === key ? 'border-mint font-semibold text-white' : 'border-transparent text-soft hover:text-white'}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="rise pt-6 max-lg:pt-8" key={tab}>
        {tab === 'overview' && <Overview report={report} open={open} />}
        {tab === 'found' && <Found report={report} base={scan.source_base} open={open} show={params.get('show') ?? 'all'} />}
        {tab === 'fix' && <Fix report={report} open={open} show={params.get('show')} />}
        {tab === 'vsl' && <VslDemo report={report} onFix={() => open('fix', 'check')} />}
      </div>
    </div>
  );
}

/** Shows the whole file before anything is saved. The download is made from the text on screen, so the two always match. */
function Exports({ scan }: { scan: ScanResult }) {
  const [format, setFormat] = useState<ExportFormat>('md');
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef<ExportFormat>('md');

  const load = async (value: ExportFormat) => {
    latest.current = value;
    setFormat(value);
    setText(null);
    setFailed(false);
    setCopied(false);
    try {
      const next = await getReportFile(scan.scan_id, value);
      if (latest.current === value) setText(next);
    } catch {
      if (latest.current === value) setFailed(true);
    }
  };
  const name = `${scan.report.project.name}-scan-report.${format}`;
  const save = () => {
    if (text === null) return;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  };
  const size = text === null ? 0 : new Blob([text]).size;

  return (
    <div className="print:hidden">
      <button type="button" onClick={() => { dialog.current?.showModal(); void load(format); }} className="bar bar-main"><span className="sm:hidden">Download</span><span className="hidden sm:inline">Preview and download</span></button>
      <dialog
        ref={dialog} aria-labelledby="preview-title"
        onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}
        className="card !bg-panel m-auto w-[min(52rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-hidden p-0 text-mist backdrop:bg-black/70"
      >
        <div className="flex h-[min(44rem,calc(100dvh-2rem-2px))] flex-col p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="preview-title" className="text-base font-medium text-white break-all">{name}</h2>
            <div role="group" aria-label="File format" className="flex flex-wrap gap-2">
              {FORMATS.map((f) => <button key={f.value} type="button" aria-pressed={f.value === format} onClick={() => load(f.value)} className="pill">{f.label}</button>)}
            </div>
          </div>
          <p className="mt-2 text-xs text-soft" aria-live="polite">
            {failed ? <span className="text-white">That didn&apos;t work. Scan again, then try once more.</span>
              : text === null ? 'Getting the file'
              : <>{size < 1024 ? `${size} bytes` : `${(size / 1024).toFixed(1)} KB`}. This is the whole file. It&apos;s plain text, so opening it runs nothing.</>}
          </p>
          <pre tabIndex={0} aria-label="File contents" className="mt-3 min-h-0 flex-1 overflow-auto border border-line bg-night p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">{text}</pre>
          <div className="mt-4 flex flex-wrap gap-2">
            {text !== null && <button type="button" onClick={save} className="btn">Download</button>}
            {text !== null && <button type="button" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => {})} className="quiet">{copied ? 'Copied' : 'Copy text'}</button>}
            <button type="button" onClick={() => dialog.current?.close()} className="quiet">Close</button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

function Next({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className="btn mt-10">{children}</button>;
}

// ── 1. Overview ─────────────────────────────────────────────────────────────

const listed = (frameworks: Framework[]) => frameworks.map((f) => f.name).join(', ').replace(/, ([^,]*)$/, ' and $1');

function Overview({ report, open }: { report: Report; open: Open }) {
  const { overview: view, project } = report;
  // The headline is what we found, then what we saw in front of it. The tiles show the first part.
  const checks = view.headline.slice(view.headline.indexOf(view.found)).split(/(?<=\.) /).slice(1).join(' ');
  if (!view.actions) {
    return (
      <div>
        <h2 className="text-3xl font-medium leading-tight tracking-[-0.035em] text-white max-w-3xl md:text-[2.75rem]">{project.files_read ? 'We didn’t find any actions we recognise' : 'We found no code here that we can read'}</h2>
        <p className="mt-3 text-soft max-w-2xl">
          {project.files_read ? 'That doesn’t mean there aren’t any. ' : ''}We read Python agents built with {listed(READS_TODAY)}, and TypeScript or JavaScript agents built with {listed(READS_TODAY.filter((f) => f.scans.includes('TypeScript')))}. If your agent is in a subfolder, try a link to that folder.
        </p>
        <Notes report={report} />
        <Next onClick={() => open('vsl')}>See VSL work on an example</Next>
      </div>
    );
  }
  return (
    <div>
      <h2 className="text-3xl font-medium leading-tight tracking-[-0.035em] text-white md:text-[2.75rem]">
        {view.found}
      </h2>
      <p className="mt-3 text-soft">Pick a group to open it.</p>
      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-flow-col md:auto-cols-fr md:grid-cols-none">
        {GROUPS.filter((g) => view[g.key] > 0).map((g) => {
          const matters = g.key === 'changes_something' || g.key === 'runs_code';
          return (
            <button key={g.key} type="button" onClick={() => open('found', g.key)} className={`tile group flex flex-col p-5 text-left ${matters ? 'lit' : 'bg-panel/75'}`}>
              <span className="text-[2.5rem] font-medium leading-none tracking-[-0.04em] tabular-nums text-white">{view[g.key]}</span>
              <span className={`mt-4 flex-1 text-[0.8125rem] leading-snug ${matters ? 'text-white font-medium' : 'text-soft'}`}>{g.title}</span>
              <span aria-hidden="true" className={`mt-5 text-xs font-medium ${matters ? 'text-white' : 'text-mint'} group-hover:underline`}>Open</span>
            </button>
          );
        })}
      </div>
      {view.question && (
        <p className="card mt-3 flex items-baseline gap-3 px-5 py-4 text-mist">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 -translate-y-0.5 bg-lime" />
          <span>{checks} <strong className="font-medium text-white">{view.question}</strong></span>
        </p>
      )}

      <div className="card mt-3 grid gap-x-10 gap-y-6 p-6 md:grid-cols-2 text-sm">
        <Fact title="Built with">{project.frameworks.join(', ') || 'No agent framework we can read'}</Fact>
        <Fact title="AI / language model">
          <Rich text={view.ai_model_in_words} />
        </Fact>
        {view.ai_calls > 0 && (
          <Fact title="What the AI does">{view.ai_calls_in_words}</Fact>
        )}
      </div>
      <Next onClick={() => open('found')}>See them in the code</Next>
    </div>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return <div><h3 className="label">{title}</h3><p className="mt-1.5 text-sm text-mist break-words">{children}</p></div>;
}

function Notes({ report }: { report: Report }) {
  return (
    <div className="mt-8 text-xs text-soft max-w-3xl space-y-2">
      <p>{report.limits}</p>
      {report.notes.map((n) => <p key={n}><Rich text={n} /></p>)}
    </div>
  );
}

// ── 2. What we found in the code ────────────────────────────────────────────

const ROLES: Record<AiCall['role'], string> = { decides: 'Decides', output: 'Only writes', unsure: 'We couldn’t tell' };
const matters = (a: Action) => a.group === 'changes_something' || a.group === 'runs_code';

function Found({ report, base, open, show }: { report: Report; base: string; open: Open; show: string }) {
  const { actions, ai_calls: calls, vsl } = report.findings;
  const sorted = [...calls].sort((a, b) => Object.keys(ROLES).indexOf(a.role) - Object.keys(ROLES).indexOf(b.role));
  const sections = [
    ...GROUPS.map((g) => ({
      ...g,
      intro: g.key === 'changes_something' || g.key === 'runs_code' ? 'These look like they change something outside the agent, so a check belongs before they run. Afterwards is too late.' : g.intro,
      rows: actions.filter((a) => a.group === g.key).map((a, i) => <ActionRow key={a.location + a.name} action={a} base={base} first={i === 0 && matters(a)} open={open} />),
    })),
    {
      key: 'ai', title: 'Does the AI decide, or only write?', short: 'AI calls',
      intro: 'When the AI decides, a wrong answer turns into a wrong action. When it only writes, a wrong answer is a wrong text.',
      rows: sorted.map((c) => (
        <Row key={c.location + c.name} name={c.plain} location={c.location} base={base} badge={ROLES[c.role]} lit={c.role === 'decides'}>
          <Detail title="What happens with the answer"><Sentence text={c.what} /></Detail>
          {c.models.length > 0 && <Detail title="AI / language model">{c.models.join(', ')}</Detail>}
        </Row>
      )),
    },
    {
      key: 'vsl', title: 'VSL in this project', short: 'VSL', intro: '',
      rows: vsl.map((c) => (
        <Row key={c.location + c.name} name={c.name} location={c.location} base={base} badge={c.construct} lit>
          <Detail title="What it does"><Sentence text={c.does} />{!c.used && <span className="mt-1 block">We saw nothing that uses it</span>}</Detail>
        </Row>
      )),
    },
  ].filter((s) => s.rows.length > 0);
  const picked = sections.some((s) => s.key === show) ? show : 'all';
  const pills = [{ key: 'all', label: 'Everything', count: 0 }, ...sections.map((s) => ({ key: s.key as string, label: 'short' in s ? s.short : s.title, count: s.rows.length }))];
  return (
    <div>
      {sections.length > 1 && (
        <div role="group" aria-label="Show" className="mb-8 flex flex-wrap gap-2 print:hidden">
          {pills.map((p) => (
            <button key={p.key} type="button" aria-pressed={p.key === picked} onClick={() => open('found', p.key === 'all' ? undefined : p.key)} className="pill">
              {p.label}{p.count > 0 && <span className="ml-1.5 tabular-nums opacity-80">{p.count}</span>}
            </button>
          ))}
        </div>
      )}
      <div key={picked} className="rise space-y-12">
        {sections.filter((s) => picked === 'all' || s.key === picked).map((s) => (
          <Section key={s.key} title={s.title} intro={s.intro}><Rows>{s.rows}</Rows></Section>
        ))}
      </div>
      <Notes report={report} />
      <Next onClick={() => open('fix')}>How to fix it</Next>
    </div>
  );
}

function Section({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-medium tracking-[-0.025em] text-white">{title}</h2>
      {intro && <p className="mt-1.5 text-sm text-soft max-w-2xl">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Rows({ children }: { children: ReactNode[] }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="card divide-y divide-line overflow-hidden">{all ? children : children.slice(0, 12)}</ul>
      {!all && children.length > 12 && <button type="button" onClick={() => setAll(true)} className="quiet mt-3">Show all {children.length}</button>}
    </>
  );
}

/** One finding. Closed, it is a name and a badge; open, it shows what we saw. Printing shows every row open. */
function Row({ name, location, base, badge, lit = false, first = false, children }: { name: string; location: string; base: string; badge?: string; lit?: boolean; first?: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(first);
  const id = useId();
  return (
    <li>
      <button type="button" aria-expanded={shown} aria-controls={id} onClick={() => setShown(!shown)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-white/5 -outline-offset-2">
        <span aria-hidden="true" className={`shrink-0 text-mint transition-transform motion-reduce:transition-none ${shown ? 'rotate-90' : ''}`}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2l4 4-4 4" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-white break-words">{name}</span>
          <span className="mt-0.5 block font-mono text-[0.6875rem] text-soft break-all">{location}</span>
        </span>
        {badge && <span className={`max-w-[45%] shrink-0 border px-2.5 py-1 text-xs ${lit ? 'border-[#2F6B54] bg-[#12382B] text-white' : 'border-[#35473E] text-soft'}`}>{badge}</span>}
      </button>
      <div id={id} className={`${shown ? 'rise' : 'hidden print:block'} px-5 pb-6 pl-12`}>
        <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">{children}</div>
        <Out href={sourceUrl(location, base)} className="mt-3 inline-block text-xs font-medium text-mint hover:underline">Open this line on GitHub</Out>
      </div>
    </li>
  );
}

function Detail({ title, children }: { title: string; children: ReactNode }) {
  return <div className="min-w-0"><h3 className="label">{title}</h3><div className="mt-1 text-sm text-soft break-words">{children}</div></div>;
}

const Sentence = ({ text }: { text: string }) => <Rich text={text.charAt(0).toUpperCase() + text.slice(1)} />;

function ActionRow({ action, base, first, open }: { action: Action; base: string; first: boolean; open: Open }) {
  const { kind, note } = action.check;
  const ask = matters(action);
  const missing = kind === 'not_recognised';
  const quiet = !ask && (missing || action.group === 'only_reads' || action.group === 'only_calls_ai');
  return (
    <Row name={action.plain} location={action.location} base={base} first={first} badge={quiet ? undefined : missing ? 'What stops this?' : CHECKS[kind]} lit={!missing && kind !== 'cannot_match'}>
      <Detail title="What the code shows"><Sentence text={action.why} /></Detail>
      {!quiet && (
        <Detail title="Check in front">
          {missing && <strong className="block font-semibold text-white">What stops this if the AI is wrong?</strong>}
          <span className="block">{CHECKS[kind]}</span>
          {note && <span className="mt-1 block"><Rich text={note} /></span>}
          {missing && <button type="button" onClick={() => open('fix', 'check')} className="quiet mt-3 print:hidden">Add a check</button>}
        </Detail>
      )}
    </Row>
  );
}

// ── 3. How to fix it ────────────────────────────────────────────────────────

function Fix({ report, open, show }: { report: Report; open: Open; show: string | null }) {
  const { decide_first: decide, first_check: first, links } = report.how_to_fix;
  const steps = [
    ...(decide.length ? [{ key: 'decide', label: 'Decide' }] : []),
    ...(first ? [{ key: 'check', label: 'Add your first check' }] : []),
    { key: 'get', label: 'Where to get it' },
  ];
  const [step, setStep] = useState(Math.max(0, steps.findIndex((s) => s.key === show)));
  const at = steps[step].key;
  const [done, setDone] = useState<string[]>([]);
  return (
    <div>
      <ol className="mb-8 flex flex-wrap gap-2">
        {steps.map((s, i) => (
          <li key={s.key}><button type="button" aria-pressed={i === step} onClick={() => setStep(i)} className="pill"><span className="mr-1.5 tabular-nums opacity-80">{i + 1}</span>{s.label}</button></li>
        ))}
      </ol>
      <div key={at} className="rise">
        {at === 'decide' && (
          <Section title="Decide these first" intro="The code can’t answer these. Your team can. Tick them off as you go.">
            <ul className="card divide-y divide-line">
              {decide.map((q) => {
                const ticked = done.includes(q.question);
                return (
                  <li key={q.question}>
                    <label className="flex cursor-pointer gap-4 px-5 py-4 transition-colors hover:bg-white/5">
                      <input type="checkbox" checked={ticked} onChange={() => setDone(ticked ? done.filter((d) => d !== q.question) : [...done, q.question])} className="mt-1 h-4 w-4 shrink-0 accent-sage" />
                      <span className="min-w-0">
                        <span className={`block text-sm font-medium ${ticked ? 'text-soft line-through' : 'text-white'}`}><Rich text={q.question} /></span>
                        <span className="mt-0.5 block text-sm text-soft break-words"><Rich text={q.detail} /></span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-soft">Your ticks aren&apos;t saved.</p>
          </Section>
        )}
        {at === 'check' && first && (
          <Section title="Add your first check" intro="">
            <p className="text-sm text-soft max-w-2xl">
              This puts an <strong className="text-white">Invariant</strong>, a rule that must hold every time, in front of <Rich text={`\`${first.action}\``} />, if nothing checks it yet. <Rich text={first.where} />, then write your rule.
            </p>
            <div className="mt-4 space-y-3">
              <Code text={first.install} label="Install" />
              <Code text={first.example} label={first.language === 'typescript' ? 'TypeScript' : 'Python'} />
            </div>
          </Section>
        )}
        {at === 'get' && (
          <Section title="Where to get it" intro="">
            <ul className="grid gap-3 sm:grid-cols-2">
              {links.map((l) => (
                <li key={l.url}><Out href={l.url} className="card block h-full px-5 py-4 transition-colors duration-300"><span className="block text-sm font-medium text-mint">{l.name}</span><span className="mt-0.5 block text-sm text-soft">{l.what}</span></Out></li>
              ))}
            </ul>
          </Section>
        )}
      </div>
      {step < steps.length - 1
        ? <Next onClick={() => setStep(step + 1)}>Next: {steps[step + 1].label.charAt(0).toLowerCase() + steps[step + 1].label.slice(1)}</Next>
        : <Next onClick={() => open('vsl')}>See VSL work</Next>}
    </div>
  );
}
