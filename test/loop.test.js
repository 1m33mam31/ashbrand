import test from 'node:test';
import assert from 'node:assert/strict';
import { ticksToRun } from '../src/ui/loop.js';

test('no fast-forward', () => {
  assert.deepEqual(ticksToRun(60000, 0), { ticks: 5, carryMs: 0 });
});

test('left-over time carries to the next frame', () => {
  const a = ticksToRun(40, 0);
  assert.deepEqual(a, { ticks: 0, carryMs: 40 });
  assert.deepEqual(ticksToRun(40, a.carryMs), { ticks: 1, carryMs: 30 });
});
