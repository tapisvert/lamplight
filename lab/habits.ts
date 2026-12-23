import { choose } from '../test/bot.ts';
import type { Bot } from './night.ts';
import { type Move, Sim } from './sim.ts';

// Today's bot, which follows a list of habits and never looks ahead. The deal
// is only there to hand it the state in the form it reads; it does not ask for
// a card nobody has seen.
const habits: Bot = (view, rnd): Move => {
  const sim = Sim.deal(view, rnd);
  const { action, args } = choose(sim.state, (id) => sim.face(id), rnd);
  return { action, args };
};
export default habits;
