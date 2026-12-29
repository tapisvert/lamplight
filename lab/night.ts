import { Table, type View, ViewTracker } from '@tapisvert/tapis';
import { lamplight, type Night, type State } from '../src/game.ts';
import { type Move, type Rnd, seeded } from './sim.ts';

// A bot gets what one player's page knows, and says what it does.
export type Bot = (view: View, rnd: Rnd) => Move;

// One night by its number: the same number is the same woods, deck and market,
// whoever plays it. The bot sits behind a real table, as a phone does.
export function openNight(night: Night, seed: number) {
  const bytes = seeded(`night ${seed}`);
  const table = new Table(lamplight(night), {
    seats: 1,
    entropy: (n) => Array.from({ length: n }, () => bytes(256).toString(16).padStart(2, '0')).join(''),
    clock: { now: () => 0, setTimer: () => 0, clearTimer: () => {} },
  });
  const { token } = table.join('bot');
  const tracker = new ViewTracker();
  table.watch(token, (u) => void tracker.apply(u));
  const play = (m: Move) => {
    const r = table.act(token, m.action, m.args);
    if (!r.accepted) throw new Error(`night ${seed}: ${m.action} ${JSON.stringify(m.args)}: ${r.error}`);
  };
  // A game with options waits in the lobby until somebody starts it.
  play({ action: 'tapis.start', args: null });
  return { table, view: tracker.view, play, state: () => table.store?.game as State };
}

export interface Result {
  seed: number;
  won: boolean;
  hearth: number;
  turns: number;
  moves: number;
  ms: number;
}

export function playNight(bot: Bot, night: Night, seed: number): Result {
  const g = openNight(night, seed);
  const rnd = seeded(`bot ${seed}`);
  const from = performance.now();
  let moves = 0;
  while (g.view.phase === 'playing') {
    if (++moves > 5000) throw new Error(`night ${seed} does not end`);
    g.play(bot(g.view, rnd));
  }
  const s = g.state();
  g.table.close();
  return { seed, won: s.over === 'won', hearth: s.hearth, turns: s.turns, moves, ms: performance.now() - from };
}
