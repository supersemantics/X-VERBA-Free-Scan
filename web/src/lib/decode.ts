/** On hover or keyboard focus, a button's letters show as 0s and 1s, then turn back into its words. */
const BUTTONS = '.btn, .quiet, .bar, .pill';
const START = 110; // ms before the first letter settles
const EACH = 34; // ms between one letter and the next
const FLICKER = 45; // ms between changes

interface Letter { el: HTMLSpanElement; char: string; thin: boolean }

/** Starts listening, and returns what stops it. Does nothing for people who ask for less motion. */
export function decodeButtons(): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let stop = () => {};

  // The real words stay in the button for screen readers and for layout. We only draw over them.
  const play = (button: HTMLElement) => {
    stop();
    const box = button.getBoundingClientRect();
    const layer = document.createElement('span');
    layer.setAttribute('aria-hidden', 'true');
    layer.className = 'decode';
    const letters: Letter[] = [];
    const range = document.createRange();
    const texts = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const text = node;
      const parent = text.parentElement!;
      if (parent.closest('.sr-only')) continue;
      const style = getComputedStyle(parent);
      [...text.nodeValue!].forEach((char, i) => {
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const at = range.getBoundingClientRect();
        if (!at.width || char === ' ') return;
        const el = document.createElement('span');
        el.textContent = char;
        el.style.cssText = `left:${at.left - box.left - button.clientLeft}px;top:${at.top - box.top - button.clientTop}px;width:${at.width}px;height:${at.height}px;line-height:${at.height}px;opacity:${style.opacity};-webkit-text-fill-color:${style.color}`;
        layer.append(el);
        letters.push({ el, char, thin: at.width < parseFloat(style.fontSize) * 0.4 });
      });
    }
    button.append(layer);
    button.classList.add('decoding');

    let frame = 0;
    let last = 0;
    const began = performance.now();
    stop = () => {
      cancelAnimationFrame(frame);
      layer.remove();
      button.classList.remove('decoding');
      stop = () => {};
    };
    const draw = (now: number) => {
      if (now - last > FLICKER) {
        last = now;
        letters.forEach(({ el, char, thin }, i) => {
          const settled = now - began > START + i * EACH;
          el.textContent = settled ? char : thin ? '' : Math.random() < 0.5 ? '0' : '1'; // a digit doesn't fit where an i or l goes
          el.classList.toggle('digit', !settled);
        });
        if (now - began > START + letters.length * EACH) return stop();
      }
      frame = requestAnimationFrame(draw);
    };
    draw(began + FLICKER + 1);
  };

  const buttonAt = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>(BUTTONS) : null);
  const over = (e: PointerEvent) => {
    const button = buttonAt(e.target);
    if (button && e.pointerType === 'mouse' && !button.contains(e.relatedTarget as Node | null)) play(button);
  };
  const focus = (e: FocusEvent) => {
    const button = buttonAt(e.target);
    if (button?.matches(':focus-visible')) play(button);
  };
  const click = () => stop(); // a click may change the words
  document.addEventListener('pointerover', over);
  document.addEventListener('focusin', focus);
  document.addEventListener('click', click, true);
  return () => {
    stop();
    document.removeEventListener('pointerover', over);
    document.removeEventListener('focusin', focus);
    document.removeEventListener('click', click, true);
  };
}
