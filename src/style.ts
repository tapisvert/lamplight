import { LANE } from './game.ts';

export const style = `
:root { --light: #f2c14e; --push: #7fb4e8; --ember: #e2703a; }
.lamp { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 7px; padding: 0 10px 8px; overflow-y: auto; }
.lamp > * { flex: none; }
.lp-left, .lp-talk, .lp-mine { display: contents; }
/* The shell's Menu button lies over the top right corner. */
@media (orientation: portrait) { .screen-player .lp-clock { margin: 6px 88px 0 0; } }
/* The clock keeps its place when there is nothing to count, so nothing moves. */
.lp-clock { position: sticky; top: 0; z-index: 5; height: 52px; box-sizing: border-box; background: #0b1e14; border-radius: 10px; padding: 3px 10px 0; display: grid; grid-template-rows: 18px 16px 10px; align-content: start; gap: 1px; overflow: hidden; }
.lp-clock.off { visibility: hidden; }
.lp-clock p { margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lp-clock .head { display: flex; justify-content: space-between; gap: 8px; font-weight: 800; font-size: .92rem; line-height: 18px; }
.lp-clock .head b { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.lp-clock .then { font-size: .8rem; line-height: 16px; color: var(--chalk-dim); }
.lp-clock .track { background: #fff2; border-radius: 5px; overflow: hidden; margin-top: 1px; height: 9px; }
.lp-clock .track i { display: block; height: 100%; background: var(--push); transition: width .25s linear; }
.lp-clock.asking { box-shadow: inset 0 0 0 2px var(--light); }
.lp-clock.asking .track i { background: var(--light); } .lp-clock.asking .then { color: var(--chalk); }
.lp-clock.late { box-shadow: inset 0 0 0 2px var(--ember); }
.lp-dim { color: var(--chalk-dim); font-size: .85rem; }
.lamp small { font-weight: 600; }

.lp-stats { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
.lp-hearth { flex: 1; min-width: 130px; height: 26px; border-radius: 8px; background: #0006; position: relative; overflow: hidden; }
.lp-hearth i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #b3401f, var(--ember)); transition: width .5s; }
.lp-hearth span { position: relative; padding: 0 8px; line-height: 26px; font-weight: 700; font-size: .9rem; }

.lp-lane { display: grid; grid-template-columns: repeat(${LANE + 1}, minmax(0, 1fr)); gap: 4px; }
.lp-step { background: #0003; border-radius: 10px; min-height: clamp(86px, 14vh, 150px); padding: 3px 2px; display: flex; flex-direction: column; gap: 3px; justify-content: end; text-align: center; font-size: .7rem; color: var(--chalk-dim); }
.place { display: grid; gap: 3px; }
.lp-step.door-step { background: linear-gradient(#e2703a22, #e2703a77); color: var(--chalk); font-weight: 700; }
.shape { all: unset; box-sizing: border-box; display: grid; justify-items: center; align-content: center; gap: 1px; border-radius: 8px; padding: 4px 1px; min-height: 56px; background: #41565a; color: #c6d3d3; cursor: pointer; text-align: center; font-size: .7rem; font-weight: 700; line-height: 1.1; overflow-wrap: anywhere; }
.shape svg { width: 26px; height: 26px; }
.shape.seen { background: #2e4348; outline: 2px dashed #9fb5b5; outline-offset: -3px; }
.shape.up { background: var(--card); color: #3b2430; }
.shape.friend { color: #8fd6a4; } .shape.friend.up { color: #2c6e3f; }
.shape small { opacity: .85; } .shape .who { font-weight: 500; }
.shape .loot { background: #1d2420; color: var(--light); border-radius: 5px; padding: 0 4px; opacity: 1; }
.shape .bite { background: #a12c2c; color: #fff; border-radius: 5px; padding: 0 4px; opacity: 1; }
.shape:focus-visible, .shape.picked { outline: 3px solid var(--light); outline-offset: 0; }
div.shape, div.tool, div.pile { cursor: default; }
.sockets { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px; padding: 1px 0; }
.sockets .pip { width: 8px; height: 8px; border-radius: 2px; box-shadow: none; }
.sockets .pip.push { background: #2f7ccb; box-shadow: 0 0 0 1px #1c5b9c; }
.sockets .pip.socket { background: none; box-shadow: inset 0 0 0 1.5px currentColor; opacity: .6; }

.tool { all: unset; box-sizing: border-box; background: var(--card); color: var(--ink); border-radius: 9px; padding: 5px 3px; min-height: 70px; display: grid; grid-template-rows: auto 1fr auto; justify-items: center; gap: 2px; text-align: center; cursor: pointer; font-size: .78rem; font-weight: 700; line-height: 1.1; }
button.tool:active, button.shape:active, .lp-ask button:active, .lp-acts button:active { filter: brightness(.85); transform: scale(.96); }
.sent { opacity: .5; }
.tool.going { opacity: .45; outline: 2px dashed var(--ember); outline-offset: -2px; }
.tool.off { opacity: .55; } .tool.none { background: #0002; }
.tool:focus-visible, .tool.picked { outline: 3px solid var(--light); opacity: 1; }
.pips { display: flex; gap: 3px; flex-wrap: wrap; justify-content: center; align-items: center; align-self: center; }
.pip { width: 15px; height: 15px; border-radius: 50%; background: var(--light); box-shadow: inset 0 0 0 2px #b9861a; }
.pip.push { border-radius: 4px; background: var(--push); box-shadow: inset 0 0 0 2px #35679a; }
.pip.big { width: 20px; height: 20px; }
.tool small { color: var(--muted); } .tool > span:last-child { display: grid; justify-items: center; gap: 1px; }
.tool .cost { background: #1d2420; color: var(--light); border-radius: 6px; padding: 1px 6px; font-size: .72rem; white-space: nowrap; }
@media (max-width: 370px) { .tool { font-size: .7rem; } .tool .cost { font-size: .66rem; padding: 1px 4px; } .shape { font-size: .64rem; } .sockets .pip { width: 7px; height: 7px; } }

.lp-pots { display: grid; grid-template-columns: 1.15fr 1.15fr 1fr 1fr; gap: 5px; }
.pot, .pile { all: unset; box-sizing: border-box; min-height: 48px; min-width: 0; border-radius: 10px; background: #0004; padding: 4px 6px; }
.pot { display: grid; align-content: start; gap: 3px; border-bottom: 3px solid var(--light); } .pot.push { border-color: var(--push); }
.pot .pips { justify-content: start; align-self: start; gap: 2px; } .pot .pip { width: 11px; height: 11px; } .pot .pip.push { border-radius: 3px; }
.lp-count { font-weight: 800; font-size: .85rem; white-space: nowrap; color: var(--light); } .lp-count.push { color: var(--push); }
.pile { display: flex; align-items: center; gap: 4px; cursor: pointer; font-size: .7rem; line-height: 1.15; position: relative; }
.pile:focus-visible { outline: 3px solid var(--light); }
.pile svg { width: 22px; height: 22px; flex: none; } .pile.fire svg { color: var(--ember); } .pile span { min-width: 0; display: grid; } .pile b, .pile small { overflow: hidden; text-overflow: ellipsis; }
.pile em { position: absolute; right: 5px; top: 3px; font-style: normal; font-weight: 800; color: var(--chalk-dim); }
.pile small { color: var(--chalk-dim); }

.lp-market { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
.lp-hand, .lp-ask .row { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 124px)); justify-content: center; gap: 5px; }
.lp-links { display: flex; gap: 14px; margin-left: auto; }

.lp-crew { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: 0; padding: 0; list-style: none; }
.lp-crew li { background: #0003; border-radius: 8px; padding: 2px 9px; font-size: .85rem; border: 2px solid transparent; white-space: nowrap; }
.lp-crew li.turn { border-color: var(--light); } .lp-crew li.away { opacity: .55; }
.lp-played { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; flex: 1; min-height: 24px; }
.chip { background: #fbf6e922; border-radius: 6px; padding: 1px 6px; font-size: .78rem; } .chip small { color: var(--light); }
.lp-pile { all: unset; cursor: pointer; font-size: .8rem; color: var(--chalk-dim); text-decoration: underline; text-underline-offset: 3px; padding: 6px 0; white-space: nowrap; }
.lp-pile:focus-visible { outline: 3px solid var(--light); }

/* The log: its last lines on a phone, all of it where there is room. */
.lamp > .lp-talk > .lp-logbox { flex: 1 1 0; }
.lp-logbox { display: flex; background: #0002; border-radius: 10px; padding: 0 9px 4px; min-height: 1.5em; max-height: 9em; overflow: hidden; }
.lp-log { flex: 1; min-width: 0; font-size: .84rem; line-height: 1.3; } .lp-log p { margin: 0 0 2px; }
.lp-log .head { font-weight: 800; color: var(--light); font-size: .8rem; margin-top: 8px; } .lp-log .own { color: #a9d3ff; }
.lp-logbox .lp-log { overflow: hidden; } .lp-logbox .head { margin-top: 0; }
.lp-list { width: min(480px, calc(100vw - 24px)); } .lp-list[open] { display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
.lp-list .scroll { min-height: 0; overflow-y: auto; display: grid; gap: 10px; }
.lp-list .row { display: grid; grid-template-columns: 74px 1fr; gap: 10px; align-items: center; } .lp-list .row p { font-size: .88rem; color: var(--chalk-dim); }
.lp-list .lp-log { font-size: .95rem; }

/* What is asked and what can be done stay in reach of the thumb. */
.lp-foot { position: sticky; bottom: -8px; z-index: 4; margin-top: auto; padding: 6px 0 8px; display: grid; gap: 7px; background: linear-gradient(#12352400, #123524 10px); }
.lp-foot p { margin: 0; } .lp-tip { font-size: .88rem; background: #0b1e14; border-radius: 10px; padding: 7px 10px; border-left: 4px solid var(--light); } .lp-tip b { color: var(--light); }
.lp-ask { max-height: 62vh; overflow: auto; background: #0b1e14; border: 2px solid var(--light); border-radius: 12px; padding: 10px; display: grid; gap: 8px; }
.lp-ask h2 { font-size: 1rem; } .lp-ask .row { text-align: center; align-items: start; } .lp-ask p { font-size: .85rem; color: var(--chalk-dim); }
.lp-ask .cause { display: grid; grid-template-columns: 66px 1fr; gap: 10px; align-items: center; }
.lp-ask .row .tool, .lp-ask .row .shape { width: 100%; }
/* While something is asked nobody can buy or play, so those make room for it. */
@media (orientation: portrait) and (max-width: 899px) { .choosing :is(.lp-market, .lp-pots, .lp-mine > .lp-stats) { display: none; } }
/* With a screen in the middle of the table, the phone is a hand of cards. */
.lite { --high: min(44dvh, 100dvh - 392px); }
.lite .lp-step { min-height: 0; } .lite .place { min-height: 60px; } .lite .shape { font-size: .62rem; } .lite .shape svg { width: 22px; height: 22px; }
.lite .lp-pots { grid-template-columns: 1fr 1fr; } .lite .pile { display: none; } .lite .pot { min-height: 0; display: flex; align-items: center; gap: 8px; }
.lite .lp-mine .tool { aspect-ratio: 5 / 6; min-height: 0; font-size: min(.95rem, 3.5vw); padding: 8px 4px; max-height: calc(var(--high) / 2); }
.lite .lp-market { grid-template-columns: repeat(3, minmax(0, 124px)); justify-content: center; }
.lite .lp-mine .tool .pip { width: 20px; height: 20px; } .lp-ask button:not(.tool):not(.shape) { min-height: 44px; padding: 6px 10px; }
.lp-acts { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 7px; }
.lp-acts button { min-height: 48px; padding: 5px 6px; line-height: 1.15; font-size: .95rem; }

.tip { position: fixed; z-index: 30; width: max-content; max-width: min(300px, calc(100vw - 16px)); pointer-events: none; background: #0b1e14; color: var(--chalk); border: 1.5px solid var(--light); border-radius: 10px; padding: 8px 11px; font-size: .9rem; line-height: 1.35; box-shadow: 0 6px 24px #000a; }
.tip b { display: block; color: var(--light); }
.sky { position: fixed; inset: 0; z-index: 25; pointer-events: none; overflow: hidden; }
.sky .ghost { width: 74px; box-shadow: 0 6px 20px #000a; }

@media (orientation: landscape) and (max-height: 500px) {
  .screen-player .lamp { display: grid; grid-template: "clock clock" auto "left talk" auto "left mine" 1fr / 1.15fr 1fr; align-items: start; gap: 6px 12px; padding-top: 6px; }
  .screen-player .lp-left, .screen-player .lp-talk, .screen-player .lp-mine { display: grid; gap: 6px; }
  .screen-player .lp-clock { grid-area: clock; margin-right: 92px; } .screen-player .lp-left { grid-area: left; position: sticky; top: 52px; } .screen-player .lp-talk { grid-area: talk; } .screen-player .lp-mine { grid-area: mine; }
  .screen-player .lp-crew { padding-right: 86px; min-height: 44px; }
  .screen-player .lp-step { min-height: 90px; }
  .screen-player .lp-logbox { max-height: 3em; } .screen-player .choosing .lp-talk { display: none; }
  .screen-player .lite { --high: 170px; } .screen-player .lite .lp-mine .tool { font-size: .8rem; padding: 4px; }
  .screen-player .tool { min-height: 62px; }
}

/* A computer, or a tablet held by one player: the log gets its own column. */
@media (min-width: 900px) and (min-height: 501px) {
  .screen-player .lamp { display: grid; grid-template: "clock clock" auto "left talk" auto "mine talk" 1fr / minmax(0, 1.9fr) minmax(280px, 1fr); gap: 12px 18px; padding: 0 18px 14px; overflow: hidden; max-width: 1400px; width: 100%; margin: 0 auto; }
  .screen-player :is(.lp-left, .lp-talk, .lp-mine) { display: flex; flex-direction: column; gap: 12px; min-height: 0; }
  .screen-player .lp-clock { grid-area: clock; } .lp-left { grid-area: left; } .lp-talk { grid-area: talk; } .lp-mine { grid-area: mine; overflow-y: auto; padding: 3px; margin: -3px; }
  .screen-player { .lp-hearth { height: 34px; } .lp-hearth span { line-height: 34px; font-size: 1.1rem; } .lp-dim { font-size: .95rem; }
    .lp-lane { gap: 8px; height: clamp(170px, 27vh, 340px); } .lp-step { font-size: .9rem; padding: 6px; }
    .shape { font-size: 1rem; padding: 8px 4px; gap: 3px; } .shape svg { width: 48px; height: 48px; } .shape small { font-size: .8rem; } .sockets .pip { width: 13px; height: 13px; border-radius: 3px; } .sockets { gap: 3px; }
    .lp-pots { gap: 8px; } .pot, .pile { min-height: 66px; padding: 7px 10px; } .lp-count { font-size: 1.1rem; } .pot .pip { width: 17px; height: 17px; } .pile { font-size: .85rem; gap: 8px; } .pile svg { width: 34px; height: 34px; }
    .tool { font-size: .95rem; min-height: 96px; } .tool small, .tool .cost { font-size: .82rem; } .tool .pip { width: 19px; height: 19px; }
    .lp-hand, .lp-ask .row { grid-template-columns: repeat(auto-fill, minmax(96px, 124px)); }
    .lp-crew li { font-size: 1rem; padding: 4px 12px; } .chip { font-size: .9rem; }
    .lp-logbox { flex: 1; min-height: 80px; } .lp-logbox .lp-log { height: 100%; overflow-y: auto; font-size: .95rem; } .lp-logbox .head { margin-top: 8px; }
    .lp-foot { position: static; background: none; margin-top: 0; padding: 0; }
  }
  .sky .ghost { width: 110px; } .tip { font-size: 1rem; max-width: 340px; }
}

/* The screen in the middle fills itself. A rem grows with it, and the places
   of the lane and the cards for sale are as large as card shapes can be. */
.screen-table {
  .lamp { display: grid; gap: .7rem 1rem; padding: .6rem 1rem 1rem; overflow: hidden; grid-template: "clock talk" auto "stats talk" auto "lane talk" minmax(0, 1.12fr) "low talk" minmax(0, 1fr) "crew talk" auto / minmax(0, 1fr) minmax(16rem, 23%); }
  .lp-clock { grid-area: clock; position: static; height: 5rem; padding: .3rem 1rem 0; grid-template-rows: 2rem 1.4rem 1rem; }
  .lp-clock .head { font-size: 1.7rem; line-height: 2rem; } .lp-clock .then { font-size: 1.15rem; line-height: 1.4rem; } .lp-clock .track { height: .9rem; border-radius: .45rem; }
  .lp-stats { grid-area: stats; gap: 1rem; } .lp-hearth { height: 2.2rem; } .lp-hearth span { line-height: 2.2rem; font-size: 1.3rem; } .lp-dim { font-size: 1.1rem; }

  .lp-lane { grid-area: lane; container-type: size; display: flex; justify-content: space-between; align-items: center; gap: .6rem; }
  .lp-step { background: none; min-height: 0; padding: 0; font-size: 1.05rem; line-height: 1.6rem; display: grid; gap: .1rem; }
  .place { container-type: inline-size; width: min((100cqw - 3rem) / ${LANE + 1}, (100cqh - 1.8rem) * 5 / 7); aspect-ratio: 5 / 7; display: flex; flex-direction: column; gap: .3rem; background: #0003; border-radius: .8rem; box-shadow: inset 0 0 0 2px #0002; }
  .door-step { background: none; } .door-step .place { background: linear-gradient(#e2703a22, #e2703a77); box-shadow: inset 0 0 0 2px #e2703a66; }
  .place .shape { flex: 1 1 0; min-height: 0; width: 100%; border-radius: .8rem; font-size: min(1.25rem, 10.5cqw); small { font-size: .8em; } svg { width: 44cqw; height: 44cqw; } .pip { width: .72em; height: .72em; border-radius: .18em; } }
  .shape { font-size: 1.25rem; padding: .3rem; gap: .3rem; align-content: center; overflow: hidden; } .shape small { font-size: 1rem; }
  .shape svg { width: 5.2rem; height: 5.2rem; } .place .shape:not(:only-child) svg { width: 18cqw; height: 18cqw; } .place .shape:nth-last-child(n+3), .place .shape:nth-last-child(n+3) ~ .shape { font-size: min(1rem, 8.5cqw); padding: .1rem; gap: 0; svg { width: 12cqw; height: 12cqw; } }
  .sockets { gap: .25rem; } .sockets .pip { width: .95rem; height: .95rem; border-radius: .25rem; }

  .lp-low { grid-area: low; min-height: 0; display: grid; grid-template-columns: minmax(12rem, 1fr) minmax(0, 3.4fr); gap: 1rem; }
  .lp-pots { grid-template-columns: 1fr 1fr; grid-auto-rows: 1fr; gap: .6rem; } .pot, .pile { min-height: 0; padding: .5rem .7rem; border-radius: .7rem; overflow: hidden; }
  .lp-count { font-size: 1.35rem; } .pot .pips { gap: .2rem; } .pot .pip { width: 1.1rem; height: 1.1rem; }
  .pile { font-size: 1rem; gap: .4rem; flex-direction: column; justify-content: center; text-align: center; } .pile svg { width: 2.8rem; height: 2.8rem; } .pile em { font-size: 1.2rem; }
  .lp-market { container-type: size; display: flex; justify-content: space-between; align-items: center; gap: .6rem; }
  .lp-market .tool { width: min((100cqw - 2.4rem) / 5, 100cqh * 5 / 7); aspect-ratio: 5 / 7; min-height: 0; border-radius: .8rem; padding: .7rem .4rem; font-size: 1.2rem; }
  .tool .pips { gap: .3rem; } .tool .pip { width: 1.7rem; height: 1.7rem; } .tool small, .tool .cost { font-size: 1rem; } .tool .cost { border-radius: .4rem; padding: .1rem .5rem; }

  .lp-crew { grid-area: crew; flex-wrap: nowrap; gap: .6rem; } .lp-crew li { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 1.25rem; font-weight: 700; border-radius: .7rem; padding: .35rem .8rem; border-width: 3px; }
  .lp-crew small { display: block; white-space: normal; font-weight: 400; font-size: .95rem; color: var(--chalk-dim); overflow: hidden; text-overflow: ellipsis; }
  .lp-talk { grid-area: talk; display: flex; flex-direction: column; gap: .7rem; min-height: 0; } .lp-talk .lp-played { min-height: 3rem; align-content: center; padding-right: 6.5rem; }
  .lp-played { flex: none; gap: .3rem; } .chip { font-size: 1.05rem; border-radius: .4rem; padding: .1rem .5rem; }
  .lp-log { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; background: #0002; border-radius: .7rem; padding: .5rem .8rem; font-size: 1.05rem; line-height: 1.35; } .lp-log .head { font-size: 1rem; margin-top: .5rem; }
}
.screen-table .sky .ghost { width: 11rem; } .screen-table .tip { font-size: 1.05rem; max-width: 22rem; }
@media (max-aspect-ratio: 1/1) {
  .screen-table .lamp { grid-template: "clock" auto "stats" auto "lane" minmax(0, 1fr) "low" minmax(0, 1.5fr) "crew" auto "talk" minmax(0, .9fr) / minmax(0, 1fr); }
  .screen-table .lp-clock { margin-right: 6rem; } .screen-table .lp-talk { padding-top: 0; }
  .screen-table .lp-low { grid-template: auto minmax(0, 1fr) / 1fr; } .screen-table .lp-pots { grid-template-columns: repeat(4, 1fr); } .screen-table .pile svg { display: none; }
}
`;
