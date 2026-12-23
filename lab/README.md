# The lab

Tools to build and measure a bot that looks ahead. One player only.

- [`sim.ts`](sim.ts): `Sim.deal(view, rnd)` makes a game out of what a player's
  page knows and deals the rest at random, in a way that fits what they have
  seen. `copy()`, `moves()`, `play(move)` and `over` do the rest. `words(move)`
  names a move; equal words are equal moves.
- [`nights.ts`](nights.ts): `node lab/nights.ts BOT.ts` plays numbered nights and
  prints the win rate with its error. `--against lab/habits.ts` compares two bots
  on the same nights.
- [`spread.ts`](spread.ts): `node lab/spread.ts SEARCH.ts --seed 3 --after 40`
  draws how a search spreads its games over the moves of one position.
- [`habits.ts`](habits.ts): today's bot, the one to beat.

A bot is a module with `export default (view, rnd) => move`, a search one with
`export const search = (view, rnd, games, seen) => move`; `--help` says more.
Use `rnd(n)`, never `Math.random()`, and a night can be repeated.

The score of a game is up to the search. Random moves won none of 300 calm
nights, and one or two games in 100 from the middle of one, so "won or lost"
alone says little at first.
