import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { type Night, NIGHTS } from '../src/game.ts';
import { type Bot, playNight, type Result } from './night.ts';

const HELP = `Plays numbered nights with a bot, one player, and counts.

  node lab/nights.ts lab/habits.ts
  node lab/nights.ts my-bot.ts --against lab/habits.ts --nights 200

  --nights N       how many of each kind, default 400
  --night A,B      which kinds, default calm,moonless
  --against FILE   a second bot on the same nights
  --from N         number of the first night, default 0
  --jobs N         processors to use, default 2

A bot is a module whose default export takes (view, rnd) and returns a move.
The +- is where the true rate lies 19 times out of 20.`;

interface Job {
  bot: string;
  night: Night;
  from: number;
  step: number;
  to: number;
}

// The error of a mean, at 95 %. With a rate of 0 or 1 it would come out as
// nothing, so two wins and two losses are added first (Agresti and Coull).
export function rate(wins: number, n: number): { rate: number; error: number } {
  const p = (wins + 2) / (n + 4);
  return { rate: wins / n, error: 1.96 * Math.sqrt((p * (1 - p)) / (n + 4)) };
}

// How much better `a` does than `b` on the same nights. Luck that both share
// drops out, so this is sharper than comparing the two rates.
export function versus(a: boolean[], b: boolean[]): { gain: number; error: number } {
  const d = a.map((x, i) => Number(x) - Number(b[i]));
  const mean = d.reduce((p, q) => p + q, 0) / d.length;
  const variance = d.reduce((p, q) => p + (q - mean) ** 2, 0) / Math.max(1, d.length - 1);
  return { gain: mean, error: 1.96 * Math.sqrt(variance / d.length) };
}

const pct = (x: number) => (100 * x).toFixed(1);
const mean = (l: number[]) => (l.length ? l.reduce((p, q) => p + q, 0) / l.length : 0);

function play(bot: string, night: Night, from: number, count: number, jobs: number): Promise<Result[]> {
  const results: Result[] = [];
  let shown = 0;
  const work = Array.from({ length: Math.min(jobs, count) }, (_, i) => {
    const job: Job = { bot, night, from: from + i, step: Math.min(jobs, count), to: from + count };
    return new Promise<void>((done, fail) => {
      const w = new Worker(new URL(import.meta.url), { workerData: job });
      w.on('message', (r: Result) => {
        results.push(r);
        if (process.stderr.isTTY && Date.now() - shown > 500) {
          shown = Date.now();
          process.stderr.write(`\r${night} ${results.length}/${count}, won ${results.filter((x) => x.won).length}   `);
        }
      });
      w.on('error', fail);
      w.on('exit', (code) => (code ? fail(new Error(`worker stopped with ${code}`)) : done()));
    });
  });
  return Promise.all(work).then(() => {
    if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');
    return results.sort((a, b) => a.seed - b.seed);
  });
}

async function main(): Promise<void> {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      nights: { type: 'string', default: '400' },
      night: { type: 'string', default: 'calm,moonless' },
      against: { type: 'string' },
      from: { type: 'string', default: '0' },
      jobs: { type: 'string', default: '2' },
      help: { type: 'boolean', default: false },
    },
  });
  if (v.help || positionals.length !== 1) return console.log(HELP);
  const bots = [positionals[0], ...(v.against ? [v.against] : [])];
  const [nights, from, jobs] = [v.nights, v.from, v.jobs].map(Number);
  if (![nights, jobs].every((n) => Number.isInteger(n) && n > 0) || !Number.isInteger(from)) throw new Error('--nights, --jobs and --from are whole numbers');
  for (const night of v.night.split(',') as Night[]) {
    if (!Object.hasOwn(NIGHTS, night)) throw new Error(`--night is one of ${Object.keys(NIGHTS).join(', ')}`);
    const all: Result[][] = [];
    for (const bot of bots) {
      const r = await play(bot, night, from, nights, jobs);
      all.push(r);
      const won = r.filter((x) => x.won);
      const { rate: p, error } = rate(won.length, r.length);
      console.log(
        `${night.padEnd(9)} ${bot.padEnd(18)} won ${pct(p).padStart(5)} % +- ${pct(error)}   ${r.length} nights, ${mean(won.map((x) => x.hearth)).toFixed(1)} hearth left when won, ${mean(r.map((x) => x.turns)).toFixed(1)} turns, ${(mean(r.map((x) => x.ms)) / mean(r.map((x) => x.moves))).toFixed(1)} ms a move`,
      );
    }
    if (all.length === 2) {
      const { gain, error } = versus(all[0].map((x) => x.won), all[1].map((x) => x.won));
      console.log(`${night.padEnd(9)} the first wins ${pct(gain)} points more, +- ${pct(error)}, on the same nights`);
    }
  }
}

if (!isMainThread && workerData) {
  const job = workerData as Job;
  const bot = ((await import(pathToFileURL(resolve(job.bot)).href)) as { default: Bot }).default;
  for (let seed = job.from; seed < job.to; seed += job.step) parentPort?.postMessage(playNight(bot, job.night, seed));
} else if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main().catch((e: Error) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
