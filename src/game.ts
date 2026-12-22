import { type Context, flow, type Game, GameError, type Json } from '@tapisvert/tapis';
import { SHAPES, TOOLS } from './cards.ts';

// Shapes come out of the woods in the fog and walk down the lane to the
// hearth. Nobody knows what they are until somebody spends light on them.
// The players win together when the woods are empty and the lane is clear, and
// lose together when the hearth goes out.
export const LANE = 5;          // steps from the woods to the hearth

// How dark the night is: what the hearth starts with (and can hold), and how
// many of the woods' cards there are for each player on top of ten. Every
// `pack` turns two shapes step out of the woods together.
export const NIGHTS = {
  calm: { hearth: 12, each: 3, pack: 0 },
  dark: { hearth: 10, each: 4, pack: 4 },
  moonless: { hearth: 9, each: 5, pack: 3 },
} as const;
export type Night = keyof typeof NIGHTS;

const HAND = 5;
const MARKET = 5;
export const LOOK = 1;          // light to look at a shape alone
export const UNCOVER = 2;       // light to uncover it for everybody
const QUESTION_MS = 60_000;     // then the first choice is taken
const TURN_MS = 120_000;        // then the others may end the turn

export interface Walker {
  id: string;                   // hidden card
  step: number;                 // LANE at the woods, 1 next to the hearth
  face: string | null;          // set once uncovered
}

interface Player {
  deck: string[];               // hidden, top first
  hand: string[];               // hidden, shown to their owner
  discard: string[];            // names, everybody may look
  lent: boolean;                // helped in this turn
}

export interface State {
  players: Player[];
  turn: number;
  round: number;
  night: Night;
  turns: number;                // begun so far
  hearth: number;
  woods: string[];              // hidden, next first
  lane: Walker[];
  market: (string | null)[];    // names
  supply: string[];             // hidden
  light: number;
  push: number;
  played: { name: string; from: number }[];
  slow: boolean;                // the turn has taken long, others may end it
  over: 'won' | 'lost' | null;
  news: string[];               // since the turn began
  flow: flow.Flow;
}

export interface TableScene {
  turn: number;
  round: number;
  night: Night;
  hearth: number;
  hearthMax: number;
  woods: number;
  lane: Walker[];
  market: (string | null)[];
  supply: number;
  light: number;
  push: number;
  played: { name: string; from: number }[];
  players: { deck: number; hand: number; discard: string[]; lent: boolean }[];
  waiting: number[];
  slow: boolean;
  over: 'won' | 'lost' | null;
  news: string[];
}

export interface HandScene {
  hand: string[];               // ids; the names come with the opened secrets
  questions: { id: number; kind: string; options: Json[]; min: number; max: number; about: Json; optional: boolean }[];
}

const name = (ctx: Context, id: string) => ctx.secret(id) as string;
const everybody = (s: State) => s.players.map((_, i) => i);

function draw(s: State, seat: number, n: number, ctx: Context): void {
  const p = s.players[seat];
  for (; n > 0; n--) {
    if (!p.deck.length) {
      if (!p.discard.length) return;
      p.deck = ctx.hide(ctx.rng.shuffle(p.discard));
      p.discard = [];
    }
    const id = p.deck.shift() as string;
    ctx.show(id, seat);
    p.hand.push(id);
  }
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

function stepOut(s: State): void {
  const id = s.woods.shift();
  if (id) s.lane.push({ id, step: LANE, face: null });
}

function hurt(s: State, n: number): void {
  s.hearth = Math.max(0, s.hearth - n);
  if (s.hearth) return;
  s.over = 'lost';
  flow.clear(s.flow); // nobody comes in to a cold hearth
}

const leave = (s: State, w: Walker, ctx: Context) => {
  s.lane = s.lane.filter((x) => x !== w);
  ctx.forget(w.id);
};

const walker = (s: State, id: unknown): Walker => {
  const w = s.lane.find((x) => x.id === id);
  if (!w) throw new GameError('that shape is not in the lane any more');
  return w;
};

// A choice of cards from a player's own hand, as the names to show and the
// ids to act on.
const handOptions = (s: State, seat: number): Json[] => [...s.players[seat].hand];

const handlers: flow.Handlers<State, Context> = {
  // The start of a turn: everybody in the lane takes a step, nearest first,
  // and somebody new comes out of the woods.
  dusk(s, _e, { first }) {
    for (const w of s.lane) w.step--;
    const here = s.lane.filter((w) => w.step <= 0);
    const { pack } = NIGHTS[s.night];
    const twice = pack > 0 && s.turns % pack === 0;
    first(...here.map((w) => ({ type: 'arrive', id: w.id })), { type: 'woods' }, ...(twice ? [{ type: 'woods' }] : []));
  },
  woods: (s) => stepOut(s),
  arrive(s, e, { ctx }) {
    const w = s.lane.find((x) => x.id === e.id);
    if (!w) return;
    ctx.reveal(w.id);
    const face = name(ctx, w.id);
    const shape = SHAPES[face];
    leave(s, w, ctx);
    if (shape.friend) {
      s.hearth = Math.min(NIGHTS[s.night].hearth, s.hearth + 1);
      s.news.push(`${shape.title} comes in from the fog and warms the hearth.`);
    } else {
      s.news.push(`${shape.title} gets in: the hearth loses ${shape.harm}.`);
      hurt(s, shape.harm);
    }
  },
  // Somebody uncovered a shape.
  seen(s, e, { ctx, first }) {
    const w = s.lane.find((x) => x.id === e.id);
    if (!w) return;
    ctx.reveal(w.id);
    w.face = name(ctx, w.id);
    const shape = SHAPES[w.face];
    s.news.push(`${shape.title} in the light.${shape.text ? ` ${shape.text}` : ''}${shape.friend ? ' The hearth gains 1.' : ''}`);
    if (shape.friend) {
      s.hearth = Math.min(NIGHTS[s.night].hearth, s.hearth + 1);
      leave(s, w, ctx);
    }
    first({ type: `see.${w.face}`, id: w.id });
  },
  'see.moth': () => {},
  'see.fox': () => {},
  'see.crow': (s, _e, { first }) => first({ type: 'discard', seats: [s.turn] }),
  'see.echo': (_s, _e, { first }) => first({ type: 'woods' }),
  'see.wisp'(s, _e, { ctx }) {
    const foggy = s.lane.filter((w) => !w.face);
    // New ids, so whoever had looked at one has lost it.
    const ids = ctx.shuffle(foggy.map((w) => w.id));
    foggy.forEach((w, i) => (w.id = ids[i]));
  },
  'see.gust'(s, e, { ctx, first }) {
    const w = s.lane.find((x) => x.id === e.id);
    if (w) leave(s, w, ctx);
    first({ type: 'discard', seats: everybody(s) });
  },
  'see.hound'(s, _e, { step, answers, ask, first }) {
    if (step === 0) return ask({ seat: s.turn, kind: 'hound', options: ['hearth', 'cards'] });
    if (answers[0][0] === 'cards') return first({ type: 'discard', seats: everybody(s) });
    s.news.push('The hound growls at the hearth: it loses 1.');
    hurt(s, 1);
  },
  'see.child'(s, _e, { step, answers, ask, first }) {
    if (step === 0) return ask({ seat: s.turn, kind: 'who', options: everybody(s) });
    first({ type: 'burn', seat: answers[0][0] });
  },
  'see.baker'(s, _e, { ctx }) {
    for (const seat of everybody(s)) draw(s, seat, 1, ctx);
  },
  burn(s, e, { ctx, step, answers, ask, first }) {
    const seat = e.seat as number;
    const p = s.players[seat];
    if (step === 0) {
      const options: Json[] = [...handOptions(s, seat).map((id) => ({ hand: id })), ...[...new Set(p.discard)].map((n) => ({ discard: n }))];
      if (options.length) ask({ seat, kind: 'burn', options, min: 0, max: 1 });
      return;
    }
    const pick = answers[0][0] as { hand?: string; discard?: string } | undefined;
    if (!pick) return;
    // The card may have been lent or reshuffled while the question was open.
    if (pick.hand !== undefined ? !p.hand.includes(pick.hand) : !p.discard.includes(pick.discard as string)) return first({ type: 'burn', seat });
    const card = pick.hand !== undefined ? takeFromHand(s, seat, pick.hand, ctx) : p.discard.splice(p.discard.indexOf(pick.discard as string), 1)[0];
    s.news.push(`A ${TOOLS[card].title.toLowerCase()} goes into the fire.`);
  },
  discard(s, e, { ctx, step, answers, ask, first }) {
    const asked = e.seats as number[];
    const seats = (e.seats as number[]).filter((i) => s.players[i].hand.length);
    if (step === 0) {
      e.seats = seats;
      if (seats.length) ask(...seats.map((seat) => ({ seat, kind: 'discard', options: handOptions(s, seat) })));
      else s.news.push('Nobody has a card to discard.');
      return;
    }
    // Whoever lent the chosen card meanwhile chooses again.
    const left: number[] = [];
    (answers as string[][]).forEach(([id], i) => {
      const seat = asked[i];
      if (s.players[seat].hand.includes(id)) s.players[seat].discard.push(takeFromHand(s, seat, id, ctx));
      else left.push(seat);
    });
    if (left.length) first({ type: 'discard', seats: left });
  },
  bell(s, _e, { ctx, step, answers, ask }) {
    const foggy = s.lane.filter((w) => !w.face).map((w) => w.id);
    if (step === 0) {
      if (foggy.length) ask(...everybody(s).map((seat) => ({ seat, kind: 'look', options: foggy })));
      return;
    }
    answers.forEach(([id], seat) => foggy.includes(id as string) && ctx.show(id as string, seat));
  },
  // An offer to help was taken.
  borrow(s, e, { ctx, first }) {
    const { from, card } = e.about as { from: number; card: string };
    if ((e.picks as string[])[0] !== 'yes' || !s.players[from].hand.includes(card)) return;
    s.players[from].lent = true;
    flow.withdraw(s.flow, (q) => (q.about as { from?: number } | null)?.from === from);
    const face = takeFromHand(s, from, card, ctx);
    s.players[from].discard.push(face);
    draw(s, from, 1, ctx);
    first({ type: 'use', name: face, from });
  },
  // A card does what it says, for the player whose turn it is.
  use(s, e, { ctx, first }) {
    const tool = TOOLS[e.name as string];
    s.played.push({ name: e.name as string, from: e.from as number });
    s.light += tool.light;
    s.push += tool.push;
    if (tool.draw) draw(s, s.turn, tool.draw, ctx);
    if (e.name === 'bell') first({ type: 'bell' });
  },
};

function beginTurn(s: State, ctx: Context): void {
  s.turns++;
  s.round = Math.ceil(s.turns / s.players.length);
  s.light = 0;
  s.push = 0;
  s.played = [];
  s.slow = false;
  s.news = [];
  for (const p of s.players) p.lent = false;
  ctx.setDeadline('turn', TURN_MS);
  flow.push(s.flow, { type: 'dusk' });
}

function endTurn(s: State, ctx: Context): void {
  flow.withdraw(s.flow, () => true);
  const p = s.players[s.turn];
  while (p.hand.length) p.discard.push(takeFromHand(s, s.turn, p.hand[0], ctx));
  for (const c of s.played) if (c.from === s.turn) p.discard.push(c.name);
  draw(s, s.turn, HAND, ctx);
  s.turn = (s.turn + 1) % s.players.length;
  beginTurn(s, ctx);
}

// Runs what is on the stack and looks whether that ended the game.
function settle(s: State, ctx: Context): State {
  const done = flow.run(s, s.flow, handlers, ctx);
  if (s.over === 'lost') return s;
  if (done && !s.woods.length && !s.lane.length) s.over = 'won';
  if (flow.blocked(s.flow)) {
    if (ctx.deadline('question') === null) ctx.setDeadline('question', QUESTION_MS);
  } else ctx.clearDeadline('question');
  return s;
}

const spend = (s: State, what: 'light' | 'push', n: number) => {
  if (s[what] < n) throw new GameError(`that takes ${n} ${what}, and you have ${s[what]}`);
  s[what] -= n;
};

function act(s: State, seat: number, action: string, args: Json, ctx: Context): void {
  if (action === 'answer') {
    const a = args as { id: number; picks: number[] } | null;
    flow.answer(s.flow, seat, a?.id as number, a?.picks);
    // The rest get their full time for the next question.
    if (!flow.blocked(s.flow)) ctx.clearDeadline('question');
    return;
  }
  if (action === 'lend') {
    if (seat === s.turn) throw new GameError('it is your own turn');
    if (s.players[seat].lent) throw new GameError('you have already helped in this turn');
    const card = args as string;
    if (!s.players[seat].hand.includes(card)) throw new GameError('that card is not in your hand');
    if (!TOOLS[name(ctx, card)].lend) throw new GameError('that card cannot be lent');
    if (s.flow.questions.some((q) => (q.about as { card?: string } | null)?.card === card)) throw new GameError('you are already offering it');
    // Only the two of them get to see the card.
    ctx.show(card, s.turn);
    flow.invite(s.flow, { seat: s.turn, kind: 'offer', options: ['yes', 'no'], about: { from: seat, card } }, 'borrow');
    return;
  }
  if (action === 'skip') {
    if (!s.slow) throw new GameError('give them a little longer');
    if (flow.blocked(s.flow)) {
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
      flow.push(s.flow, { type: 'use', name: face, from: seat });
      return;
    }
    case 'look': {
      const w = walker(s, args);
      if (w.face) throw new GameError('everybody can see that one');
      spend(s, 'light', LOOK);
      ctx.show(w.id, seat);
      return;
    }
    case 'uncover': {
      const w = walker(s, args);
      if (w.face) throw new GameError('everybody can see that one');
      spend(s, 'light', UNCOVER);
      flow.push(s.flow, { type: 'seen', id: w.id });
      return;
    }
    case 'push': {
      const w = walker(s, args);
      if (!w.face) throw new GameError('nobody knows what that is; uncover it first');
      spend(s, 'push', SHAPES[w.face].strength);
      s.news.push(`${SHAPES[w.face].title} is driven off.`);
      leave(s, w, ctx);
      return;
    }
    case 'buy': {
      const slot = args as number;
      const card = Number.isInteger(slot) ? s.market[slot] : undefined;
      if (!card) throw new GameError('that place in the market is empty');
      spend(s, 'light', TOOLS[card].cost);
      s.players[seat].discard.push(card);
      s.market[slot] = nextForSale(s, ctx);
      return;
    }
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

export function woodsSize(players: number, night: Night): number {
  return 10 + NIGHTS[night].each * players;
}

export const lamplight = (night: Night = 'dark'): Game<State> => ({
  id: 'lamplight',
  version: '1',
  minSeats: 1,
  maxSeats: 5,
  setup(ctx) {
    const start = copies(TOOLS, (n) => TOOLS[n].cost === 0);
    const s: State = {
      players: Array.from({ length: ctx.seats }, () => ({ deck: ctx.hide(ctx.rng.shuffle([...start])), hand: [], discard: [], lent: false })),
      turn: (ctx.gameNumber - 1) % ctx.seats,
      round: 1,
      night,
      turns: 0,
      hearth: NIGHTS[night].hearth,
      woods: ctx.hide(ctx.rng.shuffle(copies(SHAPES, () => true)).slice(0, woodsSize(ctx.seats, night))),
      lane: [],
      market: [],
      supply: ctx.hide(ctx.rng.shuffle(copies(TOOLS, (n) => TOOLS[n].cost > 0))),
      light: 0,
      push: 0,
      played: [],
      slow: false,
      over: null,
      news: [],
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
      lane: s.lane,
      market: s.market,
      supply: s.supply.length,
      light: s.light,
      push: s.push,
      played: s.played,
      players: s.players.map((p) => ({ deck: p.deck.length, hand: p.hand.length, discard: p.discard, lent: p.lent })),
      waiting: flow.waitingFor(s.flow),
      slow: s.slow,
      over: s.over,
      news: s.news,
    };
    return structuredClone(scene) as unknown as Json;
  },
  localScene: (s, seat) => structuredClone({ hand: s.players[seat].hand, questions: flow.questionsFor(s.flow, seat) }) as unknown as Json,
  outcome(s) {
    if (!s.over) return null;
    return { winners: s.over === 'won' ? everybody(s) : [], draw: false };
  },
});
