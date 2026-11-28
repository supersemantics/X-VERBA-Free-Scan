import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import AmbientBackground from './AmbientBackground';
import { getHealth } from '../api/client';

const publicAsset = (name: string) => `${import.meta.env.BASE_URL}${name}`;

/** The website's wordmark: "Super" at 600, "Semantics" at 400, a lime period. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`tracking-heading ${className}`}>
      <span className="font-semibold">Super</span> <span className="font-normal">Semantics</span>
      <span className="text-verba-accent">.</span>
    </span>
  );
}

/** The existing S-mark. It is drawn for a light background, so it sits on a Paper tile. */
function BrandMark({ size = 'h-7' }: { size?: string }) {
  return (
    <span className="bg-verba-paper rounded-md p-1 inline-flex items-center justify-center">
      <img src={publicAsset('super-semantics-logo.png')} alt="" className={`${size} w-auto`} />
    </span>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  // The engine version comes from the running server, so the footer always
  // names the engine that will actually scan, not the one we built against.
  const [engine, setEngine] = useState<string | null>(null);
  useEffect(() => {
    getHealth()
      .then((h) => setEngine(h.engine?.version ?? null))
      .catch(() => {});
  }, []);

  const navLink = 'font-mono text-xs uppercase tracking-[0.08em] text-verba-muted hover:text-white transition-colors';

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      <AmbientBackground />
      <header className="bg-verba-bg/90 backdrop-blur border-b border-verba-border px-4 sm:px-6 py-3 print:hidden sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3 group min-w-0" aria-label="X-VERBA Free Scan, home">
            <BrandMark />
            <Wordmark className="text-base text-white hidden sm:inline" />
            <span className="hidden sm:inline h-4 w-px bg-verba-border" aria-hidden="true" />
            <span className="font-mono text-xs uppercase tracking-[0.08em] whitespace-nowrap text-verba-olive group-hover:text-white transition-colors">
              X-VERBA <span className="hidden min-[400px]:inline">Free Scan</span>
            </span>
          </Link>
          <nav className="flex items-center gap-3 sm:gap-5 shrink-0">
            <Link to="/#how-it-works" className={`${navLink} hidden md:inline`}>
              How it works
            </Link>
            <Link to="/#supports" className={`${navLink} hidden md:inline`}>
              Supports
            </Link>
            <Link to="/docs" className={navLink}>
              Docs
            </Link>
            <a
              href="https://github.com/supersemantics/X-VERBA-Free-Scan"
              target="_blank"
              rel="noopener noreferrer"
              className={navLink}
            >
              GitHub
            </a>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-6 py-10">{children}</div>
      </main>
      <footer className="border-t border-verba-border px-6 py-6 print:hidden">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-verba-muted">
          <a
            href="https://www.supersemantics.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 hover:text-white transition-colors"
          >
            <BrandMark size="h-5" />
            <Wordmark className="text-sm text-white" />
          </a>
          <span className="font-mono" title="Free Scan app version and the x-verba scan engine it runs">
            Free Scan v{__APP_VERSION__}
            {engine && <> &middot; x-verba {engine}</>}
          </span>
        </div>
      </footer>
    </div>
  );
}
