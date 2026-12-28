import { CONTACT, CORE, CLI, FREE_SCAN, GITHUB, mistakeUrl } from '../data/links';
import type { ScanResult } from '../types';
import { Out } from './Text';

/** The call for testers and contributors: on the home page and under every report. */
export default function GetInvolved({ scan }: { scan?: ScanResult }) {
  const card = 'card p-5 flex flex-col';
  const button = 'mt-4 inline-block self-start rounded-lg border border-sage px-4 py-2 text-sm font-medium text-white hover:bg-forest hover:border-forest transition-colors';
  return (
    <section id="get-involved" className="mt-14 pt-8 border-t border-line scroll-mt-6">
      <p className="label">Open source</p>
      <h2 className="mt-2 text-xl font-semibold text-white">Help us make this better</h2>
      <p className="mt-2 text-sm text-soft max-w-2xl">
        X-VERBA is open source and still learning. It misses things, and every example you send makes the next scan better.
      </p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className={card}>
          <h3 className="font-semibold text-white">{scan ? 'Did we get something wrong?' : 'Test it on your agent'}</h3>
          <p className="mt-2 text-sm text-soft flex-1">
            A missed action, or a check of yours we didn&apos;t recognise, is the most useful thing you can tell us. It opens a public GitHub issue for you to finish.
          </p>
          <Out href={mistakeUrl(scan)} className={button}>Tell us what we missed</Out>
        </div>
        <div className={card}>
          <h3 className="font-semibold text-white">Improve the scanner</h3>
          <p className="mt-2 text-sm text-soft flex-1">
            Teach it a new framework or a new kind of check. The <Out href={CLI}>X-VERBA CLI</Out> does the reading; <Out href={FREE_SCAN}>Free Scan</Out> is this website.
          </p>
          <Out href={`${CLI}/issues`} className={button}>See open issues</Out>
        </div>
        <div className={card}>
          <h3 className="font-semibold text-white">Build with us</h3>
          <p className="mt-2 text-sm text-soft flex-1">
            <Out href={CORE}>VSL-Core</Out> and its adapters are open source too. Try one in your agent, add an example, or write the adapter we don&apos;t have.
          </p>
          <Out href={GITHUB} className={button}>Browse our projects</Out>
        </div>
      </div>
      <p className="mt-6 text-sm text-soft">
        Want to work on something together? <a className="text-mint hover:underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>
      </p>
    </section>
  );
}
