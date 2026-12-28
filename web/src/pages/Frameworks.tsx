import Page from '../components/Page';
import { Out } from '../components/Text';
import { CONTACT, CORE, NOT_READ_YET, READS_TODAY } from '../data/links';

export default function Frameworks() {
  return (
    <Page title="Frameworks" intro="A framework is the toolkit your AI agent is built with. We can scan agents built with these.">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <List title="Ready to scan" note="If your agent is written in Python." items={READS_TODAY} ready />
        <List title="Not yet" note="We can’t scan these today." items={NOT_READ_YET} />
      </div>
      <p className="mt-4 text-sm text-soft">Need another one? <a href={`mailto:${CONTACT}`} className="text-mint hover:underline">{CONTACT}</a></p>

      <section className="mt-10 border-t border-line pt-8">
        <h2 className="text-lg font-semibold text-white">Want to add checks to your agent?</h2>
        <p className="mt-1 max-w-2xl text-sm text-soft">
          That is a separate step, and you don&rsquo;t need it to scan. <Out href={CORE}>VSL</Out> is our free, open source way to check an action before your agent takes it. Pick your framework to open its setup guide on GitHub.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {[...READS_TODAY, ...NOT_READ_YET].map((f) => (
            <li key={f.name}><Out href={f.url} className="bar inline-block">{f.name}<span className="sr-only"> setup guide</span> <span aria-hidden="true" className="text-mint">&#8599;</span></Out></li>
          ))}
        </ul>
      </section>
    </Page>
  );
}

function List({ title, note, items, ready = false }: { title: string; note: string; items: { name: string }[]; ready?: boolean }) {
  return (
    <section>
      <h2 className="font-semibold text-white">{title}</h2>
      <p className="text-sm text-soft">{note}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {items.map((f) => (
          <li key={f.name} className={`flex items-center gap-2.5 ${ready ? 'text-mist' : 'text-soft'}`}>
            <span aria-hidden="true" className={`w-4 text-center ${ready ? 'text-mint' : ''}`}>{ready ? '\u2713' : '\u2013'}</span>{f.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
