import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../src/sim/map.js';

const seeds = Array.from({ length: 30 }, (_, i) => i + 1);
const apart = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

test('same seed gives the same map', () => {
  for (const s of seeds) assert.deepEqual(generateMap(s), generateMap(s));
  assert.notDeepEqual(generateMap(1).resources, generateMap(2).resources);
});

test('starts are fair', () => {
  for (const s of seeds) {
    const { starts, resources } = generateMap(s);
    for (const start of starts) {
      const near = {};
      for (const r of resources) if (apart(r, start) <= 16) near[r.type] = (near[r.type] ?? 0) + 1;
      assert.deepEqual([near.tree, near.berries, near.deer, near.mine], [48, 3, 6, 2], `seed ${s}`);
    }
  }
});

// Every tile that can be walked to from the first start.
function walkable({ size, blocked, starts, resources }) {
  const shut = Uint8Array.from(blocked);
  for (const r of resources) shut[r.y * size + r.x] = 1;
  const queue = [starts[0].y * size + starts[0].x];
  const seen = new Set(queue);
  for (const i of queue) {
    const x = i % size;
    for (const n of [x > 0 && i - 1, x < size - 1 && i + 1, i - size, i + size]) {
      if (n === false || n < 0 || n >= size * size || shut[n] || seen.has(n)) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return (x, y) => seen.has(y * size + x);
}
const SIDES = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y]));

test('starts are connected, even with trees in the way, and all food and silver near them can be reached', () => {
  for (const s of seeds) {
    const map = generateMap(s);
    const isOpen = walkable(map);
    for (const p of map.starts) {
      assert.ok(isOpen(p.x, p.y), `seed ${s}`);
      for (const r of map.resources) if (r.type !== 'tree' && apart(r, p) <= 16) assert.ok(SIDES.some(([x, y]) => isOpen(r.x + x, r.y + y)), `seed ${s} ${r.type}`);
    }
  }
});

test('way stones and treasures: the same for all quarters, on open ground, and within reach', () => {
  for (const s of seeds) {
    const map = generateMap(s);
    const isOpen = walkable(map);
    assert.deepEqual([map.stones.length, map.treasures.length], [8, 12]);
    for (const { x, y } of map.stones) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) assert.ok(isOpen(x + dx, y + dy), `seed ${s}`);
    for (const { x, y, gives } of map.treasures) assert.ok(isOpen(x, y) && Object.keys(gives).length === 1, `seed ${s}`);
    const reach = (things, wide) => map.starts.map((p) => things.map((t) => Math.hypot(t.x + wide - p.x, t.y + wide - p.y).toFixed(6)).sort().join());
    assert.equal(new Set(reach(map.stones, 0.5)).size, 1);
    assert.equal(new Set(reach(map.treasures, 0)).size, 1);
    for (const p of map.starts) assert.ok(map.stones.some((t) => apart(t, p) <= 28), `seed ${s}`);
  }
});

test('one herd is in plain sight of the first keep', () => {
  for (const s of seeds) {
    const { starts: [p], resources } = generateMap(s);
    const seen = resources.filter((r) => r.type === 'deer' && r.x > p.x && r.y > p.y && Math.hypot(r.x - p.x, r.y - p.y) <= 10);
    assert.equal(seen.length, 3, `seed ${s}`);
  }
});

test('starts have room, and nothing overlaps', () => {
  for (const s of seeds) {
    const { size, blocked, starts, resources } = generateMap(s);
    const used = new Set();
    for (const r of resources) {
      const i = r.y * size + r.x;
      assert.ok(!blocked[i] && !used.has(i), `seed ${s}`);
      used.add(i);
      for (const p of starts) assert.ok(apart(r, p) > 6, `seed ${s}`);
    }
    for (const p of starts)
      for (let y = p.y - 6; y <= p.y + 6; y++)
        for (let x = p.x - 6; x <= p.x + 6; x++) assert.equal(blocked[y * size + x], 0);
  }
});

test('berries by home are in plain sight below the keep', () => {
  for (const s of seeds) {
    const { size, starts, resources } = generateMap(s);
    starts.forEach((start, turn) => {
      const near = resources.filter((r) => r.type === 'berries' && apart(r, start) <= 16);
      assert.equal(near.length, 3);
      for (let { x, y } of near) {
        for (let i = turn; i < 4 && turn; i++) [x, y] = [size - 1 - y, x]; // back to the first corner
        const dx = x - starts[0].x;
        const dy = y - starts[0].y;
        const gap = Math.hypot(dx, dy);
        assert.ok(gap >= 8 && gap <= 10, `seed ${s}: ${gap} tiles away`);
        assert.ok(dx > 0 && dy > 0, `seed ${s}: not below the keep`);
        assert.ok(Math.abs(dx - dy) > 2, `seed ${s}: on the road`);
      }
    });
  }
});

test('villages: one in each quarter at the turned place, all three tribes, on open ground clear of everything', () => {
  const orders = new Set();
  for (const s of seeds) {
    const map = generateMap(s);
    const isOpen = walkable(map);
    assert.equal(map.villages.length, 4);
    assert.equal(new Set(map.villages.map((v) => v.tribe)).size, 3, `seed ${s}`);
    orders.add(map.villages.map((v) => v.tribe).join());
    let { x, y } = map.villages[0];
    for (const v of map.villages) {
      assert.deepEqual([v.x, v.y], [x, y], `seed ${s}`);
      [x, y] = [map.size - 3 - y, x];
      for (let ty = v.y - 1; ty <= v.y + 3; ty++) for (let tx = v.x - 1; tx <= v.x + 3; tx++) {
        assert.ok(isOpen(tx, ty), `seed ${s}`);
        assert.ok(!map.treasures.some((t) => t.x === tx && t.y === ty));
        assert.ok(!map.stones.some((t) => tx >= t.x && tx < t.x + 2 && ty >= t.y && ty < t.y + 2));
      }
    }
  }
  assert.ok(orders.size > 5);
});
