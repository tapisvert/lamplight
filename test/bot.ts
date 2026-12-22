import type { Table } from '@tapisvert/tapis';
import { SHAPES, TOOLS } from '../src/cards.ts';
import { LOOK, type State, UNCOVER } from '../src/game.ts';

// Plays every seat, sensibly but without looking ahead. Good enough to walk
// through the whole game and to see whether it is too easy or too hard.
export function step(table: Table<State>, tokens: string[], rnd: (n: number) => number, clumsy = 0): void {
  const s = table.store?.game as State;
  const secret = (id: string) => table.store?.secrets[id].value as string;
  const act = (seat: number, action: string, args: unknown = null) => {
    const r = table.act(tokens[seat], action, args as never);
    if (!r.accepted) throw new Error(`${action} ${JSON.stringify(args)}: ${r.error}`);
  };
  const open = s.flow.questions;
  if (open.length) {
    const q = open[rnd(open.length)];
    const pick = (): number[] => {
      if (rnd(100) < clumsy) return Array.from({ length: q.min }, (_, i) => i);
      const worth = (o: unknown): number => {
        const id = typeof o === 'string' ? o : ((o as { hand?: string }).hand ?? '');
        const n = typeof o === 'object' && (o as { discard?: string }).discard ? (o as { discard: string }).discard : secret(id);
        return TOOLS[n].cost * 2 + TOOLS[n].light + TOOLS[n].push;
      };
      if (q.kind === 'discard' || q.kind === 'burn') return [q.options.map((o, i) => [worth(o), i]).sort((a, b) => a[0] - b[0])[0][1]];
      if (q.kind === 'hound') return [s.hearth > 4 ? 0 : 1];
      if (q.kind === 'look') return [0];
      if (q.kind === 'offer') return [0];
      return [rnd(q.options.length)];
    };
    act(q.seat, 'answer', { id: q.id, picks: pick() });
    return;
  }
  const me = s.turn;
  if (s.players[me].hand.length) return act(me, 'play', s.players[me].hand[0]);
  const near = [...s.lane].sort((a, b) => a.step - b.step);
  const target = near.find((w) => w.face && SHAPES[w.face].strength <= s.push);
  if (target) return act(me, 'push', target.id);
  const short = near.find((w) => w.face && w.step <= 3 && SHAPES[w.face].strength > s.push);
  if (short) {
    for (const [seat, p] of s.players.entries()) {
      if (seat === me || p.lent) continue;
      const card = p.hand.find((id) => TOOLS[secret(id)].lend && TOOLS[secret(id)].push);
      if (card) return act(seat, 'lend', card);
    }
  }
  const foggy = near.filter((w) => !w.face);
  if (foggy[0] && foggy[0].step <= 3 && s.light >= UNCOVER) return act(me, 'uncover', foggy[0].id);
  const buys = s.market.flatMap((n, i) => (n && TOOLS[n].cost <= s.light ? [i] : []));
  if (buys.length) return act(me, 'buy', buys.sort((a, b) => TOOLS[s.market[b] as string].cost - TOOLS[s.market[a] as string].cost)[0]);
  if (foggy[0] && s.light >= UNCOVER) return act(me, 'uncover', foggy[0].id);
  if (foggy[0] && s.light >= LOOK && rnd(2)) return act(me, 'look', foggy[rnd(foggy.length)].id);
  act(me, 'end');
}
