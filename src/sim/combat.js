import { BUILDINGS, HOUSES, RECOVER_COST, RUBBLE_TICKS, SHELTER, TICKS, UNITS, boostOf } from './data.js';
import { SHAPES, apart, findPath, isClosed, isField, isLarge, landOf, passOf, searched, sendTo, sizeOf, tileOf, tilesAt } from './path.js';
import { addUnit, maxHp, pay, putAside, removeBuilding, shortOf, takeUp } from './economy.js';

const NOTICE = 8; // tiles at which soldiers go for an enemy by themselves
const LEASH = 12; // tiles they follow one from their post
const LOOK_EVERY = 10; // ticks between looks around
const STEP_EVERY = 8; // ticks between new paths to a moving enemy
const SEARCH_BUDGET = 5000; // tiles searched for paths per tick, after which the rest wait for the next tick
const CELL = 8; // tiles; units are sorted into squares this wide
const SHUN_TICKS = 3 * TICKS; // how long a building with no room beside it is left to others
const HAND = 2; // up to this range it is hand to hand
const BUILDING_ARMOUR = 0.15; // part of the damage that gets through to a building, except from rams and catapults
const TOWER_ON_RAM = 0.25;
const FLEE_TICKS = 5 * TICKS; // a villager goes back to work this long after the last blow
const SAFE_AT_KEEP = 7; // villagers this near their keep fight instead of running
const DOWN_TICKS = 5 * TICKS; // a fallen hero cannot be helped up sooner
const AUTO = { every: 5, near: 7, reach: 3, recent: 1.5 * TICKS }; // ticks between looks, tiles to a fight, tiles for Red Hour, ticks since a blow
const HELP = { reach: 1.6, danger: 6 }; // tiles: how near a friend must be, and how near no enemy soldier
const ALARM = { ticks: 10 * TICKS, range: 15 };
const SHOT_SPEED = { arrow: 14, bolt: 24, ball: 12, swarm: 9, spark: 11 }; // tiles per second
const CONVERTS = 3;
const BLOOD_HEAL = 80;
const BURN_EVERY = 10;
const AURA_EVERY = 5; // ticks between looks at who is near a bell, halo or totem
const DIRECT = 0.7; // tiles from where a catapult's ball lands that take all of it

const isOn = (state, until) => until > state.tick;
const isMachine = (u) => u.type === 'ram' || u.type === 'catapult';
const isSoldier = (u) => u.kind === 'unit' && u.type !== 'villager' && u.type !== 'hero' && !isMachine(u);
const distance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
const middleOf = (e) => ({ x: e.x + (sizeOf(e) - 1) / 2, y: e.y + (sizeOf(e) - 1) / 2 });
// Tiles from a place to a unit, or to the nearest part of a building.
function gapTo({ x, y }, e) {
  const wide = sizeOf(e) - 1;
  const dx = Math.max(e.x - x, 0, x - e.x - wide);
  const dy = Math.max(e.y - y, 0, y - e.y - wide);
  return Math.sqrt(dx * dx + dy * dy);
}
function direction(from, to) {
  const gap = distance(from, to);
  return gap ? { x: (to.x - from.x) / gap, y: (to.y - from.y) / gap } : { x: 0, y: 1 };
}

// Damage of one blow by a type of unit on a type of unit or building, before any protection.
export function damageOf(attacker, target) {
  const { damage, strong, extra = 2 } = UNITS[attacker];
  const isBuilding = !UNITS[target];
  const counts = isBuilding ? 'building' : UNITS[target].counts ?? target;
  return damage * (strong.includes(counts) ? extra : 1) * (isBuilding && !isMachine({ type: attacker }) ? BUILDING_ARMOUR : 1);
}

// Whoever is right behind a friend who is also on the move drops back a little, so that nobody walks inside another.
function isTooClose(now, u) {
  if (u.type === 'villager' || !u.path.length) return false;
  const room = isLarge(u) ? 1.1 : 0.8;
  return unitsNear(now, u, room, (e) => {
    if (e === u || e.empire !== u.empire || !e.path.length || e.type === 'villager') return false;
    const ahead = (e.x - u.x) * u.facing.x + (e.y - u.y) * u.facing.y;
    return ahead > 0.05 || (ahead > -0.05 && e.id < u.id);
  }, 1).length > 0;
}

// Whether a healer has got ahead of the soldiers it marches with; then it lets them pass.
function leads(now, u) {
  const friends = unitsNear(now, u, 6, (e) => e.empire === u.empire && e.type !== 'healer' && e.order?.type === 'attackMove');
  return friends.length > 0 && !friends.some((e) => (e.x - u.x) * u.facing.x + (e.y - u.y) * u.facing.y > 1.5);
}

export function speedOf(state, now, u) {
  const { rooted, hunt, slowed, choked } = u.buffs;
  if (isOn(state, rooted)) return 0;
  const { speed } = UNITS[u.type];
  const isAdvancing = u.order?.type === 'attackMove';
  const isMarching = u.pace && !u.foe && (isAdvancing || u.order?.type === 'move');
  const slow = Math.max(isOn(state, slowed) ? BUILDINGS.bell.slow : 0, isOn(state, choked) ? BUILDINGS.spore.cloud.slow : 0);
  const swift = 1 + boostOf(state.empires[u.empire], 'speed');
  return (isMarching ? Math.min(speed, u.pace) : speed) * swift * (isMarching && isAdvancing && u.type === 'healer' && leads(now, u) ? 0.6 : 1) * (isTooClose(now, u) ? 0.6 : 1) * (isOn(state, hunt) ? 1.5 : 1) * (1 - slow);
}

// ---- what is where, made anew each tick ----

let crowd = new Uint8Array(0); // used again every tick
function survey(state) {
  const { size } = state.map;
  const wide = Math.ceil(size / CELL);
  if (crowd.length !== size * size) crowd = new Uint8Array(size * size);
  crowd.fill(0);
  const now = {
    units: [], buildings: [], wide, cells: Array.from({ length: wide * wide }, () => []),
    crowd, // how many units stand on a tile for good or are heading for it
    attackers: new Map(), blows: [], heard: new Set(), start: searched, hasBreached: false,
  };
  for (const e of state.entities.values()) {
    if (e.kind === 'building') now.buildings.push(e);
    else if (e.kind === 'unit') {
      for (const buff in e.buffs) if (e.buffs[buff] <= state.tick) delete e.buffs[buff];
      if (e.down) continue;
      now.units.push(e);
      const { x, y } = tileOf(e);
      now.cells[Math.floor(y / CELL) * wide + Math.floor(x / CELL)].push(e);
      now.crowd[endOf(state, e)]++;
      if (e.foe) now.attackers.set(e.foe, (now.attackers.get(e.foe) ?? 0) + 1);
    }
  }
  return now;
}

function endOf(state, u) {
  const { x, y } = u.path.at(-1) ?? tileOf(u);
  return y * state.map.size + x;
}
function setPath(state, now, u, path) {
  now.crowd[endOf(state, u)]--;
  u.path = path;
  now.crowd[endOf(state, u)]++;
}
const isBusy = (now) => searched - now.start > SEARCH_BUDGET;

// Living units within range of a place, in no special but always the same order; no more than `most`.
function unitsNear(now, at, range, fits, most = Infinity) {
  const found = [];
  const low = (v) => Math.max(0, Math.floor((v - range) / CELL));
  const high = (v) => Math.min(now.wide - 1, Math.floor((v + range + 1) / CELL));
  for (let cy = low(at.y); cy <= high(at.y); cy++)
    for (let cx = low(at.x); cx <= high(at.x); cx++)
      for (const u of now.cells[cy * now.wide + cx]) {
        if (Math.abs(u.x - at.x) > range || u.hp <= 0 || u.down || distance(u, at) > range || !fits(u)) continue;
        found.push(u);
        if (found.length >= most) return found;
      }
  return found;
}
const nearest = (list, at) => list.reduce((best, e) => (!best || gapTo(at, e) < gapTo(at, best) ? e : best), null);

// ---- soldiers ----

// Whether `u` may strike at `e`: alive, an enemy, and in sight if it can move.
function isFoe(state, u, e) {
  if (!e || e.kind === 'resource' || e.empire === u.empire || e.hp <= 0 || e.down) return false;
  if (e.kind === 'building') return true;
  const { x, y } = tileOf(e);
  return u.type !== 'ram' && state.sight[u.empire][y * state.map.size + x] === 2;
}

// The best tile to fight `target` from: free, in reach but no nearer than `closest`, on the same ground and near.
// Null if there is none.
function slotFor(state, now, u, target, range, closest = 0) {
  const { size } = state.map;
  const land = landFor(state, now, u.empire);
  const here = tileOf(u);
  const home = land[here.y * size + here.x];
  const mine = endOf(state, u);
  const at = target.kind === 'unit' ? { ...tileOf(target), kind: 'unit' } : target;
  const wide = sizeOf(at);
  const edge = Math.floor(range);
  let best = null;
  for (let y = Math.max(0, at.y - edge); y < Math.min(size, at.y + wide + edge); y++)
    for (let x = Math.max(0, at.x - edge); x < Math.min(size, at.x + wide + edge); x++) {
      const i = y * size + x;
      if (land[i] !== home || (target.kind === 'unit' && x === at.x && y === at.y)) continue;
      const gap = gapTo({ x, y }, at);
      if (gap > range || gap < closest) continue;
      const crowd = now.crowd[i] - (i === mine ? 1 : 0);
      const rank = crowd * 100 + distance({ x, y }, u) + (isLarge(u) ? 0.4 * besideOf(state, now, x, y, mine) : 0);
      if (!best || rank < best.rank) best = { x, y, crowd, rank };
    }
  return best;
}
// How many are already standing right beside a tile.
function besideOf(state, now, x, y, mine) {
  const { size } = state.map;
  let count = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const i = (y + dy) * size + x + dx;
    if (i !== mine && x + dx >= 0 && x + dx < size && now.crowd[i]) count++;
  }
  return count;
}
function landFor(state, now, empire) {
  now.lands ??= [];
  return (now.lands[empire] ??= landOf(state, empire));
}
const landAt = (state, now, empire, { x, y }) => landFor(state, now, empire)[y * state.map.size + x];

const reachOf = (u) => UNITS[u.type].range;
// Where to stand: a little inside the range, so that a small step by the enemy does not matter.
const standOff = (u) => (reachOf(u) > HAND ? reachOf(u) - 0.5 : 1.5);
const placeFor = (state, now, u, e) => slotFor(state, now, u, e, standOff(u), UNITS[u.type].minRange);
const canStrike = (u, at, e) => { const gap = gapTo(at, e); return gap <= reachOf(u) && gap >= (UNITS[u.type].minRange ?? 0); };
// Catapults leave villagers, and whoever is too close, to others. Only an order makes them back off for a shot.
const suits = (u, e) => u.type !== 'catapult' || (e.type !== 'villager' && gapTo(u, e) >= UNITS.catapult.minRange);

function canReach(state, now, u, e) {
  if (gapTo(u, e) <= reachOf(u)) return true;
  const home = landAt(state, now, u.empire, tileOf(u));
  if (e.kind === 'unit') {
    const { size } = state.map;
    const at = tileOf(e);
    for (let y = Math.max(0, at.y - 1); y <= Math.min(size - 1, at.y + 1); y++)
      for (let x = Math.max(0, at.x - 1); x <= Math.min(size - 1, at.x + 1); x++) if (landAt(state, now, u.empire, { x, y }) === home) return true;
  } else if (tilesAt(state, e, u.empire).some((t) => landAt(state, now, u.empire, t) === home)) return true;
  return reachOf(u) > HAND && Boolean(placeFor(state, now, u, e));
}

// Lower is a better target: near, weak to us, dangerous, and not already surrounded.
function rankOf(now, u, e) {
  const { strong } = UNITS[u.type];
  const counts = e.kind === 'building' ? 'building' : UNITS[e.type].counts ?? e.type;
  const hands = (now.attackers.get(e.id) ?? 0) - (u.foe === e.id ? 1 : 0);
  let rank = gapTo(u, e);
  if (reachOf(u) <= HAND) rank += hands > 6 ? 6 : hands * 0.4;
  if (e.kind === 'building') return rank + (BUILDINGS[e.type].range ? 0 : 4);
  return rank - (strong.includes(counts) ? 2 : 0) + (e.type === 'villager' ? 2 : e.type === 'healer' ? -2 : 0);
}

function pickFoe(state, now, u, { isRaider, onlyInReach }) {
  const range = onlyInReach ? reachOf(u) : Math.max(NOTICE, reachOf(u));
  const post = u.post ?? u;
  const isShunned = (e) => u.shun?.id === e.id && isOn(state, u.shun.until);
  const fits = (e) => isFoe(state, u, e) && suits(u, e) && !isShunned(e) && (onlyInReach || gapTo(post, e) <= LEASH);
  const choose = (list) => {
    const ranked = list.map((e) => ({ e, rank: rankOf(now, u, e) })).sort((a, b) => a.rank - b.rank || a.e.id - b.e.id);
    return ranked.find(({ e }) => canReach(state, now, u, e))?.e ?? null;
  };
  const pickUnit = () => (u.type === 'ram' ? null : choose(unitsNear(now, u, range, fits)));
  // A wall or gate is only worth breaking when it is in the way, and then `breach` picks it.
  const pickBuilding = () => choose(now.buildings.filter((b) => gapTo(u, b) <= range && !['wall', 'gate'].includes(b.type) && fits(b)));
  if (!(isRaider || onlyInReach)) return pickUnit();
  return isMachine(u) ? pickBuilding() ?? pickUnit() : pickUnit() ?? pickBuilding();
}

// The enemy wall, or failing that building, to break first on the way to a place that is shut off. Null if
// nothing of an enemy is in the way, undefined if it must wait for a later tick.
const breaches = new WeakMap(); // what the last searches found; whole groups ask the same
function breach(state, now, u, to) {
  const { size } = state.map;
  const land = landFor(state, now, u.empire);
  const from = tileOf(u);
  const key = `${u.empire} ${land[from.y * size + from.x]} ${land[to.y * size + to.x] || `${to.x},${to.y}`}`;
  if (breaches.get(state)?.land !== land) breaches.set(state, { land, found: new Map() });
  const { found } = breaches.get(state);
  if (found.has(key)) return state.entities.get(found.get(key)) ?? null;
  if (now.hasBreached) return undefined;
  now.hasBreached = true;
  let first = null;
  for (const types of [['wall', 'gate'], Object.keys(BUILDINGS)]) {
    const open = state.blocked.slice();
    const at = new Map();
    for (const b of now.buildings) {
      if (b.empire === u.empire || isField(b) || !(types.includes(b.type) || gapTo(to, b) === 0)) continue;
      for (let y = b.y; y < b.y + sizeOf(b); y++) for (let x = b.x; x < b.x + sizeOf(b); x++) {
        open[y * size + x] = 0;
        at.set(y * size + x, b);
      }
    }
    const path = findPath(open, size, from, to, passOf(u.empire));
    const end = path.at(-1);
    if (!end || end.x !== to.x || end.y !== to.y) continue;
    first = path.map((t) => at.get(t.y * size + t.x)).find(Boolean) ?? null;
    break;
  }
  found.set(key, first?.id);
  return first;
}

// Several can break a long wall side by side rather than queue for one stretch of it.
function shareWall(state, now, u, wall) {
  if ((placeFor(state, now, u, wall)?.crowd ?? 1) === 0 || u.foe === wall.id) return wall;
  const others = now.buildings.filter((b) => ['wall', 'gate'].includes(b.type) && b.empire === wall.empire && apart(b, wall) <= 4
    && placeFor(state, now, u, b)?.crowd === 0);
  return nearest(others, u) ?? wall;
}

function leaveFoe(u) {
  u.foe = null;
  u.wall = null;
  u.chase = null;
}

// Goes back to what it was doing before it met anyone: its route, or its post.
function carryOn(state, now, u) {
  const { size } = state.map;
  const type = u.order?.type;
  if (u.foe) leaveFoe(u);
  if (u.astray) {
    u.astray = false;
    setPath(state, now, u, []);
  }
  if (type === 'hold' || u.path.length) return null;
  const here = tileOf(u);
  if (type !== 'attackMove') u.post ??= here;
  else u.post = null;
  const goal = type === 'attackMove' ? u.order : u.post;
  if (here.x === goal.x && here.y === goal.y) {
    if (type === 'attackMove' && !(u.shun && isOn(state, u.shun.until))) u.order = null;
    if (u.x !== here.x || u.y !== here.y) setPath(state, now, u, [here]);
    return null;
  }
  if (isBusy(now)) return null;
  const home = landAt(state, now, u.empire, here);
  if (landAt(state, now, u.empire, goal) !== home) {
    if (type !== 'attackMove') {
      u.post = here;
      return null;
    }
    const wall = isClosed(state, goal.y * size + goal.x, u.empire) ? null : breach(state, now, u, goal);
    if (wall === null) u.order = null;
    return wall && { ...wall, isWall: true };
  }
  // Someone else may have taken the spot meanwhile.
  const spot = now.crowd[goal.y * size + goal.x] ? slotFor(state, now, u, { kind: 'unit', x: goal.x, y: goal.y }, 5) : goal;
  if (!spot || apart(spot, here) === 0 || (spot !== goal && type !== 'attackMove' && apart(goal, here) <= 1)) {
    if (type === 'attackMove') u.order = null;
    else u.post = here;
    return null;
  }
  if (type === 'attackMove') u.order = { type, x: spot.x, y: spot.y };
  else u.post = { x: spot.x, y: spot.y };
  setPath(state, now, u, findPath(state.blocked, size, here, spot, passOf(u.empire)));
  return null;
}

// Decides what one unit does this tick, and strikes if it can.
function act(state, now, u) {
  const { entities, tick } = state;
  if (u.resume && !stillInDanger(state, now, u)) return;
  const type = u.order?.type;
  if (['move', 'gather', 'construct', 'repair', 'shelter'].includes(type) || (u.type === 'villager' && !type)) {
    if (u.foe) leaveFoe(u);
    return;
  }
  if (u.type === 'healer') {
    tend(state, now, u);
    return;
  }
  const isRaider = type === 'attackMove';
  let foe = entities.get(u.foe);
  if (u.wall && (foe?.id !== u.wall || (tick + u.id) % 40 === 0)) {
    u.wall = null; // it fell, or there may be another way by now
    foe = null;
  }
  if (type === 'attack') {
    const target = entities.get(u.order.targetId);
    if (!isFoe(state, u, target)) {
      // It died, turned or slipped away: go for whoever else is close, then stop here.
      leaveFoe(u);
      u.order = { type: 'attackMove', ...tileOf(u) };
      setPath(state, now, u, []);
      act(state, now, u);
      return;
    }
    if (!u.wall) foe = target;
  } else {
    const isLeashed = foe && type !== 'hold' && !u.wall && gapTo(u.post ?? u, foe) > LEASH;
    if (!isFoe(state, u, foe) || (!u.wall && !suits(u, foe)) || isLeashed || (type === 'hold' && gapTo(u, foe) > reachOf(u))) foe = null;
    if (!foe || (tick + u.id) % LOOK_EVERY === 0) {
      // Looking around costs time, so whoever sees nobody looks again a little later.
      const canLook = foe || !u.lookAt || u.lookAt <= tick;
      const other = canLook ? pickFoe(state, now, u, { isRaider, onlyInReach: type === 'hold' }) : null;
      if (!other && canLook) u.lookAt = tick + LOOK_EVERY;
      const isBetter = other && (!foe || u.wall || (foe.kind === 'building' && other.kind === 'unit' && !isMachine(u)) || rankOf(now, u, other) < rankOf(now, u, foe) - 2);
      if (isBetter) {
        foe = other;
        u.wall = null;
      }
    }
  }
  if (!foe) {
    const wall = carryOn(state, now, u);
    if (!wall) return;
    foe = shareWall(state, now, u, entities.get(wall.id));
    u.wall = foe.id;
  }
  if (type !== 'attack' && !u.foe && !u.wall) u.post ??= tileOf(u);
  if (u.foe !== foe.id) {
    now.attackers.set(foe.id, (now.attackers.get(foe.id) ?? 0) + 1);
    u.foe = foe.id;
  }
  engage(state, now, u, foe);
}

// ---- healers ----

const isHurt = (state, e) => e.hp < maxHp(state, e);

// The most hurt friend, those in range first; several healers share out the hurt.
function pickPatient(state, now, u) {
  const isHolding = u.order?.type === 'hold';
  const tended = new Map();
  for (const e of unitsNear(now, u, NOTICE * 2, (h) => h !== u && h.empire === u.empire && h.tends)) tended.set(e.tends, (tended.get(e.tends) ?? 0) + 1);
  const rank = (e) => e.hp / maxHp(state, e) + (gapTo(u, e) <= reachOf(u) ? 0 : 1) + (tended.get(e.id) ?? 0) * 0.2;
  return unitsNear(now, u, isHolding ? reachOf(u) : NOTICE, (e) => e !== u && e.empire === u.empire && !isMachine(e) && isHurt(state, e)
    && (isHolding || gapTo(u.post ?? u, e) <= LEASH))
    .map((e) => ({ e, rank: rank(e) })).sort((a, b) => a.rank - b.rank || a.e.id - b.e.id)
    .find(({ e }) => canReach(state, now, u, e))?.e ?? null;
}

// Healers never strike. They stand still to mend, keep close to friends who fight, and otherwise go where they were sent.
function tend(state, now, u) {
  if (u.order?.type === 'attack') u.order = { type: 'attackMove', ...(u.path.at(-1) ?? tileOf(u)) };
  const isMarching = u.order?.type === 'attackMove';
  const canStay = (e) => e?.empire === u.empire && e.hp > 0 && !e.down && gapTo(u, e) <= NOTICE;
  let friend = state.entities.get(u.tends);
  if (!canStay(friend) || !isHurt(state, friend)) friend = null;
  if ((state.tick + u.id) % LOOK_EVERY === 0) friend = pickPatient(state, now, u);
  u.tends = friend?.id ?? null;
  if (!friend && isMarching) {
    friend = state.entities.get(u.follows);
    if (!canStay(friend) || !friend.foe) friend = null;
    if ((state.tick + u.id) % LOOK_EVERY === 0) friend = nearest(unitsNear(now, u, NOTICE, (e) => e.empire === u.empire && e.foe), u);
    u.follows = friend?.id ?? null;
  }
  if (!friend) {
    carryOn(state, now, u);
    return;
  }
  if (!isMarching) u.post ??= tileOf(u);
  engage(state, now, u, friend);
}

function mendFriend(state, u, e) {
  if (!isHurt(state, e)) return;
  if (state.tick - u.hitAt >= UNITS.healer.reload) u.hitAt = state.tick;
  u.facing = direction(u, e);
  e.hp = Math.min(maxHp(state, e), e.hp + (UNITS.healer.mends * (1 + boostOf(state.empires[u.empire], 'mend'))) / TICKS);
  state.beams.push({ type: 'mend', from: u.id, to: e.id, empire: u.empire });
}

// For healers `foe` is the friend they look after.
function engage(state, now, u, foe) {
  const { size } = state.map;
  const here = tileOf(u);
  const i = here.y * size + here.x;
  const isInReach = canStrike(u, u, foe);
  const isTaken = now.crowd[i] - (endOf(state, u) === i ? 1 : 0) > 0;
  if (isInReach) {
    u.astray = true;
    if (u.type === 'healer') mendFriend(state, u, foe);
    else if (state.tick >= (u.readyAt ?? 0)) strike(state, now, u, foe);
    // Stops on the middle of this tile, unless that is just out of reach or someone else's.
    if (canStrike(u, here, foe)) {
      if (!isTaken) {
        if (u.path.length || u.x !== here.x || u.y !== here.y) setPath(state, now, u, [here]);
        return;
      }
      u.chase = null; // finds a spot beside whoever stands here
    }
  }
  if (u.order?.type === 'hold') return;
  chase(state, now, u, foe, here);
}

function chase(state, now, u, foe, here) {
  const { chase: last } = u;
  if (u.path.length && last?.id === foe.id && distance(last, foe) <= Math.max(1, distance(u, foe) / 4)) return;
  if (state.tick < (u.stepAt ?? 0) || isBusy(now)) return;
  u.stepAt = state.tick + STEP_EVERY;
  u.astray = true;
  let slot = placeFor(state, now, u, foe);
  if (!slot) {
    // Shut off. Only those told to attack break in; the others leave it.
    const wall = u.order?.type === 'attack' && !u.wall ? breach(state, now, u, entryTo(state, now, u, foe)) : null;
    if (wall) {
      u.wall = shareWall(state, now, u, wall).id;
      u.foe = u.wall;
    } else if (wall === null) {
      leaveFoe(u);
      if (u.order?.type === 'attack') u.order = { type: 'attackMove', ...here };
      u.lookAt = state.tick + LOOK_EVERY;
    }
    return;
  }
  const type = u.order?.type;
  if (slot.crowd && reachOf(u) <= HAND && !u.wall && (type === 'attack' || (type === 'attackMove' && foe.kind === 'building'))) {
    // No room beside it. Fight whoever else is close meanwhile, or on an advance go on past it.
    u.shun = { id: foe.id, until: state.tick + SHUN_TICKS };
    const other = pickFoe(state, now, u, { isRaider: true });
    if (type === 'attackMove') {
      leaveFoe(u);
      if (other) u.foe = other.id;
      else u.post = null;
      return;
    }
    if (other) {
      u.wall = u.foe = other.id;
      return;
    }
  }
  // Or wait close by, spread out, until there is room.
  for (let wider = 2.5; slot.crowd && wider < 6 && reachOf(u) <= HAND; wider++) slot = slotFor(state, now, u, foe, wider) ?? slot;
  u.chase = { id: foe.id, x: foe.x, y: foe.y };
  if (slot.x === here.x && slot.y === here.y) setPath(state, now, u, u.x === here.x && u.y === here.y ? [] : [here]);
  else setPath(state, now, u, findPath(state.blocked, state.map.size, here, slot, passOf(u.empire)));
}

// A tile that stands for a target behind walls.
function entryTo(state, now, u, foe) {
  return foe.kind === 'unit' ? tileOf(foe) : tilesAt(state, foe, u.empire)[0] ?? { x: foe.x, y: foe.y };
}

// Orders an advance that fights along the way. A place shut off by enemy walls stays the goal, and they break in.
export function attackMove(state, units, at, formation) {
  const { size } = state.map;
  sendTo(state, units, at, 'attackMove', formation);
  // An army arrives together: nobody marches ahead of its slowest soldiers. Without a formation, rams and catapults follow behind.
  if (!SHAPES.includes(formation)) {
    const pace = Math.min(...units.map((u) => (isMachine(u) ? Infinity : UNITS[u.type].speed)));
    for (const u of units) u.pace = Number.isFinite(pace) ? pace : null;
  }
  if (isClosed(state, at.y * size + at.x, units[0].empire)) return;
  const land = landOf(state, units[0].empire);
  for (const u of units) {
    const { x, y } = tileOf(u);
    if (land[y * size + x] !== land[at.y * size + at.x]) u.order = { type: 'attackMove', x: at.x, y: at.y };
  }
}

// ---- villagers under attack ----

// Whether a villager that put its work aside still has someone to deal with. If not, it goes back.
function stillInDanger(state, now, u) {
  const isSafe = state.tick - u.hurtAt > FLEE_TICKS;
  if (u.order?.type === 'attack') {
    const foe = state.entities.get(u.order.targetId);
    if (isFoe(state, u, foe) && gapTo(u, foe) <= 5 && !isSafe) return true;
  } else if (!isSafe) return true;
  setPath(state, now, u, []);
  leaveFoe(u);
  takeUp(state, u);
  return false;
}

function answerBlow(state, now, u, by) {
  const attacker = state.entities.get(by.id);
  if (!attacker || attacker.empire === u.empire || u.down || u.type === 'healer') return;
  if (u.type === 'hero' && u.order?.type === 'gather') {
    u.order = u.job = null;
    setPath(state, now, u, []);
  }
  if (u.type !== 'villager') {
    // Someone struck from further away than soldiers look by themselves.
    if (!u.order && !u.foe && isFoe(state, u, attacker) && suits(u, attacker) && gapTo(u.post ?? u, attacker) <= LEASH && canReach(state, now, u, attacker)) u.foe = attacker.id;
    return;
  }
  const isFleeing = u.resume && u.order?.type === 'move';
  if (u.order && !isFleeing && !['gather', 'construct', 'repair'].includes(u.order.type)) return;
  if (isFleeing && u.path.length) return;
  if (!u.resume) putAside(state, u);
  const keep = now.buildings.find((b) => b.type === 'keep' && b.empire === u.empire);
  const slot = keep && gapTo(u, keep) > SAFE_AT_KEEP && slotFor(state, now, u, keep, 3);
  if (slot) {
    u.order = { type: 'move', x: slot.x, y: slot.y };
    setPath(state, now, u, findPath(state.blocked, state.map.size, tileOf(u), slot, passOf(u.empire)));
  } else if (attacker.kind === 'unit') {
    setPath(state, now, u, []);
    u.order = { type: 'attack', targetId: attacker.id };
  }
}

// ---- blows, shots and fire ----

function strike(state, now, u, foe) {
  const { tick } = state;
  const { reload, blast, pierce, kindles, pack, shot = blast ? 'spark' : 'arrow' } = UNITS[u.type];
  const isRaging = isOn(state, u.buffs.redHour);
  u.hitAt = tick;
  u.readyAt = tick + Math.round(reload / (isOn(state, u.buffs.hunt) ? 1.3 : 1) / (isRaging ? 2 : 1));
  u.facing = direction(u, middleOf(foe));
  const by = { id: u.id, empire: u.empire, might: isOn(state, u.buffs.weakened) ? 1 - BUILDINGS.dread.weakens.part : 1 };
  if (reachOf(u) > HAND) {
    shoot(state, shot, u, foe, { by, damage: damageOf(u.type, foe.type), ...(pierce && { pierce }) });
    const volley = `${u.type} ${u.empire}`; // one sound for all who shoot at once
    if (!now.heard.has(volley)) tell(state, 'shot', u, { unit: u.type });
    now.heard.add(volley);
    return;
  }
  const friends = (range) => unitsNear(now, u, range, (e) => e !== u && e.empire === u.empire);
  if (pack) by.might *= 1 + pack.bonus * Math.min(pack.most, friends(pack.range).filter((e) => e.type === u.type).length);
  if (kindles) {
    const mended = kindles.hp * (1 + boostOf(state.empires[u.empire], 'mend'));
    for (const e of friends(kindles.range)) if (!isMachine(e) && isHurt(state, e)) e.hp = Math.min(maxHp(state, e), e.hp + mended);
  }
  const hit = (target) => now.blows.push({ target, by, amount: damageOf(u.type, target.type) * (isRaging ? 2 : 1), isClose: true, pierce });
  hit(foe);
  const isOther = (e) => e !== u && e !== foe && (isRaging || e.empire !== u.empire);
  if (u.type === 'greatblade') {
    unitsNear(now, u, HAND, isOther).sort((a, b) => distance(a, u) - distance(b, u) || a.id - b.id).slice(0, 2).forEach(hit);
  } else if (u.type === 'hero') {
    // The great sword sweeps everyone in front, and during Red Hour everyone around.
    const isAhead = (e) => (e.x - u.x) * u.facing.x + (e.y - u.y) * u.facing.y > 0;
    unitsNear(now, u, HOUSES[0].ability.range, (e) => isOther(e) && (isRaging || isAhead(e))).forEach(hit);
  }
}

function shoot(state, type, shooter, target, rest) {
  const from = middleOf(shooter);
  const to = middleOf(target);
  const ticks = Math.max(1, Math.round((distance(from, to) / SHOT_SPEED[type]) * TICKS));
  state.shots.push({ id: state.nextId++, type, unit: shooter.type, empire: shooter.empire, from, to, born: state.tick, lands: state.tick + ticks, targetId: target.id, ...rest });
}

function updateShots(state, now) {
  const flying = [];
  for (const shot of state.shots) {
    const { type, unit, empire, from, to, born, lands, by, damage, pierce } = shot;
    const target = state.entities.get(shot.targetId);
    const isEnemy = (e) => e.empire !== empire;
    if (shot.struck) {
      // Hits everyone it passes, each once.
      const at = (tick) => { const part = (tick - born) / (lands - born); return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }; };
      const [a, b] = [at(Math.max(born, state.tick - 1)), at(state.tick)];
      const reach = distance(a, b) / 2;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      for (const u of unitsNear(now, mid, reach + 0.8, (e) => isEnemy(e) && !shot.struck.includes(e.id) && gapToLine(e, a, b) <= 0.7)) {
        shot.struck.push(u.id);
        now.blows.push({ target: u, by, amount: damage });
      }
    } else if (state.tick >= lands) {
      if (unit === 'spore') {
        const { radius, ticks } = BUILDINGS.spore.cloud;
        state.fires.push({ ...to, radius, until: state.tick + ticks, empire, by, cloud: true });
      } else if (unit === 'catapult') {
        const { blast } = UNITS.catapult;
        if (target?.kind === 'building' && isEnemy(target) && gapTo(to, target) <= blast) now.blows.push({ target, by, amount: damage });
        for (const u of unitsNear(now, to, blast, isEnemy)) now.blows.push({ target: u, by, amount: damageOf(unit, u.type) * (distance(u, to) <= DIRECT ? 1 : 0.5) });
      } else if (type === 'ball') for (const u of unitsNear(now, to, BUILDINGS.dragon.blast, isEnemy)) now.blows.push({ target: u, by, amount: damage });
      else if (type === 'swarm') {
        const at = target && target.empire !== empire && !target.down ? target : to;
        for (const u of unitsNear(now, at, BUILDINGS.hive.spread, (e) => isEnemy(e) && e.type !== 'ram')) {
          u.buffs.stung = state.tick + BUILDINGS.hive.stingTicks;
          u.stungBy = by;
        }
      } else if (unit === 'mage') {
        const isAlive = target && target.empire !== empire && !target.down;
        if (isAlive) now.blows.push({ target, by, amount: damage });
        for (const u of unitsNear(now, isAlive ? middleOf(target) : to, UNITS.mage.blast, (e) => isEnemy(e) && e !== target))
          now.blows.push({ target: u, by, amount: damageOf('mage', u.type) / 2 });
      } else if (target && target.empire !== empire && !target.down) now.blows.push({ target, by, amount: damage, pierce, isArrow: type === 'arrow' });
    }
    if (state.tick < lands) flying.push(shot);
  }
  state.shots = flying;
}
function gapToLine(e, a, b) {
  const along = direction(a, b);
  const part = Math.max(0, Math.min(distance(a, b), (e.x - a.x) * along.x + (e.y - a.y) * along.y));
  return distance(e, { x: a.x + along.x * part, y: a.y + along.y * part });
}

// Burning ground, clouds and stings, a little at a time. Several fires, or clouds, on one spot do no more than one.
function updateBurns(state, now) {
  state.fires = state.fires.filter((f) => f.until > state.tick);
  if (state.tick % BURN_EVERY) return;
  const part = BURN_EVERY / TICKS;
  const burning = new Map();
  const choking = new Map();
  for (const f of state.fires) for (const u of unitsNear(now, f, f.radius + 0.5, (e) => e.empire !== f.empire)) (f.cloud ? choking : burning).set(u, f.by);
  for (const [u, by] of choking) {
    if (u.type !== 'ram') u.buffs.choked = state.tick + BURN_EVERY + 1;
    now.blows.push({ target: u, by, amount: BUILDINGS.spore.cloud.perSecond * part });
  }
  for (const [u, by] of burning) {
    u.buffs.burning = state.tick + BURN_EVERY + 1;
    now.blows.push({ target: u, by, amount: BUILDINGS.pyre.fire.perSecond * part });
  }
  for (const u of now.units)
    if (isOn(state, u.buffs.stung) && u.stungBy.empire !== u.empire) now.blows.push({ target: u, by: u.stungBy, amount: BUILDINGS.hive.perSecond * part });
}

// ---- towers ----

function updateTowers(state, now) {
  for (const b of now.buildings) {
    const { range, minRange = 0, reload, damage, shot, fire, beam, guards, weakens } = BUILDINGS[b.type];
    if (!range || b.progress < 1 || b.upgrade || b.hp <= 0) continue;
    const inRange = () => unitsNear(now, middleOf(b), range + 2, (e) => e.empire !== b.empire && gapTo(e, b) <= range && gapTo(e, b) >= minRange);
    const by = { id: b.id, empire: b.empire, isTower: true, might: 1 + SHELTER.arrows * (b.inside?.length ?? 0) };
    const sound = () => tell(state, 'shot', b, { unit: b.type });
    if (beam) {
      shine(state, now, b, inRange, by, sound);
      continue;
    }
    const aura = guards ?? weakens;
    if (aura && state.tick % AURA_EVERY === 0) {
      const near = unitsNear(now, middleOf(b), aura.range + 2, (e) => (e.empire === b.empire) === Boolean(guards) && gapTo(e, b) <= aura.range);
      for (const u of near) u.buffs[guards ? 'guarded' : 'weakened'] = state.tick + AURA_EVERY + 1;
    }
    if (b.type === 'bell') {
      if (state.tick % AURA_EVERY) continue;
      const slowed = inRange().filter((u) => u.type !== 'ram');
      for (const u of slowed) u.buffs.slowed = state.tick + AURA_EVERY + 1;
      if (slowed.length && state.tick - b.hitAt >= reload) {
        b.hitAt = state.tick;
        sound();
      }
      continue;
    }
    const wait = b.hitAt + reload - state.tick;
    if (wait > 0 || (wait && (state.tick + b.id) % 2)) continue; // those with nobody to shoot at look every other tick
    const foe = nearestFor(inRange(), b);
    if (!foe) continue;
    b.hitAt = state.tick;
    b.aim = direction(middleOf(b), foe);
    sound();
    if (weakens) for (const u of inRange()) now.blows.push({ target: u, by, amount: damage });
    else if (fire) {
      state.fires.push({ x: foe.x, y: foe.y, radius: fire.radius, until: state.tick + fire.ticks, empire: b.empire, by });
      now.blows.push({ target: foe, by, amount: damage });
    } else if (b.type === 'thorn') {
      const held = inRange().filter((u) => u.type !== 'ram' && !isOn(state, u.buffs.rooted)).sort((p, q) => gapTo(p, b) - gapTo(q, b) || p.id - q.id);
      for (const u of held.slice(0, BUILDINGS.thorn.holds)) {
        u.buffs.rooted = state.tick + BUILDINGS.thorn.rootTicks;
        now.blows.push({ target: u, by, amount: damage });
      }
    } else if (shot === 'bolt') {
      const from = middleOf(b);
      shoot(state, shot, b, { kind: 'unit', x: from.x + b.aim.x * (range + 1), y: from.y + b.aim.y * (range + 1) }, { by, damage, struck: [] });
    } else shoot(state, shot, b, foe, { by, damage });
  }
}
// Rams shrug towers off, so anyone else comes first.
const nearestFor = (list, b) => nearest(list.filter((u) => u.type !== 'ram'), middleOf(b)) ?? nearest(list, middleOf(b));

// Sunlance and Soul Well hold one enemy in a beam until it dies or leaves.
function shine(state, now, b, inRange, by, sound) {
  const { beam, perSecond, fullPerSecond, fullAfter, heals, range } = BUILDINGS[b.type];
  let foe = state.entities.get(b.held?.id);
  const isHeld = foe && foe.hp > 0 && !foe.down && foe.empire !== b.empire && gapTo(foe, b) <= range;
  if (!isHeld) {
    if ((state.tick + b.id) % 5) return;
    foe = nearestFor(inRange(), b);
    b.held = foe ? { id: foe.id, since: state.tick } : null;
    if (!foe) return;
    sound();
  }
  b.hitAt = state.tick;
  b.aim = direction(middleOf(b), foe);
  state.beams.push({ type: beam, from: b.id, to: foe.id, empire: b.empire });
  if ((state.tick - b.held.since) % 5) return;
  const heat = fullAfter ? Math.min(1, (state.tick - b.held.since) / fullAfter) : 0;
  const amount = (perSecond + (heat ? (fullPerSecond - perSecond) * heat : 0)) / 4;
  now.blows.push({ target: foe, by, amount });
  if (!heals) return;
  const hurt = unitsNear(now, middleOf(b), heals + 1, (u) => u.empire === b.empire && u.type !== 'villager' && !isMachine(u) && isHurt(state, u));
  for (const u of hurt) u.hp = Math.min(maxHp(state, u), u.hp + amount / hurt.length);
}

// ---- wounds and death ----

function tell(state, type, e, rest) {
  state.events.push({ type, ...middleOf(e), id: e.id, empire: e.empire, ...rest });
}

function alarm(state, e) {
  state.alarms = state.alarms.filter((a) => a.until > state.tick);
  const at = middleOf(e);
  if (state.alarms.some((a) => a.empire === e.empire && distance(a, at) <= ALARM.range)) return;
  state.alarms.push({ empire: e.empire, ...at, until: state.tick + ALARM.ticks });
  tell(state, 'attacked', e, { unit: e.type });
}

function wound(state, now, { target, by, amount, isArrow, isClose, pierce }) {
  if (target.hp <= 0 || target.down || !state.empires[by.empire].alive) return;
  let through = amount * (by.might ?? 1) * (1 + boostOf(state.empires[by.empire], 'attack'));
  const striker = isClose && state.entities.get(by.id);
  if (target.kind === 'unit') {
    if (by.isTower && target.type === 'ram') through *= TOWER_ON_RAM;
    if (!pierce) {
      through *= 1 - boostOf(state.empires[target.empire], 'armour');
      if (isOn(state, target.buffs.vow)) through *= 0.4;
      if (isOn(state, target.buffs.guarded)) through *= 1 - BUILDINGS.halo.guards.part;
    }
    const isCovered = () => target.type === 'oathshield' || unitsNear(now, target, 1.6, (u) => u.type === 'oathshield' && u.empire === target.empire).length;
    if (isArrow && isCovered()) through /= 2;
  } else {
    if (target.progress < 1) through /= 0.25 + target.progress * 0.75; // half built is half as strong
    const { thorns } = HOUSES[state.empires[target.empire].house].wall;
    if (thorns && target.type === 'wall' && target.progress >= 1 && striker)
      wound(state, now, { target: striker, by: { id: target.id, empire: target.empire }, amount: thorns });
  }
  const { drains } = UNITS[striker?.type] ?? {};
  if (drains && striker.hp > 0) striker.hp = Math.min(maxHp(state, striker), striker.hp + Math.min(through, target.hp) * drains);
  target.hp -= through;
  target.hurtAt = state.tick;
  tell(state, 'hit', target, { by: by.empire });
  if (by.empire !== target.empire) alarm(state, target);
  if (target.hp <= 0) die(state, now, target, by);
  else if (target.kind === 'unit') answerBlow(state, now, target, by);
}

function die(state, now, e, by) {
  if (e.kind === 'building') {
    raze(state, e, by);
    return;
  }
  const owner = state.empires[e.empire];
  if (e.type === 'hollowed' && !e.risen) {
    e.risen = true;
    e.hp = maxHp(state, e) / 2;
    tell(state, 'recovered', e, { unit: e.type });
    return;
  }
  const killer = state.empires[by.empire];
  if (by.empire !== e.empire) killer.kills++;
  const rider = state.entities.get(by.id);
  if (rider?.type === 'bloodrider' && rider.hp > 0) rider.hp = Math.min(maxHp(state, rider), rider.hp + BLOOD_HEAL);
  if (e.type === 'hero') {
    Object.assign(e, { hp: 0, down: true, downAt: state.tick, order: null, job: null, path: [], buffs: {}, resume: null, post: null });
    leaveFoe(e);
    tell(state, 'down', e, { by: by.empire, unit: e.type });
    return;
  }
  e.hp = 0;
  state.entities.delete(e.id);
  owner.popUsed -= UNITS[e.type].people;
  owner.lost++;
  tell(state, 'death', e, { by: by.empire, unit: e.type });
  if (isSoldier(e)) feedOssuaries(state, now, e);
}

// Every sixth soldier to die near an Ossuary rises for its owner.
function feedOssuaries(state, now, { x, y }) {
  const { reach, deaths } = BUILDINGS.ossuary;
  for (const b of now.buildings) {
    if (b.type !== 'ossuary' || b.progress < 1 || b.hp <= 0 || distance(middleOf(b), { x, y }) > reach || ++b.souls < deaths) continue;
    b.souls = 0;
    const owner = state.empires[b.empire];
    if (owner.popUsed + UNITS.hollowed.people > owner.popCap) continue;
    const at = tileOf({ x, y });
    if (isClosed(state, at.y * state.map.size + at.x, b.empire)) continue;
    const risen = addUnit(state, 'hollowed', b.empire, at.x, at.y);
    tell(state, 'recovered', risen, { unit: risen.type });
  }
}

function raze(state, b, by) {
  b.hp = 0;
  tell(state, 'razed', b, { by: by.empire, unit: b.type });
  if (b.type === 'keep') {
    eliminate(state, b.empire, by);
    return;
  }
  removeBuilding(state, b);
  state.rubble.push({ id: state.nextId++, type: b.type, empire: b.empire, x: b.x, y: b.y, until: state.tick + RUBBLE_TICKS });
}

function eliminate(state, empire, by) {
  const owner = state.empires[empire];
  const keep = [...state.entities.values()].find((e) => e.type === 'keep' && e.empire === empire);
  for (const e of [...state.entities.values()]) {
    if (e.empire !== empire) continue;
    e.hp = 0;
    if (e.inside) e.inside = []; // they fall with it
    if (e.kind === 'unit') state.entities.delete(e.id);
  }
  for (const e of [...state.entities.values()]) if (e.empire === empire) removeBuilding(state, e);
  const isOthers = (thing) => thing.empire !== empire;
  for (const what of ['rubble', 'shots', 'fires', 'beams']) state[what] = state[what].filter(isOthers);
  Object.assign(owner, { alive: false, popUsed: 0, popCap: 0 });
  tell(state, 'eliminated', keep, { by: by.empire });
  const left = state.empires.filter((e) => e.alive);
  if (left.length > 1) return;
  state.winner = left[0].id;
  state.events.push({ type: 'victory', x: keep.x, y: keep.y, empire: left[0].id });
}

// ---- heroes ----

const heroOf = (state, empire) => [...state.entities.values()].find((e) => e.type === 'hero' && e.empire === empire);
const around = (state, hero, range, fits) =>
  [...state.entities.values()].filter((u) => u.kind === 'unit' && u.hp > 0 && !u.down && distance(u, hero) <= range && fits(u))
    .sort((a, b) => distance(a, hero) - distance(b, hero) || a.id - b.id);

const canTurn = (hero) => (u) => u.empire !== hero.empire && isSoldier(u);

export function abilityRefusal(state, empire) {
  const hero = heroOf(state, empire);
  if (!hero || hero.down) return 'Your hero has fallen';
  if (hero.abilityAt > state.tick) return `Ready in ${Math.ceil((hero.abilityAt - state.tick) / TICKS)} seconds`;
  if (HOUSES[state.empires[empire].house].race !== 'Undead') return null;
  const near = around(state, hero, HOUSES[3].ability.range, canTurn(hero));
  if (!near.length) return 'No enemy soldier is close enough';
  const { popUsed, popCap } = state.empires[empire];
  return near.some((u) => !UNITS[u.type].people || popUsed + UNITS[u.type].people <= popCap) ? null : 'You have no room for more people';
}

export function useAbility(state, empire) {
  const hero = heroOf(state, empire);
  const { house } = state.empires[empire];
  const { ticks, wait, range } = HOUSES[house].ability;
  hero.abilityAt = state.tick + wait;
  const until = state.tick + ticks;
  tell(state, 'ability', hero, { unit: hero.type });
  if (house === 0) hero.buffs.redHour = until;
  else if (house === 3) convert(state, hero, range);
  else for (const u of around(state, hero, range, (e) => e.empire === empire)) u.buffs[house === 1 ? 'vow' : 'hunt'] = until;
}

// Whether the hero stands in real fighting: an enemy who can hurt is close, and our people there give or take blows.
function isInFight(state, now, hero) {
  const isRecent = (at) => state.tick - at <= AUTO.recent;
  const isEnemy = (e) => e.empire !== hero.empire;
  const near = now.buildings.filter((b) => b.hp > 0 && gapTo(hero, b) <= AUTO.near);
  const isThreat = (b) => isEnemy(b) && b.progress >= 1 && !b.upgrade && BUILDINGS[b.type].range;
  if (!near.some(isThreat) && !unitsNear(now, hero, AUTO.near, (e) => isEnemy(e) && e.type !== 'villager', 1).length) return false;
  const isStruck = (e) => !isEnemy(e) && isRecent(e.hurtAt);
  const isBusyHere = (e) => isStruck(e) || (!isEnemy(e) && e.foe && e.type !== 'healer' && isRecent(e.hitAt));
  if (!near.some(isStruck) && !unitsNear(now, hero, AUTO.near, isBusyHere, 1).length) return false;
  // Red Hour only helps by the sword, so someone must be close enough for it.
  if (state.empires[hero.empire].house !== 0) return true;
  return near.some((b) => isEnemy(b) && gapTo(hero, b) <= AUTO.reach) || unitsNear(now, hero, AUTO.reach, isEnemy, 1).length > 0;
}

// Heroes whose player lets them use the ability by themselves.
function useAbilities(state, now) {
  if (state.tick % AUTO.every) return;
  for (const { id, alive, autoAbility } of state.empires) {
    if (!autoAbility || !alive) continue;
    const hero = now.units.find((u) => u.type === 'hero' && u.empire === id);
    if (!hero || hero.hp <= 0 || hero.down || hero.abilityAt > state.tick || hero.order?.type === 'gather') continue;
    if (isInFight(state, now, hero) && !abilityRefusal(state, id)) useAbility(state, id);
  }
}

function convert(state, hero, range) {
  const owner = state.empires[hero.empire];
  let turned = 0;
  for (const u of around(state, hero, range, canTurn(hero))) {
    const { people } = UNITS[u.type];
    if (turned === CONVERTS || (people && owner.popUsed + people > owner.popCap)) continue;
    turned++;
    const { empire } = u;
    state.empires[empire].popUsed -= people;
    owner.popUsed += people;
    Object.assign(u, { empire: hero.empire, order: null, job: null, path: [], post: null, astray: false, buffs: {} });
    leaveFoe(u);
    tell(state, 'converted', u, { by: empire, unit: u.type });
  }
}

export function recoverRefusal(state, empire) {
  if (!heroOf(state, empire)?.down) return 'Your hero is still standing';
  return shortOf(state.empires[empire], RECOVER_COST);
}
export function recoverHero(state, empire) {
  const hero = heroOf(state, empire);
  const keep = [...state.entities.values()].find((b) => b.type === 'keep' && b.empire === empire);
  const [door] = tilesAt(state, keep).reverse(); // the side facing the player
  if (!door) return 'There is no room beside your keep';
  pay(state.empires[empire], RECOVER_COST);
  stand(state, hero, 1);
  Object.assign(hero, { x: door.x, y: door.y });
  return null;
}

function stand(state, hero, part) {
  hero.down = false;
  hero.hp = maxHp(state, hero) * part;
  tell(state, 'recovered', hero, { unit: hero.type });
}

// A friend who reaches a fallen hero helps them up, once the fighting there is over.
function helpHeroes(state, now) {
  for (const e of state.entities.values()) {
    if (!e.down || state.tick - e.downAt < DOWN_TICKS) continue;
    const friends = unitsNear(now, e, HELP.reach, (u) => u.empire === e.empire);
    if (friends.length && !unitsNear(now, e, HELP.danger, (u) => u.empire !== e.empire && u.type !== 'villager').length) stand(state, e, 0.5);
  }
}

// ---- one tick ----

// Everyone acts on the same picture, and all blows land together, so nobody gains by coming first in the list.
export function fight(state, moveAll) {
  state.beams = [];
  const now = survey(state);
  // Whoever is first gets a path first when many want one, so everyone takes a turn.
  const first = now.units.length ? (state.tick * 37) % now.units.length : 0;
  for (let i = 0; i < now.units.length; i++) act(state, now, now.units[(first + i) % now.units.length]);
  moveAll(now);
  updateTowers(state, now);
  updateShots(state, now);
  updateBurns(state, now);
  for (const blow of now.blows) wound(state, now, blow);
  helpHeroes(state, now);
  useAbilities(state, now);
  state.rubble = state.rubble.filter((r) => r.until > state.tick);
}
