import { Fragment, useState, type ReactNode } from 'react';

/** The report's own text uses `code` and **bold**. Everything else is shown as plain text, never as HTML. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith('`') && part.length > 2 ? (
          <code key={i} className="font-sans font-medium text-mint break-words">{part.slice(1, -1)}</code>
        ) : part.startsWith('**') && part.length > 4 ? (
          <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export function Out({ href, children, className = 'text-mint hover:underline' }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export function Code({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }, () => {});
  return (
    <div className="rounded-2xl border border-line bg-panel overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-line text-xs text-soft">
        <span className="label">{label}</span>
        <button type="button" onClick={copy} className="text-mint hover:underline">{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <pre className="p-4 text-xs leading-relaxed font-mono text-mist overflow-x-auto">{text}</pre>
    </div>
  );
}
