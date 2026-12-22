import type { Context, Game } from '@tapisvert/tapis';
import { lamplight, type State } from '../src/game.ts';

const DECK = ['spark', 'spark', 'spark', 'spark', 'spark', 'stick', 'stick', 'stick', 'hand', 'spark'];

// `woods` comes out in this order; every hand and deck is what `deck` says,
// top first.
export function rigged(seats: number, woods: string[], deck: string[] = DECK): Game<State> {
  const base = lamplight('calm');
  return {
    ...base,
    setup(ctx) {
      let call = 0;
      const rng = Object.create(ctx.rng);
      const real = ctx.rng.shuffle.bind(ctx.rng);
      // Setup shuffles one deck per seat, then the woods, then the market.
      rng.shuffle = (l: string[]) => (++call <= seats ? [...deck] : call === seats + 1 ? [...woods, ...real(l)] : real(l));
      return base.setup({ ...ctx, rng } as Context);
    },
  };
}
