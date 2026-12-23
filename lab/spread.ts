import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import type { View } from '@tapisvert/tapis';
import type { Night, TableScene } from '../src/game.ts';
import habits from './habits.ts';
import { openNight } from './night.ts';
import { type Move, type Rnd, seeded, Sim } from './sim.ts';

const HELP = `Draws how a search spreads its games over the moves of one position.

  node lab/spread.ts my-search.ts --seed 3 --after 40 --games 5000

  --night A     default calm
  --seed N      which night, default 1
  --after N     moves that today's bot plays first, default 30
  --games N     games to simulate, default 2000
  --out FILE    default spread.svg

The module exports search(view, rnd, games, seen). It calls seen(move, score)
after each game it has played out, with the move it began with at this position
and what the game was worth, and returns the move it chooses.`;

export type Search = (view: View, rnd: Rnd, games: number, seen: (move: Move, score: number) => void) => Move;

// One game: which move it began with, and what came of it.
export interface Seen {
  move: string;
  score: number;
}

const W = 1160;
const H = 560;
const PANEL = { w: 400, h: 410, top: 96 };
const COLOURS = ['#f2c14e', '#7fb4e8', '#e2703a', '#8fd6a4', '#d48fd6', '#e8e6d9', '#c0504d', '#5fb3b3', '#a8a05a', '#8c8ff0', '#d9a78b', '#6f9c5a'];
const xml = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const nice = (n: number) => {
  const p = 10 ** Math.floor(Math.log10(Math.max(n, 1e-9)));
  return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= n) as number;
};

// Two pictures of one search, side by side, both along the number of games
// played: how many each move got, and what the games with it were worth on
// average, with a band of one standard error.
export function draw(title: string, games: Seen[], chosen: string): string {
  const total = games.length;
  const points = Array.from({ length: 121 }, (_, i) => Math.round((i / 120) * total));
  const now = new Map<string, { n: number; sum: number; squares: number }>();
  const lines = new Map<string, { at: number; n: number; mean: number; error: number }[]>();
  let done = 0;
  for (const at of points) {
    for (; done < at; done++) {
      const g = games[done];
      const m = now.get(g.move) ?? { n: 0, sum: 0, squares: 0 };
      now.set(g.move, { n: m.n + 1, sum: m.sum + g.score, squares: m.squares + g.score ** 2 });
    }
    for (const [move, m] of now) {
      const mean = m.sum / m.n;
      const error = m.n > 1 ? Math.sqrt(Math.max(0, m.squares / m.n - mean ** 2) / (m.n - 1)) : 0;
      lines.set(move, [...(lines.get(move) ?? []), { at, n: m.n, mean, error }]);
    }
  }
  const last = (m: string) => lines.get(m)?.at(-1) as { n: number; mean: number };
  const moves = [...lines.keys()].sort((a, b) => last(b).n - last(a).n || last(b).mean - last(a).mean);
  const most = nice(Math.max(1, ...moves.map((m) => last(m).n)));
  const scores = [...lines.values()].flat().filter((p) => p.at > total / 20);
  // The scale of the second picture is that of what is in it, or close moves
  // could not be told apart.
  const [bottom, top] = [Math.min(...scores.map((p) => p.mean - p.error)), Math.max(...scores.map((p) => p.mean + p.error))];
  const room = Math.max(0.01, (top - bottom) * 0.05);
  const [low, high] = [bottom - room, top + room];
  const colour = (m: string) => COLOURS[moves.indexOf(m) % COLOURS.length];

  const out: string[] = [];
  const text = (x: number, y: number, s: string, o = '') => out.push(`<text x="${x}" y="${y}" ${o}>${xml(s)}</text>`);
  const panel = (left: number, heading: string, from: number, to: number, label: (v: number) => string) => {
    const x = (at: number) => left + (at / total) * PANEL.w;
    const y = (v: number) => PANEL.top + PANEL.h - ((Math.min(Math.max(v, from), to) - from) / (to - from)) * PANEL.h;
    text(left, PANEL.top - 14, heading, 'font-weight="700"');
    for (let i = 0; i <= 4; i++) {
      const v = from + ((to - from) * i) / 4;
      out.push(`<line x1="${left}" x2="${left + PANEL.w}" y1="${y(v)}" y2="${y(v)}" stroke="#2b6446"/>`);
      text(left - 8, y(v) + 4, label(v), 'text-anchor="end" fill="#b9cbbf"');
      text(x((total * i) / 4), PANEL.top + PANEL.h + 20, String(Math.round((total * i) / 4)), 'text-anchor="middle" fill="#b9cbbf"');
    }
    return { x, y };
  };
  const path = (l: [number, number][]) => l.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

  const a = panel(60, 'Games given to each move', 0, most, (v) => String(Math.round(v)));
  const b = panel(530, 'What they were worth on average', low, high, (v) => v.toFixed(3));
  for (const m of [...moves].reverse()) {
    const l = lines.get(m) as { at: number; n: number; mean: number; error: number }[];
    const wide = m === chosen ? 4 : 2;
    out.push(`<path d="${path([...l.map((p): [number, number] => [b.x(p.at), b.y(p.mean + p.error)]), ...l.toReversed().map((p): [number, number] => [b.x(p.at), b.y(p.mean - p.error)])])}Z" fill="${colour(m)}" opacity=".13"/>`);
    out.push(`<path d="${path(l.map((p) => [b.x(p.at), b.y(p.mean)]))}" fill="none" stroke="${colour(m)}" stroke-width="${wide}"/>`);
    out.push(`<path d="${path([[a.x(0), a.y(0)], ...l.map((p): [number, number] => [a.x(p.at), a.y(p.n)])])}" fill="none" stroke="${colour(m)}" stroke-width="${wide}"/>`);
  }
  text(60, 34, title, 'font-size="19" font-weight="700"');
  text(60, 53, `${total} games, ${moves.length} moves. Thick: the move chosen.`, 'fill="#b9cbbf"');
  moves.slice(0, 21).forEach((m, i) => {
    const y = PANEL.top + 6 + i * 20;
    out.push(`<rect x="950" y="${y - 9}" width="12" height="12" rx="3" fill="${colour(m)}"/>`);
    text(968, y + 2, `${m}  ${last(m).n}`, m === chosen ? 'font-weight="700"' : '');
  });
  if (moves.length > 21) text(968, PANEL.top + 8 + 21 * 20, `and ${moves.length - 21} more`, 'fill="#b9cbbf"');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui, sans-serif" font-size="13" fill="#f1efe4"><rect width="${W}" height="${H}" fill="#123524"/>${out.join('\n')}</svg>\n`;
}

async function main(): Promise<void> {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      night: { type: 'string', default: 'calm' },
      seed: { type: 'string', default: '1' },
      after: { type: 'string', default: '30' },
      games: { type: 'string', default: '2000' },
      out: { type: 'string', default: 'spread.svg' },
      help: { type: 'boolean', default: false },
    },
  });
  if (v.help || positionals.length !== 1) return console.log(HELP);
  const { search } = (await import(pathToFileURL(resolve(positionals[0])).href)) as { search: Search };
  if (!search) throw new Error(`${positionals[0]} exports no search()`);
  const g = openNight(v.night as Night, Number(v.seed));
  const rnd = seeded(`spread ${v.seed}`);
  for (let i = 0; i < Number(v.after) && g.view.phase === 'playing'; i++) g.play(habits(g.view, rnd));
  if (g.view.phase !== 'playing') throw new Error('the night is over before that');
  const words = Sim.deal(g.view, rnd);
  const seen: Seen[] = [];
  const chosen = words.words(search(g.view, rnd, Number(v.games), (m, score) => void seen.push({ move: words.words(m), score })));
  if (!seen.length) throw new Error('search() never called seen()');
  const s = g.view.global as unknown as TableScene;
  const title = `${v.night} night ${v.seed}, turn ${g.state().turns}: ${s.light} light, ${s.push} push, hearth ${s.hearth}`;
  writeFileSync(v.out, draw(title, seen, chosen));
  console.log(`${title}\n${s.lane.map((w) => `  ${words.words({ action: '-', args: w.id })}`).join('\n')}\nchosen: ${chosen}\n${v.out}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main().catch((e: Error) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
