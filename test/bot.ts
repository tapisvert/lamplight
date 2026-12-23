import type { Json, Table } from '@tapisvert/tapis';
import { SHAPES, TOOLS } from '../src/cards.ts';
import { DOORSTEP, FEED, fuelOf, harmOf, LANE, LOOK, priceOf, type State, strengthOf, type Walker } from '../src/game.ts';

// Plays every seat, sensibly but without looking ahead, and talks like people
// at a table do: what one has looked at, all know. Good enough to walk through
// the whole game and to see whether it is too easy or too hard. `clumsy` is how
// often in a hundred it does something at random.
export function step(table: Table<State>, tokens: string[], rnd: (n: number) => number, clumsy = 0): void {
  const { seat, action, args } = choose(table.store?.game as State, (id) => table.store?.secrets[id].value as string, rnd, clumsy);
  const r = table.act(tokens[seat], action, args);
  if (!r.accepted) throw new Error(`${action} ${JSON.stringify(args)}: ${r.error}`);
}

// `secret` names a card; it is only asked about cards that a player has seen.
export function choose(s: State, secret: (id: string) => string, rnd: (n: number) => number, clumsy = 0): { seat: number; action: string; args: Json } {
  const act = (seat: number, action: string, args: unknown = null) => ({ seat, action, args: args as Json });
  // The face as far as anybody knows it, which is what they were shown.
  const told = (w: Walker): string | null => w.face ?? (w.seen.length ? secret(s.looks[w.id][w.seen[0]]) : null);
  const worth = (n: string): number => TOOLS[n].cost * 2 + TOOLS[n].light + TOOLS[n].push;
  const slips = rnd(100) < clumsy;

  const open = s.flow.questions;
  if (open.length) {
    const q = open[rnd(open.length)];
    const pick = (): number[] => {
      if (slips) return Array.from({ length: q.min }, (_, i) => i);
      const card = (o: unknown): string => {
        const f = o as { discard?: string; hand: string; played?: string };
        return typeof o === 'string' ? secret(o) : f.discard ?? s.played.find((c) => c.id === f.played)?.name ?? secret(f.hand);
      };
      const cheapest = () => q.options.map((o, i) => [worth(card(o)), i]).sort((p, r) => p[0] - r[0])[0];
      if (q.kind === 'discard') return [cheapest()[1]];
      if (q.kind === 'burn') return cheapest()[0] <= 1 ? [cheapest()[1]] : [];
      if (q.kind === 'hound') return [s.hearth > 5 ? 0 : 1];
      if (q.kind === 'look') return [Math.max(0, q.options.findIndex((id) => !s.lane.find((w) => w.id === id)?.seen.length))];
      return [0];
    };
    return act(q.seat, 'answer', { id: q.id, picks: pick() });
  }

  const me = s.turn;
  if (s.players[me].hand.length) return act(me, 'play', s.players[me].hand[0]);
  if (slips) return act(me, 'end');
  const near = [...s.lane].sort((p, q) => p.step - q.step);
  const left = (w: Walker) => strengthOf(w, w.face as string) - w.push;
  const foes = near.filter((w) => w.face && !SHAPES[w.face].friend && !SHAPES[w.face].gift);
  // What stands at the house counts by the harm it is about to do.
  const urgent = foes.filter((w) => w.step === DOORSTEP).sort((p, q) => harmOf(q, q.face as string) - harmOf(p, p.face as string));
  const lenders = s.players.flatMap((p, seat) => (seat === me || p.lent ? [] : p.hand.filter((id) => TOOLS[secret(id)].lend).map((id) => ({ seat, id, push: TOOLS[secret(id)].push, light: TOOLS[secret(id)].light }))));
  const help = lenders.reduce((n, l) => n + l.push, 0);

  const free = foes.find((w) => left(w) === 0) ?? [...urgent, ...foes].find((w) => left(w) <= s.push);
  if (free) return act(me, 'push', free.id);
  const saved = urgent.find((w) => left(w) <= s.push + help);
  if (saved && lenders.some((l) => l.push)) {
    const l = lenders.filter((x) => x.push).sort((p, q) => q.push - p.push)[0];
    return act(l.seat, 'lend', { card: l.id, to: me });
  }
  const friend = near.find((w) => w.face && SHAPES[w.face].friend);
  if (friend && s.light) return act(me, 'call', friend.id);

  // Somebody known to be a friend, or something this turn's push would do for.
  const foggy = near.filter((w) => !w.face);
  const wanted = foggy.find((w) => {
    const f = told(w);
    if (!f || priceOf(w, me) > s.light) return false;
    if (SHAPES[f].friend) return true;
    if (SHAPES[f].leaves) return SHAPES[f].harm > 1 ? w.step <= 1 : false;
    return s.push > 0;
  });
  if (wanted) return act(me, 'uncover', wanted.id);
  const deck = s.players[me].deck.length + s.players[me].discard.length;
  const late = s.woods.length <= 3 * s.players.length;
  const buys = s.market.flatMap((n, i) => (n && TOOLS[n].cost <= s.light ? [i] : [])).sort((p, q) => TOOLS[s.market[q] as string].cost - TOOLS[s.market[p] as string].cost);
  const unknown = foggy.filter((w) => !w.seen.length);
  const close = unknown[0] && (unknown[0].step <= 2 || (s.push > 0 && unknown[0].step < LANE));
  if (close && s.light >= LOOK && (late || !buys.length || unknown[0].step <= 2 || s.push >= 2)) return act(me, 'look', unknown[0].id);
  if (buys.length && !late) return act(me, 'buy', buys[0]);
  const junk = fuelOf([], s.played, s.players[me].discard, me).find((f) => worth('played' in f ? (s.played.find((c) => c.id === f.played)?.name as string) : (f as { discard: string }).discard) <= 1);
  if (junk && !s.fed && deck > 6 && s.light >= FEED && !late) return act(me, 'feed', junk);
  if (unknown[0] && s.light >= LOOK) return act(me, 'look', unknown[0].id);
  if (s.push && foes[0]) return act(me, 'push', ([...urgent].reverse()[0] ?? foes.sort((p, q) => left(p) - left(q))[0]).id);
  if (buys.length) return act(me, 'buy', buys[0]);
  return act(me, 'end');
}
