import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Out } from '../components/Text';
import { CLI } from '../data/links';

/** One job: take the link. Everything else has its own page. */
export default function Landing() {
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Ready to paste into. Not on phones, where it would open the keyboard over the page.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) box.current?.focus();
  }, []);

  const scan = (event: FormEvent) => {
    event.preventDefault();
    const link = repoUrl.trim();
    // A light check only: the server understands every shape GitHub links come
    // in and says precisely what is wrong when it can't use one.
    if (!/github\.com[/:]/i.test(link) && !/^[\w.-]+\/[\w.-]+\/?$/.test(link)) {
      setError('That doesn’t look like a GitHub link. Try one like https://github.com/org/repo');
      box.current?.focus();
      return;
    }
    navigate('/scanning', { state: { repoUrl: link } });
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center pb-[12vh] text-center">
      <h1 className="text-[1.75rem] font-semibold leading-tight text-white md:text-4xl">
        What can your AI agent do before anyone <span className="text-lime">checks</span>?
      </h1>
      <form onSubmit={scan} className="mt-8 text-left">
        <label htmlFor="repo" className="mb-2 block text-sm font-semibold text-white">Paste your GitHub link</label>
        <div className="flex flex-col gap-2 rounded-2xl sm:flex-row sm:bg-white sm:p-2 sm:shadow-[0_0_0_4px_rgba(124,201,164,0.25)] sm:focus-within:shadow-[0_0_0_4px_rgba(124,201,164,0.6)]">
          <input
            ref={box} id="repo" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            value={repoUrl} onChange={(e) => { setRepoUrl(e.target.value); setError(''); }}
            placeholder="https://github.com/org/repo" aria-invalid={Boolean(error)} aria-describedby="repo-help"
            className="min-w-0 flex-1 rounded-xl bg-white px-4 py-3.5 text-base text-night placeholder-[#5b6a63] sm:focus-visible:outline-none"
          />
          <button type="submit" className="btn rounded-xl px-8 py-3.5 text-base">Scan</button>
        </div>
        <p id="repo-help" role={error ? 'alert' : undefined} className={`mt-3 text-sm ${error ? 'font-semibold text-white' : 'text-soft'}`}>
          {error || <>Public Python projects. We read the code and never run it. Private code? <Out href={CLI}>Use the CLI</Out>.</>}
        </p>
      </form>
      <p className="mt-10 text-sm text-soft">
        Just looking? <Link to="/examples" className="font-medium text-mint hover:underline">Open an example report</Link>
      </p>
    </div>
  );
}
