import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVE_WAIT, RUBBLE_TICKS, SHELTER, UNITS, buildingOf } from '../src/sim/data.js';
import { addBuilding, canPlace, roomIn } from '../src/sim/economy.js';
import { whyNot } from '../src/sim/world.js';
import { arena, building, ids, near, ok, order, own, run, squad, unit, why } from './arena.js';

const me = (s) => s.empires[0];
const at = (s, x, y) => s.blocked[y * 128 + x];
const until = (s, done, limit = 4000) => { let ticks = 0; for (; ticks < limit && !done(); ticks++) run(s, 1); assert.ok(ticks < limit, 'took too long'); return ticks; };
const wound = (s, b, amount) => { b.hp -= amount; };
const raze = (s, b) => {
  b.hp = 1;
  s.shots.push({ id: 1, type: 'arrow', empire: 1, from: b, to: b, born: s.tick, lands: s.tick, targetId: b.id, by: { id: 0, empire: 1 }, damage: 20 });
  run(s, 1);
  assert.ok(!s.entities.has(b.id));
};
// One building of ours at (60, 60) and villagers close by.
function site(type, count = 2, house = 0) {
  const s = arena(house);
  s.stones = [];
  s.treasures = [];
  const b = building(s, type, 0, 60, 60);
  const vs = squad(s, 'villager', 0, count, 58, 57);
  run(s, 1);
  return { s, b, vs };
}

// ---- moving ----

test('moving by one tile: same building, quarter price, half the time, damage kept', () => {
  const { s, b, vs } = site('barracks');
  wound(s, b, 700);
  const { id } = b;
  assert.equal(canPlace(s, 0, 'barracks', 61, 60, b.id), null);
  assert.notEqual(canPlace(s, 0, 'barracks', 61, 60), null);
  ok(order(s, 'relocate', { ids: [vs[0].id], buildingId: id, x: 61, y: 60 }));
  assert.equal(me(s).wood, 4950);
  assert.deepEqual([b.id, b.x, b.y, b.moved, b.hp], [id, 61, 60, true, 800]);
  assert.deepEqual([at(s, 60, 60), at(s, 61, 60), at(s, 63, 62)], [0, 1, 1]);
  assert.deepEqual(vs[0].order, { type: 'construct', targetId: id });
  until(s, () => !vs[0].path.length);
  const ticks = until(s, () => b.progress >= 1);
  near(ticks, 250, 3);
  assert.deepEqual([b.hp, b.moved], [800, undefined]);
});

test('moving fetches the nearest villagers, idle first, when none are chosen', () => {
  const { s, b, vs } = site('house', 0);
  assert.deepEqual(why(order(s, 'relocate', { ids: [], buildingId: b.id, x: 70, y: 60 })), ['You have no villagers to put it up again']);
  const far = squad(s, 'villager', 0, 3, 80, 60);
  const busy = unit(s, 'villager', 0, 69, 60);
  order(s, 'move', { ids: [busy.id], x: 69, y: 90 });
  ok(order(s, 'relocate', { ids: [], buildingId: b.id, x: 70, y: 60 }));
  assert.ok(far.every((u) => u.order.type === 'construct'));
  assert.equal(busy.order.type, 'move');
  assert.equal(vs.length, 0);
  until(s, () => b.progress >= 1);
});

test('moving a house at the population limit: nobody dies, the limit drops until it stands again', () => {
  const { s, b, vs } = site('house', 2);
  me(s).popCap = 20;
  squad(s, 'villager', 0, 18, 50, 70);
  assert.equal(me(s).popUsed, 20);
  ok(order(s, 'relocate', { ids: ids(vs), buildingId: b.id, x: 64, y: 60 }));
  assert.deepEqual([me(s).popCap, me(s).popUsed], [10, 20]);
  const [keep] = own(s, 'keep');
  ok(order(s, 'train', { buildingId: keep.id, unit: 'villager' }));
  until(s, () => b.progress >= 1);
  assert.deepEqual([me(s).popCap, me(s).popUsed, own(s, 'villager').length], [20, 20, 20]);
});

test("a farm's workers follow it and farm on, and helpers do not take their places", () => {
  const { s, b: farm, vs } = site('farm', 6);
  ok(order(s, 'gather', { ids: ids(vs), targetId: farm.id }));
  run(s, 40);
  const helpers = squad(s, 'villager', 0, 2, 68, 60);
  ok(order(s, 'relocate', { ids: ids(helpers), buildingId: farm.id, x: 68, y: 61 }));
  assert.ok(vs.every((v) => v.order.type === 'construct' && v.order.targetId === farm.id));
  until(s, () => farm.progress >= 1);
  assert.ok(vs.every((v) => v.order?.type === 'gather' && v.order.targetId === farm.id));
  run(s, 100);
  assert.ok(vs.every((v) => v.x >= 68 && v.x <= 70 && v.y >= 61 && v.y <= 63 && !v.path.length));
  assert.ok(helpers.every((v) => v.order === null));
});

test('builders on their way to a building that moves go to the new place', () => {
  const { s, b, vs } = site('house', 1);
  b.progress = 0.2;
  ok(order(s, 'construct', { ids: [vs[0].id], targetId: b.id }));
  const other = unit(s, 'villager', 0, 84, 60);
  ok(order(s, 'relocate', { ids: [other.id], buildingId: b.id, x: 80, y: 60 }));
  until(s, () => b.progress >= 1);
  assert.ok(vs[0].x > 76);
});

test('a wall and a gate can move, and the way opens where they stood', () => {
  for (const type of ['wall', 'gate']) {
    const { s, b, vs } = site(type, 1);
    ok(order(s, 'relocate', { ids: ids(vs), buildingId: b.id, x: 61, y: 60 }));
    assert.deepEqual([at(s, 60, 60), at(s, 61, 60)], [0, type === 'gate' ? 2 : 1]);
    until(s, () => b.progress >= 1);
  }
});

test('people under the new place step aside, enemies there prevent it', () => {
  const { s, b, vs } = site('barracks', 2);
  Object.assign(vs[0], { x: 63, y: 61, post: null });
  const guard = unit(s, 'swordsman', 0, 64, 62);
  ok(order(s, 'relocate', { ids: ids(vs), buildingId: b.id, x: 62, y: 60 }));
  for (const u of [...vs, guard]) assert.equal(at(s, Math.round(u.x), Math.round(u.y)), 0);
  until(s, () => b.progress >= 1);
  unit(s, 'ram', 1, 80, 80);
  assert.deepEqual(why(order(s, 'relocate', { ids: ids(vs), buildingId: b.id, x: 79, y: 79 })), ['Someone is standing there']);
});

test('moving refunds training, and is refused for free when it cannot be done', () => {
  const { s, b, vs } = site('barracks');
  const [keep] = own(s, 'keep');
  const before = JSON.stringify([me(s), b]);
  const move = (rest) => why(order(s, 'relocate', { ids: ids(vs), buildingId: b.id, x: 70, y: 70, ...rest }));
  assert.deepEqual(move({ buildingId: keep.id }), ['The keep cannot be moved']);
  assert.deepEqual(move({ x: 60, y: 60 }), ['It already stands there']);
  assert.deepEqual(move({ x: 126 }), ['That is off the map']);
  assert.deepEqual(move({ x: undefined }), ['That is off the map']);
  assert.deepEqual(move({ x: keep.x - 1, y: keep.y }), ['Another building is in the way']);
  assert.deepEqual(move({ buildingId: own(s, 'keep', 1)[0].id }), ['That building is not yours']);
  // A place nobody can get to.
  for (let x = 88; x <= 94; x++) for (let y = 88; y <= 94; y++) if (Math.max(Math.abs(x - 91), Math.abs(y - 91)) === 3) s.blocked[y * 128 + x] = 1;
  assert.deepEqual(move({ x: 90, y: 90 }), ['There is no way to reach that']);
  assert.equal(JSON.stringify([me(s), b]), before);
  assert.equal(at(s, 60, 60), 1);
  me(s).wood = 49;
  assert.deepEqual(move({}), ['Not enough wood']);
  me(s).wood = 5000;
  ok(order(s, 'train', { buildingId: b.id, unit: 'swordsman' }));
  const { food } = me(s);
  assert.deepEqual(move({}), []);
  assert.deepEqual([me(s).food, b.queue], [food + UNITS.swordsman.cost.food, []]);
});

test('no moving within ten seconds of a blow', () => {
  const { s, b, vs } = site('house');
  b.hurtAt = s.tick;
  const move = () => why(order(s, 'relocate', { ids: ids(vs), buildingId: b.id, x: 70, y: 70 }));
  assert.deepEqual(move(), ['That building is under attack']);
  run(s, MOVE_WAIT - 2);
  assert.equal(move().length, 1);
  assert.deepEqual(move(), []);
});

test('a moved tower does not shoot until it stands; a turret stays a turret', () => {
  const { s, b, vs } = site('skewer', 1);
  ok(order(s, 'relocate', { ids: ids(vs), buildingId: b.id, x: 64, y: 60 }));
  assert.deepEqual([me(s).wood, me(s).silver], [4900, 4987]);
  const enemy = unit(s, 'ram', 1, 70, 60);
  run(s, 20);
  assert.equal(enemy.hp, UNITS.ram.hp);
  until(s, () => b.progress >= 1);
  assert.equal(b.type, 'skewer');
});

// ---- repairing ----

test('a full repair costs half the price, bit by bit, and workers go back to their job', () => {
  const { s, b, vs } = site('barracks', 2);
  const farm = building(s, 'farm', 0, 54, 60);
  ok(order(s, 'gather', { ids: ids(vs), targetId: farm.id }));
  b.hp = 0.01;
  ok(order(s, 'repair', { ids: ids(vs), buildingId: b.id }));
  assert.deepEqual(vs[0].order, { type: 'repair', targetId: b.id });
  assert.ok(me(s).wood > 4999);
  until(s, () => b.hp >= 1500);
  near(5000 - me(s).wood, 100, 0.1);
  assert.ok(vs.every((v) => v.order.type === 'gather' && v.order.targetId === farm.id));
  assert.deepEqual(why(order(s, 'repair', { ids: ids(vs), buildingId: b.id })), ['That building is not damaged']);
});

test('repair stops politely when the stock runs out', () => {
  const { s, b, vs } = site('barracks', 2);
  b.hp = 100;
  me(s).wood = 10;
  ok(order(s, 'repair', { ids: ids(vs), buildingId: b.id }));
  run(s, 1000);
  assert.ok(vs.every((v) => v.order === null));
  assert.ok(me(s).wood >= 0 && me(s).wood < 0.1);
  near(b.hp, 100 + 1500 * 0.1, 2);
});

test('the keep can be repaired; an enemy or unfinished building cannot', () => {
  const { s, b, vs } = site('house', 1);
  const [keep] = own(s, 'keep');
  keep.hp = 4900;
  ok(order(s, 'repair', { ids: ids(vs), buildingId: keep.id }));
  until(s, () => keep.hp === 5000);
  b.progress = 0.5;
  for (const id of [b.id, own(s, 'keep', 1)[0].id]) assert.equal(order(s, 'repair', { ids: ids(vs), buildingId: id }).length, 1);
});

// ---- rubble, rebuilding, demolishing ----

test('a destroyed building leaves rubble for three minutes that does not block', () => {
  const { s, b } = site('house', 1);
  raze(s, b);
  const [r] = s.rubble;
  assert.deepEqual([r.type, r.empire, r.x, r.y], ['house', 0, 60, 60]);
  assert.equal(at(s, 60, 60), 0);
  run(s, RUBBLE_TICKS - 2);
  assert.equal(s.rubble.length, 1);
  run(s, 3);
  assert.equal(s.rubble.length, 0);
});

test('rebuilding: half price, same place, owner only', () => {
  const { s, b, vs } = site('watchtower', 1);
  raze(s, b);
  const [{ id }] = s.rubble;
  assert.deepEqual(why(order(s, 'rebuild', { ids: [], rubbleId: id }, 1)), ['Those ruins are not yours']);
  ok(order(s, 'rebuild', { ids: ids(vs), rubbleId: id }));
  assert.equal(me(s).wood, 4875);
  assert.equal(s.rubble.length, 0);
  const [tower] = own(s, 'watchtower');
  assert.deepEqual([tower.x, tower.y], [60, 60]);
  until(s, () => tower.progress >= 1);
  assert.equal(order(s, 'rebuild', { ids: ids(vs), rubbleId: id }).length, 1);
});

test('a turret is rebuilt as a turret, with nobody chosen', () => {
  const { s, b } = site('skewer', 1);
  raze(s, b);
  ok(order(s, 'rebuild', { ids: [], rubbleId: s.rubble[0].id }));
  assert.deepEqual([me(s).wood, me(s).silver, own(s, 'skewer').length], [4800, 4975, 1]);
});

test('building over rubble clears it, and moving or demolishing leaves none', () => {
  const { s, b, vs } = site('house', 1);
  raze(s, b);
  ok(order(s, 'build', { ids: ids(vs), building: 'house', x: 61, y: 61 }));
  assert.equal(s.rubble.length, 0);
  const [house] = own(s, 'house');
  ok(order(s, 'relocate', { ids: ids(vs), buildingId: house.id, x: 66, y: 60 }));
  ok(order(s, 'demolish', { buildingId: house.id }));
  assert.deepEqual([s.rubble.length, own(s, 'house').length, at(s, 66, 60), vs[0].order], [0, 0, 0, null]);
});

test('demolishing: never the keep, no refund, training refunded, farm hands stop', () => {
  const { s, b, vs } = site('farm', 2);
  const [keep] = own(s, 'keep');
  assert.deepEqual(why(order(s, 'demolish', { buildingId: keep.id })), ['The keep cannot be pulled down']);
  ok(order(s, 'gather', { ids: ids(vs), targetId: b.id }));
  const { wood } = me(s);
  ok(order(s, 'demolish', { buildingId: b.id }));
  assert.equal(me(s).wood, wood);
  assert.ok(vs.every((v) => v.order === null));
  run(s, 20);
});

// ---- walls and gates ----

test('a wall costs five wood a tile, skips what is in the way, and is put up by everyone', () => {
  const { s, vs } = site('house', 3);
  const tiles = Array.from({ length: 10 }, (_, i) => ({ x: 56 + i, y: 61 }));
  ok(order(s, 'buildWall', { ids: ids(vs), tiles: [...tiles, tiles[0]] }));
  assert.deepEqual([own(s, 'wall').length, me(s).wood], [8, 4960]);
  until(s, () => own(s, 'wall').every((w) => w.progress >= 1));
  me(s).wood = 12;
  assert.deepEqual(why(order(s, 'buildWall', { ids: ids(vs), tiles: tiles.map((t) => ({ x: t.x, y: 70 })) })), ['Not enough wood for the whole wall']);
  assert.deepEqual([own(s, 'wall').length, me(s).wood], [10, 2]);
  for (const bad of [undefined, null, 'x', [], [null], [{ x: NaN, y: 1 }], [{ x: 1.5, y: 2 }]])
    assert.equal(order(s, 'buildWall', { ids: ids(vs), tiles: bad }).length, 1);
});

test('a bone wall costs three', () => {
  const { s, vs } = site('house', 1, 3);
  ok(order(s, 'buildWall', { ids: ids(vs), tiles: [{ x: 70, y: 60 }, { x: 71, y: 60 }] }));
  assert.deepEqual([me(s).wood, own(s, 'wall')[0].hp], [4994, buildingOf('wall', 3).hp]);
});

test('a gate can replace a piece of wall', () => {
  const { s, b, vs } = site('wall', 1);
  ok(order(s, 'build', { ids: ids(vs), building: 'gate', x: 60, y: 60 }));
  assert.ok(!s.entities.has(b.id));
  assert.equal(at(s, 60, 60), 2);
  assert.notEqual(canPlace(s, 0, 'gate', 60, 60), null);
});

test('a ring of wall cannot close on its own keep, but one with a gate can', () => {
  const { s, vs } = site('house', 1);
  const [keep] = own(s, 'keep');
  Object.assign(vs[0], { x: keep.x + 5, y: keep.y });
  const ring = [];
  for (let i = -4; i <= 7; i++) for (const [x, y] of [[i, -4], [i, 7], [-4, i], [7, i]]) ring.push({ x: keep.x + x, y: keep.y + y });
  order(s, 'buildWall', { ids: ids(vs), tiles: ring });
  const gap = ring.filter((t) => !at(s, t.x, t.y));
  assert.equal(gap.length, 1);
  assert.equal(canPlace(s, 0, 'wall', gap[0].x, gap[0].y), 'That would wall in your keep');
  ok(order(s, 'build', { ids: ids(vs), building: 'gate', ...gap[0] }));
});

// ---- shelter ----

const treeAt = (s, x, y) => {
  const tree = { id: s.nextId++, kind: 'resource', type: 'tree', x, y, amount: 300 };
  s.entities.set(tree.id, tree);
  s.blocked[y * 128 + x] = 1;
  return tree;
};

test('into shelter and out again: the same people, still counted, back at their job', () => {
  const { s, b, vs } = site('house', 3);
  const tree = treeAt(s, 64, 58);
  ok(order(s, 'gather', { ids: ids(vs.slice(0, 2)), targetId: tree.id }));
  ok(order(s, 'build', { ids: [vs[2].id], building: 'barracks', x: 54, y: 60 }));
  const [yard] = own(s, 'barracks');
  run(s, 60);
  const started = yard.progress;
  const { popUsed } = me(s);
  ok(order(s, 'shelter', {}));
  assert.deepEqual(vs.map((v) => [v.order.type, v.order.targetId]), vs.map(() => ['shelter', b.id]));
  const events = [];
  run(s, 100, () => events.push(...s.events.filter((e) => e.type === 'sheltered')));
  assert.deepEqual(events.map((e) => e.id).sort(), ids(vs).sort());
  assert.deepEqual([b.inside.length, own(s, 'villager').length, me(s).popUsed], [3, 0, popUsed]);
  assert.equal(whyNot(s, 0, { type: 'shelter' }), 'You have no villagers outside');
  ok(order(s, 'leave', { buildingId: b.id }));
  assert.deepEqual([b.inside.length, me(s).popUsed], [0, popUsed]);
  assert.ok(vs.every((v) => s.entities.get(v.id) === v));
  assert.deepEqual(vs.map((v) => v.order), [{ type: 'gather', targetId: tree.id }, { type: 'gather', targetId: tree.id }, { type: 'construct', targetId: yard.id }]);
  until(s, () => yard.progress > started + 0.1);
  assert.deepEqual(why(order(s, 'leave', {})), ['Nobody is sheltering there']);
});

test('a shelter holds only so many; the alarm uses the others, and called off it turns back those on their way', () => {
  const { s, b, vs } = site('house', 8);
  assert.deepEqual(why(order(s, 'shelter', { ids: ids(vs), buildingId: b.id })), ['There is not enough room for everyone']);
  assert.equal(vs.filter((v) => v.order).length, SHELTER.room.house);
  const tower = building(s, 'watchtower', 0, 66, 60);
  assert.equal(roomIn({ type: 'skewer' }), SHELTER.room.watchtower);
  ok(order(s, 'shelter', {}));
  run(s, 150);
  assert.deepEqual([b.inside.length, tower.inside.length], [5, 3]);
  const [late] = squad(s, 'villager', 0, 1, 80, 60);
  ok(order(s, 'shelter', { ids: [late.id], buildingId: tower.id }));
  ok(order(s, 'leave', {}));
  assert.equal(late.order, null);
  assert.equal(own(s, 'villager').length, 9);
});

test('people inside come out alive when their shelter is razed, pulled down or moved, on open ground', () => {
  for (const how of ['raze', 'demolish', 'relocate']) {
    const { s, b, vs } = site('house', 5);
    ok(order(s, 'shelter', { ids: ids(vs), buildingId: b.id }));
    run(s, 60);
    assert.equal(b.inside.length, 5);
    const [other] = squad(s, 'villager', 0, 1, 70, 70);
    if (how === 'raze') raze(s, b);
    else ok(order(s, how, { ids: [other.id], buildingId: b.id, x: 72, y: 61 }));
    run(s, 1);
    assert.equal(own(s, 'villager').length, 6, how);
    for (const v of vs) assert.ok(Math.hypot(v.x - 60.5, v.y - 60.5) < 5 && !at(s, Math.round(v.x), Math.round(v.y)), how);
    if (how === 'relocate') assert.equal(b.inside.length, 0);
  }
});

test('whoever was on the way to a lost shelter finds another; when an empire falls those inside are gone', () => {
  const { s, b, vs: [v] } = site('house', 1);
  const far = squad(s, 'villager', 0, 1, 50, 60)[0];
  ok(order(s, 'shelter', { ids: [v.id, far.id], buildingId: b.id }));
  const tower = building(s, 'watchtower', 0, 66, 60);
  run(s, 25);
  assert.deepEqual(ids(b.inside), [v.id]);
  raze(s, b);
  assert.equal(far.order.targetId, tower.id);
  ok(order(s, 'shelter', {}));
  run(s, 150);
  assert.equal(tower.inside.length, 2);
  raze(s, own(s, 'keep')[0]);
  assert.deepEqual([me(s).alive, me(s).popUsed, [...s.entities.values()].filter((e) => e.empire === 0).length], [false, 0, 0]);
});

test('shelter is refused where it makes no sense', () => {
  const { s, b, vs: [v] } = site('house', 1);
  const wall = building(s, 'wall', 0, 70, 70);
  const [soldier] = squad(s, 'archer', 0, 1, 72, 72);
  const theirs = own(s, 'keep', 1)[0];
  const started = addBuilding(s, 'house', 0, 76, 76, 0);
  const no = (rest, reason) => assert.deepEqual(why(order(s, 'shelter', { ids: [v.id], ...rest })), [reason]);
  no({ buildingId: wall.id }, 'Nobody can shelter there');
  no({ buildingId: theirs.id }, 'That building is not yours');
  no({ buildingId: started.id }, 'That building is not finished yet');
  no({ ids: [soldier.id] }, 'Only villagers can take shelter');
  no({ ids: [] }, 'Choose someone first');
  assert.deepEqual(why(order(s, 'leave', { buildingId: theirs.id })), ['That building is not yours']);
  assert.equal(wall.inside, undefined);
  assert.equal(whyNot(s, 0, { type: 'shelter', buildingId: b.id }), null);
});

test('an unknown formation is no formation', () => {
  const goals = (formation) => {
    const { s, vs } = site('house', 6);
    for (const type of ['move', 'attackMove']) ok(order(s, type, { ids: ids(vs), x: 80, y: 80, formation }));
    return vs.map((v) => [v.order.x, v.order.y]);
  };
  for (const odd of [null, 7, 'constructor', {}, []]) assert.deepEqual(goals(odd), goals(undefined));
});

// ---- asking first ----

test('whyNot answers like the order would, changes nothing, and forgives what is not chosen yet', () => {
  const { s, b, vs } = site('barracks', 1);
  const ask = (c) => whyNot(s, 0, c);
  const before = JSON.stringify([[...s.entities.values()], s.empires]);
  assert.equal(ask({ type: 'build', building: 'house' }), null);
  assert.equal(ask({ type: 'build', building: 'house', x: 60, y: 60 }), 'Another building is in the way');
  assert.equal(ask({ type: 'train', buildingId: b.id, unit: 'swordsman' }), null);
  assert.equal(ask({ type: 'relocate', buildingId: b.id }), null);
  assert.equal(ask({ type: 'buildWall' }), null);
  assert.equal(ask({ type: 'demolish', buildingId: b.id }), null);
  assert.equal(ask({ type: 'repair', ids: ids(vs), buildingId: b.id }), 'That building is not damaged');
  assert.equal(ask({ type: 'ability' }), 'Your hero has fallen');
  assert.equal(ask({ type: 'attackMove', ids: ids(vs) }), null);
  assert.equal(JSON.stringify([[...s.entities.values()], s.empires]), before);
  Object.assign(me(s), { wood: 0, silver: 0 });
  assert.equal(ask({ type: 'build', building: 'house' }), 'Not enough wood');
  assert.equal(ask({ type: 'train', buildingId: b.id, unit: 'swordsman' }), 'Not enough silver');
  assert.equal(ask({ type: 'relocate', buildingId: b.id }), 'Not enough wood');
});

test('nonsense in the new orders is refused and harmless', () => {
  const { s, b, vs } = site('watchtower', 1);
  const base = { empire: 0, ids: ids(vs), buildingId: b.id, targetId: b.id, rubbleId: 1, to: 'skewer', x: 70, y: 70, tiles: [{ x: 1, y: 1 }] };
  for (const v of [undefined, null, NaN, -1, 9999, 'constructor', '__proto__', {}, [], 1.5]) {
    for (const [type, keys] of [['attack', ['ids', 'targetId']], ['attackMove', ['ids', 'x', 'y']], ['hold', ['ids']], ['buildWall', ['ids', 'tiles']],
      ['upgradeTower', ['buildingId', 'to']], ['demolish', ['buildingId']], ['relocate', ['buildingId', 'x', 'y']], ['repair', ['ids']], ['rebuild', ['rubbleId']]])
      for (const key of keys) if (!(type === 'attackMove' && v === 1.5)) assert.equal(order(s, type, { ...base, [key]: v }).length, 1, `${type} ${key} ${String(v)}`);
  }
  assert.ok(s.entities.has(b.id));
});
