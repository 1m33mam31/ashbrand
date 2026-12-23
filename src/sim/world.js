import { START, TICKS, UNITS, BUILDINGS } from './data.js';
import { generateMap } from './map.js';
import { sendTo, tileOf, walkTo } from './path.js';
import { addBuilding, addUnit, build, cancelTrain, construct, gather, train, updateEconomy, updatePopCap } from './economy.js';

export function createWorld(seed) {
  const map = generateMap(seed);
  const state = { tick: 0, map, blocked: Uint8Array.from(map.blocked), empires: [], entities: new Map(), nextId: 1 };
  map.starts.forEach((start, id) => {
    const { food, wood, silver } = START;
    state.empires.push({ id, food, wood, silver, popUsed: 0, popCap: 0 });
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
  return state;
}

// The tile meant by a command, or null if it is not on the map.
function placeOf(state, { x, y }) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const at = tileOf({ x, y });
  return at.x >= 0 && at.y >= 0 && at.x < state.map.size && at.y < state.map.size ? at : null;
}

// Orders to units: (state, empire, units, command) -> reason or null.
const UNIT_ORDERS = {
  move(state, empire, units, command) {
    const at = placeOf(state, command);
    if (!at) return 'That is off the map';
    sendTo(state, units, at);
    return null;
  },
  stop(state, empire, units) {
    for (const u of units) {
      u.order = null;
      u.job = null;
      u.path = [];
    }
    return null;
  },
  gather: (state, empire, units, c) => gather(state, empire, units, state.entities.get(c.targetId)),
  construct: (state, empire, units, c) => construct(state, empire, units, state.entities.get(c.targetId)),
  build: (state, empire, units, c) => build(state, empire, units, c.building, c.x, c.y),
};

// Orders to one building: (state, empire, building, command) -> reason or null.
const BUILDING_ORDERS = {
  train: (state, empire, building, c) => train(state, empire, building, c.unit),
  cancelTrain,
  rally(state, empire, building, command) {
    if (!BUILDINGS[building.type].trains) return 'Nobody is trained here';
    const at = placeOf(state, command);
    if (!at) return 'That is off the map';
    const { targetId } = command;
    if (targetId === undefined || targetId === null) building.rally = at;
    else if (state.entities.has(targetId)) building.rally = { ...at, targetId };
    else return 'There is nothing there';
    return null;
  },
};

// Returns why the command was refused, or null. Commands come from outside, so nothing in them is trusted.
function obey(state, command) {
  const { type, empire, ids, buildingId } = command ?? {};
  if (typeof type !== 'string' || !Number.isInteger(empire) || !state.empires[empire]) return 'That order makes no sense';
  if (Object.hasOwn(BUILDING_ORDERS, type)) {
    const building = state.entities.get(buildingId);
    if (building?.kind !== 'building') return 'Choose a building first';
    if (building.empire !== empire) return 'That building is not yours';
    return BUILDING_ORDERS[type](state, empire, building, command);
  }
  if (!Object.hasOwn(UNIT_ORDERS, type)) return 'That order makes no sense';
  if (!Array.isArray(ids)) return 'Choose someone first';
  const units = [...new Set(ids)].map((id) => state.entities.get(id)).filter((u) => u?.kind === 'unit');
  const mine = units.filter((u) => u.empire === empire);
  const notMine = 'You can only command your own people';
  if (!mine.length) return units.length ? notMine : 'Choose someone first';
  return UNIT_ORDERS[type](state, empire, mine, command) ?? (mine.length < units.length ? notMine : null);
}

// Finds a new way after something was built across the old one.
function reroute(state, unit) {
  const { order } = unit;
  if (order.type === 'move') {
    walkTo(state, unit, order);
    return;
  }
  const work = order.type === 'gather' ? gather : construct;
  if (work(state, unit.empire, [unit], state.entities.get(order.targetId))) UNIT_ORDERS.stop(state, unit.empire, [unit]);
}

function moveUnit(state, unit) {
  const { size } = state.map;
  const isBlocked = ({ x, y }) => state.blocked[y * size + x];
  let left = UNITS[unit.type].speed / TICKS;
  while (left > 0 && unit.path.length) {
    const [next] = unit.path;
    const dx = next.x - unit.x;
    const dy = next.y - unit.y;
    const gap = Math.sqrt(dx * dx + dy * dy);
    const part = gap <= left + 1e-9 ? 1 : left / gap;
    const to = part === 1 ? next : { x: unit.x + dx * part, y: unit.y + dy * part };
    const here = tileOf(unit);
    const there = tileOf(to);
    if (isBlocked(next) || (isBlocked(there) && (here.x !== there.x || here.y !== there.y))) {
      reroute(state, unit);
      return;
    }
    unit.x = to.x;
    unit.y = to.y;
    left -= gap;
    if (part === 1) unit.path.shift();
  }
  if (!unit.path.length && unit.order?.type === 'move') unit.order = null;
}

export function step(state, commands = []) {
  const refused = [];
  for (const command of commands) {
    const reason = obey(state, command);
    if (reason) refused.push({ command, reason });
  }
  for (const e of state.entities.values()) if (e.kind === 'unit') moveUnit(state, e);
  updateEconomy(state);
  state.tick++;
  return refused;
}
