import { MAP_SIZE, RESOURCES } from './data.js';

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

// One quarter is generated, then turned three times, so all four starts are identical.
export function generateMap(seed) {
  const rng = makeRng(seed);
  const between = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const used = new Set();
  const quarter = { ruins: [], resources: [] };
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
    const gap = Math.hypot(x - HOME, y - HOME);
    return x > HOME && y > HOME && gap >= 8 && gap <= 10;
  };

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
      if (!canUse(x, y, near) || !fits(x, y)) continue;
      used.add(y * MAP_SIZE + x);
      spots.push({ x, y });
      if (type === 'ruin') quarter.ruins.push({ x, y });
      else quarter.resources.push({ type, x, y, amount: RESOURCES[type].amount });
    }
  };

  patch('mine', 1, true);
  patch('berries', 2, true, inSight);
  patch('deer', 3, true);
  patch('tree', 16, true);
  patch('tree', 14, true);

  for (let i = 0; i < 9; i++) patch('ruin', between(3, 7), false);
  for (let i = 0; i < 3; i++) patch('mine', 1, false);
  for (let i = 0; i < 3; i++) patch('berries', 2, false);
  for (let i = 0; i < 3; i++) patch('deer', 3, false);
  for (let i = 0; i < 13; i++) patch('tree', between(12, 26), false);

  const map = { size: MAP_SIZE, blocked: new Uint8Array(MAP_SIZE * MAP_SIZE), starts: [], resources: [] };
  for (let turn = 0; turn < 4; turn++) {
    const rotate = ({ x, y }) => {
      for (let i = 0; i < turn; i++) [x, y] = [MAP_SIZE - 1 - y, x];
      return { x, y };
    };
    map.starts.push(rotate({ x: HOME, y: HOME }));
    for (const r of quarter.ruins) {
      const p = rotate(r);
      map.blocked[p.y * MAP_SIZE + p.x] = 1;
    }
    for (const r of quarter.resources) map.resources.push({ ...r, ...rotate(r) });
  }
  return map;
}
