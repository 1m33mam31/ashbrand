import test from 'node:test';
import assert from 'node:assert/strict';
import { TICKS, UNITS } from '../src/sim/data.js';
import { SHAPES } from '../src/sim/path.js';
import { step } from '../src/sim/world.js';
import { arena, building, ids, ok, order, run, squad, unit } from './arena.js';

const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const goalsOf = (us) => us.map(({ order, x, y }) => (order ? { x: order.x, y: order.y } : { x, y })); // the tail of a long column may stand in its place already
const isApart = (goals) => new Set(goals.map((g) => `${g.x},${g.y}`)).size === goals.length;
const army = (s) => [['archer', 9], ['swordsman', 14], ['healer', 3], ['cavalry', 4], ['ram', 1], ['catapult', 1], ['spearman', 4]]
  .flatMap(([type, count], k) => squad(s, type, 0, count, 40, 52 + k * 3, 9));
const of = (us, ...types) => us.filter((u) => types.includes(u.type));
const send = (s, us, formation, x = 80, y = 60, type = 'move') => { ok(order(s, type, { ids: ids(us), x, y, formation })); return us; };
const mean = (us, axis) => us.reduce((sum, u) => sum + u.order[axis], 0) / us.length;
const untilThere = (s, us) => { for (let i = 0; i < 1500 && us.some((u) => u.order); i++) run(s, 1); };

test('a line: ranks across the march, twelve wide at most, the front first and those who need cover last', () => {
  const s = arena();
  const us = squad(s, 'swordsman', 0, 24, 40, 59, 8); // marching due east, as the middle is level with the goal
  send(s, us, 'line', 80, 60);
  const ranks = new Map();
  for (const { x } of goalsOf(us)) ranks.set(x, (ranks.get(x) ?? 0) + 1);
  assert.deepEqual([...ranks.values()].sort(), [12, 12]);

  const t = arena();
  const all = send(t, army(t), 'line');
  assert.ok(isApart(goalsOf(all)));
  const [hands, shooters, covered] = [of(all, 'swordsman', 'spearman', 'cavalry'), of(all, 'archer'), of(all, 'healer', 'ram', 'catapult')].map((us2) => us2.map((u) => u.order.x));
  assert.ok(Math.min(...hands) > Math.max(...shooters) - 3 && mean(of(all, 'swordsman'), 'x') > mean(of(all, 'archer'), 'x') + 2);
  assert.ok(mean(of(all, 'archer'), 'x') > covered.reduce((a, b) => a + b) / covered.length + 1);
});

test('a wedge points the way they march, with the toughest and the riders at the point', () => {
  for (const [x, y] of [[80, 60], [40, 100], [66, 86]]) {
    const s = arena();
    const us = [...squad(s, 'swordsman', 0, 20, 38, 58, 5), ...squad(s, 'cavalry', 0, 4, 38, 63), ...squad(s, 'archer', 0, 12, 38, 65)];
    const hero = unit(s, 'hero', 0, 37, 57);
    us.push(hero);
    const from = { x: us.reduce((a, u) => a + u.x, 0) / us.length, y: us.reduce((a, u) => a + u.y, 0) / us.length };
    send(s, us, 'wedge', x, y);
    const far = Math.hypot(x - from.x, y - from.y);
    const ahead = (u) => ((u.order.x - x) * (x - from.x) + (u.order.y - y) * (y - from.y)) / far;
    const aside = (u) => Math.abs((u.order.x - x) * (y - from.y) - (u.order.y - y) * (x - from.x)) / far;
    assert.ok(isApart(goalsOf(us)));
    assert.equal([...us].sort((a, b) => ahead(b) - ahead(a))[0], hero);
    const line = [...us].sort((a, b) => ahead(b) - ahead(a));
    const wide = (part) => Math.max(...part.map(aside));
    assert.ok(wide(line.slice(0, 6)) < wide(line.slice(-14)) - 1, `${wide(line.slice(0, 6))} ${wide(line.slice(-14))}`);
    const least = (type) => of(us, type).reduce((sum, u) => sum + ahead(u), 0) / of(us, type).length;
    assert.ok(least('cavalry') > least('swordsman') && least('swordsman') > least('archer'));
  }
});

test('spread: everyone two to three tiles from the next', () => {
  const s = arena();
  const goals = goalsOf(send(s, army(s), 'spread'));
  for (const g of goals) {
    const gap = Math.min(...goals.filter((o) => o !== g).map((o) => near(o, g)));
    assert.ok(gap >= 2 && gap <= 3, `${gap}`);
  }
});

test('a formed group keeps the pace of its slowest, until the next order', () => {
  const s = arena();
  const [horse, foot] = [unit(s, 'cavalry', 0, 40, 60), unit(s, 'healer', 0, 40, 63)];
  for (const type of ['move', 'attackMove']) {
    send(s, [horse, foot], 'line', 100, 60, type);
    assert.equal(horse.pace, UNITS.healer.speed);
    const { x } = horse;
    run(s, TICKS);
    assert.ok(Math.abs(horse.x - x - UNITS.healer.speed) < 0.4, `${type} ${horse.x - x}`);
  }
  send(s, [horse], undefined, 100, 60);
  assert.equal(horse.pace, null);
  const { x } = horse;
  run(s, TICKS);
  assert.ok(horse.x - x > UNITS.cavalry.speed - 0.4);
});

test('they arrive in their places, and fight on the way when told to', () => {
  for (const formation of SHAPES) {
    const s = arena();
    const us = send(s, army(s), formation);
    const goals = goalsOf(us);
    untilThere(s, us);
    assert.deepEqual(us.map(({ x, y }) => ({ x, y })), goals);
  }
  const s = arena();
  const us = send(s, squad(s, 'swordsman', 0, 12, 45, 58, 4), 'line', 90, 60, 'attackMove');
  const foes = squad(s, 'archer', 1, 4, 66, 60);
  run(s, 30 * TICKS);
  assert.ok(foes.every((u) => !s.entities.has(u.id)));
  assert.ok(us.filter((u) => near(u, { x: 90, y: 60 }) < 9).length >= 8);
});

test('where there is no room they close up, on tiles they can reach', () => {
  const s = arena();
  // A walled yard of 9 by 9 with one way in, and a gate of somebody else.
  for (let k = 0; k < 11; k++) for (const [x, y] of [[75 + k, 55], [75 + k, 65], [75, 55 + k], [85, 55 + k]]) if (!s.blocked[y * 128 + x] && !(x === 75 && y === 60)) building(s, 'wall', 1, x, y);
  for (const formation of SHAPES) {
    const us = squad(s, 'swordsman', 0, 40, 50, 55, 8);
    const goals = goalsOf(send(s, us, formation));
    assert.ok(isApart(goals), formation);
    for (const g of goals) assert.ok(!s.blocked[g.y * 128 + g.x] && near(g, { x: 80, y: 60 }) < (formation === 'spread' || formation === 'column' ? 20 : 14) && g.x < 85, `${formation} ${g.x},${g.y}`);
    for (const u of us) s.entities.delete(u.id);
  }
});

test('one alone, a corner of the map and a full yard are no trouble', () => {
  for (const formation of SHAPES) {
    const s = arena();
    const one = unit(s, 'swordsman', 0, 50, 50);
    send(s, [one], formation, 60, 60);
    assert.deepEqual([one.order.x, one.order.y], [60, 60]);
    const us = squad(s, 'archer', 0, 30, 10, 60, 6);
    const goals = goalsOf(send(s, us, formation, 0, 127));
    assert.ok(isApart(goals) && goals.every((g) => g.x >= 0 && g.y <= 127));
    send(s, us, formation, Math.round(us[0].x), Math.round(us[0].y)); // no way to march
    assert.ok(isApart(goalsOf(us.filter((u) => u.order))));
  }
});

test('group, nothing and nonsense are all the loose group of old', () => {
  const look = (formation) => {
    const s = arena();
    const us = army(s);
    step(s, [{ type: 'attackMove', empire: 0, ids: ids(us), x: 80, y: 60, formation }]);
    run(s, 100);
    return JSON.stringify([...s.entities.values()]);
  };
  const plain = look(undefined);
  for (const formation of ['group', 'circle', null, 7, {}, 'constructor']) assert.equal(look(formation), plain);
  assert.notEqual(look('line'), plain);
});

// Everyone's place as seen by the group: `on` ahead of the goal, `side` across, for a march that way.
function seen(s, us, formation, [dx, dy]) {
  const [x, y] = [64 + dx, 60 + dy];
  const from = { x: us.reduce((a, u) => a + u.x, 0) / us.length, y: us.reduce((a, u) => a + u.y, 0) / us.length };
  send(s, us, formation, x, y);
  assert.ok(isApart(goalsOf(us)), formation);
  const far = Math.hypot(x - from.x, y - from.y);
  const [ax, ay] = [(x - from.x) / far, (y - from.y) / far];
  return goalsOf(us).map((g, i) => ({ type: us[i].type, on: (g.x - x) * ax + (g.y - y) * ay, side: (g.y - y) * ax - (g.x - x) * ay }));
}
const WAYS = [[30, 0], [0, 28], [-28, 0], [22, 22], [-26, 11], [10, -26]];
const crowd = (s, kinds) => kinds.flatMap(([type, count], k) => squad(s, type, 0, count, 59, 56 + k * 3, 10));
const MIXED = [['archer', 12], ['swordsman', 20], ['healer', 3], ['cavalry', 6], ['ram', 1], ['catapult', 1]];
const only = (places, ...types) => places.filter((p) => types.includes(p.type));
const middle = (places, what) => places.reduce((sum, p) => sum + p[what], 0) / places.length;
const range = (places, what) => Math.max(...places.map((p) => p[what])) - Math.min(...places.map((p) => p[what]));

test('a column: three abreast and long, fighters first, a few of them last', () => {
  for (const way of WAYS) {
    const s = arena();
    const all = seen(s, crowd(s, [['archer', 9], ['swordsman', 18], ['healer', 3]]), 'column', way);
    assert.ok(range(all, 'side') <= 4 && range(all, 'on') >= 8, `${way}: ${range(all, 'side')} by ${range(all, 'on')}`);
    const line = [...all].sort((a, b) => b.on - a.on);
    assert.ok(line.slice(0, 9).every((p) => p.type === 'swordsman'), `${way}`);
    assert.equal(line.at(-1).type, 'swordsman');
    assert.ok(middle(only(all, 'archer'), 'on') > middle(only(all, 'healer'), 'on'));
  }
  const s = arena();
  const riders = seen(s, crowd(s, [['cavalry', 12]]), 'column', [30, 0]);
  assert.equal(new Set(riders.map((p) => Math.round(p.side))).size, 2);
});

test('a square: fighters on all four sides, shooters inside, those who need cover in the middle', () => {
  for (const kinds of [MIXED, [['swordsman', 30], ['archer', 40], ['healer', 5]], [['swordsman', 16], ['archer', 4]]]) for (const way of WAYS) {
    const s = arena();
    const all = seen(s, crowd(s, kinds), 'square', way);
    const hands = only(all, 'swordsman', 'cavalry');
    const within = all.filter((p) => !hands.includes(p));
    for (const p of within) for (const [what, sign] of [['on', 1], ['on', -1], ['side', 1], ['side', -1]])
      assert.ok(hands.some((h) => h[what] * sign > p[what] * sign), `${way}: a ${p.type} is not covered`);
    const out = (p) => Math.max(Math.abs(p.on), Math.abs(p.side));
    const edge = Math.max(...within.map(out));
    for (const h of hands) assert.ok(out(h) > edge - 1.2, `${way}: ${out(h)} inside ${edge}`);
    for (const side of [(h) => h.on, (h) => -h.on, (h) => h.side, (h) => -h.side]) assert.ok(hands.filter((h) => side(h) > edge - 0.5).length >= 3, `${way}`);
    const mean = (list) => list.reduce((sum, p) => sum + Math.hypot(p.on, p.side), 0) / list.length;
    const covered = only(all, 'healer', 'ram', 'catapult');
    if (covered.length) assert.ok(mean(covered) < mean(only(all, 'archer')));
  }
});

test('a crescent: horns of riders reach forward, foot along the curve, shooters behind its middle', () => {
  for (const way of WAYS) {
    const s = arena();
    const all = seen(s, crowd(s, MIXED), 'crescent', way);
    const [foot, riders, shooters, covered] = [['swordsman'], ['cavalry'], ['archer'], ['healer', 'ram', 'catapult']].map((types) => only(all, ...types));
    assert.equal(riders.filter((p) => p.side > 0).length, 3);
    assert.ok(Math.min(...riders.map((p) => Math.abs(p.side))) > Math.max(...shooters.map((p) => Math.abs(p.side))) - 1.5, `${way}`);
    assert.ok(middle(riders, 'on') > middle(foot, 'on') + 2, `${way}`);
    const centre = foot.filter((p) => Math.abs(p.side) < 3);
    assert.ok(middle(riders, 'on') > middle(centre, 'on') + 3 && Math.min(...centre.map((p) => p.on)) > Math.max(...shooters.map((p) => p.on)), `${way}`);
    assert.ok(middle(shooters, 'on') > middle(covered, 'on') + 1, `${way}`);
  }
});

test('the newer shapes take any mix: one kind only, no fighters, a pair', () => {
  for (const formation of ['column', 'square', 'crescent'])
    for (const kinds of [[['archer', 14]], [['healer', 2]], [['cavalry', 9]], [['villager', 7], ['ram', 2]], [['swordsman', 2]], [['swordsman', 70], ['archer', 60]], [['hero', 1], ['archer', 1]]]) {
      const s = arena();
      const all = seen(s, crowd(s, kinds), formation, [22, 22]);
      assert.ok(all.every((p) => Number.isFinite(p.on) && Math.hypot(p.on, p.side) < 32), `${formation} ${kinds}`);
    }
});

test('800 people sent out in formation: quick, and the same every time', (t) => {
  for (const formation of SHAPES) {
    const once = () => {
      const s = arena();
      const all = [0, 1, 2, 3].map((e) => [['swordsman', 80], ['archer', 60], ['cavalry', 40], ['healer', 20]].flatMap(([type, count], k) => squad(s, type, e, count, 30 + (e % 2) * 40, (e > 1 ? 72 : 32) + k * 5, 20)));
      const orders = all.map((us, e) => ({ type: 'move', empire: e, ids: ids(us), x: 64, y: 40 + e * 16, formation }));
      const start = performance.now();
      step(s, orders);
      const sending = performance.now() - start;
      run(s, 100);
      return { sending, marching: (performance.now() - start - sending) / 100, look: JSON.stringify([...s.entities.values()]) };
    };
    const runs = [once(), once(), once()];
    assert.equal(runs[0].look, runs[1].look);
    const [sending, marching] = ['sending', 'marching'].map((what) => Math.min(...runs.map((r) => r[what])));
    t.diagnostic(`${formation}: four orders ${sending.toFixed(1)} ms, then ${marching.toFixed(2)} ms a tick`);
    assert.ok(marching < 10 && sending < 250, `${formation} ${sending} ${marching}`);
  }
});
