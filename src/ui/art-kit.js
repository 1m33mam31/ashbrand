// Pieces the four races build with: living wood, bone, broken spires, wings, windows, and the props that name a building.
// Everything takes the `solids` api as `p`, so it also casts its shadow and stops at the construction height.
import { EMPIRES, INK, SHADOW, banner, blob, dark, fill, hatch, ink, iso, limb, markOn, mix, outline, pale, path, plain, symbol } from './art.js';

export const [HUMAN, ANGEL, ELF, UNDEAD] = [0, 1, 2, 3];
export const STONE = '#8d877c';
export const SLATE = '#4a4a52';
export const WOOD = '#7d6750';
export const IRON = '#4d4d54';
export const WHITE = '#cdc7b8';
export const LEAD = '#66747f';
export const BARK = '#75604c';
export const HIDE = '#86684a';
export const MOSS = '#8a2d26';
export const BLACK = '#484450';
export const BONES = '#d5c9ab';
export const CHINA = '#d9d5d6';
export const GOLD = '#cda14c';
export const BRONZE = '#a07a45';

// Every race burns its own light: hearth orange, lantern gold, marsh green, witch violet.
export const LIGHT = [
  { hi: '#f6b04e', lo: '#a8431b', rgb: '255,150,60' },
  { hi: '#fff3c4', lo: '#dc9a34', rgb: '255,214,120' },
  { hi: '#e9f08e', lo: '#71902f', rgb: '196,220,90' },
  { hi: '#ecd4ff', lo: '#8444cc', rgb: '176,110,255' },
];

// ---- placing -----------------------------------------------------------
export function at(p, x, y, z = 0) {
  const [sx, sy] = iso(x, y);
  return p.shadow ? [sx + z * SHADOW.x, sy + z * SHADOW.y] : [sx, sy - z];
}
// Upright drawing plane standing at a spot: (right, up) in pixels.
export function plane(p, x, y, z = 0) {
  const [sx, sy] = iso(x, y);
  return p.shadow ? (dx, up) => [sx + dx + (up + z) * SHADOW.x, sy + (up + z) * SHADOW.y] : (dx, up) => [sx + dx, sy - z - up];
}
export function shape(p, pts, colour, w = 1.1) {
  fill(p.g, pts, p.shadow ? '#000' : colour);
  if (!p.shadow && w) outline(p.g, pts, p.rng, w);
}

// ---- tapering, curving things: trunks, ribs, horns, buttresses ---------
function smooth(pts, n = 5) {
  if (pts.length < 3) return pts;
  const out = [];
  const q = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)], t = k / n;
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  out.push(pts.at(-1));
  return out;
}
export function bough(p, screen, w0, w1, colour, grain = w0 > 9) {
  const { g, rng } = p;
  const line = smooth(screen), n = line.length - 1;
  const normal = line.map((_, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
  });
  const mid = normal[n >> 1], turn = mid[0] * -0.8 + mid[1] * -0.6 > 0 ? 1 : -1;
  const side = (k) => line.map(([x, y], i) => {
    const w = ((w0 + (w1 - w0) * (i / n)) / 2) * k * turn;
    return [x + normal[i][0] * w, y + normal[i][1] * w];
  });
  const whole = [...side(1), ...side(-1).reverse()];
  if (w0 > 12) { // a foot that sinks into the ground instead of a sawn end
    const a = whole[0], b = whole.at(-1), [dx, dy] = [line[0][0] - line[1][0], line[0][1] - line[1][1]], l = Math.hypot(dx, dy) || 1;
    for (const [t, k] of [[0.8, 0.2], [0.5, 0.28], [0.2, 0.2]]) whole.push([a[0] + (b[0] - a[0]) * t + (dx / l) * w0 * k, a[1] + (b[1] - a[1]) * t + (dy / l) * w0 * k]);
  }
  if (p.shadow) return fill(g, whole, '#000');
  fill(g, whole, dark(colour, 0.5));
  fill(g, [...side(1), ...side(0).reverse()], colour);
  fill(g, [...side(0.95), ...side(0.55).reverse()], pale(colour, 0.2));
  if (grain) for (const k of [0.6, 0.25, -0.15, -0.5]) {
    const s = side(k + rng() * 0.15);
    const from = Math.floor(rng() * n * 0.3);
    ink(g, s.slice(from, from + Math.ceil(n * (0.4 + rng() * 0.5))), rng, 0.9, INK, 0.8);
  }
  outline(g, whole, rng, Math.min(1.2, 0.6 + w0 * 0.05), INK);
}
// points are [right, up] from a spot on the ground plan
export function trunk(p, x, y, z, pts, w0, w1, colour, grain) {
  if (z >= p.limit) return;
  const q = plane(p, x, y, z);
  bough(p, pts.map(([a, b]) => q(a, b)), w0, w1, colour, grain);
}
// points are [x, y, z] in tiles and pixels
export function beam(p, pts, w0, w1, colour, grain) {
  if (Math.min(...pts.map((v) => v[2])) >= p.limit) return;
  bough(p, pts.map((v) => at(p, ...v)), w0, w1, colour, grain);
}
export function spike(p, x, y, z, h, w = 4, colour = IRON, lean = 0) {
  if (z + h > p.limit) return;
  const q = plane(p, x, y, z);
  shape(p, [q(-w / 2, 0), q(lean, h), q(w / 2, 0)], dark(colour, 0.35), 0.8);
  if (!p.shadow) fill(p.g, [q(-w / 2, 0), q(lean, h), q(0, 0)], pale(colour, 0.15));
}
export function thorns(p, x, y, z, pts, size, n, colour = BARK) {
  if (z >= p.limit) return;
  const q = plane(p, x, y, z);
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * (pts.length - 1), k = Math.floor(t), f = t - k;
    const a = pts[k], b = pts[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = i % 2 ? 1 : -1;
    const nx = (-(b[1] - a[1]) / len) * s, ny = ((b[0] - a[0]) / len) * s, m = size * (0.7 + p.rng() * 0.5);
    const c = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    shape(p, [q(c[0] + ny * 2.4, c[1] - nx * 2.4), q(c[0] + nx * m, c[1] + ny * m + m * 0.35), q(c[0] - ny * 2.4, c[1] + nx * 2.4)], s < 0 ? pale(colour, 0.3) : dark(colour, 0.2), 0.8);
  }
}

// ---- rounded and pointed tops ------------------------------------------
export function dome(p, x, y, r, z, h, colour, draw) {
  if (z + h * 0.4 > p.limit) return;
  const { g, rng } = p;
  const [cx, cy] = iso(x, y, z), rx = r * 45.25, ry = r * 22.6;
  if (p.shadow) {
    for (const k of [0, 0.5, 0.85]) {
      const [u, v] = at(p, x, y, z + h * k), m = Math.sqrt(1 - k * k);
      blob(g, u, v, rx * m, ry * m + h * 0.12, '#000');
    }
    return;
  }
  const line = () => {
    g.beginPath();
    g.moveTo(cx - rx, cy);
    g.bezierCurveTo(cx - rx, cy - h * 0.75, cx - rx * 0.45, cy - h, cx, cy - h);
    g.bezierCurveTo(cx + rx * 0.45, cy - h, cx + rx, cy - h * 0.75, cx + rx, cy);
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
    g.closePath();
  };
  const f = g.createRadialGradient(cx - rx * 0.4, cy - h * 0.62, 0, cx, cy - h * 0.3, rx * 1.25);
  f.addColorStop(0, pale(colour, 0.3));
  f.addColorStop(0.4, colour);
  f.addColorStop(0.75, dark(colour, 0.4));
  f.addColorStop(1, dark(colour, 0.72));
  line();
  g.fillStyle = f;
  g.fill();
  g.save();
  g.clip();
  hatch(g, cx + rx * 0.25, cy - h, cx + rx, cy + ry, rng, 3.4, 0.4, 0.2);
  draw?.(g, cx, cy, rx, ry, h);
  g.restore();
  line();
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.stroke();
}
// A pointed canopy of skins with a ragged hem, tied at the top.
export function canopy(p, x, y, r, z, h, colour) {
  if (z + h * 0.4 > p.limit) return;
  const { g, rng } = p, [cx, cy] = iso(x, y, z), rx = r * 45.25, ry = r * 22.6;
  if (p.shadow) return p.cone(x, y, r, z, h, colour);
  const n = 11, hem = Array.from({ length: n * 2 + 1 }, (_, i) => { const a = (i / (n * 2)) * Math.PI; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry + (i % 2 ? 5 + rng() * 3 : 0)]; });
  const side = (k, t) => { const w = (1 - t) ** 1.25 * 0.96 + 0.04; return [cx + k * rx * w, cy + Math.sqrt(1 - k * k) * ry * w - h * t]; };
  const T = [0, 0.15, 0.35, 0.6, 0.85, 1], whole = [...hem, ...T.map((t) => side(-1, t)), ...[...T].reverse().map((t) => side(1, t))];
  for (let i = 0; i < 8; i++) { // one skin at a time, darker away from the light
    const a = -1 + i * 0.25, b = a + 0.25, c = i < 4 ? pale(colour, [0.1, 0.24, 0.14, 0.02][i]) : dark(colour, [0.12, 0.3, 0.46, 0.6][i - 4]);
    fill(g, [...T.map((t) => side(a, t)), ...[...T].reverse().map((t) => side(b, t))], mix(c, '#7a2f22', rng() < 0.25 ? 0.4 : 0));
  }
  const skirt = [...hem, ...Array.from({ length: 9 }, (_, i) => side(-1 + i * 0.25, 0))];
  fill(g, skirt, dark(colour, 0.35));
  for (let i = 1; i < 8; i++) {
    ink(g, T.map((t) => side(-1 + i * 0.25, t)), rng, 1.3, INK, 0.8);
    if (i % 2) for (let t = 0.1; t < 0.7; t += 0.12) { const [a, b] = side(-1 + i * 0.25, t); ink(g, [[a - 2.2, b], [a + 2.2, b + 1]], rng, 0.9, '#cdb78f', 0); }
  }
  outline(g, whole, rng, 1.3);
}
// Eight-sided steeple; `broken` 0..1 is where it snapped off.
export function spire(p, x, y, r, z, h, colour, broken = 1) {
  if (z + h * 0.3 > p.limit) return;
  const { g, rng } = p;
  const base = Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.7854 + 0.39) * r, Math.sin(i * 0.7854 + 0.39) * r]);
  const up = (i, t) => at(p, x + base[i][0] * (1 - t), y + base[i][1] * (1 - t), z + h * t);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8, nx = base[i][0] + base[j][0], ny = base[i][1] + base[j][1];
    if (!p.shadow && nx + ny < 0) continue;
    const cut = broken < 1 ? [broken - rng() * 0.12, broken + rng() * 0.12] : [1, 1];
    const face = [up(i, 0), up(j, 0), up(j, cut[1]), ...(broken < 1 ? [up(i, cut[0])] : [])];
    const light = (ny - nx) / (2.2 * r);
    shape(p, face, light > 0 ? pale(colour, light * 0.3) : dark(colour, -light * 0.75), 1);
    if (p.shadow) continue;
    for (let t = 0.07; t < Math.min(broken, 0.9) - 0.08; t += 6.5 / h) ink(g, [up(i, t), up(j, t)], rng, 0.7);
    if (light > -0.2) for (let t = 0.16; t < Math.min(broken, 0.92); t += 11 / h) { // crockets
      const [a, b] = up(i, t);
      blob(g, a, b, 1.9, 1.7, INK);
      blob(g, a - 0.3, b - 0.3, 1.1, 1, pale(colour, 0.35));
    }
  }
  if (broken === 1 && !p.shadow) {
    const [a, b] = up(0, 1);
    ink(g, [[a, b + 2], [a, b - 8]], rng, 1.8);
    ink(g, [[a - 3, b - 4], [a + 3, b - 4]], rng, 1.5);
  }
}

// ---- marks of each race ------------------------------------------------
// A raised stone wing, feathers torn; dir -1 opens to the left.
export function wing(p, x, y, z, dir, size, colour = '#aba69b') {
  if (z >= p.limit) return;
  const { rng } = p;
  const q0 = plane(p, x, y, z), q = (a, b) => q0(a * dir * size, b * size);
  const arm = [[0, 0], [7, 17], [19, 30], [33, 33]];
  const on = (t) => { const k = Math.min(2, Math.floor(t * 3)), f = t * 3 - k; return [0, 1].map((j) => arm[k][j] + (arm[k + 1][j] - arm[k][j]) * f); };
  const feather = (t, angle, len, w, c) => {
    const [a, b] = on(t), ux = Math.cos(angle), uy = Math.sin(angle);
    const e = [a + ux * len, b + uy * len];
    shape(p, [q(a - uy * w * 0.4, b + ux * w * 0.4), q(a + ux * len * 0.7 - uy * w, b + uy * len * 0.7 + ux * w), q(...e), q(a + ux * len * 0.7 + uy * w * 0.6, b + uy * len * 0.7 - ux * w * 0.6), q(a + uy * w * 0.4, b - ux * w * 0.4)], c, 0.9);
    if (!p.shadow) ink(p.g, [q(a, b), q(a + ux * len * 0.85, b + uy * len * 0.85)], rng, 0.6);
  };
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), torn = rng() < 0.22 ? 0.55 : 1;
    feather(0.2 + t * 0.8, -0.75 + t * 1.75, (17 + t * 25) * torn, 3.6, dir < 0 ? mix(colour, '#17130f', 0.12 + (1 - t) * 0.25) : dark(colour, 0.4 + (1 - t) * 0.15));
  }
  for (let i = 0; i < 6; i++) feather(0.12 + (i / 5) * 0.82, -0.5 + (i / 5) * 1.5, 11 + i * 1.3, 3.4, dir < 0 ? pale(colour, 0.15) : dark(colour, 0.2));
  const q2 = arm.map(([a, b]) => q(a, b));
  bough(p, q2, 7 * size, 3.5 * size, dir < 0 ? pale(colour, 0.2) : dark(colour, 0.1), false);
}
export function antlers(p, x, y, z, size, colour = '#c9b796') {
  for (const s of [-1, 1]) {
    const b = (pts, w0, w1) => trunk(p, x, y, z, pts.map(([a, c]) => [a * s * size, c * size]), w0 * size, w1 * size, s < 0 ? pale(colour, 0.1) : dark(colour, 0.15), false);
    b([[7, 11], [9, 19], [7, 27]], 2.6, 0.6);
    b([[14, 17], [18, 25], [17, 33]], 2.6, 0.6);
    b([[18, 23], [26, 25], [31, 32]], 2.4, 0.6);
    b([[2, 0], [6, 9], [15, 17], [20, 28], [18, 41]], 4.2, 0.8);
  }
}
// Clumps of red marsh moss, hanging in rags.
export function moss(p, x, y, z, rx, ry = rx * 0.55, colour = MOSS) {
  if (z >= p.limit) return;
  const { g, rng } = p, [cx, cy] = plane(p, x, y, z)(0, 0);
  if (p.shadow) return blob(g, cx, cy, rx, ry, '#000');
  const at = Array.from({ length: Math.round(6 + rx * 0.5) }, () => { const a = rng() * 6.28, d = Math.sqrt(rng()) * 0.75; return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 0.28 + rng() * 0.2]; });
  for (let i = 0; i < rx * 0.7; i++) {
    const a = cx + (rng() - 0.5) * rx * 1.7;
    limb(g, [[a, cy], [a + (rng() - 0.5) * 3, cy + ry * (0.8 + rng() * 0.9)]], 1.6 + rng(), dark(colour, 0.45));
  }
  for (const [a, b, k] of at) blob(g, a, b, rx * k + 1.3, ry * k * 1.3 + 1.3, INK);
  for (const [a, b, k] of at) blob(g, a, b, rx * k, ry * k * 1.3, dark(colour, 0.4));
  for (const [a, b, k] of at) blob(g, a - rx * 0.07, b - ry * 0.14, rx * k * 0.78, ry * k * 0.95, a < cx + rx * 0.25 ? colour : dark(colour, 0.2));
  for (const [a, b, k] of at) if (a < cx + rx * 0.2) blob(g, a - rx * 0.12, b - ry * 0.3, rx * k * 0.42, ry * k * 0.42, pale(colour, 0.2));
  for (let i = 0; i < rx * 0.7; i++) { const a = cx + (rng() - 0.5) * rx * 1.5, b = cy + (rng() - 0.5) * ry * 1.3; limb(g, [[a, b], [a + 1.6, b + 2.6]], 0.9, dark(colour, 0.7)); }
}
export function skull(p, x, y, z, s, light, colour = BONES) {
  if (z >= p.limit) return;
  const { g } = p, q0 = plane(p, x, y, z), q = (a, b) => q0(a * s, b * s);
  shape(p, [q(-5, 5), q(-6, 10), q(-4, 14.5), q(0, 16), q(4, 14.5), q(6, 10), q(5, 5), q(3.4, 3.6), q(3, 0), q(-3, 0), q(-3.4, 3.6)], colour, 1.1);
  if (p.shadow) return;
  fill(g, [q(1.5, 16), q(4, 14.5), q(6, 10), q(5, 5), q(3.4, 3.6), q(3, 0), q(1, 0), q(3, 8)], dark(colour, 0.35));
  for (const k of [-1, 1]) {
    const [a, b] = q(k * 2.5, 7.8);
    blob(g, a, b, 1.9 * s, 2.1 * s, INK);
    if (light) blob(g, a, b, 1.1 * s, 1.2 * s, light);
  }
  fill(g, [q(0, 6.4), q(-0.9, 4.4), q(0.9, 4.4)], INK);
  for (let i = -2; i <= 2; i++) limb(g, [q(i * 1.1, 0.2), q(i * 1.1, 2.6)], 0.6 * s, INK);
}
export function lantern(p, x, y, z, house, s = 1) {
  if (z >= p.limit) return;
  const { g } = p, q0 = plane(p, x, y, z), q = (a, b) => q0(a * s, b * s);
  shape(p, [q(-3.2, 0), q(3.2, 0), q(3.8, 9), q(-3.8, 9)], INK, 0.8);
  if (p.shadow) return;
  fill(g, [q(-2.3, 1), q(2.3, 1), q(2.7, 8), q(-2.7, 8)], LIGHT[house].lo);
  fill(g, [q(-1.3, 1), q(1.3, 1), q(1.6, 7), q(-1.6, 7)], LIGHT[house].hi);
  fill(g, [q(-4.6, 9), q(0, 14), q(4.6, 9)], INK);
}
export function hang(p, house, x, y, z, w, h, side = 'lit') {
  if (p.shadow || z > p.limit) return;
  const { g } = p, [a, b] = iso(x, y, z);
  g.save();
  g.transform(1, side === 'lit' ? 0.5 : side === 'dark' ? -0.5 : 0, 0, 1, a, b);
  banner(g, house, 0, 0, w, h, p.rng);
  g.restore();
}
// Pole with the empire's banner, for a yard corner.
export function standard(p, house, x, y, h = 46, w = 12) {
  if (h > p.limit) return;
  const wood = [WOOD, WHITE, BARK, IRON][house];
  trunk(p, x, y, 0, [[0, -1], [0, h]], 3.4, 2.6, wood, false);
  if (p.shadow) return;
  const [a, b] = plane(p, x, y)(0, h - 4);
  banner(p.g, house, a + w / 2 + 1, b, w, h * 0.5, p.rng);
  if (house === ANGEL) lantern(p, x, y, h, house, 0.7);
  else if (house === ELF) antlers(p, x, y, h - 2, 0.32);
  else if (house === UNDEAD) skull(p, x, y, h - 2, 0.6);
  else spike(p, x, y, h, 9, 5, '#b9b4a8');
}

// ---- openings, drawn in wall coordinates -------------------------------
export function arch(c, x, r, h, colour, y = 0) {
  c.fillStyle = colour;
  c.beginPath();
  c.moveTo(x - r, y);
  c.lineTo(x - r, y - h);
  c.quadraticCurveTo(x - r, y - h - r * 0.9, x, y - h - r * 1.5);
  c.quadraticCurveTo(x + r, y - h - r * 0.9, x + r, y - h);
  c.lineTo(x + r, y);
  c.fill();
}
function fade(c, y, h, hi, lo) {
  const f = c.createLinearGradient(0, y - h, 0, y);
  f.addColorStop(0, hi);
  f.addColorStop(1, lo);
  return f;
}
export function lancet(c, x, y, w, h, house, trim = null) {
  const r = w / 2, { hi, lo } = LIGHT[house];
  if (trim) arch(c, x, r + 2.6, h - r, trim, y + 1.6);
  arch(c, x, r + 1.3, h - r, INK, y + 1.2);
  arch(c, x, r, h - r, fade(c, y, h, hi, lo), y);
  if (w > 5) { c.fillStyle = INK; c.fillRect(x - 0.6, y - h - r * 0.4, 1.2, h + r * 0.4); }
}
// A gateway with light deep inside and bars or boards across it.
export function gateway(c, x, r, h, house, rng, trim, bars = true) {
  const { lo } = LIGHT[house];
  arch(c, x, r + 4.6, h, INK);
  arch(c, x, r + 3.2, h, trim);
  arch(c, x, r + 0.9, h, INK);
  arch(c, x, r, h - 0.5, fade(c, 0, h + r, dark(lo, 0.85), mix(lo, '#ffffff', 0.12)));
  if (!bars) return;
  for (let a = x - r + 1.6; a < x + r; a += 3.7) ink(c, [[a, -h - r], [a, -7]], rng, 1.4);
  for (let b = -11; b > -h - r * 0.8; b -= 5.5) ink(c, [[x - r, b], [x + r, b]], rng, 1.1);
}
export function door(c, x, w, h, rng, colour, trim = null) {
  if (trim) { c.fillStyle = trim; c.fillRect(x - w / 2 - 3.2, -h - 3, w + 6.4, h + 3); }
  c.fillStyle = INK;
  c.fillRect(x - w / 2 - 1.4, -h - 1.4, w + 2.8, h + 2);
  c.fillStyle = colour;
  c.fillRect(x - w / 2, -h, w, h);
  for (let a = x - w / 2 + 2.6; a < x + w / 2; a += 2.8) ink(c, [[a, 0], [a, -h]], rng, 0.7);
  c.fillStyle = INK;
  c.fillRect(x - w / 2, -h * 0.75, w, 1.5);
  c.fillRect(x - w / 2, -h * 0.3, w, 1.5);
}

// ---- surfaces ----------------------------------------------------------
export function bark(c, w, h, rng, colour) { // woven, living trunks side by side
  plain(c, w, h, rng, dark(colour, 0.4));
  for (let x = -2; x < w;) {
    const bw = 6 + rng() * 7, lean = (rng() - 0.5) * 5;
    fill(c, [[x, 0], [x + bw, 0], [x + bw + lean, -h], [x + lean, -h]], mix(colour, rng() < 0.5 ? '#17130f' : '#d8c4a2', rng() * 0.22));
    fill(c, [[x, 0], [x + 2, 0], [x + 2 + lean, -h], [x + lean, -h]], pale(colour, 0.22));
    ink(c, [[x + bw, 0], [x + bw + lean, -h]], rng, 1.7, INK, 0.9);
    ink(c, [[x + bw * 0.5, -h * 0.1], [x + bw * 0.5 + lean * 0.6, -h * 0.7]], rng, 0.7, INK, 0.8);
    if (rng() < 0.3) blob(c, x + bw * 0.5, -h * rng(), 1.6, 2.6, INK);
    x += bw;
  }
}
export function bonewall(c, w, h, rng, colour) { // stacked long bones and skulls
  plain(c, w, h, rng, '#2b2627');
  const dim = parseInt(colour.slice(1, 3), 16) < 130;
  let row = 0;
  for (let y = 0; y > -h; y -= 7, row++) for (let x = -rng() * 6; x < w;) {
    const tone = mix(colour, rng() < 0.5 ? '#6d5f4c' : '#fff6e0', rng() * 0.3);
    if (rng() < 0.2) {
      blob(c, x + 4, y - 3.6, 4.4, 4.1, INK);
      blob(c, x + 4, y - 3.8, 3.6, 3.3, tone);
      blob(c, x + 2.6, y - 3.4, 1, 1.1, dim ? INK : '#2a1a2e');
      blob(c, x + 5.4, y - 3.4, 1, 1.1, dim ? INK : '#2a1a2e');
      x += 8.6;
    } else {
      const n = 11 + rng() * 9, k = y - 3.4 + rng();
      limb(c, [[x + 2, k], [x + n - 2, k]], 5, INK);
      for (const e of [x + 2, x + n - 2]) for (const s of [-1.5, 1.5]) blob(c, e, k + s, 2.6, 2.4, INK);
      for (const e of [x + 2, x + n - 2]) for (const s of [-1.5, 1.5]) blob(c, e, k + s, 1.8, 1.6, tone);
      limb(c, [[x + 2, k], [x + n - 2, k]], 2.8, tone);
      x += n + 1;
    }
  }
}
export function plates(c, w, h, rng, colour) { // riveted black iron
  plain(c, w, h, rng, colour);
  for (let y = 0; y > -h; y -= 15) for (let x = 0; x < w; x += 17) {
    c.fillStyle = mix(colour, rng() < 0.5 ? '#17130f' : '#bfb8c8', rng() * 0.2);
    c.fillRect(x, y - 15, 17, 15);
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.strokeRect(x, y - 15, 17, 15);
    c.fillStyle = pale(colour, 0.4);
    for (const [a, b] of [[2, -2.6], [14, -2.6], [2, -13], [14, -13]]) c.fillRect(x + a, y + b, 1.4, 1.4);
    if (rng() < 0.5) { c.globalAlpha = 0.4; c.fillStyle = '#7a4a34'; c.fillRect(x + rng() * 12, y - 13, 1.6, 9); c.globalAlpha = 1; }
  }
}
export function hides(c, w, h, rng, colour) { // skins sewn together
  plain(c, w + 60, h + 20, rng, colour);
  c.fillRect(-60, -h - 10, 60, h + 20);
  for (let x = -40; x < w + 40;) {
    const bw = 15 + rng() * 11;
    c.fillStyle = mix(colour, ['#17130f', '#d8b88c', '#8a3426'][Math.floor(rng() * 3)], 0.1 + rng() * 0.22);
    c.fillRect(x, -h - 12, bw, h + 24);
    ink(c, [[x, 10], [x + 1, -h - 10]], rng, 1.5, INK, 1);
    for (let y = 0; y > -h; y -= 5) ink(c, [[x - 2, y - rng() * 2], [x + 2.4, y - 1.5]], rng, 0.9, '#d8c39c', 0);
    for (let k = 0; k < 3; k++) { c.globalAlpha = 0.22; blob(c, x + rng() * bw, -rng() * h, 3 + rng() * 4, 2 + rng() * 3, INK); c.globalAlpha = 1; }
    x += bw;
  }
}
export function cracks(g, x, y, n, rng, len = 7, w = 1) {
  for (let i = 0; i < n; i++) {
    let [a, b, turn] = [x, y, rng() * 6.28];
    const pts = [[a, b]];
    for (let k = 0; k < 4; k++) { turn += (rng() - 0.5) * 1.5; a += Math.cos(turn) * len * rng(); b += Math.sin(turn) * len * rng(); pts.push([a, b]); }
    ink(g, pts, rng, w);
  }
}

// ---- roofs that only one race has --------------------------------------
const clipTo = (g, pts, draw) => { g.save(); path(g, pts); g.clip(); draw(); g.restore(); };
// Elves: skins over a ridge pole that sags between two horned ends.
export function tent(p, x0, y0, x1, y1, z, h, colour = HIDE, horns = true) {
  if (z + h * 0.5 > p.limit) return;
  const { g, rng } = p, my = (y0 + y1) / 2;
  const n = 8, ridge = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x0 - 0.06 + (x1 - x0 + 0.12) * t, my, z + h * (0.72 + 0.42 * (2 * t - 1) ** 2)]; });
  const eave = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x0 + (x1 - x0) * t, y1, z - 3 + (i % 2) * 3.4]; });
  if (p.shadow) return shape(p, [...eave.map((v) => at(p, ...v)), at(p, x1, y0, z), ...ridge.reverse().map((v) => at(p, ...v)), at(p, x0, y0, z)], '#000');
  const end = [at(p, x1, y1, z), at(p, x1, y0, z), at(p, ...ridge.at(-1))];
  fill(g, end, dark(BARK, 0.7));
  clipTo(g, end, () => hatch(g, end[0][0], end[2][1], end[1][0], end[0][1], rng, 3, 0.5));
  const slope = [...eave.map((v) => at(p, ...v)), ...ridge.reverse().map((v) => at(p, ...v))];
  clipTo(g, slope, () => {
    const a = at(p, x0, y1, z), b = at(p, x1, y1, z), d = at(p, x0, my, z + h), w = Math.hypot(b[0] - a[0], b[1] - a[1]), len = Math.hypot(d[0] - a[0], d[1] - a[1]);
    g.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (a[0] - d[0]) / len, (a[1] - d[1]) / len, a[0], a[1]);
    hides(g, w, len * 1.2, rng, colour);
  });
  outline(g, slope, rng, 1.3);
  ink(g, [end[0], end[2], end[1]], rng, 3.6, INK);
  ink(g, [end[0], end[2], end[1]], rng, 1.8, '#a58d6c');
  if (horns) for (const [x, s] of [[x0, -1], [x1, 1]]) trunk(p, x, my, z + h * 1.02, [[0, -2], [5 * s, 9], [2 * s, 21]], 4.4, 0.8, BONES, false);
}
// Undead: a black vault clasped by ribs along a spine.
export function vault(p, x0, y0, x1, y1, z, h, colour, ribs = 5) {
  if (z + h * 0.5 > p.limit) return;
  const { g, rng } = p, my = (y0 + y1) / 2, hy = (y1 - y0) / 2;
  const bow = (x, front, lift = 0) => Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * 1.571; return [x, my + (front ? 1 : -1) * Math.cos(a) * (hy + lift * 0.02), z + Math.sin(a) * (h + lift)]; });
  const P = (l) => l.map((v) => at(p, ...v));
  const f0 = P(bow(x0, true)), f1 = P(bow(x1, true)), b1 = P(bow(x1, false));
  if (p.shadow) return shape(p, [...f0, ...P(bow(x0, false)).reverse(), ...b1, ...f1.reverse()], '#000');
  const end = [...f1, ...[...b1].reverse()];
  fill(g, end, dark(colour, 0.62));
  clipTo(g, end, () => hatch(g, end[0][0], end[5][1], end.at(-1)[0], end[0][1], rng, 3.2, 0.5));
  outline(g, end, rng, 1.2);
  for (let i = 0; i < 5; i++) { // lighter where the vault turns to the sky
    const t = i / 4;
    shape(p, [f0[i], f1[i], f1[i + 1], f0[i + 1]], mix(dark(colour, 0.25), pale(colour, 0.2), Math.sin(t * 2.2)), 0.8);
  }
  for (let i = 0; i < ribs; i++) {
    const x = x0 + 0.06 + ((x1 - x0 - 0.12) * i) / (ribs - 1);
    bough(p, P(bow(x, true, 3)), 6.4, 4, BONES, false);
    if (i === ribs - 1) bough(p, P(bow(x, false, 3)), 6.4, 4, dark(BONES, 0.45), false);
    const [a, b] = at(p, x, my, z + h + 4);
    blob(g, a, b, 5.4, 4.6, INK);
    blob(g, a, b, 4.2, 3.4, BONES);
    spike(p, x, my, z + h + 6, 9, 4.4, BONES, -1.5);
  }
}

// ---- props -------------------------------------------------------------
export const TIMBER = ['#8d7557', '#b9b2a2', '#80664b', '#5a5262'];
const STEEL = ['#c3c4c4', '#dcd8c8', '#c8b48e', '#8e8aa0'];
// A stand of spears, swords and a shield: says "barracks" in every race.
export function rack(p, house, x, y) {
  if (p.limit < 34) return;
  const { g } = p, q = plane(p, x, y), wood = TIMBER[house], steel = STEEL[house];
  if (p.shadow) return shape(p, [q(-17, 0), q(-17, 32), q(17, 32), q(17, 0)], '#000');
  const bar = (a, b, w, c) => { limb(g, [a, b], w + 2, INK); limb(g, [a, b], w, c); };
  for (const s of [-1, 1]) bar(q(15 * s, s * -7), q(13 * s, 19 - s * 6.5), 2.6, wood);
  bar(q(-15, 18 + 6), q(15, 18 - 6), 2.4, wood);
  for (const [i, a] of [-10.5, -5, 6, 11].entries()) {
    const d = -a * 0.45;
    bar(q(a, d - 1), q(a + 1.5, d + 33), 1.5, i % 2 ? dark(wood, 0.2) : wood);
    if (i % 2 && house !== ELF) { bar(q(a + 1, d + 15), q(a + 1.7, d + 36), 2.4, steel); bar(q(a - 2.5, d + 14.5), q(a + 5, d + 13.5), 1.6, INK); }
    else fill(g, [q(a - 1.6, d + 31), q(a + 1.8, d + 43), q(a + 4.6, d + 31)], INK), fill(g, [q(a - 0.4, d + 32), q(a + 1.8, d + 40), q(a + 3.4, d + 32)], steel);
  }
  const [a, b] = q(0.5, 12);
  const c = markOn(house);
  blob(g, a, b, 8.6, 10.2, INK);
  blob(g, a, b, 7.2, 8.8, wood);
  blob(g, a - 0.6, b, 5.8, 7.4, c === '#2a211b' ? '#dccfae' : empire(house));
  symbol(g, house, a - 0.4, b, 10, c);
}
const empire = (house) => EMPIRES[house].colour;
export function target(p, house, x, y) {
  if (p.limit < 24) return;
  const { g } = p, q = plane(p, x, y);
  if (!p.shadow) for (const s of [-7, 7]) { limb(g, [q(s, 0), q(s * 0.5, 22)], 4, INK); limb(g, [q(s, 0), q(s * 0.5, 22)], 2.2, TIMBER[house]); }
  const [a, b] = q(0, 17);
  for (const [r, c] of [[10.6, INK], [9.2, '#c4a96c'], [6.4, empire(house)], [3.4, '#efe4c6'], [1.4, INK]]) blob(g, a, b, r, r * 1.05, p.shadow ? '#000' : c);
  if (!p.shadow) limb(g, [q(1, 18), q(10, 24)], 1.6, INK);
}
export function anvil(p, house, x, y) {
  const { g } = p, q = plane(p, x, y);
  trunk(p, x, y, 0, [[0, -2], [0, 9]], 13, 11, TIMBER[house], true);
  if (p.limit < 20) return;
  shape(p, [q(-14, 17), q(-7, 13), q(-4, 9), q(5, 9), q(6, 13), q(11, 14), q(11, 19), q(-7, 19)], '#6b6a70', 1.2);
  if (p.shadow) return;
  fill(g, [q(-13, 17.4), q(-7, 19), q(11, 19), q(11, 17)], '#b4b2b4');
  limb(g, [q(-8, 20.5), q(9, 20.5)], 3.6, INK);
  limb(g, [q(-8, 20.5), q(9, 20.5)], 2, '#ff9a3c');
  limb(g, [q(-7, 20.8), q(3, 20.8)], 1, '#ffe9a8');
}
const straw = (c, w, h, rng, colour) => { plain(c, w, h, rng, colour); for (let i = 0; i < w * h * 0.12; i++) { const a = rng() * w, b = -rng() * h; ink(c, [[a, b], [a + 5, b - 1.5 + rng() * 3]], rng, 0.8, rng() < 0.4 ? INK : pale(colour, 0.35), 0); } };
export const bale = (p, x, y, z = 0) => p.box(x - 0.2, y - 0.15, x + 0.2, y + 0.15, z, 11, straw, '#b99a54');
export function trough(p, house, x, y, liquid = '#6f8792') {
  p.box(x - 0.36, y - 0.11, x + 0.36, y + 0.11, 0, 8, plain, TIMBER[house]);
  if (!p.shadow && p.limit > 9) fill(p.g, [iso(x - 0.32, y - 0.07, 8), iso(x + 0.32, y - 0.07, 8), iso(x + 0.32, y + 0.07, 8), iso(x - 0.32, y + 0.07, 8)], liquid);
}
// The head of whatever this race rides, looking out of its stall.
export function mount(c, house, x, y, rng) {
  const coat = ['#7a5a40', '#d8d2c4', '#8a5b3c', BONES][house];
  c.save();
  c.translate(x, y);
  c.transform(1, -0.35, 0, 1, 0, 0);
  const neck = [[4, 8], [5, -4], [1, -10], [-3, -9], [-11, 0], [-10, 4], [-6, 4], [-3, 1], [-4, 8]];
  fill(c, neck, coat);
  fill(c, [[4, 8], [5, -4], [1, -10], [1, 0], [0, 8]], dark(coat, 0.4));
  outline(c, neck, rng, 1.3);
  if (house === ELF) for (const s of [0, 5]) ink(c, [[s - 1, -9], [s - 3, -16], [s + 1, -21], [s - 3, -16], [s - 7, -18]], rng, 1.7, '#dccba4', 0);
  else { fill(c, [[0, -9], [1, -14], [3.4, -8]], coat); outline(c, [[0, -9], [1, -14], [3.4, -8]], rng, 1); }
  if (house !== UNDEAD) ink(c, [[3, -10], [6, -4], [6, 5]], rng, 2.6, [INK, '#8f98a0', INK][house]);
  blob(c, -3, -4, 1.5, 1.4, house === UNDEAD ? INK : '#17130f');
  if (house === UNDEAD) { blob(c, -3, -4, 0.9, 0.9, LIGHT[3].hi); for (let i = 0; i < 4; i++) ink(c, [[-9 + i * 1.6, 2.5], [-9 + i * 1.6, 4.5]], rng, 0.8); }
  c.restore();
}
export function pile(p, x, y, r, colour, n = 14, tall = 0.6) { // coal, rubble, logs' ends
  if (p.shadow) return blob(p.g, ...at(p, x, y, 2), r, r * 0.45, '#000');
  const { g, rng } = p, [cx, cy] = at(p, x, y);
  for (let i = 0; i < n; i++) {
    const t = i / n, a = rng() * 6.28, d = r * (1 - t) * 0.85, s = r * (0.2 + rng() * 0.14);
    const [u, v] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.45 - t * r * tall];
    const c = mix(colour, rng() < 0.5 ? '#17130f' : '#e8dfcc', rng() * 0.3);
    const pts = Array.from({ length: 5 }, (_, k) => [u + Math.cos(k * 1.257 + a) * s * (0.8 + rng() * 0.5), v + Math.sin(k * 1.257 + a) * s * 0.75]);
    fill(g, pts, dark(c, 0.25));
    fill(g, pts.map(([m, o]) => [m - s * 0.2, o - s * 0.25]), c);
    outline(g, pts, rng, 1);
  }
}
export function wheel(p, house, x, y, r = 10) {
  if (p.limit < r * 2) return;
  const { g } = p, [a, b] = plane(p, x, y)(0, r);
  if (p.shadow) return blob(g, ...plane(p, x, y)(0, r * 0.7), r, r * 0.5, '#000');
  const ring = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(a, b, r * 0.72, r, 0.1, 0, 7); g.stroke(); };
  ring(5, INK);
  ring(2.8, TIMBER[house]);
  for (let i = 0; i < 4; i++) { const t = i * 0.785 + 0.3, u = Math.cos(t) * r * 0.7, v = Math.sin(t) * r; limb(g, [[a - u, b - v], [a + u, b + v]], 1.8, TIMBER[house]); }
  blob(g, a, b, 2.6, 3, INK);
}
