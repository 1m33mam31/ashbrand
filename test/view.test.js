import test from 'node:test';
import assert from 'node:assert/strict';
import { toScreen, toTile, minimapToTile, pick, EMPIRES } from '../src/ui/view.js';

const close = (a, b) => assert.ok(Math.abs(a.x - b.x) < 0.001 && Math.abs(a.y - b.y) < 0.001, `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const cam = (zoom = 1) => ({ x: 22, y: 22, zoom, w: 1280, h: 720 });
const world = (...list) => ({ map: { size: 128 }, entities: new Map(list.map((e, i) => [i + 1, { id: i + 1, hp: 1, progress: 1, ...e }])) });
const ui = { prev: new Map(), alpha: 1, selected: new Set() };
const at = (state, x, y, up = 0, c = cam()) => {
  const p = toScreen(c, x, y);
  return pick(state, c, p.x, p.y - up * c.zoom, ui);
};

test('screen and tile agree', () => {
  for (const zoom of [0.5, 1, 2]) for (const p of [{ x: 0, y: 0 }, { x: 22, y: 22 }, { x: 101.25, y: 3.5 }]) {
    const s = toScreen(cam(zoom), p.x, p.y);
    close(toTile(cam(zoom), s.x, s.y), p);
  }
  assert.deepEqual(toScreen(cam(), 23, 22), { x: 672, y: 376 });
});

test('minimap corners and middle lead to the right tiles', () => {
  close(minimapToTile(100, 50, 200, 100), { x: 63.5, y: 63.5 });
  close(minimapToTile(100, 0.5, 200, 100), { x: 0.14, y: 0.14 });
  const right = minimapToTile(190, 50, 200, 100);
  assert.ok(right.x > 115 && right.y < 12);
  const outside = minimapToTile(0, 0, 200, 100);
  assert.ok(outside.x >= 0 && outside.y >= 0);
});

test('minimap round trip', () => {
  // the way a tile is drawn on the minimap, undone
  for (const p of [{ x: 22, y: 22 }, { x: 105, y: 22 }, { x: 63, y: 90 }]) {
    const mx = ((p.x - p.y) / 128 + 1) * 90, my = ((p.x + p.y + 1) / 256) * 120;
    close(minimapToTile(mx, my, 180, 120), p);
  }
});

test('nothing there, nothing picked', () => assert.equal(at(world(), 30, 30), null));

test('units come first, even behind something tall', () => {
  const w = world({ kind: 'resource', type: 'tree', x: 30, y: 30 }, { kind: 'unit', type: 'villager', empire: 0, x: 29.4, y: 29.4 });
  assert.equal(at(w, 29.4, 29.4, 8).type, 'villager');
});

test('skipUnits looks past people to what they stand on', () => {
  const w = world({ kind: 'building', type: 'farm', empire: 0, x: 20, y: 20 }, { kind: 'unit', type: 'villager', empire: 0, x: 21, y: 21 });
  const p = toScreen(cam(), 21, 21);
  assert.equal(pick(w, cam(), p.x, p.y - 4, ui).type, 'villager');
  assert.equal(pick(w, cam(), p.x, p.y - 4, ui, { skipUnits: true }).type, 'farm');
  w.entities.delete(1);
  assert.equal(pick(w, cam(), p.x, p.y - 4, ui, { skipUnits: true }), null);
});

test('the front-most of two wins', () => {
  const w = world({ kind: 'resource', type: 'tree', x: 31, y: 31 }, { kind: 'resource', type: 'tree', x: 30, y: 30 });
  assert.equal(at(w, 30, 30, 5).id, 1);
  assert.equal(at(w, 30, 30, 70).id, 2);
});

test('a keep can be clicked on its tower and on every ground tile', () => {
  const w = world({ kind: 'building', type: 'keep', empire: 0, x: 20, y: 20 });
  assert.equal(at(w, 21.5, 21.5, 150)?.type, 'keep');
  for (let y = 20; y < 24; y++) for (let x = 20; x < 24; x++) assert.equal(at(w, x, y)?.type, 'keep');
  assert.equal(at(w, 21.5, 21.5, 260), null);
  assert.equal(at(w, 25, 25), null);
});

test('a building just begun is only as tall as it looks', () => {
  const w = world({ kind: 'building', type: 'house', empire: 0, x: 20, y: 20, progress: 0.05 });
  assert.equal(at(w, 20.5, 20.5, 70), null);
  assert.equal(at(w, 20.5, 20.5)?.type, 'house');
});

test('units are picked where they are drawn, between two ticks', () => {
  const w = world({ kind: 'unit', type: 'villager', empire: 0, x: 40, y: 30 });
  const p = toScreen(cam(), 38, 30);
  assert.equal(pick(w, cam(), p.x, p.y - 10, { ...ui, prev: new Map([[1, { x: 36, y: 30 }]]), alpha: 0.5 })?.id, 1);
});

test('every empire has a name, a colour and a symbol', () => {
  assert.equal(new Set(EMPIRES.map((e) => e.symbol)).size, 4);
  assert.equal(new Set(EMPIRES.map((e) => e.colour)).size, 4);
});

test('ruins can be picked where they lie, but not through someone standing there', () => {
  const w = { ...world(), rubble: [{ id: 9, type: 'house', empire: 0, x: 30, y: 30, until: 99 }] };
  assert.deepEqual([at(w, 30.5, 30.5).kind, at(w, 30.5, 30.5).id], ['rubble', 9]);
  assert.equal(at(w, 33, 33), null);
  w.entities.set(1, { id: 1, hp: 1, kind: 'unit', type: 'archer', empire: 0, x: 30.5, y: 30.5 });
  assert.equal(at(w, 30.5, 30.5, 8).type, 'archer');
});

test('nothing hidden by the dark can be picked', () => {
  const w = { ...world({ kind: 'unit', type: 'cavalry', empire: 1, x: 30, y: 30 }), sight: [new Uint8Array(128 * 128)], empires: [{ house: 2 }, { house: 0 }] };
  assert.equal(at(w, 30, 30, 20), null);
  w.sight[0][30 * 128 + 30] = 1; // remembered ground hides people too
  assert.equal(at(w, 30, 30, 20), null);
  w.sight[0][30 * 128 + 30] = 2;
  assert.equal(at(w, 30, 30, 20).type, 'cavalry');
});

test('every soldier can be clicked at chest height', () => {
  for (const type of ['swordsman', 'archer', 'cavalry', 'ram', 'greatblade', 'oathshield', 'bloodrider', 'hollowed', 'mage', 'healer', 'hero',
    'spearman', 'catapult', 'arbalest', 'seraph', 'wolf', 'wraith', 'stonekin', 'crowfolk', 'tuskrider'])
    assert.equal(at(world({ kind: 'unit', type, empire: 0, x: 30, y: 30 }), 30, 30, 25)?.type, type);
});

test('way stones and treasures can be picked, but not through a post or in the dark', () => {
  const w = { ...world(), stones: [{ id: 90, x: 30, y: 30 }], treasures: [{ id: 91, x: 20, y: 20, gives: { food: 100 }, opening: 0 }] };
  assert.deepEqual([at(w, 30.5, 30.5, 30).kind, at(w, 30.5, 30.5, 30).id], ['stone', 90]);
  assert.deepEqual([at(w, 20, 20, 8).kind, at(w, 20, 20, 8).gives.food], ['treasure', 100]);
  w.entities.set(1, { id: 1, kind: 'unit', type: 'hero', empire: 0, x: 20, y: 20, hp: 1 });
  assert.equal(at(w, 20, 20, 8).type, 'hero');
  w.entities.set(2, { id: 2, kind: 'building', type: 'post', empire: 0, x: 30, y: 30, hp: 1, progress: 1 });
  assert.equal(at(w, 30.5, 30.5, 10).type, 'post');
  w.entities.clear();
  w.sight = [new Uint8Array(128 * 128)];
  assert.equal(at(w, 30.5, 30.5, 30), null);
  assert.equal(at(w, 20, 20, 8), null);
});

test('a free village can be picked, but not through a lodge or in the dark', () => {
  const w = { ...world(), empires: [{ house: 0 }, { house: 1 }], villages: [{ id: 92, x: 30, y: 30, tribe: 2 }] };
  assert.deepEqual([at(w, 31, 31, 60).kind, at(w, 31, 31).id, at(w, 31, 31).tribe], ['village', 92, 2]);
  for (let y = 30; y < 33; y++) for (let x = 30; x < 33; x++) assert.equal(at(w, x, y)?.kind, 'village');
  assert.equal(at(w, 34, 34), null);
  w.rubble = [{ id: 93, type: 'lodge', empire: 1, x: 30, y: 30, until: 99 }];
  assert.equal(at(w, 31, 31).kind, 'village');
  w.rubble[0].empire = 0; // one's own can be raised again
  assert.equal(at(w, 31, 31).kind, 'rubble');
  w.rubble = [];
  w.entities.set(1, { id: 1, kind: 'building', type: 'lodge', tribe: 2, empire: 0, x: 30, y: 30, hp: 1, progress: 1 });
  assert.equal(at(w, 31, 31, 40).type, 'lodge');
  w.entities.clear();
  w.sight = [new Uint8Array(128 * 128)];
  assert.equal(at(w, 31, 31), null);
});

test('people and ground marks come before a silverleaf field, as before a farm', () => {
  const w = world({ kind: 'building', type: 'silverleaf', empire: 0, x: 20, y: 20 }, { kind: 'unit', type: 'villager', empire: 0, x: 21, y: 21 });
  assert.equal(at(w, 21, 21, 4).type, 'villager');
  assert.equal(at(w, 22, 20).type, 'silverleaf');
});
