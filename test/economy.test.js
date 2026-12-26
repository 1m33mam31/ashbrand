import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { addBuilding, addUnit, canPlace, isInspired } from '../src/sim/economy.js';
import { FARM, HERO_AURA, TICKS, UNITS } from '../src/sim/data.js';

const all = (s, type) => [...s.entities.values()].filter((e) => e.type === type);
const own = (s, type, empire = 0) => all(s, type).filter((e) => e.empire === empire);
const run = (s, ticks) => { for (let i = 0; i < ticks; i++) step(s, []); };
const near = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`);
const ids = (list) => list.map((e) => e.id);
const apart = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function openWorld() {
  const s = createWorld(1);
  s.stones = [];
  s.treasures = [];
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
  near(me.wood, 307.5);
  near(tree.amount, 292.5);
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

test('only villagers gather wood', () => {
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

test('limit stops at 200', () => {
  const { s, vs, me } = crew(6);
  me.wood = 2300;
  for (let i = 0; i < 20; i++) finish(s, 'house', 40 + (i % 5) * 3, 42 + Math.floor(i / 5) * 3, vs);
  assert.equal(me.popCap, 200);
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
  near(me.food - food, 10 * 6 * FARM.rate);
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

test('each resource pays its own rate, as the numbers say', () => {
  for (const [type, stock, rate] of [['berries', 'food', 0.67], ['deer', 'food', 0.84], ['mine', 'silver', 0.6], ['tree', 'wood', 0.75]]) {
    const { s, vs: [v], me } = crew(1);
    const before = me[stock];
    ok(order(s, 'gather', { ids: [v.id], targetId: add(s, type, 41, 41).id }));
    run(s, 199);
    near(me[stock] - before, rate * 10);
  }
});

test('the next tree may be 12 tiles away, not 13', () => {
  for (const [gap, found] of [[12, true], [13, false]]) {
    const { s, vs: [v] } = crew(1);
    const tree = add(s, 'tree', 41, 41, 1);
    const next = add(s, 'tree', 41 + gap, 41);
    ok(order(s, 'gather', { ids: [v.id], targetId: tree.id }));
    run(s, 60);
    assert.equal(v.order?.targetId, found ? next.id : undefined);
  }
});

test('gatherers and builders find a new way round a new building', () => {
  for (const type of ['gather', 'construct']) {
    const { s, vs: [v] } = crew(1);
    const target = type === 'gather' ? add(s, 'tree', 60, 40) : addBuilding(s, 'house', 0, 60, 40, 0);
    ok(order(s, type, { ids: [v.id], targetId: target.id }));
    run(s, 5);
    for (let y = 34; y < 46; y += 2) addBuilding(s, 'house', 0, 48, y, 1);
    for (let i = 0; i < 200; i++) {
      step(s, []);
      assert.equal(s.blocked[Math.round(v.y) * 128 + Math.round(v.x)], 0);
    }
    assert.deepEqual(v.order, { type, targetId: target.id });
    assert.deepEqual(v.path, []);
    assert.ok(v.x > 50);
  }
});

const trainOne = (s, keep) => {
  s.empires[0].food = 1000;
  ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  run(s, UNITS.villager.trainTicks);
  return own(s, 'villager').at(-1);
};

test('new villagers do not appear in a sealed pocket', () => {
  for (const rally of [null, { x: 40, y: 40 }]) {
    const { s, keep } = crew(6);
    // Seals off the corner of the keep that faces both the player and the rally point.
    for (const [x, y] of [[4, 1], [5, 3], [3, 5], [1, 4]]) addBuilding(s, 'house', 0, keep.x + x, keep.y + y, 1);
    if (rally) ok(order(s, 'rally', { buildingId: keep.id, ...rally }));
    for (let i = 0; i < 3; i++) {
      const v = trainOne(s, keep);
      ok(order(s, 'move', { ids: [v.id], x: 60, y: 60 }));
      run(s, 400);
      assert.ok(apart(v, { x: 60, y: 60 }) <= 2, `stuck at ${v.x},${v.y}`);
    }
  }
});

test('a walled-in keep holds its villager until there is a way out', () => {
  const { s, keep } = crew(6);
  const ring = [];
  for (let y = keep.y - 1; y <= keep.y + 4; y++) for (let x = keep.x - 1; x <= keep.x + 4; x++) if (!s.blocked[y * 128 + x]) ring.push(y * 128 + x);
  const [hero] = own(s, 'hero');
  Object.assign(hero, { x: 60, y: 60 });
  for (const i of ring) s.blocked[i] = 1;
  const last = trainOne(s, keep);
  run(s, 50);
  assert.equal(own(s, 'villager').length, 6);
  assert.equal(keep.queue.length, 1);
  assert.equal(canPlace(s, 0, 'house', 60, 70), null); // already walled in, so building is not to blame
  s.blocked[ring[0]] = 0;
  run(s, 1);
  assert.equal(keep.queue.length, 0);
  const v = own(s, 'villager').at(-1);
  assert.notEqual(v, last);
  assert.equal(v.y * 128 + v.x, ring[0]);
});

test('you cannot wall in your own keep', () => {
  const { s, vs, me, keep } = crew(6);
  // Houses all round a small yard, with one gap.
  for (let i = -6; i < 10; i += 2) for (const [x, y] of [[i, -6], [i, 8], [-6, i], [8, i]]) {
    if (x === 8 && y === 2) continue;
    if (canPlace(s, 0, 'house', keep.x + x, keep.y + y)) continue; // a corner, already there
    addBuilding(s, 'house', 0, keep.x + x, keep.y + y, 1);
  }
  const gap = { x: keep.x + 8, y: keep.y + 2 };
  const blocked = s.blocked.slice();
  assert.equal(canPlace(s, 0, 'house', gap.x, gap.y), 'That would wall in your keep');
  assert.deepEqual(s.blocked, blocked);
  assert.deepEqual(order(s, 'build', { ids: ids(vs), building: 'house', ...gap }).map((r) => r.reason), ['That would wall in your keep']);
  assert.equal(me.wood, 300);
  assert.equal(canPlace(s, 0, 'house', keep.x + 10, keep.y + 2), 'That would wall in your keep'); // plugged from outside
  assert.equal(canPlace(s, 0, 'house', keep.x + 12, keep.y + 2), null);
  assert.equal(canPlace(s, 0, 'farm', keep.x + 10, keep.y + 2), null); // people walk over farms
});

test('nobody steps aside into a sealed pocket', () => {
  const { s, vs: [builder, idler] } = crew(2);
  // One open tile at (62, 60), shut in once a house stands on (60, 60).
  for (const i of [[61, 59], [62, 59], [63, 60], [62, 61]]) s.blocked[i[1] * 128 + i[0]] = 1;
  Object.assign(idler, { x: 61, y: 60 });
  ok(order(s, 'build', { ids: [builder.id], building: 'house', x: 60, y: 60 }));
  ok(order(s, 'move', { ids: [idler.id], x: 80, y: 60 }));
  run(s, 200);
  assert.deepEqual([idler.x, idler.y], [80, 60]);
});

test('checking a site is quick enough for every pointer move', () => {
  const s = createWorld(1);
  const check = () => { for (let i = 0; i < 50; i++) canPlace(s, 0, 'house', 15 + (i % 10), 28 + (i % 5)); };
  let ms = Infinity; // the best of several runs, so a busy machine does not fail it
  for (let run = 0; run < 8; run++) {
    const t = performance.now();
    check();
    ms = Math.min(ms, (performance.now() - t) / 50);
  }
  assert.ok(ms < 2, `${ms} ms`);
});

test('a full town trains nobody and takes no food', () => {
  const { s, me, keep } = crew(0);
  me.food = 1000;
  me.popUsed = 198;
  me.popCap = 200;
  const train = () => order(s, 'train', { buildingId: keep.id, unit: 'villager' });
  ok(train());
  ok(train());
  assert.deepEqual(train().map((r) => r.reason), ['Your town is full (200 people)']);
  assert.equal(me.food, 800);
  ok(order(s, 'cancelTrain', { buildingId: keep.id }));
  ok(train());
});

test('a rally on a full farm finds another farm, or waits by the keep', () => {
  const { s, vs, keep, me } = crew(6);
  me.popCap = 80;
  const farm = addBuilding(s, 'farm', 0, 40, 42, 1);
  const other = addBuilding(s, 'farm', 0, 52, 42, 1);
  addBuilding(s, 'farm', 0, 40, 55, 1); // 13 tiles off: too far
  addBuilding(s, 'farm', 1, 44, 42, 1); // not ours
  ok(order(s, 'gather', { ids: ids(vs), targetId: farm.id }));
  ok(order(s, 'rally', { buildingId: keep.id, x: 41, y: 43, targetId: farm.id }));
  const a = trainOne(s, keep);
  assert.deepEqual(a.order, { type: 'gather', targetId: other.id });
  for (let i = 0; i < 5; i++) addUnit(s, 'villager', 0, 53, 41).order = { type: 'gather', targetId: other.id };
  const b = trainOne(s, keep);
  run(s, 200);
  assert.deepEqual([b.order, b.path], [null, []]);
  assert.ok(b.x >= keep.x - 1 && b.x <= keep.x + 4 && b.y >= keep.y - 1 && b.y <= keep.y + 4);
});

test('idle workers spread out', () => {
  const start = () => {
    const c = crew(6);
    for (let i = 0; i < 14; i++) c.vs.push(addUnit(c.s, 'villager', 0, 40 + (i % 7), 38 + Math.floor(i / 7)));
    return c;
  };
  const check = ({ s, vs }) => {
    run(s, 100);
    assert.equal(new Set(vs.map((v) => `${Math.round(v.x)},${Math.round(v.y)}`)).size, 20);
    assert.ok(vs.every((v) => v.order === null && s.blocked[Math.round(v.y) * 128 + Math.round(v.x)] === 0));
  };
  const house = start();
  finish(house.s, 'house', 42, 43, house.vs);
  check(house);
  const mine = start();
  const silver = add(mine.s, 'mine', 42, 43, 40);
  ok(order(mine.s, 'gather', { ids: ids(mine.vs), targetId: silver.id }));
  run(mine.s, 200);
  assert.equal(mine.s.entities.has(silver.id), false);
  check(mine);
});

const BACK = { type: 'gather' };
test('builders go back to what they were gathering', () => {
  const { s, vs: [a, b, c, d] } = crew(4);
  const tree = add(s, 'tree', 41, 37);
  const mine = add(s, 'mine', 43, 37);
  ok(order(s, 'gather', { ids: ids([a, d]), targetId: tree.id }));
  ok(order(s, 'gather', { ids: [b.id], targetId: mine.id }));
  ok(order(s, 'build', { ids: ids([a, b, c]), building: 'house', x: 41, y: 42 }));
  const [house] = own(s, 'house');
  ok(order(s, 'construct', { ids: [d.id], targetId: house.id }));
  assert.deepEqual(JSON.parse(JSON.stringify([...s.entities.values()])), [...s.entities.values()]);
  run(s, 250);
  assert.equal(house.progress, 1);
  assert.deepEqual(a.order, { ...BACK, targetId: tree.id });
  assert.deepEqual(b.order, { ...BACK, targetId: mine.id });
  assert.equal(c.order, null); // had nothing to go back to
  assert.deepEqual(d.order, { ...BACK, targetId: tree.id });
});

test('builders remember through a second site, and find another tree if theirs is gone', () => {
  const { s, vs: [v, other], me } = crew(2);
  const tree = add(s, 'tree', 41, 37, 2);
  const next = add(s, 'tree', 45, 37);
  ok(order(s, 'gather', { ids: [v.id], targetId: tree.id }));
  for (const x of [40, 44]) ok(order(s, 'build', { ids: [v.id], building: 'house', x, y: 42 }));
  ok(order(s, 'gather', { ids: [other.id], targetId: tree.id }));
  run(s, 600);
  assert.deepEqual(own(s, 'house').map((h) => h.progress), [1, 1]);
  assert.equal(s.entities.has(tree.id), false);
  assert.deepEqual(v.order, { ...BACK, targetId: next.id });
  assert.ok(me.wood > 105);
});

test('any other order makes a builder forget', () => {
  for (const [type, rest] of [['move', { x: 50, y: 40 }], ['stop', {}]]) {
    const { s, vs: [v] } = crew(1);
    ok(order(s, 'gather', { ids: [v.id], targetId: add(s, 'tree', 41, 37).id }));
    ok(order(s, 'build', { ids: [v.id], building: 'house', x: 41, y: 42 }));
    ok(order(s, type, { ids: [v.id], ...rest }));
    run(s, 80);
    ok(order(s, 'construct', { ids: [v.id], targetId: own(s, 'house')[0].id }));
    run(s, 300);
    assert.equal(own(s, 'house')[0].progress, 1);
    assert.equal(v.order, null, type);
  }
});

test('farm hands who build go back to a farm with room', () => {
  const { s, vs } = crew(6);
  const farm = addBuilding(s, 'farm', 0, 40, 42, 1);
  const other = addBuilding(s, 'farm', 0, 46, 42, 1);
  ok(order(s, 'gather', { ids: ids(vs), targetId: farm.id }));
  ok(order(s, 'build', { ids: ids(vs.slice(0, 2)), building: 'house', x: 41, y: 38 }));
  addUnit(s, 'villager', 0, 41, 43).order = { ...BACK, targetId: farm.id };
  run(s, 250);
  assert.deepEqual(vs.slice(0, 2).map((v) => v.order.targetId).sort(), [farm.id, other.id].sort());
});

test('a farm seventh hand goes to the nearest farm with room', () => {
  const { s, vs, keep } = crew(6);
  const far = addBuilding(s, 'farm', 0, 40, 53, 1);
  const farm = addBuilding(s, 'farm', 0, 40, 42, 1);
  const near = addBuilding(s, 'farm', 0, 46, 42, 1);
  addBuilding(s, 'farm', 1, 43, 42, 1); // not ours
  for (let i = 0; i < 15; i++) vs.push(addUnit(s, 'villager', 0, 40 + (i % 8), 38 + (i >> 3)));
  const refused = order(s, 'gather', { ids: ids(vs), targetId: farm.id });
  assert.deepEqual(refused.map((r) => r.reason), ['A farm only has room for 6']);
  const on = (f) => vs.filter((v) => v.order?.targetId === f.id).length;
  assert.deepEqual([farm, near, far].map(on), [6, 6, 6]);
  assert.equal(vs.filter((v) => !v.order).length, 3);
  ok(order(s, 'gather', { ids: ids(vs.filter((v) => v.order)), targetId: farm.id })); // everyone fits, nobody is lost
  assert.deepEqual([farm, near, far].map(on), [6, 6, 6]);
  assert.ok(keep);
});

test('the hero makes gatherers close by faster', () => {
  assert.deepEqual(HERO_AURA, { range: 6, bonus: 0.15 });
  for (const [x, factor] of [[46, 1.15], [47, 1]]) {
    const { s, vs: [v], me } = crew(1);
    Object.assign(own(s, 'hero')[0], { x, y: 40 });
    assert.equal(isInspired(s, v), false); // not gathering yet
    ok(order(s, 'gather', { ids: [v.id], targetId: add(s, 'tree', 41, 41).id }));
    run(s, 199);
    near(me.wood, 300 + 7.5 * factor);
    assert.equal(isInspired(s, v), factor > 1);
    own(s, 'hero')[0].x = 90;
    Object.assign(own(s, 'hero', 1)[0], { x: 40, y: 39 });
    assert.equal(isInspired(s, v), false); // someone else's hero is no help
  }
  const { s, vs, me } = crew(6);
  Object.assign(own(s, 'hero')[0], { x: 44, y: 44 });
  ok(order(s, 'gather', { ids: ids(vs), targetId: add(s, 'tree', 42, 42, 1).id }));
  run(s, 200);
  near(me.wood, 301, 1e-9);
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

// One keep trains one villager per 12 seconds, so 31 people is the most five minutes can give.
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
