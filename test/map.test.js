import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../src/sim/map.js';

const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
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
      assert.deepEqual({ ...near }, { tree: 30, berries: 2, deer: 3, mine: 1, ...near }, `seed ${s}`);
      assert.deepEqual([near.tree, near.berries, near.deer, near.mine], [30, 2, 3, 1], `seed ${s}`);
    }
  }
});

test('starts are connected, even with trees in the way', () => {
  for (const s of seeds) {
    const { size, blocked, starts, resources } = generateMap(s);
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
    for (const p of starts) assert.ok(seen.has(p.y * size + p.x), `seed ${s}`);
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
      assert.equal(near.length, 2);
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
