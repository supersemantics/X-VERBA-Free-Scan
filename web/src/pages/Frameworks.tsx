import Page from '../components/Page';
import { Out } from '../components/Text';
import { CONTACT, NOT_READ_YET, READS_TODAY } from '../data/links';

export default function Frameworks() {
  return (
    <Page title="Frameworks" intro="You don’t need VSL to run a scan. Each adapter is a separate open source project that adds VSL checks inside that framework.">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <List title="We can scan these today" note="In Python." items={READS_TODAY} />
        <List title="Not yet" note="We can’t scan these, but VSL already works there." items={NOT_READ_YET} />
      </div>
      <p className="mt-6 text-sm text-soft">Need another one? <a href={`mailto:${CONTACT}`} className="text-mint hover:underline">{CONTACT}</a></p>
    </Page>
  );
}

function List({ title, note, items }: { title: string; note: string; items: { name: string; url: string }[] }) {
  return (
    <section>
      <h2 className="font-semibold text-white">{title}</h2>
      <p className="text-sm text-soft">{note}</p>
      <ul className="card mt-3 divide-y divide-line overflow-hidden">
        {items.map((f) => (
          <li key={f.name}>
            <Out href={f.url} className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-mist -outline-offset-2 transition-colors hover:bg-line/60">
              <span>{f.name}</span><span className="shrink-0 text-xs font-medium text-mint">See the adapter</span>
            </Out>
          </li>
        ))}
      </ul>
    </section>
  );
}
