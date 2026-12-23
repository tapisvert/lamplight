import { el, type TableHandle, type View } from '@tapisvert/tapis/web';
import { TOOLS } from './cards.ts';
import { type HandScene, type Otherwise, QUESTION_MS, type TableScene, TURN_MS } from './game.ts';

// What everybody at the table is told will happen.
const OTHERWISE: { [what in Otherwise]: string } = {
  hearth: 'No answer: the hearth loses 1.',
  cards: 'No answer: everybody discards.',
  discard: 'No answer: the first card in hand goes.',
  keep: 'No answer: nothing is burned.',
  look: 'No answer: the shape nearest the house is looked at.',
};

// The one who is asked may be told which card or shape it is.
function mine(v: View, g: TableScene): string | null {
  const q = (v.local as unknown as HandScene | null)?.questions.find((x) => !x.optional);
  if (!q) return null;
  const first = q.options[q.fallback[0]];
  if (q.kind === 'discard') {
    const name = v.revealed.get(first as string) as string | undefined;
    return name ? `No answer: you discard ${TOOLS[name].title}.` : null;
  }
  if (q.kind === 'look') {
    const step = g.lane.find((w) => w.id === first)?.step;
    return step === undefined ? null : `No answer: you see the one ${step === 0 ? 'on the doorstep' : `${step} step${step === 1 ? '' : 's'} away`}.`;
  }
  return null;
}

const list = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// The bar over whatever the table is waiting for: a question, or else the turn.
// The time left is the host's deadline against the host's clock, so a page that
// was opened late shows what is left and not the whole.
export class Clock {
  readonly node = el('div', { class: 'lp-clock off', role: 'timer' });
  #who = el('b', {});
  #left = el('span', {});
  #then = el('p', { class: 'then' });
  #fill = el('i', {});
  #tick: ReturnType<typeof setTimeout> | undefined;
  #table: TableHandle;

  constructor(table: TableHandle) {
    this.#table = table;
    this.node.append(el('p', { class: 'head' }, this.#who, this.#left), this.#then, el('div', { class: 'track' }, this.#fill));
  }

  // Call it once the node is on the page.
  show(v: View): void {
    clearTimeout(this.#tick);
    const g = v.global as unknown as TableScene;
    const asking = g.waiting.length > 0;
    const at = v.deadlines.find((d) => d.id === (asking ? 'question' : 'turn'))?.at;
    // A turn that has run out leaves no deadline behind. Alone, nothing comes of it.
    const late = !asking && g.slow;
    const off = v.phase !== 'playing' || (at === undefined && !late) || (!asking && g.players.length === 1);
    this.node.className = `lp-clock${off ? ' off' : ''}${asking ? ' asking' : ''}${late ? ' late' : ''}`;
    if (off) return;

    const name = (i: number) => v.seats[i]?.name ?? `seat ${i + 1}`;
    const me = v.seat;
    if (asking) {
      const others = g.waiting.filter((i) => i !== me).map(name);
      const you = me !== null && g.waiting.includes(me);
      this.#who.textContent = you ? (others.length ? `You and ${list(others)} choose` : 'Your choice') : `${list(others)} ${others.length > 1 ? 'are' : 'is'} choosing`;
      this.#then.textContent = mine(v, g) ?? (g.otherwise ? OTHERWISE[g.otherwise] : '');
    } else {
      const you = me === g.turn;
      this.#who.textContent = you ? 'Your turn' : `${name(g.turn)}'s turn`;
      this.#then.textContent = late ? `Time is up: ${you ? 'the others' : 'anybody else'} may end it.` : `At zero the others may end it${you ? ' for you' : ''}.`;
    }

    const total = asking ? QUESTION_MS : TURN_MS;
    const run = () => {
      const ms = at === undefined ? 0 : Math.max(0, Math.min(total, at - this.#table.now()));
      const s = Math.ceil(ms / 1000);
      this.#left.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      this.#fill.style.width = `${(100 * ms) / total}%`;
      if (ms > 0 && this.node.isConnected) this.#tick = setTimeout(run, 200);
    };
    run();
  }
}
