import assert from 'node:assert/strict';
import { test } from 'node:test';
import { replay, Table, type Update, ViewTracker } from '@tapisvert/tapis';
import { SHAPES, TOOLS } from '../src/cards.ts';
import { type HandScene, lamplight, NIGHTS, type State, type TableScene, woodsSize } from '../src/game.ts';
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

function start(seats: number, woods: string[], deck?: string[]) {
  const clock = new Clock();
  const game = rigged(seats, woods, deck);
  let i = 0;
  const table = new Table(game, { seats, clock, entropy: (n) => (i++).toString(16).padStart(n * 2, '0') });
  const tokens = Array.from({ length: seats }, (_, k) => table.join(`p${k}`).token);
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
  return { clock, table, s, act, go, views, playAll, ask, answer, holding, secret };
}

test('a shape walks up unknown, and does its harm at the door', () => {
  const g = start(2, ['fox', 'moth', 'moth', 'moth', 'moth', 'moth']);
  assert.deepEqual(g.s().lane.map((w) => [w.step, w.face]), [[5, null]]);
  for (let k = 0; k < 4; k++) g.go(k % 2, 'end');
  assert.equal(g.s().lane[0].step, 1);
  assert.equal(g.s().hearth, NIGHTS.calm.hearth);
  g.go(0, 'end');
  assert.equal(g.s().hearth, NIGHTS.calm.hearth - 2);
  assert.equal(g.s().lane.length, 5);
  assert.match(g.s().news[0], /Fox gets in/);
});

test('light: one looks alone, two uncover for everybody; push drives off what is uncovered', () => {
  const g = start(2, ['moth', 'fox'], ['spark', 'spark', 'spark', 'stick', 'stick', 'spark', 'spark', 'spark', 'spark', 'spark']);
  const id = g.s().lane[0].id;
  assert.match(g.act(0, 'look', id).error as string, /takes 1 light/);
  g.playAll(0);
  assert.match(g.act(0, 'push', id).error as string, /nobody knows/);
  g.go(0, 'look', id);
  assert.equal(g.views[0].revealed.get(id), 'moth');
  assert.equal(g.views[1].revealed.get(id), undefined);
  g.go(0, 'uncover', id);
  assert.equal((g.views[1].global as unknown as TableScene).lane[0].face, 'moth');
  g.go(0, 'push', id);
  assert.equal(g.s().lane.length, 0);
  assert.equal(g.s().push, 1);
});

test('an uncovered gust makes everybody choose at once, and nobody else can act meanwhile', () => {
  const g = start(3, ['gust']);
  const id = g.s().lane[0].id;
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'uncover', id);
  assert.deepEqual((g.views[2].global as unknown as TableScene).waiting, [0, 1, 2]);
  assert.match(g.act(0, 'end').error as string, /still has to choose/);
  assert.equal(g.ask(1)[0].options.length, 5);
  g.answer(1, 0);
  assert.equal(g.s().players[1].hand.length, 5, 'nothing happens before the last has chosen');
  g.answer(0, 2);
  g.answer(2, 4);
  assert.deepEqual(g.s().players.map((p) => p.hand.length), [2, 4, 4]);
  assert.deepEqual(g.s().players.map((p) => p.discard.length), [1, 1, 1]);
  assert.equal(g.s().lane.length, 0);
});

test('lending: only the two of them see the card, it counts for the borrower, and the lender draws', () => {
  const g = start(3, ['moth'], ['hand', 'spark', 'spark', 'stick', 'stick', 'spark', 'spark', 'spark', 'spark', 'stick']);
  assert.match(g.act(1, 'lend', g.holding(1, 'spark')).error as string, /cannot be lent/);
  assert.match(g.act(0, 'lend', g.holding(0, 'hand')).error as string, /your own turn/);
  const card = g.holding(1, 'hand');
  g.go(1, 'lend', card);
  assert.match(g.act(1, 'lend', card).error as string, /already offering/);
  assert.equal(g.views[0].revealed.get(card), 'hand');
  assert.equal(g.views[2].revealed.get(card), undefined);
  assert.equal(g.ask(0)[0].optional, true);
  g.go(0, 'play', g.holding(0, 'spark'));
  assert.equal(g.s().light, 1, 'an offer holds nothing up');
  g.answer(0, 0);
  assert.equal(g.s().push, 1);
  assert.deepEqual(g.s().played.at(-1), { name: 'hand', from: 1 });
  assert.equal(g.s().players[1].hand.length, 5, 'and draws another');
  assert.deepEqual(g.s().players[1].discard, ['hand'], 'the card stays with its owner');
  assert.match(g.act(1, 'lend', g.s().players[1].hand[0]).error as string, /already helped/);
  // An offer dies with the turn.
  g.go(2, 'lend', g.holding(2, 'hand'));
  g.go(0, 'end');
  assert.deepEqual(g.ask(0), []);
});

test('an offer can be taken in the middle of a question', () => {
  const g = start(2, ['gust'], ['hand', 'spark', 'spark', 'stick', 'stick', 'spark', 'spark', 'spark', 'spark', 'stick']);
  g.go(1, 'lend', g.holding(1, 'hand'));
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
  const g = start(1, ['fox', 'baker', 'moth', 'moth', 'moth', 'moth', 'moth']);
  for (let k = 0; k < 4; k++) g.go(0, 'end');
  const s = g.s();
  s.lane[1].step = 1;
  s.hearth = 1;
  g.go(0, 'end');
  assert.equal(g.s().over, 'lost');
  assert.equal(g.s().hearth, 0);
  assert.match(g.s().news.at(-1) as string, /Fox gets in/);
});

test('an offer is void once its card is gone, and a pile that was reshuffled is asked about again', () => {
  const g = start(2, ['gust', 'child'], ['hand', 'spark', 'spark', 'spark', 'spark']);
  const card = g.holding(1, 'hand');
  g.go(1, 'lend', card);
  for (let i = 0; i < 4; i++) g.go(0, 'play', g.holding(0, 'spark'));
  g.go(0, 'uncover', g.s().lane[0].id);
  g.go(1, 'answer', { id: g.ask(1)[0].id, picks: [0] });
  g.go(0, 'answer', { id: g.ask(0).find((q) => q.kind === 'discard')?.id, picks: [0] });
  assert.equal(g.ask(0).filter((q) => q.kind === 'offer').length, 0);
  g.go(0, 'end');
  // Seat 1 lets the child in, seat 0 may burn a card from its discard. While
  // it thinks, it lends one, and drawing for that reshuffles the pile.
  const p = g.s().players[0];
  p.discard.push('stick');
  g.playAll(1);
  g.go(1, 'uncover', g.s().lane.find((w) => g.secret(w.id) === 'child')?.id);
  g.answer(1, 0);
  const q = g.ask(0)[0];
  const at = q.options.findIndex((o) => (o as { discard?: string }).discard === 'stick');
  if (at < 0) return assert.fail('the pile is among the choices');
  g.s().players[0].discard = [];
  g.go(0, 'answer', { id: q.id, picks: [at] });
  assert.equal(g.ask(0)[0].kind, 'burn', 'asked again');
  assert.notEqual(g.ask(0)[0].id, q.id);
});

test('a wisp makes everybody lose track of what they looked at', () => {
  const g = start(1, ['moth', 'fox', 'wisp', 'crow'], ['spark', 'spark', 'spark', 'spark', 'spark', 'spark', 'stick', 'stick', 'stick', 'hand']);
  g.playAll(0);
  g.go(0, 'look', g.s().lane[0].id);
  g.go(0, 'end');
  g.go(0, 'end');
  g.playAll(0);
  const wisp = g.s().lane.find((w) => g.secret(w.id) === 'wisp');
  const before = g.s().lane.map((w) => w.id);
  g.go(0, 'uncover', wisp?.id);
  const foggy = g.s().lane.filter((w) => !w.face);
  assert.equal(foggy.length, 2);
  for (const w of foggy) {
    assert.ok(!before.includes(w.id));
    assert.equal(g.views[0].revealed.get(w.id), undefined);
  }
  assert.deepEqual(foggy.map((w) => g.secret(w.id)).sort(), ['fox', 'moth']);
});

test('a hound and a child ask one player after another', () => {
  const deck = ['spark', 'spark', 'spark', 'spark', 'stick', 'spark', 'spark', 'stick', 'stick', 'hand'];
  const g = start(2, ['hound', 'child'], deck);
  g.playAll(0);
  g.go(0, 'uncover', g.s().lane[0].id);
  assert.equal(g.ask(0)[0].kind, 'hound');
  g.answer(0, 1);
  assert.deepEqual(g.ask(1).map((q) => q.kind), ['discard'], 'seat 0 has nothing left to discard');
  g.answer(1, 0);
  g.go(0, 'end');
  const child = g.s().lane.find((w) => g.secret(w.id) === 'child');
  g.playAll(1);
  g.go(1, 'uncover', child?.id);
  g.answer(1, 0); // seat 0 may burn
  assert.deepEqual([g.ask(0)[0].kind, g.ask(1).length], ['burn', 0]);
  const cards = (seat: number) => g.s().players[seat].deck.length + g.s().players[seat].hand.length + g.s().players[seat].discard.length;
  const before = cards(0);
  g.go(0, 'answer', { id: g.ask(0)[0].id, picks: [] });
  assert.equal(cards(0), before, 'burning is optional');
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
  g.go(1, 'skip');
  assert.equal(g.s().turn, 1);
  assert.equal(g.s().slow, false);
});

test('whole games: nothing leaks, no card is lost, and the record replays', () => {
  let seed = 20;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const ends = { won: 0, lost: 0 };
  for (let n = 0; n < 30; n++) {
    const seats = 1 + (n % 5);
    const night = (['calm', 'dark', 'moonless'] as const)[n % 3];
    const game = lamplight(night);
    const entropy = (bytes: number) => Array.from({ length: bytes }, () => rnd(256).toString(16).padStart(2, '0')).join('');
    const table = new Table(game, { seats, clock: new Clock(), entropy });
    const tokens = Array.from({ length: seats }, (_, k) => table.join(`p${k}`).token);
    const spectator = new ViewTracker();
    table.watch('', (u) => void spectator.apply(u));
    const players = tokens.map((t) => {
      const v = new ViewTracker();
      table.watch(t, (u) => void v.apply(u));
      return v;
    });
    let bought = 0;
    let burnt = 0;
    for (let k = 0; table.phase === 'playing'; k++) {
      assert.ok(k < 9000, 'the game ends');
      const s = table.store?.game as State;
      const secrets = table.store?.secrets as Record<string, { shown: number[]; revealed: boolean; value: string }>;
      // The state itself holds ids for everything that is hidden.
      for (const w of [...s.woods.map((id) => ({ id, face: null })), ...s.lane]) {
        assert.ok(w.face || !secrets[w.id].revealed);
        if (!w.face) assert.equal(spectator.view.revealed.get(w.id), undefined);
      }
      for (const id of s.woods) assert.deepEqual(secrets[id].shown, [], 'nobody has seen what is still in the woods');
      s.players.forEach((p, seat) => {
        for (const id of p.deck) assert.deepEqual(secrets[id].shown, [], 'nor what they will draw');
        for (const id of p.hand) {
          assert.equal(players[seat].view.revealed.get(id), secrets[id].value);
          assert.equal(spectator.view.revealed.get(id), undefined);
        }
      });
      // Every card is somewhere.
      const all = s.players.reduce((a, p) => a + p.deck.length + p.hand.length + p.discard.length, 0) + s.played.filter((c) => c.from === s.turn).length;
      assert.ok(all <= 10 * seats + bought && all >= 10 * seats + bought - burnt, `${all} cards, ${bought} bought, ${burnt} burnt`);
      const market = s.supply.length;
      const asked = s.flow.questions.some((q) => q.kind === 'burn');
      step(table, tokens, rnd, 20);
      const t = table.store?.game as State;
      if (t.supply.length < market) bought += market - t.supply.length;
      if (asked && !t.flow.questions.some((q) => q.kind === 'burn')) burnt++;
    }
    const s = table.store?.game as State;
    ends[s.over as 'won' | 'lost']++;
    assert.deepEqual(table.store?.outcome?.winners, s.over === 'won' ? tokens.map((_, i) => i) : []);
    assert.deepEqual(replay(game, table.record() as never).game, s);
  }
  assert.ok(ends.won >= 5 && ends.lost >= 5, JSON.stringify(ends));
});

test('there are enough shapes for a full table on the darkest night', () => {
  const shapes = Object.values(SHAPES).reduce((n, x) => n + x.copies, 0);
  assert.ok(shapes >= woodsSize(5, 'moonless'), `${shapes} shapes`);
  assert.equal(Object.values(TOOLS).filter((t) => !t.cost).reduce((n, t) => n + t.copies, 0), 10);
});
