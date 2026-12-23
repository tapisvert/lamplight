import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng, type RngState, Table, ViewTracker } from '@tapisvert/tapis';
import habits from '../lab/habits.ts';
import { openNight } from '../lab/night.ts';
import { dealShapes, type Rnd, seeded, Sim } from '../lab/sim.ts';
import { SHAPES } from '../src/cards.ts';
import { lamplight, type Night, type State, type TableScene } from '../src/game.ts';

const NIGHTS: Night[] = ['calm', 'dark', 'moonless'];

// Walks nights with a player who mostly has habits and now and then does
// something odd, so that all sorts of positions come up.
function* positions(nights: number, from = 0) {
  for (let n = 0; n < nights; n++) {
    const g = openNight(NIGHTS[n % 3], from + n);
    const rnd = seeded(`walk ${from + n}`);
    while (g.view.phase === 'playing') {
      yield { ...g, rnd };
      const sim = Sim.deal(g.view, rnd);
      const all = sim.moves().filter((m) => m.action !== 'end');
      g.play(all.length && rnd(4) === 0 ? all[rnd(all.length)] : habits(g.view, rnd));
    }
    g.table.close();
  }
}

const names = (s: Sim, ids: string[]) => ids.map((id) => s.face(id));

test('a deal agrees with everything the player has seen, and every move in it is allowed at the table', () => {
  let looked = 0;
  for (const { table, view, rnd, state } of positions(12)) {
    const g = view.global as unknown as TableScene;
    const real = state();
    const face = (id: string) => table.store?.secrets[id].value as string;
    const sim = Sim.deal(view, rnd);
    const s = sim.state;
    assert.deepEqual([s.light, s.push, s.hearth, s.turns, s.woods.length, s.supply.length], [real.light, real.push, real.hearth, real.turns, real.woods.length, real.supply.length]);
    assert.deepEqual(names(sim, s.players[0].hand), real.players[0].hand.map(face));
    // The deck and the market pile hold what they really hold, in some order.
    assert.deepEqual(names(sim, s.players[0].deck).sort(), real.players[0].deck.map(face).sort());
    assert.deepEqual(names(sim, s.supply).sort(), real.supply.map(face).sort());
    s.lane.forEach((w, i) => {
      if (g.lane[i].face) assert.equal(sim.face(w.id), g.lane[i].face);
      else if (w.seen.length) {
        looked++;
        const told = face(real.looks[w.id][0]);
        assert.ok(sim.face(w.id) === told || (sim.face(w.id) === 'liar' && s.lie === told));
      }
    });
    // No shape more often than there are cards of it, and one fox at the most.
    const all = [...names(sim, s.woods), ...s.lane.map((w) => sim.face(w.id)), ...s.gone.map((x) => x.face)];
    for (const n of new Set(all)) assert.ok(all.filter((x) => x === n).length <= SHAPES[n].copies, n);
    assert.equal(all.filter((n) => SHAPES[n].part === 'fox').length, 1);
    // The table takes any of the moves. Asked on a copy of it.
    const moves = sim.moves();
    const m = moves[rnd(moves.length)];
    const copy = Table.restore(lamplight(g.night), table.save());
    const { token } = table.save().seats[0];
    const r = copy.act(token, m.action, m.args);
    copy.close();
    assert.ok(r.accepted, `${sim.words(m)}: ${r.error}`);
  }
  assert.ok(looked > 200, `${looked} looks`);
});

test('the deal knows nothing the player does not: other hidden cards, same deals', () => {
  let changed = 0;
  let count = 0;
  for (const { table, view, rnd, state } of positions(6, 100)) {
    if (rnd(4)) continue;
    // The same table with everything hidden mixed up behind the player's back.
    const saved = table.save();
    const store = saved.store as unknown as { game: State; secrets: Record<string, { value: string }> };
    const s = store.game;
    const swap = (ids: string[], r: Rnd) => {
      const values = ids.map((id) => store.secrets[id].value);
      ids.forEach((id, i) => (store.secrets[id].value = values[(i + 1 + r(ids.length)) % ids.length]));
    };
    swap(s.players[0].deck, () => 0);
    swap(s.supply, () => 0);
    swap([...s.woods, ...s.lane.filter((w) => !w.face && !w.seen.length).map((w) => w.id)], () => 0);
    const other = Table.restore(lamplight(s.night), saved);
    const tracker = new ViewTracker();
    // A page that has just been opened knows what one that was there all along
    // knows, but for the cards that are gone.
    other.watch(saved.seats[0].token, (u) => void tracker.apply(u));
    const seed = rnd(1e9);
    const [a, b] = [view, tracker.view].map((v) => {
      const sim = Sim.deal(v, seeded(seed));
      return [names(sim, sim.state.players[0].deck), names(sim, sim.state.supply), names(sim, sim.state.woods), sim.state.lane.map((w) => sim.face(w.id)), sim.state.lie];
    });
    assert.deepEqual(a, b);
    other.close();
    count++;
    const real = state();
    if (real.woods.some((id) => table.store?.secrets[id].value !== store.secrets[id].value)) changed++;
  }
  assert.ok(count > 100 && changed > 80, `${count} positions, ${changed} with other woods`);
});

test('the deals are as likely as what is really there', () => {
  // For a shape in the fog, how often do the deals say it is the fox, or one of
  // the deep ones, and how often is it? Sorted into bins by what they say.
  const bins = new Map<string, { said: number; was: number; n: number }>();
  const rate = (what: string, said: number, was: boolean) => {
    const key = `${what} ${Math.min(4, Math.floor(said * 5))}`;
    const b = bins.get(key) ?? { said: 0, was: 0, n: 0 };
    bins.set(key, { said: b.said + said, was: b.was + (was ? 1 : 0), n: b.n + 1 });
  };
  const DEALS = 40;
  for (const { table, view, rnd, state } of positions(90, 1000)) {
    if (rnd(12)) continue;
    const real = state();
    const foggy = real.lane.flatMap((w, i) => (w.face ? [] : [i]));
    if (!foggy.length) continue;
    const i = foggy[rnd(foggy.length)];
    const deals = Array.from({ length: DEALS }, () => {
      const sim = Sim.deal(view, rnd);
      return { here: SHAPES[sim.face(sim.state.lane[i].id)].part, next: sim.state.woods.length ? SHAPES[sim.face(sim.state.woods[0])].part : null };
    });
    const part = (id: string) => SHAPES[table.store?.secrets[id].value as string].part;
    for (const p of ['fox', 'deep', 'early']) {
      rate(`here ${p}`, deals.filter((d) => d.here === p).length / DEALS, part(real.lane[i].id) === p);
      if (real.woods.length) rate(`next ${p}`, deals.filter((d) => d.next === p).length / DEALS, part(real.woods[0]) === p);
    }
  }
  for (const [key, b] of bins) {
    if (b.n < 60) continue;
    const [said, was] = [b.said / b.n, b.was / b.n];
    // Positions of one night hang together, so the margin is a wide one.
    const margin = 0.03 + 5 * Math.sqrt((said * (1 - said) + 0.02) / b.n);
    assert.ok(Math.abs(said - was) < margin, `${key}: said ${said.toFixed(3)}, was ${was.toFixed(3)}, ${b.n} times`);
  }
  assert.ok(bins.size > 8);
});

test('two wisps leave few ways to have come out of the woods, and one is always found', () => {
  // Moonless, 20 of 21 are out. The moths and the magpie are the 2nd to the
  // 4th, the shade and the storm the 11th and the 12th.
  const first = [3, 4, 6, 8];
  const both = [...first, 9, 10, 11, 12];
  const gone = (['baker 1', 'boar 5', 'wisp 7', 'moth 2', 'hound 14', 'hound 13'].map((x) => [x.split(' ')[0], [Number(x.split(' ')[1])]]) as [string, number[]][])
    .concat(['moth', 'echo', 'wisp'].map((f) => [f, first]), ['magpie', 'echo', 'storm', 'shade', 'echo'].map((f) => [f, both]))
    .map(([face, came]) => ({ id: '', face, how: 'driven', came }));
  const lane = ['bear', null, null, null, null, null].map((face, i) => ({ id: `w${i}`, face, came: [15 + i] }));
  const g = { night: 'moonless', out: 20, woods: 1, gone, ran: [], lane } as unknown as TableScene;
  const rnd = seeded('two wisps');
  for (let i = 0; i < 2000; i++) {
    const { lane: faces, woods } = dealShapes(g, { w1: 'wolf', w2: 'sitter', w4: 'shade' }, rnd);
    assert.deepEqual([faces[0], faces[1], faces[2], faces[4]], ['bear', 'wolf', 'sitter', 'shade']);
    for (const n of [faces[3], faces[5], ...woods]) assert.equal(SHAPES[n].part, 'deep');
  }
});

test('with the real cards and the real luck, a simulated game goes like the one at the table', () => {
  for (let n = 0; n < 9; n++) {
    const g = openNight(NIGHTS[n % 3], 500 + n);
    const rnd = seeded(`same ${n}`);
    const store = structuredClone(g.table.store) as unknown as { game: State; rng: RngState; secrets: Record<string, { value: string }> };
    const luck = new Rng(store.rng);
    const sim = new Sim(store.game, new Map(Object.entries(store.secrets).map(([id, x]) => [id, x.value])), (k) => luck.int(k));
    // Cards made later have other ids on the two sides, but the same places.
    const real = () => g.state();
    const there = (id: string) => {
      const [a, b] = [sim.state, real()];
      const at = (x: { id: string }[]) => x.findIndex((c) => c.id === id);
      if (a.players[0].hand.includes(id)) return b.players[0].hand[a.players[0].hand.indexOf(id)];
      return at(a.lane) >= 0 ? b.lane[at(a.lane)].id : at(a.played) >= 0 ? b.played[at(a.played)].id : id;
    };
    while (!sim.over) {
      const moves = sim.moves();
      const m = moves[rnd(moves.length)];
      const args = typeof m.args === 'string' ? there(m.args) : m.action === 'feed' ? Object.fromEntries(Object.entries(m.args as object).map(([k, v]) => [k, there(v as string)])) : m.args;
      g.play({ action: m.action, args });
      const words = sim.words(m);
      sim.play(m);
      const secret = (id: string) => g.table.store?.secrets[id].value as string;
      const look = (s: State, face: (id: string) => string) => ({
        pots: [s.light, s.push, s.hearth, s.turns, s.over],
        lane: s.lane.map((w) => [face(w.id), w.step, w.push, w.sits, w.bitten, w.loot, w.seen.length, w.came]),
        piles: [s.players[0].hand, s.players[0].deck, s.woods, s.supply].map((l) => l.map(face)),
        rest: [s.players[0].discard, s.market, s.burnt, s.gone.map((x) => x.face), s.flow.questions.map((q) => [q.kind, q.options.length])],
      });
      assert.deepEqual(look(sim.state, (id) => sim.face(id)), look(real(), secret), words);
    }
    assert.equal(g.view.phase, 'finished');
    g.table.close();
  }
});

test('copies do not touch each other', () => {
  for (const { view, rnd } of positions(3, 300)) {
    if (rnd(5)) continue;
    const sim = Sim.deal(view, rnd);
    const before = JSON.stringify(sim.state);
    for (let k = 0; k < 3; k++) {
      const one = sim.copy();
      while (!one.over) {
        const m = one.moves();
        one.play(m[rnd(m.length)]);
      }
    }
    assert.equal(JSON.stringify(sim.state), before);
  }
});
