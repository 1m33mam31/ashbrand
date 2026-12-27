import test from 'node:test';
import assert from 'node:assert/strict';
import { nightAt, remainsOf, remember, tremble, trembling } from '../src/ui/art-mood.js';

const MINUTE = 1200;

test('night falls slowly, lasts, and goes again', () => {
  assert.equal(nightAt(0), 0);
  assert.equal(nightAt(3.9 * MINUTE), 0);
  assert.equal(nightAt(7 * MINUTE), 1);
  assert.equal(nightAt(11 * MINUTE), 0);
  for (let t = 0; t < 20 * MINUTE; t += 20) assert.ok(Math.abs(nightAt(t + 20) - nightAt(t)) < 0.02, `a jump at ${t}`);
});

test('the dead lie for a while, then only the stain, then nothing, and a new land is clean', () => {
  const state = { tick: 100 }, death = {};
  for (let i = 0; i < 3; i++) remember(state, death, { type: 'archer', x: 1, y: 1 });
  assert.equal(remainsOf(state).length, 1);
  assert.equal(remainsOf(state)[0].body, 1);
  state.tick += 30 * 20;
  assert.deepEqual(remainsOf(state).map((r) => [r.body, r.stain]), [[0, 1]]);
  assert.deepEqual(remainsOf({ tick: 0 }), []);
  state.tick += 30 * 20;
  assert.deepEqual(remainsOf(state), []);
  for (let i = 0; i < 500; i++) remember(state, {}, { x: 1, y: 1 });
  assert.ok(remainsOf(state).length <= 110);
});

test('a siege does not rattle the screen without end', () => {
  let moved = 0;
  for (let now = 0; now < 9000; now += 10) { tremble(now, 4); if (trembling(now)) moved++; assert.ok(Math.abs(trembling(now)) <= 4); }
  assert.ok(moved < 350, `${moved} of 900`);
});
