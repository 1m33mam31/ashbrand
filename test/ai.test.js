import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { addUnit } from '../src/sim/economy.js';
import { canSee } from '../src/sim/sight.js';
import { HOUSES, TICKS, TRIBES, TURRETS } from '../src/sim/data.js';
import { think } from '../src/sim/ai.js';

const MINUTE = 60 * TICKS;
const RIVALS = [1, 2, 3];
const ALL = [0, 1, 2, 3];
const own = (s, empire, type) => [...s.entities.values()].filter((e) => e.empire === empire && (!type || e.type === type));
const soldiers = (s, empire) => own(s, empire).filter((e) => e.kind === 'unit' && e.type !== 'villager' && e.type !== 'hero');
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Plays on until the time given; `watch` sees every tick.
function play(s, minutes, led = RIVALS, watch = () => {}) {
  while (s.tick < minutes * MINUTE && s.winner === null) {
    const commands = led.flatMap((id) => think(s, id));
    watch(commands, step(s, commands));
  }
  return s;
}

test('rivals move and work within 5 seconds', () => {
  const s = createWorld(3);
  const before = new Map([...s.entities.values()].filter((e) => e.kind === 'unit').map((u) => [u.id, { x: u.x, y: u.y }]));
  play(s, 5 / 60);
  for (const id of RIVALS) {
    for (const u of own(s, id, 'villager')) assert.ok(u.order, 'a villager stands idle');
    assert.ok(own(s, id).filter((u) => before.has(u.id) && gap(u, before.get(u.id)) > 1).length >= 5, 'the town stands still');
    assert.notEqual(own(s, id, 'keep')[0].queue.length, 0);
  }
  assert.ok(own(s, 1, 'hero').every((h) => gap(h, before.get(h.id)) > 3 && s.entities.get(h.order.targetId).type === 'deer'), 'the hero does not hunt');
});

test('towns grow on time, and nobody idles for 10 seconds', () => {
  for (const seed of [1, 2, 5]) {
    const s = createWorld(seed);
    const idle = new Map();
    const watch = () => {
      if (s.tick % 10) return;
      for (const id of RIVALS) for (const u of own(s, id, 'villager')) {
        if (u.order) idle.delete(u.id);
        else idle.set(u.id, (idle.get(u.id) ?? 0) + 10);
        assert.ok((idle.get(u.id) ?? 0) <= 10 * TICKS, `villager ${u.id} idles at ${s.tick}`);
      }
    };
    const villagers = (least) => { for (const id of RIVALS) assert.ok(own(s, id, 'villager').length >= least, `${own(s, id, 'villager').length} villagers at ${s.tick / MINUTE}`); };
    play(s, 2, RIVALS, watch);
    villagers(11);
    play(s, 2.75, RIVALS, watch);
    for (const id of RIVALS) assert.ok(own(s, id, 'barracks').some((b) => b.progress >= 1), 'no barracks');
    play(s, 4, RIVALS, watch);
    for (const id of RIVALS) assert.ok(soldiers(s, id).length >= 1, 'no soldiers');
    play(s, 5, RIVALS, watch);
    villagers(20);
    play(s, 8, RIVALS, watch);
    villagers(24);
    for (const id of RIVALS) assert.ok(s.empires[id].popUsed >= 36, `${s.empires[id].popUsed} people at 8 minutes`);
  }
});

test('nobody strikes a player who does nothing before 5:30, then only a few come, and they last 10 minutes', () => {
  for (const seed of [1, 4, 9]) {
    const s = createWorld(seed);
    play(s, 5.5);
    for (const e of own(s, 0)) assert.ok(!(e.hurtAt > 0), `${e.type} was struck`);
    let most = 0;
    play(s, 7, RIVALS, () => { most = Math.max(most, own(s, 1).concat(own(s, 2), own(s, 3)).filter((u) => u.kind === 'unit' && gap(u, s.map.starts[0]) < 18).length); });
    assert.ok(most <= 6, `${most} came`);
    play(s, 10);
    assert.ok(s.empires[0].alive, `gone at ${s.tick / MINUTE}`);
  }
});

test('the town defends itself', () => {
  const s = play(createWorld(2), 6);
  const at = s.map.starts[1];
  const raiders = [0, 1, 2].map((i) => addUnit(s, 'swordsman', 0, at.x - 9, at.y + 7 + i));
  play(s, 7);
  assert.ok(raiders.every((u) => !s.entities.has(u.id)), 'raiders live on');
  assert.ok(own(s, 1, 'villager').length >= 20);
});

test('villagers take shelter from a raid, and all come out again', () => {
  const s = play(createWorld(2), 6);
  const at = own(s, 1, 'villager')[0];
  for (let i = 0; i < 8; i++) addUnit(s, 'swordsman', 0, Math.round(at.x) + 5 + (i % 2), Math.round(at.y) + (i >> 1));
  const since = new Map();
  let hid = 0;
  play(s, 11, RIVALS, () => {
    for (const e of s.events) if (e.type === 'sheltered' && e.empire === 1) hid++;
    const now = new Set(own(s, 1).flatMap((b) => (b.inside ?? []).map((u) => u.id)));
    for (const id of since.keys()) if (!now.has(id)) since.delete(id);
    for (const id of now) {
      if (!since.has(id)) since.set(id, s.tick);
      assert.ok(s.tick - since.get(id) < 2.5 * MINUTE, 'left inside');
    }
  });
  assert.ok(hid > 0, 'nobody hid');
});

test('spearmen are called up against riders and not otherwise', () => {
  const calls = (kinds) => {
    const s = play(createWorld(4), 7);
    for (let i = 0; i < 40; i++) {
      s.empires[1].food = s.empires[1].wood = s.empires[1].silver = 2000;
      s.ai[1].seen = { 0: { power: 20, kinds, tick: s.tick } };
      for (let j = 0; j < 20; j++) {
        const commands = think(s, 1);
        if (commands.some((c) => c.type === 'train' && c.unit === 'spearman')) return true;
        step(s, commands);
      }
    }
    return false;
  };
  assert.ok(calls({ cavalry: 20 }));
  assert.ok(!calls({ archer: 20 }));
});

test('each hero uses their ability when it helps', () => {
  for (const house of ALL) {
    const s = play(createWorld(6, house), 3, []);
    const at = own(s, 0, 'hero')[0];
    s.empires[0].popCap = 30;
    for (let i = 0; i < 4; i++) {
      addUnit(s, HOUSES[house].troop, 0, at.x + 3 + (i % 2), at.y + 4 + (i >> 1));
      addUnit(s, 'swordsman', 1, at.x + (i % 2), at.y + 1 + (i >> 1));
    }
    let used = false;
    play(s, 3.4, [0], (commands) => { used ||= commands.some((c) => c.type === 'ability'); });
    assert.ok(used, HOUSES[house].captain);
  }
});

test('hidden enemies change nothing', () => {
  const s = createWorld(5);
  for (const minutes of [2, 5, 8, 11, 14]) {
    play(s, minutes, ALL);
    if (s.winner !== null) break;
    for (const id of ALL) {
      const real = structuredClone(s);
      const other = structuredClone(s);
      real.ai[id].next = other.ai[id].next = 0;
      for (const e of [...other.entities.values()]) if (e.kind !== 'resource' && !canSee(other, id, e)) other.entities.delete(e.id);
      for (const e of other.entities.values()) if (e.kind === 'resource' && !canSee(other, id, e)) e.amount = 1;
      assert.deepEqual(think(other, id), think(real, id));
    }
  }
});

test('the same seed gives the same match', () => {
  const summary = () => {
    const s = play(createWorld(8), 9, ALL);
    return JSON.stringify([s.empires, s.ai, [...s.entities.values()]]);
  };
  assert.equal(summary(), summary());
});

test('whole matches end with a winner, cleanly and quickly', () => {
  const grown = HOUSES.map(() => []); // when each race reached the third age
  const used = new Set(); // everything trained, built and marched in, over all matches
  let most = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = createWorld(seed, seed % 4);
    const done = ALL.map(() => ({ ages: [], cards: 0, studies: 0, posts: 0, healers: 0, treasures: 0 }));
    let refusals = 0;
    let time = 0;
    let slow = 0;
    const built = new Set();
    while (s.winner === null && s.tick < 60 * MINUTE) {
      const commands = [];
      const start = performance.now();
      for (const id of ALL) commands.push(...think(s, id));
      const spent = performance.now() - start;
      time += spent;
      if (spent > 8) slow++;
      for (const c of commands) {
        if (c.type === 'upgradeTower') built.add(c.to);
        if (c.type === 'build') built.add(c.building);
        if (c.formation) used.add(c.formation);
        if (c.type === 'shelter' || c.type === 'leave') used.add(c.type);
      }
      refusals += step(s, commands).length;
      for (const e of s.events) {
        if (e.type === 'trained') used.add(e.unit);
        const d = done[e.empire];
        if (e.type === 'age') d.ages.push(s.tick / MINUTE);
        else if (e.type === 'arrived') d.cards++;
        else if (e.type === 'studied') d.studies++;
        else if (e.type === 'treasure') d.treasures++;
        else if (e.type === 'trained' && e.unit === 'healer') d.healers++;
      }
      if (s.tick % 200 === 0) for (const b of s.entities.values()) if (b.type === 'post' && b.progress >= 1) done[b.empire].posts++;
      for (const e of s.empires) most = Math.max(most, e.popUsed);
      for (const e of s.empires) assert.ok(e.food >= 0 && e.wood >= 0 && e.silver >= 0);
      if (s.tick < 15 * MINUTE) {
        const targets = s.ai.flatMap((mem, id) => (mem.war && s.empires[id].alive ? mem.war.target : []));
        assert.equal(new Set(targets).size, targets.length, `seed ${seed}: two rivals attack one empire at ${s.tick / MINUTE}`);
      }
    }
    s.empires.forEach(({ house }, id) => {
      const { ages, ...rest } = done[id];
      const who = `seed ${seed}, ${HOUSES[house].race}`;
      assert.ok(ages[0] > 3.5 && ages[0] < 6.5, `${who}: second age at ${ages[0]}`);
      if (ages.length > 1) grown[house].push(ages[1]);
      for (const [what, count] of Object.entries(rest)) assert.ok(count > 0, `${who}: no ${what}`);
    });
    const minutes = s.tick / MINUTE;
    assert.notEqual(s.winner, null, `seed ${seed} has no winner`);
    assert.ok(minutes > 10, `seed ${seed} was over after ${minutes}`);
    assert.ok(refusals / minutes < 4, `seed ${seed}: ${refusals} refusals in ${minutes} minutes`);
    assert.ok(time / s.tick < 1, `${time / s.tick} ms a tick`);
    assert.ok(slow < s.tick / 500, `${slow} slow ticks`); // the machine itself hiccups now and then
    for (const { special } of HOUSES) assert.ok(built.has(special), `${special} never built`);
    for (const b of built) used.add(b);
  }
  for (const what of [...TURRETS, ...HOUSES.map((h) => h.elite), ...TRIBES.map((t) => t.unit), 'spearman', 'catapult', 'lodge', 'silverleaf', 'works', 'line', 'wedge', 'spread', 'shelter', 'leave'])
    assert.ok(used.has(what), `${what} never used`);
  assert.ok(most > 150, `${most} people at most`);
  grown.forEach((times, house) => assert.ok(times.length >= 3 && Math.min(...times) < 13, `${HOUSES[house].race}: third age at ${times}`));
});
