import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { startScan } from '../api/client';
import { saveRecentScan } from '../lib/recentScans';

export default function ScanProgress() {
  const navigate = useNavigate();
  const repoUrl = (useLocation().state as { repoUrl?: string } | null)?.repoUrl;
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  // React StrictMode mounts twice in development; the scan must start once.
  // Don't add a "cancelled" flag here: StrictMode's first cleanup would set it
  // and throw away the one real result.
  const started = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!repoUrl) {
      navigate('/', { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;
    startScan(repoUrl)
      .then((result) => {
        saveRecentScan(result.repo_name, repoUrl, result.scan_id);
        navigate(`/results/${result.scan_id}`, { state: { result }, replace: true });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'The scan failed. Please try again.'));
  }, [repoUrl, navigate]);

  return (
    <div className="m-auto w-full max-w-lg pb-[12vh] text-center" role="status">
      {error ? (
        <>
          <h1 className="text-xl font-semibold text-white">That scan didn&apos;t finish</h1>
          <p className="mt-3 text-soft">{error}</p>
          <button type="button" onClick={() => navigate('/')} className="btn mt-6">
            Try another link
          </button>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold text-white">Reading the code</h1>
          <p className="mt-3 text-soft break-words">{repoUrl}</p>
          <div className="mt-8 h-1 rounded bg-line overflow-hidden"><div className="h-full w-1/3 rounded bg-mint scanning" /></div>
          <p className="mt-4 text-sm text-soft">
            {seconds < 20 ? 'We read the code. We never run it.' : `Still going after ${seconds} seconds. Large repositories take longer.`}
          </p>
        </>
      )}
    </div>
  );
}
