import { FORMATIONS, HERDS, HOUSES, START, TICKS, TRADE, UNITS, trainsAt } from './data.js';
import { generateMap, makeRng } from './map.js';
import { isClosed, sendTo, sizeOf, tileOf } from './path.js';
import { SIGHT_EVERY, canSee, updateSight } from './sight.js';
import {
  addBuilding, addUnit, build, buildRefusal, buildWall, cancelTrain, construct, constructRefusal, demolish, demolishRefusal, gather,
  gatherRefusal, leave, leaveRefusal, rebuild, rebuildRefusal, relocate, relocateRefusal, repair, repairRefusal, reroute, shelter, shelterRefusal, train, trainRefusal,
  updateEconomy, updatePopCap, upgradeRefusal, upgradeTower,
} from './economy.js';
import {
  advance, advanceRefusal, cancelStudy, cardRefusal, postGives, postRefusal, sendCard, study, studyRefusal, trade, tradeRefusal,
} from './progress.js';
import { abilityRefusal, attackMove, fight, recoverHero, recoverRefusal, speedOf, useAbility } from './combat.js';

// The player leads `house`; the other three empires get the other houses in order. The player starts at the top, or with
// `anywhere` every empire gets a corner by lot.
export function createWorld(seed, house = 0, anywhere = false) {
  if (!HOUSES[house]) house = 0;
  const houses = [house, ...[0, 1, 2, 3].filter((h) => h !== house)];
  const map = generateMap(seed);
  if (anywhere) {
    const rng = makeRng(seed ^ 0x5eed);
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [map.starts[i], map.starts[j]] = [map.starts[j], map.starts[i]];
    }
  }
  map.starts.forEach((start, id) => { start.house = houses[id]; });
  const state = {
    tick: 0, seed, herdsAt: HERDS.first, map, blocked: Uint8Array.from(map.blocked), empires: [], entities: new Map(), nextId: 1,
    shots: [], fires: [], beams: [], rubble: [], events: [], alarms: [], stones: [], treasures: [], villages: [], winner: null, ai: houses.map(() => ({})),
    sight: houses.map(() => new Uint8Array(map.size * map.size)),
  };
  map.starts.forEach((start, id) => {
    const { food, wood, silver } = START;
    state.empires.push({
      id, house: houses[id], alive: true, food, wood, silver, popUsed: 0, popCap: 0, lost: 0, kills: 0, autoAbility: false,
      age: 0, aging: null, boosts: {}, upgrades: [], xp: 0, cards: [], cardsReady: 0, arriving: [],
      rates: { food: TRADE.start, wood: TRADE.start, silver: TRADE.start },
    });
    addBuilding(state, 'keep', id, start.x - 2, start.y - 2, 1);
    updatePopCap(state, id);
    for (let i = 0; i < START.villagers; i++) addUnit(state, 'villager', id, start.x - 3 + i, start.y + 3);
    addUnit(state, 'hero', id, start.x + 3, start.y + 1);
  });
  for (const { type, x, y, amount } of map.resources) {
    const id = state.nextId++;
    state.entities.set(id, { id, kind: 'resource', type, x, y, amount });
    state.blocked[y * map.size + x] = 1;
  }
  state.stones = map.stones.map((s) => ({ id: state.nextId++, ...s }));
  state.villages = map.villages.map((v) => ({ id: state.nextId++, ...v }));
  state.treasures = map.treasures.map((t) => ({ id: state.nextId++, ...t, gives: { ...t.gives }, opening: 0 }));
  updateSight(state);
  return state;
}

// The tile meant by a command, or null if it is not on the map.
function placeOf(state, { x, y }) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const at = tileOf({ x, y });
  return at.x >= 0 && at.y >= 0 && at.x < state.map.size && at.y < state.map.size ? at : null;
}

const NONSENSE = 'That order makes no sense';
const OFF_MAP = 'That is off the map';
const formationOf = ({ formation }) => (FORMATIONS.includes(formation) ? formation : 'group');
const NOTHING = 'There is nothing there';
const place = (state, c) => (placeOf(state, c) ? null : OFF_MAP);

// Every order: `needs` is what the empire must own for it (units, a building or nothing), `check` returns why it
// is refused or null, `run` does it and may still refuse, for instance because there is no way there.
// Both get (state, empire, own units or building, command).
const ORDERS = {
  move: { needs: 'units', check: (state, empire, units, c) => place(state, c), run: (state, empire, units, c) => { sendTo(state, units, placeOf(state, c), 'move', formationOf(c)); } },
  attackMove: { needs: 'units', check: (state, empire, units, c) => place(state, c), run: (state, empire, units, c) => { attackMove(state, units, placeOf(state, c), formationOf(c)); } },
  attack: {
    needs: 'units',
    check(state, empire, units, { targetId }) {
      const target = state.entities.get(targetId);
      if (!target || target.kind === 'resource') return 'There is nothing to attack there';
      if (target.empire === empire) return 'That is one of yours';
      if (!canSee(state, empire, target)) return 'You cannot see that';
      if (target.down) return 'They have already fallen';
      return target.kind === 'unit' && units?.every((u) => u.type === 'ram') ? 'Rams can only hit buildings' : null;
    },
    run(state, empire, units, { targetId }) {
      const target = state.entities.get(targetId);
      const able = units.filter((u) => target.kind === 'building' || u.type !== 'ram');
      const half = Math.floor(sizeOf(target) / 2);
      sendTo(state, able, tileOf({ x: target.x + half, y: target.y + half }));
      for (const u of able) {
        u.order = { type: 'attack', targetId };
        u.chase = { id: targetId, x: target.x, y: target.y };
      }
      return able.length < units.length ? 'Rams can only hit buildings' : null;
    },
  },
  hold: { needs: 'units', run: (state, empire, units) => { units.forEach((u) => { halt(u); u.order = { type: 'hold' }; }); } },
  stop: { needs: 'units', run: (state, empire, units) => { units.forEach(halt); } },
  gather: {
    needs: 'units',
    check: (state, empire, units, c) => gatherRefusal(state, empire, units, state.entities.get(c.targetId)),
    run: (state, empire, units, c) => gather(state, empire, units, state.entities.get(c.targetId)),
  },
  construct: {
    needs: 'units',
    check: (state, empire, units, c) => constructRefusal(empire, units, state.entities.get(c.targetId)),
    run: (state, empire, units, c) => construct(state, empire, units, state.entities.get(c.targetId)),
  },
  repair: {
    needs: 'units',
    check: (state, empire, units, c) => repairRefusal(state, empire, units, state.entities.get(c.targetId ?? c.buildingId)),
    run: (state, empire, units, c) => repair(state, empire, units, state.entities.get(c.targetId ?? c.buildingId)),
  },
  build: {
    needs: 'units',
    check: (state, empire, units, c) => buildRefusal(state, empire, units, c.building, c.x, c.y),
    run: (state, empire, units, c) => build(state, empire, units, c.building, c.x, c.y),
  },
  buildWall: {
    needs: 'units',
    check(state, empire, units, { tiles }, asking) {
      if (!(asking && tiles === undefined) && !(Array.isArray(tiles) && tiles.length)) return 'Choose where the wall goes';
      return buildRefusal(state, empire, units, 'wall');
    },
    run: (state, empire, units, { tiles }) => buildWall(state, empire, units, tiles.slice(0, MOST_WALLS).map((t) => ({ x: t?.x, y: t?.y }))),
  },
  rebuild: {
    needs: 'maybe units',
    check: (state, empire, units, c) => rebuildRefusal(state, empire, c.rubbleId),
    run: (state, empire, units, c) => rebuild(state, empire, units, c.rubbleId),
  },
  shelter: { needs: 'units or all villagers', check: (state, empire, units, c) => shelterRefusal(state, empire, units, c.buildingId), run: (state, empire, units, c) => shelter(state, empire, units, c.buildingId) },
  leave: { check: (state, empire, who, c) => leaveRefusal(state, empire, c.buildingId), run: (state, empire, who, c) => leave(state, empire, c.buildingId) },
  ability: { check: abilityRefusal, run: useAbility },
  autoAbility: {
    check: (state, empire, who, { on }, asking) => (typeof on === 'boolean' || (asking && on === undefined) ? null : NONSENSE),
    run(state, empire, who, { on }) { state.empires[empire].autoAbility = on; },
  },
  recoverHero: { check: recoverRefusal, run: recoverHero },
  advance: { check: advanceRefusal, run: advance },
  sendCard: { check: cardRefusal, run: sendCard },
  trade: { check: tradeRefusal, run: trade },

  relocate: {
    needs: 'building',
    check: (state, empire, building, c) => relocateRefusal(state, empire, building, c.x, c.y),
    run: (state, empire, building, c) => relocate(state, empire, unitsIn(state, empire, c.ids), building, c.x, c.y),
  },
  demolish: { needs: 'building', check: (state, empire, building) => demolishRefusal(building), run: demolish },
  upgradeTower: {
    needs: 'building',
    check: (state, empire, building, c) => upgradeRefusal(state, empire, building, c.to),
    run: (state, empire, building, c) => upgradeTower(state, empire, building, c.to),
  },
  train: {
    needs: 'building',
    check: (state, empire, building, c) => trainRefusal(state, empire, building, c.unit),
    run: (state, empire, building, c) => train(state, empire, building, c.unit),
  },
  study: { needs: 'building', check: studyRefusal, run: study },
  cancelStudy: { needs: 'building', check: (state, empire, building) => (building.study ? null : 'Nothing is being studied'), run: cancelStudy },
  postGives: { needs: 'building', check: postRefusal, run: postGives },
  cancelTrain: { needs: 'building', check: (state, empire, building) => (building.queue.length ? null : 'Nothing is being trained'), run: cancelTrain },
  rally: {
    needs: 'building',
    check(state, empire, building, c) {
      if (!trainsAt(building.type, state.empires[empire].house, building.tribe).length) return 'Nobody is trained here';
      return place(state, c) ?? (isGiven(c.targetId) && !state.entities.has(c.targetId) ? NOTHING : null);
    },
    run(state, empire, building, c) {
      building.rally = { ...placeOf(state, c), ...(isGiven(c.targetId) && { targetId: c.targetId }) };
    },
  },
};
const MOST_WALLS = 200; // tiles in one order
const isGiven = (value) => value !== undefined && value !== null;
const NOT_YOURS = 'You can only command your own people';

const unitsIn = (state, empire, ids) => [...new Set(Array.isArray(ids) ? ids : [])].map((id) => state.entities.get(id))
  .filter((u) => u?.kind === 'unit' && u.empire === empire && !u.down);
// Whom an order is for. The alarm names nobody and means every villager.
const calledBy = (state, { type, empire, ids }) => (ORDERS[type].needs === 'units or all villagers' && ids === undefined
  ? [...state.entities.values()].filter((u) => u.type === 'villager' && u.empire === empire) : unitsIn(state, empire, ids));

function halt(u) {
  u.order = null;
  u.job = null;
  u.path = [];
}

// Why an order would be refused, or null, without doing anything. With `asking`, what the order leaves out is
// not held against it, so that a button can ask before people or a place are chosen.
function refusalOf(state, command, asking) {
  const { type, empire, ids, buildingId } = command ?? {};
  if (typeof type !== 'string' || !Object.hasOwn(ORDERS, type) || !Number.isInteger(empire) || !state.empires[empire]) return NONSENSE;
  if (!state.empires[empire].alive) return 'Your empire has fallen';
  const { needs, check } = ORDERS[type];
  let who;
  if (needs === 'building') {
    who = state.entities.get(buildingId);
    if (who?.kind !== 'building') return 'Choose a building first';
    if (who.empire !== empire) return 'That building is not yours';
  } else if (needs === 'units or all villagers' && ids === undefined) {
    who = calledBy(state, command);
  } else if (needs?.startsWith('units') && !(asking && ids === undefined)) {
    who = unitsIn(state, empire, ids);
    if (!who.length) {
      const others = Array.isArray(ids) ? ids.map((id) => state.entities.get(id)).filter((u) => u?.kind === 'unit') : [];
      return !others.length ? 'Choose someone first' : others.some((u) => u.empire === empire) ? 'Your hero has fallen' : NOT_YOURS;
    }
  }
  const isPlaced = ['move', 'attackMove', 'build', 'relocate', 'rally'].includes(type);
  if (asking && ((isPlaced && type !== 'build' && type !== 'relocate' && command.x === undefined) || (type === 'attack' && command.targetId === undefined))) return null;
  if (!asking && isPlaced && command.x === undefined) return OFF_MAP;
  return check?.(state, empire, who, command, asking) ?? null;
}

// The reason an order would be refused now, or null. It cannot tell whether there is a way there.
export const whyNot = (state, empire, command) => refusalOf(state, { ...command, empire }, true);

// Returns why the command was refused, or null. Commands come from outside, so nothing in them is trusted.
function obey(state, command) {
  const refused = refusalOf(state, command, false);
  if (refused) return refused;
  const { type, empire, ids, buildingId } = command;
  const { needs, run } = ORDERS[type];
  if (needs === 'building') return run(state, empire, state.entities.get(buildingId), command) ?? null;
  const mine = calledBy(state, command);
  const before = mine.map(({ order, pace }) => ({ order, pace }));
  for (const u of mine) u.pace = null; // the order may set another
  const reason = run(state, empire, mine, command) ?? null;
  // A new order ends whatever a unit was fighting, fleeing from or guarding.
  if (needs) mine.forEach((u, i) => {
    if (u.order === before[i].order && type !== 'stop') {
      u.pace = before[i].pace;
      return;
    }
    u.foe = u.wall = u.post = u.resume = u.shun = null;
    u.astray = false;
    if (type !== 'attack') u.chase = null;
  });
  const isMixed = needs?.startsWith('units') && Array.isArray(ids) && ids.some((id) => { const u = state.entities.get(id); return u?.kind === 'unit' && u.empire !== empire; });
  return reason ?? (isMixed ? NOT_YOURS : null);
}

// The open tile closest to a unit that something closed around, or null.
function openGround(state, unit) {
  const { size } = state.map;
  const { x, y } = tileOf(unit);
  for (let r = 1; r < 12; r++) {
    let best = null;
    for (let ty = Math.max(0, y - r); ty <= Math.min(size - 1, y + r); ty++)
      for (let tx = Math.max(0, x - r); tx <= Math.min(size - 1, x + r); tx++) {
        const gap = (tx - unit.x) ** 2 + (ty - unit.y) ** 2;
        if (!isClosed(state, ty * size + tx, unit.empire) && (!best || gap < best.gap)) best = { x: tx, y: ty, gap };
      }
    if (best) return best;
  }
  return null;
}

function moveUnit(state, now, unit) {
  if (unit.down) return;
  const { size } = state.map;
  const isShut = ({ x, y }) => isClosed(state, y * size + x, unit.empire);
  if (isShut(tileOf(unit))) {
    const to = openGround(state, unit);
    if (to) Object.assign(unit, { x: to.x, y: to.y });
    reroute(state, unit);
  }
  let left = speedOf(state, now, unit) / TICKS;
  while (left > 0 && unit.path.length) {
    const [next] = unit.path;
    const dx = next.x - unit.x;
    const dy = next.y - unit.y;
    const gap = Math.sqrt(dx * dx + dy * dy);
    const part = gap <= left + 1e-9 ? 1 : left / gap;
    const to = part === 1 ? next : { x: unit.x + dx * part, y: unit.y + dy * part };
    const here = tileOf(unit);
    const there = tileOf(to);
    if (isShut(next) || (isShut(there) && (here.x !== there.x || here.y !== there.y))) {
      reroute(state, unit);
      return;
    }
    if (gap > 0) unit.facing = { x: dx / gap, y: dy / gap };
    unit.x = to.x;
    unit.y = to.y;
    left -= gap;
    if (part === 1) unit.path.shift();
  }
  if (!unit.path.length && unit.order?.type === 'move' && !unit.resume) unit.order = null;
}

// `state.events` holds what happened during this step, orders included.
export function step(state, commands = []) {
  state.events = [];
  const refused = [];
  for (const command of commands) {
    const reason = obey(state, command);
    if (reason) refused.push({ command, reason });
  }
  fight(state, (now) => { for (const e of state.entities.values()) if (e.kind === 'unit') moveUnit(state, now, e); });
  updateEconomy(state);
  if (state.tick % SIGHT_EVERY === 0) updateSight(state);
  state.tick++;
  return refused;
}
