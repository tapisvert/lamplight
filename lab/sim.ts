import type { Context, Game, Json, View } from '@tapisvert/tapis';
import { type Part, SHAPES, TOOLS } from '../src/cards.ts';
import { CALL, FEED, type HandScene, lamplight, LOOK, NIGHTS, priceOf, type State, strengthOf, type TableScene } from '../src/game.ts';

// A running game that can be copied and played on, thousands of times a second.
//
// deal() makes one out of what a player's own page knows, and nothing else: it
// takes the View a client holds, never the host's state. Whatever the player
// has not seen is dealt afresh in a way that fits everything they have seen, so
// two deals from the same view differ in the fog, the woods, the deck and the
// market pile. The rules are the real ones, src/game.ts; only the hashing, the
// log and the clock are left out.
//
//   const sim = Sim.deal(view, rnd);
//   const one = sim.copy();
//   while (!one.over) { const m = one.moves(); one.play(m[rnd(m.length)]); }

// A uniform integer in [0, n).
export type Rnd = (n: number) => number;

export interface Move {
  action: string;
  args: Json;
}

// All a search needs. Sim.deal(view, rnd) makes one.
export interface SimGame {
  // null while the night is still going.
  readonly over: 'won' | 'lost' | null;
  // Everything that can be done now, whoever has to do it.
  moves(): Move[];
  // Plays one of those moves. This changes the game: copy() it first to keep it.
  play(move: Move): void;
  // Another game at the same point, with the same hidden cards.
  copy(rnd?: Rnd): SimGame;
  // A move in words. The same words mean the same move.
  words(move: Move): string;
}

// sfc32. The seed is anything; the same one gives the same numbers.
export function seeded(seed: string | number): Rnd {
  let h = 2166136261;
  const word = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) | 0;
  };
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let [a, b, c, d] = [word(), word(), word(), 1];
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = ((c << 21) | (c >>> 11)) + t | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) next();
  return (n) => Math.floor((next() / 4294967296) * n);
}

export function shuffle<T>(items: T[], rnd: Rnd): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

const games = Object.fromEntries(Object.keys(NIGHTS).map((n) => [n, lamplight(n as keyof typeof NIGHTS)])) as { [night: string]: Game<State> };

// Nobody reads a simulated game's log.
const noLog = Object.assign([], { push: () => 0 }) as unknown as State['log'];

export class Sim implements SimGame {
  readonly state: State;
  #faces: Map<string, string>; // of the cards that were there at the deal; never changed
  #made: number;               // cards made since, whose ids are "face#number"
  #rnd: Rnd;
  #ctx: Context;

  constructor(state: State, faces: Map<string, string>, rnd: Rnd, made = 0) {
    this.state = state;
    this.#faces = faces;
    this.#rnd = rnd;
    this.#made = made;
    const nothing = () => {};
    const hide = (values: Json[]) => values.map((v) => `${v as string}#${++this.#made}`);
    const rng = { int: (n: number) => this.#rnd(n), shuffle: <T>(l: T[]) => shuffle(l, this.#rnd) };
    this.#ctx = {
      seats: state.players.length,
      gameNumber: 1,
      now: 0,
      rng,
      setDeadline: nothing,
      clearDeadline: nothing,
      deadline: () => null,
      commit: nothing,
      show: nothing,
      reveal: nothing,
      forget: nothing,
      secret: (id: string) => this.face(id),
      hide,
      shuffle: (ids: string[]) => hide(rng.shuffle(ids.map((id) => this.face(id)))),
    } as unknown as Context;
  }

  static deal(view: View, rnd: Rnd): Sim {
    const { state, faces } = deal(view, rnd);
    return new Sim(state, faces, rnd);
  }

  // What a card is in this deal. For a hidden one that is a guess, not news.
  face(id: string): string {
    const at = id.indexOf('#');
    const face = at < 0 ? this.#faces.get(id) : id.slice(0, at);
    if (face === undefined) throw new Error(`no card ${id}`);
    return face;
  }

  // Another game at the same point. It goes its own way from here, with its own
  // luck if it gets its own `rnd`.
  copy(rnd = this.#rnd): Sim {
    return new Sim(copyState(this.state), this.#faces, rnd, this.#made);
  }

  get over(): 'won' | 'lost' | null {
    return this.state.over;
  }

  // Plays a move for whoever has to play it. Only what moves() lists is allowed.
  play(m: Move): void {
    const s = this.state;
    const seat = s.flow.questions[0]?.seat ?? s.turn;
    games[s.night].act(s, { seat, action: m.action, args: m.args }, this.#ctx);
  }

  // Everything that can be done now. Of several equal cards only one is listed.
  moves(): Move[] {
    const s = this.state;
    if (s.over) return [];
    const list: Move[] = [];
    const add = (action: string, args: Json = null) => void list.push({ action, args });
    const q = s.flow.questions[0];
    const p = s.players[q?.seat ?? s.turn];
    if (q) {
      const seen = new Set<string>();
      q.options.forEach((o, i) => {
        const name = this.#optionName(o);
        if (seen.has(name)) return;
        seen.add(name);
        add('answer', { id: q.id, picks: [i] });
      });
      if (q.min === 0) add('answer', { id: q.id, picks: [] });
      return list;
    }
    // Short lists, so looking through them is quicker than a set.
    const names: string[] = [];
    for (const id of p.hand) {
      const name = this.face(id);
      if (names.includes(name)) continue;
      names.push(name);
      add('play', id);
    }
    for (const w of s.lane) {
      if (!w.face) {
        if (!w.seen.includes(s.turn) && s.light >= LOOK) add('look', w.id);
        if (s.light >= priceOf(w, s.turn)) add('uncover', w.id);
      } else if (SHAPES[w.face].friend) {
        if (s.light >= CALL) add('call', w.id);
      } else if (s.push > 0 || w.push >= strengthOf(w, w.face)) add('push', w.id);
    }
    for (let i = 0; i < s.market.length; i++) {
      const n = s.market[i];
      if (n && TOOLS[n].cost <= s.light && s.market.indexOf(n) === i) add('buy', i);
    }
    if (!s.fed && s.light >= FEED) {
      // `names` holds what is in the hand; where a card lies makes no difference
      // once it burns.
      const fuel = names.slice();
      for (const id of p.hand) {
        const at = fuel.indexOf(this.face(id));
        if (at < names.length && names[at]) add('feed', { hand: id });
        names[at] = '';
      }
      for (const c of s.played) {
        if (c.from !== s.turn || fuel.includes(c.name)) continue;
        fuel.push(c.name);
        add('feed', { played: c.id });
      }
      for (const n of p.discard) {
        if (fuel.includes(n)) continue;
        fuel.push(n);
        add('feed', { discard: n });
      }
    }
    add('end');
    return list;
  }

  #optionName(o: Json): string {
    if (typeof o === 'string') return o.includes('#') || this.#faces.has(o) ? (this.state.lane.some((w) => w.id === o) ? o : this.face(o)) : o;
    const f = o as { hand?: string; played?: string; discard?: string };
    if (f.hand !== undefined) return this.face(f.hand);
    return f.discard ?? this.state.played.find((c) => c.id === f.played)?.name ?? '';
  }

  // A move in words, for people. The same words mean the same move.
  words(m: Move): string {
    const s = this.state;
    const shape = (id: string) => {
      const w = s.lane.find((x) => x.id === id);
      return w ? `${w.face ? SHAPES[w.face].title : 'fog'} at ${w.step}` : id;
    };
    if (m.action === 'end') return 'end the turn';
    if (m.action === 'play') return `play ${TOOLS[this.face(m.args as string)].title}`;
    if (m.action === 'buy') return `buy ${TOOLS[s.market[m.args as number] as string].title}`;
    if (m.action === 'feed') return `burn ${TOOLS[this.#optionName(m.args)].title}`;
    if (m.action === 'answer') {
      const { picks } = m.args as { picks: number[] };
      const q = s.flow.questions[0];
      if (!picks.length) return `${q.kind} nothing`;
      const name = this.#optionName(q.options[picks[0]]);
      return `${q.kind} ${TOOLS[name]?.title ?? (q.kind === 'look' ? shape(name) : name)}`;
    }
    return `${m.action} ${shape(m.args as string)}`;
  }
}

function copyState(s: State): State {
  return {
    ...s,
    players: s.players.map((p) => ({ deck: p.deck.slice(), hand: p.hand.slice(), discard: p.discard.slice(), lent: p.lent })),
    woods: s.woods.slice(),
    lane: s.lane.map((w) => ({ ...w, seen: w.seen.slice() })),
    looks: Object.fromEntries(Object.entries(s.looks).map(([id, by]) => [id, { ...by }])),
    gone: s.gone.slice(),
    ran: s.ran.slice(),
    given: { ...s.given },
    market: s.market.slice(),
    supply: s.supply.slice(),
    played: s.played.slice(),
    burnt: s.burnt.slice(),
    flow: {
      serial: s.flow.serial,
      answered: { ...s.flow.answered },
      questions: s.flow.questions.slice(),
      stack: s.flow.stack.map((f) => ({ ...f, effect: { ...f.effect }, waiting: f.waiting.slice() })),
    },
  };
}

// -- The deal

const PARTS: Part[] = ['early', 'late', 'deep'];
const FOXES = Object.keys(SHAPES).filter((n) => SHAPES[n].part === 'fox');
// What the lying fox passes itself off as; the same list as in the rules.
const LIES = Object.keys(SHAPES).filter((n) => SHAPES[n].part !== 'fox' && SHAPES[n].part !== 'deep');

function without(all: string[], gone: string[], what: string): string[] {
  const left = [...all];
  for (const n of gone) {
    const at = left.indexOf(n);
    if (at < 0) throw new Error(`${what}: one ${n} too many`);
    left.splice(at, 1);
  }
  return left;
}

const copies = (cards: { [name: string]: { copies: number } }, which: (name: string) => boolean) =>
  Object.keys(cards).flatMap((n) => (which(n) ? new Array<string>(cards[n].copies).fill(n) : []));

// The part of a deal that is the same every time. A bot deals many times from
// one view, so the last answer is kept.
interface Known {
  view: View;
  version: number;
  gameNumber: number;
  state: State;                        // with nothing in the hidden piles yet
  hand: [string, string][];
  deck: string[];
  supply: string[];
  told: { [walker: string]: string };
}
let last: Known | null = null;

function known(view: View): Known {
  if (last?.view === view && last.version === view.version && last.gameNumber === view.gameNumber) return last;
  const g = view.global as unknown as TableScene;
  const h = view.local as unknown as HandScene | null;
  const seat = view.seat;
  if (seat !== 0 || g.players.length !== 1 || !h) throw new Error('only for one player, and only for their own view');
  const hand = h.hand.map((id) => view.revealed.get(id) as string);

  // Every card that moved was named in the log, so what is left in the deck and
  // in the market pile is known, and only its order is not.
  const moved = g.log.flatMap((e) => e.fx ?? []).filter((f) => f.card);
  const mine = moved.filter((f) => f.to === 'seat 0' && !f.at?.startsWith('card')).map((f) => f.card as string);
  const taken = moved.filter((f) => f.to === 'gone').map((f) => f.card as string);
  const sold = moved.filter((f) => f.at?.startsWith('market')).map((f) => f.card as string);
  const deck = without([...copies(TOOLS, (n) => !TOOLS[n].cost), ...mine], [...g.burnt, ...taken, ...hand, ...g.players[0].discard, ...g.played.map((c) => c.name)], 'deck');
  if (deck.length !== g.players[0].deck) throw new Error(`the deck should hold ${g.players[0].deck} cards, not ${deck.length}`);
  const supply = without(copies(TOOLS, (n) => TOOLS[n].cost > 0), [...sold, ...g.market.filter((n) => n !== null)], 'market');
  if (supply.length !== g.supply) throw new Error(`the market pile should hold ${g.supply} cards, not ${supply.length}`);

  const told = Object.fromEntries(Object.entries(h.looks).map(([w, copy]) => [w, view.revealed.get(copy) as string]));
  const questions = h.questions.map((q) => ({ ...q, seat, then: null }));
  const state: State = {
    players: [{ deck: [], hand: [...h.hand], discard: [...g.players[0].discard], lent: g.players[0].lent }],
    turn: g.turn,
    round: g.round,
    night: g.night,
    turns: g.log.at(-1)?.turn ?? 1,
    hearth: g.hearth,
    woods: [],
    out: g.out,
    lane: structuredClone(g.lane),
    looks: Object.fromEntries(Object.entries(told).map(([w, face]) => [w, { 0: `${face}#seen` }])),
    lie: null,
    gone: [...g.gone],
    ran: [...g.ran],
    market: [...g.market],
    supply: [],
    light: g.light,
    push: g.push,
    played: [...g.played],
    fed: g.fed,
    burnt: [...g.burnt],
    slow: false,
    over: g.over,
    log: noLog,
    given: h.given ? { [seat]: structuredClone(h.given) } : {},
    flow: {
      stack: g.pending.map((f) => ({ ...structuredClone(f), answers: [] })),
      questions: structuredClone(questions),
      answered: {},
      serial: Math.max(0, ...questions.map((q) => q.id)) + 1,
    },
  };
  return (last = { view, version: view.version, gameNumber: view.gameNumber, state, hand: h.hand.map((id, i) => [id, hand[i]]), deck, supply, told });
}

function deal(view: View, rnd: Rnd): { state: State; faces: Map<string, string> } {
  const k = known(view);
  const { lane, woods, lie } = dealShapes(view.global as unknown as TableScene, k.told, rnd);
  let made = 0;
  const hide = (names: string[]) => names.map((n) => `${n}#d${++made}`);
  const state = copyState(k.state);
  state.players[0].deck = hide(shuffle([...k.deck], rnd));
  state.supply = hide(shuffle([...k.supply], rnd));
  state.woods = hide(woods);
  state.lie = lie;
  const faces = new Map(k.hand);
  state.lane.forEach((w, i) => faces.set(w.id, lane[i]));
  return { state, faces };
}

// Who stands in the fog and who is still in the woods.
//
// The woods were laid out in three parts, so the number a shape came out under
// says which part it is from, but for the fox: it may be anywhere, and it moves
// everybody after it back by one. So first the fox gets a place, as likely as
// what has been seen makes it, and then the rest is dealt part by part.
export function dealShapes(g: TableScene, told: { [walker: string]: string }, rnd: Rnd): { lane: string[]; woods: string[]; lie: string | null } {
  const [early, late, deep] = NIGHTS[g.night].woods[0];
  const parts = [early, late, deep].flatMap((n, i) => new Array<Part>(n).fill(PARTS[i]));
  const total = g.out + g.woods;
  const isFox = (n: string | null | undefined) => !!n && SHAPES[n].part === 'fox';

  // Where a card may have come out, as far as its part of the woods goes. The
  // fox and every time it ran make the number later than the place, by one each.
  const wide = (all: number[], face: string | null, honest: boolean) =>
    !face || !honest || isFox(face) ? all : all.filter((n) => parts.slice(Math.max(0, n - 2 - g.ran.length), n).includes(SHAPES[face].part));
  // Some places are certain, unless a wisp stirred the lane.
  const stirred = [...g.ran, ...g.gone.map((x) => x.came), ...g.lane.map((w) => w.came)].some((c) => c.length > 1);
  const open = g.gone.length + g.lane.filter((w) => w.face).length;
  const foxSeen = [...g.gone.map((x) => x.face), ...g.lane.map((w) => w.face ?? told[w.id])].some(isFox);

  for (let attempt = 0; attempt < 100000; attempt++) {
    // Who came when. After a wisp that is open among the ones it stirred.
    const came = new Map<number, { face: string | null; lane: number; ran: boolean }>();
    let fair = 1;
    const before: number[][] = [];
    const place = (which: number[], what: { face: string | null; lane: number; ran: boolean }) => {
      const free = which.filter((n) => !came.has(n));
      if (!free.length) return false;
      // The more choice there was, the less likely this one way came up. Kept
      // that often in the end, every way is as likely as the next. The choice
      // is never wider than what the ones before must have left.
      fair *= free.length / (which.length - before.filter((b) => b.every((n) => which.includes(n))).length);
      before.push(which);
      came.set(free[free.length > 1 ? rnd(free.length) : 0], what);
      return true;
    };
    const everybody = [
      ...g.ran.map((c) => ({ c, what: { face: null, lane: -1, ran: true } })),
      ...g.gone.map((x) => ({ c: wide(x.came, x.face, true), what: { face: x.face, lane: -1, ran: false } })),
      ...g.lane.map((w, i) => ({ c: wide(w.came, w.face ?? told[w.id] ?? null, !!w.face || !LIES.includes(told[w.id])), what: { face: w.face ?? told[w.id] ?? null, lane: i, ran: false } })),
    ];
    // Those with the fewest places first, or somebody else might take them.
    if (!shuffle(everybody, rnd).sort((p, q) => p.c.length - q.c.length).every((x) => place(x.c, x.what))) continue;

    // Where may the fox be? Weights, all relative to an honest card there.
    const lastRun = Math.max(0, ...[...came].filter(([, x]) => x.ran).map(([n]) => n));
    const seenAt = [...came].find(([, x]) => isFox(x.face))?.[0];
    const skittish = g.ran.length > 0;
    const spots: { at: number; weight: number; liar: boolean }[] = [];
    if (seenAt !== undefined) spots.push({ at: seenAt, weight: 1, liar: false });
    else {
      for (let at = lastRun + 1; at <= total; at++) {
        const x = came.get(at);
        if (x && (x.lane < 0 || g.lane[x.lane].face)) continue; // somebody else, for all to see
        if (!x?.face) spots.push({ at, weight: 1, liar: false });
        else if (!skittish && LIES.includes(x.face)) {
          // Looked at and told a harmless face: that face honestly, or the liar.
          const { part, copies: n } = SHAPES[x.face];
          const size = Object.values(SHAPES).reduce((m, s) => m + (s.part === part ? s.copies : 0), 0);
          spots.push({ at, weight: size / n / LIES.length / FOXES.length, liar: true });
        }
      }
    }
    // Would the faces that have been seen be of the right part then?
    const partAt = (n: number, fox: number): Part | undefined => {
      const before = [...came].filter(([m, x]) => x.ran && m < n).length + (fox < n ? 1 : 0);
      return parts[n - 1 - before];
    };
    const fits = spots.filter(({ at }) => [...came].every(([n, x]) => n === at || x.ran || !x.face || SHAPES[x.face].part === partAt(n, at)));
    const sum = fits.reduce((n, x) => n + x.weight, 0);
    if (!sum) continue;
    if (stirred) {
      // A way that leaves the fox more places stands for more nights.
      const most = foxSeen ? 1 : total - open;
      if (rnd(1 << 30) / (1 << 30) >= (fair * sum) / most) continue;
    }
    let roll = (rnd(1 << 30) / (1 << 30)) * sum;
    const spot = fits.find((x) => (roll -= x.weight) < 0) ?? fits[fits.length - 1];
    const known = came.get(spot.at);
    const fox = spot.liar ? 'liar' : isFox(known?.face) ? (known?.face as string) : skittish ? 'skittish' : FOXES[rnd(FOXES.length)];

    const used = [...came].filter(([n, x]) => n !== spot.at && x.face).map(([, x]) => x.face as string);
    const left: { [part: string]: string[] } = {};
    let fine = true;
    for (const p of PARTS) {
      try {
        left[p] = shuffle(without(copies(SHAPES, (n) => SHAPES[n].part === p), used.filter((n) => SHAPES[n].part === p), p), rnd);
      } catch {
        fine = false; // a look at the liar counted as one too many of that kind
      }
    }
    if (!fine) continue;
    const lane = new Array<string>(g.lane.length);
    const woods: string[] = [];
    for (let n = 1; n <= total; n++) {
      const x = came.get(n);
      if (x && x.lane < 0) continue;
      const face = n === spot.at ? fox : (x?.face ?? left[partAt(n, spot.at) as string].pop() as string);
      if (x) lane[x.lane] = face;
      else woods.push(face);
    }
    return { lane, woods, lie: spot.liar ? (known?.face as string) : null };
  }
  throw new Error('nothing fits what has been seen');
}
