import Page from '../components/Page';
import { Out } from '../components/Text';
import { CONTACT, CORE, NOT_READ_YET, READS_TODAY, type Framework } from '../data/links';

export default function Frameworks() {
  return (
    <Page title="Frameworks" intro="A framework is the toolkit your AI agent is built with. We can scan agents built with these.">
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <List title="Ready to scan" note="In the languages shown. TypeScript includes JavaScript." items={READS_TODAY} ready />
        <List title="Can’t scan yet" note="VSL already works with these. We can’t scan them yet, or agents written in C#." items={NOT_READ_YET} />
      </div>
      <p className="mt-6 text-sm text-soft">Need another one? <a href={`mailto:${CONTACT}`} className="text-mint hover:underline">{CONTACT}</a></p>

      <section className="mt-14 border-t border-line pt-12">
        <h2 className="text-2xl font-medium tracking-[-0.03em] text-white">Want to add checks to your agent?</h2>
        <p className="mt-3 max-w-2xl text-sm text-soft">
          That is a separate step, and you don&rsquo;t need it to scan. <Out href={CORE}>VSL</Out> is our free, open source way to check an action before your agent takes it. Pick your language to open the setup guide on GitHub.
        </p>
        <ul className="mt-6 grid gap-x-10 text-sm lg:grid-cols-2">
          {[...READS_TODAY, ...NOT_READ_YET].map((f) => (
            <li key={f.name} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-mist">
              {f.name}
              <span className="flex shrink-0 gap-2">
                {f.guides.map((g) => (
                  <Out key={g.language} href={g.url} className="bar"><span className="sr-only">{f.name} setup guide for </span>{g.language} <span aria-hidden="true" className="text-mint">&#8599;</span></Out>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}

function List({ title, note, items, ready = false }: { title: string; note: string; items: Framework[]; ready?: boolean }) {
  return (
    <section>
      <h2 className="text-lg font-medium text-white">{title}</h2>
      <p className="mt-1.5 text-sm text-soft lg:min-h-[3.2em]">{note}</p>
      <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
        {items.map((f) => (
          <li key={f.name} className={`flex items-center gap-2.5 py-2.5 ${ready ? 'text-mist' : 'text-soft'}`}>
            <span aria-hidden="true" className={`w-4 text-center ${ready ? 'text-mint' : ''}`}>{ready ? '\u2713' : '\u2013'}</span>{f.name}
            {f.scans.length > 0 && <span className="ml-auto shrink-0 text-xs text-soft">{f.scans.join(', ')}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
