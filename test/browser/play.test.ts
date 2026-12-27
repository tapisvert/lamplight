import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Game, serveGame, type Table } from '@tapisvert/tapis';
import { type Browser, chromium, type Page } from 'playwright';
import type { State } from '../../src/game.ts';
import { rigged } from '../rig.ts';

let browser: Browser;
before(async () => {
  browser = await chromium.launch();
});
after(() => browser.close());

const SIZES = [[390, 844], [360, 640], [740, 360]];

async function sit(names: string[], game: Game<State>) {
  const { host, table, webPort } = await serveGame(game, {
    id: 'lamplight',
    web: { title: 'Lamplight', module: new URL('../../src/web.ts', import.meta.url) },
    bind: '127.0.0.1',
    port: 0,
    webPort: 0,
    print: () => {},
  });
  const url = `http://127.0.0.1:${webPort}/`;
  const errors: string[] = [];
  const open = async (width: number, height: number, address = url) => {
    const page = await (await browser.newContext({ viewport: { width, height }, isMobile: address === url, hasTouch: true })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(address);
    return page;
  };
  const tablet = await open(1180, 820, `${url}t/lamplight/table`);
  const phones: Page[] = [];
  for (const [i, name] of names.entries()) {
    const p = await open(SIZES[i][0], SIZES[i][1]);
    await p.fill('input[name=name]', name);
    await p.tap('.join button');
    await p.waitForSelector('text=You are in');
    phones.push(p);
  }
  if (table.phase === 'waiting') await phones[0].tap('.start');
  await Promise.all([tablet, ...phones].map((p) => p.waitForSelector('.lp-lane')));
  const close = async () => {
    for (const c of browser.contexts()) await c.close();
    await host.close();
    assert.deepEqual(errors, []);
  };
  return { url, table: table as Table<State>, tablet, phones, state: () => table.store?.game as State, close };
}

const DECK = ['hand', 'spark', 'spark', 'spark', 'spark', 'stick', 'spark', 'spark', 'stick', 'stick'];

test('a turn with three phones: look alone, uncover, a question to everybody, a reload, a card on loan', async () => {
  const g = await sit(['Ann', 'Bob', 'Cat'], rigged(3, ['gust', 'moth', 'badger'], DECK));
  const [ann, bob, cat] = g.phones;
  try {
    // Ann plays her hand and looks at the shape by herself.
    await ann.tap('text=Play all');
    await ann.waitForSelector('.lp-count >> text="4 light"');
    await ann.tap('.shape');
    await ann.waitForSelector('text=/Nobody knows what it is/');
    await ann.tap('text=/Look alone/');
    await ann.waitForSelector('.lp-lane [data-shape=gust]');
    await g.tablet.waitForSelector('.lp-count >> text="3 light"');
    assert.equal(await g.tablet.locator('[data-shape=fog]').count(), 1);
    await bob.waitForSelector('text=Ann looks at the shape');
    assert.ok(!/gust/i.test(await bob.content()), "Bob's page knows nothing");
    // Uncovering it asks everybody who holds a card. Ann has none left.
    await ann.waitForSelector('.lp-tip >> text=/In the light: Everybody discards/');
    await ann.tap('text="Uncover (1 light)"');
    await ann.waitForSelector('text=Waiting for Bob and Cat.');
    await g.tablet.waitForSelector('[data-key=gone] >> text=Gust');
    // The question says who asks, fits the short phone and is still there after a reload.
    await bob.waitForSelector('[data-ask=discard]');
    await bob.reload();
    const ask = await bob.waitForSelector('[data-ask=discard]');
    assert.match(await ask.innerText(), /Gust: Everybody discards/);
    const box = await ask.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= 640, JSON.stringify(box));
    await bob.tap('[data-ask=discard] [data-tool=spark]');
    await ann.waitForSelector('text=Waiting for Cat.');
    // Bob's card goes when Cat has chosen too. Until then he sees that his choice counts.
    await bob.waitForSelector('text="You discard Spark. Waiting for Cat."');
    assert.equal(await bob.locator('.lp-hand .tool.going').count(), 1);
    assert.equal(await cat.locator('.tool.going').count(), 0);
    await cat.tap('[data-ask=discard] [data-tool=stick] , [data-ask=discard] [data-tool=spark]');
    await ann.waitForSelector('text="End turn"');
    // The pile shows what has left.
    await ann.tap('[data-key=gone]');
    await ann.waitForSelector('dialog >> text=Gust, went away');
    await ann.tap('dialog >> text=Close');
    // Cat offers a card; only Ann sees it.
    await cat.tap('.lp-hand [data-tool=hand]');
    await cat.tap('text=Offer it to Ann');
    await ann.waitForSelector('text=Cat offers you a card');
    await bob.waitForSelector('text=Cat offers Ann a card');
    assert.equal(await bob.locator('[data-ask=offer]').count(), 0);
    await ann.tap('text=Take it');
    await ann.waitForSelector('.lp-count >> text="2 push"');
    await g.tablet.waitForSelector('text=Cat has helped');
    await ann.tap('text="End turn"');
    await bob.waitForSelector('text=/Your turn/');
  } finally {
    await g.close();
  }
});

test('a shape stays selected from uncovering it to pushing on it, through its own question', async () => {
  const g = await sit(['Ann'], rigged(1, ['hound', 'moth'], ['spark', 'spark', 'stick', 'stick', 'spark']));
  const [ann] = g.phones;
  try {
    await ann.tap('text=Play all');
    await ann.waitForSelector('.lp-count >> text="3 light"');
    await ann.tap('.shape');
    await ann.tap('text="Uncover (2 light)"');
    await ann.tap('text="Hearth loses 1"');
    await ann.tap('text="Put 2 push on it, 3 to go"');
    await ann.waitForSelector('text="3 push to go, you have none"');
    assert.equal(await ann.locator('.shape.picked .pip.push').count(), 2);
    assert.equal(g.state().hearth, 10);
    // On to the doorstep, where the page says what is about to happen.
    const s = g.state();
    s.lane[0].step = 1;
    s.lane.push(...[2, 3, 4, 5].map((step) => ({ ...structuredClone(s.lane[0]), id: s.woods.splice(1, 1)[0], step, face: null, push: 0 })));
    await ann.tap('text="Back"');
    await ann.tap('text="End turn"');
    await ann.waitForSelector('[data-step="0"] [data-shape=hound]');
    await ann.tap('text=Play all');
    await ann.waitForSelector('text=/Hound on the doorstep: it gets in when you end your turn/');
    await g.tablet.tap('[data-shape=hound]');
    await g.tablet.waitForSelector('.tip >> text=/2 push is on it already/');
  } finally {
    await g.close();
  }
});

test('in a computer browser: hints under the mouse, the whole log, private lines in it', async () => {
  const g = await sit(['Ann'], rigged(1, ['moth', 'badger'], ['spark', 'spark', 'stick', 'stick', 'spark']));
  try {
    const link = `${g.url}t/lamplight/#seat=${g.table.save().seats[0].token}`;
    const desk = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await desk.goto(link);
    await desk.hover('.lp-market .tool');
    await desk.waitForSelector('.tip >> text=/Costs \\d light/');
    await desk.click('text=Play all');
    await desk.waitForSelector('text="You play Spark x3, Stick x2: 3 light, 2 push."');
    await desk.click('.shape');
    await desk.click('text=/Look alone/');
    await desk.waitForSelector('.lp-log .own >> text=You see a Moth.');
    await g.tablet.waitForSelector('text=Ann looks at the shape by the woods.');
    assert.ok(!/Moth/.test(await g.tablet.innerText('body')));
    await desk.click('text="Back"');
    await desk.click('.lp-acts >> text=/Burn a card/');
    await desk.click('[data-ask=feed] .tool');
    await desk.waitForSelector('[data-key=fire] >> text=burned');
    // Nothing is cut off.
    const cut = await desk.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight);
    assert.equal(cut, false);
  } finally {
    await g.close();
  }
});

test('the market, and a night that ends well', async () => {
  const g = await sit(['Ann', 'Bob'], rigged(2, ['moth'], DECK));
  const [ann] = g.phones;
  try {
    await ann.tap('text=Play all');
    await ann.waitForSelector('.lp-count >> text="4 light"');
    assert.equal(await ann.locator('.lp-market .tool').count(), 5);
    // The first tap only says what it is.
    const card = ann.locator('.lp-market .tool:not(.off)').first();
    const name = await card.getAttribute('data-tool');
    await card.tap();
    assert.equal(g.state().light, 4);
    await ann.tap('text=/^Buy it/');
    await ann.waitForSelector('text=/^You buy an? /'); // a market price reads like the pot does
    assert.ok(g.state().players[0].discard.includes(name as string));
    // Skip to the last shape of the night.
    const s = g.state();
    s.woods.length = 0;
    s.light = 3;
    s.push = 1;
    assert.ok(g.table.act(g.table.save().seats[0].token, 'feed', { discard: name }).accepted);
    await ann.tap('.shape');
    await ann.tap('text=/^Uncover/');
    await ann.tap('text=/Drive it off/');
    await ann.waitForSelector('text=/You all win/');
    await g.tablet.waitForSelector('text=/You all win/');
    await ann.tap('text=Play again');
    await ann.waitForSelector('[data-shape=fog]');
  } finally {
    await g.close();
  }
});

test('a question shows its clock to the whole table, also on a page that is loaded late', async () => {
  const g = await sit(['Ann', 'Bob', 'Cat'], rigged(3, ['hound', 'moth', 'badger'], DECK));
  const [ann, bob, cat] = g.phones;
  const lane = (p: Page) => p.locator('.lp-lane').boundingBox().then((b) => b?.y);
  const seconds = async (p: Page) => Number((await p.locator('.lp-clock .head span').innerText()).split(':').reduce((m, s) => String(Number(m) * 60 + Number(s))));
  try {
    await bob.waitForSelector('.lp-clock >> text="Ann\'s turn"');
    assert.ok((await seconds(bob)) > 100);
    // The phone on its side keeps its menu within reach.
    await cat.tap('header button', { trial: true, timeout: 2000 });
    await ann.tap('text=Play all');
    await ann.waitForSelector('.lp-count >> text="4 light"');
    await ann.tap('.shape');
    const before = await Promise.all([g.tablet, bob].map(lane));
    await ann.tap('text=/Uncover \\(/');
    for (const p of [g.tablet, bob]) await p.waitForSelector('.lp-clock >> text="Ann is choosing"');
    await ann.waitForSelector('.lp-clock >> text="Your choice"');
    for (const p of [g.tablet, bob, ann]) assert.match(await p.locator('.lp-clock .then').innerText(), /No answer: the hearth loses 1\./);
    assert.deepEqual(await Promise.all([g.tablet, bob].map(lane)), before, 'nothing jumps');
    // Bob's clock is an hour out, and he loads the page late.
    await bob.addInitScript(() => {
      const real = Date.now;
      Date.now = () => real() + 3_600_000;
    });
    await bob.waitForTimeout(4000);
    await bob.reload();
    await bob.waitForSelector('.lp-clock >> text="Ann is choosing"');
    const left = await seconds(bob);
    assert.ok(left > 40 && left <= 56, `${left} s left`);
    const [bar, track] = await Promise.all(['.lp-clock .track i', '.lp-clock .track'].map((s) => bob.locator(s).boundingBox()));
    assert.ok(bar && track && bar.width / track.width < 0.94 && bar.width / track.width > 0.6);
  } finally {
    await g.close();
  }
});
