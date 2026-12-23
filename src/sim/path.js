import { BUILDINGS } from './data.js';

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const CROWD_RANGE = 4; // how far villagers spill over when every side of a tree or bush is taken
const TOGETHER = 6; // groups this large share one search
const STRIDE = 6; // tiles between the points where they line up again
export const isLarge = (u) => ['cavalry', 'bloodrider', 'ram', 'hero'].includes(u.type); // these take more room

// Scratch space, reused so that a search allocates nothing.
let room = 0;
let cost, cameFrom, done, heapKey, heapTile;
function reserve(tiles) {
  if (tiles > room) {
    room = tiles;
    cost = new Float64Array(tiles);
    cameFrom = new Int32Array(tiles);
    done = new Uint8Array(tiles);
    heapKey = new Float64Array(tiles * 8);
    heapTile = new Int32Array(tiles * 8);
  }
  cost.fill(Infinity, 0, tiles);
  done.fill(0, 0, tiles);
}

function push(length, key, tile) {
  let i = length;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heapKey[up] <= key) break;
    heapKey[i] = heapKey[up];
    heapTile[i] = heapTile[up];
    i = up;
  }
  heapKey[i] = key;
  heapTile[i] = tile;
}

// Moves the last item into the gap at the top. `length` is the new length.
function dropTop(length) {
  const key = heapKey[length];
  const tile = heapTile[length];
  let i = 0;
  for (;;) {
    let child = 2 * i + 1;
    if (child >= length) break;
    if (child + 1 < length && heapKey[child + 1] < heapKey[child]) child++;
    if (heapKey[child] >= key) break;
    heapKey[i] = heapKey[child];
    heapTile[i] = heapTile[child];
    i = child;
  }
  heapKey[i] = key;
  heapTile[i] = tile;
}

// Tiles looked at so far by all searches; the fighting uses it to share out its searching over ticks.
export let searched = 0;

// Looks outward from `start` in order of cost plus guess, until `visit` returns true.
function search(blocked, size, start, pass, guess, visit) {
  reserve(size * size);
  let length = 1;
  heapKey[0] = 0;
  heapTile[0] = start;
  cost[start] = 0;
  while (length > 0) {
    const at = heapTile[0];
    dropTop(--length);
    if (done[at]) continue;
    done[at] = 1;
    searched++;
    const x = at % size;
    const y = (at - x) / size;
    if (visit(at, x, y)) return;
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const next = ny * size + nx;
      if (done[next] || (blocked[next] && blocked[next] !== pass)) continue;
      if (dx && dy && (isShut(blocked, y * size + nx, pass) || isShut(blocked, ny * size + x, pass))) continue;
      const total = cost[at] + (dx && dy ? Math.SQRT2 : 1);
      if (total >= cost[next]) continue;
      cost[next] = total;
      cameFrom[next] = at;
      push(length++, total + guess(nx, ny), next);
    }
  }
}

// A gate is 2 + its empire, and open to that empire alone. `pass` is that number for whoever is walking.
export const passOf = (empire) => 2 + empire;
const isShut = (blocked, i, pass) => blocked[i] !== 0 && blocked[i] !== pass;
export const isClosed = (state, i, empire) => isShut(state.blocked, i, passOf(empire));

// Tiles after `from`, ending at `to` or at the reachable tile nearest to it. Gives up after `limit` tiles.
export function findPath(blocked, size, from, to, pass, limit = Infinity) {
  const start = from.y * size + from.x;
  const guess = (x, y) => {
    const dx = Math.abs(x - to.x);
    const dy = Math.abs(y - to.y);
    // Slightly high, so that equally short routes are not all explored.
    return (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) * 1.001;
  };
  let best = start;
  let bestGap = Infinity;
  search(blocked, size, start, pass, guess, (at, x, y) => {
    const gap = (x - to.x) ** 2 + (y - to.y) ** 2;
    if (gap < bestGap) {
      best = at;
      bestGap = gap;
    }
    return gap === 0 || --limit <= 0;
  });
  const path = [];
  for (let at = best; at !== start; at = cameFrom[at]) path.push({ x: at % size, y: Math.floor(at / size) });
  return path.reverse();
}

// Tiles after `from` in a straight line to `to`, or null if something is in the way.
function lineTo(blocked, size, from, to, pass) {
  const steps = apart(from, to);
  const line = [];
  let at = from;
  for (let k = 1; k <= steps; k++) {
    const next = { x: Math.round(from.x + ((to.x - from.x) * k) / steps) + 0, y: Math.round(from.y + ((to.y - from.y) * k) / steps) + 0 };
    if (isShut(blocked, next.y * size + next.x, pass) || isShut(blocked, at.y * size + next.x, pass) || isShut(blocked, next.y * size + at.x, pass)) return null;
    line.push(at = next);
  }
  return line;
}

// Paths for a whole group from one search: outward from the middle of their goals. Everyone follows it from
// where they stand, but to the side by as much as their goal is, so that they walk in ranks, not in one file.
function walkTogether(state, units, goals, middle, pass) {
  const { blocked, map: { size } } = state;
  const starts = units.map(tileOf);
  const wanted = new Set(starts.map((t) => t.y * size + t.x));
  const end = middle.y * size + middle.x;
  search(blocked, size, end, pass, () => 0, (at) => wanted.delete(at) && !wanted.size);
  const trunks = starts.map((t) => {
    const trunk = [];
    for (let at = t.y * size + t.x; at !== end && Number.isFinite(cost[at]);) {
      at = cameFrom[at];
      trunk.push({ x: at % size, y: Math.floor(at / size) });
    }
    return trunk;
  });
  const go = (from, to) => lineTo(blocked, size, from, to, pass) ?? findPath(blocked, size, from, to, pass);
  units.forEach((u, i) => {
    const trunk = trunks[i];
    const aside = { x: goals[i].x - middle.x, y: goals[i].y - middle.y };
    const path = [];
    let at = starts[i];
    for (let k = STRIDE - 1; k < trunk.length && apart(trunk[k], middle) > apart(goals[i], middle) + 1; k += STRIDE) {
      const lane = { x: trunk[k].x + aside.x, y: trunk[k].y + aside.y };
      const isOnMap = lane.x >= 0 && lane.y >= 0 && lane.x < size && lane.y < size;
      path.push(...((isOnMap && lineTo(blocked, size, at, lane, pass)) || go(at, trunk[k])));
      at = path.at(-1) ?? at;
    }
    path.push(...go(at, goals[i]));
    u.path = path.length || (u.x === starts[i].x && u.y === starts[i].y) ? path : [starts[i]];
  });
}

let floodQueue = new Int32Array(0);
const queueFor = (tiles) => (floodQueue.length >= tiles ? floodQueue : (floodQueue = new Int32Array(tiles)));

// Visits every tile connected to `from`, closest first, until `visit` returns true.
// Four directions are enough: a diagonal step always needs both of its sides open.
function flood(blocked, size, from, pass, visit) {
  const seen = new Uint8Array(size * size);
  const queue = queueFor(size * size);
  queue[0] = from.y * size + from.x;
  seen[queue[0]] = 1;
  for (let i = 0, length = 1; i < length; i++) {
    const at = queue[i];
    const x = at % size;
    const y = (at - x) / size;
    if (visit?.(x, y)) break;
    for (let side = 0; side < 4; side++) {
      const nx = x + STEPS[side][0];
      const ny = y + STEPS[side][1];
      const next = ny * size + nx;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size || isShut(blocked, next, pass) || seen[next]) continue;
      seen[next] = 1;
      queue[length++] = next;
    }
  }
  return seen;
}

export const sizeOf = (e) => (e.kind === 'building' ? BUILDINGS[e.type].size : 1);
export const tileOf = (u) => ({ x: Math.round(u.x) + 0, y: Math.round(u.y) + 0 }); // + 0 turns -0 into 0
export const apart = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const gapTo = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

// How many units, other than `except`, stand on each tile or are heading for it.
export function claimedTiles(state, except = []) {
  const claims = new Map();
  for (const u of state.entities.values()) {
    if (u.kind !== 'unit' || except.includes(u)) continue;
    const { x, y } = u.path.at(-1) ?? tileOf(u);
    const i = y * state.map.size + x;
    claims.set(i, (claims.get(i) ?? 0) + 1);
  }
  return claims;
}

// Tiles open to an empire to work a target from: its surroundings, or the inside of a farm.
export function tilesAt(state, target, empire = target.empire) {
  const { size } = state.map;
  const inside = target.type === 'farm';
  const edge = inside ? 0 : 1;
  const wide = sizeOf(target);
  const tiles = [];
  for (let y = target.y - edge; y < target.y + wide + edge; y++)
    for (let x = target.x - edge; x < target.x + wide + edge; x++)
      if (x >= 0 && y >= 0 && x < size && y < size && !isClosed(state, y * size + x, empire)) tiles.push({ x, y });
  return tiles;
}

// The separate stretches of open ground that these tiles are on, with how many tiles each has.
function groundsAt({ blocked, map: { size } }, tiles, empire) {
  const grounds = [];
  for (const t of tiles) {
    if (grounds.some((g) => g.seen[t.y * size + t.x])) continue;
    const ground = { count: 0 };
    ground.seen = flood(blocked, size, t, passOf(empire), () => { ground.count++; });
    grounds.push(ground);
  }
  return grounds;
}

// Those of the tiles from which `to` can be reached, or else those on the largest ground.
export function tilesTowards(state, tiles, to, empire) {
  const { size } = state.map;
  const reach = (ground) => {
    let best = 0;
    if (to) for (let y = Math.max(0, to.y - 1); y <= Math.min(size - 1, to.y + 1); y++)
      for (let x = Math.max(0, to.x - 1); x <= Math.min(size - 1, to.x + 1); x++)
        if (ground.seen[y * size + x]) best = Math.max(best, x === to.x && y === to.y ? 2 : 1);
    return best;
  };
  const [best] = groundsAt(state, tiles, empire).sort((a, b) => reach(b) - reach(a) || b.count - a.count);
  return tiles.filter((t) => best.seen[t.y * size + t.x]);
}

// Whether people leaving a building can get to most of the map.
export function hasWayOut(state, building) {
  let open = 0;
  for (const shut of state.blocked) if (!shut) open++;
  return groundsAt(state, tilesAt(state, building), building.empire).some((g) => g.count > open / 2);
}

// The least crowded tile, then the nearest.
export function bestTile(state, tiles, to, claims) {
  let best = null;
  for (const { x, y } of tiles) {
    const crowd = claims.get(y * state.map.size + x) ?? 0;
    const gap = gapTo({ x, y }, to);
    if (!best || crowd < best.crowd || (crowd === best.crowd && gap < best.gap)) best = { x, y, crowd, gap };
  }
  return best;
}

export function walkTo(state, unit, to) {
  const from = tileOf(unit);
  unit.path = findPath(state.blocked, state.map.size, from, to, passOf(unit.empire));
  if (!unit.path.length && (unit.x !== from.x || unit.y !== from.y)) unit.path = [from];
}

// Sends units of one empire to a place, each to a tile of its own.
export function sendTo(state, units, target, type = 'move') {
  if (!units.length) return;
  const pass = passOf(units[0].empire);
  const { blocked, map: { size } } = state;
  const claims = claimedTiles(state, units);
  let left = units;
  while (left.length) {
    // One flood finds the closest reachable tile for everyone who shares the first unit's ground.
    let goal;
    let goalGap = Infinity;
    const ground = flood(blocked, size, tileOf(left[0]), pass, (x, y) => {
      const gap = gapTo({ x, y }, target);
      if (gap < goalGap) {
        goal = { x, y };
        goalGap = gap;
      }
      return goalGap === 0 && left.length === 1;
    });
    const isHere = (u) => { const t = tileOf(u); return ground[t.y * size + t.x]; };
    const group = left.filter(isHere);
    left = left.filter((u) => !isHere(u));

    const goals = [];
    // Soldiers stand in loose ranks, riders looser still. Without room for that they close up.
    const isLoose = group.every((u) => u.type === 'villager') ? () => true
      : group.filter(isLarge).length > group.length / 2 ? (x, y) => (x - goal.x) % 2 === 0 && (y - goal.y) % 2 === 0
        : (x, y) => (x - goal.x + y - goal.y) % 2 === 0;
    for (const fits of [isLoose, (x, y) => !isLoose(x, y)]) {
      if (goals.length === group.length) break;
      let most = group.length * 8; // tiles
      flood(blocked, size, goal, pass, (x, y) => {
        if (!claims.has(y * size + x) && fits(x, y)) goals.push({ x, y });
        return goals.length === group.length || (fits === isLoose && --most <= 0);
      });
    }
    while (goals.length < group.length) goals.push(goal);

    // Swap goals while that shortens the walk; routes that cross always can.
    for (let swapped = true; swapped;) {
      swapped = false;
      for (let i = 1; i < group.length; i++) for (let j = 0; j < i; j++) {
        const now = gapTo(group[i], goals[i]) + gapTo(group[j], goals[j]);
        if (gapTo(group[i], goals[j]) + gapTo(group[j], goals[i]) > now - 1e-6) continue;
        [goals[i], goals[j]] = [goals[j], goals[i]];
        swapped = true;
      }
    }
    group.forEach((u, i) => {
      u.order = { type, ...goals[i] };
      u.job = null;
      if (group.length < TOGETHER) walkTo(state, u, goals[i]);
      claims.set(goals[i].y * size + goals[i].x, 1);
    });
    if (group.length >= TOGETHER) walkTogether(state, group, goals, goal, pass);
  }
}

// What a builder goes back to afterwards. The place is kept too, as a tree may be gone by then.
function jobOf(state, { order, job }) {
  if (order?.type === 'construct' || order?.type === 'repair') return job;
  if (order?.type !== 'gather') return null;
  const target = state.entities.get(order.targetId);
  if (!target) return null;
  const { id, type, x, y } = target;
  return { targetId: id, type, x, y };
}

// Sends each unit to the first target with a free side it can reach. Targets are in order of preference.
// Returns the units that can reach none; their orders are left alone.
export function sendToWork(state, units, type, targets) {
  if (!units.length) return [];
  const { blocked, map: { size } } = state;
  const { empire } = units[0];
  const claims = claimedTiles(state, units);
  const sides = new Map();
  const grounds = [];
  const stuck = [];
  for (const u of units) {
    const at = tileOf(u);
    let ground = grounds.find((g) => g[at.y * size + at.x]);
    if (!ground) grounds.push(ground = flood(blocked, size, at, passOf(empire)));
    let target, spot;
    for (const t of targets) {
      if (spot && apart(t, target) > CROWD_RANGE) continue;
      if (!sides.has(t)) sides.set(t, tilesAt(state, t, empire));
      const tile = bestTile(state, sides.get(t).filter((p) => ground[p.y * size + p.x]), u, claims);
      if (!tile || (spot && tile.crowd > 0)) continue;
      target = t;
      spot = tile;
      if (tile.crowd === 0) break;
    }
    if (!spot) {
      stuck.push(u);
      continue;
    }
    u.job = type === 'gather' ? null : jobOf(state, u);
    u.order = { type, targetId: target.id };
    walkTo(state, u, spot);
    const i = spot.y * size + spot.x;
    claims.set(i, (claims.get(i) ?? 0) + 1);
  }
  return stuck;
}

// Numbers every stretch of ground an empire can walk without crossing a wall; 0 is closed.
// Two tiles with the same number are connected. Kept until `blocked` changes.
const lands = new WeakMap();
export function landOf(state, empire) {
  const { blocked } = state;
  let kept = lands.get(state);
  if (!kept || !isSame(kept.blocked, blocked)) lands.set(state, kept = { blocked: blocked.slice(), of: new Map() });
  // Without a gate of its own an empire walks where anyone can.
  const pass = blocked.includes(passOf(empire)) ? passOf(empire) : 0;
  if (!kept.of.has(pass)) kept.of.set(pass, numberLands(blocked, state.map.size, pass));
  return kept.of.get(pass);
}

function isSame(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function numberLands(blocked, size, pass) {
  const land = new Uint16Array(size * size);
  const queue = queueFor(size * size);
  let count = 0;
  for (let first = 0; first < land.length; first++) {
    if (land[first] || isShut(blocked, first, pass)) continue;
    land[first] = ++count;
    queue[0] = first;
    for (let i = 0, length = 1; i < length; i++) {
      const at = queue[i];
      const x = at % size;
      const visit = (next) => {
        if (land[next] || isShut(blocked, next, pass)) return;
        land[next] = count;
        queue[length++] = next;
      };
      if (x > 0) visit(at - 1);
      if (x < size - 1) visit(at + 1);
      if (at >= size) visit(at - size);
      if (at < land.length - size) visit(at + size);
    }
  }
  return land;
}
