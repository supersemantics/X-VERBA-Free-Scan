import GlossaryTerm from './GlossaryTerm';

interface GammaGaugeProps {
  /** A Gamma in 0..1, or null when there is none to show ("n/a"). */
  value: number | null;
  size?: 'sm' | 'lg';
  /** Which Gamma: shown before the value, e.g. "Provisional Γ". Defaults to "Γ". */
  label?: string;
  /** Glossary entry for the label's hover card. */
  glossaryId?: string;
}

function colorFor(v: number) {
  if (v >= 0.9) return { text: 'text-verba-green', bg: 'bg-verba-green', label: 'Well governed' };
  if (v >= 0.5) return { text: 'text-verba-amber', bg: 'bg-verba-amber', label: 'Partial coverage' };
  return { text: 'text-verba-red', bg: 'bg-verba-red', label: 'Significant governance gaps' };
}

export default function GammaGauge({ value, size = 'lg', label = 'Γ', glossaryId = 'GAMMA' }: GammaGaugeProps) {
  const none = value === null;
  const color = none ? { text: 'text-verba-muted', bg: 'bg-verba-olive-dark', label: 'Not available' } : colorFor(value);
  const shown = none ? 'n/a' : value.toFixed(2);

  if (size === 'lg') {
    const circumference = 2 * Math.PI * 60;
    const filled = none ? 0 : circumference * value;
    return (
      <div className="flex flex-col items-center gap-4 p-8 rounded-lg bg-verba-surface border border-verba-border">
        <div className="relative w-40 h-40">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle cx="70" cy="70" r="60" fill="none" stroke="rgba(240,240,231,0.13)" strokeWidth="2" />
            <circle
              cx="70"
              cy="70"
              r="60"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray={`${filled} ${circumference - filled}`}
              className={`${color.text} transition-all duration-1000 ease-out`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <GlossaryTerm id={glossaryId} variant="hover-only">
              <span className="label-mono">{label}</span>
            </GlossaryTerm>
            <span className={`text-4xl font-mono ${color.text}`}>{shown}</span>
          </div>
        </div>
        <span className={`text-sm ${color.text}`}>{color.label}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <GlossaryTerm id={glossaryId} variant="hover-only">
        <span className={`font-mono text-sm ${color.text}`}>
          {label} {shown}
        </span>
      </GlossaryTerm>
      <span className={`w-1.5 h-1.5 rounded-full ${color.bg}`} aria-hidden="true" />
    </div>
  );
}
