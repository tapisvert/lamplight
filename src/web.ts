import { el, type GameModule, type TableHandle, type View } from '@tapisvert/tapis/web';
import { art } from './art.ts';
import { SHAPES, TOOLS } from './cards.ts';
import { type HandScene, LANE, LOOK, type TableScene, UNCOVER, type Walker } from './game.ts';

export const drawsSeats = true;

export const style = `
:root { --light: #f2c14e; --push: #7fb4e8; --ember: #e2703a; }
.lamp { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 0 10px 8px; overflow-y: auto; }
.lp-stats { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.lp-hearth { flex: 1; min-width: 130px; height: 26px; border-radius: 8px; background: #0006; position: relative; overflow: hidden; }
.lp-hearth i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #b3401f, var(--ember)); transition: width .5s; }
.lp-hearth span { position: relative; padding: 0 8px; line-height: 26px; font-weight: 700; font-size: .9rem; }
.lp-count { font-weight: 800; border-radius: 8px; padding: 2px 10px; color: #14251c; white-space: nowrap; }
.lp-count.light { background: var(--light); } .lp-count.push { background: var(--push); }
.lp-dim { color: var(--chalk-dim); font-size: .85rem; }
.lp-lane { display: grid; grid-template-columns: repeat(${LANE}, 1fr); gap: 5px; }
.lp-step { background: #0003; border-radius: 10px; min-height: 86px; padding: 4px 3px 3px; display: flex; flex-direction: column; gap: 4px; justify-content: end; text-align: center; font-size: .72rem; color: var(--chalk-dim); }
.lp-step.near { background: linear-gradient(#e2703a00, #e2703a44); }
.shape { all: unset; box-sizing: border-box; display: grid; justify-items: center; align-content: center; gap: 1px; border-radius: 8px; padding: 4px 2px; min-height: 52px; background: #41565a; color: #c6d3d3; cursor: pointer; text-align: center; font-size: .72rem; font-weight: 700; line-height: 1.1; }
.shape svg { width: 26px; height: 26px; }
.shape.seen { background: #2e4348; outline: 2px dashed #9fb5b5; outline-offset: -3px; }
.shape.up { background: var(--card); color: #3b2430; }
.shape.friend { color: #2c6e3f; }
.shape small { font-weight: 600; opacity: .85; }
.shape:focus-visible, .shape.picked { outline: 3px solid var(--light); outline-offset: 0; }
.shape:disabled, .tool:disabled { cursor: default; opacity: 1; }
.tool { all: unset; box-sizing: border-box; background: var(--card); color: var(--ink); border-radius: 9px; padding: 5px 4px; min-height: 74px; display: grid; grid-template-rows: auto 1fr auto; justify-items: center; gap: 2px; text-align: center; cursor: pointer; font-size: .78rem; font-weight: 700; line-height: 1.1; }
.tool.off:disabled { opacity: .5; }
.tool:focus-visible, .tool.picked { outline: 3px solid var(--light); }
.tool .pips { display: flex; gap: 3px; flex-wrap: wrap; justify-content: center; align-items: center; align-self: center; }
.pip { width: 15px; height: 15px; border-radius: 50%; background: var(--light); box-shadow: inset 0 0 0 2px #b9861a; }
.pip.push { border-radius: 4px; background: var(--push); box-shadow: inset 0 0 0 2px #35679a; }
.tool small { font-weight: 600; color: var(--muted); } .tool .cost { background: #1d2420; color: var(--light); border-radius: 6px; padding: 1px 6px; font-size: .72rem; white-space: nowrap; }
@media (max-width: 340px) { .tool { font-size: .7rem; } .tool .cost { font-size: .66rem; padding: 1px 4px; } }
.tool.none { background: #0002; }
.lp-market { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
.lp-hand { display: grid; grid-template-columns: repeat(auto-fit, minmax(54px, 1fr)); gap: 5px; }
.lp-hand .tool { max-width: 110px; width: 100%; justify-self: center; min-height: clamp(80px, 13vh, 120px); }
.lp-news { margin: 0; min-height: 2.6em; font-size: .92rem; } .lp-news p { margin: 0 0 2px; }
.lamp > * { flex: none; }
/* What is asked and what can be done stay in reach of the thumb. */
.lp-foot { position: sticky; bottom: -8px; z-index: 2; margin-top: auto; padding: 6px 0 8px; display: grid; gap: 8px; background: linear-gradient(#12352400, #123524 10px); }
.lp-ask { max-height: 60vh; overflow: auto; background: #0b1e14; border: 2px solid var(--light); border-radius: 12px; padding: 10px; display: grid; gap: 8px; }
.lp-ask h2 { font-size: 1rem; } .lp-ask .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(48px, 1fr)); gap: 5px; } .lp-ask p { margin: 0; font-size: .85rem; color: var(--chalk-dim); }
.lp-ask .row .tool, .lp-ask .row .shape { width: 100%; } .lp-ask button:not(.tool):not(.shape) { min-height: 44px; padding: 6px 10px; }
.lp-acts { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; }
.lp-acts button { min-height: 48px; padding: 6px 8px; line-height: 1.15; }
.lp-crew { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: 0; padding: 0; list-style: none; }
.lp-crew li { background: #0003; border-radius: 8px; padding: 3px 9px; font-size: .85rem; border: 2px solid transparent; white-space: nowrap; }
.lp-crew li.turn { border-color: var(--light); } .lp-crew li.away { opacity: .55; }
.lp-label { font-size: .8rem; color: var(--chalk-dim); margin: 0 0 -4px; }
@media (orientation: landscape) and (max-height: 500px) {
  .screen-player .lamp { display: grid; grid-template-columns: 1.1fr 1fr; grid-auto-rows: min-content; column-gap: 12px; padding-top: 6px; }
  .screen-player .lp-left { grid-row: 1 / 9; display: grid; gap: 6px; align-self: start; } .screen-player .lp-stats { padding-right: 0; }
  .screen-player .lp-crew { padding-right: 86px; min-height: 44px; }
}
.lp-left { display: contents; }

.screen-table .lamp { padding: 0 20px 14px; gap: 14px; }
.screen-table .lp-hearth { height: 40px; } .screen-table .lp-hearth span { line-height: 40px; font-size: 1.3rem; }
.screen-table .lp-count { font-size: 1.3rem; } .screen-table .lp-dim { font-size: 1.1rem; }
.screen-table .lp-lane { flex: 1.5; min-height: 190px; gap: 12px; } .screen-table .lp-step { font-size: 1rem; flex-flow: row wrap; align-items: end; justify-content: center; align-content: end; gap: 8px; padding: 10px; }
.screen-table .lp-step > span { width: 100%; }
.screen-table .shape { width: min(130px, 100%); min-height: 118px; font-size: 1.1rem; padding: 8px 4px; } .screen-table .shape svg { width: 54px; height: 54px; }
.screen-table .lp-market { grid-template-columns: repeat(5, minmax(0, 170px)); justify-content: center; gap: 12px; }
.screen-table .tool { font-size: 1.05rem; min-height: 108px; padding: 8px 6px; } .screen-table .pip { width: 22px; height: 22px; } .screen-table .tool .cost { font-size: 1rem; }
.screen-table .lp-news { font-size: 1.25rem; min-height: 4.2em; text-align: center; font-weight: 600; } .screen-table .lp-crew { justify-content: center; } .screen-table .lp-crew li { font-size: 1.15rem; padding: 6px 14px; }
`;

const nameOf = (v: View, seat: number) => v.seats[seat]?.name ?? `seat ${seat + 1}`;
const known = (v: View, id: string) => v.revealed.get(id) as string | undefined;

function toolCard(name: string | null, o: { cost?: boolean; onclick?: () => void; cls?: string } = {}): HTMLElement {
  if (!name) return el('div', { class: 'tool none' });
  const t = TOOLS[name];
  const pips = [...Array.from({ length: t.light }, () => el('i', { class: 'pip' })), ...Array.from({ length: t.push }, () => el('i', { class: 'pip push' }))];
  const words = [t.draw ? `+${t.draw} card${t.draw > 1 ? 's' : ''}` : '', t.lend ? 'can lend' : '', name === 'bell' ? 'everybody looks' : ''].filter(Boolean).join(', ');
  const label = `${t.title}: ${[t.light && `${t.light} light`, t.push && `${t.push} push`, t.draw && `draw ${t.draw}`, t.text, t.lend && 'can be lent'].filter(Boolean).join(', ')}`;
  return el(
    'button',
    { class: `tool ${o.cls ?? ''}`, onclick: o.onclick, disabled: !o.onclick, 'aria-label': label, 'data-tool': name },
    t.title,
    el('span', { class: 'pips' }, ...pips),
    el('span', {}, o.cost ? el('span', { class: 'cost' }, `${t.cost} light`) : null, o.cost && words ? ' ' : null, words && el('small', {}, words)),
  );
}

// A shape as this device may know it: uncovered, seen in private, or fog.
function shapeCard(v: View, w: Pick<Walker, 'id' | 'face'>, onclick?: () => void, picked = false): HTMLElement {
  const face = w.face ?? known(v, w.id);
  const s = face ? SHAPES[face] : null;
  const cls = `shape${w.face ? ' up' : face ? ' seen' : ''}${s?.friend ? ' friend' : ''}${picked ? ' picked' : ''}`;
  return el(
    'button',
    { class: cls, onclick, disabled: !onclick, 'data-shape': face ?? 'fog', 'aria-label': s ? `${s.title}${w.face ? '' : ', only you know'}` : 'A shape in the fog' },
    art(face ?? 'fog') as unknown as HTMLElement,
    s?.title ?? '?',
    s && !s.friend && el('small', {}, `push ${s.strength}, harm ${s.harm}`),
    s && !w.face && el('small', {}, 'only you know'),
  );
}

function hearth(g: TableScene): HTMLElement {
  return el('div', { class: 'lp-hearth' }, el('i', { style: `width:${(100 * g.hearth) / g.hearthMax}%` }), el('span', {}, `Hearth ${g.hearth}/${g.hearthMax}`));
}

function lane(v: View, g: TableScene, pick?: (w: Walker) => void, picked = ''): HTMLElement {
  return el(
    'div',
    { class: 'lp-lane' },
    ...Array.from({ length: LANE }, (_, i) => {
      const step = LANE - i;
      return el(
        'div',
        { class: `lp-step${step === 1 ? ' near' : ''}`, 'data-step': step },
        ...g.lane.filter((w) => w.step === step).map((w) => shapeCard(v, w, pick && (() => pick(w)), w.id === picked)),
        el('span', {}, step === LANE ? 'woods' : step === 1 ? 'the door' : `${step} steps`),
      );
    }),
  );
}

function crew(v: View, g: TableScene): HTMLElement {
  return el(
    'ul',
    { class: 'lp-crew' },
    ...g.players.map((p, i) => {
      const me = i === v.seat;
      const note = g.waiting.includes(i) ? (me ? ' choose' : ' is choosing') : !v.seats[i]?.connected ? ' is away' : p.lent ? (me ? ' have helped' : ' has helped') : '';
      return el('li', { class: `${g.turn === i ? 'turn' : ''}${v.seats[i]?.connected ? '' : ' away'}`, 'data-seat': i }, `${me ? 'You' : nameOf(v, i)}${note}`);
    }),
  );
}

const woods = (g: TableScene) => (g.woods ? `${g.woods} more in the woods` : 'The woods are empty');

export const active: GameModule['active'] = (v) => {
  const g = v.global as unknown as TableScene;
  return g.waiting.length ? g.waiting : [g.turn];
};

export const mount: GameModule['mount'] = (root, table) => {
  const box = el('div', { class: 'lamp' });
  root.append(box);
  return table.screen === 'table' ? { update: (v) => drawTable(box, v) } : phone(box, table);
};

function drawTable(box: HTMLElement, v: View): void {
  const g = v.global as unknown as TableScene;
  box.replaceChildren(
    el('div', { class: 'lp-stats' }, hearth(g), el('span', { class: 'lp-dim' }, woods(g)), el('span', { class: 'lp-count light' }, `${g.light} light`), el('span', { class: 'lp-count push' }, `${g.push} push`)),
    lane(v, g),
    el('div', { class: 'lp-news' }, ...(g.news.length ? g.news.slice(-3) : [`${nameOf(v, g.turn)}'s turn.${g.lane.some((w) => w.step === LANE) ? ' A shape steps out of the woods.' : ''}`]).map((t) => el('p', {}, t))),
    el('div', { class: 'lp-market' }, ...g.market.map((n) => toolCard(n, { cost: true }))),
    crew(v, g),
  );
}

function about(face: string): string {
  const s = SHAPES[face];
  if (s.friend) return `${s.title}, a friend: uncover it to let it in. ${s.text}`;
  return `${s.title}: ${s.strength} push drives it off, ${s.harm} harm at the door.${s.text ? ` When uncovered: ${s.text}` : ''}`;
}

const QUESTIONS: { [kind: string]: string } = {
  discard: 'Choose a card to discard',
  burn: 'Burn a card for good, or keep them all',
  who: 'Who may burn a card?',
  hound: 'The hound: who pays?',
  look: 'The bell: which shape do you look at?',
};

function phone(box: HTMLElement, table: TableHandle): { update(v: View): void } {
  let picked = '';        // shape or card the player has tapped
  let last: View | null = null;
  const again = () => last && draw(last);
  const pick = (id: string) => {
    picked = picked === id ? '' : id;
    again();
  };
  const send = async (action: string, args: unknown = null, any = false) => {
    // Having looked at a shape, one wants to do something about it.
    if (action !== 'look') picked = '';
    if (!(await table.act(action, args as never, any))) again();
  };

  function question(v: View, g: TableScene, q: HandScene['questions'][number]): HTMLElement {
    // An answer stays right whatever the others do meanwhile.
    const reply = (...picks: number[]) => void send('answer', { id: q.id, picks }, true);
    if (q.kind === 'offer') {
      const { from, card } = q.about as { from: number; card: string };
      return el(
        'div',
        { class: 'lp-ask', 'data-ask': 'offer' },
        el('h2', {}, `${nameOf(v, from)} offers you a card`),
        el('div', { class: 'row' }, toolCard(known(v, card) ?? null), el('button', { onclick: () => reply(0) }, 'Take it'), el('button', { class: 'quiet', onclick: () => reply(1) }, 'No, thanks')),
      );
    }
    const option = (o: unknown, i: number): HTMLElement => {
      const go = () => reply(i);
      if (q.kind === 'who') return el('button', { onclick: go }, o === v.seat ? 'Me' : nameOf(v, o as number));
      if (q.kind === 'hound') return el('button', { onclick: go }, o === 'hearth' ? 'Hearth loses 1' : 'All discard');
      if (q.kind === 'look') {
        const w = g.lane.find((x) => x.id === o) as Walker;
        return el('div', {}, shapeCard(v, w, go), el('small', { class: 'lp-dim' }, w.step === LANE ? 'woods' : w.step === 1 ? 'the door' : `${w.step} steps`));
      }
      const pile = (o as { discard?: string }).discard;
      if (pile) return el('div', {}, toolCard(pile, { onclick: go }), el('small', { class: 'lp-dim' }, 'discarded'));
      return toolCard(known(v, typeof o === 'string' ? o : (o as { hand: string }).hand) ?? null, { onclick: go });
    };
    return el(
      'div',
      { class: 'lp-ask', 'data-ask': q.kind },
      el('h2', {}, QUESTIONS[q.kind] ?? q.kind),
      g.news.length > 0 && el('p', {}, g.news.at(-1) as string),
      el('div', { class: 'row' }, ...q.options.map(option)),
      q.min === 0 && el('button', { class: 'quiet', onclick: () => reply() }, 'Keep them all'),
    );
  }

  function draw(v: View): void {
    const g = v.global as unknown as TableScene;
    const h = v.local as unknown as HandScene | null;
    const seat = v.seat;
    const mine = v.phase === 'playing' && seat === g.turn;
    const free = mine && !g.waiting.length;
    const questions = h?.questions ?? [];
    const acts: HTMLElement[] = [];
    const button = (text: string, f: () => void, off = false, quiet = false) => el('button', { onclick: f, disabled: off, class: quiet ? 'quiet' : '' }, text);

    const w = g.lane.find((x) => x.id === picked);
    const card = h?.hand.includes(picked) ? picked : '';
    if (w && free) {
      if (w.face) {
        const need = SHAPES[w.face].strength;
        acts.push(button(g.push < need ? `${need} push needed` : `Drive it off (${need} push)`, () => void send('push', w.id), g.push < need));
      } else {
        if (!known(v, w.id)) acts.push(button(`Look alone (${LOOK} light)`, () => void send('look', w.id), g.light < LOOK));
        acts.push(button(`Uncover (${UNCOVER} light)`, () => void send('uncover', w.id), g.light < UNCOVER));
      }
      acts.push(button('Back', () => pick(w.id), false, true));
    } else if (card && !mine && v.phase === 'playing') {
      const face = known(v, card) as string;
      if (!TOOLS[face].lend) acts.push(button(`${TOOLS[face].title} cannot be lent`, () => {}, true));
      else if (g.players[seat as number].lent) acts.push(button('You have helped in this turn', () => {}, true));
      else acts.push(button(`Offer it to ${nameOf(v, g.turn)}`, () => void send('lend', card, true)));
      acts.push(button('Back', () => pick(card), false, true));
    } else if (free) {
      if (h?.hand.length) acts.push(button('Play all', () => void playAll()));
      acts.push(button('End turn', () => void send('end'), false, !!h?.hand.length));
    } else if (seat !== null && g.slow && v.phase === 'playing' && !questions.length) {
      acts.push(button(g.waiting.length ? 'Choose for them' : `End ${nameOf(v, g.turn)}'s turn`, () => void send('skip', null, true), false, true));
    }

    const w2 = g.waiting.filter((i) => i !== seat).map((i) => nameOf(v, i));
    const hint = v.phase !== 'playing' ? '' : questions.some((q) => !q.optional) ? '' : w2.length ? `Waiting for ${w2.join(' and ')}.` : known(v, picked) && w ? about(known(v, picked) as string) : mine ? (h?.hand.length ? `Your turn: tap cards to play them.${g.round === 1 ? ' Yellow is light, to see and to buy. Blue is push, to drive shapes off.' : ''}` : 'Tap a shape or a market card, or end your turn.') : `${nameOf(v, g.turn)}'s turn. Tap a card that can be lent to offer it.`;
    const news = [...g.news.slice(-2), ...(hint ? [hint] : [])];
    const played = g.played.length ? `Played: ${g.played.map((c) => TOOLS[c.name].title + (c.from === g.turn ? '' : ` (${c.from === seat ? 'you' : nameOf(v, c.from)})`)).join(', ')}` : '';
    const me = seat === null ? null : g.players[seat];

    const scroll = box.scrollTop;
    box.replaceChildren(
      el(
        'div',
        { class: 'lp-left' },
        el('div', { class: 'lp-stats' }, hearth(g), el('span', { class: 'lp-dim' }, woods(g))),
        lane(v, g, free ? (x) => pick(x.id) : undefined, picked),
        el('p', { class: 'lp-label' }, 'Market'),
        el('div', { class: 'lp-market' }, ...g.market.map((n, i) => toolCard(n, { cost: true, cls: free && n && TOOLS[n].cost > g.light ? 'off' : '', onclick: free && n && TOOLS[n].cost <= g.light ? () => void send('buy', i) : undefined }))),
      ),
      crew(v, g),
      el('div', { class: 'lp-news', role: 'status' }, ...news.map((t) => el('p', {}, t))),
      el('div', { class: 'lp-stats' }, el('span', { class: 'lp-count light' }, `${g.light} light`), el('span', { class: 'lp-count push' }, `${g.push} push`), el('span', { class: 'lp-dim' }, played || (me ? `Deck ${me.deck}, discard ${me.discard.length}` : ''))),
      // While one of them has to go, the hand is already up there as the choices.
      el('div', { class: 'lp-hand', hidden: questions.some((q) => q.kind === 'discard' || q.kind === 'burn') }, ...(h?.hand ?? []).map((id) => toolCard(known(v, id) ?? null, { cls: id === picked ? 'picked' : '', onclick: v.phase !== 'playing' ? undefined : free ? () => void send('play', id) : mine ? undefined : () => pick(id) }))),
      el('div', { class: 'lp-foot' }, ...questions.map((q) => question(v, g, q)), acts.length > 0 && el('div', { class: 'lp-acts' }, ...acts)),
    );
    box.scrollTop = scroll;
  }

  // Plays the hand card by card, and stops where something has to be decided.
  let playing = false;
  async function playAll(): Promise<void> {
    if (playing) return;
    playing = true;
    try {
      await playEach();
    } finally {
      playing = false;
    }
  }
  async function playEach(): Promise<void> {
    for (;;) {
      const v = last as View;
      const g = v.global as unknown as TableScene;
      const id = (v.local as unknown as HandScene).hand[0];
      if (!id || g.waiting.length || g.turn !== v.seat || v.phase !== 'playing') return;
      const version = v.version;
      if (!(await table.act('play', id))) return;
      for (let i = 0; i < 100 && (last as View).version === version; i++) await new Promise((r) => setTimeout(r, 20));
      if ((last as View).version === version) return;
    }
  }

  return {
    update(v) {
      last = v;
      draw(v);
    },
  };
}

export const help: GameModule['help'] = () =>
  el(
    'div',
    {},
    el('p', {}, 'You win together when the woods are empty and nothing is left in the lane. You lose together when the hearth goes out.'),
    el(
      'ul',
      {},
      el('li', {}, 'Each turn, every shape takes a step to the door and a new one comes out of the woods. One that gets in does its harm to the hearth.'),
      el('li', {}, 'Play your cards for light and push. Light buys cards from the market. It also shows you a shape: 1 to look alone, 2 to uncover it for everybody.'),
      el('li', {}, 'An uncovered shape can be driven off with enough push. Some do something when they are uncovered, good or bad.'),
      el('li', {}, 'Friends come in when uncovered, and warm the hearth. Do tell each other what you have seen.'),
      el('li', {}, 'On somebody else\'s turn you may offer them one card marked "can lend". You draw another one for it.'),
      el('li', {}, 'At the end of your turn you discard what is left and draw five.'),
    ),
  );

export const result: GameModule['result'] = (v) => {
  const g = v.global as unknown as TableScene;
  return g.over === 'won' ? `The lane is quiet. You all win, with ${g.hearth} left on the hearth.` : 'The hearth is out. The night wins.';
};
