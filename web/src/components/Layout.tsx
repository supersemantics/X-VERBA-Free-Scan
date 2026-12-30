import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getHealth } from '../api/client';
import { CLI, CONTACT, DEMO, GITHUB, HOME } from '../data/links';
import { decodeButtons } from '../lib/decode';
import { getRecentScans } from '../lib/recentScans';
import { Shell, TABS, tabFrom, tabUrl } from '../lib/shell';
import type { ScanResult } from '../types';
import Backdrop from './Backdrop';
import { Out } from './Text';

const logo = `${import.meta.env.BASE_URL}super-semantics-lockup.png`;
const mark = `${import.meta.env.BASE_URL}super-semantics-mark.svg`;

const TITLES: Record<string, string> = {
  '/': 'New scan', '/examples': 'Example reports', '/frameworks': 'Frameworks', '/get-involved': 'Get involved', '/scanning': 'Scanning',
};

const ICONS = {
  plus: 'M8 3v10M3 8h10',
  examples: 'M4 2h5l3 3v9H4zM6.5 8h3M6.5 11h3',
  frameworks: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  involved: 'M2.5 3h11v8H7l-3 2.5V11H2.5z',
  back: 'M13 8H3M7 4L3 8l4 4',
  panel: 'M2.5 3h11v10h-11zM6.5 3v10',
  menu: 'M2.5 4h11M2.5 8h11M2.5 12h11',
  close: 'M4 4l8 8M12 4l-8 8',
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={ICONS[name]} /></svg>
);

/** The frame around every page: side panel, top bar, and the page itself. */
export default function Layout({ children }: { children: ReactNode }) {
  const [report, setReport] = useState<ScanResult | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const [engine, setEngine] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const [peek, setPeek] = useState(false);
  const aside = useRef<HTMLElement>(null);
  const picked = useRef(false); // just chose a page: stay shut until the mouse has left
  const menu = useRef<HTMLDialogElement>(null);
  const { pathname, search } = useLocation();
  const tab = tabFrom(new URLSearchParams(search));
  const title = report ? report.repo_name : TITLES[pathname] ?? 'Scan report';

  useEffect(decodeButtons, []);

  // The engine version comes from the running server, so the side panel always
  // names the engine that will actually scan, not the one we built against.
  useEffect(() => {
    getHealth().then((h) => setEngine(h.engine?.version ?? null)).catch(() => {});
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    menu.current?.close();
  }, [pathname, tab]);
  useEffect(() => {
    document.title = pathname === '/' ? 'X-VERBA Free Scan: what can your AI agent do?' : `${title} | X-VERBA Free Scan`;
  }, [pathname, title]);

  // A report's four parts are only in the full panel, so opening one brings it back.
  const reportId = report?.scan_id;
  useEffect(() => {
    if (reportId) setOpen(true);
  }, [reportId]);

  // While the panel is put away, moving the mouse over it opens it on top of the page.
  useEffect(() => {
    if (open) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const over = aside.current?.contains(e.target as Node) ?? false;
      if (!over) picked.current = false;
      setPeek(over && !picked.current);
    };
    const leave = () => {
      picked.current = false;
      setPeek(false);
    };
    window.addEventListener('pointermove', move);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [open]);

  // Picking a page puts the panel away. Opening the link in a new tab leaves it alone.
  const onPick = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    picked.current = true;
    setPeek(false);
    setOpen(false);
    menu.current?.close();
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  const side = <Side report={report} pathname={pathname} tab={tab} engine={engine} onPick={onPick} />;
  return (
    <Shell.Provider value={{ setReport, actions }}>
      <Backdrop mood={pathname === '/' ? 'home' : pathname === '/scanning' ? 'scan' : 'read'} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-20 focus:bg-forest focus:px-4 focus:py-2 focus:text-white">Skip to the page</a>
      <aside ref={aside} id="side-panel" className={`fixed inset-y-0 left-0 z-20 hidden overflow-hidden border-r border-line transition-[width] motion-reduce:transition-none lg:block print:hidden ${open || peek ? 'w-60' : 'w-14'} ${peek && !open ? 'bg-night shadow-2xl shadow-black' : 'bg-night/70'}`}>{open || peek ? <div className="h-full w-60">{side}</div> : <Strip pathname={pathname} />}</aside>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === menu.current) menu.current.close(); }} className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-night p-0 text-mist backdrop:bg-black/70 lg:hidden">
        <button type="button" onClick={() => menu.current?.close()} aria-label="Close menu" className="absolute right-3 top-4 p-2 text-soft hover:text-white"><Icon name="close" /></button>
        {side}
      </dialog>
      <div className={`flex min-h-dvh flex-col transition-[padding] motion-reduce:transition-none print:pl-0 ${open ? 'lg:pl-60' : 'lg:pl-14'}`}>
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-night/60 px-4 backdrop-blur-lg sm:px-6 print:hidden">
          <button type="button" onClick={() => menu.current?.showModal()} aria-label="Open menu" className="-ml-2 p-2 text-soft hover:text-white lg:hidden"><Icon name="menu" /></button>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="side-panel" aria-label="Side panel" title={open ? 'Hide the side panel' : 'Show the side panel'} className="-ml-2 hidden p-2 text-soft hover:text-white lg:block"><Icon name="panel" /></button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-white" title={title}>
            {report && <span className="hidden font-normal text-soft sm:inline">Report <span aria-hidden="true" className="px-1.5 text-line">/</span> </span>}{title}
          </p>
          <div ref={setActions} className="flex shrink-0 items-center gap-2" />
          {!report && (
            <>
              <Out href={CLI} className="bar hidden sm:inline-block">Get the CLI</Out>
              <Out href={GITHUB} className="bar hidden sm:inline-block">GitHub</Out>
            </>
          )}
          <a href={DEMO} className={`btn shrink-0 px-4 py-2 text-xs ${report ? 'hidden sm:inline-block' : ''}`}>Book a demo</a>
        </header>
        <main id="main" tabIndex={-1} className="flex flex-1 flex-col px-4 py-10 outline-none sm:px-8 lg:py-14">
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">{children}</div>
        </main>
      </div>
    </Shell.Provider>
  );
}

/** The side panel when it is put away: the same places, as icons. */
function Strip({ pathname }: { pathname: string }) {
  const go = (to: string, icon: keyof typeof ICONS) => (
    <Link to={to} title={TITLES[to]} aria-label={TITLES[to]} aria-current={pathname === to ? 'page' : undefined} className={`p-3 transition-colors ${pathname === to ? 'bg-white/10 text-lime' : 'text-soft hover:bg-white/5 hover:text-white'}`}><Icon name={icon} /></Link>
  );
  return (
    <nav aria-label="Explore" className="flex h-full flex-col items-center gap-1 py-3">
      <a href={HOME} title="Back to supersemantics.org" aria-label="Back to supersemantics.org" className="mb-3"><img src={mark} alt="" className="h-8 w-8" /></a>
      {go('/', 'plus')}
      {go('/examples', 'examples')}
      {go('/frameworks', 'frameworks')}
      {go('/get-involved', 'involved')}
    </nav>
  );
}

function Side({ report, pathname, tab, engine, onPick }: { report: ScanResult | null; pathname: string; tab: string; engine: string | null; onPick: (e: MouseEvent) => void }) {
  const recent = getRecentScans();
  const item = (on: boolean) => `flex items-center gap-2.5 px-3 py-2 text-sm transition-colors ${on ? 'bg-white/10 font-medium text-white [&>svg]:text-lime' : 'text-soft hover:bg-white/5 hover:text-white'}`;
  const page = (to: string, icon: keyof typeof ICONS) => (
    <Link to={to} onClick={onPick} aria-current={pathname === to ? 'page' : undefined} className={item(pathname === to)}><Icon name={icon} />{TITLES[to]}</Link>
  );
  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 py-5">
      <a href={HOME} className="group block px-3">
        <img src={logo} alt="Super Semantics" className="h-9 w-auto" />
        <span className="mt-4 flex items-center gap-1.5 text-xs text-soft group-hover:text-white"><Icon name="back" />Back to supersemantics.org</span>
      </a>
      <Link to="/" className="mt-5 block border-t border-line px-3 pt-5 text-sm font-medium text-white">X-VERBA Free Scan</Link>
      <Link to="/" aria-current={pathname === '/' ? 'page' : undefined} className="quiet mt-4 flex items-center justify-center gap-2"><Icon name="plus" />New scan</Link>

      {report && (
        <nav aria-label="This report" className="mt-8">
          <h2 className="side-label">This report</h2>
          {TABS.map((t) => (
            <Link key={t.key} to={tabUrl(report.scan_id, t.key)} state={{ result: report }} aria-current={t.key === tab ? 'page' : undefined} className={item(t.key === tab)}>{t.label}</Link>
          ))}
        </nav>
      )}
      <nav aria-label="Explore" className="mt-8">
        <h2 className="side-label">Explore</h2>
        {page('/examples', 'examples')}
        {page('/frameworks', 'frameworks')}
        {page('/get-involved', 'involved')}
      </nav>
      {recent.length > 0 && (
        <nav aria-label="Your recent scans" className="mt-8">
          <h2 className="side-label" title="Kept in this browser only">Your recent scans</h2>
          {recent.map((r) => (
            <Link
              key={r.repoUrl} title={r.repoName} className={item(report !== null && r.scanId === report.scan_id)}
              {...(r.scanId ? { to: `/results/${r.scanId}` } : { to: '/scanning', state: { repoUrl: r.repoUrl } })}
            >
              <span className="truncate">{r.repoName}</span>
            </Link>
          ))}
        </nav>
      )}
      <div className="mt-auto space-y-1 px-3 pt-8 text-xs text-soft">
        <a href={`mailto:${CONTACT}`} className="block hover:text-white">{CONTACT}</a>
        <p>Version {__APP_VERSION__}{engine && <> &middot; x-verba {engine}</>}</p>
      </div>
    </div>
  );
}
