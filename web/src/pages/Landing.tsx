import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Out } from '../components/Text';
import { CLI, NOT_READ_YET, READS_TODAY } from '../data/links';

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
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center pb-[8vh] text-center">
      <h1 className="text-[2.25rem] font-medium leading-[1.05] tracking-[-0.045em] text-white md:text-[3.75rem]">
        What can your AI agent do before anyone <span className="text-mint">checks</span>?
      </h1>
      <form onSubmit={scan} className="mx-auto mt-12 w-full max-w-2xl text-left">
        <label htmlFor="repo" className="mb-3 block text-sm font-medium text-white">Paste your GitHub link</label>
        <div className="field flex flex-col gap-2 p-2 sm:flex-row">
          <input
            ref={box} id="repo" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            value={repoUrl} onChange={(e) => { setRepoUrl(e.target.value); setError(''); }}
            placeholder="https://github.com/org/repo" aria-invalid={Boolean(error)} aria-describedby="repo-help"
            className="min-w-0 flex-1 bg-transparent px-4 py-3.5 text-base text-white placeholder-[#7F8E87] focus-visible:outline-none"
          />
          <button type="submit" className="btn px-10 py-3.5 text-base">Scan</button>
        </div>
        <p id="repo-help" role={error ? 'alert' : undefined} className={`mt-3 text-sm ${error ? 'font-medium text-amber' : 'text-soft'}`}>
          {error || <>Public projects only. We read the code and never run it. Private code? <Out href={CLI}>Use the CLI</Out>.</>}
        </p>
      </form>
      <dl className="mx-auto mt-8 grid w-full max-w-2xl gap-x-8 gap-y-1 border-t border-line pt-7 text-left text-sm max-sm:[&>dd]:mb-3 sm:grid-cols-[auto_1fr] sm:gap-y-3">
        <dt className="font-medium text-white">Frameworks</dt>
        <dd><Ticks items={READS_TODAY.map((f) => f.name)} /></dd>
        <dt className="font-medium text-white">Languages</dt>
        <dd><Ticks items={['Python', 'TypeScript and JavaScript (LangGraph and LangChain)']} /></dd>
        <dt className="text-soft">Can&rsquo;t scan yet</dt>
        <dd className="text-soft">C#, and {NOT_READ_YET.length} more frameworks that VSL already works with. <Link to="/frameworks" className="text-mint hover:underline">See the list</Link></dd>
      </dl>
      <p className="mt-10 text-sm text-soft">
        Just looking? <Link to="/examples" className="font-medium text-mint hover:underline">Open an example report</Link>
      </p>
    </div>
  );
}

function Ticks({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-mist">
      {items.map((name) => <li key={name}><span aria-hidden="true" className="mr-1.5 text-mint">{'\u2713'}</span>{name}</li>)}
    </ul>
  );
}
