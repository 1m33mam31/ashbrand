import { makeRng } from '../sim/map.js';
import { INK, blob, dark, fill, hash, hatch, ink, iso, limb, mix, outline, pale, path, plain, soil, solids, sprite, stone, taper } from './art.js';

const between = (rng, a, b) => a + (b - a) * rng();

// ---- trees -------------------------------------------------------------
export const TREES = 12;
function bare(g, rng, bark) {
  const lean = between(rng, -7, 7);
  const branch = (x, y, angle, len, w, depth) => {
    const bend = between(rng, -0.3, 0.3);
    const mx = x + Math.sin(angle) * len * 0.5, my = y - Math.cos(angle) * len * 0.5;
    const ex = mx + Math.sin(angle + bend) * len * 0.5, ey = my - Math.cos(angle + bend) * len * 0.5;
    taper(g, x, y, mx, my, w, w * 0.78, bark);
    taper(g, mx, my, ex, ey, w * 0.78, w * 0.55, bark);
    if (w > 3) { // dark side of the wood
      limb(g, [[x + w * 0.25, y], [mx + w * 0.2, my], [ex + w * 0.15, ey]], w * 0.38, dark(bark, 0.55));
    }
    if (depth === 0 || w < 0.9) return;
    const n = depth > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const side = i === 0 ? -1 : i === 1 ? 1 : rng() < 0.5 ? -1 : 1;
      const t = i === 2 ? 0.5 : 1;
      branch(x + (ex - x) * t, y + (ey - y) * t, angle + side * between(rng, 0.3, 0.95) + bend * 0.5, len * between(rng, 0.55, 0.82), w * between(rng, 0.48, 0.64), depth - 1);
    }
  };
  for (const r of [-1, -0.45, 0.4, 1]) taper(g, r * 2.4, -6, r * between(rng, 8, 13), between(rng, 0, 3), 5, 0.8, bark);
  branch(0, 0, lean * 0.03, between(rng, 26, 33), 10, 4);
  blob(g, -1, -17, 1.7, 2.8, INK);
  ink(g, [[-2.6, -3], [-1.6, -12]], rng, 0.8);
  ink(g, [[1.2, -4], [0.6, -22]], rng, 0.8);
}
function pine(g, rng, tone) {
  const h = between(rng, 66, 86);
  const lean = between(rng, -3, 3);
  taper(g, 0, 1, lean, -h, 7.5, 1.2, '#5d5147');
  limb(g, [[1.8, 0], [lean + 0.8, -h * 0.8]], 2, '#2d2722');
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) taper(g, 0, -10 - i * 6, s * between(rng, 7, 13), -9 - i * 6 - between(rng, -3, 4), 2, 0.5, '#5d5147');
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const y = -h * (0.3 + t * 0.64);
    const r = (1 - t) * 19 + 4;
    const cx = lean * (0.3 + t * 0.7);
    if (rng() < 0.12) continue; // a gap where branches have fallen
    const pts = [[cx - 1.5, y - h * 0.19]];
    const n = 7;
    for (let k = 0; k <= n; k++) {
      const x = cx + r - (2 * r * k) / n;
      const droop = Math.abs(x - cx) * 0.32;
      pts.push([x + between(rng, -1, 1), y + droop + (k % 2 ? -3 : between(rng, 1, 5))]);
    }
    fill(g, pts, tone);
    g.save();
    path(g, pts);
    g.clip();
    fill(g, [[cx + 1, y - 30], [cx + r + 4, y - 30], [cx + r + 4, y + 20], [cx + 3, y + 20]], dark(tone, 0.5));
    for (let k = 0; k < 5; k++) ink(g, [[cx, y - h * 0.15], [cx + between(rng, -r, r), y + 6]], rng, 0.8, k % 2 ? INK : pale(tone, 0.25));
    g.restore();
    outline(g, pts, rng, 0.9);
  }
}
function snag(g, rng, bark) { // broken trunk with a splintered top
  const h = between(rng, 36, 48);
  for (const r of [-1, 0.5, 1]) taper(g, r * 3, -5, r * 12, 2, 5, 0.8, bark);
  fill(g, [[-6, 1], [-5, -h], [-3, -h - 12], [-1, -h - 3], [1.4, -h - 9], [3, -h + 2], [5, -h + 6], [6, 1]], bark);
  fill(g, [[1, 1], [1.4, -h - 6], [3, -h + 2], [5, -h + 6], [6, 1]], dark(bark, 0.55));
  taper(g, -3, -h * 0.6, -19, -h * 0.6 - 15, 5, 1.4, bark);
  taper(g, -14, -h * 0.6 - 10, -20, -h * 0.6 - 4, 2, 0.5, bark);
  taper(g, 3, -h * 0.75, 15, -h * 0.75 - 18, 4, 1, bark);
  blob(g, -1, -h * 0.42, 2.4, 4.4, INK);
  for (let i = 0; i < 4; i++) ink(g, [[-3 + i * 2, -2], [-3.5 + i * 2, -h * 0.7]], rng, 0.8);
}
export const TREE_SIZES = [0.86, 1, 1.13];
export function treeSprite(variant, scale, size = 1) {
  const k = TREE_SIZES[size];
  return sprite(`tree${variant}/${size}`, scale, () => ({
    box: [-72, -128, 72, 14],
    seed: 300 + variant * 17,
    line: 1,
    rim: 0.45,
    under: (g) => soil(g, 0, 1, 22),
    paint: (g, rng) => {
      g.scale(k, k);
      const kind = variant % 4;
      if (kind === 1 || kind === 3) pine(g, rng, ['#5c6353', '#6a6552', '#4f5a54'][variant % 3]);
      else if (variant === 6) snag(g, rng, '#8b7d6e');
      else bare(g, rng, ['#84776a', '#776759', '#928777'][variant % 3]);
    },
  }));
}

// ---- food and silver ---------------------------------------------------
export function berrySprite(variant, scale) {
  return sprite(`berries${variant}`, scale, () => ({
    box: [-34, -42, 34, 16],
    seed: 70 + variant,
    paint: (g, rng) => {
      for (let i = 0; i < 9; i++) taper(g, 0, 4, between(rng, -23, 23), between(rng, -28, -10), 3, 1, '#5b4634');
      const clumps = Array.from({ length: 17 }, () => [between(rng, -20, 20), between(rng, -22, 6)]).sort((a, b) => a[1] - b[1]);
      for (const [x, y] of clumps) {
        const c = mix('#4f6238', '#7f8a48', (12 - y) / 40 + rng() * 0.2);
        for (let k = 0; k < 8; k++) {
          const a = rng() * 6.28, lx = x + Math.cos(a) * 6.5, ly = y + Math.sin(a) * 4.5;
          g.save();
          g.translate(lx, ly);
          g.rotate(a);
          fill(g, [[-4.4, 0], [0, -2.7], [5, 0], [0, 2.7]], lx > 6 ? dark(c, 0.3) : c);
          limb(g, [[-3, 0], [4, 0]], 0.5, INK);
          g.restore();
        }
        for (let k = 0; k < 4; k++) {
          const bx = x + between(rng, -6, 6), by = y + between(rng, -4, 5);
          blob(g, bx, by, 3.5, 3.5, INK);
          blob(g, bx, by, 2.7, 2.7, x > 10 ? '#c4541c' : '#ec7a2a');
          blob(g, bx - 0.9, by - 1, 1, 0.9, '#ffe0a8');
        }
      }
    },
  }));
}

// pose 0 stands alert, 1 grazes
export function deerSprite(pose, scale) {
  return sprite(`deer${pose}`, scale, () => ({
    box: [-32, -64, 40, 8],
    seed: 9,
    line: 1.1,
    paint: (g, rng) => {
      const coat = '#b08a63', deep = '#7b5a3d', belly = '#e2ceaa';
      const leg = (x, back, c) => {
        const k = back ? [x - 2.4, -8] : [x + 0.8, -8];
        taper(g, x, -16, ...k, 4.4, 2.4, c);
        taper(g, ...k, x + (back ? 0.4 : 0), -0.5, 2.4, 1.8, c);
        limb(g, [[x, -1], [x + 1.4, 0]], 2.2, INK);
      };
      leg(-8, true, deep);
      leg(8, false, deep);
      const body = [[-15, -23], [-11, -27], [-2, -26], [7, -28], [12, -24], [11, -17], [5, -13], [-5, -13.5], [-12, -14], [-15, -18]];
      fill(g, body, coat);
      fill(g, [[-9, -14], [-3, -16], [6, -16], [9, -15], [5, -12.6], [-5, -13]], belly);
      outline(g, body, rng, 0.9);
      leg(-11, true, coat);
      leg(5, false, coat);
      fill(g, [[-14, -24], [-19, -22], [-17, -17], [-14, -19]], belly);
      for (const [x, y] of [[-8, -23], [-4, -22], [0, -23.5], [-6, -20], [-1, -20], [4, -23]]) blob(g, x, y, 0.95, 0.8, belly);
      const head = pose ? [21, -8] : [18, -38];
      taper(g, 9, -23, head[0] - 3, head[1] + 1, 9, 5, coat);
      if (!pose) fill(g, [[10, -18], [14, -21], [16, -33], [13, -30]], belly);
      const dir = pose ? 0.9 : 0.25;
      g.save();
      g.translate(...head);
      g.rotate(dir);
      fill(g, [[-5, -3.6], [2, -3.4], [8.5, -0.4], [8.2, 1.8], [1, 3.4], [-5, 3]], coat);
      outline(g, [[-5, -3.6], [2, -3.4], [8.5, -0.4], [8.2, 1.8], [1, 3.4], [-5, 3]], rng, 0.8);
      blob(g, 8, 0.6, 1.4, 1.4, INK);
      blob(g, 1.4, -1, 1.1, 1.1, INK);
      fill(g, [[-4, -3], [-10, -6], [-6, -0.6]], deep);
      g.restore();
      // antlers, always upright so the outline says "stag"
      g.save();
      g.translate(head[0] - 3, head[1] - 3);
      g.rotate(pose ? 0.75 : -0.12);
      for (const s of [-1, 1]) {
        const c = s < 0 ? '#efe4c8' : '#cbbd9b';
        taper(g, 0, 0, s * 6, -7, 2.4, 1.8, c);
        taper(g, s * 6, -7, s * 5.5, -16, 1.8, 0.7, c);
        taper(g, s * 6, -8, s * 11, -13, 1.6, 0.6, c);
        taper(g, s * 3, -4, s * 1.5, -11, 1.6, 0.6, c);
      }
      g.restore();
    },
  }));
}

export function mineSprite(variant, scale) {
  return sprite(`mine${variant}`, scale, () => ({
    box: [-44, -52, 44, 20],
    seed: 21 + variant,
    line: 1.5,
    under: (g, rng) => {
      for (let i = 0; i < 26; i++) {
        const a = rng() * 6.28, r = between(rng, 24, 38);
        blob(g, Math.cos(a) * r, 4 + Math.sin(a) * r * 0.42, between(rng, 1, 3.2), between(rng, 0.8, 2), rng() < 0.35 ? '#d5dee6' : '#3c3a3b');
      }
    },
    paint: (g, rng) => {
      const rock = (x, y, w, h) => {
        const pts = [[x - w, y], [x - w * 0.86, y - h * 0.5], [x - w * 0.35, y - h * 0.95], [x + w * 0.15, y - h], [x + w * 0.65, y - h * 0.62], [x + w, y - h * 0.1], [x + w * 0.7, y + h * 0.16], [x - w * 0.5, y + h * 0.18]];
        fill(g, pts, '#6e6d70');
        fill(g, [[x - w * 0.35, y - h * 0.95], [x + w * 0.15, y - h], [x + w * 0.05, y - h * 0.45], [x - w * 0.5, y - h * 0.35], [x - w * 0.86, y - h * 0.5]], '#97959a');
        const side = [[x + w * 0.15, y - h], [x + w * 0.65, y - h * 0.62], [x + w, y - h * 0.1], [x + w * 0.7, y + h * 0.16], [x + w * 0.1, y + h * 0.16], [x + w * 0.05, y - h * 0.45]];
        fill(g, side, '#3b3a3f');
        g.save();
        path(g, side);
        g.clip();
        hatch(g, x, y - h, x + w, y + h * 0.2, rng, 3.4, 0.5);
        g.restore();
        outline(g, pts, rng, 1.2);
        // silver veins
        for (let v = 0; v < 2; v++) {
          let px = x - w * between(rng, 0.3, 0.7), py = y - h * between(rng, 0.1, 0.55);
          const line = [[px, py]];
          for (let k = 0; k < 4; k++) line.push([(px += w * between(rng, 0.15, 0.4)), (py -= h * between(rng, -0.2, 0.26))]);
          limb(g, line, 2.8, INK);
          limb(g, line, 1.5, '#c3d2df');
          limb(g, line.slice(1, 3), 1, '#ffffff');
        }
      };
      rock(-12, -2, 17, 28);
      rock(10, 0, 19, 36);
      rock(-20, 8, 13, 15);
      rock(3, 11, 18, 16);
      // loose crystals
      for (const [x, y, h, a] of [[-6, -24, 15, -0.35], [1, -29, 18, 0.1], [23, 6, 13, 0.4], [-27, 3, 10, -0.3], [15, 9, 10, 0.1], [7, -26, 12, 0.5]]) {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        const pts = [[-3.4, 2], [-3.6, -h * 0.6], [0, -h], [3.6, -h * 0.6], [3.4, 2]];
        fill(g, pts, '#dfe9f2');
        fill(g, [[0.6, 2], [0.6, -h * 0.95], [3.6, -h * 0.6], [3.4, 2]], '#8396a8');
        outline(g, pts, rng, 0.9);
        g.restore();
      }
    },
  }));
}

// ---- ruins: one sprite per blocked tile, chosen so neighbours join up ---
const OLD = '#8f887b';
function rubble(g, rng, n, spread = 1) {
  const at = Array.from({ length: n }, () => [between(rng, -22, 22) * spread, between(rng, -9, 9) * spread]).sort((a, b) => a[1] - b[1]);
  for (const [x, y] of at) {
    const s = between(rng, 3, 7.5);
    const c = mix('#7a7469', '#a39c8d', rng());
    const pts = [[x - s, y], [x - s * 0.7, y - s * 0.8], [x + s * 0.2, y - s * 1.1], [x + s, y - s * 0.4], [x + s * 0.8, y + s * 0.4], [x - s * 0.5, y + s * 0.5]];
    fill(g, pts, c);
    fill(g, [[x + s * 0.2, y - s * 1.1], [x + s, y - s * 0.4], [x + s * 0.8, y + s * 0.4], [x + s * 0.1, y + s * 0.4]], dark(c, 0.5));
    outline(g, pts, rng, 0.9);
  }
}
// Broken tops, as [along, height]. Every one ends at the same height so that neighbours join up.
const JAGGED = [
  [[-0.52, 22], [-0.42, 30], [-0.36, 28], [-0.24, 45], [-0.16, 42], [-0.08, 49], [0.02, 40], [0.08, 42], [0.2, 27], [0.3, 30], [0.38, 19], [0.52, 22]],
  [[-0.52, 22], [-0.44, 24], [-0.38, 41], [-0.33, 39], [-0.27, 61], [-0.14, 66], [0, 63], [0.1, 68], [0.22, 57], [0.27, 59], [0.33, 38], [0.4, 40], [0.52, 22]],
  [[-0.52, 22], [-0.4, 25], [-0.31, 14], [-0.2, 16], [-0.08, 7], [0.06, 10], [0.16, 6], [0.28, 17], [0.36, 15], [0.52, 22]],
];
function wall(p, along, variant) {
  const { g, rng } = p;
  const top = JAGGED[variant];
  const x = along === 'x';
  if (p.shadow) {
    for (let i = 1; i < top.length; i++) {
      const a = top[i - 1][0], b = top[i][0], h = (top[i - 1][1] + top[i][1]) / 2;
      if (x) p.box(a, -0.15, b, 0.15, 0, h, plain, OLD);
      else p.box(-0.15, a, 0.15, b, 0, h, plain, OLD);
    }
    return;
  }
  // The long face runs along x on the lit side, or along y on the dark side.
  const front = (t, z) => (x ? iso(t, 0.15, z) : iso(0.15, -t, z));
  const [dx, dy] = x ? iso(0, -0.3) : iso(-0.3, 0);
  const back = ([a, b]) => [a + dx, b + dy];
  const edge = top.map(([t, z]) => front(t, z));
  for (let i = 1; i < edge.length; i++) {
    const q = [edge[i - 1], edge[i], back(edge[i]), back(edge[i - 1])];
    fill(g, q, i % 2 ? pale(OLD, 0.2) : pale(OLD, 0.1));
    outline(g, q, rng, 0.8);
  }
  const last = x ? 0.52 : -0.52; // the end nearest the viewer
  const z = 22;
  const end = [front(last, 0), front(last, z), back(front(last, z)), back(front(last, 0))];
  fill(g, end, x ? dark(OLD, 0.6) : OLD);
  outline(g, end, rng, 1);
  g.save();
  path(g, [front(-0.52, 0), ...edge, front(0.52, 0)]);
  g.clip();
  const surface = (c, w, h) => {
    stone(c, w, h, rng, x ? OLD : dark(OLD, 0.6));
    if (!x) hatch(c, 0, -h, w, 0, rng, 3.4, 0.5);
    if (variant === 1) window(c, w / 2);
  };
  if (x) p.lit(-0.52, 0.15, 0, 1.04, 72, surface);
  else p.dark(0.15, 0.52, 0, 1.04, 72, surface);
  g.restore();
  outline(g, [front(-0.52, 0), ...edge, front(0.52, 0)], rng, 1.1);
}
function window(c, x) { // tall and pointed, with nothing left behind it
  for (const [r, high, colour] of [[8.6, 47, INK], [7.4, 45, pale(OLD, 0.25)], [5.6, 42, '#1b1816']]) {
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(x - r, -11);
    c.lineTo(x - r, -30);
    c.quadraticCurveTo(x - r, -high + 5, x, -high);
    c.quadraticCurveTo(x + r, -high + 5, x + r, -30);
    c.lineTo(x + r, -11);
    c.fill();
  }
  limb(c, [[x, -11], [x, -41]], 1.5, pale(OLD, 0.1));
}
const RUINS = {
  wallx: (p, v) => { wall(p, 'x', v); },
  wally: (p, v) => wall(p, 'y', v),
  corner: (p, v) => { wall(p, 'y', v); wall(p, 'x', 2); },
  column: (p, v) => {
    p.box(-0.32, -0.32, 0.32, 0.32, 0, 7, stone, OLD);
    p.tube(0, 0, 0.2, 7, [60, 26, 43][v], pale(OLD, 0.1));
    if (v === 0) p.box(-0.29, -0.29, 0.29, 0.29, 67, 7, plain, pale(OLD, 0.12));
  },
  statue: (p, v) => { // a stone king who has kept watch too long
    p.box(-0.38, -0.38, 0.38, 0.38, 0, 9, stone, OLD);
    p.box(-0.3, -0.3, 0.3, 0.3, 9, 8, stone, pale(OLD, 0.1));
    if (p.shadow) return p.tube(0, 0, 0.2, 13, 56, OLD);
    const { g, rng } = p;
    const c = '#aaa394';
    g.save();
    g.translate(0, -15);
    const robe = [[-12, 3], [-10, -18], [-14, -34], [-11, -44], [-4, -48], [4, -48], [11, -44], [14, -34], [10, -18], [13, 3], [6, 6], [0, 4], [-6, 6]];
    fill(g, robe, c);
    fill(g, [[2, -48], [4, -48], [11, -44], [14, -34], [10, -18], [13, 3], [6, 6], [3, 5], [5, -20]], dark(c, 0.68));
    outline(g, robe, rng, 1.2);
    for (const x of [-8, -5, 5, 8]) ink(g, [[x * 0.8, -26], [x, 2]], rng, 1);
    for (const s of [-1, 1]) { // arms down to the hilt
      if (s > 0 && v === 2) { fill(g, [[9, -42], [15, -40], [13, -33], [10, -35]], dark(c, 0.5)); continue; }
      limb(g, [[s * 11, -40], [s * 12, -29], [s * 2, -26]], 7, INK);
      limb(g, [[s * 11, -40], [s * 12, -29], [s * 2, -26]], 4.6, s < 0 ? pale(c, 0.1) : dark(c, 0.55));
    }
    const blade = [[-3.4, -23], [3.4, -23], [2.6, 2], [0, 6], [-2.6, 2]];
    fill(g, blade, pale(c, 0.25));
    fill(g, [[0.6, -23], [3.4, -23], [2.6, 2], [0.6, 5]], dark(c, 0.55));
    outline(g, blade, rng, 1.1);
    fill(g, [[-9, -26], [9, -26], [8, -22], [-8, -22]], c);
    outline(g, [[-9, -26], [9, -26], [8, -22], [-8, -22]], rng, 1.1);
    if (v !== 1) {
      const helm = [[-5.6, -46], [-6.4, -55], [-7.4, -63], [-3, -58], [0, -65], [3, -58], [7.4, -63], [6.4, -55], [5.6, -46], [0, -43]];
      fill(g, helm, c);
      fill(g, [[1, -61], [3, -58], [7.4, -63], [6.4, -55], [5.6, -46], [1, -44]], dark(c, 0.62));
      outline(g, helm, rng, 1.2);
      fill(g, [[-4.4, -53.5], [4.4, -53.5], [3.6, -51], [-3.6, -51]], INK);
      ink(g, [[0, -52], [0, -46]], rng, 1.4);
    }
    g.restore();
  },
  sword: (p) => { // a blade no one alive could lift
    if (p.shadow) return p.box(-0.1, -0.1, 0.1, 0.1, 0, 62, plain, OLD);
    const { g, rng } = p;
    rubble(g, rng, 5, 0.7);
    g.save();
    g.rotate(0.14);
    const blade = [[-8, 2], [-7.4, -52], [7.4, -52], [8, 2]];
    fill(g, blade, '#7d7a78');
    fill(g, [[-8, 2], [-7.4, -52], [-2, -52], [-2, 2]], '#aba69e');
    fill(g, [[3, 2], [3, -52], [7.4, -52], [8, 2]], '#4b494a');
    for (let i = 0; i < 9; i++) blob(g, between(rng, -6, 6), between(rng, -50, 0), 2, between(rng, 2, 6), '#7d4a2e');
    outline(g, blade, rng, 1.3);
    const guard = [[-17, -58], [17, -56], [16, -50], [-16, -52]];
    fill(g, guard, '#57534f');
    outline(g, guard, rng, 1.2);
    taper(g, 0, -57, 0, -77, 6, 4.4, INK);
    taper(g, 0, -57, 0, -76, 4.2, 2.8, '#6b5a48');
    blob(g, 0, -79, 4.8, 4.8, INK);
    blob(g, 0, -79, 3.2, 3.2, '#8f8a82');
    g.restore();
    rubble(g, rng, 4, 0.5);
  },
  rubble: (p) => {
    if (p.shadow) return p.box(-0.4, -0.4, 0.4, 0.4, 0, 9, plain, OLD);
    rubble(p.g, p.rng, 15);
  },
};
export function ruinSprite(kind, variant, scale) {
  return sprite(`ruin-${kind}${variant}`, scale, () => {
    const seed = 500 + variant * 13;
    return {
      box: [-46, -100, 46, 24],
      seed,
      line: 1.2,
      rim: 0.3,
      under: (g, rng) => {
        g.globalAlpha = 1;
        soil(g, 0, 2, 44, 0.6);
        for (let i = 0; i < 20; i++) blob(g, between(rng, -34, 34), between(rng, -14, 17), between(rng, 1, 3), between(rng, 0.7, 2), rng() < 0.5 ? '#4b453d' : '#a19a8c');
      },
      paint: (g, rng) => {
        RUINS[kind](solids(g, rng), variant);
        if (kind !== 'sword' && kind !== 'rubble') { g.translate(0, 9); rubble(g, rng, 5, 0.75); }
      },
      cast: (g, rng) => RUINS[kind](solids(g, rng, { shadow: true }), variant),
    };
  });
}

export function planRuins(map) {
  const out = [];
  const monuments = new Set();
  const at = (x, y) => x >= 0 && y >= 0 && x < map.size && y < map.size && map.blocked[y * map.size + x];
  for (let y = 0; y < map.size; y++) for (let x = 0; x < map.size; x++) {
    if (!at(x, y)) continue;
    const h = hash(x, y, 5);
    const ew = at(x - 1, y) || at(x + 1, y), ns = at(x, y - 1) || at(x, y + 1);
    let kind;
    if (h % 100 < 22) kind = ['column', 'statue', 'rubble', 'column'][(h >>> 8) % 4];
    else if (ew && ns) kind = h % 3 ? 'corner' : 'wallx';
    else if (ew) kind = 'wallx';
    else if (ns) kind = 'wally';
    else kind = ['column', 'sword', 'statue', 'rubble'][(h >>> 8) % 4];
    if (kind === 'column' || kind === 'statue') { // one monument stands; its neighbours have fallen
      if ([[-1, 0], [0, -1], [-1, -1], [1, -1]].some(([a, b]) => monuments.has(`${x + a},${y + b}`))) kind = 'rubble';
      else monuments.add(`${x},${y}`);
    }
    out.push({ x, y, kind, variant: (h >>> 12) % 3 });
  }
  return out;
}

