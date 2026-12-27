import { LANE } from './game.ts';

export const style = `
:root { --light: #f2c14e; --push: #7fb4e8; --ember: #e2703a; }
.lamp { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 7px; padding: 0 10px 8px; overflow-y: auto; }
.lamp > * { flex: none; }
.lp-left, .lp-talk, .lp-mine { display: contents; }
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
.lp-step { background: #0003; border-radius: 10px; min-height: clamp(98px, 17vh, 150px); padding: 3px 2px; display: flex; flex-direction: column; gap: 3px; justify-content: end; text-align: center; font-size: .7rem; color: var(--chalk-dim); }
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
.tool small { color: var(--muted); } .tool .cost { background: #1d2420; color: var(--light); border-radius: 6px; padding: 1px 6px; font-size: .72rem; white-space: nowrap; }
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
.lp-hand { display: grid; grid-template-columns: repeat(auto-fit, minmax(54px, 1fr)); gap: 5px; }
.lp-hand .tool { max-width: 110px; width: 100%; justify-self: center; min-height: clamp(74px, 11vh, 120px); }

.lp-crew { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: 0; padding: 0; list-style: none; }
.lp-crew li { background: #0003; border-radius: 8px; padding: 2px 9px; font-size: .85rem; border: 2px solid transparent; white-space: nowrap; }
.lp-crew li.turn { border-color: var(--light); } .lp-crew li.away { opacity: .55; }
.lp-played { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; flex: 1; min-height: 24px; }
.chip { background: #fbf6e922; border-radius: 6px; padding: 1px 6px; font-size: .78rem; } .chip small { color: var(--light); }
.lp-pile { all: unset; cursor: pointer; font-size: .8rem; color: var(--chalk-dim); text-decoration: underline; text-underline-offset: 3px; padding: 6px 0; white-space: nowrap; }
.lp-pile:focus-visible { outline: 3px solid var(--light); }

/* The log: its last lines on a phone, all of it where there is room. */
.lp-logbox { display: flex; gap: 6px; align-items: start; background: #0002; border-radius: 10px; padding: 5px 5px 5px 9px; }
.lp-logbox button { min-height: 40px; padding: 2px 12px; font-size: .85rem; }
.lp-log { flex: 1; min-width: 0; font-size: .84rem; line-height: 1.3; } .lp-log p { margin: 0 0 2px; }
.lp-log .head { font-weight: 800; color: var(--light); font-size: .8rem; margin-top: 8px; } .lp-log .own { color: #a9d3ff; }
.lp-logbox .lp-log { height: calc(3.9em + 4px); overflow: hidden; } .lp-logbox .head { margin-top: 0; }
.lp-list { width: min(480px, calc(100vw - 24px)); } .lp-list[open] { display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
.lp-list .scroll { min-height: 0; overflow-y: auto; display: grid; gap: 10px; }
.lp-list .row { display: grid; grid-template-columns: 74px 1fr; gap: 10px; align-items: center; } .lp-list .row p { font-size: .88rem; color: var(--chalk-dim); }
.lp-list .lp-log { font-size: .95rem; }

/* What is asked and what can be done stay in reach of the thumb. */
.lp-foot { position: sticky; bottom: -8px; z-index: 4; margin-top: auto; padding: 6px 0 8px; display: grid; gap: 7px; background: linear-gradient(#12352400, #123524 10px); }
.lp-foot p { margin: 0; } .lp-tip { font-size: .88rem; background: #0b1e14; border-radius: 10px; padding: 7px 10px; border-left: 4px solid var(--light); } .lp-tip b { color: var(--light); }
.lp-ask { max-height: 62vh; overflow: auto; background: #0b1e14; border: 2px solid var(--light); border-radius: 12px; padding: 10px; display: grid; gap: 8px; }
.lp-ask h2 { font-size: 1rem; } .lp-ask .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(52px, 1fr)); gap: 5px; text-align: center; } .lp-ask p { font-size: .85rem; color: var(--chalk-dim); }
.lp-ask .cause { display: grid; grid-template-columns: 66px 1fr; gap: 10px; align-items: center; }
.lp-ask .row .tool, .lp-ask .row .shape { width: 100%; } .lp-ask button:not(.tool):not(.shape) { min-height: 44px; padding: 6px 10px; }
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
  .screen-player .tool { min-height: 62px; }
}

/* A computer, or a tablet held by one player: the log gets its own column. */
@media (min-width: 900px) and (min-height: 501px) {
  .lamp { display: grid; grid-template: "clock clock" auto "left talk" auto "mine talk" 1fr / minmax(0, 1.9fr) minmax(280px, 1fr); gap: 12px 18px; padding: 0 18px 14px; overflow: hidden; max-width: 1400px; width: 100%; margin: 0 auto; }
  .lp-left, .lp-talk, .lp-mine { display: flex; flex-direction: column; gap: 12px; min-height: 0; }
  .lp-clock { grid-area: clock; } .lp-left { grid-area: left; } .lp-talk { grid-area: talk; } .lp-mine { grid-area: mine; overflow-y: auto; padding: 3px; margin: -3px; }
  .lp-hearth { height: 34px; } .lp-hearth span { line-height: 34px; font-size: 1.1rem; } .lp-dim { font-size: .95rem; }
  .lp-lane { gap: 8px; height: clamp(170px, 27vh, 340px); } .lp-step { font-size: .9rem; padding: 6px; }
  .shape { font-size: 1rem; padding: 8px 4px; gap: 3px; } .shape svg { width: 48px; height: 48px; } .shape small { font-size: .8rem; } .sockets .pip { width: 13px; height: 13px; border-radius: 3px; } .sockets { gap: 3px; }
  .lp-pots { gap: 8px; } .pot, .pile { min-height: 66px; padding: 7px 10px; } .lp-count { font-size: 1.1rem; } .pot .pip { width: 17px; height: 17px; } .pile { font-size: .85rem; gap: 8px; } .pile svg { width: 34px; height: 34px; }
  .tool { font-size: .95rem; min-height: 96px; } .tool small, .tool .cost { font-size: .82rem; } .lp-hand .tool { max-width: 130px; } .tool .pip { width: 19px; height: 19px; }
  .lp-crew li { font-size: 1rem; padding: 4px 12px; } .chip { font-size: .9rem; }
  .lp-logbox { flex: 1; min-height: 80px; } .lp-logbox button { display: none; } .lp-logbox .lp-log, .screen-table .lp-talk .lp-log { height: 100%; overflow-y: auto; font-size: .95rem; } .lp-logbox .head { margin-top: 8px; }
  .lp-foot { position: static; background: none; margin-top: 0; padding: 0; }
  .sky .ghost { width: 110px; } .tip { font-size: 1rem; max-width: 340px; }
}

.screen-table .lamp { padding: 0 20px 14px; }
.screen-table .lamp { grid-template: "clock clock" auto "left talk" 1fr / minmax(0, 1.9fr) minmax(280px, 1fr); } .screen-table .lp-lane { height: auto; flex: 1; max-height: 420px; }
.screen-table .lp-talk .lp-log { background: #0002; border-radius: 10px; padding: 8px 12px; min-height: 120px; flex: 1; font-size: 1.05rem; }
.screen-table .lp-played { flex: none; } .screen-table .lp-crew { justify-content: center; } .screen-table .lp-crew li { font-size: 1.15rem; padding: 6px 14px; }
.screen-table .lp-step { font-size: 1rem; } .screen-table .shape { font-size: 1.05rem; }
.screen-table .lp-clock { grid-area: clock; height: 96px; padding: 6px 18px 0; grid-template-rows: 36px 26px 24px; }
.screen-table .lp-clock .head { font-size: 1.9rem; line-height: 36px; } .screen-table .lp-clock .then { font-size: 1.3rem; line-height: 26px; }
.screen-table .lp-clock .track { height: 22px; border-radius: 11px; }
.screen-table .lp-hearth { height: 40px; } .screen-table .lp-hearth span { line-height: 40px; font-size: 1.3rem; } .screen-table .lp-dim { font-size: 1.05rem; }
`;
