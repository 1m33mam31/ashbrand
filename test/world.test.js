import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath } from '../src/sim/path.js';
import { createWorld, step } from '../src/sim/world.js';

const own = (s, type, empire = 0) => [...s.entities.values()].filter((e) => e.type === type && e.empire === empire);
const run = (s, ticks) => { for (let i = 0; i < ticks; i++) step(s, []); };
const tile = (u) => `${Math.round(u.x)},${Math.round(u.y)}`;
const grid = (rows) => Uint8Array.from(rows.join(''), (c) => (c === '#' ? 1 : 0));

// The same world with nothing but the keeps and units on it.
function openWorld() {
  const s = createWorld(1);
  s.blocked.fill(0);
  for (const e of s.entities.values()) {
    if (e.kind === 'resource') s.entities.delete(e.id);
    if (e.type === 'keep') for (let i = 0; i < 16; i++) s.blocked[(e.y + (i >> 2)) * 128 + e.x + (i % 4)] = 1;
  }
  return s;
}

test('start matches the design', () => {
  const s = createWorld(3);
  assert.equal(s.tick, 0);
  assert.equal(s.empires.length, 4);
  s.empires.forEach((e, i) => {
    assert.deepEqual(e, { id: i, house: i, alive: true, food: 300, wood: 300, silver: 100, popUsed: 6, popCap: 10, lost: 0, kills: 0, autoAbility: false, age: 0, aging: null,
      boosts: {}, upgrades: [], xp: 0, cards: [], cardsReady: 0, arriving: [], rates: { food: 0.7, wood: 0.7, silver: 0.7 } });
    assert.deepEqual(['keep', 'villager', 'hero'].map((t) => own(s, t, i).length), [1, 6, 1]);
    const [keep] = own(s, 'keep', i);
    assert.deepEqual([keep.x + 2, keep.y + 2], [s.map.starts[i].x, s.map.starts[i].y]);
    assert.equal(s.blocked[keep.y * 128 + keep.x], 1);
    for (const u of [...own(s, 'villager', i), ...own(s, 'hero', i)]) assert.equal(s.blocked[u.y * 128 + u.x], 0);
  });
});

test('with corners by lot, everybody starts in one of the four, and the player in each of them equally often', () => {
  const corners = createWorld(1).map.starts.map(({ x, y }) => `${x},${y}`);
  const mine = new Map(corners.map((c) => [c, 0]));
  for (let seed = 1; seed <= 80; seed++) {
    const s = createWorld(seed * 7919, 2, true);
    const at = s.map.starts.map(({ x, y }) => `${x},${y}`);
    assert.deepEqual([...at].sort(), [...corners].sort());
    s.empires.forEach((e, i) => { const [keep] = own(s, 'keep', i); assert.deepEqual([`${keep.x + 2},${keep.y + 2}`, s.map.starts[i].house], [at[i], e.house]); });
    mine.set(at[0], mine.get(at[0]) + 1);
  }
  for (const [corner, n] of mine) assert.ok(n >= 8, `${corner}: ${n} of 80`);
});

test('a unit arrives', () => {
  const s = openWorld();
  const [v] = own(s, 'villager');
  Object.assign(v, { x: 40, y: 40 });
  assert.deepEqual(step(s, [{ type: 'move', empire: 0, ids: [v.id], x: 48, y: 40 }]), []);
  run(s, 44);
  assert.deepEqual([v.x, v.y, v.order, v.path], [48, 40, null, []]);
});

test('the hero is faster', () => {
  const s = openWorld();
  const [hero] = own(s, 'hero');
  Object.assign(hero, { x: 40, y: 40 });
  step(s, [{ type: 'move', empire: 0, ids: [hero.id], x: 60, y: 40 }]);
  run(s, 39);
  assert.ok(Math.abs(hero.x - 49) < 1e-6, `at ${hero.x} after two seconds`);
});

test('paths avoid walls and never cut corners', () => {
  const g = grid(['......', '...#..', '...#..', '...#..', '.####.', '......']);
  const path = findPath(g, 6, { x: 1, y: 2 }, { x: 5, y: 3 });
  assert.deepEqual(path.at(-1), { x: 5, y: 3 });
  let at = { x: 1, y: 2 };
  for (const p of path) {
    assert.ok(Math.max(Math.abs(p.x - at.x), Math.abs(p.y - at.y)) === 1);
    assert.ok(!g[p.y * 6 + p.x] && !g[at.y * 6 + p.x] && !g[p.y * 6 + at.x]);
    at = p;
  }
});

test('path to here is empty, and the shut-in stay put', () => {
  assert.deepEqual(findPath(grid(['...', '...', '...']), 3, { x: 1, y: 1 }, { x: 1, y: 1 }), []);
  assert.deepEqual(findPath(grid(['.#.', '##.', '...']), 3, { x: 0, y: 0 }, { x: 2, y: 2 }), []);
});

test('unreachable goes nearest', () => {
  const s = openWorld();
  for (let y = 58; y <= 62; y++) for (let x = 58; x <= 62; x++) if (x !== 60 || y !== 60) s.blocked[y * 128 + x] = 1;
  const [v] = own(s, 'villager');
  Object.assign(v, { x: 50, y: 60 });
  step(s, [{ type: 'move', empire: 0, ids: [v.id], x: 60, y: 60 }]);
  run(s, 200);
  assert.equal(v.order, null);
  assert.equal(Math.max(Math.abs(v.x - 60), Math.abs(v.y - 60)), 3);
});

test('a flood of the whole map is quick', () => {
  const s = openWorld();
  for (const i of [-129, -128, -127, -1, 1, 127, 128, 129]) s.blocked[64 * 128 + 64 + i] = 1;
  const find = () => findPath(s.blocked, 128, { x: 1, y: 1 }, { x: 64, y: 64 });
  for (let i = 0; i < 20; i++) find();
  // The quickest of several, so that a busy computer does not fail the test.
  const ms = Math.min(...Array.from({ length: 10 }, () => {
    const t = performance.now();
    find();
    return performance.now() - t;
  }));
  assert.ok(ms < 15, `${ms} ms`);
});

test('groups spread out without crossing', () => {
  const s = openWorld();
  const vs = own(s, 'villager');
  vs.forEach((v, i) => Object.assign(v, { x: 40, y: 40 + i }));
  step(s, [{ type: 'move', empire: 0, ids: vs.map((v) => v.id), x: 60, y: 42 }]);
  const goals = vs.map((v) => ({ x: v.order.x, y: v.order.y }));
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) {
    assert.ok(d(vs[i], goals[i]) + d(vs[j], goals[j]) <= d(vs[i], goals[j]) + d(vs[j], goals[i]) + 1e-6);
  }
  run(s, 200);
  assert.equal(new Set(vs.map(tile)).size, 6);
  assert.ok(vs.every((v) => v.order === null));
});

test('a unit does not stop on top of another', () => {
  const s = openWorld();
  const [a, b] = own(s, 'villager');
  Object.assign(a, { x: 60, y: 60 });
  Object.assign(b, { x: 50, y: 60 });
  step(s, [{ type: 'move', empire: 0, ids: [b.id], x: 60, y: 60 }]);
  run(s, 80);
  assert.notEqual(tile(a), tile(b));
});

test('a path that gets blocked is found again', () => {
  const s = openWorld();
  const [v] = own(s, 'villager');
  Object.assign(v, { x: 40, y: 60 });
  step(s, [{ type: 'move', empire: 0, ids: [v.id], x: 50, y: 60 }]);
  run(s, 5);
  for (let y = 55; y <= 65; y++) s.blocked[y * 128 + 45] = 1;
  for (let i = 0; i < 200; i++) {
    step(s, []);
    assert.equal(s.blocked[Math.round(v.y) * 128 + Math.round(v.x)], 0);
  }
  assert.deepEqual([v.x, v.y, v.order], [50, 60, null]);
});

test('stop halts at once', () => {
  const s = openWorld();
  const [v] = own(s, 'villager');
  step(s, [{ type: 'move', empire: 0, ids: [v.id], x: 60, y: 60 }]);
  run(s, 7);
  assert.deepEqual(step(s, [{ type: 'stop', empire: 0, ids: [v.id] }]), []);
  const at = [v.x, v.y];
  run(s, 20);
  assert.deepEqual([v.x, v.y, v.order, v.path], [...at, null, []]);
});

test('cannot command others', () => {
  const s = createWorld(1);
  const [v] = own(s, 'villager', 1);
  const [keep] = own(s, 'keep', 1);
  const [mine] = own(s, 'villager', 0);
  const at = [v.x, v.y];
  const cmds = [
    { type: 'move', empire: 0, ids: [v.id], x: 60, y: 60 },
    { type: 'stop', empire: 0, ids: [v.id] },
    { type: 'train', empire: 0, buildingId: keep.id, unit: 'villager' },
    { type: 'cancelTrain', empire: 0, buildingId: keep.id },
    { type: 'rally', empire: 0, buildingId: keep.id, x: 60, y: 60 },
    { type: 'construct', empire: 0, ids: [mine.id], targetId: keep.id },
  ];
  const refused = step(s, cmds);
  assert.deepEqual(refused.map((r) => r.command), cmds);
  run(s, 20);
  assert.deepEqual([v.x, v.y, v.order, keep.queue, keep.rally], [...at, null, [], null]);
  // Own units in the same selection still obey.
  assert.equal(step(s, [{ type: 'move', empire: 0, ids: [v.id, mine.id], x: 60, y: 60 }]).length, 1);
  assert.equal(mine.order.type, 'move');
  assert.equal(v.order, null);
});

test('bad input is refused', () => {
  const s = createWorld(1);
  const id = own(s, 'villager')[0].id;
  const keep = own(s, 'keep')[0].id;
  const tree = [...s.entities.values()].find((e) => e.type === 'tree').id;
  const base = { empire: 0, ids: [id], x: 30, y: 30, building: 'house', buildingId: keep, unit: 'villager', targetId: tree };
  const bad = [null, undefined, 7, 'move', [], {}, { ...base, type: 'constructor' }, { ...base, type: '__proto__' },
    { ...base, type: { toString() { throw new Error('no'); } } }];
  const odd = [undefined, null, NaN, Infinity, -1, 9999, 'constructor', '__proto__', {}, [], Symbol('x')];
  for (const v of odd) {
    for (const type of ['move', 'gather', 'build', 'construct', 'train', 'cancelTrain', 'rally', 'stop']) bad.push({ ...base, type, empire: v });
    for (const type of ['move', 'gather', 'build', 'construct', 'stop']) bad.push({ ...base, type, ids: v }, { ...base, type, ids: [v] });
    for (const type of ['move', 'build', 'rally']) bad.push({ ...base, type, x: v }, { ...base, type, y: v });
    for (const type of ['gather', 'construct']) bad.push({ ...base, type, targetId: v });
    for (const type of ['train', 'cancelTrain', 'rally']) bad.push({ ...base, type, buildingId: v });
    bad.push({ ...base, type: 'advance', gift: v }, { ...base, type: 'sendCard', id: v }, { ...base, type: 'study', id: v }, { ...base, type: 'cancelStudy', buildingId: v });
    bad.push({ ...base, type: 'trade', sell: v, buy: 'food' }, { ...base, type: 'trade', sell: 'food', buy: v }, { ...base, type: 'postGives', gives: v });
    bad.push({ ...base, type: 'leave', buildingId: v }, { ...base, type: 'shelter', buildingId: v ?? -1 }, { ...base, type: 'shelter', ids: v ?? null });
    if (v !== undefined && v !== null) bad.push({ ...base, type: 'rally', targetId: v });
    bad.push({ ...base, type: 'build', building: v }, { ...base, type: 'train', unit: v });
  }
  for (const type of ['keep', 'villager']) bad.push({ ...base, type: 'build', building: type });
  bad.push({ ...base, type: 'train', unit: 'hero' });
  step(s);
  const before = JSON.stringify([...s.entities.values()]) + JSON.stringify(s.empires);
  const refused = step(s, bad);
  bad.forEach((c, i) => assert.ok(refused[i]?.command === c, `accepted #${i}`));
  for (const r of refused) assert.ok(typeof r.reason === 'string' && r.reason.length > 5);
  assert.equal(JSON.stringify([...s.entities.values()]) + JSON.stringify(s.empires), before);
  assert.deepEqual(step(s), []);
});
