import { el } from '@tapisvert/tapis/web';

// Moves what the page redraws. Things carry a data-key; whatever is found under
// the same key before and after a redraw glides from the old place to the new
// one, and fly() sends a copy of something from one place to another.
export type Places = Map<string, DOMRect>;

const still = matchMedia('(prefers-reduced-motion: reduce)');

export function places(box: HTMLElement): Places {
  const found: Places = new Map();
  for (const e of box.querySelectorAll<HTMLElement>('[data-key]')) {
    const r = e.getBoundingClientRect();
    if (r.width) found.set(e.dataset.key as string, r);
  }
  return found;
}

export function glide(box: HTMLElement, before: Places): void {
  if (still.matches) return;
  for (const e of box.querySelectorAll<HTMLElement>('[data-key]')) {
    const a = before.get(e.dataset.key as string);
    const b = e.getBoundingClientRect();
    if (!a || !b.width || Math.hypot(a.x - b.x, a.y - b.y) < 3) continue;
    e.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)`, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 450, easing: 'cubic-bezier(.3,.8,.3,1)' });
  }
}

let sky: HTMLElement | null = null;

// `pause` keeps it in place for a while first, so that people can read it.
export function fly(thing: HTMLElement, from: DOMRect | undefined, to: DOMRect | undefined, o: { delay?: number; pause?: number; shrink?: number } = {}): void {
  if (!from || !to || still.matches || document.hidden) return;
  sky ??= el('div', { class: 'sky', 'aria-hidden': 'true' });
  if (!sky.isConnected) document.body.append(sky);
  thing.removeAttribute('data-key');
  Object.assign(thing.style, { position: 'absolute', margin: '0', left: `${from.x + from.width / 2}px`, top: `${from.y + from.height / 2}px` });
  sky.append(thing);
  const x = to.x + to.width / 2 - from.x - from.width / 2;
  const y = to.y + to.height / 2 - from.y - from.height / 2;
  const pause = o.pause ?? 0;
  const total = 550 + pause;
  const here = 'translate(-50%, -50%)';
  thing.animate(
    [
      { transform: `${here} scale(${pause ? 1.15 : 1})`, opacity: 1, offset: 0 },
      { transform: `${here} scale(${pause ? 1.15 : 1})`, opacity: 1, offset: pause / total },
      { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${o.shrink ?? 0.5})`, opacity: 0.6, offset: 1 },
    ],
    { duration: total, delay: o.delay ?? 0, easing: 'ease-in-out', fill: 'both' },
  ).onfinish = () => thing.remove();
}
