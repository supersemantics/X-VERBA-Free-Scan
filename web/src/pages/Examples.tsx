import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { getExamples } from '../api/client';
import Page from '../components/Page';
import { Out } from '../components/Text';
import type { Example, HistoryEntry } from '../types';

export default function Examples() {
  const [examples, setExamples] = useState<Example[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [framework, setFramework] = useState('');
  useEffect(() => {
    getExamples().then(setExamples).catch(() => setFailed(true));
  }, []);
  const frameworks = [...new Set(examples?.flatMap((e) => e.frameworks))].sort();
  const shown = examples?.filter((e) => !framework || e.frameworks.includes(framework));
  return (
    <Page title="Example reports" intro="Public projects we have already scanned, mostly the framework makers’ own examples. View a report, or scan the project again to see whether anything changed.">
      {!shown ? (
        <p role="status" className="text-sm text-soft">{failed ? 'We couldn’t load the examples. Refresh the page to try again.' : 'Loading the examples'}</p>
      ) : (
        <>
          <div role="group" aria-label="Framework" className="mb-5 flex flex-wrap gap-2">
            {['', ...frameworks].map((f) => (
              <button key={f} type="button" aria-pressed={f === framework} onClick={() => setFramework(f)} className="pill">
                {f || 'All'}<span className="ml-1.5 tabular-nums opacity-80">{f ? examples!.filter((e) => e.frameworks.includes(f)).length : examples!.length}</span>
              </button>
            ))}
          </div>
          <ul className="card divide-y divide-line overflow-hidden">{shown.map((e) => <Row key={e.slug} example={e} />)}</ul>
          <p className="mt-4 max-w-3xl text-xs text-soft">
            These are demos, so a missing check may be on purpose. We read the code; we didn&apos;t run it, and we can get things wrong. The projects belong to their authors, who aren&apos;t connected with these reports, except for our own.
          </p>
        </>
      )}
    </Page>
  );
}

function Row({ example: e }: { example: Example }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-medium text-white">{e.title}</h2>
          <p className="mt-1 text-sm text-soft">{e.blurb}</p>
          <p className="mt-2 text-xs text-soft">{e.frameworks.join(', ')} &middot; {e.language} &middot; <Out href={e.repo}>See the code</Out></p>
          {e.pauses && <p className="mt-1 text-xs text-mist">Pauses for a person. We couldn&apos;t tell every action that covers.</p>}
        </div>
        <dl className="flex gap-4">
          {([
            [e.actions, e.actions === 1 ? 'action' : 'actions'],
            [e.that_matter, e.that_matter === 1 ? 'matters' : 'matter'],
            [e.pauses ? `${e.recognised}+` : e.recognised, !e.pauses && e.recognised === 1 ? 'check seen' : 'checks seen'],
          ] as const).map(([n, what]) => (
            <div key={what} className="flex w-[4.5rem] flex-col-reverse"><dt className="text-xs text-soft">{what}</dt><dd className="text-2xl font-medium tabular-nums tracking-[-0.03em] text-white">{n}</dd></div>
          ))}
        </dl>
        <div className="flex items-center gap-2">
          <Link to={`/results/${e.scan_id}`} aria-label={`View the report: ${e.title}`} className="bar bar-main">View</Link>
          <Link to="/scanning" state={{ repoUrl: e.repo }} aria-label={`Rescan: ${e.title}`} className="bar">Rescan</Link>
          <button type="button" aria-expanded={open} aria-controls={id} aria-label={`History: ${e.title}`} onClick={() => setOpen(!open)} className="bar">
            History <span className="tabular-nums text-soft">{e.history.length}</span>
          </button>
        </div>
      </div>
      <div id={id} hidden={!open} className="rise relative mt-4 overflow-x-auto"><History entries={e.history} /></div>
    </li>
  );
}

/** What changed since the scan before it. */
function change(now: HistoryEntry, before?: HistoryEntry): string {
  if (!now.finished) return 'Didn’t finish';
  if (!before) return 'First scan';
  if (now.actions !== before.actions || now.that_matter !== before.that_matter || now.recognised !== before.recognised) return 'Result changed';
  if (now.commit !== before.commit) return 'New code, same result';
  return now.engine_version !== before.engine_version ? 'New scanner, same result' : 'No change';
}

function History({ entries }: { entries: HistoryEntry[] }) {
  const cell = 'py-2 pr-5 whitespace-nowrap';
  return (
    <>
      <table className="w-full border-t border-line text-left text-xs text-soft">
        <thead><tr>{['When', 'Scanned by', 'Code version', 'x-verba', 'Actions', 'Matter', 'Checks seen', 'Compared with the scan before', ''].map((h) => <th key={h} scope="col" className={`${cell} font-medium`}>{h || <span className="sr-only">Report</span>}</th>)}</tr></thead>
        <tbody className="tabular-nums text-mist">
          {entries.map((h, i) => (
            <tr key={h.date + i} className="border-t border-line">
              <td className={cell}>{new Date(h.date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
              <td className={cell}>{h.by === 'us' ? 'Super Semantics' : 'A visitor'}</td>
              <td className={cell}>{h.commit?.slice(0, 7)}</td>
              <td className={cell}>{h.engine_version}</td>
              <td className={cell}>{h.actions}</td>
              <td className={cell}>{h.that_matter}</td>
              <td className={cell}>{h.recognised}</td>
              <td className={cell}>{change(h, entries.slice(i + 1).find((x) => x.finished))}</td>
              <td className="py-2 text-right">{h.scan_id && <Link to={`/results/${h.scan_id}`} className="font-medium text-mint hover:underline">View</Link>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-soft">We don&apos;t record who a visitor is. Visitors&apos; scans stay here until the next site update.</p>
    </>
  );
}
