import { el, type GameModule, type TableHandle, type View } from '@tapisvert/tapis/web';
import { art } from './art.ts';
import { BITE, SHAPES, TOOLS } from './cards.ts';
import { Clock } from './clock.ts';
import { CALL, DOORSTEP, type Exit, FEED, type Fuel, fuelOf, type Fx, type Given, type HandScene, harmOf, LANE, LOOK, priceOf, QUESTION_MS, strengthOf, type TableScene, TURN_MS, UNCOVER, UNCOVER_SEEN, type Walker } from './game.ts';
import { merged, tell, tellPlays } from './log.ts';
import { fly, glide, type Places, places } from './motion.ts';

export { style } from './style.ts';
export const drawsSeats = true;

const nameOf = (v: View, seat: number) => v.seats[seat]?.name ?? `seat ${seat + 1}`;
const known = (v: View, id: string) => v.revealed.get(id) as string | undefined;
const scene = (v: View) => v.global as unknown as TableScene;
const own = (v: View) => v.local as unknown as HandScene | null;
const where = (step: number) => (step === LANE ? 'woods' : step === DOORSTEP ? 'doorstep' : step === 1 ? '1 step' : `${step} steps`);
const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

// What this player knows a shape to be: uncovered, seen in private, or nothing.
const faceOf = (v: View, w: Walker) => w.face ?? known(v, own(v)?.looks[w.id] ?? '');

// -- What the cards say, for the hint under the mouse or below the hand.

function aboutTool(name: string): string {
  const t = TOOLS[name];
  const does = [t.light && `${t.light} light`, t.push && `${t.push} push`, t.draw && `draw ${plural(t.draw, 'card')}`, t.text].filter(Boolean).join(', ');
  return `${does[0].toUpperCase()}${does.slice(1)}.${t.lend ? ' You can lend it to somebody on their turn.' : ''}${t.cost ? ` Costs ${t.cost} light.` : ''}`;
}

function aboutShape(face: string, w: Pick<Walker, 'bitten'> = { bitten: false }): string {
  const s = SHAPES[face];
  const text = s.text ? ` In the light: ${s.text}` : '';
  if (s.friend) return `A friend. Uncover it before the doorstep and it warms the hearth by 1.${text}`;
  const strength = strengthOf(w, face);
  const push = strength ? `${strength} push drives it off` : 'It takes no push';
  return `${push}.${s.gift ? '' : ` It costs the hearth ${harmOf(w, face)} if it gets in.`}${text}`;
}

function aboutWalker(v: View, w: Walker): string {
  const face = faceOf(v, w);
  const seen = w.seen.filter((s) => s !== v.seat).map((s) => nameOf(v, s));
  const others = seen.length && !w.face ? ` ${seen.join(' and ')} looked at it.` : '';
  const bite = w.bitten ? ` It was bitten: ${BITE.strength} more push, ${BITE.harm} more harm.` : '';
  if (!face) return `Nobody knows what it is until it is uncovered, or stands on the doorstep. ${LOOK} light to look alone, ${UNCOVER} to uncover it, ${UNCOVER_SEEN} if you have looked before.${w.step === 1 ? ' If it is a friend, it brings no warmth from the doorstep any more.' : ''}${bite}${others}`;
  const more = [
    w.push ? `${w.push} push is on it already.` : '',
    w.loot ? `It holds a ${TOOLS[w.loot].title}, yours if you drive it off.` : '',
    w.sits ? (w.sits > 1 ? `It sits for ${plural(w.sits - 1, 'more turn')} after this one.` : 'It gets up when this turn ends.') : '',
    w.step === DOORSTEP && w.sits < 2 ? 'It gets in when this turn ends.' : '',
  ].filter(Boolean);
  return [aboutShape(face, w), ...more].join(' ') + bite + others;
}

// -- Cards. Where they cannot be tapped they are no buttons, since a disabled
// button gives no hint either.

interface CardProps {
  key?: string;
  onclick?: () => void;
  cls?: string;
}

const pips = (n: number, cls: string) => Array.from({ length: n }, () => el('i', { class: `pip ${cls}` }));

function toolCard(name: string | null, o: CardProps & { cost?: boolean } = {}): HTMLElement {
  if (!name) return el('div', { class: 'tool none' });
  const t = TOOLS[name];
  const words = [t.draw ? `+${plural(t.draw, 'card')}` : '', t.lend ? 'can lend' : '', name === 'bell' ? 'all look' : '', name === 'tinder' ? 'burn one' : ''].filter(Boolean).join(', ');
  return el(
    o.onclick ? 'button' : 'div',
    { class: `tool ${o.cls ?? ''}`, ...(o.onclick ? { type: 'button', onclick: o.onclick } : { role: 'img' }), 'aria-label': `${t.title}. ${aboutTool(name)}`, 'data-tool': name, 'data-key': o.key, 'data-tip': `${t.title}\n${aboutTool(name)}` },
    t.title,
    el('span', { class: 'pips' }, ...pips(t.light, ''), ...pips(t.push, 'push')),
    el('span', {}, o.cost ? el('span', { class: 'cost' }, `${t.cost} light`) : null, o.cost && words ? ' ' : null, words && el('small', {}, words)),
  );
}

function shapeFace(face: string, cls = '', ...more: (Node | string | null | false | '')[]): HTMLElement {
  const s = SHAPES[face];
  return el('div', { class: `shape ${s.friend ? 'friend' : ''} ${cls}`, 'data-tip': `${s.title}\n${aboutShape(face)}` }, art(s.art ?? face) as unknown as HTMLElement, s.title, ...more);
}

function shapeCard(v: View, w: Walker, o: CardProps = {}): HTMLElement {
  const face = faceOf(v, w);
  const s = face ? SHAPES[face] : null;
  const mine = v.seat !== null && w.seen.includes(v.seat);
  const seen = w.seen.length > 1 ? `${w.seen.length} looked` : w.seen.length ? `${mine ? 'you' : nameOf(v, w.seen[0])} looked` : '';
  const tip = aboutWalker(v, w);
  return el(
    o.onclick ? 'button' : 'div',
    {
      class: `shape${w.face ? ' up' : face ? ' seen' : ''}${s?.friend ? ' friend' : ''} ${o.cls ?? ''}`,
      ...(o.onclick ? { type: 'button', onclick: o.onclick } : { role: 'img' }),
      'data-shape': face ?? 'fog',
      'data-key': o.key,
      'data-tip': `${s?.title ?? 'A shape in the fog'}\n${tip}`,
      'aria-label': `${s ? `${s.title}${w.face ? '' : ', only you know'}` : 'A shape in the fog'}. ${tip}`,
    },
    art(s?.art ?? face ?? 'fog') as unknown as HTMLElement,
    s?.title ?? '?',
    // One socket for each push it takes, filled as the push goes on.
    s && face && !s.friend && el('span', { class: 'sockets' }, ...pips(w.push, 'push'), ...pips(strengthOf(w, face) - w.push, 'socket')),
    s && face && !s.friend && el('small', {}, s.gift ? `brings ${s.gift}` : `harm ${harmOf(w, face)}`),
    w.bitten && el('small', { class: 'bite' }, 'bitten'),
    !w.face && seen && el('small', { class: 'who' }, seen),
    w.loot && el('small', { class: 'loot' }, TOOLS[w.loot].title),
    w.sits > 0 && el('small', { class: 'loot' }, w.sits > 1 ? `sits ${w.sits - 1}` : 'gets up'),
  );
}

// -- The board

function hearth(g: TableScene): HTMLElement {
  return el('div', { class: 'lp-hearth', 'data-key': 'hearth' }, el('i', { style: `width:${(100 * g.hearth) / g.hearthMax}%` }), el('span', {}, `Hearth ${g.hearth}/${g.hearthMax}`));
}

function lane(v: View, g: TableScene, pick?: (key: string) => void, picked = ''): HTMLElement {
  return el(
    'div',
    { class: 'lp-lane' },
    ...Array.from({ length: LANE + 1 }, (_, i) => {
      const step = LANE - i;
      return el(
        'div',
        { class: `lp-step${step === DOORSTEP ? ' door-step' : ''}`, 'data-step': step },
        el(
          'div',
          { class: 'place' },
          ...g.lane.filter((w) => w.step === step).map((w) => {
            const key = `shape ${w.id}`;
            return shapeCard(v, w, { key, onclick: pick && (() => pick(key)), cls: key === picked ? 'picked' : '' });
          }),
        ),
        el('span', {}, where(step)),
      );
    }),
  );
}

const EXITS: { [how in Exit]: string } = { driven: 'driven off', gone: 'went away', friend: 'came in', in: 'got in' };

// Where things end up: the pot of light, the pot of push, the shapes that have
// left and the fire.
function pots(g: TableScene, show?: { gone(): void; fire(): void }): HTMLElement {
  const pot = (what: 'light' | 'push') =>
    el(
      'div',
      { class: `pot ${what}`, 'data-key': what, 'data-tip': what === 'light' ? 'Light\nTo look, to uncover, to buy and to burn. What is left at the end of the turn is lost.' : 'Push\nTo drive off what stands in the light. It stays on a shape, but what is left in the pot at the end of the turn is lost.' },
      el('b', { class: `lp-count ${what}` }, `${g[what]} ${what}`),
      el('span', { class: 'pips' }, ...pips(Math.min(g[what], 12), what === 'push' ? 'push' : '')),
    );
  const last = g.gone.at(-1);
  const burnt = g.burnt.at(-1);
  return el(
    'div',
    { class: 'lp-pots' },
    pot('light'),
    pot('push'),
    el(
      show ? 'button' : 'div',
      { class: 'pile', 'data-key': 'gone', onclick: show?.gone, 'data-tip': last ? `${SHAPES[last.face].title}, ${EXITS[last.how]}\n${aboutShape(last.face)}` : 'Shapes that have left\nThe last one lies on top.' },
      last ? (art(SHAPES[last.face].art ?? last.face) as unknown as HTMLElement) : null,
      el('span', {}, el('b', {}, last ? SHAPES[last.face].title : 'Gone'), el('small', {}, last ? EXITS[last.how] : 'nobody yet')),
      el('em', {}, String(g.gone.length)),
    ),
    el(
      show ? 'button' : 'div',
      { class: 'pile fire', 'data-key': 'fire', onclick: show?.fire, 'data-tip': 'The fire\nCards that were burned are out of the game. A thin deck comes round faster.' },
      art('fire') as unknown as HTMLElement,
      el('span', {}, el('b', {}, burnt ? TOOLS[burnt].title : 'Fire'), el('small', {}, burnt ? 'burned' : 'empty')),
      el('em', {}, String(g.burnt.length)),
    ),
  );
}

function crew(v: View, g: TableScene, piles = false): HTMLElement {
  return el(
    'ul',
    { class: 'lp-crew' },
    ...g.players.map((p, i) => {
      const me = i === v.seat;
      const note = g.waiting.includes(i) ? (me ? ' choose' : ' is choosing') : !v.seats[i]?.connected ? ' is away' : p.lent ? (me ? ' have helped' : ' has helped') : '';
      return el(
        'li',
        { class: `${g.turn === i ? 'turn' : ''}${v.seats[i]?.connected ? '' : ' away'}`, 'data-seat': i, 'data-key': `seat ${i}` },
        `${me ? 'You' : nameOf(v, i)}${note}`,
        piles && el('small', {}, `Hand ${p.hand}, deck ${p.deck}, discard ${p.discard.length}`),
      );
    }),
  );
}

function played(v: View, g: TableScene): HTMLElement {
  return el(
    'div',
    { class: 'lp-played', 'data-key': 'played' },
    el('span', { class: 'lp-dim' }, g.played.length ? 'Played' : 'Nothing played yet'),
    ...g.played.map((c) => el('span', { class: 'chip', 'data-tip': `${TOOLS[c.name].title}\n${aboutTool(c.name)}` }, TOOLS[c.name].title, c.from !== g.turn && el('small', {}, ` ${c.from === v.seat ? 'you' : nameOf(v, c.from)}`))),
  );
}

const woods = (g: TableScene) => (g.woods ? `${g.woods} in the woods` : 'The woods are empty');

// -- The log. It is kept from one redraw to the next and only grows.

class Log {
  readonly node = el('div', { class: 'lp-log', role: 'log' });
  #n = 0;
  #seat: number | null = null;
  #plays: string[] = []; // of the line at the end
  // The entries nobody has read yet.
  add(v: View) {
    const g = scene(v);
    // Somebody else's eyes from here on: a player got their seat back.
    const reread = v.seat !== this.#seat;
    if (reread) {
      this.#seat = v.seat;
      this.#n = 0;
      this.#plays = [];
      this.node.replaceChildren();
    }
    const fresh = merged(g.log, own(v)?.log).filter((e) => e.n > this.#n);
    for (const e of fresh) {
      this.#n = e.n;
      const own_ = own(v)?.log.some((x) => x.n === e.n);
      const say = (text: string) => tell(text, v.seat, (s) => nameOf(v, s));
      if (e.plays && this.#plays.length) {
        this.#plays.push(...e.plays);
        (this.node.lastElementChild as HTMLElement).textContent = say(tellPlays(this.#plays, Number(/^@(\d+)/.exec(e.text)?.[1])));
        continue;
      }
      this.#plays = [...(e.plays ?? [])];
      this.node.append(el('p', { class: `${e.head ? 'head' : ''}${own_ ? ' own' : ''}` }, say(e.text)));
    }
    return reread ? [] : fresh;
  }
}

// -- Things in motion

function animate(v: View, box: HTMLElement, before: Places, after: Places, fx: Fx[]): void {
  const at = (key: string | undefined) => (key ? (before.get(key) ?? after.get(key)) : undefined);
  let delay = 0;
  for (const f of fx) {
    for (const what of ['light', 'push'] as const) {
      const n = f[what] ?? 0;
      for (let i = 0; i < Math.min(Math.abs(n), 6); i++) {
        const pip = el('i', { class: `pip big ${what === 'push' ? 'push' : ''}` });
        const pot = at(what);
        const [from, to] = n > 0 ? [at(f.at) ?? at('played'), pot] : [pot, f.at ? at(f.at) : at('gone')];
        fly(pip, from, to, { delay: delay + i * 70, shrink: 1 });
      }
    }
    if (f.card) fly(toolCard(f.card, { cls: 'ghost' }), at(f.at) ?? at(`seat ${scene(v).turn}`), at(f.to), { delay, shrink: 0.3 });
    if (f.gone) {
      const face = scene(v).gone.find((x) => x.id === f.gone)?.face;
      if (f.to === 'woods') fly(el('div', { class: 'shape ghost' }, art('fox') as unknown as HTMLElement), at(`shape ${f.gone}`), after.get('woods'), { delay, pause: 500 });
      // Long enough to read a card that nobody had seen before.
      if (face) fly(shapeFace(face, 'up ghost', f.why ? el('small', { class: 'bite' }, f.why) : null), at(`shape ${f.gone}`), after.get('gone') ?? at(`shape ${f.gone}`), { delay, pause: f.why ? 2600 : 1100, shrink: 0.4 });
    }
    if (f.to === 'hearth') box.querySelector('.lp-hearth')?.animate([{ filter: 'none' }, { filter: 'brightness(1.8)' }, { filter: 'none' }], { duration: 700, delay });
    delay += 180;
  }
}

// The hint follows the mouse. On a screen in the middle of the table, a tap
// opens it and another one closes it.
function hints(box: HTMLElement, tap: boolean): () => void {
  const tip = el('div', { class: 'tip', role: 'tooltip', hidden: true });
  document.body.append(tip);
  let x = -1;
  let y = -1;
  const show = (e: Element | null | undefined) => {
    const t = e?.closest<HTMLElement>('[data-tip]');
    tip.hidden = !t || !box.contains(t);
    if (!t || tip.hidden) return;
    const [title, ...text] = (t.dataset.tip as string).split('\n');
    tip.replaceChildren(el('b', {}, title), text.join(' '));
    const r = t.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, r.x + r.width / 2 - width / 2))}px`;
    tip.style.top = `${r.y - height - 8 > 0 ? r.y - height - 8 : Math.min(innerHeight - height - 8, r.bottom + 8)}px`;
  };
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    [x, y] = [e.clientX, e.clientY];
    show(e.target as Element);
  });
  box.addEventListener('pointerleave', () => {
    x = -1;
    if (!tap) show(null);
  });
  if (tap) {
    box.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse') return;
      const t = document.elementFromPoint(e.clientX, e.clientY);
      const same = !tip.hidden && x === e.clientX && y === e.clientY;
      [x, y] = [e.clientX, e.clientY];
      show(same ? null : t);
    });
  }
  // After a redraw something else may lie under the mouse.
  return () => show(x < 0 ? null : document.elementFromPoint(x, y));
}

export const active: GameModule['active'] = (v) => {
  const g = scene(v);
  return g.waiting.length ? g.waiting : [g.turn];
};

export const mount: GameModule['mount'] = (root, table) => {
  const box = el('div', { class: 'lamp' });
  root.append(box);
  const log = new Log();
  const clock = new Clock(table);
  const hint = hints(box, table.screen === 'table');
  const paint = table.screen === 'table' ? (v: View) => drawTable(box, v, log, clock.node) : phone(box, table, log, clock.node);
  let first = true;
  return {
    update(v) {
      const before = places(box);
      const fresh = log.add(v);
      paint(v);
      clock.show(v);
      log.node.scrollTop = log.node.scrollHeight;
      const after = places(box);
      if (!first) {
        glide(box, before);
        animate(v, box, before, after, fresh.flatMap((e) => e.fx ?? []));
      }
      first = false;
      hint();
    },
  };
};

function drawTable(box: HTMLElement, v: View, log: Log, clock: HTMLElement): void {
  const g = scene(v);
  box.replaceChildren(
    clock,
    el('div', { class: 'lp-stats' }, hearth(g), el('span', { class: 'lp-dim', 'data-key': 'woods' }, woods(g))),
    lane(v, g),
    el('div', { class: 'lp-low' }, pots(g), el('div', { class: 'lp-market' }, ...g.market.map((n, i) => toolCard(n, { cost: true, key: `market ${i}` })))),
    crew(v, g, true),
    el('div', { class: 'lp-talk' }, played(v, g), log.node),
  );
}

const QUESTIONS: { [kind: string]: string } = {
  discard: 'Choose a card to discard',
  burn: 'Burn a card for good?',
  hound: 'Who pays?',
  look: 'Which shape do you look at?',
};

// There a page shows everything, whatever else is on the table.
const roomy = matchMedia('(min-width: 900px) and (min-height: 501px)');

// How many cards lie side by side: two rows of large ones beat one of slivers.
const across = (n: number, large: boolean) => (n > 8 ? 5 : n > 6 ? 4 : large ? 3 : n > 5 ? 4 : Math.max(n, 4));

// The card in hand that an answer has given away.
const goes = (x: Given) => (x.kind === 'discard' ? x.pick : x.kind === 'burn' ? (x.pick as { hand?: string } | null)?.hand : undefined);

function saying(v: View, g: TableScene, x: Given): string {
  if (x.kind === 'look') {
    const w = g.lane.find((y) => y.id === x.pick);
    return w ? `You look at the one ${w.step === LANE ? 'by the woods' : `${where(w.step)} away`}.` : '';
  }
  if (x.pick === null) return 'You keep them all.';
  const f = x.pick as Fuel;
  const name = typeof x.pick === 'string' ? known(v, x.pick) : 'hand' in f ? known(v, f.hand) : 'played' in f ? g.played.find((c) => c.id === f.played)?.name : f.discard;
  return name ? `You ${x.kind} ${TOOLS[name].title}.` : '';
}

function phone(box: HTMLElement, table: TableHandle, log: Log, clock: HTMLElement): (v: View) => void {
  let picked = '';        // data-key of what the player has tapped
  let feeding = false;    // choosing a card for the fire
  let shopping = false;   // the market is open, where it is not always
  let last: View | null = null;
  let tapped: Element | null = null;
  box.addEventListener('click', (e) => (tapped = (e.target as Element).closest('button')), true);
  const again = () => last && draw(last);
  // Somebody in another room does not see the screen in the middle.
  const KEY = 'lamplight.whole';
  let whole = false;
  try {
    whole = localStorage.getItem(KEY) === '1';
  } catch {
    // Storage can be blocked.
  }
  const keep = (on: boolean) => {
    try {
      localStorage.setItem(KEY, on ? '1' : '');
    } catch {
      // It holds until the page is closed.
    }
  };
  const pick = (key: string) => {
    picked = picked === key ? '' : key;
    if (!picked && !key) shopping = false;
    feeding = false;
    again();
  };
  const send = async (action: string, args: unknown = null, any = false) => {
    // The table answers in its own time; that the tap counted shows at once.
    tapped?.classList.add('sent');
    tapped = null;
    // One goes on with the same shape: from looking to uncovering to pushing.
    if (!['look', 'uncover', 'push', 'answer'].includes(action)) picked = '';
    feeding = false;
    shopping = false;
    if (!(await table.act(action, args as never, any))) again();
  };

  function list(title: string, items: HTMLElement[], empty: string): void {
    const box = el('dialog', { class: 'lp-list', onclose: () => box.remove(), onclick: (e: Event) => e.target === box && box.remove() }, el('h2', {}, title), el('div', { class: 'scroll' }, ...(items.length ? items : [el('p', {}, empty)])), el('button', { onclick: () => box.remove() }, 'Close'));
    document.body.append(box);
    box.showModal();
  }
  const line = (card: HTMLElement, title: string, text: string) => el('div', { class: 'row' }, card, el('div', {}, el('b', {}, title), el('p', {}, text)));
  const showGone = (g: TableScene) => list('Shapes that have left', [...g.gone].reverse().map((x) => line(shapeFace(x.face, 'up'), `${SHAPES[x.face].title}, ${EXITS[x.how]}`, aboutShape(x.face))), 'Nobody yet. The last one to leave will lie on top.');
  const showCards = (title: string, names: string[], empty: string) => list(title, [...names].reverse().map((n) => line(toolCard(n), TOOLS[n].title, aboutTool(n))), empty);
  const showLog = () => {
    const copy = log.node.cloneNode(true) as HTMLElement;
    copy.className = 'lp-log all';
    list('What has happened', [copy], '');
    copy.scrollIntoView({ block: 'end' });
  };

  function question(v: View, g: TableScene, q: HandScene['questions'][number], lite: boolean): HTMLElement {
    // An answer stays right whatever the others do meanwhile.
    const reply = (...picks: number[]) => void send('answer', { id: q.id, picks }, true);
    if (q.kind === 'offer') {
      const { from, card } = q.about as { from: number; card: string };
      const face = known(v, card);
      return el(
        'div',
        { class: 'lp-ask', 'data-ask': 'offer' },
        el('h2', {}, `${nameOf(v, from)} offers you a card`),
        el('div', { class: 'row' }, toolCard(face ?? null), el('button', { onclick: () => reply(0) }, 'Take it'), el('button', { class: 'quiet', onclick: () => reply(1) }, 'No, thanks')),
        face && el('p', {}, aboutTool(face)),
      );
    }
    const option = (o: unknown, i: number): HTMLElement => {
      const go = () => reply(i);
      if (q.kind === 'hound') return el('button', { onclick: go }, o === 'hearth' ? 'Hearth loses 1' : 'All discard');
      if (q.kind === 'look') {
        const w = g.lane.find((x) => x.id === o) as Walker;
        return el('div', {}, shapeCard(v, w, { onclick: go }), el('small', { class: 'lp-dim' }, where(w.step)));
      }
      return typeof o === 'string' ? toolCard(known(v, o) ?? null, { onclick: go }) : fuelCard(v, o as Fuel, go);
    };
    // What it was that asks, since it may have left already.
    const cause = (q.about as { cause?: string } | null)?.cause ?? '';
    return el(
      'div',
      { class: 'lp-ask', 'data-ask': q.kind },
      SHAPES[cause] ? el('div', { class: 'cause' }, shapeFace(cause, 'up'), el('div', {}, el('h2', {}, QUESTIONS[q.kind]), el('p', {}, `${SHAPES[cause].title}: ${SHAPES[cause].text}`))) : el('h2', {}, QUESTIONS[q.kind]),
      el('div', { class: 'row', style: `--n:${across(q.options.length, lite)}` }, ...q.options.map(option)),
      q.min === 0 && el('button', { class: 'quiet', onclick: () => reply() }, 'Keep them all'),
    );
  }

  function fuelCard(v: View, f: Fuel, onclick: () => void): HTMLElement {
    if ('hand' in f) return toolCard(known(v, f.hand) ?? null, { onclick });
    const played = 'played' in f;
    const name = played ? scene(v).played.find((c) => c.id === f.played)?.name : f.discard;
    return el('div', {}, toolCard(name ?? null, { onclick }), el('small', { class: 'lp-dim' }, played ? 'played' : 'discarded'));
  }

  function fuel(v: View, h: HandScene, discard: string[], lite: boolean): HTMLElement {
    const choice = fuelOf(h.hand, scene(v).played, discard, v.seat as number);
    return el(
      'div',
      { class: 'lp-ask', 'data-ask': 'feed' },
      el('h2', {}, `Burn a card for ${FEED} light`),
      el('p', {}, 'It is gone for good, and the better ones come round sooner. One a turn.'),
      el(
        'div',
        { class: 'row', style: `--n:${across(choice.length, lite)}` },
        ...choice.map((f) => fuelCard(v, f, () => void send('feed', f))),
      ),
      el('button', { class: 'quiet', onclick: () => pick('') }, 'Back'),
    );
  }

  function draw(v: View): void {
    last = v;
    const g = scene(v);
    const h = own(v);
    const seat = v.seat;
    const playing_ = v.phase === 'playing';
    const mine = playing_ && seat === g.turn;
    const free = mine && !g.waiting.length;
    const questions = h?.questions ?? [];
    const me = seat === null ? null : g.players[seat];
    const acts: HTMLElement[] = [];
    const button = (text: string, f: () => void, off = false, quiet = false) => el('button', { onclick: f, disabled: off, class: quiet ? 'quiet' : '' }, text);

    const [kind, ref] = picked.split(/ (.*)/);
    const w = kind === 'shape' ? g.lane.find((x) => x.id === ref) : undefined;
    const slot = kind === 'market' ? Number(ref) : -1;
    const good = g.market[slot];
    const card = kind === 'card' && h?.hand.includes(ref) ? ref : '';
    if (!w && !good && !card) picked = '';
    if (!free) feeding = shopping = false;
    // What the screen in the middle shows need not be here as well, except for
    // the lane: one points at it, and what a player saw alone is only here.
    const small = v.tableScreens > 0 && !roomy.matches;
    const lite = small && !whole;
    const asked = questions.some((q) => !q.optional);
    const choosing = asked || feeding;

    let tip: [string, string] | null = null;
    // A question comes first; what was tapped waits until it is answered.
    if (asked) tip = null;
    else if (w) {
      const face = faceOf(v, w);
      tip = [face ? SHAPES[face].title : 'A shape in the fog', aboutWalker(v, w)];
      if (free && w.face && SHAPES[w.face].friend) acts.push(button(`Call it in (${CALL} light)`, () => void send('call', w.id), g.light < CALL));
      else if (free && w.face) {
        const left = strengthOf(w, w.face) - w.push;
        if (g.push >= left) acts.push(button(left ? `Drive it off (${left} push)` : 'Send it away', () => void send('push', w.id)));
        else acts.push(button(g.push ? `Put ${g.push} push on it, ${left - g.push} to go` : `${left} push to go, you have none`, () => void send('push', w.id), !g.push));
      } else if (free && seat !== null) {
        const price = priceOf(w, seat);
        if (!w.seen.includes(seat)) acts.push(button(`Look alone (${LOOK} light)`, () => void send('look', w.id), g.light < LOOK));
        acts.push(button(`Uncover (${price} light)`, () => void send('uncover', w.id), g.light < price));
      }
    } else if (good) {
      tip = [TOOLS[good].title, aboutTool(good)];
      if (free) acts.push(button(g.light < TOOLS[good].cost ? `Costs ${TOOLS[good].cost}, you have ${g.light}` : `Buy it (${TOOLS[good].cost} light)`, () => void send('buy', slot), g.light < TOOLS[good].cost));
    } else if (card) {
      const face = known(v, card) as string;
      tip = [TOOLS[face].title, aboutTool(face)];
      if (free) acts.push(button('Play it', () => void send('play', card)));
      else if (playing_ && !mine) {
        if (!TOOLS[face].lend) acts.push(button('It cannot be lent', () => {}, true));
        else if (me?.lent) acts.push(button('You have helped in this turn', () => {}, true));
        else acts.push(button(`Offer it to ${nameOf(v, g.turn)}, draw another`, () => void send('lend', { card, to: g.turn }, true)));
      }
    }
    if (tip) acts.push(button('Back', () => pick(picked), false, true));
    else if (shopping) acts.push(button('Back', () => pick(''), false, true));
    else if (free && !asked) {
      if (h?.hand.length) acts.push(button('Play all', () => void playAll()));
      if (lite) acts.push(button('Buy', () => ((shopping = true), again()), g.market.every((n) => !n || TOOLS[n].cost > g.light), true));
      if (g.fed) acts.push(button('Burned one', () => {}, true, true));
      else acts.push(button(lite ? 'Burn a card' : `Burn a card (${FEED} light)`, () => ((feeding = true), again()), g.light < FEED, true));
      acts.push(button('End turn', () => void send('end'), false, !!h?.hand.length));
    } else if (seat !== null && g.slow && playing_ && !questions.length) {
      acts.push(button(g.waiting.length ? 'Choose for them' : `End ${nameOf(v, g.turn)}'s turn`, () => void send('skip', g.waiting.length ? 'question' : 'turn', true), false, true));
    }

    const others = g.waiting.filter((i) => i !== seat).map((i) => nameOf(v, i));
    const given = h?.given;
    const door = g.lane.filter((x) => x.step === DOORSTEP && x.face && !SHAPES[x.face].friend && !SHAPES[x.face].gift && x.sits < 2);
    const prompt = !playing_ || asked ? '' : shopping ? 'What you buy goes on your discard pile. Tap a card to see what it does.' : others.length ? `${given ? `${saying(v, g, given)} ` : ''}Waiting for ${others.join(' and ')}.` : mine
      ? h?.hand.length ? `Your turn: play your cards for light and push. Tap anything to see what it does.` : door.length ? `${door.map((x) => SHAPES[x.face as string].title).join(' and ')} on the doorstep: it gets in when you end your turn.` : 'Tap a shape or a market card, or end your turn.'
      : `${nameOf(v, g.turn)}'s turn.${seat === null ? '' : ' Tap a card that can be lent to offer it.'}`;

    const market = () =>
      el('div', { class: 'lp-market', 'aria-label': 'Market' }, ...g.market.map((n, i) => {
        const key = `market ${i}`;
        return toolCard(n, { cost: true, key, cls: `${free && n && TOOLS[n].cost > g.light ? 'off' : ''}${picked === key ? ' picked' : ''}`, onclick: () => pick(key) });
      }));
    const piles = { gone: () => showGone(scene(last as View)), fire: () => showCards('Burned cards', scene(last as View).burnt, 'Nothing yet. A thin deck comes round faster.') };
    const quiet = (text: string, onclick: () => void) => el('button', { class: 'lp-pile', type: 'button', onclick }, text);
    const deck = me && quiet(`Deck ${me.deck}, discard ${me.discard.length}`, () => showCards('Your discard pile', scene(last as View).players[seat as number].discard, 'It is empty.'));
    const swap = small && quiet(whole ? 'Hand only' : 'Whole table', () => {
      whole = !whole;
      keep(whole);
      again();
    });

    const scroll = box.scrollTop;
    box.classList.toggle('lite', lite);
    box.classList.toggle('choosing', choosing);
    box.replaceChildren(
      clock,
      el(
        'div',
        { class: 'lp-left' },
        !lite && el('div', { class: 'lp-stats' }, hearth(g), el('span', { class: 'lp-dim', 'data-key': 'woods' }, woods(g))),
        lane(v, g, pick, picked),
        pots(g, piles),
        !lite && market(),
      ),
      el(
        'div',
        { class: 'lp-talk' },
        !lite && crew(v, g),
        !lite && el('div', { class: 'lp-logbox' }, log.node),
      ),
      el(
        'div',
        { class: 'lp-mine' },
        el('div', { class: 'lp-stats' }, !lite && played(v, g), el('span', { class: 'lp-links' }, swap, quiet('Log', showLog), deck)),
        shopping && market(),
        // While one of them has to go, the hand is already up there as the choices.
        el('div', { class: 'lp-hand', style: `--n:${across(h?.hand.length ?? 0, lite)}`, hidden: feeding || shopping || questions.some((q) => q.kind === 'discard' || q.kind === 'burn') }, ...(h?.hand ?? []).map((id) => {
          const key = `card ${id}`;
          // The first tap says what it does, the second plays it.
          return toolCard(known(v, id) ?? null, { key, cls: `${key === picked ? 'picked' : ''}${given && goes(given) === id ? ' going' : ''}`, onclick: () => (free && picked === key ? void send('play', id) : pick(key)) });
        })),
        el(
          'div',
          { class: 'lp-foot' },
          ...questions.map((q) => question(v, g, q, lite)),
          feeding && h && me && fuel(v, h, me.discard, lite),
          !feeding && (tip ? el('p', { class: 'lp-tip', role: 'status' }, el('b', {}, tip[0]), ' ', tip[1]) : prompt && el('p', { class: 'lp-dim', role: 'status' }, prompt)),
          !feeding && acts.length > 0 && el('div', { class: 'lp-acts' }, ...acts),
        ),
      ),
    );
    box.scrollTop = scroll;
    log.node.scrollTop = log.node.scrollHeight;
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
      const g = scene(v);
      const id = own(v)?.hand[0];
      if (!id || g.waiting.length || g.turn !== v.seat || v.phase !== 'playing') return;
      const version = v.version;
      if (!(await table.act('play', id))) return;
      for (let i = 0; i < 100 && (last as View).version === version; i++) await new Promise((r) => setTimeout(r, 20));
      if ((last as View).version === version) return;
    }
  }

  return draw;
}

export const help: GameModule['help'] = () =>
  el(
    'div',
    {},
    el('p', {}, 'You win together when the woods are empty and nothing is left in the lane. You lose together when the hearth goes out.'),
    el(
      'ul',
      {},
      el('li', {}, 'Every turn a shape steps out of the woods, now and then two. It pushes on the one in front, and that one on the next, up to the first gap. When the woods are empty, the last ones come by themselves.'),
      el('li', {}, 'What is pushed onto the doorstep shows itself and does what it says. You have that one turn to deal with it. Then it gets in and does its harm to the hearth.'),
      el('li', {}, 'Play your cards for light and push. What is left in the pots at the end of your turn is lost.'),
      el('li', {}, `Light: ${LOOK} to look at a shape alone, ${UNCOVER} to uncover it for everybody, or ${UNCOVER_SEEN} if you have looked at it before. It also buys cards from the market, and once a turn ${FEED} light burns a card for good: from your hand, your discard pile, or one you have just played.`),
      el('li', {}, 'Push drives off what stands in the light. It stays on the shape, so a big one can be worn down by several players.'),
      el('li', {}, `Friends come in when you uncover them, bring something and warm the hearth. One that is dragged out onto the doorstep still brings it, but no warmth. One that stands in the light already can be called in for ${CALL} light.`),
      el('li', {}, 'The shapes get worse as the night goes on. And there is one fox in every game, of several kinds. It may be anywhere, and nobody knows which it is.'),
      el('li', {}, 'Tell each other what you have seen. On somebody else\'s turn you may offer them one card marked "can lend".'),
      el('li', {}, el('b', {}, 'Lending costs you nothing: when they take the card, you draw another one at once.')),
      el('li', {}, 'At the end of your turn you discard what is left and draw five.'),
      el('li', {}, `The bar at the top is the clock. A choice waits ${QUESTION_MS / 1000} seconds and then takes what the bar says. A turn has ${TURN_MS / 60_000} minutes, then the others may end it.`),
    ),
  );

export const result: GameModule['result'] = (v) => {
  const g = scene(v);
  return g.over === 'won' ? `The lane is quiet. You all win, with ${g.hearth} left on the hearth.` : 'The hearth is out. The night wins.';
};
