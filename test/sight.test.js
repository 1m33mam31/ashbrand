import test from 'node:test';
import assert from 'node:assert/strict';
import { canSee } from '../src/sim/sight.js';
import { createWorld, step } from '../src/sim/world.js';
import { arena, building, own, run, unit } from './arena.js';

const at = (s, empire, x, y) => s.sight[empire][y * 128 + x];

test('a new world is seen around each start only', () => {
  const s = createWorld(1);
  const [a, b] = s.map.starts;
  assert.equal(at(s, 0, a.x, a.y), 2);
  assert.equal(at(s, 0, a.x + 10, a.y), 2);
  assert.equal(at(s, 0, b.x, b.y), 0);
  assert.equal(at(s, 0, 64, 64), 0);
  const deer = [...s.entities.values()].find((e) => e.kind === 'resource' && at(s, 0, e.x, e.y) === 0);
  assert.equal(canSee(s, 0, deer), false);
});

test('land stays remembered after leaving, and sight is refreshed within five ticks', () => {
  const s = arena();
  const scout = unit(s, 'cavalry', 0, 80, 80);
  run(s, 5);
  assert.deepEqual([at(s, 0, 80, 80), at(s, 0, 89, 80), at(s, 0, 92, 80)], [2, 2, 0]);
  assert.equal(at(s, 1, 80, 80), 0);
  Object.assign(scout, { x: 40, y: 80, post: null });
  run(s, 5);
  assert.deepEqual([at(s, 0, 80, 80), at(s, 0, 40, 80)], [1, 2]);
});

test('units are seen only in sight; buildings are remembered, new ones in the fog are not', () => {
  const s = arena();
  const scout = unit(s, 'cavalry', 0, 80, 80);
  const enemy = unit(s, 'villager', 1, 88, 84);
  const house = building(s, 'house', 1, 87, 76);
  run(s, 1);
  run(s, 5);
  assert.deepEqual([enemy, house].map((e) => canSee(s, 0, e)), [true, true]);
  Object.assign(scout, { x: 40, y: 80, path: [], post: null, foe: null });
  run(s, 5);
  const later = building(s, 'house', 1, 80, 80);
  assert.deepEqual([enemy, house, later].map((e) => canSee(s, 0, e)), [false, true, false]);
  assert.deepEqual([canSee(s, 1, enemy), canSee(s, 0, scout)], [true, true]);
});

test('a fallen hero sees nothing', () => {
  const s = arena();
  const hero = unit(s, 'hero', 0, 80, 80);
  Object.assign(hero, { down: true, downAt: 0, hp: 0 });
  run(s, 6);
  assert.equal(at(s, 0, 80, 80), 0);
  assert.ok(own(s, 'keep').length);
  step(s);
});
