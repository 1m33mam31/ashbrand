import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, HOUSES } from '../src/sim/data.js';
import { buildingHeight, buildingOutline, buildingSprite, drawBuilding, isField, spriteOf, STAGES } from '../src/ui/art-buildings.js';
import { gateAxis } from '../src/ui/art-towers.js';

// A context that accepts anything and remembers whether numbers were sound.
let bad = 0, drawn = 0;
function stub() {
  const gradient = { addColorStop() {} };
  const own = {
    globalAlpha: 1, lineWidth: 1, filter: 'none',
    getTransform: () => ({ a: 1, b: 0 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }),
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
  };
  return new Proxy(own, {
    get: (t, k) => t[k] ?? ((...a) => { drawn++; if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad++; }),
    set: (t, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) bad++; t[k] = v; return true; },
  });
}
globalThis.document = { createElement: () => { const g = stub(); return { width: 1, height: 1, getContext: () => g }; } };

const races = [0, 1, 2, 3];
const has = (type, house) => {
  const owner = HOUSES.findIndex((h) => h.turrets.includes(type) || h.special === type);
  return owner < 0 || owner === house;
};
const make = (type, extra) => ({ id: 7, kind: 'building', type, empire: 0, x: 3, y: 4, hp: BUILDINGS[type].hp, progress: 1, hitAt: -1e9, aim: { x: 0, y: 1 }, ...extra });
const paint = (b, house, options) => {
  bad = drawn = 0;
  drawBuilding(stub(), b, house, { now: 1234, tick: 50, ...options });
  assert.ok(drawn > 0, `${b.type} of race ${house} drew nothing`);
  assert.equal(bad, 0, `${b.type} of race ${house} used a number that is not finite`);
};

test('every building of every race draws in every state', () => {
  for (const type of Object.keys(BUILDINGS)) for (const house of races.filter((h) => has(type, h))) {
    paint(make(type), house);
    paint(make(type, { hitAt: 49, aim: { x: -1, y: 0 } }), house);
    for (const progress of [0, 0.3, 0.99]) paint(make(type, { progress }), house);
    for (const hurt of [0.4, 0.8, 1]) paint(make(type), house, { hurt, mending: true });
    paint(make(type), house, { still: true });
    for (const age of [1, 2, 3]) paint(make(type), house, { age });
    paint(make(type, { kind: 'rubble' }), house);
  }
});

test('a watchtower draws all the way into each of its turrets', () => {
  for (const house of races) for (const to of HOUSES[house].turrets) for (const share of [1, 0.6, 0.01]) {
    paint(make('watchtower', { upgrade: { to, ticksLeft: BUILDINGS[to].upgradeTicks * share } }), house);
  }
});

test('buildingHeight and the outline to click fit every building and race', () => {
  for (const type of Object.keys(BUILDINGS)) for (const house of races) {
    const h = buildingHeight(type, house);
    assert.ok(h >= 20 && h <= 260, `${type} ${house}: ${h}`);
    if (!isField(type)) assert.ok(Math.min(...buildingOutline(type, house).map((p) => p[1])) >= -h - 3);
  }
  assert.equal(buildingHeight('keep'), buildingHeight('keep', 0));
});

test('walls look different for each set of neighbours, and a post stands at every fourth tile', () => {
  const of = (neighbours, x = 1) => spriteOf(make('wall', { x, y: 0 }), 0, 1, { neighbours });
  assert.equal(new Set(Array.from({ length: 16 }, (_, mask) => of(mask))).size, 16);
  assert.equal(of(5, 1), of(5, 2));
  assert.notEqual(of(5, 1), of(5, 4));
  assert.equal(of(3, 1), of(3, 4));
});

test('a gate turns with the wall it stands in', () => {
  assert.deepEqual([0, 1, 4, 5, 2, 8, 10].map(gateAxis), [0, 0, 0, 0, 1, 1, 1]);
});

test('still pictures are drawn once and kept', () => {
  assert.equal(buildingSprite('barracks', 2, 1), buildingSprite('barracks', 2, 1, STAGES));
});

test('a finished town building changes with every age, a building site does not', () => {
  for (const house of races) {
    assert.equal(new Set([0, 1, 2, 3].map((age) => spriteOf(make('house'), house, 1, { age }))).size, 4);
    assert.equal(spriteOf(make('house', { progress: 0.3 }), house, 1, { age: 3 }), spriteOf(make('house', { progress: 0.3 }), house, 1, { age: 0 }));
  }
});

test('a lodge looks like the tribe that lives in it, whoever holds it', () => {
  for (const house of races) {
    assert.equal(new Set([0, 1, 2].map((tribe) => spriteOf(make('lodge', { tribe }), house, 1, {}))).size, 3);
    for (const tribe of [0, 1, 2, undefined]) { paint(make('lodge', { tribe }), house); paint(make('lodge', { tribe, progress: 0.5 }), house); }
  }
});

test('the four newest turrets draw through a whole round of shots', () => {
  for (const [house, type] of ['repeater', 'halo', 'spore', 'dread'].entries()) for (let since = 0; since <= BUILDINGS[type].reload; since += 3) {
    for (const aim of [{ x: 1, y: 0 }, { x: -0.6, y: -0.8 }]) paint(make(type, { hitAt: 50 - since, aim }), house);
  }
});
