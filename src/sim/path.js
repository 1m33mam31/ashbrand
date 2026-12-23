import { BUILDINGS } from './data.js';

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const CROWD_RANGE = 4; // how far villagers spill over when every side of a tree or bush is taken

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

// Tiles after `from`, ending at `to` or at the reachable tile nearest to it.
export function findPath(blocked, size, from, to) {
  reserve(size * size);
  const start = from.y * size + from.x;
  const guess = (x, y) => {
    const dx = Math.abs(x - to.x);
    const dy = Math.abs(y - to.y);
    // Slightly high, so that equally short routes are not all explored.
    return (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) * 1.001;
  };
  let length = 1;
  heapKey[0] = 0;
  heapTile[0] = start;
  cost[start] = 0;
  let best = start;
  let bestGap = Infinity;
  while (length > 0) {
    const at = heapTile[0];
    dropTop(--length);
    if (done[at]) continue;
    done[at] = 1;
    const x = at % size;
    const y = (at - x) / size;
    const gap = (x - to.x) ** 2 + (y - to.y) ** 2;
    if (gap < bestGap) {
      best = at;
      bestGap = gap;
      if (gap === 0) break;
    }
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const next = ny * size + nx;
      if (blocked[next] || done[next]) continue;
      if (dx && dy && (blocked[y * size + nx] || blocked[ny * size + x])) continue;
      const total = cost[at] + (dx && dy ? Math.SQRT2 : 1);
      if (total >= cost[next]) continue;
      cost[next] = total;
      cameFrom[next] = at;
      push(length++, total + guess(nx, ny), next);
    }
  }
  const path = [];
  for (let at = best; at !== start; at = cameFrom[at]) path.push({ x: at % size, y: Math.floor(at / size) });
  return path.reverse();
}

// Visits every tile connected to `from`, closest first, until `visit` returns true.
// Four directions are enough: a diagonal step always needs both of its sides open.
function flood(blocked, size, from, visit) {
  const seen = new Uint8Array(size * size);
  const queue = [from.y * size + from.x];
  seen[queue[0]] = 1;
  for (const at of queue) {
    const x = at % size;
    const y = (at - x) / size;
    if (visit?.(x, y)) break;
    for (let i = 0; i < 4; i++) {
      const nx = x + STEPS[i][0];
      const ny = y + STEPS[i][1];
      const next = ny * size + nx;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size || blocked[next] || seen[next]) continue;
      seen[next] = 1;
      queue.push(next);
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

// Open tiles to work a target from: its surroundings, or the inside of a farm.
export function tilesAt(state, target) {
  const { size } = state.map;
  const inside = target.type === 'farm';
  const edge = inside ? 0 : 1;
  const wide = sizeOf(target);
  const tiles = [];
  for (let y = target.y - edge; y < target.y + wide + edge; y++)
    for (let x = target.x - edge; x < target.x + wide + edge; x++)
      if (x >= 0 && y >= 0 && x < size && y < size && !state.blocked[y * size + x]) tiles.push({ x, y });
  return tiles;
}

// The separate stretches of open ground that these tiles are on, with how many tiles each has.
function groundsAt({ blocked, map: { size } }, tiles) {
  const grounds = [];
  for (const t of tiles) {
    if (grounds.some((g) => g.seen[t.y * size + t.x])) continue;
    const ground = { count: 0 };
    ground.seen = flood(blocked, size, t, () => { ground.count++; });
    grounds.push(ground);
  }
  return grounds;
}

// Those of the tiles from which `to` can be reached, or else those on the largest ground.
export function tilesTowards(state, tiles, to) {
  const { size } = state.map;
  const reach = (ground) => {
    let best = 0;
    if (to) for (let y = Math.max(0, to.y - 1); y <= Math.min(size - 1, to.y + 1); y++)
      for (let x = Math.max(0, to.x - 1); x <= Math.min(size - 1, to.x + 1); x++)
        if (ground.seen[y * size + x]) best = Math.max(best, x === to.x && y === to.y ? 2 : 1);
    return best;
  };
  const [best] = groundsAt(state, tiles).sort((a, b) => reach(b) - reach(a) || b.count - a.count);
  return tiles.filter((t) => best.seen[t.y * size + t.x]);
}

// Whether people leaving a building can get to most of the map.
export function hasWayOut(state, building) {
  let open = 0;
  for (const shut of state.blocked) if (!shut) open++;
  return groundsAt(state, tilesAt(state, building)).some((g) => g.count > open / 2);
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
  unit.path = findPath(state.blocked, state.map.size, from, to);
  if (!unit.path.length && (unit.x !== from.x || unit.y !== from.y)) unit.path = [from];
}

// Sends units to a place, each to a tile of its own.
export function sendTo(state, units, target) {
  const { blocked, map: { size } } = state;
  const claims = claimedTiles(state, units);
  let left = units;
  while (left.length) {
    // One flood finds the closest reachable tile for everyone who shares the first unit's ground.
    let goal;
    let goalGap = Infinity;
    const ground = flood(blocked, size, tileOf(left[0]), (x, y) => {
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
    flood(blocked, size, goal, (x, y) => {
      if (!claims.has(y * size + x)) goals.push({ x, y });
      return goals.length === group.length;
    });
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
      u.order = { type: 'move', ...goals[i] };
      u.job = null;
      walkTo(state, u, goals[i]);
      claims.set(goals[i].y * size + goals[i].x, 1);
    });
  }
}

// What a builder goes back to afterwards. The place is kept too, as a tree may be gone by then.
function jobOf(state, { order, job }) {
  if (order?.type === 'construct') return job;
  if (order?.type !== 'gather') return null;
  const { id, type, x, y } = state.entities.get(order.targetId);
  return { targetId: id, type, x, y };
}

// Sends each unit to the first target with a free side it can reach. Targets are in order of preference.
// Returns the units that can reach none; their orders are left alone.
export function sendToWork(state, units, type, targets) {
  const { blocked, map: { size } } = state;
  const claims = claimedTiles(state, units);
  const sides = new Map();
  const grounds = [];
  const stuck = [];
  for (const u of units) {
    const at = tileOf(u);
    let ground = grounds.find((g) => g[at.y * size + at.x]);
    if (!ground) grounds.push(ground = flood(blocked, size, at));
    let target, spot;
    for (const t of targets) {
      if (spot && apart(t, target) > CROWD_RANGE) continue;
      if (!sides.has(t)) sides.set(t, tilesAt(state, t));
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
    u.job = type === 'construct' ? jobOf(state, u) : null;
    u.order = { type, targetId: target.id };
    walkTo(state, u, spot);
    const i = spot.y * size + spot.x;
    claims.set(i, (claims.get(i) ?? 0) + 1);
  }
  return stuck;
}
