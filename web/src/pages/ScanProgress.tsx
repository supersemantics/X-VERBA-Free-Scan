import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { NotStarted, startScan } from '../api/client';
import { saveRecentScan } from '../lib/recentScans';

export default function ScanProgress() {
  const navigate = useNavigate();
  const repoUrl = (useLocation().state as { repoUrl?: string } | null)?.repoUrl;
  const [error, setError] = useState<Error | null>(null);
  const [seconds, setSeconds] = useState(0);
  // React StrictMode mounts twice in development; the scan must start once.
  // Don't add a "cancelled" flag here: StrictMode's first cleanup would set it
  // and throw away the one real result.
  const started = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const begin = useCallback((link: string) => {
    setError(null);
    setSeconds(0);
    startScan(link)
      .then((result) => {
        saveRecentScan(result.repo_name, link, result.scan_id);
        navigate(`/results/${result.scan_id}`, { state: { result }, replace: true });
      })
      .catch((err) => setError(err instanceof Error ? err : new Error('The scan failed. Please try again.')));
  }, [navigate]);

  useEffect(() => {
    if (!repoUrl) {
      navigate('/', { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;
    begin(repoUrl);
  }, [repoUrl, navigate, begin]);

  return (
    <div className="m-auto w-full max-w-xl pb-[12vh] text-center" role="status">
      {error ? (
        <>
          <h1 className="text-3xl font-medium tracking-[-0.035em] text-white md:text-[2.75rem]">{error instanceof NotStarted ? 'Not just yet' : <>That scan didn&apos;t finish</>}</h1>
          <p className="mt-5 text-soft">{error.message}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {error instanceof NotStarted && <button type="button" onClick={() => begin(repoUrl!)} className="btn">Try again</button>}
            <button type="button" onClick={() => navigate('/')} className={error instanceof NotStarted ? 'quiet' : 'btn'}>Try another link</button>
          </div>
        </>
      ) : (
        <>
          <h1 className="text-3xl font-medium tracking-[-0.035em] text-white md:text-[2.75rem]">Reading the code</h1>
          <p className="mt-5 text-soft break-words font-mono text-sm">{repoUrl}</p>
          <div className="mt-10 h-px bg-line overflow-hidden"><div className="h-full w-1/3 bg-mint scanning" /></div>
          <p className="mt-6 text-sm text-soft">
            {seconds < 20 ? 'We read the code. We never run it.' : `Still going after ${seconds} seconds. Large repositories take longer.`}
          </p>
        </>
      )}
    </div>
  );
}
