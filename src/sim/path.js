import { BUILDINGS, FORMATIONS, UNITS } from './data.js';

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const CROWD_RANGE = 4; // how far villagers spill over when every side of a tree or bush is taken
const TOGETHER = 6; // groups this large share one search
const STRIDE = 6; // tiles between the points where they line up again
export const SHAPES = FORMATIONS.filter((f) => f !== 'group');
const RANK = 12; // most side by side in a line
const CURVE = { most: 20, half: 1.2, gap: 1.3 }; // a crescent: most in one arc, half its angle, tiles between neighbours
const DETOUR = 6; // tiles further on foot than as the crow flies at which a place in a formation counts as cut off
const LARGE = new Set(['cavalry', 'bloodrider', 'ram', 'hero', 'tuskrider', 'catapult', 'stonekin']);
export const isLarge = (u) => LARGE.has(u.type); // these take more room
export const isField = (b) => b.type === 'farm' || b.type === 'silverleaf'; // walked over, and worked from inside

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
  const left = new Set(except);
  for (const u of state.entities.values()) {
    if (u.kind !== 'unit' || left.has(u)) continue;
    const { x, y } = u.path.at(-1) ?? tileOf(u);
    const i = y * state.map.size + x;
    claims.set(i, (claims.get(i) ?? 0) + 1);
  }
  return claims;
}

// Tiles open to an empire to work a target from: its surroundings, or the inside of a farm.
export function tilesAt(state, target, empire = target.empire) {
  const { size } = state.map;
  const inside = isField(target);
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

// Where a unit stands in a formation, front to back: on foot hand to hand, riders, shooters, then those who need cover.
function placeOf({ type }) {
  const { range, damage, counts = type } = UNITS[type];
  if (!damage || ['villager', 'ram'].includes(counts)) return 3;
  return range > 2 ? 2 : counts === 'cavalry' ? 1 : 0;
}

const isMostlyLarge = (units) => units.filter(isLarge).length > units.length / 2;
const byPlace = (units) => [0, 1, 2, 3].map((place) => units.filter((u) => placeOf(u) === place).sort((a, b) => a.id - b.id));

// The units in ranks from the front, and `same`: which of them may swap places.
function ranksOf(units, formation) {
  if (formation === 'column') {
    const wide = isMostlyLarge(units) ? 2 : 3;
    const [foot, riders, shooters, covered] = byPlace(units);
    const hands = foot.length ? foot : riders;
    const rear = shooters.length + covered.length ? hands.splice(hands.length - Math.min(wide, hands.length >> 2)) : [];
    const file = [...foot, ...riders, ...shooters, ...covered, ...rear];
    return { ranks: chunk(file, wide), same: placeOf };
  }
  // At the point of a wedge go the toughest, and riders before others as tough.
  const same = formation === 'line' ? placeOf : (u) => { const place = placeOf(u); return place > 1 ? place : -UNITS[u.type].hp - place * 200; };
  const sorted = units.map((u) => ({ u, key: same(u) })).sort((a, b) => a.key - b.key || a.u.id - b.u.id);
  const ranks = [];
  while (sorted.length) {
    const wide = formation === 'line' ? sorted.slice(0, RANK).filter(({ key }) => key === sorted[0].key).length : ranks.length * 2 + 1;
    ranks.push(sorted.splice(0, wide).map(({ u }) => u));
  }
  return { ranks, same };
}

// Puts ranks one behind the other: how far ahead of the middle and how far aside each unit stands.
function stack(ranks, stepOf) {
  const places = [];
  let depth = 0;
  ranks.forEach((rank, k) => {
    const step = stepOf(rank);
    if (k) depth += Math.max(step, stepOf(ranks[k - 1]));
    rank.forEach((u, i) => places.push({ u, back: depth, side: (i - (rank.length - 1) / 2) * step }));
  });
  return places.map(({ u, back, side }) => ({ u, on: depth / 2 - back, side }));
}

const rankStep = (rank) => (rank.some(isLarge) ? 2 : 1);
const chunk = (list, wide) => Array.from({ length: Math.ceil(list.length / wide) }, (_, i) => list.slice(i * wide, (i + 1) * wide));

// Hand to hand in rings on all four sides, around a block of shooters with those who need cover in the middle.
function squareOf(units) {
  const [foot, riders, shooters, covered] = byPlace(units);
  const hands = [...foot, ...riders];
  const within = [...covered, ...shooters];
  const step = isMostlyLarge(units) ? 2 : 1;
  const inStep = rankStep(within);
  const wide = Math.ceil(Math.sqrt(within.length));
  const deep = hands.length <= 24 ? 1 : hands.length <= 72 ? 2 : 3;
  const hollow = Math.max(0, Math.ceil(((wide - 1) * inStep + 1) / step), Math.ceil(hands.length / (4 * deep) - deep)); // steps across the inside
  const cells = Array.from({ length: wide * wide }, (_, i) => ({ on: ((i % wide) - (wide - 1) / 2) * inStep, side: (Math.floor(i / wide) - (wide - 1) / 2) * inStep }))
    .sort((a, b) => a.on ** 2 + a.side ** 2 - b.on ** 2 - b.side ** 2 || a.on - b.on || a.side - b.side);
  const places = within.map((u, i) => ({ u, ...cells[i] }));
  let rings = 1;
  while (4 * rings * (hollow + rings) < hands.length) rings++;
  for (let ring = rings, next = 0; ring && next < hands.length; ring--) {
    const edge = hollow + 2 * ring - 1; // steps along one side
    const count = Math.min(edge * 4, hands.length - next);
    for (let i = 0; i < count; i++) {
      const at = Math.floor((i * edge * 4) / count);
      const [along, half] = [(at % edge) - edge / 2, edge / 2];
      const [on, side] = [[half, along], [-along, half], [-half, -along], [along, -half]][Math.floor(at / edge)];
      places.push({ u: hands[next++], on: on * step, side: side * step });
    }
  }
  return places;
}

// Arcs open towards the enemy with riders at both ends, shooters behind the middle, then those who need cover.
function crescentOf(units) {
  const [foot, riders, shooters, covered] = byPlace(units);
  const hands = [...riders, ...foot];
  const step = isMostlyLarge(units) ? 2 : 1;
  const arcs = Math.ceil(hands.length / CURVE.most);
  const wide = Math.ceil(hands.length / arcs) || 0;
  const inner = ((wide - 1) * CURVE.gap * step) / (2 * CURVE.half);
  const slots = [];
  for (let arc = 0; arc < arcs; arc++) {
    const count = Math.min(wide, hands.length - arc * wide);
    const radius = inner + arc * 1.5 * step;
    for (let i = 0; i < count; i++) {
      const angle = count > 1 ? ((2 * i) / (count - 1) - 1) * CURVE.half : 0;
      slots.push({ on: -radius * Math.cos(angle), side: radius * Math.sin(angle), out: Math.round(Math.abs(angle) * 1e6), arc });
    }
  }
  slots.sort((a, b) => b.out - a.out || a.arc - b.arc || a.side - b.side);
  const places = hands.map((u, i) => ({ u, on: slots[i].on, side: slots[i].side }));
  const behind = stack([...chunk(shooters, RANK), ...chunk(covered, RANK)], rankStep);
  if (behind.length) {
    const start = Math.min(0, ...places.map((p) => p.on)) - (places.length ? 2 : 0) - behind[0].on;
    for (const p of behind) places.push({ ...p, on: p.on + start });
  }
  const ons = places.map((p) => p.on);
  const middle = (Math.max(...ons) + Math.min(...ons)) / 2;
  return places.map((p) => ({ ...p, on: p.on - middle }));
}

// A tile for each unit of a formation around `goal`, facing the way they march, all within an easy walk of it.
function formUp(state, units, goal, formation, claims, pass) {
  const { blocked, map: { size } } = state;
  const middle = { x: 0, y: 0 };
  for (const u of units) { middle.x += u.x / units.length; middle.y += u.y / units.length; }
  const gap = gapTo(middle, goal);
  const ahead = gap > 1 ? { x: (goal.x - middle.x) / gap, y: (goal.y - middle.y) / gap } : units[0].facing;
  const unitStep = 1 / Math.max(Math.abs(ahead.x), Math.abs(ahead.y)); // so that turned ranks do not share tiles
  const scaled = (places) => places.map(({ u, on, side }) => ({ u, on: on * unitStep, side: side * unitStep }));
  let places;
  let same = placeOf;
  if (formation === 'square') {
    places = scaled(squareOf(units));
    same = (u) => Math.max(1, placeOf(u)); // whoever fights hand to hand may stand anywhere on the edge
  } else if (formation === 'crescent') places = scaled(crescentOf(units));
  else {
    const isWide = isMostlyLarge(units);
    const order = ranksOf(units, formation);
    ({ same } = order);
    places = stack(order.ranks, (rank) => unitStep * (formation === 'wedge' ? (isWide ? 2 : 1) : rankStep(rank)));
  }
  const wanted = places.map(({ on, side }) => ({
    x: Math.round(goal.x + ahead.x * on - ahead.y * side) + 0, y: Math.round(goal.y + ahead.y * on + ahead.x * side) + 0,
  }));

  // Walk outward from the goal, counting steps, to know which tiles are really beside it.
  const far = (t) => Math.abs(t.x - goal.x) + Math.abs(t.y - goal.y);
  const reach = Math.max(...wanted.map(far)) + DETOUR;
  const steps = new Map([[goal.y * size + goal.x, 0]]);
  const free = new Map();
  flood(blocked, size, goal, pass, (x, y) => {
    const i = y * size + x;
    const count = steps.get(i) ?? 1 + Math.min(...[x && i - 1, x < size - 1 && i + 1, i - size, i + size].map((n) => (n === false ? Infinity : steps.get(n) ?? Infinity)));
    steps.set(i, count);
    if (count > reach && free.size >= units.length) return true;
    if (!claims.has(i)) free.set(i, { x, y, isNear: count <= far({ x, y }) + DETOUR });
    return false;
  });
  const taken = new Map();
  const take = (u, i) => {
    taken.set(u, free.get(i) ?? goal);
    free.delete(i);
  };
  const isOnMap = (t) => t.x >= 0 && t.y >= 0 && t.x < size && t.y < size;
  const lost = places.filter(({ u }, k) => {
    const i = wanted[k].y * size + wanted[k].x;
    if (!isOnMap(wanted[k]) || !free.get(i)?.isNear) return true;
    take(u, i);
    return false;
  });
  // Where there is no room they close up.
  for (const place of lost) {
    const want = wanted[places.indexOf(place)];
    let best;
    let bestGap = Infinity;
    for (const [i, t] of free) {
      const off = gapTo(t, want) + (t.isNear ? 0 : size);
      if (off < bestGap) [best, bestGap] = [i, off];
    }
    take(place.u, best);
  }
  return { goals: units.map((u) => ({ x: taken.get(u).x, y: taken.get(u).y })), same };
}

// Sends units of one empire to a place, each to a tile of its own. In a formation they keep one pace;
// without one, or with a name that is none, they come as a loose group.
export function sendTo(state, units, target, type = 'move', formation = 'group') {
  if (!units.length) return;
  const isFormed = SHAPES.includes(formation);
  const pace = isFormed ? Math.min(...units.map((u) => UNITS[u.type].speed)) : null;
  for (const u of units) u.pace = pace;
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

    let goals = [];
    let same = () => 0;
    // Soldiers stand in loose ranks, riders looser still. Without room for that they close up.
    const isLoose = formation === 'spread' ? (x, y) => (y - goal.y) % 2 === 0 && (x - goal.x - (y - goal.y) / 2) % 3 === 0 : group.every((u) => u.type === 'villager') ? () => true
      : group.filter(isLarge).length > group.length / 2 ? (x, y) => (x - goal.x) % 2 === 0 && (y - goal.y) % 2 === 0
        : (x, y) => (x - goal.x + y - goal.y) % 2 === 0;
    if (isFormed && formation !== 'spread' && group.length > 1) ({ goals, same } = formUp(state, group, goal, formation, claims, pass));
    else for (const fits of [isLoose, (x, y) => !isLoose(x, y)]) {
      if (goals.length === group.length) break;
      let most = group.length * (formation === 'spread' ? 14 : 8); // tiles
      flood(blocked, size, goal, pass, (x, y) => {
        if (!claims.has(y * size + x) && fits(x, y)) goals.push({ x, y });
        return goals.length === group.length || (fits === isLoose && --most <= 0);
      });
    }
    while (goals.length < group.length) goals.push(goal);

    // Swap goals while that shortens the walk; routes that cross always can.
    const keys = group.map(same);
    const walks = group.map((u, i) => gapTo(u, goals[i]));
    for (let swapped = true; swapped;) {
      swapped = false;
      for (let i = 1; i < group.length; i++) for (let j = 0; j < i; j++) {
        if (keys[i] !== keys[j]) continue;
        const now = walks[i] + walks[j];
        const one = gapTo(group[i], goals[j]);
        if (one > now - 1e-6) continue;
        const other = gapTo(group[j], goals[i]);
        if (one + other > now - 1e-6) continue;
        [goals[i], goals[j]] = [goals[j], goals[i]];
        [walks[i], walks[j]] = [one, other];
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
