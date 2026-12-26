// Plays the real page with a real mouse and keyboard, then with fingers on a phone. Run with: node test/browser.mjs
// Set SHOTS to a folder to keep screenshots.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg' };
const server = http.createServer(async (req, res) => {
  const name = path.join(root, path.normalize(new URL(req.url, 'http://x').pathname));
  try {
    const body = await readFile(name.endsWith(path.sep) ? `${name}index.html` : name);
    res.writeHead(200, { 'content-type': TYPES[path.extname(name)] ?? 'text/html' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
const isFont = (url) => /fonts\.(googleapis|gstatic)\.com|favicon\.ico/.test(url);
page.on('console', (m) => { if (m.type() === 'error' && !isFont(m.location().url ?? '')) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const shot = (name) => process.env.SHOTS && page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) });
const until = (what, arg, timeout = 20000) => page.waitForFunction(what, arg, { timeout });
const facts = () => page.evaluate(async () => {
  for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); // keys and clicks just sent arrive first
  const { state, cam, ui, paused } = window.game;
  return { tick: state.tick, ...state.empires[0], cam: { ...cam }, selected: [...ui.selected], paused, ghost: ui.ghost && { ...ui.ghost } };
});
// Finds an entity by the rules of the page and returns where to click it.
const spot = (type, skip = [], foe = false) => page.evaluate(async ([type, skip, foe]) => {
  const { toScreen, pick } = await import(new URL('src/ui/view.js', location.href).href);
  const { state, cam, ui } = window.game;
  const lift = { villager: 10, hero: 20, tree: 14, berries: 4, keep: 40, farm: 0, house: 14, swordsman: 14, wall: 4 }[type] ?? 14;
  const spots = [...state.entities.values()]
    .filter((e) => e.type === type && !skip.includes(e.id) && (foe ? e.empire > 0 : !(e.empire > 0)))
    .map((e) => {
      const half = { keep: 1.5, farm: 1, barracks: 1, watchtower: 0.5, house: 0.5 }[type] ?? 0;
      const p = toScreen(cam, e.x + half, e.y + half);
      return { id: e.id, x: p.x, y: p.y - lift * cam.zoom };
    })
    .filter((p) => p.x > 20 && p.x < cam.w - 300 && p.y > 60 && p.y < cam.h - 180 && pick(state, cam, p.x, p.y, ui)?.id === p.id)
    .sort((a, b) => Math.hypot(a.x - cam.w / 2, a.y - cam.h / 2) - Math.hypot(b.x - cam.w / 2, b.y - cam.h / 2));
  return spots[0] ?? null;
}, [type, skip, foe]);
const need = async (type, skip, foe) => {
  const p = await spot(type, skip, foe);
  assert.ok(p, `no ${type} to click on screen`);
  return p;
};
const give = (stocks = { food: 5000, wood: 5000, silver: 5000 }) => page.evaluate((s) => Object.assign(window.game.state.empires[0], s), stocks); // money only
// Hurries building sites and training along; everything else is played.
const hurry = () => page.evaluate(() => {
  for (const e of window.game.state.entities.values()) {
    if (e.kind !== 'building' || e.empire !== 0) continue;
    if (e.progress < 1) e.progress = Math.max(e.progress, 0.97);
    for (const q of e.queue) q.ticksLeft = Math.min(q.ticksLeft, 10);
    if (e.study) e.study.ticksLeft = Math.min(e.study.ticksLeft, 10);
    if (e.upgrade) e.upgrade.ticksLeft = Math.min(e.upgrade.ticksLeft, 10);
  }
});
const mine = (type) => page.evaluate((type) => [...window.game.state.entities.values()].filter((e) => e.type === type && e.empire === 0)
  .map(({ id, x, y, hp, progress, upgrade }) => ({ id, x, y, hp, progress, upgrade })), type);
const finished = (type, n = 1) => until(([type, n]) => [...window.game.state.entities.values()]
  .filter((e) => e.type === type && e.empire === 0 && !(e.progress < 1)).length >= n, [type, n], 40000);
const text = (q) => page.locator(q).innerText();
// Brings something into view and clicks it.
async function choose(id) {
  await page.keyboard.press('Escape');
  await page.evaluate((id) => {
    const e = window.game.state.entities.get(id) ?? window.game.state.rubble.find((r) => r.id === id);
    Object.assign(window.game.cam, { x: e.x + 2, y: e.y + 2 });
  }, id);
  await page.waitForTimeout(120);
  const p = await page.evaluate(async (id) => {
    const { toScreen, pick } = await import(new URL('src/ui/view.js', location.href).href);
    const { state, cam, ui } = window.game;
    const e = state.entities.get(id) ?? state.rubble.find((r) => r.id === id);
    for (let dx = 0; dx < 3; dx += 0.5) for (let dy = 0; dy < 3; dy += 0.5) {
      const p = toScreen(cam, e.x + dx, e.y + dy);
      if (pick(state, cam, p.x, p.y, ui)?.id === id) return p;
    }
    return null;
  }, id);
  assert.ok(p, 'nothing of it can be clicked');
  await click(p);
  assert.deepEqual((await facts()).selected, [id]);
  await page.waitForTimeout(150); // until the panel shows it
}
// Puts an enemy next to one of our things, as if it had marched there.
const enemyAt = (type, x, y, empire = 1) => page.evaluate(async ([type, x, y, empire]) => {
  const { addUnit } = await import(new URL('src/sim/economy.js', location.href).href);
  return addUnit(window.game.state, type, empire, x, y).id;
}, [type, x, y, empire]);
const click = async (p, options) => { await page.mouse.move(p.x, p.y); await page.mouse.click(p.x, p.y, options); };
// Moves the pointer about until the outline says the building fits.
async function placeSomewhere(options = {}) {
  for (let ring = 150; ring < 330; ring += 30) {
    for (let turn = 0; turn < 12; turn++) {
      const x = 560 + Math.cos(turn / 6 * Math.PI) * ring * 1.4;
      const y = 320 + Math.sin(turn / 6 * Math.PI) * ring * 0.7;
      if (y < 70 || y > 520 || x < 30 || x > 970) continue;
      await page.mouse.move(x, y);
      await page.waitForTimeout(40);
      const { ghost } = await facts();
      if (ghost && !ghost.reason && ghost.x > 0) return page.mouse.click(x, y, options);
    }
  }
  assert.fail('nowhere to build');
}

const checks = [];
const check = async (name, run) => {
  await run();
  checks.push(name);
  console.log(`ok - ${name}`);
};

try {
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await until(() => window.game?.state);

  await check('the four races can be chosen with mouse and keyboard, and the last choice is remembered', async () => {
    await page.waitForTimeout(400);
    assert.equal((await facts()).tick, 0);
    await shot('start');
    await page.getByRole('button', { name: 'Start' }).click();
    const lead = page.locator('#races .primary');
    for (const [i, race] of ['Humans', 'Angels', 'Elves', 'Undead'].entries()) {
      if (i) await page.locator('header .new-land').click();
      if (i % 2) await page.locator('.race').nth(i).click();
      else for (let n = 0; n < (i ? 1 : 0); n++) await page.keyboard.press('ArrowRight');
      assert.equal(await lead.innerText(), `Lead the ${race}`);
      assert.equal(await page.locator('.only li').count(), 7);
      await page.waitForTimeout(250);
      await shot(`race-${race}`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#races *')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width && !e.closest('.picture') && (r.bottom > innerHeight || r.right > innerWidth || r.top < 0);
      }).length), 0, 'the choice fits the window');
      if (i % 2) await lead.click();
      else await page.keyboard.press('Enter');
      await until((i) => window.game.state.tick > 3 && window.game.state.empires[0].house === i, i);
      assert.equal(await text('#hero .ability b'), ['Red Hour', 'Unbroken Vow', 'The Hunt', 'Golden Tongue'][i]);
    }
    await page.reload();
    await until(() => window.game?.state);
    await page.getByRole('button', { name: 'Start' }).click();
    assert.equal(await lead.innerText(), 'Lead the Undead');
    await page.keyboard.press('Escape');
    assert.ok(await lead.isVisible(), 'there is no land to go back to yet');
    await page.locator('.race').first().dblclick();
    await until(() => window.game.state.tick > 3);
    await page.evaluate(() => window.game.newMap(7, 0));
  });

  await check('villager chops wood on right-click', async () => {
    const villager = await need('villager');
    await click(villager);
    assert.deepEqual((await facts()).selected, [villager.id]);
    const before = (await facts()).wood;
    await page.mouse.wheel(0, 360); // the nearest trees can start off screen
    await page.waitForTimeout(500);
    await click(await need('tree'), { button: 'right' });
    await until((wood) => window.game.state.empires[0].wood > wood + 1, before);
    await shot('gathering');
  });

  const camOf = async () => (await facts()).cam;
  const gone = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const drag = async (button, from, to, up = true) => {
    await page.mouse.move(...from);
    await page.mouse.down({ button });
    await page.mouse.move(...to, { steps: 6 });
    if (up) await page.mouse.up({ button });
  };
  const orders = () => page.evaluate(() => JSON.stringify([...window.game.state.entities.values()].filter((e) => e.kind === 'unit' && e.empire === 0).map((e) => e.order)) + window.game.pending.length);

  await check('holding the right or middle button pulls the map, and gives no order', async () => {
    await page.evaluate(() => { window.game.newMap(7, 0); window.menus = 0; document.addEventListener('contextmenu', (e) => { window.menus += e.defaultPrevented ? 0 : 1; }); });
    await click(await need('hero'));
    await page.keyboard.press('Space');
    const before = await orders();
    const groundAt = (x, y) => page.evaluate(async ([x, y]) => {
      const { toTile } = await import(new URL('src/ui/view.js', location.href).href);
      return toTile(window.game.cam, x, y);
    }, [x, y]);
    for (const button of ['right', 'middle']) {
      await page.keyboard.press('k');
      const start = await camOf();
      const held = await groundAt(700, 300);
      await drag(button, [700, 300], [560, 380], false);
      assert.ok(gone(held, await groundAt(560, 380)) < 0.1, 'the ground stays under the pointer');
      await page.waitForTimeout(60);
      assert.equal(await page.evaluate(() => document.getElementById('world').style.cursor), 'grabbing');
      await page.mouse.up({ button });
      assert.ok(gone(start, await camOf()) > 2);
      await page.waitForTimeout(60);
      assert.notEqual(await page.evaluate(() => document.getElementById('world').style.cursor), 'grabbing');
    }
    await page.keyboard.press('k');
    await drag('right', [700, 300], [1500, 900]); // out of the window and let go there
    const out = await camOf();
    await page.mouse.move(600, 300);
    await page.waitForTimeout(100);
    assert.deepEqual(await camOf(), out, 'released outside, it no longer follows');
    await drag('right', [700, 300], [640, 680], false); // over the panels
    const over = await camOf();
    assert.ok(gone(out, over) > 2);
    await page.mouse.up({ button: 'right' });
    assert.equal(await orders(), before, 'no order after a drag');
    await page.keyboard.press('k');
    await page.mouse.move(700, 440);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(703, 441);
    await page.mouse.up({ button: 'right' });
    assert.equal(await page.evaluate(() => window.game.pending.length), 1, 'a short right-click is an order');
    assert.equal(await page.evaluate(() => window.menus), 0);
    await page.keyboard.press('Space');
    await until(() => document.querySelector('#goals li').classList.contains('done'));
  });

  await check('while placing, a right drag moves the map and a short right-click cancels', async () => {
    await page.keyboard.press('h');
    const start = await camOf();
    await drag('right', [700, 300], [600, 300]);
    assert.ok(gone(start, await camOf()) > 1);
    assert.ok((await facts()).ghost);
    await page.mouse.click(700, 300, { button: 'right' });
    assert.equal((await facts()).ghost, null);
  });

  await check('the window edge scrolls, but not under a panel', async () => {
    for (const at of [[1, 330], [1279, 400], [900, 719], [900, 1]]) {
      await page.keyboard.press('k');
      await page.mouse.move(700, 300);
      await page.waitForTimeout(500);
      const start = await camOf();
      await page.mouse.move(...at);
      await page.waitForTimeout(250);
      assert.ok(gone(start, await camOf()) > 0.5, `at ${at}`);
    }
    await page.mouse.move(700, 660);
    await page.waitForTimeout(500);
    const start = await camOf();
    await page.waitForTimeout(200);
    assert.deepEqual(await camOf(), start);
    await page.keyboard.press('k');
  });

  await check('the hero hunts a deer on right-click', async () => {
    await page.evaluate(() => window.game.newMap(7, 0));
    await page.mouse.move(640, 300);
    await page.mouse.wheel(0, 360);
    await page.waitForTimeout(500);
    await click(await need('hero'));
    const { food } = await facts();
    const deer = await need('deer');
    await page.mouse.move(deer.x, deer.y);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(deer.x + 5, deer.y + 4); // a hand that slips a little still gives the order
    await page.mouse.up({ button: 'right' });
    await until((food) => window.game.state.empires[0].food > food + 3, food, 30000);
    assert.match(await text('.card p'), /Hunting/);
    await shot('hunting');
    await page.keyboard.press('s');
    await until(() => ![...window.game.state.entities.values()].find((e) => e.type === 'hero' && e.empire === 0).order);
    await page.keyboard.press('a'); // Attack, then the deer
    await click(await need('deer'));
    await until(() => [...window.game.state.entities.values()].find((e) => e.type === 'hero' && e.empire === 0).order?.type === 'gather');
  });

  await check('a card is sent and arrives', async () => {
    await page.evaluate(() => { window.game.state.empires[0].xp = 119.5; }); // nearly there
    await page.waitForSelector('#open-cards.ready');
    await page.keyboard.press('d');
    await page.waitForSelector('#cards .open');
    assert.equal(await page.locator('#cards [data-card]').count(), 8);
    assert.equal(await page.locator('#cards .locked').count(), 5);
    await shot('cards');
    const { wood } = await facts();
    await page.click('[data-card=wood]');
    await until(() => window.game.state.empires[0].arriving.length === 1);
    assert.ok(await page.locator('#cards').isHidden());
    await until((wood) => window.game.state.empires[0].wood >= wood + 400, wood, 40000);
    await until(() => /Felled Timber/.test(document.getElementById('alerts').innerText));
  });

  await check('the keep advances to the next age with a gift', async () => {
    await give({ food: 212, silver: 0 });
    await until(() => /Next age\s*212\/500/.test(document.querySelector('#next-age').textContent));
    await shot('next-age');
    await give();
    await until(() => /Banner age is ready/.test(document.querySelector('#next-age').textContent));
    const offer = page.locator('#alerts li', { hasText: 'You can reach the Banner age' });
    await offer.waitFor();
    await shot('age-ready');
    await offer.getByRole('button').click();
    await give({ food: 0 });
    await until(() => /Next age/.test(document.querySelector('#next-age').textContent));
    await give();
    await until(() => /is ready/.test(document.querySelector('#next-age').textContent));
    assert.equal(await offer.count(), 0, 'it is said once for each age');
    await page.keyboard.press('Escape');
    await page.click('#next-age');
    await page.waitForSelector('.rich');
    assert.equal(await page.locator('.rich').count(), 2);
    await page.hover('[data-act=gift1]');
    await page.waitForTimeout(150);
    await shot('advance');
    await page.click('[data-act=gift1]');
    await until(() => window.game.state.empires[0].aging);
    await until(() => /Banner in \d+ s/.test(document.querySelector('#age-name').textContent) && document.querySelector('#next-age').hidden);
    await give({ food: 450, silver: 0 }); // a third of the price of the age after
    await page.evaluate(() => { window.game.state.empires[0].aging.ticksLeft = 10; });
    await until(() => window.game.state.empires[0].age === 1);
    await until(() => /You have reached the Banner age/.test(document.getElementById('alerts').innerText));
    await page.click('#controls');
    await until(() => document.querySelector('.ages li.here b')?.textContent === 'Age 2: Banner');
    const bars = await page.locator('.ages .meter i').evaluateAll((all) => all.map((i) => new DOMMatrix(getComputedStyle(i).transform).a));
    assert.ok(bars[0] === 1 && bars[1] > 0.3 && bars[1] < 0.4 && bars[2] === 0, String(bars));
    await shot('controls');
    await page.getByRole('button', { name: 'Back to the land' }).click();
  });

  // Finished buildings where the rules allow them, to spare the waiting.
  const raise = (types) => page.evaluate(async (types) => {
    const { addBuilding, canPlace } = await import(new URL('src/sim/economy.js', location.href).href);
    const { state } = window.game;
    const keep = [...state.entities.values()].find((e) => e.type === 'keep' && e.empire === 0);
    for (const type of types) {
      search: for (let r = 5; r < 15; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (canPlace(state, 0, type, keep.x + dx, keep.y + dy) !== null) continue;
        addBuilding(state, type, 0, keep.x + dx, keep.y + dy, 1);
        break search;
      }
    }
  }, types);

  await check('a market studies and trades', async () => {
    await give();
    await raise(['market', 'barracks', 'house']);
    await choose((await mine('market'))[0].id);
    await shot('market');
    await page.click('[data-act=trade-food-silver]');
    await until(() => window.game.state.empires[0].silver >= 5070 && window.game.state.empires[0].food < 4950);
    await until(() => document.querySelector('[data-act=trade-food-silver] .gain').textContent === '66');
    await page.click('[data-act=axes]');
    await until(() => document.querySelector('[data-act=cancelStudy]'));
    assert.match(await text('.card p'), /Studying Better Axes/);
    await hurry();
    await until(() => window.game.state.empires[0].upgrades.includes('axes'));
    await until(() => !document.querySelector('[data-act=axes]'));
  });

  await check('a healer is trained at the barracks', async () => {
    await choose((await mine('barracks'))[0].id);
    await page.click('[data-act=healer]');
    await page.waitForTimeout(200);
    await hurry();
    await finished('healer');
  });

  await check('a trading post is built on a way stone and told what to bring', async () => {
    await give();
    await page.evaluate(() => {
      const { state, ui } = window.game;
      const [v] = [...state.entities.values()].filter((e) => e.type === 'villager' && e.empire === 0);
      const stone = state.stones.toSorted((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
      Object.assign(window.game.cam, { x: stone.x, y: stone.y });
      window.stone = stone;
      ui.selected.clear();
    });
    await page.keyboard.press('p');
    await page.mouse.move(655, 370); // it jumps onto the stone from close by
    await page.waitForTimeout(150);
    assert.equal((await facts()).ghost.reason, null);
    await shot('post');
    await page.mouse.click(655, 370);
    await until(() => [...window.game.state.entities.values()].some((e) => e.type === 'post' && e.empire === 0));
    await page.evaluate(() => { for (const e of window.game.state.entities.values()) if (e.type === 'post' && e.empire === 0) e.progress = 1; });
    await choose((await mine('post'))[0].id);
    await page.click('[data-act=give-wood]');
    await until(() => document.querySelector('[data-act=give-wood].active'));
    assert.match(await text('.card p'), /90 wood a minute/);
  });

  await check('each race has its own houses, and nobody is told where to build', async () => {
    for (const [house, says] of [/faster, up to \d+ houses/, /mends your people/, /grows by itself/, /free Thrall every/].entries()) {
      await page.evaluate((house) => window.game.newMap(7, house), house);
      await give();
      await page.hover('[data-act=house]');
      await page.waitForTimeout(150);
      assert.match(await text('#tip'), says);
      await shot(`house-${house}`);
      await page.keyboard.press('h');
      await placeSomewhere(); // anywhere open will do
      await until(() => [...window.game.state.entities.values()].some((e) => e.type === 'house' && e.empire === 0));
    }
    await page.evaluate(() => window.game.newMap(7, 0));
  });

  await check('double-click, shift+click and a dragged box select', async () => {
    const villager = await need('villager');
    await page.mouse.dblclick(villager.x, villager.y);
    const all = (await facts()).selected.length;
    assert.ok(all >= 4, `double-click selected ${all}`);
    const again = await need('villager');
    await page.keyboard.down('Shift');
    await click(again);
    await page.keyboard.up('Shift');
    assert.equal((await facts()).selected.length, all - 1);
    await page.waitForTimeout(400);
    await page.mouse.move(200, 80);
    await page.mouse.down();
    await page.mouse.move(960, 500, { steps: 5 });
    await shot('box');
    await page.mouse.up();
    assert.ok((await facts()).selected.length >= 5);
  });

  await check('groups save with Shift+number and recall with the number', async () => {
    const { selected } = await facts();
    await page.keyboard.press('Shift+Digit1');
    await page.keyboard.press('Escape');
    assert.equal((await facts()).selected.length, 0);
    await page.keyboard.press('1');
    assert.deepEqual((await facts()).selected, selected);
    await page.keyboard.press('Escape');
  });

  await check('trains a villager from the keep with V', async () => {
    const before = await facts();
    await page.keyboard.press('v');
    await until((food) => window.game.state.empires[0].food < food - 90, before.food);
  });

  await check('house raises the limit to 20', async () => {
    await page.keyboard.press('h');
    await placeSomewhere();
    await until(() => window.game.state.empires[0].popCap === 20, null, 40000);
    await until(() => document.querySelector('#goals li:nth-child(4)').classList.contains('done'));
  });

  await check('the trained villager arrives', () => until(() => window.game.state.empires[0].popUsed === 7, null, 40000));

  await check('Space pauses, orders wait, and a clicked button does not take Space', async () => {
    await page.click('#pause');
    const paused = await facts();
    assert.equal(paused.paused, true);
    await page.waitForTimeout(300);
    assert.equal((await facts()).tick, paused.tick);
    const villager = await need('villager');
    await click(villager);
    await page.mouse.click(villager.x + 60, villager.y + 20, { button: 'right' });
    assert.equal(await page.evaluate(() => window.game.pending.length), 1);
    await shot('paused');
    await page.keyboard.press('Space');
    await until((tick) => window.game.state.tick > tick + 2, paused.tick);
    assert.equal(await page.evaluate(() => window.game.pending.length), 0);
  });

  await check('a refusal says why and clears after 3 seconds', async () => {
    await page.keyboard.press('Escape');
    await page.evaluate(() => { window.game.state.empires[0].wood = 5; }); // set up the shortage only
    await page.waitForSelector('[data-act=farm][aria-disabled=true]'); // drawn anew with the shortage
    await page.click('[data-act=farm]', { force: true });
    await until(() => document.getElementById('message').textContent === 'Not enough wood');
    assert.ok(await page.locator('[data-stock=wood].short').count());
    await shot('refused');
    await until(() => document.getElementById('message').textContent === '', null, 4000);
  });

  await check('zoom keeps the ground under the pointer, K returns to the keep', async () => {
    await page.mouse.move(800, 250);
    const under = () => page.evaluate(async () => {
      const { toTile } = await import(new URL('src/ui/view.js', location.href).href);
      return toTile(window.game.cam, 800, 250);
    });
    const before = await under();
    const { zoom } = (await facts()).cam;
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(700);
    const after = await under();
    assert.ok(Math.hypot(before.x - after.x, before.y - after.y) < 0.1);
    assert.ok((await facts()).cam.zoom > zoom * 1.1);
    const pressed = await facts();
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(300);
    await page.keyboard.up('ArrowRight');
    const moved = await facts();
    assert.ok(moved.cam.x > pressed.cam.x + 0.5 && moved.cam.y < pressed.cam.y - 0.5, 'the arrow key moves the view right');
    await page.keyboard.down('ArrowDown');
    await page.waitForTimeout(150);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(500); // the glide runs out
    const stopped = (await facts()).cam;
    await page.waitForTimeout(200);
    assert.deepEqual((await facts()).cam, stopped, 'leaving the window releases held keys');
    await page.keyboard.up('ArrowDown');
    await page.keyboard.press('k');
    const keep = await page.evaluate(() => [...window.game.state.entities.values()].find((e) => e.type === 'keep' && e.empire === 0));
    const home = (await facts()).cam;
    assert.deepEqual([home.x, home.y], [keep.x + 1.5, keep.y + 1.5]);
    await page.mouse.wheel(0, 300);
  });

  await check('a drag ends wherever and however it is released', async () => {
    const boxTo = async (x, y) => {
      await page.mouse.move(200, 80);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 4 });
      assert.ok(await page.evaluate(() => window.game.ui.dragBox));
    };
    const ended = async (how) => assert.equal(await page.evaluate(() => window.game.ui.dragBox), null, how);
    await boxTo(960, 660);
    await page.mouse.move(700, 650);
    await page.mouse.up();
    await ended('over the HUD');
    await boxTo(1000, 500);
    await page.mouse.move(1400, 800);
    await page.mouse.up();
    await ended('outside the window');
    await boxTo(900, 500);
    await page.mouse.down({ button: 'right' });
    await page.mouse.up();
    await page.mouse.up({ button: 'right' });
    await page.mouse.move(500, 300);
    await ended('with the right button pressed too');
    await page.keyboard.press('Escape');
  });

  await check('right-click reaches a farm through its workers', async () => {
    await page.evaluate(() => { window.game.state.empires[0].wood = 300; }); // set up the money only
    await page.mouse.move(200, 80);
    await page.mouse.down();
    await page.mouse.move(1000, 560, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.press('f');
    await placeSomewhere();
    const farmers = () => window.game.state.entities.size && [...window.game.state.entities.values()]
      .filter((u) => u.order?.type === 'gather' && !u.path.length && window.game.state.entities.get(u.order.targetId)?.type === 'farm');
    await until(`(${farmers})().length >= 3`, null, 60000);
    const spots = await page.evaluate(async (source) => {
      const { toScreen, pick } = await import(new URL('src/ui/view.js', location.href).href);
      const { state, cam, ui } = window.game;
      return eval(`(${source})`)().map((u) => {
        const p = toScreen(cam, u.x, u.y);
        return { id: u.id, farm: u.order.targetId, x: p.x, y: p.y - 8 * cam.zoom };
      }).filter((p) => pick(state, cam, p.x, p.y, ui)?.kind === 'unit'); // a worker is in the way
    }, String(farmers));
    assert.ok(spots.length, 'no worker stands on the farm');
    for (const p of spots) {
      await page.mouse.click(p.x, p.y, { button: 'right' });
      await page.waitForTimeout(120);
      const orders = await page.evaluate((id) => window.game.state.entities.get(id).order, p.id);
      assert.equal(orders?.type, 'gather', 'the farmer kept farming');
      assert.equal(orders.targetId, p.farm);
    }
    await page.keyboard.press('Escape');
  });

  await check('keyboard: Space folds First orders, a unit type keeps the focus, a cancelled villager pays for the next', async () => {
    await page.focus('#goals summary');
    await page.keyboard.press('Space');
    assert.deepEqual(await page.evaluate(() => [document.getElementById('goals').open, window.game.paused]), [false, false]);
    await page.keyboard.press('Space');
    await page.evaluate(() => {
      document.activeElement.blur();
      window.game.ui.selected = new Set([...window.game.state.entities.values()].filter((e) => e.kind === 'unit' && e.empire === 0).map((e) => e.id));
    });
    await page.focus('[data-kind=villager]');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.kind), 'villager');
    await page.evaluate(() => { document.activeElement.blur(); window.game.state.empires[0].food = 100; });
    await page.keyboard.press('v');
    await until(() => window.game.state.empires[0].food < 50);
    await page.keyboard.press('Space');
    await click(await need('keep'));
    await page.click('#cancel-train');
    await page.keyboard.press('v');
    assert.deepEqual(await page.evaluate(() => window.game.pending.map((c) => c.type)), ['cancelTrain', 'train']);
    await page.keyboard.press('Space');
    await page.keyboard.press('Escape');
  });

  await check('nothing runs off a narrow window', async () => {
    for (const width of [780, 640, 480]) {
      await page.setViewportSize({ width, height: 720 });
      await page.waitForTimeout(150);
      const lost = await page.evaluate(() => [...document.querySelectorAll('#hud button')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width && (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight);
      }).map((b) => b.innerText));
      assert.deepEqual(lost, [], `at ${width}`);
      await shot(`narrow-${width}`);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  await check('news when a source runs out', async () => {
    await page.evaluate(() => { // leave one villager on the last deer around
      const { state, ui } = window.game;
      const all = [...state.entities.values()];
      const worker = all.find((e) => e.type === 'villager' && e.empire === 0);
      const deer = all.filter((e) => e.type === 'deer' && Math.hypot(e.x - worker.x, e.y - worker.y) < 35); // the rivals keep theirs
      for (const e of all) if (e.empire === 0 && e.kind === 'unit') Object.assign(e, { order: null, job: null, path: [] });
      window.game.jobless.clear();
      for (const d of deer.slice(1)) state.entities.delete(d.id);
      Object.assign(deer[0], { x: Math.round(worker.x) + 1, y: Math.round(worker.y), amount: 0.2 });
      ui.selected = new Set([worker.id]);
      window.game.pending.push({ type: 'gather', empire: 0, ids: [worker.id], targetId: deer[0].id });
    });
    await until(() => /^The deer are gone\. \d+ villagers? (is|are) idle\.$/.test(document.getElementById('message').textContent));
    assert.ok(await page.locator('#idle.pulse').count());
    await shot('idle-news');
  });

  await check('a villager whose work runs out finds the next: a site, a ruin, then goods; one told to stop stands still', async () => {
    await page.evaluate(() => window.game.newMap(7, 0));
    await give();
    const id = await page.evaluate(() => {
      const { state } = window.game;
      const vs = [...state.entities.values()].filter((e) => e.type === 'villager' && e.empire === 0);
      for (const v of vs.slice(1)) state.entities.delete(v.id);
      return vs[0].id;
    });
    // The last berries are eaten beside the villager, with `also` done first.
    const runOut = (also) => page.evaluate(async ({ id, also }) => {
      const { addBuilding, canPlace } = await import(new URL('src/sim/economy.js', location.href).href);
      const { state, pending } = window.game;
      const u = state.entities.get(id);
      for (const e of [...state.entities.values()]) if (e.type === 'berries' && Math.hypot(e.x - u.x, e.y - u.y) < 40) state.entities.delete(e.id);
      const spot = { x: Math.round(u.x), y: Math.round(u.y) };
      const free = [];
      for (let r = 3; r < 9; r++) for (let d = -r; d <= r; d++) for (const [x, y] of [[spot.x + d, spot.y - r], [spot.x + d, spot.y + r]]) if (!canPlace(state, 0, 'house', x, y)) free.push([x, y]);
      const [place] = free;
      let made = null;
      if (also === 'site') made = addBuilding(state, 'house', 0, ...place, 0).id;
      if (also === 'ruin') state.rubble.push({ id: made = state.nextId++, type: 'house', empire: 0, x: place[0], y: place[1], until: state.tick + 9999 });
      const last = state.nextId++;
      state.entities.set(last, { id: last, kind: 'resource', type: 'berries', x: spot.x + 1, y: spot.y, amount: 0.2, empire: -1 });
      pending.push({ type: 'gather', empire: 0, ids: [id], targetId: last });
      return { made, last };
    }, { id, also });
    const doing = (type, targetId) => until(([id, type, targetId]) => { const { order } = window.game.state.entities.get(id); return order?.type === type && (!targetId || order.targetId === targetId); }, [id, type, targetId]);
    const { made } = await runOut('site');
    await doing('construct', made);
    await page.evaluate((id) => window.game.pending.push({ type: 'stop', empire: 0, ids: [id] }), id);
    await until((id) => !window.game.state.entities.get(id).order, id);
    await page.waitForTimeout(2600);
    assert.equal(await page.evaluate((id) => window.game.state.entities.get(id).order, id), null, 'told to stop');
    await page.evaluate((id) => window.game.state.entities.delete(id), made);
    const ruin = await runOut('ruin');
    await doing('construct');
    assert.equal(await page.evaluate((id) => window.game.state.rubble.some((r) => r.id === id), ruin.made), false);
    // Once the house stands, there is only gathering left.
    await doing('gather');
    assert.equal(await page.evaluate(() => window.game.jobless.size), 0);
  });

  await check('a barracks is built, trains soldiers with keys and buttons, and sends them to its flag', async () => {
    await page.evaluate(() => window.game.newMap(7, 0));
    await give();
    await page.keyboard.press('b');
    await placeSomewhere();
    await until(() => [...window.game.state.entities.values()].some((e) => e.type === 'barracks' && e.empire === 0));
    await page.keyboard.press('h');
    await placeSomewhere();
    await page.waitForTimeout(200);
    await hurry();
    await finished('barracks');
    await finished('house');
    await choose((await mine('barracks'))[0].id);
    await page.keyboard.press('z');
    await page.waitForSelector('[data-act=greatblade].locked'); // greyed until its age
    await page.evaluate(() => { window.game.state.empires[0].age = 2; }); // the age only
    await page.click('[data-act=archer]');
    await page.click('[data-act=greatblade]');
    await until(() => document.querySelectorAll('.queue li').length === 3);
    await page.click('[data-act=rally]');
    await page.mouse.click(640, 120);
    await page.waitForTimeout(150);
    assert.ok(await page.evaluate(() => [...window.game.state.entities.values()].find((e) => e.type === 'barracks' && e.empire === 0).rally));
    await shot('barracks');
    for (const type of ['swordsman', 'archer', 'greatblade']) {
      await hurry();
      await finished(type);
    }
  });

  await check('soldiers attack an enemy on right-click, march with A, stop with S and hold with G', async () => {
    const [sword] = await mine('swordsman');
    await page.keyboard.press('u');
    assert.equal((await facts()).selected.length, 4, 'U selects the whole army');
    assert.equal(await page.locator('[data-kind]').count(), 4);
    await shot('army');
    const order = () => page.evaluate((id) => window.game.state.entities.get(id).order?.type, sword.id);
    await page.keyboard.press('g');
    await page.waitForTimeout(150);
    assert.equal(await order(), 'hold');
    await page.keyboard.press('s');
    await page.waitForTimeout(150);
    assert.notEqual(await order(), 'hold');
    await page.keyboard.press('a');
    await page.mouse.move(700, 300);
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => document.getElementById('world').dataset.cursor), 'sword');
    await page.mouse.click(700, 300);
    await page.waitForTimeout(150);
    assert.equal(await order(), 'attackMove');
    await page.keyboard.press('s');
    const at = await page.evaluate((id) => { const { x, y } = window.game.state.entities.get(id); window.game.cam.x = x; window.game.cam.y = y; return { x, y }; }, sword.id);
    const foe = await enemyAt('ram', Math.round(at.x) + 4, Math.round(at.y));
    await page.waitForTimeout(150);
    await page.keyboard.press('Space'); // so that nobody walks off under the pointer
    const target = await need('ram', [], true);
    assert.equal(target.id, foe);
    await page.mouse.move(target.x, target.y);
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => document.getElementById('world').dataset.cursor), 'sword');
    await page.mouse.click(target.x, target.y, { button: 'right' });
    await page.keyboard.press('Space');
    await until((id) => window.game.state.entities.get(id).order?.type === 'attack', sword.id);
    await until((id) => !window.game.state.entities.has(id), foe);
  });

  await check('Q uses the ability, which then has to recover', async () => {
    await until(() => document.querySelector('#hero .ability:not(.ready)')); // Auto used it in the fight just now
    await page.click('#auto');
    await page.evaluate(() => { [...window.game.state.entities.values()].find((e) => e.type === 'hero' && e.empire === 0).abilityAt = 0; });
    await page.waitForSelector('.ability.ready');
    await page.keyboard.press('q');
    await until(() => document.querySelector('#hero .ability.active'));
    await shot('ability');
    await page.click('.face');
    await page.waitForTimeout(100);
    assert.equal(await text('.card h2'), 'Brannoch Vael');
    await page.click('#hero .ability', { force: true });
    await until(() => /^Ready in \d+ seconds$/.test(document.getElementById('message').textContent));
    await page.click('#auto');
  });

  await check('a fallen hero can be brought back for silver', async () => {
    await give();
    const [h] = await mine('hero');
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 0]]) await enemyAt('swordsman', Math.round(h.x) + dx, Math.round(h.y) + dy);
    await page.evaluate((id) => { window.game.state.entities.get(id).hp = 1; }, h.id);
    await until(() => !document.querySelector('.fallen').hidden);
    assert.match(await text('#alerts'), /Brannoch Vael has fallen/);
    await shot('fallen');
    await page.click('#recover');
    await until(() => document.querySelector('.fallen').hidden);
  });

  await check('a dragged wall shows its price and is built', async () => {
    await page.evaluate(() => window.game.newMap(11, 0));
    await give();
    await page.keyboard.press('l');
    let laid = 0;
    for (const [x, y] of [[300, 260], [760, 240], [420, 480], [820, 430]]) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 150, y + 10, { steps: 6 });
      await page.waitForTimeout(100);
      laid = await page.evaluate(() => window.game.ui.wallLine.filter((t) => t.ok).length);
      if (laid > 3) break;
      await page.mouse.move(1250, 60);
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await page.keyboard.press('l');
    }
    assert.ok(laid > 3);
    assert.match(await text('#hint'), new RegExp(`${laid} tiles\\s+${laid * 5}`));
    await shot('wall');
    await page.mouse.up();
    await until((n) => [...window.game.state.entities.values()].filter((e) => e.type === 'wall').length === n, laid);
  });

  await check('each race turns a watchtower into its own turrets', async () => {
    for (const [house, turrets] of [['skewer', 'dragon', 'repeater'], ['bell', 'sunlance', 'halo'], ['thorn', 'hive', 'spore'], ['pyre', 'soulwell', 'dread']].entries()) {
      await page.evaluate((house) => window.game.newMap(7, house), house);
      await give({ food: 5000, wood: 5000, silver: 5000, age: 2 });
      await page.keyboard.press('w');
      await placeSomewhere();
      await page.waitForTimeout(200);
      await hurry();
      await finished('watchtower');
      const [tower] = await mine('watchtower');
      await choose(tower.id);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.rich')].map((b) => b.dataset.act)), turrets);
      await page.hover(`[data-act=${turrets[1]}]`);
      await page.waitForTimeout(150);
      await shot(`tower-${house}`);
      if (house % 2) await page.click(`[data-act=${turrets[1]}]`);
      else await page.keyboard.press('x');
      await until((id) => window.game.state.entities.get(id).upgrade, tower.id);
      await hurry();
      await finished(turrets[1]);
      await shot(`turret-${house}`);
    }
  });

  await check('a building is moved with M, and by its button', async () => {
    await page.evaluate(() => window.game.newMap(7, 0));
    await give();
    await page.keyboard.press('h');
    await placeSomewhere();
    await page.waitForTimeout(200);
    await hurry();
    await finished('house');
    const [before] = await mine('house');
    await choose(before.id);
    await page.keyboard.press('m');
    await page.mouse.move(700, 200);
    await page.waitForTimeout(80);
    await shot('moving');
    await placeSomewhere();
    await until(({ id, x, y }) => { const b = window.game.state.entities.get(id); return b.x !== x || b.y !== y; }, before);
    assert.deepEqual((await facts()).selected, [before.id], 'it stays selected');
    await page.waitForTimeout(100);
    await hurry();
    await finished('house');
    await page.click('[data-act=move]');
    assert.equal((await facts()).ghost.building, 'house');
    await page.keyboard.press('Escape');
  });

  await check('a damaged building is repaired with a right-click and with R', async () => {
    const [house] = await mine('house');
    for (const way of ['key', 'click']) {
      await page.evaluate((id) => { window.game.state.entities.get(id).hp = 700; }, house.id);
      if (way === 'key') {
        await choose(house.id);
        await page.waitForTimeout(150);
        await page.keyboard.press('r');
      } else {
        await page.keyboard.press('k');
        await page.waitForTimeout(100);
        await click(await need('villager'));
        await click(await need('house'), { button: 'right' });
      }
      await until((id) => window.game.state.entities.get(id).hp >= 800, house.id, 40000);
    }
  });

  await check('an attack raises one alarm, J jumps there, and a lost building can be rebuilt from its rubble', async () => {
    const [house] = await mine('house');
    await page.evaluate(() => { window.game.cam.x = window.game.cam.y = 64; });
    const raiders = await page.evaluate(async (house) => { // with their orders at once, or they pick the keep
      const { addUnit } = await import(new URL('src/sim/economy.js', location.href).href);
      const { state, pending } = window.game;
      const ids = [[-1, 0], [-1, 1], [2, 0]].map(([dx, dy]) => addUnit(state, 'ram', 2, house.x + dx, house.y + dy).id);
      state.entities.get(house.id).hp = 120;
      pending.push({ type: 'attack', empire: 2, ids, targetId: house.id });
      return ids;
    }, house);
    await until(() => document.querySelector('#alerts li'));
    assert.match(await text('#alerts'), / is attacking your /);
    await shot('alert');
    await page.keyboard.press('j');
    const { cam } = await facts();
    const [keep] = await mine('keep'); // a ram without room at the house may have struck the keep first
    assert.ok([house, keep].some((b) => Math.hypot(cam.x - b.x, cam.y - b.y) < 6), 'J goes to the alarm');
    await until((id) => !window.game.state.entities.has(id), house.id, 40000);
    await until(() => document.getElementById('alerts').innerText.includes('You lost your house'));
    await shot('lost');
    await page.evaluate((ids) => { for (const id of ids) window.game.state.entities.delete(id); }, raiders);
    const rubble = await page.evaluate(() => window.game.state.rubble.find((r) => r.empire === 0 && r.type === 'house').id);
    await choose(rubble);
    assert.match(await text('.card h2'), /Ruined house/);
    await shot('rubble');
    await page.keyboard.press('r');
    await until(() => [...window.game.state.entities.values()].some((e) => e.type === 'house' && e.empire === 0));
    await hurry();
    await finished('house');
  });

  await check('demolishing asks for a second click', async () => {
    const [house] = await mine('house');
    await choose(house.id);
    await page.click('[data-act=demolish]');
    await page.waitForTimeout(150);
    assert.equal(await text('[data-act=demolish] .label'), 'Sure?');
    assert.equal((await mine('house')).length, 1);
    await page.click('[data-act=demolish]');
    await until((id) => !window.game.state.entities.has(id), house.id);
  });

  await check('a rival that breaks is logged once and the game goes on', async () => {
    const before = errors.length;
    await page.evaluate(() => { window.game.state.ai[1] = null; });
    const { tick } = await facts();
    await until((t) => window.game.state.tick > t + 20, tick);
    assert.ok(await page.locator('#fault').isHidden());
    assert.ok(errors.length <= before + 1);
    errors.length = before;
    await page.evaluate(() => { window.game.state.ai[1] = {}; });
  });

  // ---- allies, shelter, formations, income ----
  const setSelected = (types) => page.evaluate((types) => {
    window.game.ui.selected = new Set([...window.game.state.entities.values()].filter((e) => e.empire === 0 && types.includes(e.type)).map((e) => e.id));
  }, types);
  const inside = () => page.evaluate(() => [...window.game.state.entities.values()].reduce((n, e) => n + (e.empire === 0 && e.inside ? e.inside.length : 0), 0));

  await check('the bigger build menu and nine trainees fit the window for every race, and no two buttons share a key', async () => {
    for (const house of [0, 1, 2, 3]) {
      await page.evaluate((house) => window.game.newMap(7, house), house);
      await give({ food: 5000, wood: 5000, silver: 5000, age: 3 });
      await raise(['barracks', 'watchtower', 'works']);
      for (const types of [[], ['villager'], ['barracks'], ['watchtower'], ['works'], ['keep'], ['hero']]) {
        await setSelected(types);
        await page.waitForTimeout(150);
        const seen = await page.evaluate(() => [...document.querySelectorAll('.actions button')].map((b) => {
          const r = b.getBoundingClientRect();
          return { act: b.dataset.act, key: b.querySelector('kbd')?.textContent, out: r.right > innerWidth || r.bottom > innerHeight };
        }));
        assert.deepEqual(seen.filter((b) => b.out).map((b) => b.act), [], `race ${house}, ${types}`);
        const keys = seen.map((b) => b.key).filter(Boolean);
        assert.equal(new Set(keys).size, keys.length, `${types}: ${keys}`);
        if (types[0] === 'barracks') assert.equal(seen.filter((b) => b.act !== 'rally').length, 12, 'nine to train, and move, repair, demolish');
        await shot(`fits-${house}-${types[0] ?? 'menu'}`);
      }
    }
  });

  await check('a silverleaf field is placed with I and gives silver, and the works makes what it is told', async () => {
    await page.evaluate(() => window.game.newMap(7, 0));
    await give({ food: 5000, wood: 5000, silver: 5000, age: 3 });
    await setSelected(['villager']);
    await page.waitForTimeout(150);
    await page.keyboard.press('i');
    await placeSomewhere();
    await until(() => [...window.game.state.entities.values()].some((e) => e.type === 'silverleaf' && e.empire === 0));
    await hurry();
    await finished('silverleaf');
    const { silver } = await facts();
    await until((silver) => window.game.state.empires[0].silver > silver + 2, silver, 30000);
    await until(() => !document.querySelector('[data-stock=silver] small').textContent.startsWith('0'));
    await raise(['works']);
    await setSelected(['works']);
    await page.click('[data-act=give-silver]');
    await page.waitForSelector('[data-act=give-silver].active');
    assert.match(await text('.card p'), /240 silver a minute/);
  });

  await check('a click on a free village offers the lodge, which trains allies', async () => {
    const village = await page.evaluate(() => {
      const { state, cam, ui } = window.game;
      const [v] = [...state.entities.values()].filter((e) => e.type === 'villager' && e.empire === 0);
      const village = state.villages.toSorted((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
      Object.assign(cam, { x: village.x + 1, y: village.y + 1 });
      Object.assign([...state.entities.values()].find((e) => e.type === 'hero' && e.empire === 0), { x: village.x - 2, y: village.y, path: [] }); // it has to be seen
      ui.selected.clear();
      return village;
    });
    await page.waitForTimeout(700);
    await click({ x: 640, y: 360 });
    assert.deepEqual((await facts()).selected, [village.id]);
    await page.waitForTimeout(150);
    await shot('village');
    await page.click('[data-act=lodge]');
    await until(({ x, y }) => [...window.game.state.entities.values()].some((e) => e.type === 'lodge' && e.x === x && e.y === y), village);
    await page.evaluate(() => { // the walk there is long
      const lodge = [...window.game.state.entities.values()].find((e) => e.type === 'lodge');
      const v = [...window.game.state.entities.values()].find((e) => e.order?.targetId === lodge.id);
      Object.assign(v, { x: lodge.x - 1, y: lodge.y, path: [] });
      lodge.progress = 0.99;
    });
    await finished('lodge');
    await until(() => / are with you: 5%/.test(document.getElementById('alerts').innerText));
    await choose((await mine('lodge'))[0].id);
    await page.keyboard.press('z');
    await page.waitForTimeout(200);
    await hurry();
    await until(() => [...window.game.state.entities.values()].some((e) => e.empire === 0 && ['stonekin', 'crowfolk', 'tuskrider'].includes(e.type)));
    await shot('lodge');
  });

  await check('a formation is chosen by key or button, remembered and sent along', async () => {
    await page.keyboard.press('k');
    await page.keyboard.press('u');
    await page.waitForTimeout(150);
    await page.keyboard.press('c');
    await page.waitForSelector('[data-act=line].active');
    await page.keyboard.press('Space');
    await page.mouse.click(700, 440, { button: 'right' });
    await page.click('[data-act=wedge]');
    await page.keyboard.press('a');
    await page.mouse.click(720, 440);
    assert.deepEqual(await page.evaluate(() => window.game.pending.map((c) => [c.type, c.formation])), [['move', 'line'], ['attackMove', 'wedge']]);
    await shot('formation');
    await page.keyboard.press('Space');
    await page.evaluate(() => { window.game.formation = 'group'; });
  });

  await check('soldiers standing idle come back when the base is attacked, those on hold or marching do not', async () => {
    await page.evaluate(() => window.game.newMap(7, 0));
    await page.click('#world', { position: { x: 640, y: 120 } });
    const who = await page.evaluate(async () => {
      const { addUnit } = await import(new URL('src/sim/economy.js', location.href).href);
      const { state, pending } = window.game;
      const [idle, held, marching, ram] = ['swordsman', 'swordsman', 'swordsman', 'ram'].map((type, i) => addUnit(state, type, 0, 52 + i, 52).id);
      pending.push({ type: 'hold', empire: 0, ids: [held] }, { type: 'move', empire: 0, ids: [marching], x: 64, y: 64 });
      return { idle, held, marching, ram };
    });
    const orders = () => page.evaluate((who) => Object.fromEntries(Object.entries(who).map(([k, id]) => [k, window.game.state.entities.get(id).order?.type ?? null])), who);
    await until((id) => window.game.state.entities.get(id).order?.type === 'hold', who.held);
    const [keep] = await mine('keep');
    // An attack on something far from home calls nobody.
    await page.evaluate(async () => {
      const { defendBase } = await import(new URL('src/ui/input.js', location.href).href);
      defendBase(window.game, { id: -1, x: 90, y: 90 });
    });
    await page.waitForTimeout(150);
    assert.equal((await orders()).idle, null);
    await enemyAt('ram', keep.x + 4, keep.y + 1);
    await until((id) => window.game.state.entities.get(id).order?.type === 'attackMove', who.idle, 40000);
    const { held, ram, marching } = await orders();
    assert.deepEqual([held, ram], ['hold', null]);
    assert.notEqual(marching, 'attackMove');
    assert.match(await text('#message'), /back to defend your base/);
    await until(([id, k]) => { const u = window.game.state.entities.get(id); return Math.hypot(u.x - k.x, u.y - k.y) < 14; }, [who.idle, keep], 60000);
  });

  await check('villagers shelter and return, and the alarm takes two presses', async () => {
    await page.evaluate(() => window.game.newMap(7, 0));
    await page.click('#world', { position: { x: 640, y: 120 } });
    await setSelected(['villager']);
    await page.waitForTimeout(150);
    await page.click('[data-act=shelter]');
    await click(await need('keep'));
    const [keep] = await mine('keep');
    await until((id) => window.game.state.entities.get(id).inside.length === 6, keep.id);
    assert.deepEqual((await facts()).selected, [keep.id], 'the keep that holds them is chosen instead');
    await page.waitForTimeout(150);
    assert.match(await text('.card p'), /6 of 20 sheltering here, 48% more damage/);
    assert.doesNotMatch(await text('#message'), /died|idle/);
    await shot('sheltered');
    await page.keyboard.press('e');
    await until(() => [...window.game.state.entities.values()].filter((e) => e.type === 'villager' && e.empire === 0).length === 6);
    await page.click('#alarm');
    await until(() => document.querySelector('#alarm span').textContent === 'Sure?');
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => [...window.game.state.entities.values()].every((e) => e.empire !== 0 || e.order?.type !== 'shelter')), 'one press does nothing');
    await page.keyboard.press('0');
    await until(() => [...window.game.state.entities.values()].every((e) => e.empire !== 0 || e.type !== 'villager'));
    assert.equal(await inside(), 6);
    assert.equal(await text('#call-back span'), 'Return 6');
    await shot('alarm');
    await page.keyboard.press('Shift+Digit0');
    await page.waitForTimeout(200);
    assert.equal(await inside(), 0);
    await until(() => document.querySelector('#call-back').hidden);
  });

  await check('seven formations fit, each has its own key, and the same key again means a loose group', async () => {
    await page.keyboard.press('u');
    await page.waitForTimeout(150);
    for (const [key, id] of Object.entries({ c: 'line', e: 'wedge', r: 'spread', z: 'column', i: 'square', m: 'crescent' })) {
      await page.keyboard.press(key);
      assert.equal(await page.evaluate(() => window.game.formation), id);
    }
    await page.waitForSelector('[data-act=crescent].active');
    const box = await page.locator('[data-act=crescent]').boundingBox();
    assert.ok(box.x + box.width < 1280);
    await shot('formations');
    await page.keyboard.press('m');
    assert.equal(await page.evaluate(() => window.game.formation), 'group');
    await page.keyboard.press('Escape');
  });

  await check('Auto lets the hero use the ability alone, and is remembered in the next match', async () => {
    const isAuto = (on) => until((on) => window.game.state.empires[0].autoAbility === on, on);
    await isAuto(true);
    await page.click('#auto');
    await isAuto(false);
    await page.evaluate(() => window.game.newMap(7, 1));
    await page.waitForTimeout(300);
    await isAuto(false);
    assert.equal(await page.evaluate(() => localStorage.getItem('ashbrand.auto')), 'off');
    await page.click('#auto');
    await isAuto(true);
    await page.evaluate(() => window.game.newMap(7, 0));
    await isAuto(true);
  });

  await check('the music plays, and whoever is selected answers', async () => {
    const heard = [];
    const note = (r) => { if (r.url().endsWith('.mp3')) heard.push([new URL(r.url()).pathname, r.status()]); };
    page.on('response', note);
    await page.evaluate(() => {
      const { play } = HTMLMediaElement.prototype;
      window.tunes = new Set();
      HTMLMediaElement.prototype.play = function () { window.tunes.add(this); return play.call(this); };
      window.game.newMap(7, 2);
    });
    await page.mouse.move(640, 300);
    await until(() => [...window.tunes].some((t) => t.src.endsWith('/music/2.mp3') && t.currentTime > 0.5 && !t.paused));
    await page.evaluate(async () => {
      const { select } = await import(new URL('src/ui/input.js', location.href).href);
      select(window.game, [[...window.game.state.entities.values()].find((e) => e.type === 'villager' && e.empire === 0).id]);
    });
    await until(() => performance.getEntriesByName(new URL('src/voices/2-villager.mp3', location.href).href).length > 0);
    page.off('response', note);
    assert.ok(heard.length >= 2 && heard.every(([, status]) => status < 300), JSON.stringify(heard));
  });

  await check('sound and music can be switched off, and stay off', async () => {
    await page.click('#controls');
    await page.uncheck('#music');
    assert.deepEqual(await page.evaluate(() => [window.game.sound.isOn, window.game.sound.music, localStorage.getItem('ashbrand.music')]), [true, false, 'off']);
    await page.check('#music');
    await page.getByRole('button', { name: 'Back to the land' }).click();
  });

  const fell = (empires) => page.evaluate((empires) => { // leaves each keep one blow from falling, with someone there to strike it
    for (const e of [...window.game.state.entities.values()]) if (e.type === 'keep' && empires.includes(e.empire)) e.hp = 1;
  }, empires);
  const strikeKeep = async (empire, by) => {
    const keep = await page.evaluate((empire) => { const { id, x, y } = [...window.game.state.entities.values()].find((e) => e.type === 'keep' && e.empire === empire); return { id, x, y }; }, empire);
    await fell([empire]);
    const ids = [];
    for (const dy of [0, 1, 2, 3]) ids.push(await enemyAt('swordsman', keep.x - 1, keep.y + dy, by));
    await page.waitForTimeout(400); // until they have seen it
    await page.evaluate(([ids, targetId, empire]) => window.game.state.entities.has(targetId)
      && window.game.pending.push({ type: 'attack', empire, ids, targetId }), [ids, keep.id, by]);
    await until((empire) => !window.game.state.empires[empire].alive, empire);
  };

  await check('victory after the last rival keep, with the best time kept', async () => {
    await page.evaluate(() => window.game.newMap(7, 3));
    for (const empire of [1, 2, 3]) await strikeKeep(empire, 0);
    await until(() => !document.getElementById('ending').hidden);
    const said = await text('#ending');
    assert.match(said, /The land is yours[^]*\d:\d\d[^]*fastest conquest with the Undead/i);
    assert.equal(await page.locator('#empires .out').count(), 3);
    await shot('victory');
    await page.click('#keep-watching');
    await until(() => document.getElementById('ending').hidden);
  });

  await check('defeat when the keep falls, with the choice to watch on or start again', async () => {
    await page.evaluate(() => window.game.newMap(7, 1));
    await strikeKeep(0, 2);
    await until(() => !document.getElementById('ending').hidden);
    assert.match(await text('#ending'), /Your keep has fallen/);
    await shot('defeat');
    await page.click('#keep-watching');
    const { tick } = await facts();
    await until((t) => window.game.state.tick > t + 5, tick);
    assert.ok(await page.locator('#ending').isHidden());
    await page.evaluate(() => window.game.newMap(7, 0));
  });

  await check('minimap moves the view', async () => {
    const box = await page.locator('#minimap').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const { cam } = await facts();
    assert.ok(Math.abs(cam.x - 64) < 3 && Math.abs(cam.y - 64) < 3, `at ${cam.x}, ${cam.y}`);
    await page.keyboard.press('k');
  });

  await check('new land offers the races again, and can be left alone', async () => {
    const { tick } = await facts();
    await page.locator('header .new-land').click();
    assert.ok(await page.locator('.warning').isVisible());
    await page.getByRole('button', { name: 'Stay here' }).click();
    assert.ok((await facts()).tick >= tick);
    await until((t) => window.game.state.tick > t + 10, tick);
    const later = (await facts()).tick;
    await page.locator('header .new-land').click();
    await page.locator('#races .primary').click();
    await until((t) => window.game.state.tick < t, later);
  });

  // ---- the same page on a phone, with fingers ----
  const phone = await browser.newContext({ viewport: { width: 750, height: 342 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p2 = await phone.newPage();
  p2.on('pageerror', (e) => errors.push(String(e)));
  await p2.goto(`http://127.0.0.1:${server.address().port}/`);
  const hand = await phone.newCDPSession(p2);
  const send = (type, points) => hand.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  // Each argument is where the fingers are at one moment; `hold` is how long they rest before moving.
  const fingers = async (moments, hold = 0) => {
    await send('touchStart', moments[0]);
    if (hold) await p2.waitForTimeout(hold);
    for (const points of moments.slice(1)) await send('touchMove', points);
    await send('touchEnd', []);
    await p2.waitForTimeout(60);
  };
  const tapAt = (x, y) => fingers([[[x, y]]]);
  const now = () => p2.evaluate(async () => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    const { state, cam, ui } = window.game;
    const own = [...state.entities.values()].filter((e) => e.empire === 0);
    return { cam: { ...cam }, selected: [...ui.selected], ghost: ui.ghost?.building, own: own.map(({ id, type, kind, order }) => ({ id, type, kind, order })) };
  });
  // Where a thing can be touched, or null when it is out of sight.
  const seen = (type) => p2.evaluate(async (type) => {
    const { toScreen, pick } = await import(new URL('src/ui/view.js', location.href).href);
    const { state, cam, ui } = window.game;
    for (const e of state.entities.values()) {
      if (e.type !== type || e.empire > 0) continue;
      for (const lift of [4, 12, 20, 40]) {
        const p = toScreen(cam, e.x, e.y);
        p.y -= lift * cam.zoom;
        if (document.elementFromPoint(p.x, p.y)?.id === 'world' && pick(state, cam, p.x, p.y, ui)?.id === e.id) return { id: e.id, ...p };
      }
    }
    return null;
  }, type);
  const button = () => p2.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); return document.getElementById('cancel').textContent; });
  const clear = async () => { if (/Cancel|Deselect/.test(await button())) await p2.tap('#cancel'); };
  const showBuild = async () => { if (await button() === 'Build') await p2.tap('#cancel'); await p2.waitForTimeout(100); };

  await check('phone: the first pages fit and speak of fingers', async () => {
    await p2.getByRole('button', { name: 'Start' }).waitFor();
    assert.doesNotMatch(await p2.locator('#start').innerText(), /click|mouse|Shift/i);
    await p2.getByRole('button', { name: 'Start' }).tap();
    await p2.locator('#races .primary').tap();
    await p2.waitForFunction(() => window.game.started && !document.querySelector('dialog[open]'));
    assert.equal(await p2.evaluate(() => document.documentElement.scrollWidth), 750);
    await p2.evaluate(() => window.game.newMap(7, 0));
  });

  await check('phone: a drag moves the map, a pinch zooms, and it comes to rest', async () => {
    const a = await now();
    await fingers([[[400, 200]], [[360, 190]], [[300, 180]]]);
    const b = await now();
    assert.ok(Math.hypot(b.cam.x - a.cam.x, b.cam.y - a.cam.y) > 1);
    await fingers([[[350, 180], [400, 180]], [[330, 180], [420, 180]], [[310, 180], [440, 180]]]);
    const c = await now();
    assert.ok(c.cam.zoom > b.cam.zoom * 1.5, `zoom ${b.cam.zoom} to ${c.cam.zoom}`);
    await fingers([[[310, 180], [440, 180]], [[330, 180], [420, 180]], [[350, 180], [400, 180]]]);
    await fingers([[[300, 180]], [[2, 180]]]); // ends at the very edge, and slides on a little
    await p2.waitForTimeout(1800);
    const d = await now();
    await p2.waitForTimeout(300);
    assert.deepEqual((await now()).cam, d.cam);
    await p2.keyboard.press('k');
    await now();
  });

  await check('phone: tap selects, a second tap orders, Deselect lets go', async () => {
    await clear();
    const v = await seen('villager');
    assert.ok(v, 'no villager in sight');
    await tapAt(v.x, v.y);
    assert.deepEqual((await now()).selected, [v.id]);
    await tapAt(470, 180);
    const after = await now();
    assert.deepEqual(after.selected, [v.id]);
    assert.ok(after.own.find((e) => e.id === v.id).order, 'the villager got no order');
    await p2.tap('#cancel');
    assert.deepEqual((await now()).selected, []);
  });

  await check('phone: with the keep selected, a tap says where new people go', async () => {
    await clear();
    const keep = (await now()).own.find((e) => e.type === 'keep').id;
    await p2.evaluate((id) => { window.game.ui.selected = new Set([id]); }, keep);
    await tapAt(520, 200);
    const rally = () => p2.evaluate((id) => window.game.state.entities.get(id).rally, keep);
    await p2.waitForTimeout(150);
    const first = await rally();
    assert.ok(first, 'no rally point');
    assert.deepEqual((await now()).selected, [keep]);
    await tapAt(560, 160);
    await p2.waitForTimeout(150);
    assert.notDeepEqual(await rally(), first);
    await clear();
  });

  await check('phone: the small map opens large, and a tap on it goes there', async () => {
    const small = await p2.locator('#minimap').boundingBox();
    await tapAt(small.x + 64, small.y + 32);
    await p2.waitForTimeout(100);
    const big = await p2.locator('#minimap').boundingBox();
    assert.ok(big.width > small.width * 3, `${small.width} to ${big.width}`);
    if (process.env.SHOTS) await p2.screenshot({ path: path.join(process.env.SHOTS, 'phone-map.png') });
    await tapAt(big.x + big.width / 2, big.y + big.height / 2);
    await p2.waitForTimeout(100);
    const { cam } = await now();
    assert.ok(Math.abs(cam.x - 64) < 3 && Math.abs(cam.y - 64) < 3, `at ${cam.x}, ${cam.y}`);
    assert.equal((await p2.locator('#minimap').boundingBox()).width, small.width);
    await p2.keyboard.press('k');
    await now();
  });

  await check('phone: hold and drag boxes several, a double tap takes all of a kind', async () => {
    await fingers([[[170, 100]], [[400, 200]], [[600, 235]]], 450);
    const many = (await now()).selected.length;
    assert.ok(many > 2, `${many} selected`);
    await p2.tap('#cancel');
    const v = await seen('villager');
    for (let i = 0; i < 2; i++) await Promise.all([send('touchStart', [[v.x, v.y]]), send('touchEnd', [])]);
    const { selected, own } = await now();
    assert.ok(selected.length > 1 && selected.every((id) => own.find((e) => e.id === id).type === 'villager'), `${selected.length} selected`);
    await clear();
  });

  await check('phone: a building goes where the finger lifts, a wall follows the finger', async () => {
    await p2.evaluate(() => Object.assign(window.game.state.empires[0], { food: 5000, wood: 5000, silver: 5000 }));
    const count = async (type) => (await now()).own.filter((e) => e.type === type).length;
    await clear();
    await showBuild();
    await p2.tap('[data-act=house]');
    assert.equal((await now()).ghost, 'house');
    for (const [x, y] of [[560, 220], [600, 180], [250, 220], [200, 130], [500, 230]]) {
      await tapAt(x, y);
      await p2.waitForTimeout(150);
      if (await count('house')) break;
    }
    assert.equal(await count('house'), 1);
    await showBuild();
    await p2.locator('[data-act=wall]').scrollIntoViewIfNeeded();
    await p2.tap('[data-act=wall]');
    await fingers([[[520, 230]], [[560, 210]], [[600, 190]]]);
    await p2.waitForTimeout(150);
    assert.ok(await count('wall') > 2);
  });

  await check('phone: holding a button explains it and does not press it', async () => {
    await clear();
    await showBuild();
    await p2.locator('[data-act=house]').scrollIntoViewIfNeeded(); // the row stays where it was swiped to
    const box = await p2.locator('[data-act=house]').boundingBox();
    await send('touchStart', [[box.x + 20, box.y + 30]]);
    await p2.waitForTimeout(650);
    assert.ok(await p2.locator('#tip').isVisible());
    await send('touchEnd', []);
    assert.equal((await now()).ghost, undefined);
    assert.ok(await p2.locator('#tip').isHidden());
  });

  await check('phone: villagers shelter with their own button, and the alarm takes two taps', async () => {
    await clear();
    const v = await seen('villager');
    await tapAt(v.x, v.y);
    await p2.waitForTimeout(150);
    const outside = () => p2.evaluate(() => [...window.game.state.entities.values()].filter((e) => e.type === 'villager' && e.empire === 0).length);
    const all = await outside();
    await p2.tap('[data-act=shelter]');
    await p2.waitForTimeout(150);
    assert.equal(await button(), 'Cancel');
    await tapAt(330, 230); // open land: the nearest shelter
    await p2.waitForFunction((n) => [...window.game.state.entities.values()].filter((e) => e.type === 'villager' && e.empire === 0).length === n, all - 1);
    await clear();
    await p2.tap('#alarm');
    await p2.waitForTimeout(150);
    assert.equal(await outside(), all - 1);
    await p2.tap('#alarm');
    await p2.waitForFunction(() => [...window.game.state.entities.values()].every((e) => e.empire !== 0 || e.type !== 'villager'), null, { timeout: 40000 });
    if (process.env.SHOTS) await p2.screenshot({ path: path.join(process.env.SHOTS, 'phone-alarm.png') });
    await p2.tap('#call-back');
    await p2.waitForTimeout(200);
    assert.ok(await outside() >= all);
  });

  await check('phone: a tap on a free village offers the lodge', async () => {
    await clear();
    const id = await p2.evaluate(() => {
      const { state, cam } = window.game;
      const [v] = state.villages;
      Object.assign(cam, { x: v.x + 1, y: v.y + 1 });
      Object.assign([...state.entities.values()].find((e) => e.type === 'hero' && e.empire === 0), { x: v.x - 2, y: v.y, path: [] });
      return v.id;
    });
    await p2.waitForTimeout(700);
    await tapAt(375, 171);
    assert.deepEqual((await now()).selected, [id]);
    await p2.waitForTimeout(150);
    assert.ok(await p2.locator('[data-act=lodge]').isVisible());
    await p2.keyboard.press('k');
    await clear();
  });

  await check('phone: the build buttons swipe sideways, and it can be turned upright', async () => {
    const row = p2.locator('.actions');
    await clear();
    assert.ok(await p2.evaluate(() => Boolean(document.fullscreenElement)));
    await p2.evaluate(() => document.exitFullscreen());
    await p2.waitForTimeout(200);
    await p2.setViewportSize({ width: 390, height: 664 });
    await showBuild();
    const box = await row.boundingBox();
    await row.evaluate((e) => { e.scrollLeft = 0; });
    const y = box.y + 40;
    await fingers([[[340, y]], [[300, y]], [[200, y]], [[80, y]]]);
    await p2.waitForTimeout(300);
    assert.ok(await row.evaluate((e) => e.scrollLeft) > 50);
    assert.equal((await now()).ghost, undefined);
    assert.equal((await now()).cam.w, 390);
    if (process.env.SHOTS) await p2.screenshot({ path: path.join(process.env.SHOTS, 'phone.png') });
  });

  await check('phone: Auto can be pressed without setting off the ability', async () => {
    for (const size of [{ width: 390, height: 664 }, { width: 750, height: 342 }]) {
      await p2.setViewportSize(size);
      await p2.waitForTimeout(150);
      const [auto, ability] = await Promise.all(['#auto', '#hero .ability'].map((q) => p2.locator(q).boundingBox()));
      assert.ok(auto.height >= 36 && auto.width >= 40, `${auto.width} by ${auto.height}`);
      assert.ok(auto.x >= ability.x + ability.width + 6 || auto.y + auto.height <= ability.y - 6);
      const before = await p2.evaluate(() => window.game.autoAbility);
      await p2.tap('#auto');
      assert.equal(await p2.evaluate(() => window.game.autoAbility), !before);
      if (process.env.SHOTS) await p2.screenshot({ path: path.join(process.env.SHOTS, `phone-auto-${size.width}.png`) });
    }
    assert.ok(await p2.locator('.ability.ready').count());
    const [alarm, face, age] = await Promise.all(['#alarm', '.face', '#next-age'].map((q) => p2.locator(q).boundingBox()));
    assert.ok(alarm.x >= age.x + age.width, 'the alarm is beside the age');
    assert.ok(alarm.y + alarm.height <= face.y || alarm.x >= face.x + face.width, 'the alarm is not under the hero');
  });

  assert.deepEqual(errors, []);
  console.log(`\n${checks.length} checks passed, no console errors`);
} catch (error) {
  await shot('failed');
  console.error(error);
  if (errors.length) console.error('Console errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
