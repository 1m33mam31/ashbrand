// Shared by the rules tests: an empty map to fight on.
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { addBuilding, addUnit } from '../src/sim/economy.js';

export const own = (s, type, empire = 0) => [...s.entities.values()].filter((e) => e.type === type && e.empire === empire);
export const run = (s, ticks, watch) => { for (let i = 0; i < ticks; i++) { step(s, []); watch?.(s); } };
export const ids = (list) => list.map((e) => e.id);
export const order = (s, type, rest, empire = 0) => step(s, [{ type, empire, ...rest }]);
export const ok = (refused) => assert.deepEqual(refused, []);
export const why = (refused) => refused.map((r) => r.reason);
export const near = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`);
export const alive = (s, list) => list.filter((e) => s.entities.has(e.id) && e.hp > 0);

// Nothing but the keeps, on open ground, with plenty of everything. `house` leads empire 0.
export function arena(house = 0) {
  const s = createWorld(1, house);
  s.blocked.fill(0);
  s.herdsAt = Infinity; // no deer wander onto it
  for (const e of [...s.entities.values()]) {
    if (e.type !== 'keep') s.entities.delete(e.id);
    else for (let i = 0; i < 16; i++) s.blocked[(e.y + (i >> 2)) * 128 + e.x + (i % 4)] = 1;
  }
  for (const e of s.empires) Object.assign(e, { food: 5000, wood: 5000, silver: 5000, popUsed: 0, popCap: 80, age: 3 });
  return s;
}
export const unit = (s, type, empire, x, y) => addUnit(s, type, empire, x, y);
export const building = (s, type, empire, x, y) => addBuilding(s, type, empire, x, y, 1);
// A block of soldiers, `wide` in a row.
export const squad = (s, type, empire, count, x, y, wide = 5) =>
  Array.from({ length: count }, (_, i) => unit(s, type, empire, x + (i % wide), y + Math.floor(i / wide)));
