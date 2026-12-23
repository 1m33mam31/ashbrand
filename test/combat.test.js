import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, HOUSES, TICKS, UNITS, buildingOf, trainsAt } from '../src/sim/data.js';
import { damageOf } from '../src/sim/combat.js';
import { step, whyNot } from '../src/sim/world.js';
import { alive, arena, building, ids, near, ok, order, own, run, squad, unit, why } from './arena.js';

const events = (s, type) => s.events.filter((e) => e.type === type);
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tile = (u) => `${Math.round(u.x)},${Math.round(u.y)}`;
const wallRow = (s, empire, x, y0, y1) => { const w = []; for (let y = y0; y <= y1; y++) w.push(building(s, 'wall', empire, x, y)); return w; };
// Two sides attack-move at each other from `gap` tiles apart. Returns the survivors of both and the seconds it took.
function battle(sideA, sideB, gap = 11) {
  const s = arena();
  const sides = [[], []];
  [sideA, sideB].forEach((side, empire) => {
    let y = 60;
    for (const [type, count] of side) {
      sides[empire].push(...squad(s, type, empire, count, empire ? 60 + gap : 61 - Math.min(count, 5), y));
      y += Math.ceil(count / 5);
    }
  });
  order(s, 'attackMove', { ids: ids(sides[0]), x: 62 + gap, y: 61 });
  order(s, 'attackMove', { ids: ids(sides[1]), x: 58, y: 61 }, 1);
  let ticks = 0;
  for (; ticks < 3000 && sides.every((side) => alive(s, side).length); ticks++) run(s, 1);
  return { s, left: sides.map((side) => alive(s, side)), seconds: ticks / TICKS };
}

// ---- the design's numbers ----

test('costs and people match the design', () => {
  const table = {
    villager: [{ food: 100 }, 1], swordsman: [{ food: 75, silver: 25 }, 1], archer: [{ food: 60, wood: 40 }, 1],
    cavalry: [{ food: 120, silver: 80 }, 2], ram: [{ wood: 250 }, 3], greatblade: [{ food: 100, silver: 60 }, 2],
    oathshield: [{ food: 90, silver: 70 }, 2], bloodrider: [{ food: 100, silver: 60 }, 2], hollowed: [{ food: 50, silver: 30 }, 1],
    mage: [{ food: 50, silver: 50 }, 1], healer: [{ food: 80, silver: 40 }, 1],
  };
  for (const [type, [cost, people]] of Object.entries(table)) assert.deepEqual([UNITS[type].cost, UNITS[type].people], [cost, people], type);
  assert.deepEqual([UNITS.hero.cost, UNITS.hero.people], [undefined, 0]);
  const buildings = {
    house: { wood: 100 }, farm: { wood: 200 }, barracks: { wood: 200 }, market: { wood: 150 }, post: { wood: 200 }, forge: { wood: 200, silver: 100 },
    watchtower: { wood: 250 }, gate: { wood: 30 }, skewer: { wood: 150, silver: 50 }, dragon: { wood: 200, silver: 250 }, bell: { silver: 150 },
    sunlance: { wood: 150, silver: 150 }, thorn: { wood: 150, silver: 50 }, hive: { wood: 100, silver: 150 }, pyre: { wood: 100, silver: 100 },
    soulwell: { wood: 100, silver: 150 }, masons: { wood: 200, silver: 100 }, shrine: { wood: 200, silver: 100 }, grove: { wood: 200, silver: 100 }, ossuary: { wood: 200, silver: 100 },
  };
  for (const [type, cost] of Object.entries(buildings)) assert.deepEqual(BUILDINGS[type].cost, cost, type);
  const walls = [0, 1, 2, 3].map((h) => buildingOf('wall', h));
  assert.deepEqual(walls.map((w) => w.cost.wood), [5, 5, 5, 3]);
  assert.deepEqual(walls.map((w) => w.hp / BUILDINGS.wall.hp), [1.3, 1, 1, 0.8]);
});

test('each race has its own troop, turrets and building, trained and built nowhere else', () => {
  assert.deepEqual(HOUSES.map((h) => h.race), ['Humans', 'Angels', 'Elves', 'Undead']);
  assert.deepEqual(HOUSES.map((h) => h.turrets), [['skewer', 'dragon'], ['bell', 'sunlance'], ['thorn', 'hive'], ['pyre', 'soulwell']]);
  assert.deepEqual(HOUSES.map((h) => h.special), ['masons', 'shrine', 'grove', 'ossuary']);
  assert.deepEqual([0, 1, 2, 3].map((h) => trainsAt('barracks', h)), HOUSES.map((h) => ['swordsman', h.ranged, 'cavalry', 'healer', h.troop, 'ram']));
  assert.deepEqual(HOUSES.map((h) => h.ranged), ['archer', 'mage', 'archer', 'mage']);
  for (let house = 0; house < 4; house++) {
    const s = arena(house);
    assert.equal(s.empires[0].house, house);
    assert.deepEqual(s.empires.map((e) => e.house).sort(), [0, 1, 2, 3]);
    const tower = building(s, 'watchtower', 0, 60, 60);
    const v = unit(s, 'villager', 0, 50, 50);
    HOUSES.forEach((h, other) => {
      const mine = other === house;
      for (const to of h.turrets) assert.equal(whyNot(s, 0, { type: 'upgradeTower', buildingId: tower.id, to }), mine ? null : 'Only another race can build that');
      assert.equal(whyNot(s, 0, { type: 'build', ids: [v.id], building: h.special, x: 28, y: 28 }), mine ? null : 'Only another race can build that');
      const from = building(s, 'barracks', 0, 80 + other * 4, 80);
      assert.equal(whyNot(s, 0, { type: 'train', buildingId: from.id, unit: h.troop }), mine ? null : 'That cannot be trained here');
    });
  }
});

test('strong matchups deal exactly double', () => {
  const double = [['swordsman', 'cavalry'], ['swordsman', 'barracks'], ['swordsman', 'ram'], ['archer', 'swordsman'], ['archer', 'hero'],
    ['cavalry', 'archer'], ['cavalry', 'villager'], ['cavalry', 'ram'], ['ram', 'keep'], ['greatblade', 'bloodrider'], ['oathshield', 'cavalry'],
    ['hollowed', 'cavalry'], ['bloodrider', 'archer'], ['archer', 'greatblade'], ['archer', 'oathshield'], ['archer', 'hollowed']];
  for (const [a, b] of double) {
    const armour = b === 'barracks' ? 0.15 : 1;
    near(damageOf(a, b), UNITS[a].damage * 2 * armour, 1e-9);
  }
  for (const [a, b] of [['swordsman', 'archer'], ['archer', 'cavalry'], ['cavalry', 'swordsman'], ['swordsman', 'swordsman'], ['cavalry', 'hollowed']])
    assert.equal(damageOf(a, b), UNITS[a].damage, `${a} on ${b}`);
});

test('equal money: swordsmen beat cavalry, cavalry beat archers, archers beat swordsmen', () => {
  for (const [strong, weak] of [[['swordsman', 10], ['cavalry', 5]], [['cavalry', 5], ['archer', 10]], [['archer', 10], ['swordsman', 10]]]) {
    const { left } = battle([strong], [weak]);
    assert.ok(left[0].length > 0 && left[1].length === 0, `${strong} against ${weak}`);
  }
});

test('a duel between equals takes 8 to 12 seconds of blows', () => {
  for (const type of Object.keys(UNITS).filter((t) => !['villager', 'hero', 'ram', 'healer'].includes(t))) {
    const s = arena();
    const pair = [unit(s, type, 0, 60, 60), unit(s, type, 1, 61, 60)];
    run(s, 6);
    let ticks = 0;
    for (; ticks < 600 && alive(s, pair).length === 2; ticks++) run(s, 1);
    assert.ok(ticks / TICKS >= 7.5 && ticks / TICKS <= (type === 'hollowed' ? 13.5 : 12.5), // who rises once lasts a little longer
      `${type}: ${ticks / TICKS} s`);
  }
});

test('a hero is worth about five soldiers and never wins alone', () => {
  const wins = (type, count) => battle([['hero', 1]], [[type, count]]).left[1].length === 0;
  assert.ok(wins('swordsman', 4));
  assert.ok(!wins('swordsman', 7));
  assert.ok(!wins('archer', 6));
});

// ---- behaviour ----

test('idle soldiers go for an enemy close by, then return to their post', () => {
  const s = arena();
  const guard = squad(s, 'swordsman', 0, 3, 60, 60);
  const posts = guard.map(tile);
  const enemy = unit(s, 'ram', 1, 67, 60);
  run(s, 300);
  assert.ok(!s.entities.has(enemy.id));
  run(s, 100);
  assert.deepEqual(guard.map(tile), posts);
  assert.ok(guard.every((u) => u.order === null && !u.path.length));
});

test('idle soldiers do not follow for ever', () => {
  const s = arena();
  const guard = unit(s, 'swordsman', 0, 60, 60);
  const bait = unit(s, 'cavalry', 1, 65, 60);
  run(s, 12);
  order(s, 'move', { ids: [bait.id], x: 110, y: 60 }, 1);
  let furthest = 0;
  run(s, 400, () => { furthest = Math.max(furthest, guard.x - 60); });
  assert.ok(furthest > 1 && furthest <= 14, `${furthest}`);
  assert.equal(tile(guard), '60,60');
});

test('an attacker picks the next enemy when its target dies, and stops when nobody is left', () => {
  const s = arena();
  const us = squad(s, 'swordsman', 0, 4, 60, 60);
  const [a, b] = [unit(s, 'villager', 1, 66, 60), unit(s, 'villager', 1, 69, 62)];
  run(s, 1);
  for (const v of [a, b]) order(s, 'hold', { ids: [v.id] }, 1);
  ok(order(s, 'attack', { ids: ids(us), targetId: a.id }));
  assert.deepEqual(us[0].order, { type: 'attack', targetId: a.id });
  run(s, 500);
  assert.deepEqual([s.entities.has(a.id), s.entities.has(b.id)], [false, false]);
  assert.ok(us.every((u) => u.order === null && !u.path.length));
});

test('a target that slips into the fog is given up', () => {
  const s = arena();
  const u = unit(s, 'swordsman', 0, 60, 60);
  const target = unit(s, 'bloodrider', 1, 66, 60);
  run(s, 1);
  order(s, 'move', { ids: [target.id], x: 120, y: 60 }, 1);
  ok(order(s, 'attack', { ids: [u.id], targetId: target.id }));
  run(s, 200);
  assert.equal(u.order, null);
  assert.ok(u.x < 90);
  assert.deepEqual(why(order(s, 'attack', { ids: [u.id], targetId: target.id })), ['You cannot see that']);
});

test('a target that turns to our side is let go', () => {
  const s = arena(3);
  const prince = unit(s, 'hero', 0, 60, 60);
  const us = squad(s, 'swordsman', 0, 3, 58, 62);
  const them = unit(s, 'swordsman', 1, 63, 60);
  run(s, 1);
  ok(order(s, 'attack', { ids: ids([prince, ...us]), targetId: them.id }));
  ok(order(s, 'ability', {}));
  assert.equal(them.empire, 0);
  const { hp } = them;
  run(s, 100);
  assert.equal(them.hp, hp);
  assert.ok(us.every((u) => u.order === null));
});

test('an attack-move fights along the way and then goes on', () => {
  const s = arena();
  const us = squad(s, 'swordsman', 0, 6, 50, 60);
  const them = squad(s, 'archer', 1, 2, 62, 63);
  ok(order(s, 'attackMove', { ids: ids(us), x: 80, y: 60 }));
  run(s, 600);
  assert.equal(alive(s, them).length, 0);
  assert.ok(alive(s, us).length >= 4);
  assert.ok(alive(s, us).every((u) => apart(u, { x: 80, y: 60 }) < 4 && u.order === null));
});

test('a plain move ignores enemies', () => {
  const s = arena();
  const u = unit(s, 'swordsman', 0, 50, 60);
  unit(s, 'villager', 1, 56, 61);
  order(s, 'move', { ids: [u.id], x: 62, y: 60 });
  run(s, 60);
  assert.ok(u.x > 59);
});

test('hold strikes what is in reach and never moves', () => {
  const s = arena();
  const u = unit(s, 'swordsman', 0, 60, 60);
  const bow = unit(s, 'archer', 0, 60, 64);
  const [close, far] = [unit(s, 'ram', 1, 61, 60), unit(s, 'ram', 1, 68, 64)];
  ok(order(s, 'hold', { ids: ids([u, bow]) }));
  run(s, 200);
  assert.ok(close.hp < 200);
  assert.equal(far.hp, UNITS.ram.hp);
  assert.deepEqual([tile(u), tile(bow), u.order], ['60,60', '60,64', { type: 'hold' }]);
});

test('archers stop at range and swordsmen surround', () => {
  const s = arena();
  const target = building(s, 'house', 1, 70, 60);
  const bows = squad(s, 'archer', 0, 5, 55, 58);
  const dummy = unit(s, 'ram', 1, 60, 80);
  const swords = squad(s, 'swordsman', 0, 8, 50, 79);
  run(s, 1);
  target.seen = 1;
  ok(order(s, 'attack', { ids: ids(bows), targetId: target.id }));
  ok(order(s, 'attack', { ids: ids(swords), targetId: dummy.id }));
  dummy.hp = 1e6;
  run(s, 200);
  assert.ok(bows.every((u) => u.x > 62 && u.x < 66.5), `${bows.map(tile)}`);
  assert.equal(new Set(swords.map(tile)).size, 8);
  assert.ok(swords.every((u) => apart(u, dummy) < 1.6), `${swords.map(tile)}`);
});

test('villagers run to their keep when struck, and go back to work', () => {
  const s = arena();
  const [keep] = own(s, 'keep');
  const farm = building(s, 'farm', 0, keep.x + 14, keep.y);
  const v = unit(s, 'villager', 0, farm.x, farm.y);
  ok(order(s, 'gather', { ids: [v.id], targetId: farm.id }));
  const raider = unit(s, 'swordsman', 1, farm.x + 2, farm.y);
  order(s, 'attack', { ids: [raider.id], targetId: v.id }, 1);
  run(s, 100);
  assert.ok(v.hp < 150 && v.hp > 0);
  assert.ok(v.x < keep.x + 9, `still at ${v.x}`);
  run(s, 400);
  assert.ok(!s.entities.has(raider.id), 'the keep shoots the raider');
  assert.deepEqual([v.order, v.path], [{ type: 'gather', targetId: farm.id }, []]);
});

test('villagers beside their keep strike back, weakly', () => {
  const s = arena();
  const [keep] = own(s, 'keep');
  keep.progress = 0.5; // keeps it from shooting
  const v = unit(s, 'villager', 0, keep.x + 6, keep.y);
  const raider = unit(s, 'swordsman', 1, keep.x + 7, keep.y);
  order(s, 'attack', { ids: [raider.id], targetId: v.id }, 1);
  run(s, 60);
  assert.ok(raider.hp < 150 && raider.hp > 120);
});

test('everyone keeps doing something: nobody freezes in a long battle', () => {
  const s = arena();
  const us = [...squad(s, 'swordsman', 0, 20, 50, 58), ...squad(s, 'archer', 0, 10, 50, 64), unit(s, 'hero', 0, 52, 57)];
  const them = [...squad(s, 'cavalry', 1, 10, 75, 58), ...squad(s, 'oathshield', 1, 10, 75, 62), ...squad(s, 'archer', 1, 10, 78, 58)];
  order(s, 'attackMove', { ids: ids(us), x: 80, y: 60 });
  order(s, 'attackMove', { ids: ids(them), x: 45, y: 60 }, 1);
  const still = new Map();
  for (let i = 0; i < 1500; i++) {
    run(s, 1);
    if (!alive(s, us).length || !alive(s, them).length) break;
    for (const u of alive(s, [...us, ...them])) {
      if (u.down || !u.order) continue;
      const now = `${u.x},${u.y},${u.hitAt}`;
      const last = still.get(u);
      still.set(u, last?.now === now ? last : { now, since: s.tick });
      assert.ok(s.tick - still.get(u).since < 100, `${u.type} ${u.id} idle for 5 s at ${now}`);
    }
  }
  assert.ok(!alive(s, us).length || !alive(s, them).length);
});

test('40 against 40: ranks stay loose, nobody stacks, and nobody outruns their legs', () => {
  const s = arena();
  const side = (empire, x, d) => [...squad(s, 'swordsman', empire, 20, x, 58, 4), ...squad(s, 'archer', empire, 10, x - 4 * d, 58, 2),
    ...squad(s, 'cavalry', empire, 8, x + 3 * d, 64, 2), unit(s, 'hero', empire, x + 5 * d, 60), unit(s, 'ram', empire, x - 6 * d, 60)];
  const [us, them] = [side(0, 46, 1), side(1, 80, -1)];
  order(s, 'attackMove', { ids: ids(us), x: 78, y: 60 });
  order(s, 'attackMove', { ids: ids(them), x: 48, y: 60 }, 1);
  let [moments, shared, standing, stacked] = [0, 0, 0, 0];
  for (let i = 0; i < 600; i++) {
    const before = new Map([...us, ...them].map((u) => [u, [u.x, u.y]]));
    run(s, 1);
    const all = alive(s, [...us, ...them]);
    for (const u of all) assert.ok(Math.hypot(u.x - before.get(u)[0], u.y - before.get(u)[1]) <= UNITS[u.type].speed / TICKS + 1e-9);
    const count = (list) => { const on = new Map(); for (const u of list) on.set(tile(u), (on.get(tile(u)) ?? 0) + 1); return list.filter((u) => on.get(tile(u)) > 1).length; };
    const still = all.filter((u) => !u.path.length);
    moments += all.length;
    shared += count(all);
    standing += still.length;
    stacked += count(still);
  }
  assert.ok(stacked / standing < 0.01, `${stacked} of ${standing} standing share a tile`);
  assert.ok(shared / moments < 0.15, `${shared} of ${moments} share a tile`);
});

test('an army ordered to a place stands in loose ranks', () => {
  for (const [type, least] of [['swordsman', 1.4], ['cavalry', 1.9]]) {
    const s = arena();
    const us = squad(s, type, 0, 20, 50, 60);
    order(s, 'move', { ids: ids(us), x: 80, y: 62 });
    run(s, 260);
    for (const u of us) for (const v of us) assert.ok(u === v || apart(u, v) >= least, `${type} at ${tile(u)} and ${tile(v)}`);
    assert.ok(us.every((u) => apart(u, { x: 80, y: 62 }) < 9 && u.order === null));
  }
});

// ---- unique troops ----

test('a Greatblade hits up to three, a swordsman one', () => {
  for (const [type, hurt] of [['greatblade', 3], ['swordsman', 1]]) {
    const s = arena();
    unit(s, type, 0, 60, 60);
    const them = [[61, 59], [61, 60], [61, 61], [60, 61]].map(([x, y]) => unit(s, 'ram', 1, x, y));
    run(s, 12);
    assert.equal(them.filter((u) => u.hp < UNITS.ram.hp).length, hurt);
  }
});

test('a Wingshield halves arrows for itself and those right beside it only', () => {
  const s = arena();
  unit(s, 'oathshield', 0, 60, 60);
  const lost = (x, y, type = 'archer') => {
    const u = unit(s, type, 0, x, y);
    const { hp } = u;
    s.shots.push({ id: 1, type: 'arrow', empire: 1, from: u, to: u, born: s.tick, lands: s.tick, targetId: u.id, by: { id: 0, empire: 1 }, damage: 20 });
    run(s, 1);
    s.entities.delete(u.id);
    return hp - u.hp;
  };
  assert.deepEqual([lost(61, 61), lost(63, 60), lost(80, 80, 'oathshield')], [10, 20, 10]);
});

test('a Stagrider heals with a kill', () => {
  const s = arena();
  const rider = unit(s, 'bloodrider', 0, 60, 60);
  rider.hp = 50;
  unit(s, 'villager', 1, 61, 60).hp = 1;
  run(s, 12);
  assert.equal(rider.hp, 130);
});

test('a Hollowed rises once at half health', () => {
  const s = arena();
  const h = unit(s, 'hollowed', 1, 61, 60);
  unit(s, 'swordsman', 0, 60, 60);
  h.hp = 1;
  run(s, 1);
  for (let i = 0; i < 30 && !h.risen; i++) run(s, 1);
  assert.deepEqual([h.risen, h.hp, s.empires[1].popUsed, s.empires[1].lost], [true, UNITS.hollowed.hp / 2, 1, 0]);
  h.hp = 1;
  run(s, 40);
  assert.deepEqual([s.entities.has(h.id), s.empires[1].popUsed, s.empires[1].lost, s.empires[0].kills], [false, 0, 1, 1]);
});

test('rams only hit buildings', () => {
  const s = arena();
  const ram = unit(s, 'ram', 0, 60, 60);
  const v = unit(s, 'villager', 1, 61, 60);
  const house = building(s, 'house', 1, 64, 60);
  run(s, 1);
  assert.deepEqual(why(order(s, 'attack', { ids: [ram.id], targetId: v.id })), ['Rams can only hit buildings']);
  ok(order(s, 'attack', { ids: [ram.id], targetId: house.id }));
  run(s, 200);
  assert.equal(v.hp, 150);
  assert.ok(house.hp < 800);
});

// ---- heroes ----

test('Red Hour: twice as fast, twice as hard, and friends are not spared', () => {
  const s = arena(0);
  const hero = unit(s, 'hero', 0, 60, 60);
  const foe = unit(s, 'ram', 1, 61, 60);
  const [friend, behind] = [unit(s, 'ram', 0, 60, 61), unit(s, 'ram', 0, 59, 60)];
  const far = unit(s, 'ram', 0, 63, 60);
  for (const u of [foe, friend, behind, far]) u.hp = 1e6;
  run(s, 110);
  assert.equal(friend.hp, 1e6);
  const before = 1e6 - foe.hp;
  ok(order(s, 'ability', {}));
  assert.equal(hero.buffs.redHour, 110 + 10 * TICKS);
  foe.hp = 1e6;
  run(s, 109);
  near((1e6 - foe.hp) / before, 4, 0.8);
  near(1e6 - friend.hp, 1e6 - foe.hp, 61);
  assert.ok(behind.hp < 1e6);
  assert.equal(far.hp, 1e6);
  run(s, 100);
  const { hp } = friend;
  run(s, 40);
  assert.equal(friend.hp, hp); // over after ten seconds
  assert.deepEqual(why(order(s, 'ability', {})).length, 1);
  assert.equal(hero.abilityAt, 110 + 75 * TICKS);
});

test('a hero sweeps those in front, not behind', () => {
  const s = arena(1);
  unit(s, 'hero', 0, 60, 60);
  const front = [unit(s, 'swordsman', 1, 61, 60), unit(s, 'swordsman', 1, 61, 61)];
  const behind = unit(s, 'ram', 1, 58, 60);
  run(s, 12);
  assert.deepEqual([...front.map((u) => u.hp < 150), behind.hp], [true, true, UNITS.ram.hp]);
});

test('Unbroken Vow: 60% less damage for allies within six tiles, ten seconds', () => {
  const s = arena(1);
  unit(s, 'hero', 0, 60, 60);
  const [close, far, enemy] = [unit(s, 'swordsman', 0, 66, 60), unit(s, 'swordsman', 0, 60, 67), unit(s, 'swordsman', 1, 60, 56)];
  order(s, 'hold', { ids: ids([close, far]) });
  ok(order(s, 'ability', {}));
  assert.deepEqual([close.buffs.vow, far.buffs.vow, enemy.buffs.vow], [201, undefined, undefined]);
  s.entities.delete(enemy.id);
  const shot = (u) => s.shots.push({ id: 1, type: 'arrow', empire: 1, from: u, to: u, born: s.tick, lands: s.tick, targetId: u.id, by: { id: 0, empire: 1 }, damage: 20 });
  [close, far].forEach(shot);
  run(s, 1);
  assert.deepEqual([close.hp, far.hp], [142, 130]);
  run(s, 200);
  shot(close);
  run(s, 1);
  assert.deepEqual([close.hp, close.buffs.vow], [122, undefined]);
});

test('The Hunt: half again as fast on foot, strikes 30% faster', () => {
  const s = arena(2);
  unit(s, 'hero', 0, 60, 60);
  const [u, slow] = [unit(s, 'swordsman', 0, 62, 60), unit(s, 'swordsman', 0, 62, 70)];
  ok(order(s, 'ability', {}));
  assert.equal(u.buffs.hunt, 12 * TICKS);
  order(s, 'move', { ids: [u.id], x: 90, y: 60 });
  order(s, 'move', { ids: [slow.id], x: 90, y: 70 });
  run(s, 98);
  near((u.x - 62) / (slow.x - 62), 1.5, 0.03);
  const t = unit(s, 'ram', 1, 91, 60);
  Object.assign(u, { x: 90, y: 60, path: [], order: null, post: null });
  t.hp = 1e6;
  const hits = [];
  run(s, 60, () => { if (u.hitAt === s.tick - 1) hits.push(u.hitAt); });
  assert.equal(hits[1] - hits[0], Math.round(20 / 1.3));
});

test('Golden Tongue: three soldiers at most, never villagers, rams or heroes, never over the limit', () => {
  const s = arena(3);
  const prince = unit(s, 'hero', 0, 60, 60);
  assert.deepEqual(why(order(s, 'ability', {})), ['No enemy soldier is close enough']);
  assert.equal(prince.abilityAt, 0); // a refusal costs nothing
  for (const type of ['ram', 'hero', 'villager']) unit(s, type, 1, 63, 60);
  assert.equal(order(s, 'ability', {}).length, 1);
  const them = squad(s, 'swordsman', 1, 5, 62, 62);
  s.empires[0].popCap = s.empires[0].popUsed;
  assert.deepEqual(why(order(s, 'ability', {})), ['You have no room for more people']);
  s.empires[0].popCap = s.empires[0].popUsed + 2;
  const theirs = s.empires[1].popUsed;
  ok(order(s, 'ability', {}));
  assert.equal(them.filter((u) => u.empire === 0).length, 2);
  assert.equal(events(s, 'converted').length, 2);
  assert.deepEqual([s.empires[0].popUsed, s.empires[0].popCap, s.empires[1].popUsed], [2, 2, theirs - 2]);
  s.empires[0].popCap = 80;
  prince.abilityAt = 0;
  squad(s, 'cavalry', 1, 5, 60, 64);
  ok(order(s, 'ability', {}));
  assert.equal(events(s, 'converted').length, 3);
});

test('a hero falls instead of dying, and a friend helps them up when it is quiet', () => {
  const s = arena(0);
  const hero = unit(s, 'hero', 0, 60, 60);
  const enemy = unit(s, 'swordsman', 1, 61, 60);
  const friend = unit(s, 'villager', 0, 50, 60);
  ok(order(s, 'ability', {}));
  hero.hp = 1;
  for (let i = 0; i < 60 && !hero.down; i++) run(s, 1);
  assert.deepEqual([hero.down, hero.hp, hero.order, hero.buffs], [true, 0, null, {}]); // Red Hour ends with him
  assert.equal(events(s, 'down').length, 1);
  assert.deepEqual(why(order(s, 'move', { ids: [hero.id], x: 1, y: 1 })), ['Your hero has fallen']);
  assert.deepEqual(why(order(s, 'ability', {})), ['Your hero has fallen']);
  run(s, 50);
  assert.equal(enemy.order, null); // leaves the fallen alone
  Object.assign(friend, { x: 60, y: 61 });
  friend.hp = 1e6;
  run(s, 100);
  assert.equal(hero.down, true); // not while an enemy soldier stands over them
  s.entities.delete(enemy.id);
  Object.assign(friend, { x: 60, y: 61, path: [], order: null });
  run(s, 2);
  assert.deepEqual([hero.down, hero.hp], [false, 300]);
});

test('a fallen hero returns at the keep for 200 silver', () => {
  const s = arena();
  const hero = unit(s, 'hero', 0, 60, 60);
  assert.equal(order(s, 'recoverHero', {}).length, 1);
  Object.assign(hero, { down: true, downAt: 0, hp: 0 });
  s.empires[0].silver = 199;
  assert.deepEqual(why(order(s, 'recoverHero', {})), ['Not enough silver']);
  s.empires[0].silver = 200;
  ok(order(s, 'recoverHero', {}));
  assert.deepEqual([hero.down, hero.hp, s.empires[0].silver], [false, 600, 0]);
  assert.ok(apart(hero, own(s, 'keep')[0]) < 7);
});

// ---- towers and turrets ----

// One turret at (60, 60) of the race that has it, holding fire on nobody yet.
function range(type) {
  const house = HOUSES.findIndex((h) => h.turrets.includes(type));
  const s = arena(Math.max(0, house));
  return { s, b: building(s, type, 0, 60, 60) };
}
const still = (s, u) => order(s, 'hold', { ids: [u.id] }, u.empire);
const sturdy = (s, type, x, y, empire = 1) => { const u = unit(s, type, empire, x, y); u.hp = 1e5; still(s, u); return u; };
const lostBy = (u) => 1e5 - u.hp;

test('keep and watchtower shoot by themselves; an unfinished one does not', () => {
  for (const type of ['keep', 'watchtower']) {
    const { s, b } = range(type);
    const enemy = sturdy(s, 'swordsman', 66, 60);
    b.progress = 0.9;
    run(s, 60);
    assert.equal(lostBy(enemy), 0);
    b.progress = 1;
    run(s, 60);
    assert.ok(lostBy(enemy) >= 20);
  }
});

test('Skewer: through everyone in a line, slowly', () => {
  const { s } = range('skewer');
  const line = [64, 66, 68].map((x) => sturdy(s, 'swordsman', x, 60.5));
  const aside = sturdy(s, 'swordsman', 66, 65);
  run(s, 60);
  assert.deepEqual([...line.map(lostBy), lostBy(aside)], [60, 60, 60, 0]);
  run(s, 30);
  assert.equal(lostBy(line[0]), 60); // still reloading
});

test('Dragon Mouth: a blast, but nothing close by', () => {
  const { s } = range('dragon');
  const near1 = sturdy(s, 'swordsman', 63, 60);
  run(s, 200);
  assert.equal(lostBy(near1), 0);
  const group = [[69, 60], [70, 60], [69, 61]].map(([x, y]) => sturdy(s, 'swordsman', x, y));
  run(s, 60);
  assert.deepEqual(group.map(lostBy), [70, 70, 70]);
});

test('Dirge Bell: 40% slower, no damage', () => {
  const { s, b } = range('bell');
  const u = unit(s, 'swordsman', 1, 64, 58);
  order(s, 'move', { ids: [u.id], x: 64, y: 64 }, 1);
  run(s, 10);
  const { y } = u;
  run(s, 20);
  near(u.y - y, 3.5 * 0.6, 0.02);
  assert.equal(u.hp, 150);
  assert.ok(u.buffs.slowed > s.tick - 1 && b.hitAt >= 0);
});

test('Sunlance: grows stronger on one target, and starts again on the next', () => {
  const { s, b } = range('sunlance');
  const [a, c] = [sturdy(s, 'swordsman', 64, 60), sturdy(s, 'swordsman', 66, 60)];
  run(s, 25);
  const early = lostBy(a);
  assert.deepEqual(s.beams, [{ type: 'sun', from: b.id, to: a.id, empire: 0 }]);
  run(s, 100);
  const mid = lostBy(a);
  run(s, 20);
  assert.ok(lostBy(a) - mid > early * 1.5, `${early} then ${lostBy(a) - mid}`);
  assert.equal(lostBy(c), 0);
  a.hp = 0.1;
  run(s, 30);
  assert.ok(lostBy(c) > 0 && lostBy(c) < 30);
});

test('Thornspire: holds three still for three seconds', () => {
  const { s, b } = range('thorn');
  b.progress = 0.5;
  const them = Array.from({ length: 5 }, (_, i) => sturdy(s, 'swordsman', 64 + (i % 2), 58 + i));
  order(s, 'move', { ids: ids(them), x: 90, y: 60 }, 1);
  b.progress = 1;
  run(s, 2);
  const held = them.filter((u) => u.buffs.rooted);
  assert.equal(held.length, 3);
  const at = held.map((u) => u.x);
  run(s, 55);
  assert.deepEqual(held.map((u) => u.x), at);
  assert.ok(held.every((u) => lostBy(u) === BUILDINGS.thorn.damage));
  run(s, 20);
  assert.ok(held.every((u, i) => u.x > at[i]));
});

test('Hive Tree: stings over time and spreads to those beside the target', () => {
  const { s } = range('hive');
  const [target, beside, apartFrom] = [sturdy(s, 'swordsman', 64, 60), sturdy(s, 'swordsman', 65, 60), sturdy(s, 'swordsman', 64, 66)];
  run(s, 30);
  assert.ok(target.buffs.stung && beside.buffs.stung && !apartFrom.buffs.stung);
  const before = lostBy(target);
  run(s, 60);
  near(lostBy(target) - before, 3 * BUILDINGS.hive.perSecond, 5.1);
  assert.ok(lostBy(beside) > 0);
});

test('Pyre: very short range, and the ground burns for five seconds', () => {
  const { s, b } = range('pyre');
  const far = sturdy(s, 'swordsman', 68, 60);
  run(s, 40);
  assert.equal(lostBy(far), 0);
  const close = sturdy(s, 'swordsman', 64, 60);
  run(s, 4);
  assert.equal(s.fires.length, 1);
  s.entities.delete(b.id);
  run(s, 60);
  near(lostBy(close), 10 + 36, 7);
  assert.ok(close.buffs.burning);
  run(s, 50);
  assert.equal(s.fires.length, 0);
});

test('Soul Well: drains one enemy and heals our hurt soldiers', () => {
  const { s } = range('soulwell');
  const [a, c] = [sturdy(s, 'swordsman', 65, 60), sturdy(s, 'swordsman', 66, 60)];
  const [hurt, far] = [unit(s, 'swordsman', 0, 57, 60), unit(s, 'swordsman', 0, 40, 60)];
  [hurt, far].forEach((u) => { u.hp = 50; still(s, u); });
  run(s, 60);
  assert.ok(lostBy(a) > 30 && lostBy(c) === 0);
  near(hurt.hp - 50, lostBy(a), 4); // the beam may strike once before the hurt one is there
  assert.equal(far.hp, 50);
  assert.equal(s.beams[0].type, 'soul');
});

test('rams shrug off every turret, and turrets spare their own side', () => {
  for (const type of HOUSES.flatMap((h) => h.turrets)) {
    const x = type === 'dragon' ? 68 : 64;
    const dealt = (target) => {
      const { s } = range(type);
      const foe = sturdy(s, target, x, 60);
      const friend = unit(s, 'villager', 0, x, 61.8); // out of a sword's reach
      run(s, 200);
      assert.equal(friend.hp, 150, type);
      return { foe, lost: lostBy(foe) };
    };
    const [ram, man] = [dealt('ram'), dealt('swordsman')];
    assert.ok(ram.lost <= man.lost / 4 + 1, `${type}: ${ram.lost} to a ram, ${man.lost} to a swordsman`);
    for (const buff of ['slowed', 'rooted', 'stung']) assert.equal(ram.foe.buffs[buff], undefined);
  }
});

test('changing a watchtower: cost, time, and at most eight', () => {
  const s = arena(0);
  const towers = Array.from({ length: 9 }, (_, i) => building(s, 'watchtower', 0, 50 + i * 3, 60));
  for (const b of towers.slice(0, 8)) ok(order(s, 'upgradeTower', { buildingId: b.id, to: 'skewer' }));
  assert.deepEqual([s.empires[0].wood, s.empires[0].silver], [5000 - 8 * 150, 5000 - 8 * 50]);
  assert.equal(towers[0].upgrade.to, 'skewer');
  assert.deepEqual(why(order(s, 'upgradeTower', { buildingId: towers[8].id, to: 'dragon' })), ['You can have 8 special turrets at most']);
  run(s, BUILDINGS.skewer.upgradeTicks);
  assert.ok(towers.slice(0, 8).every((b) => b.type === 'skewer' && !b.upgrade));
  assert.equal(order(s, 'upgradeTower', { buildingId: towers[0].id, to: 'dragon' }).length, 1);
});

// ---- the four races' buildings and walls ----

test("Mason's Yard: a quarter faster, repairs free, one at a time", () => {
  const time = (masons) => {
    const s = arena(0);
    const v = unit(s, 'villager', 0, 60, 59);
    if (masons) building(s, 'masons', 0, 70, 70);
    ok(order(s, 'build', { ids: [v.id], building: 'barracks', x: 60, y: 60 }));
    const [b] = own(s, 'barracks');
    let ticks = 0;
    for (; b.progress < 1; ticks++) run(s, 1);
    b.hp = 1000;
    const { wood } = s.empires[0];
    ok(order(s, 'repair', { ids: [v.id], buildingId: b.id }));
    run(s, 100);
    assert.ok(b.hp > 1000);
    assert.equal(s.empires[0].wood === wood, masons);
    if (masons) assert.deepEqual(why(order(s, 'build', { ids: [v.id], building: 'masons', x: 80, y: 80 })), ['You can only have one of those']);
    return ticks;
  };
  near(time(false) / time(true), 1.25, 0.02);
});

test('Ember Shrine heals its own people within eight tiles', () => {
  const s = arena(1);
  building(s, 'shrine', 0, 60, 60);
  const [close, far, enemy] = [unit(s, 'swordsman', 0, 66, 61), unit(s, 'swordsman', 0, 61, 75), unit(s, 'ram', 1, 55, 61)];
  for (const u of [close, far, enemy]) still(s, u);
  for (const u of [close, far, enemy]) u.hp = 20;
  run(s, 100);
  assert.deepEqual([close.hp, far.hp, enemy.hp], [42.5, 20, 20]); // 3 a second, and 1.5 from the light every building sheds
});

test('Elder Grove: wood for six, for ever', () => {
  const s = arena(2);
  const grove = building(s, 'grove', 0, 60, 60);
  const vs = squad(s, 'villager', 0, 7, 58, 57);
  assert.deepEqual(why(order(s, 'gather', { ids: ids(vs), targetId: grove.id })), ['A grove only has room for 6']);
  run(s, 200);
  const { wood } = s.empires[0];
  run(s, 200);
  near(s.empires[0].wood - wood, 30);
});

test('Ossuary: the sixth soldier to die nearby rises as a Hollowed, if there is room', () => {
  const kill = (room, type = 'swordsman') => {
    const s = arena(3);
    building(s, 'ossuary', 0, 60, 60);
    s.empires[0].popCap = room;
    const them = squad(s, type, 1, 6, 66, 60, 3);
    for (const u of them) {
      u.hp = 1;
      s.shots.push({ id: 1, type: 'arrow', empire: 2, from: u, to: u, born: s.tick, lands: s.tick + 1, targetId: u.id, by: { id: 0, empire: 2 }, damage: 20 });
    }
    run(s, 3);
    return [own(s, 'hollowed').length, s.empires[0].popUsed];
  };
  assert.deepEqual([kill(10), kill(0), kill(10, 'villager')], [[1, 1], [0, 0], [0, 0]]);
});

test('race walls: hallowed mend, thorns bite those who strike them up close', () => {
  const s = arena(1);
  const wall = building(s, 'wall', 0, 60, 60);
  assert.equal(wall.hp, 600);
  wall.hp = 100;
  run(s, 100);
  assert.equal(wall.hp, 110);
  for (const [house, isHurt] of [[2, true], [0, false]]) {
    const t = arena(house);
    const hedge = building(t, 'wall', 0, 60, 60);
    const [u, bow] = [unit(t, 'swordsman', 1, 61, 60), unit(t, 'archer', 1, 64, 60)];
    run(t, 1);
    ok(order(t, 'attack', { ids: ids([u, bow]), targetId: hedge.id }, 1));
    run(t, 60);
    assert.ok(hedge.hp < buildingOf('wall', house).hp);
    assert.deepEqual([u.hp < 150, bow.hp], [isHurt, 100]);
  }
});

// ---- walls, gates and ways round ----

test('a gate lets its owner through and nobody else', () => {
  const s = arena();
  // A closed yard with a gate as the only way in.
  for (let i = 50; i <= 60; i++) for (const [x, y] of [[i, 50], [i, 60], [50, i], [60, i]]) {
    if (s.blocked[y * 128 + x]) continue;
    building(s, x === 60 && y === 55 ? 'gate' : 'wall', 0, x, y);
  }
  assert.equal(s.blocked[55 * 128 + 60], 2);
  const [mine, theirs] = [unit(s, 'villager', 0, 65, 55), unit(s, 'villager', 1, 65, 56)];
  order(s, 'move', { ids: [mine.id], x: 55, y: 55 });
  order(s, 'move', { ids: [theirs.id], x: 55, y: 55 }, 1);
  run(s, 200);
  assert.equal(tile(mine), '55,55');
  assert.ok(theirs.x > 60);
});

test('a gate that turns to someone else, or closes around them, lets them out', () => {
  const s = arena(3);
  const gate = building(s, 'gate', 1, 62, 60);
  building(s, 'wall', 1, 62, 59);
  building(s, 'wall', 1, 62, 61);
  const u = unit(s, 'swordsman', 1, 62, 60);
  unit(s, 'hero', 0, 59, 60);
  ok(order(s, 'ability', {}));
  assert.equal(u.empire, 0);
  run(s, 1);
  assert.notEqual(tile(u), tile(gate));
  ok(order(s, 'move', { ids: [u.id], x: 50, y: 60 }));
  run(s, 300);
  assert.equal(tile(u), '50,60');
});

test('soldiers go round a wall when there is a way, and break in when there is none', () => {
  for (const isClosed of [false, true]) {
    const s = arena();
    const walls = [];
    for (let i = 60; i <= 72; i++) for (const [x, y] of [[i, 54], [i, 66], [60, i - 6], [72, i - 6]]) {
      if (s.blocked[y * 128 + x] || (!isClosed && x === 72 && y === 60)) continue;
      walls.push(building(s, 'wall', 1, x, y));
    }
    const target = unit(s, 'ram', 1, 66, 60);
    const us = squad(s, 'swordsman', 0, 8, 50, 58);
    ok(order(s, 'attackMove', { ids: ids(us), x: 66, y: 60 }));
    let ticks = 0;
    for (; ticks < 3000 && s.entities.has(target.id); ticks++) run(s, 1);
    assert.ok(!s.entities.has(target.id), `never got in (closed: ${isClosed})`);
    const broken = walls.filter((w) => !s.entities.has(w.id)).length;
    assert.equal(walls.every((w) => w.hp === 600), !isClosed);
    if (isClosed) assert.ok(broken >= 1 && broken <= 4, `broke ${broken}`);
  }
});

test('attacking a keep behind walls breaks the wall and then the keep', () => {
  const s = arena();
  const [keep] = own(s, 'keep', 1);
  keep.seen = 1;
  for (let i = -5; i <= 8; i++) for (const [x, y] of [[i, -5], [i, 8], [-5, i], [8, i]])
    if (!s.blocked[(keep.y + y) * 128 + keep.x + x]) building(s, 'wall', 1, keep.x + x, keep.y + y);
  const us = [...squad(s, 'swordsman', 0, 15, keep.x - 15, keep.y), ...squad(s, 'ram', 0, 4, keep.x - 15, keep.y + 4)];
  ok(order(s, 'attack', { ids: ids(us), targetId: keep.id }));
  run(s, 2400);
  assert.equal(s.empires[1].alive, false);
});

test('a wall built across a marching army does not stop it for good', () => {
  const s = arena();
  const us = squad(s, 'swordsman', 0, 12, 40, 60);
  order(s, 'move', { ids: ids(us), x: 80, y: 60 });
  run(s, 60);
  wallRow(s, 1, 58, 40, 80);
  run(s, 700);
  assert.ok(us.every((u) => apart(u, { x: 80, y: 60 }) < 5 && u.order === null), `${us.map(tile)}`);
});

test('walls are strong but not endless', () => {
  const s = arena();
  const wall = building(s, 'wall', 1, 60, 60);
  const us = squad(s, 'swordsman', 0, 4, 55, 59, 1);
  run(s, 1);
  ok(order(s, 'attack', { ids: ids(us), targetId: wall.id }));
  let ticks = 0;
  for (; s.entities.has(wall.id) && ticks < 2000; ticks++) run(s, 1);
  assert.ok(ticks > 400 && ticks < 1500, `${ticks}`);
});

// ---- the keep, elimination and victory ----

function siege(list) {
  const s = arena();
  const [keep] = own(s, 'keep', 1);
  keep.seen = 1;
  let y = keep.y;
  const us = list.flatMap(([type, count]) => { const q = squad(s, type, 0, count, keep.x - 14, y); y += Math.ceil(count / 5); return q; });
  ok(order(s, 'attack', { ids: ids(us), targetId: keep.id }));
  let first = 0;
  let ticks = 0;
  for (; ticks < 6000 && s.entities.has(keep.id) && alive(s, us).length; ticks++) {
    run(s, 1);
    if (!first && keep.hp < 5000) first = ticks;
  }
  return { s, keep, seconds: (ticks - first) / TICKS };
}
test('a keep shrugs off a small raid but falls to an army with rams in under 90 seconds', () => {
  const raid = siege([['swordsman', 5]]);
  assert.ok(raid.keep.hp > 3500);
  const army = siege([['swordsman', 12], ['archer', 5], ['ram', 3]]);
  assert.ok(army.keep.hp <= 0 && army.seconds > 20 && army.seconds < 90, `${army.seconds} s`);
});

test('an empire falls with its keep, and the last one standing wins', () => {
  const s = arena();
  const things = [unit(s, 'hero', 1, 60, 60), unit(s, 'villager', 1, 61, 60), building(s, 'house', 1, 64, 64), building(s, 'gate', 1, 70, 64)];
  things[0].down = true;
  things[0].downAt = 0;
  s.rubble.push({ id: s.nextId++, type: 'house', empire: 1, x: 30, y: 70, until: 9999 });
  const breaker = unit(s, 'ram', 0, 1, 1);
  const fell = (empire) => {
    const [keep] = own(s, 'keep', empire);
    keep.hp = 1;
    Object.assign(breaker, { x: keep.x - 1, y: keep.y, path: [], order: null, readyAt: 0 });
    keep.seen = 1;
    order(s, 'attack', { ids: [breaker.id], targetId: keep.id });
    if (s.entities.has(keep.id)) run(s, 1);
    return s.events.map((e) => e.type);
  };
  const seen = fell(1);
  assert.ok(seen.includes('eliminated') && !seen.includes('victory'));
  assert.equal(s.empires[1].alive, false);
  assert.ok([...s.entities.values()].every((e) => e.empire !== 1));
  assert.deepEqual([s.blocked[64 * 128 + 64], s.blocked[64 * 128 + 70], s.rubble.length, s.winner], [0, 0, 0, null]);
  assert.deepEqual(why(step(s, [{ type: 'recoverHero', empire: 1 }])), ['Your empire has fallen']);
  fell(2);
  assert.ok(fell(3).includes('victory'));
  assert.equal(s.winner, 0);
  run(s, 50);
});

test('the hero may fall as the keep does', () => {
  const s = arena();
  const hero = unit(s, 'hero', 1, 60, 60);
  const [keep] = own(s, 'keep', 1);
  hero.hp = keep.hp = 1;
  hero.buffs.redHour = 500;
  for (const e of [hero, keep]) s.shots.push({ id: 1, type: 'arrow', empire: 0, from: e, to: e, born: 0, lands: 0, targetId: e.id, by: { id: 0, empire: 0 }, damage: 20 });
  run(s, 50);
  assert.deepEqual([s.empires[1].alive, s.entities.has(hero.id)], [false, false]);
});

test('attacked is told once per ten seconds and place', () => {
  const s = arena();
  const house = building(s, 'house', 0, 60, 60);
  const enemy = unit(s, 'swordsman', 1, 59, 60);
  run(s, 1);
  order(s, 'attack', { ids: [enemy.id], targetId: house.id }, 1);
  let told = events(s, 'attacked').length;
  run(s, 395, () => { told += events(s, 'attacked').length; });
  assert.equal(told, 2);
});

// ---- speed and repeatability ----

function greatBattle() {
  const s = arena();
  for (let e = 0; e < 4; e++) {
    const [x, y] = [[45, 45], [75, 45], [45, 75], [75, 75]][e];
    const army = [...squad(s, 'swordsman', e, 40, x, y, 8), ...squad(s, 'archer', e, 25, x, y + 5, 8), ...squad(s, 'cavalry', e, 14, x, y + 9, 8), unit(s, 'hero', e, x + 9, y)];
    order(s, 'attackMove', { ids: ids(army), x: 64, y: 64 }, e);
  }
  return s;
}
test('320 units fighting: quick, and the same every time', (t) => {
  const measure = () => {
    const s = greatBattle();
    const times = [];
    for (let i = 0; i < 400; i++) {
      const start = performance.now();
      step(s, []);
      times.push(performance.now() - start);
    }
    return { s, times };
  };
  const runs = [measure(), measure(), measure()];
  const look = ({ s }) => JSON.stringify([[...s.entities.values()], s.empires, s.shots]);
  assert.equal(look(runs[0]), look(runs[1]));
  // The quickest of several for each tick, so that a busy computer does not fail the test.
  const best = runs[0].times.map((_, i) => Math.min(...runs.map((r) => r.times[i])));
  const average = best.reduce((a, b) => a + b) / best.length;
  t.diagnostic(`average ${average.toFixed(2)} ms, worst ${Math.max(...best).toFixed(2)} ms`);
  assert.ok(average < 3 && Math.max(...best) < 10, `average ${average}, worst ${Math.max(...best)}`);
});

// ---- healers, mages and boosts ----

test('a healer mends the most hurt friend in range, standing still, and never strikes', () => {
  const s = arena();
  const healer = unit(s, 'healer', 0, 60, 60);
  const [light, bad] = [unit(s, 'swordsman', 0, 62, 60), unit(s, 'swordsman', 0, 60, 63)];
  light.hp = 140;
  bad.hp = 50;
  run(s, 1);
  run(s, 2 * TICKS);
  assert.ok(bad.hp > 60 && bad.hp <= 69 && light.hp === 140, `${bad.hp} ${light.hp}`);
  assert.deepEqual(s.beams, [{ type: 'mend', from: healer.id, to: bad.id, empire: 0 }]);
  assert.deepEqual([healer.x, healer.y], [60, 60]);
  run(s, 15 * TICKS);
  assert.deepEqual([bad.hp, light.hp, s.beams.length], [150, 150, 0]);
  for (const u of [light, bad]) s.entities.delete(u.id);
  const enemy = unit(s, 'ram', 1, 61, 61);
  run(s, 3 * TICKS);
  assert.equal(enemy.hp, UNITS.ram.hp);
});

test('healers march behind the front and keep up with the army', () => {
  const s = arena();
  const army = squad(s, 'swordsman', 0, 10, 40, 60);
  const healers = squad(s, 'healer', 0, 2, 46, 61); // in front at first
  const foes = squad(s, 'swordsman', 1, 8, 75, 60);
  order(s, 'attackMove', { ids: ids([...army, ...healers]), x: 90, y: 60 });
  let mended = 0;
  let behind = null;
  run(s, 40 * TICKS, () => {
    mended += s.beams.length;
    if (behind === null && army.some((u) => u.hitAt === s.tick - 1)) behind = Math.max(...army.map((u) => u.x)) - Math.max(...healers.map((u) => u.x));
  });
  assert.equal(alive(s, foes).length, 0);
  assert.equal(alive(s, healers).length, 2);
  assert.ok(mended > 50 && behind >= 2, `${mended} mended, ${behind} behind`);
  for (const h of healers) assert.ok(apart(h, { x: 90, y: 60 }) < 6, `${h.x} ${h.y}`);
});

test('healers help an army, and are struck first', () => {
  const { left } = battle([['swordsman', 10], ['healer', 3]], [['swordsman', 11]]);
  assert.ok(left[0].length && !left[1].length);
  const s = arena();
  const u = unit(s, 'archer', 0, 60, 60);
  unit(s, 'archer', 1, 64, 60);
  const healer = unit(s, 'healer', 1, 65, 60);
  run(s, 15);
  assert.equal(u.foe, healer.id);
});

test('a mage burns those beside its target for half, and never friends', () => {
  const s = arena();
  const mage = unit(s, 'mage', 0, 60, 60);
  const [target, beside, far, friend] = [['villager', 1, 65, 60], ['ram', 1, 66, 60], ['ram', 1, 68, 60], ['ram', 0, 65, 61]].map(([type, e, x, y]) => unit(s, type, e, x, y));
  run(s, 1);
  order(s, 'attack', { ids: [mage.id], targetId: target.id });
  let shot = null;
  run(s, 25, () => { shot ??= s.shots[0]?.type; });
  assert.equal(shot, 'spark');
  const lost = UNITS.villager.hp - target.hp;
  assert.deepEqual([lost, UNITS.ram.hp - beside.hp, far.hp, friend.hp], [13, 6.5, UNITS.ram.hp, UNITS.ram.hp]);
});

test('boosts: attack, armour, speed and mend', () => {
  const s = arena();
  s.empires[0].boosts = { attack: 0.5, speed: 0.5, mend: 1 };
  s.empires[1].boosts = { armour: 0.2 };
  unit(s, 'swordsman', 0, 60, 60);
  const foe = unit(s, 'swordsman', 1, 61, 60);
  let first;
  run(s, 11, () => { if (foe.hp < 150) first ??= foe.hp; });
  near(first, 150 - 15 * 1.5 * 0.8);
  const walker = unit(s, 'swordsman', 0, 40, 90);
  order(s, 'move', { ids: [walker.id], x: 60, y: 90 });
  const { x } = walker;
  run(s, TICKS);
  near(walker.x - x, UNITS.swordsman.speed * 1.5);
  unit(s, 'healer', 0, 80, 80);
  const hurt = unit(s, 'swordsman', 0, 82, 80);
  hurt.hp = 10;
  run(s, 1);
  hurt.hp = 10;
  s.empires[0].boosts.mend = 0;
  run(s, 12); // at most ten ticks until it looks around
  const plain = hurt.hp;
  run(s, 20);
  near(hurt.hp - plain, UNITS.healer.mends);
  s.empires[0].boosts.mend = 1;
  const before = hurt.hp;
  run(s, 20);
  near(hurt.hp - before, UNITS.healer.mends * 2);
});

test('a hero who gathers defends themselves when struck', () => {
  const s = arena();
  const hero = unit(s, 'hero', 0, 60, 60);
  const enemy = unit(s, 'swordsman', 1, 61, 60);
  const deer = { id: s.nextId++, kind: 'resource', type: 'deer', x: 60, y: 61, amount: 400 };
  s.entities.set(deer.id, deer);
  s.blocked[61 * 128 + 60] = 1;
  hero.order = { type: 'gather', targetId: deer.id };
  run(s, 30);
  assert.notEqual(hero.order?.type, 'gather');
  assert.ok(enemy.hp < 150);
});
