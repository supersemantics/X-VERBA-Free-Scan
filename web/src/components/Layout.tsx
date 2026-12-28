import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getHealth } from '../api/client';
import { CLI, CONTACT, GITHUB } from '../data/links';
import { getRecentScans } from '../lib/recentScans';
import { Shell, TABS, tabFrom, tabUrl } from '../lib/shell';
import type { ScanResult } from '../types';
import { Out } from './Text';

const logo = `${import.meta.env.BASE_URL}super-semantics-lockup.png`;

const TITLES: Record<string, string> = {
  '/': 'New scan', '/examples': 'Example reports', '/frameworks': 'Frameworks', '/get-involved': 'Get involved', '/scanning': 'Scanning',
};

const ICONS = {
  plus: 'M8 3v10M3 8h10',
  examples: 'M4 2h5l3 3v9H4zM6.5 8h3M6.5 11h3',
  frameworks: 'M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z',
  involved: 'M2.5 3h11v8H7l-3 2.5V11H2.5z',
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
  const menu = useRef<HTMLDialogElement>(null);
  const { pathname, search } = useLocation();
  const tab = tabFrom(new URLSearchParams(search));
  const title = report ? report.repo_name : TITLES[pathname] ?? 'Scan report';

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

  const side = <Side report={report} pathname={pathname} tab={tab} engine={engine} />;
  return (
    <Shell.Provider value={{ setReport, actions }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-20 focus:rounded-lg focus:bg-forest focus:px-4 focus:py-2 focus:text-white">Skip to the page</a>
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-line bg-night lg:block print:hidden">{side}</aside>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === menu.current) menu.current.close(); }} className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-night p-0 text-mist backdrop:bg-black/70 lg:hidden">
        <button type="button" onClick={() => menu.current?.close()} aria-label="Close menu" className="absolute right-3 top-4 p-2 text-soft hover:text-white"><Icon name="close" /></button>
        {side}
      </dialog>
      <div className="flex min-h-dvh flex-col lg:pl-60 print:pl-0">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-night px-4 sm:px-6 print:hidden">
          <button type="button" onClick={() => menu.current?.showModal()} aria-label="Open menu" className="-ml-2 p-2 text-soft hover:text-white lg:hidden"><Icon name="menu" /></button>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white" title={title}>
            {report && <span className="hidden font-normal text-soft sm:inline">Report <span aria-hidden="true" className="px-1.5 text-line">/</span> </span>}{title}
          </p>
          <div ref={setActions} className="flex shrink-0 items-center gap-2" />
          {!report && (
            <>
              <Out href={CLI} className="bar hidden sm:inline-block">Get the CLI</Out>
              <Out href={GITHUB} className="bar">GitHub</Out>
            </>
          )}
        </header>
        <main id="main" tabIndex={-1} className="flex flex-1 flex-col px-4 py-8 outline-none sm:px-8">
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col">{children}</div>
        </main>
      </div>
    </Shell.Provider>
  );
}

function Side({ report, pathname, tab, engine }: { report: ScanResult | null; pathname: string; tab: string; engine: string | null }) {
  const recent = getRecentScans();
  const item = (on: boolean) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${on ? 'bg-line font-semibold text-white' : 'text-soft hover:bg-line/60 hover:text-white'}`;
  const page = (to: string, icon: keyof typeof ICONS) => (
    <Link to={to} aria-current={pathname === to ? 'page' : undefined} className={item(pathname === to)}><Icon name={icon} />{TITLES[to]}</Link>
  );
  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 py-4">
      <Link to="/" className="block px-3">
        <img src={logo} alt="Super Semantics" className="h-9 w-auto" />
        <span className="mt-2 block text-xs text-soft">X-VERBA Free Scan</span>
      </Link>
      <Link to="/" aria-current={pathname === '/' ? 'page' : undefined} className="btn mt-5 flex items-center justify-center gap-2"><Icon name="plus" />New scan</Link>

      {report && (
        <nav aria-label="This report" className="mt-6">
          <h2 className="side-label">This report</h2>
          {TABS.map((t) => (
            <Link key={t.key} to={tabUrl(report.scan_id, t.key)} state={{ result: report }} aria-current={t.key === tab ? 'page' : undefined} className={item(t.key === tab)}>{t.label}</Link>
          ))}
        </nav>
      )}
      <nav aria-label="Explore" className="mt-6">
        <h2 className="side-label">Explore</h2>
        {page('/examples', 'examples')}
        {page('/frameworks', 'frameworks')}
        {page('/get-involved', 'involved')}
      </nav>
      {recent.length > 0 && (
        <nav aria-label="Your recent scans" className="mt-6">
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
        <Out href="https://www.supersemantics.org/" className="block hover:text-white">supersemantics.org</Out>
        <p>Version {__APP_VERSION__}{engine && <> &middot; x-verba {engine}</>}</p>
      </div>
    </div>
  );
}
