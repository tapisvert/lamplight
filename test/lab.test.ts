import assert from 'node:assert/strict';
import { test } from 'node:test';
import habits from '../lab/habits.ts';
import { playNight } from '../lab/night.ts';
import { rate, versus } from '../lab/nights.ts';
import { draw } from '../lab/spread.ts';

test('a night with a number is always the same night', () => {
  const [a, b, c] = [7, 7, 8].map((seed) => {
    const { ms: _, ...r } = playNight(habits, 'dark', seed);
    return r;
  });
  assert.deepEqual(a, b);
  assert.notDeepEqual({ ...a, seed: 0 }, { ...c, seed: 0 });
});

test('rates come with an honest error', () => {
  assert.equal(rate(50, 100).rate, 0.5);
  assert.ok(Math.abs(rate(500, 1000).error - 0.031) < 0.001);
  assert.ok(rate(20, 20).error > 0.05, 'twenty wins in twenty nights prove little');
  // Two bots that win and lose the same nights do not differ, whatever they win.
  const nights = Array.from({ length: 100 }, (_, i) => i % 3 > 0);
  assert.deepEqual(versus(nights, nights), { gain: 0, error: 0 });
  const better = nights.map((w, i) => w || i < 30);
  const { gain, error } = versus(better, nights);
  assert.ok(Math.abs(gain - 0.1) < 1e-9 && error > 0.05 && error < 0.07, `${gain} ${error}`);
});

test('the picture of a search counts every game and marks the move chosen', () => {
  const games = Array.from({ length: 900 }, (_, i) => ({ move: i % 9 < 6 ? 'push <Bear> at 2' : 'end the turn', score: (i % 5) / 4 }));
  const svg = draw('a "test"', games, 'push <Bear> at 2');
  assert.match(svg, />push &#60;Bear&#62; at 2 {2}600</);
  assert.match(svg, />end the turn {2}300</);
  assert.equal(svg.match(/stroke-width="4"/g)?.length, 2);
  assert.ok(!/NaN|undefined/.test(svg));
});
