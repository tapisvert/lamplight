import { TOOLS } from './cards.ts';
import type { Entry } from './game.ts';

// The log is written once for everybody: "@1 look|s at the shape." reads "You
// look at the shape." for the player in seat 1 and "Bob looks at the shape."
// for the rest. A verb goes with the last player named before it.
export function tell(text: string, me: number | null, name: (seat: number) => string): string {
  let mine = false;
  return text.replace(/@(\d+)|(\w+)\|(\w+)/g, (_, seat: string | undefined, verb: string, ending: string, at: number) => {
    if (seat === undefined) return mine ? verb : verb + ending;
    mine = Number(seat) === me;
    if (!mine) return name(Number(seat));
    return at === 0 || /[.:] $/.test(text.slice(0, at)) ? 'You' : 'you';
  });
}

// Several cards played one after the other, as one line in the same form.
export function tellPlays(names: string[], seat: number): string {
  const each = [...new Set(names)].map((n) => {
    const times = names.filter((x) => x === n).length;
    return TOOLS[n].title + (times > 1 ? ` x${times}` : '');
  });
  const sum = (what: 'light' | 'push' | 'draw') => names.reduce((n, x) => n + (TOOLS[x][what] ?? 0), 0);
  const gives = [sum('light') && `${sum('light')} light`, sum('push') && `${sum('push')} push`, sum('draw') && `${sum('draw')} card${sum('draw') > 1 ? 's' : ''}`].filter(Boolean);
  return `@${seat} play|s ${each.join(', ')}${gives.length ? `: ${gives.join(', ')}` : ''}.`;
}

// What everybody may read and what only this player may, in order.
export function merged(open: Entry[], own: Entry[] = []): Entry[] {
  return [...open, ...own].sort((a, b) => a.n - b.n);
}
