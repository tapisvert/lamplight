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
  await phones[0].tap('.start');
  await Promise.all([tablet, ...phones].map((p) => p.waitForSelector('.lp-lane')));
  const close = async () => {
    for (const c of browser.contexts()) await c.close();
    await host.close();
    assert.deepEqual(errors, []);
  };
  return { table: table as Table<State>, tablet, phones, state: () => table.store?.game as State, close };
}

const DECK = ['hand', 'spark', 'spark', 'spark', 'spark', 'stick', 'spark', 'spark', 'stick', 'stick'];

test('a turn with three phones: look alone, uncover, a question to everybody, a reload, a card on loan', async () => {
  const g = await sit(['Ann', 'Bob', 'Cat'], rigged(3, ['gust', 'moth', 'fox'], DECK));
  const [ann, bob, cat] = g.phones;
  try {
    // Ann plays her hand and looks at the shape by herself.
    await ann.tap('text=Play all');
    await ann.waitForSelector('text="4 light"');
    await ann.tap('.shape');
    await ann.tap('text=/Look alone/');
    await ann.waitForSelector('[data-shape=gust]');
    await g.tablet.waitForSelector('text="3 light"');
    assert.equal(await g.tablet.locator('[data-shape=fog]').count(), 1);
    assert.equal(await bob.locator('[data-shape=gust]').count(), 0);
    assert.ok(!(await bob.content()).includes('gust'), "Bob's page knows nothing");
    // Uncovering it asks everybody who holds a card. Ann has none left.
    await ann.waitForSelector('text=/When uncovered: Everybody discards/');
    await ann.tap('text=/Uncover/');
    await g.tablet.waitForSelector('text=/Gust in the light/');
    await ann.waitForSelector('text=Waiting for Bob and Cat.');
    // The question fits the short phone and is still there after a reload.
    await bob.waitForSelector('[data-ask=discard]');
    await bob.reload();
    const ask = await bob.waitForSelector('[data-ask=discard]');
    const box = await ask.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= 640, JSON.stringify(box));
    await bob.tap('[data-ask=discard] [data-tool=spark]');
    await ann.waitForSelector('text=Waiting for Cat.');
    await cat.tap('[data-ask=discard] [data-tool=stick] , [data-ask=discard] [data-tool=spark]');
    await ann.waitForSelector('text="End turn"');
    // Cat offers a card; only Ann sees it.
    await cat.tap('.lp-hand [data-tool=hand]');
    await cat.tap('text=Offer it to Ann');
    await ann.waitForSelector('text=Cat offers you a card');
    assert.equal(await bob.locator('[data-ask=offer]').count(), 0);
    await ann.tap('text=Take it');
    await ann.waitForSelector('text="2 push"');
    await g.tablet.waitForSelector('text=Cat has helped');
    await ann.tap('text="End turn"');
    await bob.waitForSelector('text=/Your turn/');
  } finally {
    await g.close();
  }
});

test('the market, and a night that ends well', async () => {
  const g = await sit(['Ann', 'Bob'], rigged(2, ['moth'], DECK));
  const [ann] = g.phones;
  try {
    await ann.tap('text=Play all');
    await ann.waitForSelector('text="4 light"');
    const before = await ann.locator('.lp-market .tool').count();
    assert.equal(before, 5);
    const buy = ann.locator('.lp-market .tool:enabled').first();
    const name = await buy.getAttribute('data-tool');
    await buy.tap();
    await ann.waitForSelector('text=/^[012] light$/');
    assert.ok(g.state().players[0].discard.includes(name as string));
    // Skip to the last shape of the night.
    const s = g.state();
    s.woods.length = 0;
    s.light = 2;
    s.push = 1;
    await ann.reload();
    await ann.tap('.shape');
    await ann.tap('text=/Uncover/');
    await ann.waitForSelector('.shape.up');
    await ann.tap('.shape.up');
    await ann.tap('text=/Drive it off/');
    await ann.waitForSelector('text=/You all win/');
    await g.tablet.waitForSelector('text=/You all win/');
    await ann.tap('text=Play again');
    await ann.waitForSelector('[data-shape=fog]');
  } finally {
    await g.close();
  }
});
