import { BUILDINGS, FARM, FARM_SLOTS, HERO_AURA, MAX_POP, QUEUE_LIMIT, RESOURCES, SEARCH_RANGE, TICKS, UNITS } from './data.js';
import { apart, bestTile, claimedTiles, hasWayOut, sendTo, sendToWork, sizeOf, tileOf, tilesAt, tilesTowards } from './path.js';

const DUST = 1e-6; // stocks are sums of fractions, so 100 can be 99.9999999

const isDone = (b) => b.progress >= 1;
const villagersIn = (units) => units.filter((u) => u.type === 'villager');
const workersOn = (state, target, type) =>
  [...state.entities.values()].filter((u) => u.kind === 'unit' && u.order?.type === type && u.order.targetId === target.id);

function pay(empire, cost) {
  for (const [what, amount] of Object.entries(cost)) if (empire[what] + DUST < amount) return `Not enough ${what}`;
  for (const [what, amount] of Object.entries(cost)) empire[what] = Math.max(0, empire[what] - amount);
  return null;
}

function setBlocked(state, b, value) {
  if (b.type === 'farm') return;
  const wide = sizeOf(b);
  for (let y = b.y; y < b.y + wide; y++) for (let x = b.x; x < b.x + wide; x++) state.blocked[y * state.map.size + x] = value;
}

export function addBuilding(state, type, empire, x, y, progress) {
  const b = { id: state.nextId++, kind: 'building', type, empire, x, y, hp: BUILDINGS[type].hp, progress, queue: [], rally: null };
  state.entities.set(b.id, b);
  setBlocked(state, b, 1);
  return b;
}

export function addUnit(state, type, empire, x, y) {
  const u = { id: state.nextId++, kind: 'unit', type, empire, x, y, hp: UNITS[type].hp, order: null, job: null, path: [] };
  state.entities.set(u.id, u);
  state.empires[empire].popUsed += UNITS[type].people;
  return u;
}

export function updatePopCap(state, empire) {
  let housing = 0;
  for (const b of state.entities.values())
    if (b.kind === 'building' && b.empire === empire && isDone(b)) housing += BUILDINGS[b.type].housing;
  state.empires[empire].popCap = Math.min(MAX_POP, housing);
}

export function canPlace(state, empire, building, x, y) {
  if (typeof building !== 'string' || !Object.hasOwn(BUILDINGS, building) || !BUILDINGS[building].buildTicks) return 'That cannot be built';
  const { size } = state.map;
  const wide = BUILDINGS[building].size;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + wide > size || y + wide > size) return 'That is off the map';
  for (const e of state.entities.values()) {
    const at = e.kind === 'unit' ? tileOf(e) : e;
    const other = sizeOf(e);
    if (at.x >= x + wide || at.y >= y + wide || at.x + other <= x || at.y + other <= y) continue;
    if (e.kind === 'unit') {
      if (e.empire === empire) continue; // they step aside
      return 'Someone is standing there';
    }
    return e.kind === 'building' ? 'Another building is in the way' : 'Clear the ground there first';
  }
  for (let ty = y; ty < y + wide; ty++)
    for (let tx = x; tx < x + wide; tx++) if (state.blocked[ty * size + tx]) return 'Ruins are in the way';
  return wallsInKeep(state, empire, { kind: 'building', type: building, x, y }) ? 'That would wall in your keep' : null;
}

// Nothing can be pulled down, so a town must never close itself in.
function wallsInKeep(state, empire, site) {
  if (site.type === 'farm') return false;
  const after = { ...state, blocked: state.blocked.slice() };
  setBlocked(after, site, 1);
  return [...state.entities.values()].some((b) =>
    b.type === 'keep' && b.empire === empire && !hasWayOut(after, b) && hasWayOut(state, b));
}

// Resources of one type around a place, nearest first.
// shortcut: looks at every resource, but only when an order is given or one runs out; index by tile if maps grow.
function resourcesNear(state, type, at) {
  const gap = (r) => (r.x - at.x) ** 2 + (r.y - at.y) ** 2;
  return [...state.entities.values()]
    .filter((r) => r.kind === 'resource' && r.type === type && apart(r, at) <= SEARCH_RANGE)
    .sort((a, b) => gap(a) - gap(b));
}

// Buildings of the same owner around one, itself included, nearest first.
function buildingsNear(state, { x, y, empire }) {
  const gap = (b) => (b.x - x) ** 2 + (b.y - y) ** 2;
  return [...state.entities.values()]
    .filter((b) => b.kind === 'building' && b.empire === empire && apart(b, { x, y }) <= SEARCH_RANGE)
    .sort((a, b) => gap(a) - gap(b));
}

export function gather(state, empire, units, target) {
  const villagers = villagersIn(units);
  if (!villagers.length) return 'Only villagers can gather';
  const notAll = villagers.length < units.length ? 'Only villagers can gather' : null;
  if (target?.kind === 'resource') {
    const stuck = sendToWork(state, villagers, 'gather', resourcesNear(state, target.type, target));
    return stuck.length ? 'There is no way to reach that' : notAll;
  }
  if (target?.type !== 'farm') return 'There is nothing to gather there';
  if (target.empire !== empire) return 'That farm is not yours';
  if (!isDone(target)) return 'That farm is not finished yet';
  // Whoever does not fit goes on to the next nearest farm. Those already on a farm keep their place.
  let left = villagers;
  let stuck = 0;
  for (const farm of buildingsNear(state, target).filter((b) => b.type === 'farm' && isDone(b))) {
    const hands = workersOn(state, farm, 'gather');
    const wanted = [...left.filter((u) => hands.includes(u)), ...left.filter((u) => !hands.includes(u))];
    const room = Math.max(0, FARM_SLOTS - hands.filter((u) => !left.includes(u)).length);
    const lost = sendToWork(state, wanted.slice(0, room), 'gather', [farm]);
    stuck += lost.length;
    left = [...lost, ...wanted.slice(room)];
    if (!left.length) return notAll;
  }
  return stuck ? 'There is no way to reach that' : `A farm only has room for ${FARM_SLOTS}`;
}

export function construct(state, empire, units, target) {
  const villagers = villagersIn(units);
  if (!villagers.length) return 'Only villagers can build';
  if (target?.kind !== 'building') return 'There is nothing to build there';
  if (target.empire !== empire) return 'That building is not yours';
  if (isDone(target)) return 'That building is already finished';
  return sendToWork(state, villagers, 'construct', [target]).length ? 'There is no way to reach that' : null;
}

// Moves the owner's people off a new site, then lets them carry on with what they were doing.
function stepAside(state, site) {
  if (site.type === 'farm') return;
  const wide = sizeOf(site);
  for (const u of state.entities.values()) {
    const at = u.kind === 'unit' && tileOf(u);
    if (!at || at.x < site.x || at.y < site.y || at.x >= site.x + wide || at.y >= site.y + wide) continue;
    const sides = tilesAt(state, site);
    if (!sides.length) continue;
    const to = bestTile(state, tilesTowards(state, sides), at, claimedTiles(state, [u]));
    u.x = to.x;
    u.y = to.y;
    u.path = [];
    if (!u.order) continue;
    const target = state.entities.get(u.order.targetId);
    if (u.order.type === 'move') sendTo(state, [u], u.order);
    else if ((u.order.type === 'gather' ? gather : construct)(state, u.empire, [u], target)) idle(u);
  }
}

export function build(state, empire, units, type, x, y) {
  const villagers = villagersIn(units);
  if (!villagers.length) return 'Only villagers can build';
  const owner = state.empires[empire];
  const refused = canPlace(state, empire, type, x, y) ?? pay(owner, BUILDINGS[type].cost);
  if (refused) return refused;
  const site = addBuilding(state, type, empire, x, y, 0);
  stepAside(state, site);
  if (sendToWork(state, villagers, 'construct', [site]).length < villagers.length) return null;
  // Nobody can get there, so it never happened.
  setBlocked(state, site, 0);
  state.entities.delete(site.id);
  for (const [what, amount] of Object.entries(BUILDINGS[type].cost)) owner[what] += amount;
  return 'There is no way to reach that';
}

export function train(state, empire, building, unit) {
  const trains = BUILDINGS[building.type].trains ?? [];
  if (!isDone(building) || !trains.includes(unit)) return 'That cannot be trained here';
  if (building.queue.length >= QUEUE_LIMIT) return 'The queue is full';
  const owner = state.empires[empire];
  let people = owner.popUsed + UNITS[unit].people;
  for (const b of state.entities.values())
    if (b.kind === 'building' && b.empire === empire) for (const q of b.queue) people += UNITS[q.unit].people;
  if (people > MAX_POP) return `Your town is full (${MAX_POP} people)`;
  const refused = pay(owner, UNITS[unit].cost);
  if (!refused) building.queue.push({ unit, ticksLeft: UNITS[unit].trainTicks });
  return refused;
}

export function cancelTrain(state, empire, building) {
  const last = building.queue.pop();
  if (!last) return 'Nothing is being trained';
  for (const [what, amount] of Object.entries(UNITS[last.unit].cost)) state.empires[empire][what] += amount;
  return null;
}

// Whether a villager is gathering faster because their hero is near.
// shortcut: takes the first hero found, which is quick as heroes are added before the resources; one per empire.
export function isInspired(state, villager) {
  if (villager.order?.type !== 'gather' || villager.path.length) return false;
  for (const e of state.entities.values())
    if (e.type === 'hero' && e.empire === villager.empire)
      return (e.x - villager.x) ** 2 + (e.y - villager.y) ** 2 <= HERO_AURA.range ** 2;
  return false;
}

function harvest(state, villager, target) {
  const owner = state.empires[villager.empire];
  const speed = (isInspired(state, villager) ? 1 + HERO_AURA.bonus : 1) / TICKS;
  if (target.type === 'farm') {
    owner[FARM.gives] += FARM.rate * speed;
    return;
  }
  const { gives, rate } = RESOURCES[target.type];
  const taken = Math.min(rate * speed, target.amount);
  owner[gives] += taken;
  target.amount -= taken;
  if (target.amount <= 0) useUp(state, target);
}

function useUp(state, resource) {
  state.entities.delete(resource.id);
  state.blocked[resource.y * state.map.size + resource.x] = 0;
  const next = resourcesNear(state, resource.type, resource);
  rest(state, sendToWork(state, workersOn(state, resource, 'gather'), 'gather', next));
  for (const b of state.entities.values())
    if (b.kind === 'building' && b.rally?.targetId === resource.id)
      b.rally = next.length ? { x: next[0].x, y: next[0].y, targetId: next[0].id } : { x: b.rally.x, y: b.rally.y };
}

function idle(unit) {
  unit.order = null;
  unit.job = null;
  unit.path = [];
}

// Leaves units idle, moving those who share a tile to free ones close by.
function rest(state, units) {
  const { size } = state.map;
  units.forEach(idle);
  const claims = claimedTiles(state, units);
  for (const u of units) {
    const at = tileOf(u);
    const i = at.y * size + at.x;
    if (claims.has(i)) sendTo(state, [u], at);
    else claims.set(i, 1);
  }
}

function finish(state, building) {
  building.progress = 1;
  updatePopCap(state, building.empire);
  let crew = workersOn(state, building, 'construct');
  if (building.type === 'farm') {
    crew.sort((a, b) => a.path.length - b.path.length); // those already there come first
    sendToWork(state, crew.splice(0, FARM_SLOTS), 'gather', [building]);
  }
  for (const site of buildingsNear(state, building).filter((b) => !isDone(b))) crew = sendToWork(state, crew, 'construct', [site]);
  rest(state, crew.filter((u) => !returnToJob(state, u)));
}

function returnToJob(state, unit) {
  const { job } = unit;
  if (!job) return false;
  if (job.type === 'farm') return !gather(state, unit.empire, [unit], state.entities.get(job.targetId));
  return !sendToWork(state, [unit], 'gather', resourcesNear(state, job.type, job)).length;
}

function updateQueue(state, building) {
  const [first] = building.queue;
  const owner = state.empires[building.empire];
  if (first.ticksLeft > 0) first.ticksLeft--;
  if (first.ticksLeft > 0 || owner.popUsed + UNITS[first.unit].people > owner.popCap) return;
  const { rally } = building;
  const wide = sizeOf(building);
  const door = rally ?? { x: building.x + wide, y: building.y + wide }; // the side facing the player
  const doors = tilesAt(state, building);
  if (!doors.length) return; // walled in: waits until there is room
  const at = bestTile(state, tilesTowards(state, doors, rally), door, claimedTiles(state));
  building.queue.shift();
  const unit = addUnit(state, first.unit, building.empire, at.x, at.y);
  if (!rally) return;
  const target = state.entities.get(rally.targetId);
  const work = target?.kind === 'building' && !isDone(target) ? construct : gather;
  const refused = work(state, building.empire, [unit], target);
  // With no room on any farm nearby, waiting at the door beats standing in someone's crops.
  if (refused && target?.type !== 'farm') sendTo(state, [unit], rally);
}

export function updateEconomy(state) {
  const units = [];
  const buildings = [];
  for (const e of state.entities.values()) {
    if (e.kind === 'unit') units.push(e);
    else if (e.kind === 'building') buildings.push(e);
  }
  const builders = new Map();
  for (const u of units) {
    if (!u.order || u.path.length) continue;
    const target = state.entities.get(u.order.targetId);
    if (u.order.type === 'gather') harvest(state, u, target);
    else if (u.order.type === 'construct') builders.set(target, (builders.get(target) ?? 0) + 1);
  }
  for (const [site, count] of builders) {
    site.progress += (1 + (count - 1) / 2) / BUILDINGS[site.type].buildTicks;
    if (site.progress > 1 - DUST) finish(state, site);
  }
  for (const b of buildings) if (b.queue.length) updateQueue(state, b);
}
