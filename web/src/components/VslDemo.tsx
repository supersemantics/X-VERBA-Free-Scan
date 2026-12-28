import { useEffect, useState } from 'react';
import { CORE } from '../data/links';
import type { Report } from '../types';
import { Code, Out } from './Text';

const RULE = `async def refund_allowed(args):
    return (args["amount"] <= 500
            and ORDERS[args["order_id"]] == args["customer"])

gate = adapter.compile_invariant(Invariant(
    name="refund-allowed",
    description="Refunds of $500 or less, on the customer's own order.",
    rule=refund_allowed,
))

await gate(args)       # stops here if the rule fails
issue_refund(**args)   # only runs if it holds`;

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

export default function VslDemo({ report, onFix }: { report: Report; onFix: () => void }) {
  const demo = report.see_vsl_work;
  const [picked, setPicked] = useState(1);
  // 0 waiting, 1 the AI has asked, 2 the rule is being checked, 3 finished
  const [stage, setStage] = useState(0);
  const [code, setCode] = useState(false);
  useEffect(() => {
    if (stage === 0 || stage === 3) return;
    const timer = setTimeout(() => setStage(stage + 1), 700);
    return () => clearTimeout(timer);
  }, [stage]);
  const run = () => setStage(matchMedia('(prefers-reduced-motion: reduce)').matches ? 3 : 1);
  const { call, without_vsl: before, with_vsl: after } = demo.cases[picked];
  const paid = after.paid > 0;
  const first = report.how_to_fix.first_check;
  return (
    <div>
      <p className="label">VSL-Core in action</p>
      <h2 className="mt-1 text-2xl font-semibold text-white">One agent, one action, with and without VSL</h2>
      <p className="mt-1 text-sm text-soft max-w-2xl">
        An AI handles refunds. The rule: <strong className="text-white">{demo.rule}</strong> Pick what the AI asks for, then run it.
      </p>

      <div className="mt-5 grid gap-2 sm:grid-cols-3" role="group" aria-label="What the AI asks for">
        {demo.cases.map((c, i) => (
          <button
            key={c.title}
            type="button"
            aria-pressed={i === picked}
            onClick={() => { setPicked(i); setStage(0); }}
            className={`text-left rounded-xl border p-4 transition-colors ${i === picked ? 'border-mint bg-forest' : 'border-line bg-panel hover:border-sage'}`}
          >
            <span className="block text-sm font-semibold text-white">{c.title}</span>
            <span className={`mt-1 block text-xs ${i === picked ? 'text-white' : 'text-soft'}`}>{c.story}</span>
          </button>
        ))}
      </div>

      <div className="card mt-3 flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="min-w-0">
      <p className="label">The AI calls</p>
      <code className="mt-1 block font-mono text-xs text-mist break-words">
        issue_refund(customer=&quot;{call.customer}&quot;, order_id=&quot;{call.order_id}&quot;, amount={call.amount})
      </code>
      </div>
      <button type="button" onClick={run} className="btn">{stage === 0 ? 'Run it' : 'Run again'}</button>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2" aria-live="polite">
        <div className="card p-5">
          <h3 className="label">Without VSL</h3>
          <Path steps={['AI asks', 'Refund']} reached={stage === 0 ? 0 : stage === 1 ? 1 : 2} />
          {stage >= 2 ? (
            <div className="rise">
              <p className="mt-4 text-2xl font-semibold text-white">{money(before.paid)} paid</p>
              <p className="mt-2 text-sm text-soft">Nothing asks whether the rule holds. The refund runs, and there is no record of why.</p>
            </div>
          ) : <Waiting running={stage > 0} />}
        </div>
        <div className="lit rounded-2xl border border-mint p-5">
          <h3 className="label">With VSL</h3>
          <Path steps={['AI asks', 'Rule checked', 'Refund']} reached={stage < 3 ? stage : paid ? 3 : 2} stopped={stage === 3 && !paid} />
          {stage === 3 ? (
            <div className="rise">
              <p className="mt-4 text-2xl font-semibold text-white">
                {paid ? `${money(after.paid)} paid` : <span className="text-mint">Stopped</span>}
              </p>
              <p className="mt-2 text-sm text-soft">
                {paid ? 'The rule holds, so the refund runs as normal.' : 'The rule is checked before the refund. It fails, so the refund never runs.'}
              </p>
              <ul className="mt-3 space-y-1 text-xs text-mist">
                {after.message && <li className="font-mono break-words">{after.message}</li>}
                <li>{after.enforcement === 'BEFORE_ACTION' ? 'Record: the check came before the action' : 'Record: the check did not come first'}</li>
                <li>{after.record_intact ? 'Record: unchanged since it was written' : 'Record: has been changed'}</li>
              </ul>
            </div>
          ) : <Waiting running={stage > 0} />}
        </div>
      </div>
      <p className="mt-3 text-xs text-soft">
        Replayed from a saved, real run of VSL-Core {demo.vsl_core_version}. No real money moved.
      </p>

      <div className="card mt-6 p-5">
        <div>
          <h3 className="font-semibold text-white">You write the rule. VSL makes it hold.</h3>
          <p className="mt-1 text-sm text-soft max-w-2xl">
            The AI can still get it wrong. It just can&apos;t act on it: the check runs before the action, every time, and leaves a record you can read later.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {first && <button type="button" onClick={onFix} className="btn">See it for {first.action}</button>}
            <button type="button" aria-expanded={code} onClick={() => setCode(!code)} className="quiet">{code ? 'Hide the rule' : 'Show the rule in Python'}</button>
          </div>
          {code && <div className="rise mt-4"><Code text={RULE} label="The rule, in Python (shortened)" /></div>}
          <ul className="mt-5 space-y-2 text-sm">
            <li><Out href={CORE}>VSL-Core on GitHub</Out> <span className="text-soft">Free and open source.</span></li>
            <li><Out href={demo.link}>Agent Gap Lab</Out> <span className="text-soft">A full agent, run three ways.</span></li>
          </ul>
        </div>
      </div>
    </div>
  );
}

const Waiting = ({ running }: { running: boolean }) => <p className="mt-4 text-sm text-soft">{running ? 'Running' : 'Press Run it to see what happens.'}</p>;

/** The steps from the AI's request to the refund, lit up as far as the run has got. */
function Path({ steps, reached, stopped = false }: { steps: string[]; reached: number; stopped?: boolean }) {
  return (
    <ol className="mt-3 flex items-center text-xs">
      {steps.map((s, i) => (
        <li key={s} className={`flex items-center ${i ? 'flex-1' : ''}`}>
          {i > 0 && <span aria-hidden="true" className={`mx-2 h-px min-w-3 flex-1 transition-colors duration-500 ${i < reached ? 'bg-mint' : 'bg-soft/30'}`} />}
          <span className={`whitespace-nowrap rounded-full border px-2.5 py-1 transition-colors duration-500 ${i < reached ? 'border-mint text-white' : 'border-soft/30 text-soft'} ${stopped && i === steps.length - 1 ? 'line-through' : ''}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}
