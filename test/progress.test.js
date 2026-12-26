import test from 'node:test';
import assert from 'node:assert/strict';
import { AGES, ALLIES, BUILDINGS, CARDS, GRAVES, GROWTH, HERDS, LIGHT, POST, SILVERLEAF, STREETS, TICKS, TRADE, TREASURE, TRIBES, UNITS, UPGRADES, UPGRADE_TICKS, WORKS, XP, trainsAt } from '../src/sim/data.js';
import { canPlace, lightsOf, maxHp, streetBonus } from '../src/sim/economy.js';
import { xpNeeded } from '../src/sim/progress.js';
import { createWorld, step, whyNot } from '../src/sim/world.js';
import { arena, building, ids, near, ok, order, own, run, squad, unit, why } from './arena.js';

// An empty map at the first age, without way stones or treasures.
function young(house = 0) {
  const s = arena(house);
  s.stones = [];
  s.treasures = [];
  for (const e of s.empires) e.age = 0;
  return s;
}
const me = (s) => s.empires[0];
const keepOf = (s, empire = 0) => own(s, 'keep', empire)[0];
const ask = (s, type, rest) => whyNot(s, 0, { type, ...rest });
const refuses = (s, type, rest, reason) => {
  assert.equal(ask(s, type, rest), reason);
  assert.deepEqual(why(order(s, type, rest)), [reason]);
};
const heard = (s, type, ticks) => { const got = []; run(s, ticks, () => got.push(...s.events.filter((e) => e.type === type && e.empire === 0))); return got; };
function add(s, type, x, y, amount = 300) {
  const e = { id: s.nextId++, kind: 'resource', type, x, y, amount };
  s.entities.set(e.id, e);
  s.blocked[y * 128 + x] = 1;
  return e;
}
const fall = (s, b, empire = 1) => {
  b.hp = 1;
  s.shots.push({ id: s.nextId++, type: 'arrow', empire, from: b, to: b, born: s.tick, lands: s.tick, targetId: b.id, by: { id: 0, empire }, damage: 200 });
  run(s, 1);
};

// ---- ages ----

test('advancing costs, takes its time, and brings the gift', () => {
  const s = young();
  me(s).food = 600;
  assert.equal(ask(s, 'advance', {}), null);
  refuses(s, 'advance', { gift: 2 }, 'Choose one of the two gifts');
  ok(order(s, 'advance', { gift: 0 }));
  assert.equal(me(s).food, 100);
  refuses(s, 'advance', { gift: 0 }, 'Your people are already on their way to the next age');
  const said = heard(s, 'age', AGES[1].ticks);
  assert.deepEqual([me(s).age, me(s).aging, said.length, said[0].age], [1, null, 1, 1]);
  run(s, 5);
  assert.equal(own(s, 'swordsman').length, 4);
  assert.deepEqual(me(s).arriving, []);
  refuses(s, 'advance', { gift: 0 }, 'Not enough food');
  me(s).age = 3;
  refuses(s, 'advance', { gift: 0 }, 'You have reached the last age');
});

test('an age makes everyone stronger, and the wounded stay as wounded', () => {
  const s = young();
  me(s).age = 1;
  const u = unit(s, 'swordsman', 0, 40, 40);
  u.hp = 75;
  ok(order(s, 'advance', { gift: 1 }));
  run(s, AGES[2].ticks + 2);
  assert.deepEqual([me(s).boosts.attack, me(s).boosts.health, me(s).boosts.building], [0.1, 0.1, 0.25]);
  near(u.hp, 82.5);
  near(keepOf(s).hp, 6250);
  near(unit(s, 'swordsman', 0, 42, 40).hp, 165);
  assert.equal(maxHp(s, keepOf(s, 1)), 5000);
});

test('whoever finds no room waits at the keep', () => {
  const s = young();
  Object.assign(me(s), { aging: { ticksLeft: 1, gift: 0 }, popUsed: 79 });
  run(s, 20);
  assert.deepEqual([own(s, 'swordsman').length, me(s).arriving[0].units], [1, { swordsman: 3 }]);
  me(s).popUsed = 70;
  run(s, 5);
  assert.deepEqual([own(s, 'swordsman').length, me(s).arriving.length, me(s).popUsed], [4, 0, 73]);
});

test('a keep that falls takes the coming age and the wagons with it', () => {
  const s = young();
  me(s).cardsReady = 1;
  ok(order(s, 'sendCard', { id: 'hands' }));
  ok(order(s, 'advance', { gift: 0 }));
  fall(s, keepOf(s));
  run(s, AGES[1].ticks + 10);
  assert.deepEqual([me(s).alive, me(s).age, me(s).aging, me(s).arriving, own(s, 'swordsman').length], [false, 0, null, [], 0]);
  refuses(s, 'advance', { gift: 0 }, 'Your empire has fallen');
});

test('buildings, soldiers and turrets wait for their age', () => {
  const s = young();
  const b = building(s, 'barracks', 0, 40, 40);
  const [v] = squad(s, 'villager', 0, 1, 50, 50);
  const tower = building(s, 'watchtower', 0, 44, 40);
  const place = { ids: [v.id], x: 52, y: 52 };
  refuses(s, 'build', { ...place, building: 'forge' }, 'You need the Banner age');
  refuses(s, 'build', { ...place, building: 'masons' }, 'You need the Banner age');
  refuses(s, 'build', { ...place, building: 'shrine' }, 'Only another race can build that');
  refuses(s, 'train', { buildingId: b.id, unit: 'mage' }, 'That cannot be trained here');
  refuses(s, 'train', { buildingId: b.id, unit: 'greatblade' }, 'You need the Bastion age');
  refuses(s, 'upgradeTower', { buildingId: tower.id, to: 'dragon' }, 'You need the Bastion age');
  assert.equal(ask(s, 'upgradeTower', { buildingId: tower.id, to: 'skewer' }), null);
  me(s).age = 1;
  assert.equal(ask(s, 'build', { ...place, building: 'forge' }), null);
});

test('barracks train every kind of soldier of every race', () => {
  for (let house = 0; house < 4; house++) {
    const s = young(house);
    me(s).age = 2;
    const b = building(s, 'barracks', 0, 25, 40);
    for (const type of trainsAt('barracks', house)) {
      ok(order(s, 'train', { buildingId: b.id, unit: type }));
      run(s, UNITS[type].trainTicks);
      assert.equal(own(s, type).length, 1, type);
    }
  }
});

// ---- experience and cards ----

test('experience comes with time, building and killing', () => {
  const s = young();
  run(s, 20 * TICKS);
  near(me(s).xp, 20 * XP.perSecond);
  const [v] = squad(s, 'villager', 0, 1, 40, 40);
  ok(order(s, 'build', { ids: [v.id], building: 'house', x: 41, y: 41 }));
  const before = me(s).xp;
  run(s, 200);
  near(me(s).xp - before, 100 * XP.built + 5, 0.6);
  const foe = unit(s, 'swordsman', 1, 60, 60);
  const now = me(s).xp;
  s.shots.push({ id: s.nextId++, type: 'arrow', empire: 0, from: foe, to: foe, born: s.tick, lands: s.tick, targetId: foe.id, by: { id: 0, empire: 0 }, damage: 999 });
  run(s, 1);
  near(me(s).xp - now, 100 * XP.killed, 0.51);
});

test('cards: earned, sent once, arrive later', () => {
  const s = young();
  refuses(s, 'sendCard', { id: 'food' }, 'You need more experience for a card');
  me(s).xp = XP.first - 0.1;
  assert.equal(heard(s, 'cardReady', TICKS + 1).length, 1);
  assert.deepEqual([me(s).cardsReady, xpNeeded(me(s))], [1, XP.first + XP.more]);
  refuses(s, 'sendCard', { id: 'nothing' }, 'There is no such card');
  refuses(s, 'sendCard', { id: 'silver' }, 'You need the Banner age');
  assert.equal(ask(s, 'sendCard', {}), null);
  const { food } = me(s);
  ok(order(s, 'sendCard', { id: 'food' }));
  assert.deepEqual([me(s).cardsReady, me(s).cards], [0, ['food']]);
  refuses(s, 'sendCard', { id: 'food' }, 'You have already sent for that');
  assert.equal(me(s).food, food);
  const [said] = heard(s, 'arrived', XP.wait);
  assert.deepEqual([me(s).food, said.card], [food + 400, 'food']);
});

test('after the last card experience stops', () => {
  const s = young();
  me(s).cards = CARDS[0].map((c) => c.id);
  run(s, 100);
  assert.deepEqual([me(s).xp, me(s).cardsReady], [0, 0]);
});

// ---- upgrades ----

test('study: paid, timed, in order, and every upgrade once', () => {
  const s = young();
  me(s).age = 1;
  const forge = building(s, 'forge', 0, 60, 60);
  const other = building(s, 'forge', 0, 66, 60);
  const b = { buildingId: forge.id };
  refuses(s, 'study', { ...b, id: 'axes' }, 'That cannot be studied here');
  refuses(s, 'study', { ...b, id: 'blades2' }, 'You need the Bastion age');
  me(s).age = 2;
  refuses(s, 'study', { ...b, id: 'blades2' }, 'Study Sharper Blades first');
  refuses(s, 'cancelStudy', b, 'Nothing is being studied');
  ok(order(s, 'study', { ...b, id: 'blades' }));
  assert.deepEqual([me(s).food, me(s).silver], [4800, 4850]);
  refuses(s, 'study', { ...b, id: 'plate' }, 'Something is already being studied here');
  refuses(s, 'study', { buildingId: other.id, id: 'blades' }, 'That is already being studied');
  ok(order(s, 'cancelStudy', b));
  assert.deepEqual([me(s).food, me(s).silver, forge.study], [5000, 5000, null]);
  ok(order(s, 'study', { ...b, id: 'blades' }));
  assert.equal(heard(s, 'studied', UPGRADE_TICKS)[0].upgrade, 'blades');
  assert.deepEqual([me(s).upgrades, me(s).boosts], [['blades'], { attack: 0.12 }]);
  refuses(s, 'study', { ...b, id: 'blades' }, 'You already know that');
  me(s).silver = 0;
  refuses(s, 'study', { ...b, id: 'plate' }, 'Not enough silver');
});

test('moving or pulling down a building pays its study back; losing it does not', () => {
  for (const how of ['relocate', 'demolish', 'raze']) {
    const s = young();
    const market = building(s, 'market', 0, 60, 60);
    const [v] = squad(s, 'villager', 0, 1, 58, 58);
    ok(order(s, 'study', { buildingId: market.id, id: 'axes' }));
    const { food } = me(s);
    if (how === 'raze') fall(s, market);
    else ok(order(s, how, { ids: [v.id], buildingId: market.id, x: 66, y: 60 }));
    assert.equal(me(s).food, food + (how === 'raze' ? 0 : UPGRADES.axes.cost.food), how);
    run(s, UPGRADE_TICKS + 50);
    assert.deepEqual(me(s).upgrades, []);
    const again = own(s, 'market')[0] ?? building(s, 'market', 0, 80, 60);
    run(s, 400);
    assert.equal(ask(s, 'study', { buildingId: again.id, id: 'axes' }), null, how);
  }
});

test('boosts speed up gathering, training and building', () => {
  const s = young();
  me(s).boosts = { wood: 0.2, gather: 0.1, train: 0.25, build: 1 };
  const [v, w] = squad(s, 'villager', 0, 2, 40, 40);
  ok(order(s, 'gather', { ids: [v.id], targetId: add(s, 'tree', 39, 41).id }));
  run(s, 199);
  near(me(s).wood, 5000 + 7.5 * 1.3);
  ok(order(s, 'build', { ids: [w.id], building: 'house', x: 42, y: 41 }));
  run(s, 99);
  assert.equal(own(s, 'house')[0].progress, 1);
  ok(order(s, 'train', { buildingId: keepOf(s).id, unit: 'villager' }));
  run(s, UNITS.villager.trainTicks / 1.25);
  assert.equal(own(s, 'villager').length, 3);
});

// ---- trade, posts, treasures, hunting ----

test('trade: worse each time, recovering slowly', () => {
  const s = young();
  refuses(s, 'trade', { sell: 'food', buy: 'wood' }, 'You need a finished Market');
  building(s, 'market', 0, 60, 60).progress = 0.5;
  assert.equal(ask(s, 'trade', { sell: 'food', buy: 'wood' }), 'You need a finished Market');
  building(s, 'market', 0, 66, 60);
  refuses(s, 'trade', { sell: 'food', buy: 'food' }, 'Choose two different goods');
  refuses(s, 'trade', { sell: 'xp', buy: 'food' }, 'Choose what to sell and what to buy');
  assert.equal(ask(s, 'trade', {}), null);
  s.tick = 1;
  ok(order(s, 'trade', { sell: 'food', buy: 'wood' }));
  assert.deepEqual([me(s).food, me(s).wood], [4900, 5070]);
  near(me(s).rates.food, 0.66);
  for (let i = 0; i < 20; i++) ok(order(s, 'trade', { sell: 'food', buy: 'wood' }));
  assert.equal(me(s).rates.food, TRADE.least);
  assert.equal(me(s).rates.wood, TRADE.start);
  run(s, 5 * TICKS);
  near(me(s).rates.food, TRADE.least + TRADE.back);
  me(s).food = 99;
  refuses(s, 'trade', { sell: 'food', buy: 'wood' }, 'Not enough food');
});

test('a post stands only on a way stone, and pays what its owner wants', () => {
  const s = young();
  s.stones = [{ id: 1, x: 60, y: 60 }, { id: 2, x: 70, y: 60 }];
  const [v] = squad(s, 'villager', 0, 1, 58, 58);
  const post = { ids: [v.id], building: 'post' };
  refuses(s, 'build', { ...post, x: 61, y: 60 }, 'That can only stand on a way stone');
  refuses(s, 'build', { ids: [v.id], building: 'house', x: 61, y: 61 }, 'Keep the way stone clear');
  ok(order(s, 'build', { ...post, x: 60, y: 60 }));
  refuses(s, 'build', { ...post, x: 60, y: 60 }, 'Another building is in the way');
  run(s, 450);
  const [b] = own(s, 'post');
  assert.deepEqual([b.progress, b.gives], [1, 'xp']);
  const before = me(s).xp;
  run(s, 10 * TICKS);
  near(me(s).xp - before, 10 * (POST.xp + XP.perSecond));
  refuses(s, 'postGives', { buildingId: b.id, gives: 'gold' }, 'A trading post cannot give that');
  refuses(s, 'postGives', { buildingId: keepOf(s).id, gives: 'food' }, 'Only a trading post can do that');
  ok(order(s, 'postGives', { buildingId: b.id, gives: 'food' }));
  const { food } = me(s);
  run(s, 10 * TICKS);
  near(me(s).food - food, 10 * POST.goods);
  refuses(s, 'relocate', { ids: [v.id], buildingId: b.id, x: 80, y: 60 }, 'That can only stand on a way stone');
  ok(order(s, 'relocate', { ids: [v.id], buildingId: b.id, x: 70, y: 60 }));
});

// ---- lodges, silverleaf, works ----

// A finished lodge of tribe 0 at (60, 60), a second village free, and a builder.
function village(tribe = 0) {
  const s = young();
  me(s).age = 1;
  s.villages = [{ id: 1, tribe, x: 60, y: 60 }, { id: 2, tribe: 1, x: 70, y: 60 }];
  const [v] = squad(s, 'villager', 0, 1, 58, 58);
  return { s, v, lodge: { ids: [v.id], building: 'lodge', x: 60, y: 60 } };
}

test('a lodge stands only at a village, and lends its boost while it stands', () => {
  const { s, v, lodge } = village();
  me(s).boosts.armour = 0.1;
  refuses(s, 'build', { ...lodge, x: 61 }, 'That can only stand at a village');
  refuses(s, 'build', { ...lodge, building: 'house', x: 62, y: 62 }, 'Keep the village clear');
  me(s).age = 0;
  refuses(s, 'build', lodge, 'You need the Banner age');
  me(s).age = 1;
  ok(order(s, 'build', lodge));
  assert.equal(me(s).boosts.armour, 0.1);
  const [event] = heard(s, 'allied', BUILDINGS.lodge.buildTicks + 60);
  assert.deepEqual(event, { type: 'allied', x: 61, y: 61, empire: 0, tribe: 0 });
  near(me(s).boosts.armour, 0.15, 1e-9);
  const [b] = own(s, 'lodge');
  assert.equal(whyNot(s, 1, { type: 'build', building: 'lodge', x: 60, y: 60 }), 'You need the Vigil age');
  s.empires[1].age = 1;
  assert.equal(whyNot(s, 1, { type: 'build', building: 'lodge', x: 60, y: 60 }), 'Another building is in the way');
  refuses(s, 'relocate', { ids: [v.id], buildingId: b.id, x: 70, y: 60 }, 'A lodge belongs to its village');
  fall(s, b);
  assert.equal(me(s).boosts.armour, 0.1);
});

test('allies take no room, so many come for each lodge, and they stay when it is lost', () => {
  const { s } = village();
  const b = building(s, 'lodge', 0, 60, 60);
  me(s).popCap = me(s).popUsed = 200;
  refuses(s, 'train', { buildingId: b.id, unit: 'crowfolk' }, 'That cannot be trained here');
  for (let k = 0; k < ALLIES.most; k++) {
    ok(order(s, 'train', { buildingId: b.id, unit: 'stonekin' }));
    if (k % 4 === 3) run(s, 4 * UNITS.stonekin.trainTicks);
  }
  assert.deepEqual([own(s, 'stonekin').length, me(s).popUsed], [ALLIES.most, 200]);
  refuses(s, 'train', { buildingId: b.id, unit: 'stonekin' }, 'No more than 8 of them come for each lodge');
  s.villages[1].tribe = 0;
  building(s, 'lodge', 0, 70, 60);
  assert.equal(ask(s, 'train', { buildingId: b.id, unit: 'stonekin' }), null);
  near(me(s).boosts.armour, 2 * TRIBES[0].boost.armour);
  fall(s, b);
  assert.equal(own(s, 'stonekin').length, ALLIES.most);
});

test('silverleaf is worked like a farm and gives silver', () => {
  const s = young();
  me(s).age = 1;
  const field = building(s, 'silverleaf', 0, 60, 60);
  assert.equal(s.blocked[61 * 128 + 61], 0);
  const vs = squad(s, 'villager', 0, 7, 58, 57);
  assert.deepEqual(why(order(s, 'gather', { ids: ids(vs), targetId: field.id })), ['A silverleaf only has room for 6']);
  run(s, 60);
  assert.equal(vs.filter((v) => v.x >= 60 && v.x <= 62 && v.y >= 60 && v.y <= 62).length, 6);
  const { silver } = me(s);
  run(s, 200);
  near(me(s).silver - silver, 60 * SILVERLEAF.rate);
});

test('works bring in what their owner asks for, and there are two at most', () => {
  const s = young();
  me(s).age = 3;
  const b = building(s, 'works', 0, 60, 60);
  const gain = (what) => { const before = me(s)[what]; run(s, 200); return me(s)[what] - before; };
  near(gain('food'), 10 * WORKS.goods);
  refuses(s, 'postGives', { buildingId: b.id, gives: 'xp' }, 'That cannot be made here');
  ok(order(s, 'postGives', { buildingId: b.id, gives: 'silver' }));
  near(gain('silver'), 10 * WORKS.goods);
  building(s, 'works', 0, 70, 60);
  assert.equal(ask(s, 'build', { building: 'works' }), 'You can have 2 of those at most');
});

test('a hero opens a treasure by standing there, at a price in blood', () => {
  const s = young();
  s.treasures = [{ id: 5, x: 60, y: 60, gives: { silver: 150 }, opening: 0 }];
  assert.equal(canPlace(s, 0, 'house', 60, 60), 'Open the treasure there first');
  unit(s, 'villager', 0, 60, 60);
  const hero = unit(s, 'hero', 0, 61, 61);
  run(s, 40);
  near(s.treasures[0].opening, 0.5);
  near(hero.hp, 550);
  const rival = unit(s, 'hero', 1, 59, 60);
  rival.hp = hero.hp = 1e6;
  run(s, 1);
  assert.equal(s.treasures[0].opening, 0);
  s.entities.delete(rival.id);
  Object.assign(hero, { hp: 20, foe: null });
  const [said] = heard(s, 'treasure', TREASURE.ticks + 1);
  assert.deepEqual([said.gives, me(s).silver, hero.hp, s.treasures], [{ silver: 150 }, 5150, 1, []]);
});

test('a hero hunts deer and nothing else, one after another, until someone strikes', () => {
  const s = young();
  const hero = unit(s, 'hero', 0, 60, 60);
  const deer = add(s, 'deer', 61, 61, 400);
  const next = add(s, 'deer', 63, 61, 400);
  refuses(s, 'gather', { ids: [hero.id], targetId: add(s, 'tree', 58, 58).id }, 'Your hero can only hunt deer');
  assert.equal(ask(s, 'gather', { ids: [hero.id], targetId: deer.id }), null);
  ok(order(s, 'gather', { ids: [hero.id], targetId: deer.id }));
  run(s, 199);
  near(me(s).food, 5030);
  const [v] = squad(s, 'villager', 0, 1, 62, 60);
  ok(order(s, 'gather', { ids: [v.id], targetId: deer.id }));
  deer.amount = 1;
  run(s, 40);
  assert.deepEqual([hero.order.targetId, v.order.targetId], [next.id, next.id]);
  run(s, 40);
  const foe = unit(s, 'swordsman', 1, Math.round(hero.x), Math.round(hero.y) - 1);
  run(s, 6); // until it is seen
  ok(order(s, 'attack', { ids: [foe.id], targetId: hero.id }, 1));
  run(s, 60);
  assert.notEqual(hero.order?.type, 'gather');
  assert.ok(foe.hp < UNITS.swordsman.hp || !s.entities.has(foe.id), 'fights back');
});

test('new deer wander in at random places, as many in every quarter, on open ground out of sight', () => {
  const herds = (seed) => {
    const s = createWorld(seed);
    const known = new Set(s.entities.keys());
    const found = [];
    for (let i = 0; i < HERDS.first + 2 * HERDS.every; i++) {
      step(s, []);
      for (const e of s.entities.values()) {
        if (e.type !== 'deer' || known.has(e.id)) continue;
        known.add(e.id);
        found.push(e);
        assert.equal(s.blocked[e.y * 128 + e.x], 1);
        assert.ok(s.empires.every((o) => s.sight[o.id][e.y * 128 + e.x] !== 2));
        const herd = [...s.entities.values()].filter((d) => d.type === 'deer' && Math.hypot(d.x - e.x, d.y - e.y) < 3).length;
        for (const [x, y] of [[2, 0], [-2, 0], [0, -1]]) assert.ok(herd > 1 || !s.blocked[(e.y + y) * 128 + e.x + x]);
      }
    }
    return found.map(({ x, y }) => ({ x, y }));
  };
  const [one, again, other] = [herds(4), herds(4), herds(5)];
  assert.deepEqual(one, again);
  assert.notDeepEqual(one, other);
  const quarters = [0, 0, 0, 0];
  for (const { x, y } of one) quarters[(x >= 64) + 2 * (y >= 64)]++;
  assert.ok(quarters[0] >= 2 && quarters.every((n) => n === quarters[0]), String(quarters));
});

// ---- how each race builds ----

test('streets: every house, wherever it stands, makes the workplaces faster', () => {
  const s = young(0);
  const b = building(s, 'barracks', 0, 60, 60);
  building(s, 'house', 0, 66, 60);
  building(s, 'house', 0, 100, 20);
  building(s, 'house', 1, 60, 64);
  building(s, 'house', 0, 56, 60).progress = 0.5;
  near(streetBonus(s, b), 2 * STREETS.bonus);
  for (let i = 0; i < 9; i++) building(s, 'house', 0, 40 + 2 * i, 57);
  near(streetBonus(s, b), STREETS.most * STREETS.bonus);
  assert.equal(streetBonus(s, keepOf(s)), 0);
  ok(order(s, 'train', { buildingId: b.id, unit: 'swordsman' }));
  run(s, Math.ceil(UNITS.swordsman.trainTicks / (1 + STREETS.most * STREETS.bonus)) - 1);
  assert.equal(own(s, 'swordsman').length, 1);
  assert.equal(streetBonus(young(2), building(young(2), 'barracks', 0, 60, 60)), 0);
});

test('every race may build anywhere, beside anything of its own', () => {
  for (const house of [0, 1, 2, 3]) {
    const s = young(house);
    for (const type of ['house', 'farm', 'barracks', 'market', 'wall']) assert.equal(canPlace(s, 0, type, 45, 45), null);
    building(s, 'house', 0, 43, 45);
    assert.equal(canPlace(s, 0, 'house', 45, 45), null);
  }
});

test('light: angels mend near any building of theirs, out of combat', () => {
  const s = young(1);
  const keep = keepOf(s);
  assert.deepEqual(lightsOf(s, 0), [{ x: keep.x + 1.5, y: keep.y + 1.5, r: LIGHT.keep }]);
  building(s, 'wall', 0, 80, 80);
  building(s, 'barracks', 0, 60, 60);
  assert.equal(lightsOf(s, 0).length, 2);
  const [close, far, hit] = [unit(s, 'swordsman', 0, 64, 61), unit(s, 'swordsman', 0, 80, 82), unit(s, 'swordsman', 0, 64, 63)];
  s.tick = 1000;
  for (const u of [close, far, hit]) u.hp = 50;
  hit.hurtAt = 1000;
  run(s, 2 * TICKS);
  assert.deepEqual([close.hp, far.hp, hit.hp], [50 + 2 * LIGHT.mend, 50, 50]);
  const [v] = squad(s, 'villager', 0, 1, 30, 28);
  ok(order(s, 'build', { ids: [v.id], building: 'house', x: 30, y: 30 }));
  assert.equal(me(s).wood, 4890);
  run(s, 300);
  assert.equal(me(s).popCap, 10 + LIGHT.housing);
});

test('growth: elves plant and go back to work; idle ones take up a grown farm', () => {
  const s = young(2);
  const [v, idler] = squad(s, 'villager', 0, 2, 40, 40);
  ok(order(s, 'gather', { ids: [v.id], targetId: add(s, 'berries', 39, 41, 1000).id }));
  const { order: job } = v;
  ok(order(s, 'build', { ids: [v.id], building: 'farm', x: 44, y: 44 }));
  assert.equal(v.order, job);
  const [b] = own(s, 'farm');
  let ticks = 0;
  while (b.progress < 1 && ticks < 1000) { run(s, 1); ticks++; }
  near(ticks, BUILDINGS.farm.buildTicks / GROWTH.alone, 2);
  assert.equal(v.order, job);
  assert.deepEqual([idler.order?.type, idler.order?.targetId], ['gather', b.id]);
});

test('growth: a planted wall, a helper, and a free walk elsewhere', () => {
  const s = young(2);
  const [v] = squad(s, 'villager', 0, 1, 40, 40);
  ok(order(s, 'buildWall', { ids: [v.id], tiles: [{ x: 60, y: 60 }, { x: 61, y: 60 }] }));
  run(s, 80);
  assert.deepEqual([own(s, 'wall').map((w) => w.progress), v.order], [[1, 1], null]);
  ok(order(s, 'build', { ids: [v.id], building: 'barracks', x: 42, y: 42 }));
  const [b] = own(s, 'barracks');
  ok(order(s, 'construct', { ids: [v.id], targetId: b.id }));
  run(s, 300);
  assert.equal(b.progress, 1);
  me(s).wood = 0;
  ok(order(s, 'relocate', { ids: [], buildingId: b.id, x: 50, y: 50 }));
  assert.deepEqual([me(s).wood, b.x, v.order], [0, 50, null]);
  run(s, 330);
  assert.equal(b.progress, 1);
  // A place nobody could walk to is still refused.
  for (let x = 88; x <= 94; x++) for (let y = 88; y <= 94; y++) if (Math.max(Math.abs(x - 91), Math.abs(y - 91)) === 3) s.blocked[y * 128 + x] = 1;
  me(s).wood = 500;
  assert.deepEqual(why(order(s, 'build', { ids: [v.id], building: 'house', x: 90, y: 90 })), ['There is no way to reach that']);
  assert.deepEqual(why(order(s, 'relocate', { ids: [], buildingId: b.id, x: 90, y: 90 })), ['There is no way to reach that']);
  assert.deepEqual([me(s).wood, own(s, 'house').length, b.x], [500, 0, 50]);
});

test('graves: every crypt digs up thralls while there is room', () => {
  const s = young(3);
  building(s, 'house', 0, 60, 60);
  building(s, 'house', 0, 62, 60); // side by side
  const said = heard(s, 'dug', GRAVES.every);
  assert.deepEqual([said.length, own(s, 'villager').length], [2, 2]);
  me(s).popUsed = me(s).popCap;
  run(s, GRAVES.every + 100);
  assert.equal(own(s, 'villager').length, 2);
  me(s).popUsed = 2;
  run(s, 1);
  assert.equal(own(s, 'villager').length, 4);
  for (let i = own(s, 'villager').length; i < GRAVES.most; i++) unit(s, 'villager', 0, 80 + (i % 10), 80 + Math.floor(i / 10));
  me(s).popUsed = 40;
  run(s, GRAVES.every + 10);
  assert.equal(own(s, 'villager').length, GRAVES.most);
});

// ---- all together ----

test('asking changes nothing, and the same orders give the same match', () => {
  const look = (s) => JSON.stringify([[...s.entities.values()], s.empires, s.treasures, s.stones]);
  const play = () => {
    const s = createWorld(5, 2);
    for (let t = 0; t < 1500; t++) {
      const orders = [];
      for (const e of s.empires) {
        if (t === 10) orders.push({ type: 'gather', empire: e.id, ids: own(s, 'hero', e.id).map((h) => h.id), targetId: [...s.entities.values()].find((r) => r.type === 'deer').id });
        if (t === 100) { e.food = 900; orders.push({ type: 'advance', empire: e.id, gift: e.id % 2 }); }
        if (t === 200) { e.cardsReady = 1; orders.push({ type: 'sendCard', empire: e.id, id: 'hands' }); }
      }
      assert.deepEqual(step(s, orders), []);
    }
    return s;
  };
  const s = play();
  assert.equal(look(s), look(play()));
  assert.ok(s.empires.every((e) => e.age === 1 && e.cards.length === 1));
  const before = look(s);
  for (const type of ['advance', 'sendCard', 'trade', 'study', 'cancelStudy', 'postGives']) ask(s, type, { buildingId: keepOf(s).id });
  assert.equal(look(s), before);
});

test('a late game of four empires is quick', () => {
  const s = arena(0);
  s.empires.forEach((_, i) => {
    const { x, y } = s.map.starts[i];
    const put = (type, dx, dy) => building(s, type, i, x + dx, y + dy);
    for (let k = 0; k < 8; k++) put('house', -14 + k * 3, -14);
    for (const [k, type] of ['barracks', 'forge', 'market', 'barracks', 'farm', 'farm'].entries()) put(type, -14 + k * 4, -10);
    for (let k = 0; k < 26; k++) put('wall', -14 + k, 14);
    const vs = Array.from({ length: 100 }, (_, k) => unit(s, 'villager', i, x - 10 + (k % 20), y + 5 + Math.floor(k / 20)));
    for (let k = 0; k < 100; k++) unit(s, 'swordsman', i, x - 10 + (k % 20), y + 8 + Math.floor(k / 20));
    for (let k = 0; k < 60; k++) add(s, 'tree', x - 12 + (k % 24), y - 18 + Math.floor(k / 24));
    order(s, 'gather', { ids: ids(vs), targetId: [...s.entities.values()].at(-1).id }, i);
  });
  run(s, 300);
  let ms = Infinity; // the best of several, so a busy machine does not fail it
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    run(s, 200);
    ms = Math.min(ms, (performance.now() - t) / 200);
  }
  console.log(`late game ${ms.toFixed(2)} ms`);
  assert.ok(ms < 1.5, `${ms} ms`);
});
