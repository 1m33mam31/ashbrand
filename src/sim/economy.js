import {
  ALLIES, BUILDINGS, FARM, FARM_SLOTS, GROWTH, HERO_AURA, HOUSES, HUNT, MAX_POP, MAX_TURRETS, MOVE_WAIT, QUEUE_LIMIT, REPAIR_RATE, RESOURCES, SEARCH_RANGE,
  SHELTER, SILVERLEAF, SPECIALS, TICKS, TRIBES, TURRETS, UNITS, WORKS, ageFor, boostOf, buildTicksOf, buildingOf, priceOf, trainsAt,
} from './data.js';
import { apart, bestTile, claimedTiles, hasWayOut, isField as isCrop, landOf, passOf, sendTo, sendToWork, sizeOf, tileOf, tilesAt, tilesTowards, walkTo } from './path.js';
import { addBoost, cancelStudy, earnForBuilding, groundRefusal, needsAge, ruleOf, streetBonus, updateProgress } from './progress.js';

export { lightsOf, streetBonus } from './progress.js';

const LONG_AGO = -100000; // no strike or wound yet
const CREW = 3; // villagers fetched when none were chosen
const NO_WAY = 'There is no way to reach that';
const DUST = 1e-6; // stocks are sums of fractions, so 100 can be 99.9999999

const isDone = (b) => b.progress >= 1;
const isField = (b) => Boolean(BUILDINGS[b?.type]?.gives); // a crop people walk on, or a grove for wood
function listOf(state, empire, fits) {
  const found = [];
  for (const e of state.entities.values()) if (e.empire === empire && fits(e)) found.push(e);
  return found;
}
const statsOf = (state, b) => buildingOf(b.type, state.empires[b.empire].house);
export function maxHp(state, e) {
  const owner = state.empires[e.empire];
  return e.kind === 'unit' ? UNITS[e.type].hp * (1 + boostOf(owner, 'health')) : statsOf(state, e).hp * (1 + boostOf(owner, 'building'));
}
// Elves plant: their buildings grow without anyone standing by.
const growsAlone = (state, empire) => ruleOf(state, empire) === 'growth';
const villagersIn = (units) => units.filter((u) => u.type === 'villager');
const workersOn = (state, target, type) =>
  [...state.entities.values()].filter((u) => u.kind === 'unit' && u.order?.type === type && u.order.targetId === target.id);

// Rounded up, as shown on the buttons.
const share = (cost, part) => Object.fromEntries(Object.entries(cost).map(([what, amount]) => [what, Math.ceil(amount * part)]));

export function shortOf(owner, cost) {
  for (const [what, amount] of Object.entries(cost)) if (owner[what] + DUST < amount) return `Not enough ${what}`;
  return null;
}
export function pay(owner, cost) {
  const refused = shortOf(owner, cost);
  if (!refused) for (const [what, amount] of Object.entries(cost)) owner[what] = Math.max(0, owner[what] - amount);
  return refused;
}
export function refund(owner, cost) {
  for (const [what, amount] of Object.entries(cost)) owner[what] += amount;
}

function setBlocked(state, b, shut) {
  if (isCrop(b)) return;
  const wide = sizeOf(b);
  const value = !shut ? 0 : b.type === 'gate' ? passOf(b.empire) : 1;
  for (let y = b.y; y < b.y + wide; y++) for (let x = b.x; x < b.x + wide; x++) state.blocked[y * state.map.size + x] = value;
}

export function addBuilding(state, type, empire, x, y, progress) {
  const b = {
    id: state.nextId++, kind: 'building', type, empire, x, y, hp: 0, progress, queue: [], rally: null,
    hitAt: LONG_AGO, hurtAt: LONG_AGO, aim: { x: 0, y: 1 }, seen: 0,
  };
  b.hp = maxHp(state, b);
  if (type === 'ossuary') b.souls = 0;
  if (type === 'post') b.gives = 'xp';
  if (type === 'works') b.gives = 'food';
  if (type === 'lodge') b.tribe = state.villages.find((v) => v.x === x && v.y === y)?.tribe;
  if (roomIn(b)) b.inside = [];
  if (type === 'forge' || type === 'market') b.study = null;
  state.entities.set(b.id, b);
  setBlocked(state, b, true);
  if (isDone(b)) befriend(state, b);
  return b;
}

// A finished lodge has its tribe's help, for as long as it stands.
function befriend(state, b) {
  if (b.type !== 'lodge' || !TRIBES[b.tribe]) return;
  b.isFriend = true;
  addBoost(state, b.empire, TRIBES[b.tribe].boost);
}

const isWorkOn = (order, b) => order?.targetId === b.id && ['gather', 'construct', 'repair'].includes(order.type);

// Takes a building off the map. Its workers find something else to do.
export function removeBuilding(state, b) {
  setBlocked(state, b, false);
  state.entities.delete(b.id);
  updatePopCap(state, b.empire);
  if (b.isFriend) addBoost(state, b.empire, Object.fromEntries(Object.entries(TRIBES[b.tribe].boost).map(([what, amount]) => [what, -amount])));
  letOut(state, b);
  for (const u of listOf(state, b.empire, (e) => isComing(e, b))) seekShelter(state, u);
  for (const u of listOf(state, b.empire, (e) => e.kind === 'unit' && isWorkOn(e.order, b))) {
    if (u.order.type === 'gather') u.job = { targetId: b.id, type: b.type, x: b.x, y: b.y };
    if (!returnToJob(state, u)) rest(state, [u]);
  }
}

export function addUnit(state, type, empire, x, y) {
  const u = {
    id: state.nextId++, kind: 'unit', type, empire, x, y, hp: 0, order: null, job: null, path: [],
    facing: { x: 0, y: 1 }, buffs: {}, hitAt: LONG_AGO, hurtAt: LONG_AGO,
    foe: null, wall: null, post: null, chase: null, resume: null, // used by the fighting
  };
  u.hp = maxHp(state, u);
  if (type === 'hero') Object.assign(u, { abilityAt: 0, down: false });
  if (type === 'hollowed') u.risen = false;
  state.entities.set(u.id, u);
  state.empires[empire].popUsed += UNITS[type].people;
  return u;
}

export function updatePopCap(state, empire) {
  let housing = 0;
  for (const b of state.entities.values())
    if (b.kind === 'building' && b.empire === empire && isDone(b)) housing += statsOf(state, b).housing;
  state.empires[empire].popCap = Math.min(MAX_POP, housing);
}

// Whether a building can stand here; money is not checked. `ignoreId` is the building being moved, if any.
export function canPlace(state, empire, building, x, y, ignoreId) {
  if (typeof building !== 'string' || !Object.hasOwn(BUILDINGS, building) || !buildTicksOf(building)) return 'That cannot be built';
  const { size } = state.map;
  const wide = BUILDINGS[building].size;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + wide > size || y + wide > size) return 'That is off the map';
  let gone = state.entities.get(ignoreId);
  for (const e of state.entities.values()) {
    const at = e.kind === 'unit' ? tileOf(e) : e;
    const other = sizeOf(e);
    if (e === gone || at.x >= x + wide || at.y >= y + wide || at.x + other <= x || at.y + other <= y) continue;
    if (e.empire === empire && e.kind === 'unit') continue; // they step aside
    if (e.empire === empire && building === 'gate' && e.type === 'wall') gone = e; // a gate goes into a wall
    else if (e.kind === 'unit') return 'Someone is standing there';
    else return e.kind === 'building' ? 'Another building is in the way' : 'Clear the ground there first';
  }
  let land = state;
  if (gone?.kind === 'building') setBlocked(land = { ...state, blocked: state.blocked.slice() }, gone, false);
  for (let ty = y; ty < y + wide; ty++)
    for (let tx = x; tx < x + wide; tx++) if (land.blocked[ty * size + tx]) return 'Ruins are in the way';
  const refused = groundRefusal(state, building, x, y);
  return refused ?? (wallsInKeep(land, { kind: 'building', type: building, empire, x, y }) ? 'That would wall in your keep' : null);
}

// Whether the open ground around a site hangs together, so that building there cannot cut anything off.
function isHarmless({ blocked, map: { size } }, site) {
  const wide = sizeOf(site) + 1;
  const ring = [];
  for (let i = 0; i < wide; i++) ring.push([i, 0]);
  for (let i = 0; i < wide; i++) ring.push([wide, i]);
  for (let i = 0; i < wide; i++) ring.push([wide - i, wide]);
  for (let i = 0; i < wide; i++) ring.push([0, wide - i]);
  const open = ring.map(([dx, dy]) => {
    const x = site.x - 1 + dx;
    const y = site.y - 1 + dy;
    return x >= 0 && y >= 0 && x < size && y < size && !blocked[y * size + x];
  });
  return open.filter((is, i) => is && !open.at(i - 1)).length <= 1;
}

// A town must never close itself in by mistake. A gate is a way out.
function wallsInKeep(state, site) {
  if (isCrop(site) || site.type === 'gate') return false;
  const keeps = listOf(state, site.empire, (b) => b.type === 'keep');
  const touches = (b) => site.x <= b.x + 4 && site.y <= b.y + 4 && site.x + sizeOf(site) >= b.x && site.y + sizeOf(site) >= b.y;
  if (isHarmless(state, site) && !keeps.some(touches)) return false;
  const after = { ...state, blocked: state.blocked.slice() };
  setBlocked(after, site, true);
  return keeps.some((b) => !hasWayOut(after, b) && hasWayOut(state, b));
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

// Villagers gather everything, a hero only hunts.
const handsFor = (units, target) => units.filter((u) => u.type === 'villager' || (u.type === 'hero' && target?.type === 'deer'));

export function gatherRefusal(state, empire, units, target) {
  if (units && !handsFor(units, target).length) return units.some((u) => u.type === 'hero') ? 'Your hero can only hunt deer' : 'Only villagers can gather';
  if (target?.kind === 'resource') return null;
  if (!isField(target)) return 'There is nothing to gather there';
  if (target.empire !== empire) return `That ${target.type} is not yours`;
  return isDone(target) ? null : `That ${target.type} is not finished yet`;
}
export function gather(state, empire, units, target) {
  const refused = gatherRefusal(state, empire, units, target);
  if (refused) return refused;
  const villagers = handsFor(units, target);
  const notAll = villagers.length < units.length ? 'Only villagers can gather' : null;
  if (target.kind === 'resource') {
    const stuck = sendToWork(state, villagers, 'gather', resourcesNear(state, target.type, target));
    return stuck.length ? NO_WAY : notAll;
  }
  // Whoever does not fit goes on to the next nearest field. Those already on one keep their place.
  let left = villagers;
  let stuck = 0;
  for (const field of buildingsNear(state, target).filter((b) => b.type === target.type && isDone(b))) {
    const hands = workersOn(state, field, 'gather');
    const wanted = [...left.filter((u) => hands.includes(u)), ...left.filter((u) => !hands.includes(u))];
    const room = Math.max(0, FARM_SLOTS - hands.filter((u) => !left.includes(u)).length);
    const lost = sendToWork(state, wanted.slice(0, room), 'gather', [field]);
    stuck += lost.length;
    left = [...lost, ...wanted.slice(room)];
    if (!left.length) return notAll;
  }
  return stuck ? NO_WAY : `A ${target.type} only has room for ${FARM_SLOTS}`;
}

export function constructRefusal(empire, units, target) {
  if (units && !villagersIn(units).length) return 'Only villagers can build';
  if (target?.kind !== 'building') return 'There is nothing to build there';
  if (target.empire !== empire) return 'That building is not yours';
  return isDone(target) ? 'That building is already finished' : null;
}
export const construct = (state, empire, units, target) => constructRefusal(empire, units, target)
  ?? (sendToWork(state, villagersIn(units), 'construct', [target]).length ? NO_WAY : null);

// Finds a new way for a unit to do what it was told, after something was built or moved.
export function reroute(state, u) {
  const { order, job } = u;
  const target = state.entities.get(order?.targetId);
  if (order?.type === 'move' || order?.type === 'attackMove') walkTo(state, u, order);
  else if (order?.type === 'gather' && gather(state, u.empire, [u], target)) idle(u);
  else if ((order?.type === 'construct' || order?.type === 'repair') && sendToWork(state, [u], order.type, [target]).length) idle(u);
  else if (order?.type === 'shelter') seekShelter(state, u, target);
  else if (!target || order.type === 'attack') u.path = []; // the fighting finds its own way
  else u.job = job;
}

// Moves the owner's people off a new site, then lets them carry on with what they were doing.
function stepAside(state, site) {
  if (isCrop(site)) return;
  const wide = sizeOf(site);
  for (const u of listOf(state, site.empire, (e) => e.kind === 'unit')) {
    const at = tileOf(u);
    if (at.x < site.x || at.y < site.y || at.x >= site.x + wide || at.y >= site.y + wide) continue;
    const sides = tilesAt(state, site);
    if (!sides.length) continue;
    const to = bestTile(state, tilesTowards(state, sides, null, site.empire), at, claimedTiles(state, [u]));
    u.x = to.x;
    u.y = to.y;
    reroute(state, u);
  }
}

function clearRubble(state, { type, x, y }) {
  const wide = BUILDINGS[type].size;
  state.rubble = state.rubble.filter((r) =>
    r.x >= x + wide || r.y >= y + wide || r.x + BUILDINGS[r.type].size <= x || r.y + BUILDINGS[r.type].size <= y);
}

// Whether any of these can get to a site, leaving them at what they are doing.
function canGetTo(state, units, sites) {
  const before = units.map(({ order, job, path }) => ({ order, job, path }));
  const stuck = sendToWork(state, units, 'construct', sites);
  units.forEach((u, i) => Object.assign(u, before[i]));
  return stuck.length < units.length;
}

// Puts up a paid site and sends the villagers to it. If none can get there it never happened, and is refunded.
function raise(state, empire, villagers, type, x, y, cost) {
  const old = type === 'gate' && listOf(state, empire, (e) => e.type === 'wall' && e.x === x && e.y === y)[0];
  if (old) removeBuilding(state, old);
  const site = addBuilding(state, type, empire, x, y, 0);
  stepAside(state, site);
  const isBegun = growsAlone(state, empire) ? canGetTo(state, villagers, [site])
    : sendToWork(state, villagers, 'construct', [site]).length < villagers.length;
  if (isBegun) {
    clearRubble(state, site);
    return null;
  }
  setBlocked(state, site, false);
  state.entities.delete(site.id);
  if (old) {
    state.entities.set(old.id, old);
    setBlocked(state, old, true);
  }
  refund(state.empires[empire], cost);
  return NO_WAY;
}

// A turret or a race's own building may be too many. Returns why, or null.
function limitOn(state, empire, type, ignore) {
  const isOther = (e) => e.kind === 'building' && e !== ignore;
  if (SPECIALS.includes(type) && listOf(state, empire, (b) => isOther(b) && b.type === type).length) return 'You can only have one of those';
  if (TURRETS.includes(type) && listOf(state, empire, (b) => isOther(b) && (TURRETS.includes(b.type) || b.upgrade)).length >= MAX_TURRETS)
    return `You can have ${MAX_TURRETS} special turrets at most`;
  if (type === 'works' && listOf(state, empire, (b) => isOther(b) && b.type === type).length >= WORKS.most) return `You can have ${WORKS.most} of those at most`;
  return null;
}

// The checks below return a reason or null and change nothing. People or a place that are undefined are not
// checked, so that a button can ask before they are chosen.
export function buildRefusal(state, empire, units, type, x, y) {
  if (units && !villagersIn(units).length) return 'Only villagers can build';
  if (typeof type !== 'string' || !Object.hasOwn(BUILDINGS, type) || !BUILDINGS[type].buildTicks) return 'That cannot be built';
  const { house } = state.empires[empire];
  if (SPECIALS.includes(type) && HOUSES[house].special !== type) return 'Only another race can build that';
  return needsAge(state.empires[empire], ageFor(type, house)) ?? limitOn(state, empire, type) ?? (x === undefined ? null : canPlace(state, empire, type, x, y))
    ?? shortOf(state.empires[empire], buildingOf(type, house).cost);
}
export function build(state, empire, units, type, x, y) {
  const { cost } = buildingOf(type, state.empires[empire].house);
  pay(state.empires[empire], cost);
  return raise(state, empire, villagersIn(units), type, x, y, cost);
}

// Walls on every tile that can take one, as far as the wood goes.
export function buildWall(state, empire, units, tiles) {
  const owner = state.empires[empire];
  const { cost } = buildingOf('wall', owner.house);
  const villagers = villagersIn(units);
  const sites = [];
  let refused = null;
  for (const { x, y } of tiles) {
    const why = canPlace(state, empire, 'wall', x, y);
    if (why) {
      refused ??= why;
      continue;
    }
    if (pay(owner, cost)) {
      refused = 'Not enough wood for the whole wall';
      break;
    }
    sites.push(addBuilding(state, 'wall', empire, x, y, 0));
    stepAside(state, sites.at(-1));
  }
  if (!sites.length) return refused;
  // Spread along the wall; each then goes on to the nearest unfinished part.
  const stuck = growsAlone(state, empire) ? (canGetTo(state, villagers, sites) ? [] : villagers) : villagers.filter((u, i) => {
    const first = Math.floor((i * sites.length) / villagers.length);
    return sendToWork(state, [u], 'construct', [...sites.slice(first), ...sites.slice(0, first)]).length;
  });
  if (stuck.length === villagers.length) {
    for (const site of sites) {
      removeBuilding(state, site);
      refund(owner, cost);
    }
    return NO_WAY;
  }
  sites.forEach((site) => clearRubble(state, site));
  return refused?.startsWith('Not enough') ? refused : null;
}

// The villagers among these units, or if there are none the nearest ones, idle first.
function crewFor(state, empire, units, at) {
  const chosen = villagersIn(units);
  if (chosen.length) return chosen;
  const rank = (u) => (u.order ? 1000 : 0) + Math.sqrt((u.x - at.x) ** 2 + (u.y - at.y) ** 2);
  return listOf(state, empire, (u) => u.type === 'villager').sort((a, b) => rank(a) - rank(b)).slice(0, CREW);
}
const hasNobody = (state, empire) => !listOf(state, empire, (u) => u.type === 'villager').length;

const moveCost = (state, b) => (growsAlone(state, b.empire) ? {} : share(priceOf(b.type, state.empires[b.empire].house), 1 / 4));

export function relocateRefusal(state, empire, b, x, y) {
  if (b.type === 'keep') return 'The keep cannot be moved';
  if (b.type === 'lodge') return 'A lodge belongs to its village';
  if (b.upgrade) return 'Wait until the tower is changed';
  if (state.tick - b.hurtAt < MOVE_WAIT) return 'That building is under attack';
  if (x === b.x && y === b.y) return 'It already stands there';
  if (!growsAlone(state, empire) && hasNobody(state, empire)) return 'You have no villagers to put it up again';
  return (x === undefined ? null : canPlace(state, empire, b.type, x, y, b.id)) ?? shortOf(state.empires[empire], moveCost(state, b));
}

// Takes a building down and starts it again elsewhere, at half the work. It stays the same building.
export function relocate(state, empire, units, b, x, y) {
  const owner = state.empires[empire];
  const before = { x: b.x, y: b.y, progress: b.progress, moved: b.moved };
  const hands = listOf(state, empire, (u) => u.kind === 'unit' && isWorkOn(u.order, b));
  const isPlant = growsAlone(state, empire);
  const crew = isPlant || (hands.length && !units.length) ? hands : [...new Set([...crewFor(state, empire, units, { x, y }), ...hands])];
  const place = (at) => {
    setBlocked(state, b, false);
    Object.assign(b, at);
    setBlocked(state, b, true);
  };
  place({ x, y, progress: 0, moved: true });
  const scouts = isPlant ? crewFor(state, empire, units, { x, y }).filter((u) => !isUnder(u, b)) : [];
  const isCutOff = scouts.length > 0 && !canGetTo(state, scouts, [b]);
  const stuck = isCutOff ? crew : sendToWork(state, crew.filter((u) => !isUnder(u, b)), 'construct', [b]);
  if (isCutOff || (!isPlant && stuck.length === crew.length)) {
    place(before);
    hands.forEach((u) => reroute(state, u));
    return NO_WAY;
  }
  letOut(state, b, before);
  stepAside(state, b);
  sendToWork(state, crew.filter((u) => !stuck.includes(u)), 'construct', [b]);
  for (const u of hands) {
    if (stuck.includes(u)) idle(u);
  }
  pay(owner, moveCost(state, b));
  for (const { unit } of b.queue.splice(0)) refund(owner, UNITS[unit].cost);
  cancelStudy(state, empire, b);
  b.seen = 0;
  updatePopCap(state, empire);
  clearRubble(state, b);
  return null;
}
function isUnder(u, b) {
  const at = tileOf(u);
  return !isCrop(b) && at.x >= b.x && at.y >= b.y && at.x < b.x + sizeOf(b) && at.y < b.y + sizeOf(b);
}

// A finished Mason's Yard speeds up building and makes repairs free.
const hasMasons = (state, empire) => listOf(state, empire, (b) => b.type === 'masons' && isDone(b)).length > 0;
const repairCost = (state, b) => (hasMasons(state, b.empire) ? {} : priceOf(b.type, state.empires[b.empire].house));

export function repairRefusal(state, empire, units, b) {
  if (units && !villagersIn(units).length) return 'Only villagers can repair';
  if (b?.kind !== 'building') return 'There is nothing to repair there';
  if (b.empire !== empire) return 'That building is not yours';
  if (!isDone(b)) return 'That building is not finished yet';
  if (b.hp >= maxHp(state, b)) return 'That building is not damaged';
  const [short] = Object.keys(repairCost(state, b)).filter((what) => state.empires[empire][what] < 1);
  return short ? `Not enough ${short}` : null;
}
export const repair = (state, empire, units, b) =>
  (sendToWork(state, villagersIn(units), 'repair', [b]).length ? NO_WAY : null);

export function rebuildRefusal(state, empire, rubbleId) {
  const r = state.rubble.find((one) => one.id === rubbleId);
  if (!r) return 'There is nothing left to rebuild';
  if (r.empire !== empire) return 'Those ruins are not yours';
  if (hasNobody(state, empire)) return 'You have no villagers to build it';
  const owner = state.empires[empire];
  return limitOn(state, empire, r.type) ?? canPlace(state, empire, r.type, r.x, r.y) ?? shortOf(owner, share(priceOf(r.type, owner.house), 1 / 2));
}
export function rebuild(state, empire, units, rubbleId) {
  const owner = state.empires[empire];
  const { type, x, y } = state.rubble.find((one) => one.id === rubbleId);
  const cost = share(priceOf(type, owner.house), 1 / 2);
  pay(owner, cost);
  return raise(state, empire, crewFor(state, empire, units, { x, y }), type, x, y, cost);
}

export const demolishRefusal = (b) => (b.type === 'keep' ? 'The keep cannot be pulled down' : null);
export function demolish(state, empire, b) {
  for (const { unit } of b.queue) refund(state.empires[empire], UNITS[unit].cost);
  cancelStudy(state, empire, b);
  removeBuilding(state, b);
  return null;
}

export function upgradeRefusal(state, empire, b, to) {
  if (typeof to !== 'string' || !TURRETS.includes(to)) return 'A tower cannot become that';
  if (!HOUSES[state.empires[empire].house].turrets.includes(to)) return 'Only another race can build that';
  if (b.type !== 'watchtower') return 'Only a watchtower can be changed';
  if (!isDone(b)) return 'That tower is not finished yet';
  if (b.upgrade) return 'That tower is already being changed';
  const owner = state.empires[empire];
  return needsAge(owner, ageFor(to, owner.house)) ?? limitOn(state, empire, to) ?? shortOf(owner, BUILDINGS[to].cost);
}
export function upgradeTower(state, empire, b, to) {
  pay(state.empires[empire], BUILDINGS[to].cost);
  b.upgrade = { to, ticksLeft: BUILDINGS[to].upgradeTicks };
  return null;
}

export function trainRefusal(state, empire, building, unit) {
  if (!isDone(building) || !trainsAt(building.type, state.empires[empire].house, building.tribe).includes(unit)) return 'That cannot be trained here';
  const owner = state.empires[empire];
  const early = needsAge(owner, ageFor(unit, owner.house));
  if (early) return early;
  if (building.queue.length >= QUEUE_LIMIT) return 'The queue is full';
  if (building.type === 'lodge') {
    const lodges = listOf(state, empire, (b) => b.type === 'lodge' && b.tribe === building.tribe && isDone(b));
    const allies = listOf(state, empire, (u) => u.type === unit).length + lodges.reduce((n, b) => n + b.queue.length, 0);
    if (allies >= ALLIES.most * lodges.length) return `No more than ${ALLIES.most} of them come for each lodge`;
  }
  let people = owner.popUsed + UNITS[unit].people;
  for (const b of listOf(state, empire, (e) => e.kind === 'building')) for (const q of b.queue) people += UNITS[q.unit].people;
  return people > MAX_POP ? `Your town is full (${MAX_POP} people)` : shortOf(owner, UNITS[unit].cost);
}
export function train(state, empire, building, unit) {
  pay(state.empires[empire], UNITS[unit].cost);
  building.queue.push({ unit, ticksLeft: UNITS[unit].trainTicks });
  return null;
}

export function cancelTrain(state, empire, building) {
  const last = building.queue.pop();
  if (!last) return 'Nothing is being trained';
  refund(state.empires[empire], UNITS[last.unit].cost);
  return null;
}

// Whether a villager is gathering faster because their hero is near.
// Without `heroes` it looks through everything, which is quick as heroes are added before the resources.
export function isInspired(state, villager, heroes = state.entities.values()) {
  if (villager.type !== 'villager' || villager.order?.type !== 'gather' || villager.path.length) return false;
  for (const e of heroes)
    if (e.type === 'hero' && e.empire === villager.empire)
      return !e.down && (e.x - villager.x) ** 2 + (e.y - villager.y) ** 2 <= HERO_AURA.range ** 2;
  return false;
}

function harvest(state, u, target, heroes) {
  const owner = state.empires[u.empire];
  const { gives, rate } = isField(target) ? { gives: BUILDINGS[target.type].gives, rate: (target.type === 'silverleaf' ? SILVERLEAF : FARM).rate } : RESOURCES[target.type];
  const boost = (isInspired(state, u, heroes) ? HERO_AURA.bonus : 0) + boostOf(owner, 'gather') + boostOf(owner, gives);
  const most = ((u.type === 'hero' ? HUNT.rate : rate) * (1 + boost)) / TICKS;
  const taken = isField(target) ? most : Math.min(most, target.amount);
  owner[gives] += taken;
  if (isField(target)) return;
  target.amount -= taken;
  if (target.amount <= 0) useUp(state, target);
}

function useUp(state, resource) {
  state.entities.delete(resource.id);
  state.blocked[resource.y * state.map.size + resource.x] = 0;
  const next = resourcesNear(state, resource.type, resource);
  const hands = workersOn(state, resource, 'gather');
  rest(state, sendToWork(state, hands, 'gather', next));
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
  if (!building.moved) earnForBuilding(state, building);
  delete building.moved;
  befriend(state, building);
  if (building.isFriend) state.events.push({ type: 'allied', x: building.x + 1, y: building.y + 1, empire: building.empire, tribe: building.tribe });
  updatePopCap(state, building.empire);
  let crew = workersOn(state, building, 'construct');
  if (isField(building)) {
    // What was planted has nobody standing by, so the idle ones around take it up.
    if (!crew.length && growsAlone(state, building.empire))
      crew = listOf(state, building.empire, (u) => u.type === 'villager' && !u.order && apart(building, tileOf(u)) <= SEARCH_RANGE);
    // Those who worked here before it was moved come first, then those already there.
    const rank = (u) => (u.job?.targetId === building.id ? 0 : 1000) + u.path.length;
    crew.sort((a, b) => rank(a) - rank(b));
    sendToWork(state, crew.splice(0, FARM_SLOTS), 'gather', [building]);
  }
  for (const site of buildingsNear(state, building).filter((b) => !isDone(b))) crew = sendToWork(state, crew, 'construct', [site]);
  rest(state, crew.filter((u) => !returnToJob(state, u)));
}

function returnToJob(state, unit) {
  const { job } = unit;
  if (!job) return false;
  if (isField(job)) {
    const field = state.entities.get(job.targetId) ?? buildingsNear(state, { ...job, empire: unit.empire }).find((b) => b.type === job.type && isDone(b));
    return !gather(state, unit.empire, [unit], field);
  }
  return !sendToWork(state, [unit], 'gather', resourcesNear(state, job.type, job)).length;
}

// Remembers a villager's work while it runs from an attacker or fights back, and takes it up again afterwards.
export function putAside(state, u) {
  const { order } = u;
  const target = state.entities.get(order?.targetId);
  const job = order?.type === 'gather' && target ? { targetId: target.id, type: target.type, x: target.x, y: target.y } : u.job;
  u.resume = { order: order?.type === 'gather' ? null : order, job };
}
export function takeUp(state, u) {
  const { order, job } = u.resume;
  u.resume = null;
  idle(u);
  const target = state.entities.get(order?.targetId);
  const canDo = target && (order.type === 'construct' ? !isDone(target) : !repairRefusal(state, u.empire, [u], target));
  const isBack = canDo && !sendToWork(state, [u], order.type, [target]).length;
  u.job = job;
  if (!isBack && !returnToJob(state, u)) idle(u);
}

// ---- shelter ----

// How many people can hide in a building of this kind.
export const roomIn = (b) => SHELTER.room[TURRETS.includes(b.type) ? 'watchtower' : b.type] ?? 0;
const isGiven = (id) => id !== undefined && id !== null;
const isComing = (u, b) => u.order?.type === 'shelter' && u.order.targetId === b.id;

// Buildings that still have room, with how much, not counting on these units' places.
function sheltersOf(state, empire, units) {
  const free = new Map();
  for (const b of listOf(state, empire, (e) => e.inside && isDone(e))) free.set(b, roomIn(b) - b.inside.length);
  const asked = new Set(units);
  for (const u of listOf(state, empire, (e) => e.order?.type === 'shelter' && !asked.has(e))) {
    const b = state.entities.get(u.order.targetId);
    if (free.has(b)) free.set(b, free.get(b) - 1);
  }
  for (const [b, room] of free) if (room <= 0) free.delete(b);
  return free;
}

function refuseAt(state, empire, buildingId) {
  const b = state.entities.get(buildingId);
  if (b?.kind !== 'building') return 'Choose a building first';
  if (b.empire !== empire) return 'That building is not yours';
  return b.inside ? null : 'Nobody can shelter there';
}
export function shelterRefusal(state, empire, units, buildingId) {
  const people = units && villagersIn(units);
  if (people && !people.length) return units.length ? 'Only villagers can take shelter' : 'You have no villagers outside';
  const free = sheltersOf(state, empire, people ?? []);
  if (!isGiven(buildingId)) return free.size ? null : 'There is no room left to shelter in';
  const b = state.entities.get(buildingId);
  return refuseAt(state, empire, buildingId) ?? (!isDone(b) ? 'That building is not finished yet' : free.has(b) ? null : 'There is no room left there');
}
export function shelter(state, empire, units, buildingId) {
  const people = villagersIn(units);
  const left = hide(state, people, isGiven(buildingId) ? state.entities.get(buildingId) : null);
  if (left.length === people.length) return NO_WAY;
  return left.length ? 'There is not enough room for everyone' : people.length < units.length ? 'Only villagers can take shelter' : null;
}

// Sends villagers to the nearest shelters they can reach that have room, or to the one given.
// Returns those who find none; they carry on with what they were doing.
function hide(state, people, only) {
  if (!people.length) return [];
  const { size } = state.map;
  const [{ empire }] = people;
  const land = landOf(state, empire);
  const free = sheltersOf(state, empire, people);
  const pairs = [];
  for (const b of free.keys()) {
    if (only && b !== only) continue;
    const lands = new Set(tilesAt(state, b).map((t) => land[t.y * size + t.x]));
    const half = (sizeOf(b) - 1) / 2;
    for (const u of people) {
      const at = tileOf(u);
      if (lands.has(land[at.y * size + at.x])) pairs.push({ u, b, gap: (u.x - b.x - half) ** 2 + (u.y - b.y - half) ** 2 });
    }
  }
  pairs.sort((a, b) => a.gap - b.gap);
  const groups = new Map();
  const placed = new Set();
  for (const { u, b } of pairs) {
    if (!groups.has(b)) groups.set(b, []);
    if (placed.has(u) || groups.get(b).length >= free.get(b)) continue;
    placed.add(u);
    groups.get(b).push(u);
  }
  for (const [b, group] of groups) {
    const plans = group.map((u) => planOf(state, u));
    for (const u of sendToWork(state, group, 'shelter', [b])) placed.delete(u);
    group.forEach((u, i) => {
      if (!placed.has(u)) return;
      u.order.back = plans[i];
      u.job = plans[i].job;
      u.resume = null;
    });
  }
  return people.filter((u) => !placed.has(u));
}

// What someone who goes into shelter takes up again afterwards.
function planOf(state, u) {
  if (u.order?.type === 'shelter') return u.order.back;
  const { resume } = u; // set while it runs from an attacker
  if (resume) return resume;
  putAside(state, u);
  const plan = u.resume;
  u.resume = null;
  return plan;
}

function goBack(state, u, plan) {
  u.resume = plan;
  takeUp(state, u);
  if (!u.order) rest(state, [u]);
}

// Their shelter is gone, full or cut off: another one, or back to work.
function seekShelter(state, u, target) {
  const plan = u.order.back;
  if (target && !hide(state, [u], target).length) return;
  if (hide(state, [u]).length) goBack(state, u, plan);
}

function enter(state, u, b) {
  if (!b?.inside || !isDone(b) || b.inside.length >= roomIn(b)) {
    seekShelter(state, u);
    return;
  }
  state.events.push({ type: 'sheltered', x: u.x, y: u.y, empire: u.empire, id: u.id });
  state.entities.delete(u.id);
  Object.assign(u, { foe: null, wall: null, post: null, chase: null, resume: null });
  b.inside.push(u);
}

// Everyone inside steps out beside the building, or beside where it stood until now, and goes back to work.
// False while it is walled in. When an empire falls the fighting has emptied its buildings before.
function letOut(state, b, at = b) {
  if (!b.inside?.length) return true;
  const { x, y } = at;
  const sides = tilesAt(state, { ...b, x, y });
  if (!sides.length && at === b && state.entities.has(b.id)) return false;
  const doors = sides.length ? tilesTowards(state, sides, null, b.empire) : [{ x, y }];
  const claims = claimedTiles(state);
  const people = b.inside.splice(0);
  for (const u of people) {
    const door = bestTile(state, doors, { x: x + sizeOf(b), y: y + sizeOf(b) }, claims);
    claims.set(door.y * state.map.size + door.x, door.crowd + 1);
    Object.assign(u, { x: door.x, y: door.y });
    state.entities.set(u.id, u);
  }
  // Those from the same tree or mine search for it together, as many may come out at once.
  const crews = new Map();
  for (const u of people) {
    const { order, job } = u.order.back;
    if (order || !job || isField(job)) goBack(state, u, u.order.back);
    else crews.set(job.targetId, [...(crews.get(job.targetId) ?? []), u]);
  }
  for (const crew of crews.values()) {
    const [{ job }] = crew;
    crew.forEach(idle);
    rest(state, sendToWork(state, crew, 'gather', resourcesNear(state, job.type, job)));
  }
  return true;
}

// The buildings meant by `leave` that have people in them or on their way there.
function shelteredIn(state, empire, buildingId) {
  const coming = new Set(listOf(state, empire, (u) => u.order?.type === 'shelter').map((u) => u.order.targetId));
  return listOf(state, empire, (b) => b.inside && (b.inside.length || coming.has(b.id)) && (!isGiven(buildingId) || b.id === buildingId));
}
export const leaveRefusal = (state, empire, buildingId) => (isGiven(buildingId) ? refuseAt(state, empire, buildingId) : null)
  ?? (shelteredIn(state, empire, buildingId).length ? null : 'Nobody is sheltering there');
export function leave(state, empire, buildingId) {
  let isShut = false;
  for (const b of shelteredIn(state, empire, buildingId)) {
    for (const u of listOf(state, empire, (e) => isComing(e, b))) goBack(state, u, u.order.back);
    if (!letOut(state, b)) isShut = true;
  }
  return isShut ? 'There is no way out' : null;
}

function updateQueue(state, building, buildings) {
  const [first] = building.queue;
  const owner = state.empires[building.empire];
  if (first.ticksLeft > 0) first.ticksLeft = Math.max(0, first.ticksLeft - 1 - boostOf(owner, 'train') - streetBonus(state, building, buildings));
  const { people } = UNITS[first.unit];
  if (first.ticksLeft > DUST || (people && owner.popUsed + people > owner.popCap)) return;
  const unit = emerge(state, building, first.unit, building.rally);
  if (!unit) return;
  building.queue.shift();
  state.events.push({ type: 'trained', x: unit.x, y: unit.y, id: unit.id, empire: unit.empire, unit: unit.type });
}

// Someone new steps out of a building and goes to the rally point, if any. Null while it is walled in.
export function emerge(state, building, type, rally) {
  const wide = sizeOf(building);
  const door = rally ?? { x: building.x + wide, y: building.y + wide }; // the side facing the player
  const doors = tilesAt(state, building);
  if (!doors.length) return null;
  const at = bestTile(state, tilesTowards(state, doors, rally, building.empire), door, claimedTiles(state));
  const unit = addUnit(state, type, building.empire, at.x, at.y);
  if (!rally) return unit;
  if (type !== 'villager') {
    sendTo(state, [unit], rally);
    return unit;
  }
  const target = state.entities.get(rally.targetId);
  const work = target?.kind === 'building' && !isDone(target) ? construct : gather;
  const refused = work(state, building.empire, [unit], target);
  // With no room on any farm nearby, waiting at the door beats standing in someone's crops.
  if (refused && !isField(target)) sendTo(state, [unit], rally);
  return unit;
}

export function updateEconomy(state) {
  const units = [];
  const buildings = [];
  for (const e of state.entities.values()) {
    if (e.kind === 'unit') units.push(e);
    else if (e.kind === 'building') buildings.push(e);
  }
  const masons = new Set(buildings.filter((b) => b.type === 'masons' && isDone(b)).map((b) => b.empire));
  const heroes = units.filter((u) => u.type === 'hero');
  const builders = new Map();
  const menders = new Map();
  for (const u of units) {
    if (u.type === 'hero' && u.order?.type === 'gather' && u.hurtAt >= state.tick) idle(u); // leaves the deer to fight back
    if (!u.order || u.path.length) continue;
    const target = state.entities.get(u.order.targetId);
    if (u.order.type === 'gather') harvest(state, u, target, heroes);
    else if (u.order.type === 'construct') builders.set(target, (builders.get(target) ?? 0) + 1);
    else if (u.order.type === 'shelter') enter(state, u, target);
    else if (u.order.type === 'repair') menders.set(target, [...(menders.get(target) ?? []), u]);
  }
  for (const site of buildings) {
    if (isDone(site)) continue;
    const count = builders.get(site) ?? 0;
    let work = count && 1 + (count - 1) / 2;
    if (growsAlone(state, site.empire)) work += GROWTH.alone;
    if (!work) continue;
    const speed = (site.moved ? 2 : 1) * (1 + (masons.has(site.empire) ? BUILDINGS.masons.faster : 0) + boostOf(state.empires[site.empire], 'build'));
    site.progress += (work * speed) / buildTicksOf(site.type);
    if (site.progress > 1 - DUST) finish(state, site);
  }
  for (const [b, crew] of menders) mend(state, b, crew);
  updateProgress(state, units, buildings); // first, so that those who wait at the keep get free room before the queues
  for (const b of buildings) {
    if (b.queue.length) updateQueue(state, b, buildings);
    if (b.upgrade && --b.upgrade.ticksLeft <= 0) {
      b.type = b.upgrade.to;
      delete b.upgrade;
    }
    if (state.tick % TICKS || !isDone(b)) continue;
    const { mend: mends, heals } = statsOf(state, b);
    if (mends) b.hp = Math.min(maxHp(state, b), b.hp + mends);
    if (b.type === 'shrine') healNear(state, units, b, heals);
  }
}

function healNear(state, units, { empire, x, y }, range) {
  for (const u of units)
    if (u.empire === empire && !u.down && (u.x - x - 1) ** 2 + (u.y - y - 1) ** 2 <= range ** 2)
      u.hp = Math.min(maxHp(state, u), u.hp + BUILDINGS.shrine.perSecond * (1 + boostOf(state.empires[empire], 'mend')));
}

// Paid bit by bit: a whole building's worth of damage costs half its price.
function mend(state, b, crew) {
  const hp = maxHp(state, b);
  const healed = Math.min(((1 + (crew.length - 1) / 2) * REPAIR_RATE) / TICKS, hp - b.hp);
  const cost = Object.entries(repairCost(state, b)).map(([what, amount]) => [what, (amount * healed) / hp / 2]);
  const refused = pay(state.empires[b.empire], Object.fromEntries(cost));
  if (!refused) b.hp += healed;
  if (!refused && hp - b.hp > DUST) return;
  if (!refused) b.hp = hp;
  rest(state, workersOn(state, b, 'repair').filter((u) => !returnToJob(state, u)));
}
