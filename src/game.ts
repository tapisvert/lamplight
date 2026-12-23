import { type Context, flow, type Game, GameError, type Json } from '@tapisvert/tapis';
import { BITE, type Part, type Shape, SHAPES, TOOLS } from './cards.ts';

// Shapes come out of the woods in the fog and are pushed down the lane to the
// house by the ones behind them. Nobody knows what they are until somebody
// spends light on them, or until they stand on the doorstep. The players win
// together when the woods are empty and the lane is clear, and lose together
// when the hearth goes out.
export const LANE = 5;          // steps from the woods to the doorstep
export const DOORSTEP = 0;

// How dark the night is: what the hearth starts with (and can hold), how often
// two shapes come at once, and how many of the early, late and deep part of the
// woods there are, for one to five players. A shape comes with every turn, so a
// full table has seen a fifth of the turns each when the deep ones come: the
// more players, the fewer of those.
export const NIGHTS = {
  calm: { hearth: 11, pack: 4, woods: [[4, 5, 6], [6, 6, 4], [9, 6, 4], [11, 7, 4], [13, 8, 4]] },
  dark: { hearth: 10, pack: 3, woods: [[4, 5, 7], [6, 6, 5], [9, 6, 5], [12, 7, 5], [15, 7, 5]] },
  moonless: { hearth: 9, pack: 3, woods: [[4, 6, 10], [6, 7, 6], [8, 7, 6], [11, 7, 6], [14, 7, 6]] },
} as const;
export type Night = keyof typeof NIGHTS;

const HAND = 5;
const MARKET = 5;
export const LOOK = 1;          // light to look at a shape alone
export const UNCOVER = 2;       // light to uncover it for everybody
export const UNCOVER_SEEN = 1;  // the same, for somebody who has looked at it
export const CALL = 1;          // light to call in a friend who already stands in the light
export const FEED = 1;          // light to burn a card, once a turn
export const QUESTION_MS = 60_000; // then the first choice is taken
export const TURN_MS = 120_000;    // then the others may end the turn

export interface Walker {
  id: string;                   // hidden card
  step: number;                 // LANE at the woods, 1 next to the house, 0 on the doorstep
  face: string | null;          // set once uncovered
  seen: number[];               // who has looked at it alone
  push: number;                 // put on it so far
  sits: number;                 // turns it will not move for
  loot: string | null;          // a market card it holds
  bitten: boolean;              // by the rabid fox
  came: number[];               // it was the 1st, 2nd... to step out; one of several after a wisp
}

interface Player {
  deck: string[];               // hidden, top first
  hand: string[];               // hidden, shown to their owner
  discard: string[];            // names, everybody may look
  lent: boolean;                // helped in this turn
}

// What happened, for the log. "@2" in a text is the player in seat 2, and
// "look|s" is how the word reads for them and for the others; see log.ts.
export interface Entry {
  n: number;
  turn: number;                 // counted from 1
  text: string;
  head?: boolean;               // a new turn
  plays?: string[];             // a turn's cards are told in one line, this one adds to it
  fx?: Fx[];
}

// What the page moves about for it. Places are "shape <id>", "market <slot>",
// "fire", "seat <n>" and "card <id>".
export interface Fx {
  light?: number;               // into the pot, or out of it
  push?: number;
  at?: string;                  // where it comes from or goes to
  gone?: string;                // a shape that left
  card?: string;                // a tool that goes somewhere
  to?: string;
  why?: string;                 // written on the card that leaves
}

interface Kept extends Entry {
  to: number | null;            // the only one who may read it
  // Every card the text names: by the id under which it was hidden, or as one
  // that lay open. The tests hold the log to it.
  cites: { id: string | null; name: string }[];
}

export type Exit = 'driven' | 'gone' | 'friend' | 'in';

export interface State {
  players: Player[];
  turn: number;
  round: number;
  night: Night;
  turns: number;                // begun so far
  hearth: number;
  woods: string[];              // hidden, next first
  out: number;                  // how many have stepped out
  lane: Walker[];
  looks: { [walker: string]: { [seat: string]: string } }; // the hidden copy each of them was shown
  lie: string | null;           // what the lying fox passes itself off as
  gone: { id: string; face: string; how: Exit; came: number[] }[];
  ran: number[][];              // the same for each time the skittish fox ran
  market: (string | null)[];    // names
  supply: string[];             // hidden
  light: number;
  push: number;
  played: { id: string; name: string; from: number }[];
  fed: boolean;                 // a card was burned for light in this turn
  burnt: string[];              // names
  slow: boolean;                // the turn has taken long, others may end it
  over: 'won' | 'lost' | null;
  log: Kept[];
  given: { [seat: string]: Given }; // answers that wait for the others'
  flow: flow.Flow;
}

// What a question does by itself when its time is up. It names no card and no
// shape, so everybody may know it.
export type Otherwise = 'hearth' | 'cards' | 'discard' | 'keep' | 'look';

export interface TableScene {
  turn: number;
  round: number;
  night: Night;
  hearth: number;
  hearthMax: number;
  woods: number;
  out: number;
  lane: Walker[];
  gone: { id: string; face: string; how: Exit; came: number[] }[];
  ran: number[][];              // the same for each time the skittish fox ran
  market: (string | null)[];
  supply: number;
  light: number;
  push: number;
  played: { id: string; name: string; from: number }[];
  fed: boolean;
  burnt: string[];
  players: { deck: number; hand: number; discard: string[]; lent: boolean }[];
  waiting: number[];
  otherwise: Otherwise | null;  // what happens to those who do not answer in time
  pending: { effect: flow.Effect; step: number; waiting: number[] }[]; // still to happen, the last one first
  slow: boolean;
  over: 'won' | 'lost' | null;
  log: Entry[];
}

// What a player has answered while others still choose. Only they are told: it
// counts, and nothing has happened yet.
export interface Given {
  kind: string;
  pick: Json;                   // the option they took, null for none
}

export interface HandScene {
  hand: string[];               // ids; the names come with the opened secrets
  looks: { [walker: string]: string }; // under which id this player saw its face
  questions: { id: number; kind: string; options: Json[]; min: number; max: number; about: Json; optional: boolean; fallback: number[] }[];
  given: Given | null;
  log: Entry[];                 // what only this player may know
}

const name = (ctx: Context, id: string) => ctx.secret(id) as string;
const everybody = (s: State) => s.players.map((_, i) => i);
const steps = (n: number) => (n === LANE ? 'by the woods' : n === DOORSTEP ? 'on the doorstep' : n === 1 ? '1 step away' : `${n} steps away`);
const a = (title: string) => `${/^[AEIOU]/.test(title) ? 'an' : 'a'} ${title}`;

function note(s: State, text: string, o: { to?: number; cites?: Kept['cites']; fx?: Fx[]; head?: boolean; plays?: string[] } = {}): void {
  const e: Kept = { n: s.log.length + 1, turn: s.turns, text, to: o.to ?? null, cites: o.cites ?? [] };
  if (o.fx) e.fx = o.fx;
  if (o.head) e.head = true;
  if (o.plays) e.plays = o.plays;
  s.log.push(e);
}
const readable = (s: State, seat: number | null): Entry[] => s.log.filter((e) => e.to === seat).map(({ to: _, cites: _c, ...e }) => e);

function draw(s: State, seat: number, n: number, ctx: Context): void {
  const p = s.players[seat];
  const got: Kept['cites'] = [];
  for (; n > 0; n--) {
    if (!p.deck.length) {
      if (!p.discard.length) break;
      p.deck = ctx.hide(ctx.rng.shuffle(p.discard));
      p.discard = [];
    }
    const id = p.deck.shift() as string;
    ctx.show(id, seat);
    p.hand.push(id);
    got.push({ id, name: name(ctx, id) });
  }
  // The first hands are no news.
  if (got.length && s.turns) note(s, `You draw ${got.map((c) => TOOLS[c.name].title).join(', ')}.`, { to: seat, cites: got });
}

// Takes a card out of a hand and returns its name. From here on it is public.
function takeFromHand(s: State, seat: number, id: string, ctx: Context): string {
  const p = s.players[seat];
  const at = p.hand.indexOf(id);
  if (at < 0) throw new GameError('that card is not in your hand');
  p.hand.splice(at, 1);
  // An offer of this card is void.
  flow.withdraw(s.flow, (q) => (q.about as { card?: string } | null)?.card === id);
  const card = name(ctx, id);
  ctx.reveal(id);
  ctx.forget(id);
  return card;
}

const sitting = (w: Walker) => w.sits > 0;

export const strengthOf = (w: Pick<Walker, 'bitten'>, face: string) => SHAPES[face].strength + (w.bitten ? BITE.strength : 0);
export const harmOf = (w: Pick<Walker, 'bitten'>, face: string) => SHAPES[face].harm + (w.bitten && !SHAPES[face].friend ? BITE.harm : 0);

// Frees a step by pushing on whoever stands there, and so on up to the first
// gap. The doorstep has room for more than one. False when a sitting fox is in
// the way; then nobody moves.
function makeRoom(s: State, step: number, arrived: Walker[]): boolean {
  if (step === DOORSTEP) return !s.lane.some((x) => x.step === DOORSTEP && sitting(x));
  const w = s.lane.find((x) => x.step === step);
  if (!w) return true;
  if (sitting(w) || !makeRoom(s, step - 1, arrived)) return false;
  w.step--;
  if (w.step === DOORSTEP) arrived.push(w);
  return true;
}

const arrivals = (l: Walker[]) => l.map((w) => ({ type: 'doorstep', id: w.id }));

function hurt(s: State, n: number): void {
  s.hearth = Math.max(0, s.hearth - n);
  if (s.hearth) return;
  s.over = 'lost';
  flow.clear(s.flow); // nobody comes in to a cold hearth
}

// The copies the players were shown go with the card.
function forgetLooks(s: State, id: string, ctx: Context): void {
  for (const copy of Object.values(s.looks[id] ?? {})) ctx.forget(copy);
  delete s.looks[id];
}

function leave(s: State, w: Walker, how: Exit, ctx: Context): void {
  s.lane = s.lane.filter((x) => x !== w);
  s.gone.push({ id: w.id, face: w.face ?? name(ctx, w.id), how, came: w.came });
  forgetLooks(s, w.id, ctx);
  ctx.forget(w.id);
}

function open(w: Walker, ctx: Context): Shape {
  ctx.reveal(w.id);
  w.face = name(ctx, w.id);
  return SHAPES[w.face];
}

// Everybody who looks gets a copy of the card, so that nothing on the wire
// tells an honest look from one at the lying fox.
function lookAt(s: State, w: Walker, seat: number, ctx: Context, fx?: Fx[]): void {
  const { looks } = s;
  looks[w.id] ??= {};
  note(s, `@${seat} look|s at the shape ${steps(w.step)}.`, { fx });
  if (looks[w.id][seat]) return;
  let face = name(ctx, w.id);
  if (SHAPES[face].lies) {
    const honest = Object.keys(SHAPES).filter((n) => SHAPES[n].part !== 'fox' && SHAPES[n].part !== 'deep');
    face = s.lie ??= honest[ctx.rng.int(honest.length)];
  }
  const [copy] = ctx.hide([face]);
  ctx.show(copy, seat);
  looks[w.id][seat] = copy;
  w.seen.push(seat);
  note(s, `You see ${a(SHAPES[face].title)}.`, { to: seat, cites: [{ id: copy, name: face }] });
}

// The skittish fox does not stay to be seen. It comes back as another card at
// another time, and its place in the lane stays empty.
function runsOff(s: State, w: Walker, ctx: Context): boolean {
  const face = name(ctx, w.id);
  if (s.ran.length >= (SHAPES[face].runs ?? 0)) return false;
  s.ran.push(w.came);
  s.lane = s.lane.filter((x) => x !== w);
  forgetLooks(s, w.id, ctx);
  ctx.forget(w.id);
  // All of the woods get new ids, in the same order. A single new one would be
  // the fox for everybody who watches the ids.
  const faces = s.woods.map((id) => name(ctx, id));
  s.woods.forEach((id) => ctx.forget(id));
  faces.splice(ctx.rng.int(faces.length + 1), 0, face);
  s.woods = ctx.hide(faces);
  note(s, 'It runs back into the woods.', { fx: [{ gone: w.id, to: 'woods' }] });
  return true;
}

function warm(s: State, n = 1): void {
  s.hearth = Math.min(NIGHTS[s.night].hearth, s.hearth + n);
}

function driveOff(s: State, w: Walker, ctx: Context): void {
  const face = w.face as string;
  note(s, `${SHAPES[face].title} is driven off.`, { cites: [{ id: w.id, name: face }], fx: [{ gone: w.id }] });
  if (w.loot) {
    s.players[s.turn].discard.push(w.loot);
    note(s, `@${s.turn} get|s ${a(TOOLS[w.loot].title)} back from it.`, { cites: [{ id: null, name: w.loot }], fx: [{ card: w.loot, at: `shape ${w.id}`, to: `seat ${s.turn}` }] });
  }
  leave(s, w, 'driven', ctx);
}

const walker = (s: State, id: unknown): Walker => {
  const w = s.lane.find((x) => x.id === id);
  if (!w) throw new GameError('that shape is not in the lane any more');
  return w;
};

// A choice of cards from a player's own hand, as the names to show and the
// ids to act on.
const handOptions = (s: State, seat: number): Json[] => [...s.players[seat].hand];

const handlers: flow.Handlers<State, Context> = {
  // The start of a turn. Whoever stood on the doorstep comes in. Then somebody
  // new steps out of the woods and pushes on the ones in front; once the woods
  // are empty, all that are left walk by themselves.
  dusk(s, _e, { first }) {
    for (const w of s.lane.filter(sitting)) {
      w.sits--;
      if (!w.sits) note(s, `The ${SHAPES[w.face as string].title} gets up.`, { cites: [{ id: w.id, name: w.face as string }] });
    }
    const inside = s.lane.filter((w) => w.step === DOORSTEP && !sitting(w));
    first(...inside.map((w) => ({ type: 'enter', id: w.id })), { type: 'move' });
  },
  move(s, _e, { first }) {
    if (s.woods.length) {
      const { pack } = NIGHTS[s.night];
      const twice = pack > 0 && s.turns % pack === 0;
      return first({ type: 'woods' }, ...(twice ? [{ type: 'woods' }] : []));
    }
    const arrived: Walker[] = [];
    for (const w of [...s.lane].sort((p, q) => p.step - q.step)) {
      if (sitting(w) || w.step === DOORSTEP) continue;
      if (s.lane.some((x) => x.step === w.step - 1 && (x.step > DOORSTEP || sitting(x)))) continue;
      w.step--;
      if (w.step === DOORSTEP) arrived.push(w);
    }
    if (s.lane.length) note(s, 'The woods are empty. The last shapes come on by themselves.');
    first(...arrivals(arrived));
  },
  woods(s, _e, { first }) {
    if (!s.woods.length) return;
    const arrived: Walker[] = [];
    if (!makeRoom(s, LANE, arrived)) return note(s, 'The sitting fox is in the way, so nothing comes out of the woods.', { cites: s.lane.filter(sitting).map((w) => ({ id: w.id, name: w.face as string })) });
    s.lane.push({ id: s.woods.shift() as string, step: LANE, face: null, seen: [], push: 0, sits: 0, loot: null, bitten: false, came: [++s.out] });
    note(s, 'A shape steps out of the woods.');
    first(...arrivals(arrived));
  },
  // The end of the lane. What nobody has uncovered shows itself now.
  doorstep(s, e, { first }) {
    const w = s.lane.find((x) => x.id === e.id);
    if (!w) return;
    if (w.face && SHAPES[w.face].friend) first({ type: 'effect', id: w.id, face: w.face, late: true });
    else if (w.face) note(s, `${SHAPES[w.face].title} is on the doorstep.`, { cites: [{ id: w.id, name: w.face }] });
    else first({ type: 'seen', id: w.id, dragged: true });
  },
  enter(s, e, { ctx }) {
    const w = s.lane.find((x) => x.id === e.id);
    if (!w) return;
    const face = w.face as string;
    const shape = SHAPES[face];
    const cites = [{ id: w.id, name: face }];
    if (shape.gift) {
      note(s, `${shape.title} comes in and lays ${shape.gift} on the hearth.`, { cites, fx: [{ gone: w.id, to: 'hearth' }] });
      warm(s, shape.gift);
    } else {
      note(s, `${shape.title} gets in: the hearth loses ${harmOf(w, face)}.`, { cites, fx: [{ gone: w.id, to: 'hearth' }] });
      hurt(s, harmOf(w, face));
    }
    leave(s, w, shape.gift ? 'friend' : 'in', ctx);
  },
  // A shape is uncovered, by somebody's light or on the doorstep.
  seen(s, e, { ctx, first }) {
    const w = s.lane.find((x) => x.id === e.id);
    if (!w) return;
    const lied = SHAPES[name(ctx, w.id)].lies && w.seen.length > 0;
    const shape = open(w, ctx);
    const face = w.face as string;
    note(s, `${e.dragged ? `On the doorstep it shows itself: ${a(shape.title)}` : `It is ${a(shape.title)}`}.${shape.text && (!shape.lies || lied) ? ` ${shape.text}` : ''}`, { cites: [{ id: w.id, name: face }], fx: shape.leaves ? [{ gone: w.id }] : undefined });
    if (!runsOff(s, w, ctx)) first({ type: 'effect', id: w.id, face, late: !!e.dragged });
  },
  effect(s, e, { ctx, first }) {
    const w = s.lane.find((x) => x.id === e.id) as Walker;
    const face = e.face as string;
    const shape = SHAPES[face];
    if (shape.friend) {
      if (e.late) note(s, `${shape.title} was out there too long to warm the hearth.`, { cites: [{ id: w.id, name: face }], fx: [{ gone: w.id, why: 'Too late to warm the hearth' }] });
      else {
        note(s, 'A friend comes in and warms the hearth by 1.', { fx: [{ gone: w.id, to: 'hearth' }] });
        warm(s);
      }
      leave(s, w, 'friend', ctx);
    } else if (shape.leaves) leave(s, w, 'gone', ctx);
    else if (shape.sits) w.sits = shape.sits * s.players.length + 1;
    if (shape.bites) {
      const next = s.lane.filter((x) => Math.abs(x.step - w.step) === 1);
      for (const x of next) x.bitten = true;
      note(s, next.length ? `It bites the ${next.length === 1 ? 'shape' : 'shapes'} next to it.` : 'There is nobody next to it to bite.');
    }
    if (handlers[`see.${face}`]) first({ type: `see.${face}`, id: e.id });
  },
  'see.crow': (_s, _e, { first }) => first({ type: 'discard', whose: 'turn', cause: 'crow' }),
  'see.magpie'(s, e, { ctx }) {
    const w = s.lane.find((x) => x.id === e.id);
    const costs = s.market.map((n) => (n ? TOOLS[n].cost : -1));
    const slot = costs.indexOf(Math.max(...costs));
    const card = s.market[slot];
    if (!w || !card) return;
    w.loot = card;
    note(s, `It has ${a(TOOLS[card].title)} now.`, { cites: [{ id: null, name: card }], fx: [{ card, at: `market ${slot}`, to: `shape ${w.id}` }] });
    s.market[slot] = nextForSale(s, ctx);
  },
  'see.echo': (_s, _e, { first }) => first({ type: 'woods' }),
  'see.wolf': (_s, _e, { first }) => first({ type: 'woods' }),
  'see.wisp'(s, _e, { ctx }) {
    const foggy = s.lane.filter((w) => !w.face);
    // New ids, so whoever had looked at one has lost it. A bite can be told in
    // the fog and goes where its shape goes.
    const cards = ctx.rng.shuffle(foggy.map((w) => ({ face: name(ctx, w.id), bitten: w.bitten })));
    for (const w of foggy) {
      forgetLooks(s, w.id, ctx);
      ctx.forget(w.id);
    }
    const ids = ctx.hide(cards.map((c) => c.face));
    const came = [...new Set(foggy.flatMap((w) => w.came))].sort((p, q) => p - q);
    foggy.forEach((w, i) => Object.assign(w, { id: ids[i], seen: [], bitten: cards[i].bitten, came }));
  },
  'see.gust': (_s, _e, { first }) => first({ type: 'discard', whose: 'all', cause: 'gust' }),
  'see.boar'(s, e, { first }) {
    const w = s.lane.find((x) => x.id === e.id);
    const arrived: Walker[] = [];
    if (!w || w.step === DOORSTEP || !makeRoom(s, w.step - 1, arrived)) return;
    w.step--;
    if (w.step === DOORSTEP) arrived.push(w);
    first(...arrivals(arrived));
  },
  'see.hound'(s, _e, { step, answers, ask, first }) {
    if (step === 0) return ask({ seat: s.turn, kind: 'hound', options: ['hearth', 'cards'], about: { cause: 'hound' } });
    if (answers[0][0] === 'cards') return first({ type: 'discard', whose: 'all', cause: 'hound' });
    note(s, 'It growls at the hearth, which loses 1.', { fx: [{ to: 'hearth' }] });
    hurt(s, 1);
  },
  'see.shade'(s) {
    if (s.light) note(s, `${s.light} light goes out.`, { fx: [{ light: -s.light }] });
    s.light = 0;
  },
  'see.storm'(s, _e, { first }) {
    note(s, 'The hearth loses 1.', { fx: [{ to: 'hearth' }] });
    hurt(s, 1);
    if (!s.over) first({ type: 'discard', whose: 'all', cause: 'storm' });
  },
  'see.child': (_s, _e, { first }) => first({ type: 'burn', whose: 'all', cause: 'child' }),
  'see.baker'(s, _e, { ctx }) {
    for (const seat of everybody(s)) draw(s, seat, 1, ctx);
  },
  'see.shepherd'(s, _e, { ctx }) {
    const w = s.lane.filter((x) => x.face && !SHAPES[x.face].friend).sort((p, q) => p.step - q.step)[0];
    if (w) driveOff(s, w, ctx);
  },
  'see.thief'(s, _e, { ctx }) {
    const { discard } = s.players[s.turn];
    if (!discard.length) return note(s, 'But there is no discard pile to take from.');
    const [card] = discard.splice(ctx.rng.int(discard.length), 1);
    note(s, `It takes ${a(TOOLS[card].title)} from @${s.turn}.`, { cites: [{ id: null, name: card }], fx: [{ card, at: `seat ${s.turn}`, to: 'gone' }] });
  },
  'see.tin'(s, _e, { ctx }) {
    for (const w of s.lane.filter((x) => !x.face)) {
      const shape = open(w, ctx);
      note(s, `${shape.title}, ${steps(w.step)}.`, { cites: [{ id: w.id, name: w.face as string }] });
    }
  },
  burn(s, e, { ctx, step, answers, ask, first }) {
    const { seats, frame } = asked(s, e);
    if (step === 0) {
      const can = seats.filter((i) => fuel(s, i).length);
      frame.seats = can;
      if (can.length) {
        ask(...can.map((seat) => ({
          seat,
          kind: 'burn',
          options: fuel(s, seat),
          min: 0,
          max: 1,
          about: { cause: e.cause },
        })));
      }
      return;
    }
    const left: number[] = [];
    answers.forEach(([pick], i) => {
      if (pick && !burnCard(s, seats[i], pick, ctx)) left.push(seats[i]);
    });
    // The card was lent or reshuffled while the question was open.
    if (left.length) first({ type: 'burn', seats: left, cause: e.cause });
  },
  discard(s, e, { ctx, step, answers, ask, first }) {
    const { seats, frame } = asked(s, e);
    if (step === 0) {
      const can = seats.filter((i) => s.players[i].hand.length);
      frame.seats = can;
      if (can.length) ask(...can.map((seat) => ({ seat, kind: 'discard', options: handOptions(s, seat), about: { cause: e.cause } })));
      else note(s, 'There is no card in hand to discard.');
      return;
    }
    // Whoever lent the chosen card meanwhile chooses again.
    const left: number[] = [];
    (answers as string[][]).forEach(([id], i) => {
      const seat = seats[i];
      if (!s.players[seat].hand.includes(id)) return void left.push(seat);
      const card = takeFromHand(s, seat, id, ctx);
      s.players[seat].discard.push(card);
      note(s, `@${seat} discard|s ${a(TOOLS[card].title)}.`, { cites: [{ id, name: card }], fx: [{ card, at: `card ${id}`, to: `seat ${seat}` }] });
    });
    if (left.length) first({ type: 'discard', seats: left, cause: e.cause });
  },
  bell(s, _e, { ctx, step, answers, ask }) {
    const foggy = s.lane.filter((w) => !w.face).map((w) => w.id);
    if (step === 0) {
      if (foggy.length) ask(...everybody(s).map((seat) => ({ seat, kind: 'look', options: foggy })));
      return;
    }
    answers.forEach(([id], seat) => {
      const w = s.lane.find((x) => x.id === id && !x.face);
      if (w) lookAt(s, w, seat, ctx);
    });
    for (const w of s.lane.filter((x) => answers.some(([id]) => id === x.id) && !x.face)) runsOff(s, w, ctx);
  },
  // An offer to help was taken.
  borrow(s, e, { ctx, first }) {
    const { from, card } = e.about as { from: number; card: string };
    if (!s.players[from].hand.includes(card)) return;
    if ((e.picks as string[])[0] !== 'yes') return note(s, `@${s.turn} turn|s down the card from @${from}.`);
    s.players[from].lent = true;
    flow.withdraw(s.flow, (q) => (q.about as { from?: number } | null)?.from === from);
    const face = takeFromHand(s, from, card, ctx);
    s.players[from].discard.push(face);
    draw(s, from, 1, ctx);
    first({ type: 'use', id: card, name: face, from });
  },
  // A card does what it says, for the player whose turn it is.
  use(s, e, { ctx, first }) {
    const card = e.name as string;
    const id = e.id as string;
    const from = e.from as number;
    const tool = TOOLS[card];
    s.played.push({ id, name: card, from });
    s.light += tool.light;
    s.push += tool.push;
    const says = [tool.light && `${tool.light} light`, tool.push && `${tool.push} push`, tool.draw && (tool.draw > 1 ? `${tool.draw} cards` : 'a card')].filter(Boolean);
    const gives = says.length ? `: ${says.join(' and ')}` : '';
    note(s, `@${from} ${from === s.turn ? 'play|s' : 'lend|s'} ${a(tool.title)}${gives}.${from === s.turn ? '' : ` @${from} draw|s another card.`}`, {
      cites: [{ id, name: card }],
      plays: from === s.turn ? [card] : undefined,
      fx: [{ light: tool.light, push: tool.push, at: `card ${id}`, card, to: 'played' }],
    });
    if (tool.draw) draw(s, s.turn, tool.draw, ctx);
    if (card === 'bell') first({ type: 'bell' });
    if (card === 'tinder') first({ type: 'burn', whose: 'turn', cause: 'tinder' });
  },
};

// Who an effect asks. It says so in words until it runs, and in seats after.
function asked(s: State, e: flow.Effect): { seats: number[]; frame: { [key: string]: Json } } {
  return { seats: (e.seats as number[] | undefined) ?? (e.whose === 'all' ? everybody(s) : [s.turn]), frame: e };
}

// What a player may burn: from the hand, of what was just played, or from the
// discard pile, one of each kind.
export type Fuel = { hand: string } | { played: string } | { discard: string };
export function fuelOf(hand: string[], played: State['played'], discard: string[], seat: number): Fuel[] {
  const mine = played.filter((c, i) => c.from === seat && played.findIndex((x) => x.from === seat && x.name === c.name) === i);
  return [...hand.map((id) => ({ hand: id })), ...mine.map((c) => ({ played: c.id })), ...[...new Set(discard)].map((n) => ({ discard: n }))];
}
// A card that was lent is in its owner's discard pile already.
const fuel = (s: State, seat: number) => fuelOf(s.players[seat].hand, seat === s.turn ? s.played : [], s.players[seat].discard, seat);

function burnCard(s: State, seat: number, pick: Json, ctx: Context, paid: Fx[] = []): boolean {
  const { hand, played, discard } = (pick ?? {}) as { hand?: string; played?: string; discard?: string };
  const p = s.players[seat];
  let card: string;
  if (hand !== undefined) {
    if (!p.hand.includes(hand)) return false;
    card = takeFromHand(s, seat, hand, ctx);
  } else if (played !== undefined) {
    const at = s.played.findIndex((c) => c.id === played && c.from === seat);
    if (at < 0 || seat !== s.turn) return false;
    [{ name: card }] = s.played.splice(at, 1);
  } else {
    const at = p.discard.indexOf(discard as string);
    if (at < 0) return false;
    [card] = p.discard.splice(at, 1);
  }
  s.burnt.push(card);
  note(s, `@${seat} burn|s ${a(TOOLS[card].title)}.`, { cites: [{ id: hand ?? played ?? null, name: card }], fx: [...paid, { card, at: hand ? `card ${hand}` : played ? 'played' : `seat ${seat}`, to: 'fire' }] });
  return true;
}

function beginTurn(s: State, ctx: Context): void {
  s.turns++;
  s.round = Math.ceil(s.turns / s.players.length);
  s.light = 0;
  s.push = 0;
  s.played = [];
  s.fed = false;
  s.slow = false;
  note(s, `Turn ${s.turns}: @${s.turn}`, { head: true });
  for (const p of s.players) p.lent = false;
  ctx.setDeadline('turn', TURN_MS);
  flow.push(s.flow, { type: 'dusk' });
}

function endTurn(s: State, ctx: Context): void {
  flow.withdraw(s.flow, () => true);
  const p = s.players[s.turn];
  while (p.hand.length) p.discard.push(takeFromHand(s, s.turn, p.hand[0], ctx));
  for (const c of s.played) if (c.from === s.turn) p.discard.push(c.name);
  note(s, `@${s.turn} end|s the turn and draw|s ${HAND} cards.`);
  draw(s, s.turn, HAND, ctx);
  s.turn = (s.turn + 1) % s.players.length;
  beginTurn(s, ctx);
}

// Runs what is on the stack and looks whether that ended the game.
function settle(s: State, ctx: Context): State {
  // With the last answer in, all of them happen, and there may be new questions.
  if (!flow.blocked(s.flow)) s.given = {};
  const done = flow.run(s, s.flow, handlers, ctx);
  if (s.over === 'lost') return s;
  if (done && !s.woods.length && !s.lane.length) s.over = 'won';
  if (flow.blocked(s.flow)) {
    if (ctx.deadline('question') === null) ctx.setDeadline('question', QUESTION_MS);
  } else ctx.clearDeadline('question');
  return s;
}

function spend(s: State, what: 'light' | 'push', n: number, at: string): Fx {
  if (s[what] < n) throw new GameError(`that takes ${n} ${what}, and you have ${s[what]}`);
  s[what] -= n;
  return { [what]: -n, at };
}

// What uncovering a shape costs this player.
export const priceOf = (w: Pick<Walker, 'seen'>, seat: number) => (w.seen.includes(seat) ? UNCOVER_SEEN : UNCOVER);

function act(s: State, seat: number, action: string, args: Json, ctx: Context): void {
  if (action === 'answer') {
    const a = args as { id: number; picks: number[] } | null;
    const q = s.flow.questions.find((x) => x.id === a?.id);
    flow.answer(s.flow, seat, a?.id as number, a?.picks);
    if (q && q.then === null) s.given[seat] = { kind: q.kind, pick: a?.picks.length ? q.options[a.picks[0]] : null };
    // The rest get their full time for the next question.
    if (!flow.blocked(s.flow)) ctx.clearDeadline('question');
    return;
  }
  if (action === 'lend') {
    if (seat === s.turn) throw new GameError('it is your own turn');
    if (s.players[seat].lent) throw new GameError('you have already helped in this turn');
    const { card, to } = (args ?? {}) as { card: string; to: number };
    if (to !== s.turn) throw new GameError('their turn is over');
    if (!s.players[seat].hand.includes(card)) throw new GameError('that card is not in your hand');
    if (!TOOLS[name(ctx, card)].lend) throw new GameError('that card cannot be lent');
    if (s.flow.questions.some((q) => (q.about as { card?: string } | null)?.card === card)) throw new GameError('you are already offering it');
    // Only the two of them get to see the card.
    ctx.show(card, s.turn);
    note(s, `@${seat} offer|s @${s.turn} a card.`);
    flow.invite(s.flow, { seat: s.turn, kind: 'offer', options: ['yes', 'no'], about: { from: seat, card } }, 'borrow');
    return;
  }
  if (action === 'skip') {
    if (!s.slow) throw new GameError('give them a little longer');
    // It says which of the two it means, since the others may be faster.
    if (args !== (flow.blocked(s.flow) ? 'question' : 'turn')) throw new GameError('that is done already');
    if (args === 'question') {
      flow.giveUp(s.flow);
      ctx.clearDeadline('question'); // the next one gets its full time
    } else endTurn(s, ctx);
    return;
  }
  if (seat !== s.turn) throw new GameError('not your turn');
  if (flow.blocked(s.flow)) throw new GameError('somebody still has to choose');
  switch (action) {
    case 'play': {
      const face = takeFromHand(s, seat, args as string, ctx);
      flow.push(s.flow, { type: 'use', id: args, name: face, from: seat });
      return;
    }
    case 'look': {
      const w = walker(s, args);
      if (w.face) throw new GameError('everybody can see that one');
      if (w.seen.includes(seat)) throw new GameError('you have looked at that one');
      lookAt(s, w, seat, ctx, [spend(s, 'light', LOOK, `shape ${w.id}`)]);
      runsOff(s, w, ctx);
      return;
    }
    case 'uncover': {
      const w = walker(s, args);
      if (w.face) throw new GameError('everybody can see that one');
      note(s, `@${seat} uncover|s the shape ${steps(w.step)}.`, { fx: [spend(s, 'light', priceOf(w, seat), `shape ${w.id}`)] });
      flow.push(s.flow, { type: 'seen', id: w.id });
      return;
    }
    // A friend whom the tin fox's light has shown, or who was not let in.
    case 'call': {
      const w = walker(s, args);
      if (!w.face || !SHAPES[w.face].friend) throw new GameError('that is not a friend');
      const fx = [spend(s, 'light', CALL, `shape ${w.id}`)];
      note(s, `@${seat} call|s ${a(SHAPES[w.face].title)} in. ${SHAPES[w.face].text}`, { cites: [{ id: w.id, name: w.face }], fx });
      flow.push(s.flow, { type: 'effect', id: w.id, face: w.face, late: false });
      return;
    }
    // Push stays on a shape, so a big one can be driven off bit by bit.
    case 'push': {
      const w = walker(s, args);
      if (!w.face) throw new GameError('nobody knows what that is; uncover it first');
      const shape = SHAPES[w.face];
      if (shape.friend) throw new GameError('that is a friend');
      const strength = strengthOf(w, w.face);
      const n = Math.min(s.push, strength - w.push);
      if (n <= 0 && w.push < strength) throw new GameError('you have no push');
      if (n) {
        const fx = [spend(s, 'push', n, `shape ${w.id}`)];
        w.push += n;
        note(s, `@${seat} put|s ${n} push on the ${shape.title}${w.push < strength ? `, ${strength - w.push} to go` : ''}.`, { cites: [{ id: w.id, name: w.face }], fx });
      }
      if (w.push >= strength) driveOff(s, w, ctx);
      return;
    }
    case 'buy': {
      const slot = args as number;
      const card = Number.isInteger(slot) ? s.market[slot] : undefined;
      if (!card) throw new GameError('that place in the market is empty');
      const paid = spend(s, 'light', TOOLS[card].cost, `market ${slot}`);
      s.players[seat].discard.push(card);
      note(s, `@${seat} buy|s ${a(TOOLS[card].title)}.`, { cites: [{ id: null, name: card }], fx: [paid, { card, at: `market ${slot}`, to: `seat ${seat}` }] });
      s.market[slot] = nextForSale(s, ctx);
      return;
    }
    case 'feed':
      if (s.fed) throw new GameError('one card a turn');
      if (!burnCard(s, seat, args, ctx, [spend(s, 'light', FEED, 'fire')])) throw new GameError('that card is not there');
      s.fed = true;
      return;
    case 'end':
      endTurn(s, ctx);
      return;
    default:
      throw new GameError(`unknown action ${action}`);
  }
}

function nextForSale(s: State, ctx: Context): string | null {
  const id = s.supply.shift();
  if (!id) return null;
  ctx.reveal(id);
  const card = name(ctx, id);
  ctx.forget(id);
  return card;
}

const copies = (cards: { [name: string]: { copies: number } }, which: (name: string) => boolean) =>
  Object.entries(cards).flatMap(([n, c]) => (which(n) ? new Array<string>(c.copies).fill(n) : []));

// How many shapes a night has, the fox included.
export function woodsSize(players: number, night: Night): number {
  return NIGHTS[night].woods[players - 1].reduce((p, q) => p + q, 0) + 1;
}

function makeWoods(ctx: Context, night: Night): string[] {
  const part = (which: Part, n: number) => ctx.rng.shuffle(copies(SHAPES, (x) => SHAPES[x].part === which)).slice(0, n);
  const [early, late, deep] = NIGHTS[night].woods[ctx.seats - 1];
  const woods = [...part('early', early), ...part('late', late), ...part('deep', deep)];
  woods.splice(ctx.rng.int(woods.length + 1), 0, ...part('fox', 1));
  return woods;
}

function otherwise(f: flow.Flow): Otherwise | null {
  const q = f.questions.find((x) => x.then === null);
  if (!q) return null;
  if (q.kind === 'hound') return q.options[q.fallback[0]] as 'hearth' | 'cards';
  if (q.kind === 'burn') return 'keep';
  return q.kind as 'discard' | 'look';
}

const CHOICES: { [night in Night]: string } = {
  calm: 'The hearth starts at 11. Good for a first game.',
  dark: 'The hearth starts at 10, and two shapes come at once more often.',
  moonless: 'The hearth starts at 9, and there are more of the worst shapes.',
};

// The players choose the night in the lobby, and `night` is what is chosen
// until they do. `order` lets a test say what comes out of the woods.
export const lamplight = (night: Night = 'calm', order = (woods: string[]) => woods): Game<State> => ({
  id: 'lamplight',
  version: '3',
  minSeats: 1,
  maxSeats: 5,
  options: [{ id: 'night', title: 'The night', preset: night, choices: Object.entries(CHOICES).map(([value, text]) => ({ value, title: value[0].toUpperCase() + value.slice(1), text })) }],
  setup(ctx) {
    const chosen = ctx.options.night as Night;
    const start = copies(TOOLS, (n) => TOOLS[n].cost === 0);
    const s: State = {
      players: Array.from({ length: ctx.seats }, () => ({ deck: ctx.hide(ctx.rng.shuffle([...start])), hand: [], discard: [], lent: false })),
      turn: (ctx.gameNumber - 1) % ctx.seats,
      round: 1,
      night: chosen,
      turns: 0,
      hearth: NIGHTS[chosen].hearth,
      woods: ctx.hide(order(makeWoods(ctx, chosen))),
      lane: [],
      looks: {},
      lie: null,
      gone: [],
      ran: [],
      out: 0,
      market: [],
      supply: ctx.hide(ctx.rng.shuffle(copies(TOOLS, (n) => TOOLS[n].cost > 0))),
      light: 0,
      push: 0,
      played: [],
      fed: false,
      burnt: [],
      slow: false,
      over: null,
      log: [],
      given: {},
      flow: flow.newFlow(),
    };
    for (const seat of everybody(s)) draw(s, seat, HAND, ctx);
    for (let i = 0; i < MARKET; i++) s.market.push(nextForSale(s, ctx));
    beginTurn(s, ctx);
    return settle(s, ctx);
  },
  act(s, { seat, action, args }, ctx) {
    act(s, seat, action, args, ctx);
    return settle(s, ctx);
  },
  expire(s, id, ctx) {
    if (id === 'question') flow.giveUp(s.flow);
    if (id === 'turn') s.slow = true;
    return settle(s, ctx);
  },
  globalScene(s) {
    const scene: TableScene = {
      turn: s.turn,
      round: s.round,
      night: s.night,
      hearth: s.hearth,
      hearthMax: NIGHTS[s.night].hearth,
      woods: s.woods.length,
      out: s.out,
      lane: s.lane,
      gone: s.gone,
      ran: s.ran,
      pending: s.flow.stack.map(({ effect, step, waiting }) => ({ effect, step, waiting })),
      market: s.market,
      supply: s.supply.length,
      light: s.light,
      push: s.push,
      played: s.played,
      fed: s.fed,
      burnt: s.burnt,
      players: s.players.map((p) => ({ deck: p.deck.length, hand: p.hand.length, discard: p.discard, lent: p.lent })),
      waiting: flow.waitingFor(s.flow),
      otherwise: otherwise(s.flow),
      slow: s.slow,
      over: s.over,
      log: readable(s, null),
    };
    return structuredClone(scene) as unknown as Json;
  },
  localScene: (s, seat) => {
    const looks = Object.fromEntries(Object.entries(s.looks).flatMap(([w, by]) => (by[seat] ? [[w, by[seat]]] : [])));
    const questions = (flow.questionsFor(s.flow, seat) as { id: number }[]).map((q) => ({ ...q, fallback: s.flow.questions.find((x) => x.id === q.id)?.fallback }));
    return structuredClone({ hand: s.players[seat].hand, looks, questions, given: s.given[seat] ?? null, log: readable(s, seat) }) as unknown as Json;
  },
  outcome(s) {
    if (!s.over) return null;
    return { winners: s.over === 'won' ? everybody(s) : [], draw: false };
  },
});
