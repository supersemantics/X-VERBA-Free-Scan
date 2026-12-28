import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import GetInvolved from '../components/GetInvolved';
import { Out } from '../components/Text';
import { FEATURED_SCANS } from '../data/featuredScans';
import { CLI, NOT_READ_YET, READS_TODAY } from '../data/links';
import { getRecentScans } from '../lib/recentScans';

export default function Landing() {
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const recent = getRecentScans();

  const scan = (event: FormEvent) => {
    event.preventDefault();
    const link = repoUrl.trim();
    // A light check only: the server understands every shape GitHub links come
    // in and says precisely what is wrong when it can't use one.
    if (!/github\.com[/:]/i.test(link) && !/^[\w.-]+\/[\w.-]+\/?$/.test(link)) {
      setError('Paste a GitHub link, like https://github.com/org/repo');
      return;
    }
    navigate('/scanning', { state: { repoUrl: link } });
  };

  return (
    <div>
      <section className="grid gap-10 py-4 md:py-10 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14">
        <div className="min-w-0">
          <p className="label">Free scan for AI agents</p>
          <h1 className="mt-3 text-[1.75rem] md:text-4xl font-semibold text-white leading-tight">
            What can your AI agent do before anyone <span className="text-lime">checks</span>?
          </h1>
          <p className="mt-3 text-soft">
            Paste a GitHub link. We list the actions your agent can take, show the checks we recognise, and help you add the first one.
          </p>
          <form onSubmit={scan} className="mt-6">
            <label htmlFor="repo" className="block text-xs text-soft mb-2">Public GitHub repository, branch or folder</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="repo" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                value={repoUrl} onChange={(e) => { setRepoUrl(e.target.value); setError(''); }}
                placeholder="https://github.com/org/repo" aria-invalid={Boolean(error)} aria-describedby="repo-help"
                className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-4 py-2.5 text-base sm:text-sm text-white placeholder-soft/60 focus:outline-none focus:border-mint"
              />
              <button type="submit" className="btn px-7">Scan</button>
            </div>
            <p id="repo-help" className={`mt-3 text-xs leading-relaxed ${error ? 'text-white' : 'text-soft'}`}>
              {error || <>Public repositories only. No sign-in. We read the code and never run it. Private code? Use the <Out href={CLI}>X-VERBA CLI</Out> on your own computer.</>}
            </p>
          </form>
          {recent.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-soft" title="Kept in this browser only">Scan again</span>
              {recent.map((r) => (
                <button key={r.repoUrl} type="button" onClick={() => navigate('/scanning', { state: { repoUrl: r.repoUrl } })} className="pill">{r.repoName}</button>
              ))}
            </div>
          )}
        </div>
        <Examples />
      </section>
      <Frameworks />
      <GetInvolved />
    </div>
  );
}

/** Real reports to try before scanning anything of your own. */
function Examples() {
  const [picked, setPicked] = useState(0);
  const example = FEATURED_SCANS[picked];
  return (
    <div className="card min-w-0 p-5 sm:p-6">
      <h2 className="label">Try a real report</h2>
      <div role="group" aria-label="Example agents" className="mt-3 flex flex-wrap gap-2">
        {FEATURED_SCANS.map((f, i) => (
          <button key={f.slug} type="button" aria-pressed={i === picked} onClick={() => setPicked(i)} className="pill">{f.title}</button>
        ))}
      </div>
      <div key={example.slug} className="rise" aria-live="polite">
        <p className="mt-5 text-sm text-soft lg:min-h-[2.5rem]">{example.blurb}</p>
        <dl className="mt-4 grid grid-cols-3 gap-2">
          {([
            [example.actions, example.actions === 1 ? 'action' : 'actions'],
            [example.that_matter, example.that_matter === 1 ? 'that matters' : 'that matter'],
            [example.recognised, example.recognised === 1 ? 'check recognised' : 'checks recognised'],
          ] as const).map(([n, what], i) => (
            <div key={i} className={`flex flex-col-reverse justify-end rounded-xl border px-3 py-3 ${i === 1 ? 'border-sage bg-forest' : 'border-line bg-night'}`}>
              <dt className={`text-xs ${i === 1 ? 'text-white' : 'text-soft'}`}>{what}</dt>
              <dd className="text-xl font-semibold tabular-nums text-white">{n}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-soft">Built with {example.frameworks.join(', ')}</span>
          <Link to={`/results/${example.scan_id}`} className="btn">Open this report</Link>
        </div>
      </div>
    </div>
  );
}

function Frameworks() {
  const [later, setLater] = useState(false);
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-white">What you can scan</h2>
        <div role="group" aria-label="Frameworks" className="flex gap-2">
          <button type="button" aria-pressed={!later} onClick={() => setLater(false)} className="pill">Today, in Python</button>
          <button type="button" aria-pressed={later} onClick={() => setLater(true)} className="pill">Not yet</button>
        </div>
      </div>
      <p className="mt-2 text-sm text-soft max-w-2xl">
        {later ? 'We can’t scan these yet, but VSL already works there.' : 'You don’t need VSL to run a scan.'} Each link opens the VSL adapter that adds checks inside that framework.
      </p>
      <ul key={String(later)} className="rise mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {(later ? NOT_READ_YET : READS_TODAY).map((f) => (
          <li key={f.name}>
            <Out href={f.url} className="card flex h-full items-center justify-between gap-3 px-4 py-3 text-sm text-mist transition-colors hover:border-mint">
              <span>{f.name}</span><span className="shrink-0 text-xs text-mint">Adapter</span>
            </Out>
          </li>
        ))}
      </ul>
    </section>
  );
}
