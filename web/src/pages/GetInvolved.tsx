import Page from '../components/Page';
import { Out } from '../components/Text';
import { CLI, CONTACT, CORE, FREE_SCAN, GITHUB, mistakeUrl } from '../data/links';

export default function GetInvolved() {
  const card = 'card p-6 flex flex-col';
  const button = 'quiet mt-8 self-start';
  return (
    <Page title="Help us make this better" intro="X-VERBA is open source and still learning. It misses things, and every example you send makes the next scan better.">
      <div className="grid gap-3 md:grid-cols-3">
        <section className={card}>
          <h2 className="text-lg font-medium text-white">Test it on your agent</h2>
          <p className="mt-3 flex-1 text-sm text-soft">
            A missed action, or a check of yours we didn&apos;t recognise, is the most useful thing you can tell us. It opens a public GitHub issue for you to finish.
          </p>
          <Out href={mistakeUrl()} className={button}>Tell us what we missed</Out>
        </section>
        <section className={card}>
          <h2 className="text-lg font-medium text-white">Improve the scanner</h2>
          <p className="mt-3 flex-1 text-sm text-soft">
            Teach it a new framework or a new kind of check. The <Out href={CLI}>X-VERBA CLI</Out> does the reading; <Out href={FREE_SCAN}>Free Scan</Out> is this website.
          </p>
          <Out href={`${CLI}/issues`} className={button}>See open issues</Out>
        </section>
        <section className={card}>
          <h2 className="text-lg font-medium text-white">Build with us</h2>
          <p className="mt-3 flex-1 text-sm text-soft">
            <Out href={CORE}>VSL-Core</Out> and its adapters are open source too. Try one in your agent, add an example, or write the adapter we don&apos;t have.
          </p>
          <Out href={GITHUB} className={button}>Browse our projects</Out>
        </section>
      </div>
      <p className="mt-8 text-sm text-soft">Want to work on something together? <a className="text-mint hover:underline" href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
    </Page>
  );
}
