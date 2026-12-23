import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { canPlace } from '../src/sim/economy.js';
import { TICKS, UNITS } from '../src/sim/data.js';

const all = (s, type) => [...s.entities.values()].filter((e) => e.type === type);
const own = (s, type, empire = 0) => all(s, type).filter((e) => e.empire === empire);
const run = (s, ticks) => { for (let i = 0; i < ticks; i++) step(s, []); };
const near = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`);
const ids = (list) => list.map((e) => e.id);
const apart = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function openWorld() {
  const s = createWorld(1);
  s.blocked.fill(0);
  for (const e of s.entities.values()) {
    if (e.kind === 'resource') s.entities.delete(e.id);
    if (e.type === 'keep') for (let i = 0; i < 16; i++) s.blocked[(e.y + (i >> 2)) * 128 + e.x + (i % 4)] = 1;
  }
  return s;
}
function add(s, type, x, y, amount = 300) {
  const e = { id: s.nextId++, kind: 'resource', type, x, y, amount };
  s.entities.set(e.id, e);
  s.blocked[y * 128 + x] = 1;
  return e;
}
const order = (s, type, rest) => step(s, [{ type, empire: 0, ...rest }]);
const ok = (refused) => assert.deepEqual(refused, []);

// Villagers side by side at (40, 40), ready to work close by.
function crew(count) {
  const s = openWorld();
  const vs = own(s, 'villager').slice(0, count);
  vs.forEach((v, i) => Object.assign(v, { x: 40 + i, y: 40 }));
  return { s, vs, me: s.empires[0], keep: own(s, 'keep')[0] };
}
function finish(s, building, x, y, vs) {
  ok(order(s, 'build', { ids: ids(vs), building, x, y }));
  const b = [...s.entities.values()].at(-1);
  for (let i = 0; i < 2000 && b.progress < 1; i++) step(s, []);
  assert.equal(b.progress, 1);
  return b;
}

test('gathering pays directly', () => {
  const { s, vs: [v], me } = crew(1);
  const tree = add(s, 'tree', 41, 41);
  ok(order(s, 'gather', { ids: [v.id], targetId: tree.id }));
  run(s, 199);
  near(me.wood, 305);
  near(tree.amount, 295);
});

test('empty tree, next tree', () => {
  const { s, vs: [v], me } = crew(1);
  const tree = add(s, 'tree', 41, 41, 1);
  add(s, 'mine', 42, 42);
  const next = add(s, 'tree', 50, 41);
  ok(order(s, 'gather', { ids: [v.id], targetId: tree.id }));
  run(s, 150);
  assert.equal(s.entities.has(tree.id), false);
  assert.equal(s.blocked[41 * 128 + 41], 0);
  assert.deepEqual(v.order, { type: 'gather', targetId: next.id });
  assert.equal(apart(v, next), 1);
  assert.ok(me.wood > 301);
});

test('nothing nearby means idle', () => {
  const { s, vs: [v] } = crew(1);
  const tree = add(s, 'tree', 41, 41, 1);
  add(s, 'tree', 54, 41);
  ok(order(s, 'gather', { ids: [v.id], targetId: tree.id }));
  run(s, 60);
  assert.equal(v.order, null);
});

test('never over-collects', () => {
  const { s, vs, me } = crew(6);
  const tree = add(s, 'tree', 42, 42, 1);
  ok(order(s, 'gather', { ids: ids(vs), targetId: tree.id }));
  run(s, 200);
  near(me.wood, 301, 1e-9);
  assert.equal(s.entities.has(tree.id), false);
});

test('only villagers gather', () => {
  const { s, vs, me } = crew(2);
  const [hero] = own(s, 'hero');
  const tree = add(s, 'tree', 42, 42);
  assert.equal(order(s, 'gather', { ids: [hero.id], targetId: tree.id }).length, 1);
  assert.equal(hero.order, null);
  assert.equal(order(s, 'gather', { ids: ids([hero, ...vs]), targetId: tree.id }).length, 1);
  assert.equal(hero.order, null);
  run(s, 100);
  assert.ok(me.wood > 302);
});

test('gatherers take separate tiles, and overflow to the next tree', () => {
  const { s, vs } = crew(6);
  const trees = [];
  for (let x = 40; x < 46; x++) for (let y = 44; y < 47; y++) trees.push(add(s, 'tree', x, y));
  const target = trees.find((t) => t.x === 42 && t.y === 44);
  ok(order(s, 'gather', { ids: ids(vs), targetId: target.id }));
  assert.equal(vs.filter((v) => v.order.targetId === target.id).length, 3);
  run(s, 100);
  assert.equal(new Set(vs.map((v) => `${v.x},${v.y}`)).size, 6);
  for (const v of vs) assert.equal(apart(v, s.entities.get(v.order.targetId)), 1);
});

test('an enclosed tree sends villagers to one they can reach', () => {
  const { s, vs: [v], me } = crew(1);
  let middle;
  for (let x = 44; x < 49; x++) for (let y = 38; y < 43; y++) {
    const t = add(s, 'tree', x, y);
    if (x === 46 && y === 40) middle = t;
  }
  ok(order(s, 'gather', { ids: [v.id], targetId: middle.id }));
  run(s, 100);
  assert.ok(me.wood > 301);
});

test('a walled-off resource is refused', () => {
  const { s, vs: [v] } = crew(1);
  const mine = add(s, 'mine', 50, 50);
  for (let x = 48; x <= 52; x++) for (let y = 48; y <= 52; y++) if (apart({ x, y }, mine) === 2) s.blocked[y * 128 + x] = 1;
  assert.equal(order(s, 'gather', { ids: [v.id], targetId: mine.id }).length, 1);
  assert.equal(v.order, null);
});

test('house raises the limit only when finished', () => {
  const { s, vs: [v], me } = crew(1);
  ok(order(s, 'build', { ids: [v.id], building: 'house', x: 41, y: 41 }));
  assert.equal(me.wood, 200);
  run(s, 198);
  assert.equal(me.popCap, 10);
  run(s, 2);
  assert.equal(me.popCap, 20);
  assert.equal(v.order, null);
});

test('extra builders add half a villager each', () => {
  const { s, vs } = crew(3);
  ok(order(s, 'build', { ids: ids(vs), building: 'house', x: 41, y: 41 }));
  run(s, 99);
  assert.equal(own(s, 'house')[0].progress, 1);
});

test('limit stops at 80', () => {
  const { s, vs, me } = crew(6);
  me.wood = 1000;
  for (let i = 0; i < 10; i++) finish(s, 'house', 40 + (i % 5) * 3, 42 + (i > 4) * 3, vs);
  assert.equal(me.popCap, 80);
});

test('bad placement is free', () => {
  const { s, vs, me, keep } = crew(2);
  const farm = finish(s, 'farm', 50, 50, vs);
  const tree = add(s, 'tree', 60, 60);
  s.blocked[70 * 128 + 70] = 1;
  me.wood = 500;
  const [hero] = own(s, 'hero');
  const [stranger] = own(s, 'hero', 1);
  const spots = [stranger, tree, keep, farm, { x: 70, y: 70 }, { x: 127, y: 60 }, { x: -1, y: 60 }, { x: 60.5, y: 60 }];
  for (const { x, y } of spots) {
    assert.equal(typeof canPlace(s, 0, 'house', x, y), 'string');
    assert.equal(order(s, 'build', { ids: ids(vs), building: 'house', x, y }).length, 1);
  }
  assert.equal(order(s, 'build', { ids: [hero.id], building: 'house', x: 80, y: 60 }).length, 1);
  assert.equal(me.wood, 500);
  assert.equal(own(s, 'house').length, 0);
  assert.equal(canPlace(s, 0, 'house', 80, 60), null);
});

test('your own people step aside for a building', () => {
  const { s, vs: [builder, idler, walker] } = crew(3);
  idler.x = 60; idler.y = 60;
  walker.x = 61; walker.y = 61;
  ok(order(s, 'move', { ids: [walker.id], x: 70, y: 61 }));
  const tx = Math.round(walker.x);
  ok(order(s, 'build', { ids: [builder.id], building: 'house', x: 60, y: 60 }));
  assert.ok(tx === 61);
  for (const u of [idler, walker]) assert.equal(s.blocked[Math.round(u.y) * 128 + Math.round(u.x)], 0);
  assert.ok(apart(idler, { x: 60, y: 60 }) <= 2);
  run(s, 100);
  assert.deepEqual([walker.x, walker.y], [70, 61]);
});

test('a site no builder can reach is free', () => {
  const { s, vs, me } = crew(1);
  for (let x = 48; x <= 54; x++) for (let y = 48; y <= 54; y++) if (apart({ x, y }, { x: 51, y: 51 }) === 3) s.blocked[y * 128 + x] = 1;
  assert.equal(order(s, 'build', { ids: ids(vs), building: 'house', x: 50, y: 50 }).length, 1);
  assert.deepEqual([me.wood, own(s, 'house').length, s.blocked[50 * 128 + 50], vs[0].order], [300, 0, 0, null]);
});

test('two orders, money for one', () => {
  const { s, vs, me } = crew(2);
  me.wood = 100;
  const build = (x) => ({ type: 'build', empire: 0, ids: ids(vs), building: 'house', x, y: 44 });
  const refused = step(s, [build(40), build(44)]);
  assert.deepEqual(refused.map((r) => r.reason), ['Not enough wood']);
  assert.equal(own(s, 'house').length, 1);
  assert.equal(me.wood, 0);
});

test('construct sends help to an unfinished building only', () => {
  const { s, vs: [a, b] } = crew(2);
  ok(order(s, 'build', { ids: [a.id], building: 'house', x: 41, y: 41 }));
  const [house] = own(s, 'house');
  ok(order(s, 'construct', { ids: [b.id], targetId: house.id }));
  assert.deepEqual(b.order, { type: 'construct', targetId: house.id });
  run(s, 150);
  assert.equal(house.progress, 1);
  assert.equal(order(s, 'construct', { ids: [b.id], targetId: house.id }).length, 1);
});

test('builders go on to the next unfinished building nearby', () => {
  const { s, vs: [v] } = crew(1);
  ok(order(s, 'build', { ids: [v.id], building: 'house', x: 46, y: 41 }));
  ok(order(s, 'build', { ids: [v.id], building: 'house', x: 41, y: 41 }));
  run(s, 500);
  assert.deepEqual(own(s, 'house').map((h) => h.progress), [1, 1]);
  assert.equal(v.order, null);
});

test('training', () => {
  const { s, me, keep } = crew(0);
  ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  assert.equal(me.food, 200);
  run(s, UNITS.villager.trainTicks - 2);
  assert.equal(own(s, 'villager').length, 6);
  run(s, 1);
  assert.equal(own(s, 'villager').length, 7);
  assert.equal(me.popUsed, 7);
  const v = own(s, 'villager').at(-1);
  assert.ok(v.x >= keep.x - 1 && v.x <= keep.x + 4 && v.y >= keep.y - 1 && v.y <= keep.y + 4);
  assert.equal(s.blocked[v.y * 128 + v.x], 0);
});

test('the queue holds five', () => {
  const { s, me, keep } = crew(0);
  me.food = 1000;
  for (let i = 0; i < 5; i++) ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  assert.equal(order(s, 'train', { buildingId: keep.id, unit: 'villager' }).length, 1);
  assert.equal(me.food, 500);
});

test('full population waits', () => {
  const { s, vs, me, keep } = crew(1);
  me.food = 1000;
  for (let i = 0; i < 5; i++) ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  run(s, 3000);
  assert.deepEqual([me.popUsed, own(s, 'villager').length, keep.queue.length], [10, 10, 1]);
  finish(s, 'house', 42, 42, vs);
  run(s, 1);
  assert.deepEqual([me.popUsed, own(s, 'villager').length, keep.queue.length], [11, 11, 0]);
});

test('cancel refunds', () => {
  const { s, me, keep } = crew(0);
  for (let i = 0; i < 2; i++) ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  ok(order(s, 'cancelTrain', { buildingId: keep.id }));
  assert.equal(me.food, 200);
  assert.equal(keep.queue.length, 1);
  assert.ok(keep.queue[0].ticksLeft < UNITS.villager.trainTicks);
  ok(order(s, 'cancelTrain', { buildingId: keep.id }));
  assert.equal(order(s, 'cancelTrain', { buildingId: keep.id }).length, 1);
  assert.equal(me.food, 300);
});

test('farm holds six', () => {
  const { s, vs, me, keep } = crew(6);
  const farm = finish(s, 'farm', 40, 42, vs);
  ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  run(s, UNITS.villager.trainTicks);
  const seventh = own(s, 'villager').at(-1);
  assert.equal(order(s, 'gather', { ids: [seventh.id], targetId: farm.id }).length, 1);
  assert.equal(seventh.order, null);
  // Asking for all seven keeps the six who are already there.
  assert.equal(order(s, 'gather', { ids: ids([seventh, ...vs]), targetId: farm.id }).length, 1);
  assert.ok(vs.every((v) => v.order.targetId === farm.id));
  assert.equal(new Set(vs.map((v) => `${v.x},${v.y}`)).size, 6);
  run(s, 6000);
  const food = me.food;
  run(s, 200);
  near(me.food - food, 30);
});

test('farm builders start farming', () => {
  const { s, vs, keep, me } = crew(6);
  me.food = 100;
  ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  run(s, UNITS.villager.trainTicks);
  const seven = own(s, 'villager');
  const farm = finish(s, 'farm', 40, 42, seven);
  assert.equal(seven.filter((v) => v.order?.type === 'gather' && v.order.targetId === farm.id).length, 6);
  assert.equal(seven.filter((v) => v.order === null).length, 1);
});

test('others cannot use my farm, nor me an unfinished one', () => {
  const { s, vs } = crew(2);
  ok(order(s, 'build', { ids: [vs[0].id], building: 'farm', x: 40, y: 42 }));
  const [farm] = own(s, 'farm');
  assert.equal(order(s, 'gather', { ids: [vs[1].id], targetId: farm.id }).length, 1);
  run(s, UNITS.villager.trainTicks);
  const [other] = own(s, 'villager', 1);
  assert.equal(step(s, [{ type: 'gather', empire: 1, ids: [other.id], targetId: farm.id }]).length, 1);
});

test('rally: new villagers walk to the point, or work the target', () => {
  const { s, keep, me } = crew(0);
  me.food = 1000;
  const train = () => { ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' })); run(s, 700); return own(s, 'villager').at(-1); };
  ok(order(s, 'rally', { buildingId: keep.id, x: 35, y: 30 }));
  assert.deepEqual(keep.rally, { x: 35, y: 30 });
  const a = train();
  assert.deepEqual([a.x, a.y, a.order], [35, 30, null]);
  const tree = add(s, 'tree', 35, 25, 3);
  const next = add(s, 'tree', 38, 25);
  ok(order(s, 'rally', { buildingId: keep.id, x: 35, y: 25, targetId: tree.id }));
  const b = train();
  assert.equal(b.order.type, 'gather');
  // The flag follows when its tree is used up.
  assert.equal(s.entities.has(tree.id), false);
  assert.deepEqual(keep.rally, { x: 38, y: 25, targetId: next.id });
  const farmRally = order(s, 'rally', { buildingId: keep.id, x: 35, y: 25, targetId: 99999 });
  assert.equal(farmRally.length, 1);
});

// A sensible opening: food first, then wood; always training, houses ahead of need, farms before the berries go.
function playOpening(seed, ticks, watch = () => {}) {
  const s = createWorld(seed);
  const me = s.empires[0];
  const [keep] = own(s, 'keep');
  const home = s.map.starts[0];
  const closest = (type) => all(s, type).sort((a, b) => apart(a, home) - apart(b, home))[0];
  const site = (building) => {
    for (let r = 4; r < 20; r++)
      for (let y = home.y - r; y <= home.y + r; y++)
        for (let x = home.x - r; x <= home.x + r; x++)
          if (apart({ x, y }, home) === r && !canPlace(s, 0, building, x, y)) return { x, y };
  };
  let time = 0;
  for (let t = 0; t < ticks; t++) {
    const commands = [];
    const say = (type, rest) => commands.push({ type, empire: 0, ...rest });
    if (t % TICKS === 0) {
      const vs = own(s, 'villager');
      const doing = (gives) => vs.filter((v) => {
        const type = s.entities.get(v.order?.targetId)?.type;
        return v.order?.type === 'gather' && (gives === 'wood' ? type === 'tree' : type !== 'tree' && type !== 'mine');
      });
      const sites = [...own(s, 'house'), ...own(s, 'farm')].filter((b) => b.progress < 1);
      const busy = new Set();
      let wood = me.wood;
      const woodmen = doing('wood');
      const build = (building, cost, crew) => {
        const at = site(building);
        if (!at || wood < cost || !crew.length) return;
        wood -= cost;
        crew.forEach((v) => busy.add(v));
        say('build', { ids: ids(crew), building, ...at });
      };
      if (keep.queue.length < 2 && me.food >= 100 && me.popUsed < 80) say('train', { buildingId: keep.id, unit: 'villager' });
      const housing = me.popCap + 10 * sites.filter((b) => b.type === 'house').length;
      if (housing < 80 && me.popUsed + 5 > housing) build('house', 100, (woodmen.length ? woodmen : vs).slice(0, 2));
      const farms = own(s, 'farm');
      const wild = [...all(s, 'berries'), ...all(s, 'deer')].filter((r) => apart(r, home) <= 16);
      if (wild.reduce((n, r) => n + r.amount, 0) < 1500 && farms.length * 6 < vs.length / 2 && !sites.length)
        build('farm', 200, woodmen.slice(0, 6));
      for (const v of vs.filter((v) => !v.order && !busy.has(v))) {
        const farm = farms.find((f) => f.progress === 1 && vs.filter((w) => w.order?.targetId === f.id).length < 6);
        const food = wild.length ? closest(wild[0].type) : farm;
        const target = food && doing('food').length <= woodmen.length * 1.5 ? food : closest('tree');
        say('gather', { ids: [v.id], targetId: target.id });
        if (target.type === 'tree') woodmen.push(v);
      }
    }
    const start = performance.now();
    step(s, commands);
    time += performance.now() - start;
    watch(s);
  }
  return { s, me, msPerStep: time / ticks };
}

// One keep trains one villager per 17 seconds, so 23 people is the most five minutes can give.
test('a sensible opening keeps training, and passes 30 people', () => {
  const reached = {};
  let atFive;
  const { s, me, msPerStep } = playOpening(1, 13000, (s) => {
    const { food, wood, silver, popUsed } = s.empires[0];
    assert.ok(food >= 0 && wood >= 0 && silver >= 0, `negative stock at ${s.tick}`);
    for (const e of s.entities.values())
      if (e.kind === 'unit') assert.equal(s.blocked[Math.round(e.y) * 128 + Math.round(e.x)], 0, `stuck at ${s.tick}`);
    for (const n of [10, 20, 30]) if (popUsed >= n) reached[n] ??= s.tick / TICKS;
    if (s.tick === 6000) atFive = popUsed;
  });
  assert.equal(s.tick, 13000);
  assert.ok(atFive >= 20, `only ${atFive} after five minutes`);
  assert.ok(me.popUsed > 30, `only ${me.popUsed} ${JSON.stringify(reached)}`);
  assert.ok(msPerStep < 1, `${msPerStep} ms`);
});

test('the same seed and commands give the same match', () => {
  const look = ({ s }) => JSON.stringify([[...s.entities.values()], s.empires]);
  assert.equal(look(playOpening(2, 1500)), look(playOpening(2, 1500)));
});
