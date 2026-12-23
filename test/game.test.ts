import assert from 'node:assert/strict';
import { test } from 'node:test';
import { replay, Table, type Update, ViewTracker } from '@tapisvert/tapis';
import { SHAPES, TOOLS } from '../src/cards.ts';
import { type Entry, type HandScene, lamplight, NIGHTS, type State, type TableScene, woodsSize } from '../src/game.ts';
import { merged, tell, tellPlays } from '../src/log.ts';
import { step } from './bot.ts';
import { rigged } from './rig.ts';

class Clock {
  t = 1_000_000;
  timers: { at: number; fn: () => void; h: number }[] = [];
  n = 0;
  now = () => this.t;
  setTimer = (fn: () => void, ms: number) => (this.timers.push({ at: this.t + ms, fn, h: ++this.n }), this.n);
  clearTimer = (h: unknown) => void (this.timers = this.timers.filter((x) => x.h !== h));
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at);
      if (!this.timers[0] || this.timers[0].at > end) break;
      const due = this.timers.shift() as { at: number; fn: () => void };
      this.t = due.at;
      due.fn();
    }
    this.t = end;
  }
}

function start(seats: number, woods: string[], deck?: string[], more = true) {
  const clock = new Clock();
  const game = rigged(seats, woods, deck, more);
  let i = 0;
  const table = new Table(game, { seats, clock, entropy: (n) => (i++).toString(16).padStart(n * 2, '0') });
  const tokens = Array.from({ length: seats }, (_, k) => table.join(`p${k}`).token);
  table.act(tokens[0], 'tapis.start', null);
  const s = () => table.store?.game as State;
  const secret = (id: string) => table.store?.secrets[id].value as string;
  const act = (seat: number, action: string, args: unknown = null) => table.act(tokens[seat], action, args as never);
  const go = (seat: number, action: string, args: unknown = null) => {
    const r = act(seat, action, args);
    assert.ok(r.accepted, `seat ${seat} ${action}: ${r.error}`);
  };
  const views = tokens.map((t) => {
    const v = new ViewTracker();
    table.watch(t, (u) => v.apply(u));
    return v.view;
  });
  const playAll = (seat: number) => {
    while (s().players[seat].hand.length) go(seat, 'play', s().players[seat].hand[0]);
  };
  const ask = (seat: number) => (views[seat].local as unknown as HandScene).questions;
  const answer = (seat: number, ...picks: number[]) => go(seat, 'answer', { id: ask(seat)[0].id, picks });
  const holding = (seat: number, card: string) => s().players[seat].hand.find((id) => secret(id) === card) as string;
  const mine = (seat: number) => views[seat].local as unknown as HandScene;
  const faceFor = (seat: number, walker: string) => views[seat].revealed.get(mine(seat).looks[walker]) as string | undefined;
  const logOf = (seat: number) => merged((views[seat].global as unknown as TableScene).log, mine(seat).log).map((e) => tell(e.text, seat, (i) => `p${i}`));
  return { faceFor, logOf, clock, table, s, act, go, views, playAll, ask, answer, holding, secret };
}

test('a shape pushes on the one in front, a gap stops it, and the doorstep is the last turn to act', () => {
  const g = start(2, ['badger', 'moth', 'moth', 'moth', 'moth', 'moth', 'moth', 'moth']);
  const lane = () => g.s().lane.map((w) => w.step).sort();
  g.go(0, 'end');
  g.go(1, 'end');
  assert.deepEqual(lane(), [3, 4, 5]);
  // Take the middle one out: the next two shapes move up to the gap and no further.
  g.s().lane = g.s().lane.filter((w) => w.step !== 4);
  g.s().woods.splice(1, 0); // the pack of the fourth turn comes now: two at once
  g.go(0, 'end');
  assert.deepEqual(lane(), [2, 3, 4, 5], 'the first of the two filled the gap, the second pushed on everybody');
  g.go(1, 'end');
  g.go(0, 'end');
  const badger = g.s().lane.find((w) => w.step === 0);
  assert.equal(badger?.face, 'badger', 'it shows itself on the doorstep');
  assert.equal(g.s().hearth, NIGHTS.calm.hearth, 'and does no harm yet');
  g.go(1, 'end');
  assert.equal(g.s().hearth, NIGHTS.calm.hearth - 2);
  assert.deepEqual(g.s().gone.map((x) => [x.face, x.how]), [['badger', 'in']]);
});

test('once the woods are empty the last shapes walk by themselves', () => {
  const g = start(1, ['moth', 'moth'], undefined, false);
  g.go(0, 'end');
  assert.deepEqual(g.s().lane.map((w) => w.step), [4, 5]);
  g.go(0, 'end');
  assert.deepEqual(g.s().lane.map((w) => w.step), [3, 4]);
});

test('light: 1 to look alone, 2 to uncover, 1 after a look of your own; push stays on a shape', () => {
  const g = start(2, ['badger', 'moth'], ['spark', 'spark', 'spark', 'stick', 'stick', 'spark', 'spark', 'spark', 'spark', 'spark']);
  const id = g.s().lane[0].id;
  assert.match(g.act(0, 'look', id).error as string, /takes 1 light/);
  g.playAll(0);
  assert.match(g.act(0, 'push', id).error as string, /nobody knows/);
  g.go(0, 'look', id);
  assert.match(g.act(0, 'look', id).error as string, /have looked/);
  assert.equal(g.faceFor(0, id), 'badger');
  assert.equal(g.faceFor(1, id), undefined);
  assert.deepEqual((g.views[1].global as unknown as TableScene).lane[0].seen, [0], 'that somebody looked is no secret');
  g.go(0, 'uncover', id);
  assert.equal(g.s().light, 1);
  assert.equal((g.views[1].global as unknown as TableScene).lane[0].face, 'badger');
  g.go(0, 'push', id);
  assert.deepEqual([g.s().push, g.s().lane[0].push], [0, 2], '2 of the 3 it takes');
  assert.match(g.act(0, 'push', id).error as string, /no push/);
  g.go(0, 'end');
  g.go(1, 'end');
  assert.equal(g.s().lane.find((w) => w.id === id)?.push, 2, 'they are still there in the next turn');
  g.playAll(0);
  g.go(0, 'end');
  g.s().push = 5;
  g.go(1, 'push', id);
  assert.equal(g.s().push, 4, 'it takes no more than it needs');
  assert.equal(g.s().lane.some((w) => w.id === id), false);
});

test('a friend warms the hearth when found in time, and only brings its gift from the doorstep', () => {
  const g = start(1, ['baker', 'baker', 'moth', 'moth', 'moth', 'moth', 'moth', 'moth']);
  g.s().hearth = 5;
  g.playAll(0);
  g.go(0, 'uncover', g.s().lane[0].id);
  assert.equal(g.s().hearth, 6);
  assert.equal(g.s().players[0].hand.length, 1);
  g.go(0, 'end');
  const late = g.s().lane[0];
  while (g.s().lane.includes(late) || g.s().lane.some((w) => w.id === late.id)) {
    assert.ok(g.s().turns < 9);
    g.go(0, 'end');
  }
  assert.equal(g.s().hearth, 6);
  assert.equal(g.s().players[0].hand.length, 6, 'five, and the card it brought');
});

test('fire: one card a turn for 1 light, a tinderbox burns another, a child lets everybody', () => {
  const g = start(2, ['child'], ['tinder', 'spark', 'spark', 'spark', 'stick', 'spark']);
  g.go(0, 'play', g.holding(0, 'tinder'));
  assert.equal(g.ask(0)[0].kind, 'burn');
  g.answer(0, g.ask(0)[0].options.findIndex((o) => (o as { played?: string }).played)); // itself
  assert.deepEqual(g.s().burnt, ['tinder']);
  assert.deepEqual(g.s().played, []);
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'play', g.holding(0, 'spark'));
  assert.match(g.act(0, 'feed', { discard: 'broom' }).error as string, /not there/);
  assert.equal(g.s().light, 3, 'a refused one costs nothing');
  g.go(0, 'feed', { hand: g.holding(0, 'spark') });
  assert.deepEqual([g.s().burnt.length, g.s().light], [2, 2]);
  assert.match(g.act(0, 'feed', { discard: 'spark' }).error as string, /one card a turn/);
  const size = (seat: number) => g.s().players[seat].deck.length + g.s().players[seat].hand.length + g.s().players[seat].discard.length;
  const before = size(1);
  g.go(0, 'uncover', g.s().lane[0].id);
  g.answer(1, 0);
  g.go(0, 'answer', { id: g.ask(0)[0].id, picks: [] });
  assert.equal(size(1), before - 1);
});

test('an uncovered gust makes everybody choose at once, and nobody else can act meanwhile', () => {
  const g = start(3, ['gust']);
  const id = g.s().lane[0].id;
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'uncover', id);
  assert.deepEqual((g.views[2].global as unknown as TableScene).waiting, [0, 1, 2]);
  assert.deepEqual(g.s().gone.map((x) => [x.face, x.how]), [['gust', 'gone']], 'it lies on the pile of what has left');
  assert.deepEqual(g.ask(1)[0].about, { cause: 'gust' }, 'and the question says who asks');
  assert.match(g.act(0, 'end').error as string, /still has to choose/);
  assert.equal(g.ask(1)[0].options.length, 5);
  g.answer(1, 0);
  assert.equal(g.s().players[1].hand.length, 5, 'nothing happens before the last has chosen');
  const given = () => g.views.map((v) => (v.local as unknown as HandScene).given);
  assert.deepEqual(given(), [null, { kind: 'discard', pick: g.s().players[1].hand[0] }, null], 'but whoever has chosen is told so, and nobody else');
  assert.ok(!('given' in (g.views[0].global as object)));
  g.answer(0, 2);
  g.answer(2, 4);
  assert.deepEqual(given(), [null, null, null]);
  assert.deepEqual(g.s().players.map((p) => p.hand.length), [2, 4, 4]);
  assert.deepEqual(g.s().players.map((p) => p.discard.length), [1, 1, 1]);
  assert.equal(g.s().lane.length, 0);
});

test('lending: only the two of them see the card, it counts for the borrower, and the lender draws', () => {
  const g = start(3, ['moth'], ['hand', 'spark', 'spark', 'stick', 'stick', 'spark', 'spark', 'spark', 'spark', 'stick']);
  assert.match(g.act(1, 'lend', { card: g.holding(1, 'spark'), to: g.s().turn }).error as string, /cannot be lent/);
  assert.match(g.act(0, 'lend', { card: g.holding(0, 'hand'), to: g.s().turn }).error as string, /your own turn/);
  const card = g.holding(1, 'hand');
  g.go(1, 'lend', { card: card, to: g.s().turn });
  assert.match(g.act(1, 'lend', { card: card, to: g.s().turn }).error as string, /already offering/);
  assert.equal(g.views[0].revealed.get(card), 'hand');
  assert.equal(g.views[2].revealed.get(card), undefined);
  assert.equal(g.ask(0)[0].optional, true);
  g.go(0, 'play', g.holding(0, 'spark'));
  assert.equal(g.s().light, 1, 'an offer holds nothing up');
  g.answer(0, 0);
  assert.equal(g.s().push, 1);
  assert.deepEqual(g.s().played.at(-1), { id: card, name: 'hand', from: 1 });
  assert.equal(g.s().players[1].hand.length, 5, 'and draws another');
  assert.deepEqual(g.s().players[1].discard, ['hand'], 'the card stays with its owner');
  assert.match(g.act(1, 'lend', { card: g.s().players[1].hand[0], to: g.s().turn }).error as string, /already helped/);
  // An offer dies with the turn.
  g.go(2, 'lend', { card: g.holding(2, 'hand'), to: g.s().turn });
  g.go(0, 'end');
  assert.deepEqual(g.ask(0), []);
});

test('an offer can be taken in the middle of a question', () => {
  const g = start(2, ['gust'], ['hand', 'spark', 'spark', 'stick', 'stick', 'spark', 'spark', 'spark', 'spark', 'stick']);
  g.go(1, 'lend', { card: g.holding(1, 'hand'), to: g.s().turn });
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'uncover', g.s().lane[0].id);
  const offer = g.ask(0).find((q) => q.kind === 'offer');
  g.go(0, 'answer', { id: offer?.id, picks: [0] });
  assert.equal(g.s().push, 1);
  assert.deepEqual((g.views[0].global as unknown as TableScene).waiting, [0, 1], 'the gust still waits');
  // Seat 1 picks the card that is lent by now, and has to pick again.
  g.answer(1, 0);
  g.answer(0, 0);
  assert.deepEqual((g.views[0].global as unknown as TableScene).waiting, [1]);
  g.answer(1, 0);
  assert.equal(g.s().players[1].hand.length, 4);
  assert.equal(g.s().flow.stack.length, 0);
});

test('the night is over with the hearth: nobody comes in after that', () => {
  const g = start(1, ['badger', 'badger', 'moth', 'moth', 'moth', 'moth', 'moth']);
  const s = g.s();
  s.lane[0].step = 0;
  s.lane[0].face = 'badger';
  s.hearth = 1;
  g.go(0, 'end');
  assert.equal(g.s().over, 'lost');
  assert.equal(g.s().hearth, 0);
  assert.match(g.s().log.at(-1)?.text as string, /Badger gets in/);
});

test('an offer is void once its card is gone', () => {
  const g = start(2, ['gust'], ['hand', 'spark', 'spark', 'spark', 'spark']);
  g.go(1, 'lend', { card: g.holding(1, 'hand'), to: g.s().turn });
  for (let i = 0; i < 4; i++) g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'uncover', g.s().lane[0].id);
  g.go(1, 'answer', { id: g.ask(1)[0].id, picks: [0] });
  g.go(0, 'answer', { id: g.ask(0).find((q) => q.kind === 'discard')?.id, picks: [0] });
  assert.equal(g.ask(0).filter((q) => q.kind === 'offer').length, 0);
});

test('a pile that was reshuffled while somebody chose from it is asked about again', () => {
  const g = start(2, ['child'], ['spark', 'spark', 'spark', 'spark', 'spark', 'stick']);
  g.s().players[1].discard.push('stick');
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'uncover', g.s().lane[0].id);
  const q = g.ask(1)[0];
  const at = q.options.findIndex((o) => (o as { discard?: string }).discard === 'stick');
  assert.ok(at >= 0, 'the pile is among the choices');
  g.s().players[1].discard = [];
  g.go(1, 'answer', { id: q.id, picks: [at] });
  g.go(0, 'answer', { id: g.ask(0)[0].id, picks: [] });
  assert.deepEqual([g.ask(0).length, g.ask(1)[0].kind], [0, 'burn'], 'only the one whose card was gone');
  assert.notEqual(g.ask(1)[0].id, q.id);
});

test('a wisp makes everybody lose track of what they looked at, but not of a bite', () => {
  const g = start(1, ['moth', 'badger', 'wisp', 'crow'], ['spark', 'spark', 'spark', 'spark', 'spark', 'spark', 'stick', 'stick', 'stick', 'hand']);
  g.playAll(0);
  g.go(0, 'look', g.s().lane[0].id);
  g.go(0, 'end');
  g.go(0, 'end');
  g.playAll(0);
  const wisp = g.s().lane.find((w) => g.secret(w.id) === 'wisp');
  const bitten = g.s().lane.find((w) => g.secret(w.id) === 'badger') as { bitten: boolean };
  bitten.bitten = true;
  const before = g.s().lane.map((w) => w.id);
  g.go(0, 'uncover', wisp?.id);
  const foggy = g.s().lane.filter((w) => !w.face);
  assert.equal(foggy.length, 2);
  for (const w of foggy) {
    assert.ok(!before.includes(w.id));
    assert.deepEqual(w.seen, []);
    assert.equal(g.faceFor(0, w.id), undefined);
  }
  assert.deepEqual(foggy.map((w) => g.secret(w.id)).sort(), ['badger', 'moth']);
  assert.equal(g.secret(foggy.find((w) => w.bitten)?.id as string), 'badger');
});

test('a hound asks whose turn it is, and then the others', () => {
  const g = start(2, ['hound'], ['spark', 'spark', 'spark', 'spark', 'stick']);
  g.playAll(0);
  g.go(0, 'uncover', g.s().lane[0].id);
  assert.equal(g.ask(0)[0].kind, 'hound');
  g.answer(0, 1);
  assert.deepEqual(g.ask(1).map((q) => q.kind), ['discard'], 'seat 0 has nothing left to discard');
  g.answer(1, 0);
  assert.equal(g.s().hearth, NIGHTS.calm.hearth);
});

test('a magpie holds a card of the market until it is driven off', () => {
  const g = start(1, ['magpie']);
  g.playAll(0);
  g.s().market[2] = 'almanac';
  g.go(0, 'uncover', g.s().lane[0].id);
  assert.equal(g.s().lane[0].loot, 'almanac');
  assert.notEqual(g.s().market[2], 'almanac');
  g.s().push = 2;
  g.go(0, 'push', g.s().lane[0].id);
  assert.deepEqual(g.s().players[0].discard, ['almanac']);
});

const alone = (woods: string[], seats = 1) => {
  const g = start(seats, woods, ['spark', 'spark', 'spark', 'spark', 'spark', 'spark', 'stick', 'stick', 'stick', 'hand']);
  g.playAll(0);
  return { ...g, id: g.s().lane[0].id };
};

test('the lying fox shows the same false face to everybody who looks, and the wire does not tell', () => {
  const g = alone(['liar', 'moth'], 2);
  const { id } = g;
  g.go(0, 'look', id);
  const lie = g.faceFor(0, id) as string;
  assert.ok(SHAPES[lie] && SHAPES[lie].part !== 'fox', lie);
  assert.match(g.logOf(0).at(-1) as string, new RegExp(`You see an? ${SHAPES[lie].title}`));
  g.go(0, 'end');
  g.playAll(1);
  g.go(1, 'look', id);
  assert.equal(g.faceFor(1, id), lie);
  // An honest look has the same shape: a copy under an id of its own.
  const moth = g.s().lane.find((w) => g.secret(w.id) === 'moth')?.id as string;
  g.go(1, 'look', moth);
  const { looks } = g.views[1].local as unknown as HandScene;
  assert.ok(looks[id] !== id && looks[moth] !== moth);
  assert.equal(g.faceFor(1, moth), 'moth');
  g.go(1, 'uncover', id);
  assert.equal(g.s().lane.find((w) => w.id === id)?.face, 'liar');
});

test('the thieving fox leaves with a card of the discard pile', () => {
  const g = alone(['thief']);
  g.s().players[0].discard = ['stick'];
  g.go(0, 'uncover', g.id);
  assert.deepEqual([g.s().players[0].discard, g.s().lane.length], [[], 0]);
});

test('nothing gets past the sitting fox for two rounds', () => {
  const g = alone(['sitter', 'moth', 'moth', 'moth', 'moth', 'moth']);
  g.go(0, 'end');
  g.s().light = 2;
  g.go(0, 'uncover', g.id);
  const where = () => g.s().lane.map((w) => w.step);
  assert.deepEqual(where(), [4, 5]);
  const left = g.s().woods.length;
  g.go(0, 'end');
  g.go(0, 'end');
  assert.deepEqual(where(), [4, 5]);
  assert.equal(g.s().woods.length, left, 'and so nothing comes out of the woods');
  g.go(0, 'end');
  assert.equal(g.s().lane.find((w) => w.id === g.id)?.step, 3);
});

test('on the doorstep, too, the sitting fox lets nobody by', () => {
  const g = alone(['sitter', 'moth', 'moth', 'moth', 'moth', 'moth', 'moth', 'moth', 'moth', 'moth']);
  for (;;) {
    const s = g.s();
    const fox = s.lane.find((w) => g.secret(w.id) === 'sitter');
    if (!fox) break;
    assert.ok(s.turns < 12);
    if (fox.step === 0) assert.deepEqual(s.lane.filter((w) => w.step === 0), [fox]);
    g.go(0, 'end');
  }
  assert.deepEqual(g.s().gone.map((x) => x.face), ['sitter']);
});

test('the tin fox shows everybody, and nobody does anything', () => {
  const g = alone(['gust', 'baker', 'tin', 'moth']);
  g.go(0, 'end');
  g.go(0, 'end');
  g.playAll(0);
  g.s().light = 9;
  g.s().hearth = 5;
  g.go(0, 'uncover', g.s().lane[2].id);
  assert.deepEqual(g.s().lane.map((w) => w.face), ['gust', 'baker', 'tin']);
  assert.equal(g.s().flow.questions.length, 0);
  assert.equal(g.s().hearth, 5);
  const [gust, baker] = g.s().lane.map((w) => w.id);
  g.go(0, 'push', gust);
  assert.match(g.act(0, 'push', baker).error as string, /friend/);
  g.go(0, 'call', baker);
  assert.equal(g.s().hearth, 6);
  assert.deepEqual(g.s().lane.map((w) => w.face), ['tin']);
});

test('the skittish fox runs three times, leaves a gap, and comes back as an unknown card', () => {
  const g = alone(['skittish'], 2);
  g.s().light = 9;
  const woods = g.s().woods.length;
  g.go(0, 'look', g.id);
  assert.equal(g.s().lane.length, 0);
  assert.equal(g.s().woods.length, woods + 1);
  assert.ok(g.logOf(0).some((t) => /You see a Skittish fox/.test(t)));
  assert.ok(!g.logOf(1).some((t) => /Skittish/.test(t)));
  assert.match(g.logOf(1).at(-1) as string, /runs back into the woods/);
  const ids = g.s().woods.map((id) => Number(id.replace(/\D/g, '')));
  assert.deepEqual(ids, ids.map((_, i) => ids[0] + i), 'its new id says nothing');
  const back = () => {
    const s = g.s();
    const at = s.woods.findIndex((id) => g.secret(id) === 'skittish');
    s.woods.unshift(...s.woods.splice(at, 1));
    s.lane = [];
    g.go(s.turn, 'end');
    g.s().light = 9;
    return g.s().lane[0].id;
  };
  const second = back();
  g.go(g.s().turn, 'uncover', second);
  assert.equal(g.s().ran.length, 2);
  const third = back();
  g.go(g.s().turn, 'look', third);
  assert.equal(g.s().ran.length, 3);
  const last = back();
  g.go(g.s().turn, 'uncover', last);
  assert.equal(g.s().lane[0].face, 'skittish', 'now it stays');
});

test('the rabid fox bites its neighbours once', () => {
  const g = alone(['badger', 'rabid', 'moth', 'moth']);
  g.go(0, 'end');
  g.go(0, 'end');
  g.s().light = 9;
  g.go(0, 'uncover', g.s().lane[1].id);
  assert.deepEqual(g.s().lane.map((w) => w.bitten), [true, false, true]);
  const [badger] = g.s().lane;
  g.go(0, 'uncover', badger.id);
  g.s().push = 9;
  g.go(0, 'push', badger.id);
  assert.equal(g.s().push, 4, '3 and 2 more');
  const moth = g.s().lane.find((w) => w.bitten) as { step: number; face: string | null };
  moth.step = 0;
  moth.face = 'moth';
  g.go(0, 'end');
  assert.equal(g.s().hearth, NIGHTS.calm.hearth - 4, '1 and 3 more');
});

test('the cold fox is worth letting in', () => {
  const g = alone(['cold']);
  g.go(0, 'uncover', g.id);
  g.s().hearth = 5;
  g.s().lane[0].step = 0;
  g.go(0, 'end');
  assert.equal(g.s().hearth, 7);
});

test('the log: one text for everybody, read by each in their own way', () => {
  const names = (i: number) => ['Ann', 'Bob'][i];
  assert.equal(tell('@1 offer|s @0 a card.', 0, names), 'Bob offers you a card.');
  assert.equal(tell('@1 offer|s @0 a card.', 1, names), 'You offer Ann a card.');
  assert.equal(tell('@1 end|s the turn and draw|s 5 cards.', null, names), 'Bob ends the turn and draws 5 cards.');
  assert.equal(tell('Turn 3: @0', 0, names), 'Turn 3: You');
  assert.equal(tell(tellPlays(['spark', 'whistle', 'spark'], 0), 0, names), 'You play Spark x2, Whistle: 2 light, 1 push, 1 card.');
});

test('time: a slow answer becomes the first choice, a slow turn may be ended by the others', () => {
  const g = start(2, ['gust']);
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'uncover', g.s().lane[0].id);
  g.answer(0, 0);
  g.clock.advance(60_000);
  assert.equal(g.s().flow.questions.length, 0);
  assert.equal(g.s().players[1].hand.length, 4);
  assert.match(g.act(1, 'skip').error as string, /little longer/);
  g.clock.advance(60_000);
  assert.match(g.act(1, 'skip', 'question').error as string, /done already/);
  g.go(1, 'skip', 'turn');
  assert.equal(g.s().turn, 1);
  assert.equal(g.s().slow, false);
});

// Everybody's log names only cards they were shown, or that lay open.
const TITLES = [...Object.values(SHAPES), ...Object.values(TOOLS)].map((x) => x.title);
const titled = (name: string) => (SHAPES[name] ?? TOOLS[name]).title;
// What the thief took is gone from sight; it lay in a discard pile before.
const stolen = (s: State) => s.log.filter((e) => /^It takes /.test(e.text)).flatMap((e) => e.cites.map((c) => c.name));
let checked = 0;
let secretsTold = 0;
function checkLog(s: State, watchers: ViewTracker[], since: number): void {
  const open = new Set([...s.market, ...s.burnt, ...s.players.flatMap((p) => p.discard), ...s.lane.map((w) => w.loot), ...s.gone.map((x) => x.face), ...stolen(s)]);
  watchers.forEach((w, i) => {
    const seat = i ? i - 1 : null;
    const g = w.view.global as unknown as TableScene;
    const h = w.view.local as unknown as HandScene | null;
    const entries: Entry[] = merged(g.log, h?.log);
    for (const e of entries.filter((x) => x.n > since)) {
      const kept = s.log[e.n - 1];
      assert.ok(kept.to === null || kept.to === seat, 'somebody reads what was told to another');
      assert.ok(!('cites' in e) && !('to' in e));
      let text = e.text;
      for (const c of kept.cites) {
        if (c.id) assert.equal(w.view.revealed.get(c.id), c.name, `${seat} was never shown "${e.text}"`);
        else assert.ok(open.has(c.name), `${c.name} did not lie open`);
        text = text.replaceAll(titled(c.name), '');
        if (SHAPES[c.name]?.text) text = text.replace(SHAPES[c.name].text, '');
      }
      for (const t of TITLES) assert.ok(!text.includes(t), `"${e.text}" names ${t} without saying where from`);
      checked++;
      if (kept.to !== null) secretsTold++;
    }
  });
}

test('whole games: nothing leaks, no card is lost, and the record replays', () => {
  let seed = 20;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const ends = { won: 0, lost: 0 };
  for (let n = 0; n < 15; n++) {
    const seats = 1 + (n % 5);
    const night = (['calm', 'dark', 'moonless'] as const)[n % 3];
    const game = lamplight(night);
    const entropy = (bytes: number) => Array.from({ length: bytes }, () => rnd(256).toString(16).padStart(2, '0')).join('');
    const table = new Table(game, { seats, clock: new Clock(), entropy });
    const tokens = Array.from({ length: seats }, (_, k) => table.join(`p${k}`).token);
    table.act(tokens[0], 'tapis.start', null);
    const spectator = new ViewTracker();
    table.watch('', (u) => void spectator.apply(u));
    const players = tokens.map((t) => {
      const v = new ViewTracker();
      table.watch(t, (u) => void v.apply(u));
      return v;
    });
    let told = 0;
    for (let k = 0; table.phase === 'playing'; k++) {
      assert.ok(k < 9000, 'the game ends');
      const s = table.store?.game as State;
      const secrets = table.store?.secrets as Record<string, { shown: number[]; revealed: boolean; value: string }>;
      // The state itself holds ids for everything that is hidden.
      for (const w of [...s.woods.map((id) => ({ id, face: null })), ...s.lane]) {
        assert.ok(w.face || !secrets[w.id].revealed);
        if (w.face) continue;
        assert.equal(spectator.view.revealed.get(w.id), undefined);
        assert.deepEqual(secrets[w.id].shown, [], 'whoever looks is shown a copy');
        for (const [seat, copy] of Object.entries(s.looks[w.id] ?? {})) {
          players.forEach((p, i) => assert.equal(p.view.revealed.get(copy), i === Number(seat) ? secrets[copy].value : undefined));
        }
      }
      checkLog(s, [spectator, ...players], told);
      told = s.log.length;
      for (const id of s.woods) assert.deepEqual(secrets[id].shown, [], 'nobody has seen what is still in the woods');
      s.players.forEach((p, seat) => {
        for (const id of p.deck) assert.deepEqual(secrets[id].shown, [], 'nor what they will draw');
        for (const id of p.hand) {
          assert.equal(players[seat].view.revealed.get(id), secrets[id].value);
          assert.equal(spectator.view.revealed.get(id), undefined);
        }
      });
      // Every card is somewhere.
      const all = s.players.reduce((a, p) => a + p.deck.length + p.hand.length + p.discard.length, 0) + s.played.filter((c) => c.from === s.turn).length + s.lane.filter((w) => w.loot).length;
      const taken = s.log.filter((e) => /^It (takes|has) /.test(e.text)).length;
      const lost = s.log.filter((e) => /^It takes /.test(e.text)).length;
      const inHands = 10 * seats + s.log.filter((e) => / buy\|s /.test(e.text)).length + s.log.filter((e) => /back from it/.test(e.text)).length - s.burnt.length - lost;
      assert.equal(all - s.lane.filter((w) => w.loot).length, inHands, `${taken} taken`);
      step(table, tokens, rnd, 4);
    }
    const s = table.store?.game as State;
    ends[s.over as 'won' | 'lost']++;
    assert.deepEqual(table.store?.outcome?.winners, s.over === 'won' ? tokens.map((_, i) => i) : []);
    assert.deepEqual(replay(game, table.record() as never).game, s);
  }
  assert.ok(ends.won >= 3 && ends.lost >= 3, JSON.stringify(ends));
  assert.ok(checked > 10_000 && secretsTold > 500, `${checked} lines, ${secretsTold} of them private`);
});

test('a night is made of three parts and one fox, the parts one after the other', () => {
  const foxes = new Set<string>();
  const seen: string[][] = [];
  for (const night of Object.keys(NIGHTS) as (keyof typeof NIGHTS)[]) {
    for (let seats = 1; seats <= 5; seats++) {
      for (let k = 0; k < 20; k++) {
        const table = new Table(lamplight(night, (w) => (seen.push(w), w)), { seats });
        for (let i = 0; i < seats; i++) table.join(`p${i}`);
        if (table.phase === 'waiting') table.act(table.save().seats[0].token, 'tapis.start', null);
        table.close();
        const woods = seen.pop() as string[];
        assert.equal(woods.length, woodsSize(seats, night), 'there are enough shapes');
        const parts = woods.map((n) => SHAPES[n].part);
        assert.equal(parts.filter((p) => p === 'fox').length, 1);
        foxes.add(woods[parts.indexOf('fox')]);
        const rest = parts.filter((p) => p !== 'fox').map((p) => ['early', 'late', 'deep'].indexOf(p));
        assert.deepEqual(rest, [...rest].sort());
      }
    }
  }
  assert.equal(foxes.size, 7);
  // A starting deck holds 4 push, and what comes first can be driven off with it.
  const push = Object.values(TOOLS).filter((t) => !t.cost).reduce((n, t) => n + t.copies * t.push, 0);
  for (const x of Object.values(SHAPES)) if (x.part === 'early' || x.part === 'fox') assert.ok(x.strength <= push / 2, x.title);
});

test('a question says what happens if nobody answers, how long is left, and nothing about the cards', () => {
  const g = start(3, ['gust', 'moth', 'badger'], ['hand', 'spark', 'spark', 'spark', 'spark', 'stick', 'spark', 'spark', 'stick', 'stick']);
  const seat = g.s().turn;
  g.playAll(seat);
  g.go(seat, 'uncover', g.s().lane[0].id);
  g.clock.advance(25_000);
  const late = new ViewTracker();
  g.table.watch('', (u) => late.apply(u));
  const scene = late.view.global as unknown as TableScene;
  assert.equal(scene.otherwise, 'discard');
  assert.equal(late.view.local, null);
  assert.equal((late.view.deadlines.find((d) => d.id === 'question') as { at: number }).at - late.view.now, 35_000);
  for (const p of g.s().players) for (const id of p.hand) assert.ok(!JSON.stringify(scene).includes(`"${id}"`), 'a card in hand is named');
  const asked = scene.waiting[0];
  assert.deepEqual((g.views[asked].local as unknown as HandScene).questions[0].fallback, [0]);
  g.clock.advance(35_000);
  assert.equal((late.view.global as unknown as TableScene).otherwise, null);
});

test('the night is chosen in the lobby, and the host names the one it starts with', () => {
  const table = new Table(lamplight('dark'), { seats: 5, clock: new Clock() });
  const a = table.join('Ann').token;
  const night = () => (table.act(a, 'tapis.start', null), (table.store?.game as State));
  assert.deepEqual([night().night, night().hearth], ['dark', NIGHTS.dark.hearth]);
  const s = night();
  s.over = 'lost';
  assert.ok(table.act(a, 'end', null).accepted);
  assert.ok(table.act(a, 'tapis.lobby', null).accepted);
  assert.ok(table.act(a, 'tapis.option', { id: 'night', value: 'moonless' }).accepted);
  assert.deepEqual([night().night, night().hearth, night().woods.length], ['moonless', NIGHTS.moonless.hearth, woodsSize(1, 'moonless') - 1]);
});
