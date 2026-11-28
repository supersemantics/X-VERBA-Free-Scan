import { useCursorGlow } from '../hooks/useCursorGlow';

// Fixed, full-viewport, behind everything (z-index: -1, see index.css): the
// website's fine-line grid, one subtle lime glow, and a soft glow that follows
// the cursor (off under prefers-reduced-motion). Mounted once in Layout.
export default function AmbientBackground() {
  useCursorGlow();

  return (
    <div className="ambient-bg print:hidden" aria-hidden="true">
      <div className="ambient-grid" />
      <div className="ambient-glow" />
      <div className="ambient-cursor-glow" />
    </div>
  );
}
