// Plays the real page with a real mouse and keyboard. Run with: node test/browser.mjs
// Set SHOTS to a folder to keep screenshots.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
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
const facts = () => page.evaluate(() => {
  const { state, cam, ui, paused } = window.game;
  return { tick: state.tick, ...state.empires[0], cam: { ...cam }, selected: [...ui.selected], paused, ghost: ui.ghost && { ...ui.ghost } };
});
// Finds an entity by the rules of the page and returns where to click it.
const spot = (type, skip = []) => page.evaluate(async ([type, skip]) => {
  const { toScreen, pick } = await import(new URL('src/ui/view.js', location.href).href);
  const { state, cam, ui } = window.game;
  const lift = { villager: 10, tree: 14, berries: 4, keep: 40, farm: 0, house: 14 }[type];
  const spots = [...state.entities.values()]
    .filter((e) => e.type === type && !skip.includes(e.id) && !(e.empire > 0))
    .map((e) => {
      const half = { keep: 1.5, house: 0.5, farm: 1 }[type] ?? 0;
      const p = toScreen(cam, e.x + half, e.y + half);
      return { id: e.id, x: p.x, y: p.y - lift * cam.zoom };
    })
    .filter((p) => p.x > 20 && p.x < cam.w - 300 && p.y > 60 && p.y < cam.h - 180 && pick(state, cam, p.x, p.y, ui)?.id === p.id)
    .sort((a, b) => Math.hypot(a.x - cam.w / 2, a.y - cam.h / 2) - Math.hypot(b.x - cam.w / 2, b.y - cam.h / 2));
  return spots[0] ?? null;
}, [type, skip]);
const need = async (type, skip) => {
  const p = await spot(type, skip);
  assert.ok(p, `no ${type} to click on screen`);
  return p;
};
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
  await page.evaluate(() => window.game.newMap(7));

  await check('waits behind the opening screen until Start', async () => {
    await page.waitForTimeout(400);
    assert.equal((await facts()).tick, 0);
    await shot('start');
    await page.getByRole('button', { name: 'Start' }).click();
    await until(() => window.game.state.tick > 3);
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
    await until(() => document.querySelector('#goals li:nth-child(2)').classList.contains('done'));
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
    const drag = async (x, y) => {
      await page.mouse.move(200, 80);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 4 });
      assert.ok(await page.evaluate(() => window.game.ui.dragBox));
    };
    const ended = async (how) => assert.equal(await page.evaluate(() => window.game.ui.dragBox), null, how);
    await drag(960, 660);
    await page.mouse.move(700, 650);
    await page.mouse.up();
    await ended('over the HUD');
    await drag(1000, 500);
    await page.mouse.move(1400, 800);
    await page.mouse.up();
    await ended('outside the window');
    await drag(900, 500);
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

  await check('news when a source runs out, and an ending with a rank', async () => {
    await page.evaluate(() => { // leave one villager on the very last deer
      const { state, ui } = window.game;
      const all = [...state.entities.values()];
      const deer = all.filter((e) => e.type === 'deer');
      for (const d of deer.slice(1)) state.entities.delete(d.id);
      const worker = all.find((e) => e.type === 'villager' && e.empire === 0);
      Object.assign(deer[0], { x: Math.round(worker.x) + 1, y: Math.round(worker.y), amount: 0.2 });
      ui.selected = new Set([worker.id]);
      window.game.pending.push({ type: 'gather', empire: 0, ids: [worker.id], targetId: deer[0].id });
    });
    await until(() => /^The deer are gone\. \d+ villagers? (is|are) idle\.$/.test(document.getElementById('message').textContent));
    assert.ok(await page.locator('#idle.pulse').count());
    await shot('idle-news');
    await page.evaluate(() => { for (let i = 0; i < 7; i++) window.game.goals.done.add(i); });
    await until(() => !document.getElementById('victory').hidden);
    assert.match(await page.locator('#victory').innerText(), /Lord of Embers[^]*Finished in \d:\d\d/);
    assert.equal(await page.evaluate(() => document.getElementById('goals').open), false);
    await shot('victory');
    await page.click('#keep-playing');
  });

  await check('minimap moves the view', async () => {
    const box = await page.locator('#minimap').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const { cam } = await facts();
    assert.ok(Math.abs(cam.x - 64) < 3 && Math.abs(cam.y - 64) < 3, `at ${cam.x}, ${cam.y}`);
    await page.keyboard.press('k');
  });

  await check('new land asks first', async () => {
    const { tick } = await facts();
    await page.locator('header .new-land').click();
    await page.getByRole('button', { name: 'Stay here' }).click();
    assert.ok((await facts()).tick >= tick);
    await page.locator('header .new-land').click();
    await page.getByRole('button', { name: 'Start a new land' }).click();
    await until((t) => window.game.state.tick < t, tick);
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
