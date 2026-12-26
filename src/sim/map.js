import { BUILDINGS, MAP_SIZE, RESOURCES, TREASURE, TRIBES } from './data.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOME = 22; // the first start is at (22, 22)
const CLEAR = 6; // open ground around a start
const NEAR = 16; // everything this close is fixed in number, so starts are fair
const HALF = MAP_SIZE / 2;

// One quarter is generated, then turned three times, so all four starts are identical but for the tribe that lives there.
export function generateMap(seed) {
  const rng = makeRng(seed);
  const between = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const used = new Set();
  const airy = new Set(); // beside food and silver near home, where no tree may grow
  const quarter = { ruins: [], resources: [], stones: [], treasures: [] };
  const fromHome = (x, y) => Math.max(Math.abs(x - HOME), Math.abs(y - HOME));

  const canUse = (x, y, near) => {
    const d = fromHome(x, y);
    return x >= 2 && y >= 2 && x < HALF && y < HALF
      && (near ? d > CLEAR + 1 && d <= NEAR : d > NEAR + 1)
      && Math.abs(x - y) > 2 // an old road to the centre stays open, so starts always connect
      && !used.has(y * MAP_SIZE + x);
  };

  // The player's own corner has more x and y below the keep on screen, so these are seen at once.
  const inSight = (x, y) => {
    const gap = Math.sqrt((x - HOME) ** 2 + (y - HOME) ** 2);
    return x > HOME && y > HOME && gap >= 8 && gap <= 10;
  };
  // Berries on one side of the road, deer on the other; which is which changes.
  const side = rng() < 0.5 ? 1 : -1;
  const around = (x, y, wide, mark) => {
    for (let ty = y - 1; ty <= y + wide; ty++) for (let tx = x - 1; tx <= x + wide; tx++) mark(ty * MAP_SIZE + tx);
  };

  // Way stones: one where the road leaves home, one closer to the centre, on opposite sides of it.
  for (const [low, high, where] of [[39, 43, side], [51, 55, -side]]) {
    const along = between(low, high);
    const stone = { x: along, y: along + where * between(5, 6) };
    quarter.stones.push(stone);
    around(stone.x, stone.y, BUILDINGS.post.size, (i) => used.add(i));
  }

  // Grows one patch of touching tiles. Always places exactly `count`.
  const patch = (type, count, near, fits = () => true) => {
    const spots = [];
    while (spots.length < count) {
      let x, y;
      const grow = spots.length > 0 && rng() > 0.04;
      if (grow) {
        const from = spots[Math.floor(rng() * spots.length)];
        x = from.x + between(-1, 1);
        y = from.y + between(-1, 1);
      } else {
        x = near ? between(HOME - NEAR, HOME + NEAR) : between(2, HALF - 1);
        y = near ? between(HOME - NEAR, HOME + NEAR) : between(2, HALF - 1);
      }
      if (!canUse(x, y, near) || !fits(x, y) || (type === 'tree' && airy.has(y * MAP_SIZE + x))) continue;
      used.add(y * MAP_SIZE + x);
      if (near && type !== 'tree') around(x, y, 1, (i) => airy.add(i));
      spots.push({ x, y });
      if (type === 'ruin') quarter.ruins.push({ x, y });
      else quarter.resources.push({ type, x, y, amount: RESOURCES[type].amount });
    }
  };

  patch('berries', 3, true, (x, y) => inSight(x, y) && (x - y) * side > 0);
  patch('deer', 3, true, (x, y) => inSight(x, y) && (y - x) * side > 0);
  patch('mine', 1, true);
  patch('mine', 1, true);
  patch('deer', 3, true, (x, y) => !inSight(x, y));
  for (let i = 0; i < 3; i++) patch('tree', 16, true);

  for (let i = 0; i < 9; i++) patch('ruin', between(3, 7), false);
  for (let i = 0; i < 3; i++) patch('mine', 1, false);
  for (let i = 0; i < 3; i++) patch('berries', 2, false);
  for (let i = 0; i < 3; i++) patch('deer', 3, false);
  for (let i = 0; i < 13; i++) patch('tree', between(12, 26), false);

  const map = { size: MAP_SIZE, blocked: new Uint8Array(MAP_SIZE * MAP_SIZE), starts: [], resources: [], stones: [], treasures: [], villages: [] };
  for (let turn = 0; turn < 4; turn++) {
    const rotate = ({ x, y }, wide = 1) => {
      for (let i = 0; i < turn; i++) [x, y] = [MAP_SIZE - wide - y, x];
      return { x, y };
    };
    map.starts.push(rotate({ x: HOME, y: HOME }));
    for (const r of quarter.ruins) {
      const p = rotate(r);
      map.blocked[p.y * MAP_SIZE + p.x] = 1;
    }
    for (const r of quarter.resources) map.resources.push({ ...r, ...rotate(r) });
    for (const s of quarter.stones) map.stones.push(rotate(s, BUILDINGS.post.size));
  }

  // Treasures lie where a hero can walk to them, so they come last.
  const open = reachable(map);
  const finds = [...TREASURE.finds];
  while (quarter.treasures.length < TREASURE.count) {
    const at = { x: between(3, HALF - 2), y: between(3, HALF - 2) };
    const isFar = quarter.treasures.every((t) => Math.abs(t.x - at.x) + Math.abs(t.y - at.y) > 12);
    if (fromHome(at.x, at.y) <= NEAR + 3 || used.has(at.y * MAP_SIZE + at.x) || !open[at.y * MAP_SIZE + at.x] || !isFar) continue;
    quarter.treasures.push({ ...at, gives: finds.splice(between(0, finds.length - 1), 1)[0] });
  }
  for (let turn = 0; turn < 4; turn++) for (const t of quarter.treasures) {
    let { x, y } = t;
    for (let i = 0; i < turn; i++) [x, y] = [MAP_SIZE - 1 - y, x];
    map.treasures.push({ x, y, gives: t.gives });
  }

  // A free village in each quarter: off the road, with open ground all around, so that a lodge there cuts nothing off.
  const wide = BUILDINGS.lodge.size;
  const isClear = (x, y) => {
    if (Math.abs(x - y) < wide + 2) return false;
    for (let ty = y - 1; ty <= y + wide; ty++) for (let tx = x - 1; tx <= x + wide; tx++) {
      const i = ty * MAP_SIZE + tx;
      if (used.has(i) || !open[i] || quarter.treasures.some((t) => t.x === tx && t.y === ty)) return false;
    }
    return true;
  };
  const spots = [];
  for (let y = 3; y < HALF - wide; y++) for (let x = 3; x < HALF - wide; x++) {
    const d = fromHome(x + 1, y + 1);
    if (d >= NEAR + 4 && d <= NEAR + 14 && isClear(x, y)) spots.push({ x, y });
  }
  const village = spots[Math.floor(rng() * spots.length)];
  const tribes = TRIBES.map((_, i) => i);
  tribes.push(Math.floor(rng() * TRIBES.length));
  for (let turn = 0; turn < 4; turn++) {
    let { x, y } = village;
    for (let i = 0; i < turn; i++) [x, y] = [MAP_SIZE - wide - y, x];
    map.villages.push({ x, y, tribe: tribes.splice(Math.floor(rng() * tribes.length), 1)[0] });
  }
  return map;
}

// Marks every tile that can be walked to from the first start.
function reachable({ size, blocked, starts, resources }) {
  const shut = Uint8Array.from(blocked);
  for (const r of resources) shut[r.y * size + r.x] = 1;
  const open = new Uint8Array(size * size);
  const queue = [starts[0].y * size + starts[0].x];
  open[queue[0]] = 1;
  for (const at of queue) {
    const x = at % size;
    for (const next of [x > 0 ? at - 1 : -1, x < size - 1 ? at + 1 : -1, at - size, at + size]) {
      if (next < 0 || next >= open.length || open[next] || shut[next]) continue;
      open[next] = 1;
      queue.push(next);
    }
  }
  return open;
}
