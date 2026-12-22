import type { Context, Game } from '@tapisvert/tapis';
import { lamplight, type State } from '../src/game.ts';

const DECK = ['spark', 'spark', 'spark', 'spark', 'spark', 'stick', 'stick', 'stick', 'hand', 'spark'];

// `woods` comes out in this order, with nothing after it that was not asked
// for unless `more`; every hand and deck is what `deck` says, top first.
export function rigged(seats: number, woods: string[], deck: string[] = DECK, more = true): Game<State> {
  const base = lamplight('calm', (real) => (more ? [...woods, ...real.slice(woods.length)] : woods));
  return {
    ...base,
    setup(ctx) {
      let call = 0;
      const real = ctx.rng.shuffle.bind(ctx.rng);
      // Setup shuffles one deck per seat before anything else.
      const rng = { int: ctx.rng.int.bind(ctx.rng), shuffle: (l: string[]) => (++call <= seats ? [...deck] : real(l)) };
      return base.setup({ ...ctx, rng } as unknown as Context);
    },
  };
}
