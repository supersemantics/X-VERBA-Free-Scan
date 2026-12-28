import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getHealth } from '../api/client';
import { CONTACT, GITHUB } from '../data/links';
import { Out } from './Text';

const logo = `${import.meta.env.BASE_URL}super-semantics-lockup.png`;

export default function Layout({ children }: { children: ReactNode }) {
  // The engine version comes from the running server, so the footer always
  // names the engine that will actually scan, not the one we built against.
  const [engine, setEngine] = useState<string | null>(null);
  useEffect(() => {
    getHealth().then((h) => setEngine(h.engine?.version ?? null)).catch(() => {});
  }, []);
  const nav = 'text-sm text-soft hover:text-white transition-colors';
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-night border-b border-line px-5 py-3 print:hidden">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-4">
            <img src={logo} alt="Super Semantics" className="h-9 sm:h-10 w-auto" />
            <span className="border-l border-line pl-4 text-sm font-semibold text-white">X-VERBA Free Scan</span>
          </Link>
          <nav className="flex items-center gap-5">
            <Link to="/" className={`${nav} hidden sm:inline`}>New scan</Link>
            <a href="#get-involved" className={`${nav} hidden sm:inline`}>Get involved</a>
            <Out href={GITHUB} className={nav}>GitHub</Out>
          </nav>
        </div>
      </header>
      <main className="flex-1 px-5 py-8">
        <div className="max-w-5xl mx-auto">{children}</div>
      </main>
      <footer className="bg-night border-t border-line px-5 py-5 print:hidden">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-soft">
          <span>
            <Out href="https://www.supersemantics.org/" className="hover:text-white">supersemantics.org</Out> &middot;{' '}
            <a href={`mailto:${CONTACT}`} className="hover:text-white">{CONTACT}</a>
          </span>
          <span>Free Scan {__APP_VERSION__}{engine && <> &middot; x-verba {engine}</>}</span>
        </div>
      </footer>
    </div>
  );
}
