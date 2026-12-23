// The four heroes, half length, on a field 300 wide and 380 high. Light falls from the left.
// The choice screen crops the sides, so everything that matters stays between x = 55 and x = 245.
import { makeRng } from '../sim/map.js';
import { EMPIRES, INK, blob, dark, fill, glow, limb, mix, newCanvas, pale, symbol } from './art.js';
import { brush, curve, form, within } from './art-rig.js';

const { abs, sqrt, sin, cos, exp, max, min, hypot, atan2, PI } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const move = (pts, dx, dy, k = 1) => pts.map(([x, y, c]) => [x * k + dx, y * k + dy, c]);
function fillCurve(g, pts, c) { curve(g, pts); g.fillStyle = c; g.fill(); }
function placed(g, x, y, turn, k, draw) { g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); draw(); g.restore(); }
// A soft pool of shade or light.
function pool(g, x, y, rx, ry, rgb, a, turn = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(1, ry / rx);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  f.addColorStop(0, `rgba(${rgb},${a})`);
  f.addColorStop(0.5, `rgba(${rgb},${a * 0.55})`);
  f.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = f;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}

// ---- cloth, hair and anything else that flows -----------------------------
const spline = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3);
function along(list, t, get) {
  const n = list.length - 1, i = min(n - 1, Math.floor(clamp(t) * n)), k = clamp(t) * n - i;
  const at = (j) => get(list[max(0, min(n, j))]);
  return spline(at(i - 1), at(i), at(i + 1), at(i + 2), k);
}
// Lines laid side by side make a surface: u runs across them, v along them.
const sheet = (guides) => (u, v) => [0, 1].map((k) => along(guides, u, (line) => along(line, v, (p) => p[k])));
// Dark valleys across a cloth: [where, how wide, how deep, how far it drifts on the way down].
const pleats = (folds, base = 0.34) => (u, v) => {
  let s = base;
  for (const [at, wide, deep, drift = 0] of folds) {
    const d = (u - at - drift * v) / wide;
    s += deep * 0.7 * (exp(-d * d) - 0.55 * exp(-((d + 1.7) ** 2) * 1.6)); // lit just before the valley, as the light comes from the left
  }
  return clamp(s);
};
// Paints a surface in a few flat tones, then hatches it along its own lines, thicker where it is darker.
function drape(g, rng, guides, shade, tones, { strips = 64, lines = 420, w = 1.5, light = 0.22, edge = 2.6, long = 0.4, ink = INK } = {}) {
  const at = sheet(guides), S = 18, last = tones.length - 1;
  for (let i = 0; i < strips; i++) {
    const a = [], b = [];
    for (let j = 0; j <= S; j++) { a.push(at(i / strips, j / S)); b.push(at(min(1, (i + 1.5) / strips), j / S)); }
    for (let j = 0; j < S; j++) fill(g, [a[j], b[j], b[j + 1], a[j + 1]].map(([x, y], n) => [x, n > 1 ? y + 0.7 : y]), tones[Math.round(shade((i + 0.5) / strips, (j + 0.5) / S) * last)]);
  }
  for (let i = 0; i < lines; i++) {
    const u = rng(), v = rng() * 1.1 - 0.1, l = long * (0.4 + rng()), s = shade(u, clamp(v + l / 2));
    const pts = [0, 0.25, 0.5, 0.75, 1].map((k) => at(u + (rng() - 0.5) * 0.004, clamp(v + l * k)));
    if (rng() < s * s * 1.5) brush(g, pts, w * (0.35 + s * 0.9), ink, 0.4);
    else if (rng() < light * (1.4 - s)) brush(g, pts, w * 0.6, pale(tones[0], 0.3), 0.5);
  }
  if (edge) for (const u of [0, 1]) brush(g, Array.from({ length: 9 }, (_, j) => at(u, j / 8)), edge, ink, 0.5);
}
// Loose hair: separate strands with gaps between them.
function strands(g, rng, guides, n, w, colours, { from = 0, wild = 3, ink = true } = {}) {
  const at = sheet(guides);
  for (let i = 0; i < n; i++) {
    const u = rng(), v0 = from + rng() * 0.12, v1 = 0.72 + rng() * 0.28, sway = (rng() - 0.5) * wild * 2, phase = rng() * 6;
    const pts = Array.from({ length: 8 }, (_, j) => { const v = v0 + (v1 - v0) * (j / 7), [x, y] = at(u, v); return [x + sin(phase + v * 7) * sway * v, y + cos(phase + v * 5) * sway * v * 0.5]; });
    const k = w * (0.5 + rng() * 0.9);
    if (ink) brush(g, pts, k + 1.5, INK, 0.3);
    brush(g, pts, k, colours[Math.floor(rng() * colours.length)], 0.3);
  }
}
// Hatching round a form: strokes start on `edge` (a line) and pull inwards, bending as the surface does.
function round(g, rng, edge, pull, bend, n, w, colour = INK) {
  for (let i = 0; i < n; i++) {
    const t = (i + rng() * 0.5) / n, x = along(edge, t, (p) => p[0]), y = along(edge, t, (p) => p[1]), k = 0.45 + rng() * 0.75;
    brush(g, [[x, y], [x + pull[0] * k * 0.5 + bend[0] * k, y + pull[1] * k * 0.5 + bend[1] * k], [x + pull[0] * k, y + pull[1] * k]], w * (0.5 + rng() * 0.8), colour, 0.12);
  }
}
// Fur, laid lock over lock from the bottom row up. Spots are [x, y, direction].
function pelt(g, rng, spots, colours, len, w) {
  for (const [x, y, a] of spots) {
    const l = len * (0.65 + rng() * 0.7), t = a + (rng() - 0.5) * 0.5, bend = (rng() - 0.5) * 0.5;
    const c = colours[Math.floor(rng() * colours.length)];
    const p = (k, side) => [x + cos(t + bend * k) * l * k - sin(t) * side, y + sin(t + bend * k) * l * k + cos(t) * side];
    const lock = [p(0, w), p(0.5, w * 0.95), [...p(1, 0), 1], p(0.45, -w * 0.95), p(0, -w)];
    fillCurve(g, move(lock, 0.9, 1.3), INK);
    fillCurve(g, lock, c);
    brush(g, [p(0.05, 0), p(0.5, w * 0.2), p(0.95, 0)], 1, dark(c, 0.6), 0.6);
    brush(g, [p(0.1, w * 0.5), p(0.55, w * 0.55), p(0.85, w * 0.1)], 0.9, dark(c, 0.45), 0.4);
    brush(g, [p(0.1, -w * 0.5), p(0.6, -w * 0.4)], 0.9, pale(c, 0.35), 0.4);
  }
}
const row = (rng, from, to, n, angle, loose = 4) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1);
  return [from[0] + (to[0] - from[0]) * t + (rng() - 0.5) * loose, from[1] + (to[1] - from[1]) * t + (rng() - 0.5) * loose, typeof angle === 'function' ? angle(t) : angle];
});
function rivet(g, x, y, r = 2.6, c = '#b9b4a8') {
  blob(g, x + 0.6, y + 0.8, r + 0.7, r + 0.7, INK);
  blob(g, x, y, r, r, c);
  blob(g, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.4, '#fffaf0');
}
// Sky or haze: a soft gradient with dry brush marks in it.
function backdrop(g, rng, high, low, marks, slope = 0) {
  const f = g.createLinearGradient(0, 0, 0, 380);
  f.addColorStop(0, high);
  f.addColorStop(1, low);
  g.fillStyle = f;
  g.fillRect(0, 0, 300, 380);
  for (let i = 0; i < 90; i++) {
    const x = rng() * 360 - 60, y = rng() * 380, l = 50 + rng() * 120;
    g.globalAlpha = 0.05 + rng() * 0.1;
    brush(g, [[x, y], [x + l / 2, y + slope * l * 0.5 - 4 + rng() * 6], [x + l, y + slope * l]], 1.5 + rng() * 9, marks[i % marks.length]);
  }
  g.globalAlpha = 1;
}

// ---- faces -----------------------------------------------------------------
// One eye, `x, y` its middle, `side` -1 towards the light. `slant` lifts the outer corner.
function eye(g, rng, x, y, side, o) {
  const e = o.open ?? 1, r = 8.4, out = side * r, up = o.slant ?? 1;
  const lid = [[x - out, y + 0.8, 1], [x - out * 0.45, y - 3.5 * e], [x + out * 0.3, y - 3.9 * e], [x + out, y - up, 1]];
  const low = [[x + out * 0.4, y + 2.9 * e], [x - out * 0.4, y + 2.8 * e]];
  const white = [...lid, ...low];
  fillCurve(g, white, side < 0 ? '#efe7d8' : '#b9ad9d');
  within(g, white, () => {
    const ix = x + (o.look ?? 0), iy = y - 0.5 + (o.drop ?? 0);
    blob(g, ix, iy, 4.5, 4.7, INK);
    blob(g, ix, iy, 3.9, 4.1, dark(o.iris, 0.35));
    blob(g, ix - 0.4, iy + 1, 3, 2.8, o.iris);
    for (let a = 0; a < 12; a++) limb(g, [[ix + cos(a * 0.52) * 1.8, iy + sin(a * 0.52) * 1.9], [ix + cos(a * 0.52) * 3.5, iy + sin(a * 0.52) * 3.7]], 0.4, a % 3 ? dark(o.iris, 0.5) : pale(o.iris, 0.4));
    blob(g, ix, iy, 1.9, 2, INK);
    blob(g, ix - 1.6, iy - 1.5, 1.1, 1.2, '#fff');
    blob(g, ix + 1.5, iy + 1.7, 0.6, 0.5, 'rgba(255,255,255,0.65)');
    brush(g, lid.map(([a, b]) => [a, b + 1.2]), 3, 'rgba(24,16,18,0.5)');
    blob(g, x - out * 0.9, y + 0.8, 1.2, 1, '#b87a6c');
  });
  brush(g, lid, o.lash ?? 2.7, INK, 0.62);
  brush(g, [[x + out * 0.6, y - 2.6 * e], [x + out * 1.05, y - up], [x + out * 1.3, y - up - (o.wing ?? 1.4)]], 1.7, INK, 0.4);
  brush(g, [[x + out * 0.95, y - up + 1], ...low, [x - out * 0.7, y + 1.8]], 1, o.deep, 0.3);
  brush(g, [[x - out * 0.85, y - 2.6 * e], [x - out * 0.1, y - 6.6 * e - 0.6], [x + out * 1.05, y - 3.6 * e - up]], 1.1, side < 0 ? dark(o.deep, 0.2) : INK, 0.5);
  if (!o.soft) brush(g, [[x - out * 0.7, y + 5], [x + out * 0.1, y + 6.8], [x + out * 0.8, y + 5]], 0.8, o.deep, 0.5);
  // the brow, hair by hair
  const b = o.brow ?? 0, h = o.lift ?? 0;
  const st = o.stern ?? 0;
  const arch = [[x - out * 1.1, y - 9 + b], [x - out * 0.2, y - 12.6 + b * 0.3 - h + st * 3], [x + out * 0.75, y - 13 - h + st * 1.2], [x + out * 1.5, y - 8.6 - h * 0.6 - st * 2]];
  brush(g, arch, (o.brows ?? 3) * 0.8, o.hair, 0.35);
  for (let i = 0; i < 17; i++) {
    const t = i / 17, px = along(arch, t, (p) => p[0]), py = along(arch, t, (p) => p[1]), l = (o.brows ?? 3) * (1.5 - t * 0.7);
    brush(g, [[px, py + l * 0.4], [px + side * l * 0.8, py - l * (0.7 - t)]], 0.9, i % 4 === 3 ? pale(o.hair, 0.3) : o.hair, 0.3);
  }
}
// A living face, seen nearly from the front. Origin between the eyes; 62 up to the crown, 54 down to the chin.
function visage(g, rng, o) {
  const { skin, deep } = o, mid = mix(skin, deep, 0.34), w = o.wide ?? 1, j = o.jaw ?? 1, cx = o.turn ?? -2, len = o.long ?? 0;
  const rgb = [1, 3, 5].map((i) => parseInt(deep.slice(i, i + 2), 16)).join(',');
  const top = o.crown ?? 61, right = [[24 * w, 11 - top], [31.5 * w, -28], [30.5 * w, -4], [28.5 * w, 14], [20.5 * j, 36 + len * 0.7], [9.5 * j, 50 + len]];
  const head = [[-31 * w, -5], [-32 * w, -28], [-24 * w, 10 - top], [-12 * w, 2.4 - top], [0, -top], [12 * w, 2.4 - top], ...right, [-1, 54 + len], [-11 * j, 50 + len], [-21.5 * j, 36 + len * 0.7], [-29 * w, 14]];
  form(g, head, skin, [], 2.2);
  within(g, head, () => {
    // planes turned from the light
    fillCurve(g, [[13, -64], [19, -40], [22, -18], [27, -4], [20, 10], [15.5, 22], [18, 31], [11, 42], [7, 60], [44, 70], [46, -62]], mid);
    fillCurve(g, [[-34, 17], [-27, 16], [-19, 27], [-13, 42], [-18, 50], [-36, 44]], mix(skin, deep, 0.18));
    pool(g, 34, -10, 27, 68, rgb, 0.85);
    pool(g, 27, 42, 24, 24, rgb, 0.7);
    pool(g, -36, 34, 18, 28, rgb, 0.38);
    pool(g, cx - 13.5, -4, 14, 8.5, rgb, 0.62);
    pool(g, cx + 14.5, -4, 15, 9.5, rgb, 0.9);
    pool(g, 0, -66, 46, 20, rgb, 0.6);
    pool(g, cx, 57 + len, 20, 8, rgb, 0.6);
    pool(g, -13, -34, 21, 15, '255,250,235', 0.55);
    pool(g, cx - 17, 12, 13, 9, '255,248,230', 0.6, 0.3);
    if (o.flush) { pool(g, cx - 17, 14, 17, 10, o.flush, 0.62, 0.2); pool(g, cx + 18, 14, 15, 10, o.flush, 0.6, -0.2); pool(g, cx, 12, 13, 8, o.flush, 0.45); }
    pool(g, -4, 47 + len, 8, 5, '255,248,230', 0.45);
    o.skinned?.(g);
    // hatching that turns with the cheek
    round(g, rng, right, [o.soft ? -8 : -13, 3], [-1, 3], o.soft ? 38 : 46, o.soft ? 0.7 : 1, o.soft ? dark(deep, 0.15) : INK);
    round(g, rng, [[21, -46], [27, -12], [22, 12], [16, 34], [7, 50 + len]], [-9, 5], [0, 3], o.soft ? 0 : 30, 0.7, dark(deep, 0.25));
    round(g, rng, [[-30, 14], [-22 * j, 36], [-11 * j, 50 + len]], [8, 3], [0, 3], o.soft ? 0 : 13, 0.7, deep);
    round(g, rng, [[-22, -52], [0, -59], [22, -52]], [2, 9], [0, 0], 16, 0.7, deep);
  });
  // nose: a lit ridge, a side in shade, wings and nostrils
  const n = o.nose ?? 1;
  fillCurve(g, [[cx + 2.6, -7, 1], [cx + 4, 6], [cx + 7.6 * n, 17], [cx + 7 * n, 21.6], [cx + 1, 22.6, 1], [cx + 2.4, 14]], mix(skin, deep, 0.55));
  pool(g, cx + 1, 25, 11, 5, rgb, 0.65);
  fillCurve(g, [[cx - 1.8, -4, 1], [cx - 0.6, 8], [cx + 0.6, 16], [cx - 2.4, 17], [cx - 2.4, 6]], pale(skin, 0.4));
  pool(g, cx - 1.2, 16.6, 4.4, 3.4, '255,250,238', 0.95);
  brush(g, [[cx - 6.4 * n, 15.5], [cx - 7.8 * n, 19], [cx - 5.6 * n, 21.6]], 1.4, dark(deep, 0.2));
  brush(g, [[cx + 6.4 * n, 14.6], [cx + 8.6 * n, 18.6], [cx + 6 * n, 21.8]], 1.7);
  brush(g, [[cx - 5.4 * n, 21.4], [cx - 2.6, 20.2], [cx - 0.4, 23], [cx + 2.4, 20.4], [cx + 5.8 * n, 21.4]], 1.8, INK, 0.5);
  for (const s of [-1, 1]) brush(g, [[cx + s * 1.6, 21.6], [cx + s * 3.6, 20.4], [cx + s * 5.4 * n, 21.6]], 2.4);
  brush(g, [[cx + 4, -9], [cx + 3, -2], [cx + 4.4, 7]], 1.2, dark(deep, 0.2));
  for (let i = 0; i < 6; i++) brush(g, [[cx + 3.2 + i * 0.4, -3 + i * 3.4], [cx + 6.6 + i * 0.6, -1 + i * 3.4]], 0.7, dark(deep, 0.35));
  const e = { ...o, deep };
  eye(g, rng, cx - 13.6, 0, -1, e);
  eye(g, rng, cx + 14.4, 0, 1, { ...e, ...o.other });
}

// ---- hands -----------------------------------------------------------------
// A bone is a shaft with two knuckles.
function bone(g, a, b, w, c = '#e2d8c0') {
  for (const [k, tone] of [[2.2, INK], [0, c]]) {
    limb(g, [a, b], w + k, tone);
    for (const [x, y] of [a, b]) blob(g, x, y, w * 0.78 + k / 2, w * 0.72 + k / 2, tone);
  }
  const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = hypot(nx, ny) || 1, s = nx > 0 ? 1 : -1;
  brush(g, [[a[0] + s * nx / l * w * 0.3, a[1] + s * ny / l * w * 0.3], [b[0] + s * nx / l * w * 0.3, b[1] + s * ny / l * w * 0.3]], w * 0.34, dark(c, 0.45));
}

// ---- cel painting: flat tones inside drawn curves -----------------------
// Isolde and Maren are drawn on their own field, about 120 units from brow to chin, and scaled down in place.
const shape = (g, d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
const line = (g, d, w, c = INK) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
// A shape, its darker parts (clipped to it) and its outline.
function cel(g, d, c, parts = [], w = 1.4, edge = INK) {
  const p = new Path2D(d);
  g.fillStyle = c;
  g.fill(p);
  if (parts.length) { g.save(); g.clip(p); for (const [q, tone] of parts) { g.fillStyle = tone; g.fill(new Path2D(q)); } g.restore(); }
  if (w) { g.strokeStyle = edge; g.lineWidth = w; g.stroke(p); }
}
const inside = (g, d, draw) => { g.save(); g.clip(new Path2D(d)); draw(); g.restore(); };
function ramp(g, x0, y0, x1, y1, ...stops) {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c));
  return f;
}
// One lock of hair: outline, body, a shaded belly and a thin light.
function lock(g, pts, w, [light, base, deep, edge], peak = 0.35) {
  brush(g, pts, w + (w > 4 ? 1.5 : 1), edge, peak);
  brush(g, pts, w, base, peak);
  if (w > 5.5) {
    brush(g, pts.map(([x, y]) => [x + w * 0.16, y + w * 0.1]), w * 0.42, deep, peak);
    brush(g, pts.map(([x, y]) => [x - w * 0.2, y - w * 0.1]), w * 0.16, light, peak);
  }
}

// A grown woman's face in three-quarter view, turned to the right. Eyes on y = 6, chin near (12, 68).
// `long` stretches the lower face, `slim` narrows the chin.
function fairFace(g, o) {
  const { skin, shade, blush, ink: edge, long = 1, slim = 0, lid = 0, slant = 0 } = o, L = (y) => 8 + (y - 8) * long;
  const face = `M37,-54 C41,-36 41.4,-22 40,-12 C38.4,-5 38.2,0 39.4,6 C${42 - slim * 0.4},${L(14)} ${41 - slim},${L(24)} ${38 - slim},${L(33)} C${34 - slim},${L(46)} ${26 - slim * 0.6},${L(57)} 18.4,${L(64)} C14,${L(68)} 9,${L(68.4)} 3.6,${L(65.4)} C-12,${L(58)} -32,${L(46)} -39.4,${L(28)} C-46,8 -50,-30 -46,-54 Z`;
  shape(g, face, skin);
  inside(g, face, () => {
    shape(g, `M-60,14 C-40,18 -33,${L(38)} -12,${L(52)} C-2,${L(59)} 4,${L(63)} 8,${L(75)} L-60,${L(75)} Z`, shade);
    pool(g, -19, 27, 16, 8, blush, 0.3, 0.1);
    pool(g, 33, 26, 9, 7, blush, 0.3, -0.2);
  });
  o.fringe(g, face);
  brush(g, [[37, -54], [40.8, -26], [39.6, -10], [38.6, 1], [40.8 - slim * 0.4, L(14)], [38 - slim, L(33)], [29 - slim * 0.7, L(52)], [18, L(64.4)], [10, L(67.6)], [3, L(65)]], 1.4, edge, 0.7);
  brush(g, [[10, L(67.6)], [-3, L(62.4)], [-22, L(50.6)], [-36, L(34)], [-42, 14]], 1.4, edge, 0.3);

  for (const [cx, w, s] of [[-13.4, 13, -1], [26.8, 8.8, 1]]) {
    const X = (k) => cx + s * k * w, y = 6, up = (k) => (k + 1) * -slant, top = y - 9.6 + lid, bot = y + 8.6;
    const lidLine = `M${X(-1)},${y + 2.4} C${X(-0.72)},${top + 1.8} ${X(-0.2)},${top - 0.4} ${X(0.3)},${top + 0.2 + up(0.3)} C${X(0.72)},${top + 1 + up(0.7)} ${X(0.96)},${y - 3.6 + up(1)} ${X(1.02)},${y + 0.6 + up(1)}`;
    const white = `${lidLine} C${X(0.9)},${y + 5.4 + up(0.4)} ${X(0.5)},${bot} ${X(0.02)},${bot} C${X(-0.5)},${bot} ${X(-0.86)},${y + 6} ${X(-1)},${y + 2.4} Z`;
    shape(g, white, '#fbfafd');
    inside(g, white, () => {
      const ix = cx - s * w * 0.02 + (o.look ?? 0) * w, iy = y - 0.4, rx = w * 0.56, ry = 10;
      blob(g, ix, iy, rx + 0.7, ry + 0.7, o.rim);
      g.fillStyle = ramp(g, 0, iy - ry, 0, iy + ry, o.iris[0], o.iris[0], o.iris[1], o.iris[2]);
      g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, 7); g.fill();
      pool(g, ix, iy + 6.4, rx * 0.9, 4.6, o.spark, 0.75);
      blob(g, ix, iy + 0.6, rx * 0.4, ry * 0.42, o.rim);
      g.save(); g.translate(0, 3.4); line(g, lidLine, 5.6, 'rgba(52,36,78,0.34)'); g.restore(); // the lid's shadow
      blob(g, ix - rx * 0.36, iy - 3.4, rx * 0.3, 2.5, '#fff', -0.3);
      blob(g, ix + rx * 0.42, iy + 4.4, rx * 0.15, 1.2, 'rgba(255,255,255,0.85)');
    });
    const lash = [[X(-1.04), y + 3], [X(-0.72), top + 3], [X(-0.2), top + 0.2], [X(0.34), top - 0.2 + up(0.3)], [X(0.8), top + 2.8 + up(0.8)], [X(1.06), y - 0.4 + up(1)], [X(1.26), y - 2.6 + up(1.2)]];
    brush(g, lash, 3.1, o.lash, 0.7);
    brush(g, [[X(0.86), top + 4 + up(0.9)], [X(1.08), top + 2.6 + up(1.1)], [X(1.2), top + 0.6 + up(1.2)]], 1.3, o.lash, 0.1);
    brush(g, [[X(0.98), y + 3.4 + up(0.6)], [X(0.68), y + 7.6], [X(0.16), bot + 0.4]], 0.9, o.lash, 0.2);
    brush(g, [[X(-0.66), top - 1.6], [X(0), top - 3.8], [X(0.6), top - 3.4 + up(0.6)], [X(1), top - 0.6 + up(1)]], 0.7, edge, 0.5); // the fold above
  }
  const [bi, bm, bo] = o.brow; // inner end, arch, outer end
  brush(g, [[-1.4, -11.6 + bi], [-13, -15.4 + bm], [-25, -14.6 + bo * 0.6], [-32, -9.6 + bo]], 2.1, o.hair, 0.3);
  brush(g, [[18.2, -11.8 + bi], [25.6, -15 + bm], [32.4, -13.6 + bo * 0.6], [36.6, -9.8 + bo]], 1.9, o.hair, 0.3);
  // nose: a short bridge line, the shadow under it and one nostril
  const n = L(31);
  shape(g, `M19.6,${n + 1.6} C22,${n + 0.6} 25,${n + 1} 25.8,${n + 0.2} C26,${n + 3} 23.4,${n + 4} 20.4,${n + 3.2} Z`, shade);
  brush(g, [[23.4, n - 8], [25, n - 3], [26, n - 0.2], [24.2, n + 2]], 1, edge, 0.75);
  brush(g, [[19.6, n + 1.4], [20.8, n + 2.4], [22, n + 2]], 0.8, edge, 0.5);
  // mouth: an upper lip with its bow, a fuller lower lip, and the line between
  const m = L(48.4), c = o.mouth;
  shape(g, `M8.6,${m - c} C12,${m - 1.6} 15,${m - 2.2} 17,${m - 2} C18.4,${m - 1.5} 19.2,${m - 1.6} 20.4,${m - 2} C22.6,${m - 1.9} 24.4,${m - 1.4} 26,${m - c} C22,${m + 1} 13,${m + 1.2} 8.6,${m - c} Z`, mix(o.lips, edge, 0.16));
  shape(g, `M10.4,${m - c * 0.5} C14,${m + 0.8} 22,${m + 0.8} 25,${m - c * 0.5} C23.4,${m + 3.2} 20.6,${m + 4.1} 17.8,${m + 4} C14.6,${m + 3.9} 12,${m + 2.6} 10.4,${m - c * 0.5} Z`, o.lips);
  brush(g, [[5.6, m - c * 1.25], [11, m + 0.1], [18, m + 0.7], [23.4, m], [27.6, m - c * 1.25]], 1, o.lash, 0.5);
  brush(g, [[15.6, m + 3], [18.2, m + 3.4], [20.8, m + 2.9]], 0.9, 'rgba(255,255,255,0.55)', 0.5);
  brush(g, [[14.4, m + 7.4], [17.4, m + 8], [20.2, m + 7.3]], 0.9, shade, 0.5);
}
// Hair as many tapering locks that share one flow. `guides` run from root to tip, side by side.
function tress(g, rng, guides, [light, base, deep, edge], { n = 24, w = 9, lines = 14, shine = 0, uneven = 0.2, at = 0.22, peak = 0.35, sheetFill = 0.8, tone } = {}) {
  const flow = sheet(guides), locks = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, end = 1 - rng() * uneven, wide = w * (0.8 + rng() * 0.4);
    locks.push([u, end, wide, Array.from({ length: 9 }, (_, j) => flow(u, (j / 8) * end))]);
  }
  const a = [], b = [];
  for (let j = 0; j <= 10; j++) { a.push(flow(0, (j / 10) * sheetFill)); b.unshift(flow(1, (j / 10) * sheetFill)); }
  const body = (c, more) => {
    if (sheetFill) { curve(g, [...a, ...b].map(([x, y], i) => (i === 0 || i === 10 || i === 11 || i === 21 ? [x, y, 1] : [x, y])));
    g.fillStyle = g.strokeStyle = c; g.lineWidth = more; g.fill(); if (more) g.stroke(); }
    for (const [, , wide, p] of locks) brush(g, p, wide + more, c, peak);
  };
  if (tone) return body(tone, 0);
  body(edge, 2.4);
  body(base, 0);
  locks.forEach(([u, , wide, p], i) => { if ((i * 7) % 5 < 2) brush(g, p.map(([x, y], j) => [x + wide * 0.1, y + wide * 0.12 * (j / 8)]), wide * 0.62, mix(base, deep, 0.55 + 0.4 * u), 0.6); });
  if (shine) locks.forEach(([u], i) => { // one broken band of light where the head turns toward it
    const long = shine * (0.45 + 0.55 * abs(sin(i * 0.9 + 0.6))), v = at + (shine - long) * 0.5, p = [0, 0.5, 1].map((t) => flow(u, v + t * long));
    brush(g, p, w * 0.5, mix(base, light, 0.62), 0.5);
  });
  for (let i = 0; i < lines; i++) {
    const u = (i + 0.3 + rng() * 0.4) / lines, from = rng() * 0.25, to = 0.55 + rng() * 0.42;
    brush(g, Array.from({ length: 8 }, (_, j) => flow(u, from + (to - from) * (j / 7))), 0.6 + rng() * 0.7, mix(edge, deep, 0.35), 0.4);
  }
}
// Fine lines laid along a fold, only inside `d`. From one edge curve to another, both given as two points.
function shadeLines(g, rng, d, [ax, ay], [bx, by], [dx, dy], n, c = INK, w = 0.7) {
  inside(g, d, () => { for (let i = 0; i < n; i++) { const t = (i + rng() * 0.7) / n, k = 0.5 + rng() * 0.6, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; brush(g, [[x, y], [x + dx * k * 0.5 + 1, y + dy * k * 0.5], [x + dx * k, y + dy * k]], w, c, 0.15); } });
}
// A finger: even in width with a round tip.
function finger(g, pts, w, skin, edge) {
  g.lineCap = g.lineJoin = 'round';
  for (const [c, k] of [[edge, w + 1.9], [skin, w]]) { curve(g, pts, false); g.strokeStyle = c; g.lineWidth = k; g.stroke(); }
}

const HONEY = ['#f4d9a8', '#c4935c', '#96633f', '#54301f'], SILVER = ['#ffffff', '#d9ddec', '#a3a9ca', '#4b4a78'];
const DAWN = { skin: '#ffe9da', shade: '#efbfad', blush: '255,120,110', ink: '#7a3f35', rim: '#1c3560', iris: ['#2a5694', '#4b8fcc', '#9ad6ee'], spark: '200,240,255', lash: '#3b2422', hair: '#8a5a32', lips: '#d9807c', mouth: 2.2, brow: [-0.6, 0, 0.6], lid: 1.2 };
const NIGHT = { skin: '#f6e8ec', shade: '#bba9cf', blush: '225,110,130', ink: '#4a3558', rim: '#123640', iris: ['#1d6068', '#36a8a4', '#a6efe0'], spark: '190,255,240', lash: '#251d33', hair: '#767c9e', lips: '#b9606f', mouth: 0.4, brow: [3, 0.6, -1.4], lid: 3, slant: 0.9, long: 1.07, slim: 1.8 };

// Heads in the face's own units, the parting near (18, -78).
function braidedHead(g, rng) {
  const [, , deep, edge] = HONEY;
  cel(g, 'M8,-93 C38,-90 56,-58 52,-20 C54,4 54,22 46,40 C40,20 30,0 0,0 C-30,10 -36,46 -46,66 C-66,56 -82,18 -80,-20 C-76,-62 -40,-94 8,-93 Z', deep, [], 1.2, edge);
  const left = [[[18, -74], [9, -58], [-1, -40], [-9, -24]], [[17, -78], [-6, -62], [-22, -40], [-27, -14]], [[15, -81], [-18, -68], [-38, -38], [-42, 14]]];
  const right = [[[19, -74], [23, -58], [28, -42], [34, -25]], [[20, -78], [33, -62], [42, -36], [43, -2]], [[20, -82], [44, -66], [51, -34], [49, 16]]];
  const fringe = (tone) => { tress(g, makeRng(5), left, HONEY, { n: 5, w: 18, lines: 6, uneven: 0.12, tone, sheetFill: 0.62 }); tress(g, makeRng(6), right, HONEY, { n: 4, w: 13, lines: 4, uneven: 0.12, tone, sheetFill: 0.6 }); };
  fairFace(g, { ...DAWN, fringe: (k, face) => inside(k, face, () => { k.translate(-2, 7); fringe(DAWN.shade); }) });
  // far side, then the near side swept back to the nape
  tress(g, rng, [[[19, -70], [35, -54], [45, -24], [47, 6], [46, 34]], [[15, -84], [37, -74], [51, -38], [51, 4], [47, 40]], [[8, -93], [38, -88], [57, -52], [55, 0], [49, 44]]], HONEY, { n: 10, w: 9, lines: 5, uneven: 0.1 });
  tress(g, rng, [[[18, -68], [-8, -52], [-34, -30], [-46, 2], [-49, 32], [-54, 60]], [[16, -78], [-20, -68], [-52, -42], [-64, -4], [-62, 30], [-56, 62]], [[13, -86], [-28, -86], [-64, -58], [-78, -12], [-72, 32], [-58, 66]], [[16, -93], [-30, -99], [-75, -67], [-86, -12], [-78, 36], [-60, 70]]], HONEY, { n: 22, w: 10, lines: 13, shine: 0.13, at: 0.27, uneven: 0.05 });
  fringe();
  // a loose lock before each ear
  tress(g, rng, [[[-38, -26], [-49, 4], [-45, 36], [-50, 64], [-62, 84]], [[-34, -26], [-42, 6], [-38, 36], [-42, 62], [-56, 86]]], HONEY, { n: 3, w: 9, lines: 2, uneven: 0.15, sheetFill: 0 });
  tress(g, rng, [[[46, -24], [49, 8], [47, 34], [52, 54]], [[49, -24], [53, 8], [51, 32], [59, 56]]], HONEY, { n: 2, w: 7, lines: 1, sheetFill: 0 });
}
function elfEar(g) {
  cel(g, 'M-38,2 C-46,-8 -62,-15 -78,-21 C-94,-27 -106,-35 -118,-46 C-115,-26 -102,-5 -82,9 C-68,19 -54,29 -44,27 C-39,22 -37,12 -38,2 Z', NIGHT.skin,
    [['M-42,6 C-52,-3 -68,-9 -84,-16 C-98,-22 -108,-30 -115,-40 C-108,-22 -96,-8 -80,2 C-66,9 -54,14 -50,25 L-38,28 Z', NIGHT.shade], ['M-100,-60 L-125,-60 L-104,-24 Z', '#e3a8b6']], 1.4, NIGHT.ink);
  brush(g, [[-47, 9], [-60, 1], [-80, -7], [-98, -19]], 1.2, NIGHT.ink, 0.3);
  brush(g, [[-47, 9], [-52, 15], [-48, 22]], 1, NIGHT.ink, 0.4);
}
function silverHead(g, rng) {
  const [, , deep, edge] = SILVER;
  cel(g, 'M8,-93 C38,-90 56,-58 51,-20 C52,2 52,22 46,38 C40,20 30,0 0,0 C-30,10 -36,30 -44,40 C-66,34 -84,18 -80,-20 C-76,-62 -40,-94 8,-93 Z', deep, [], 1.2, edge);
  const left = [[[18, -76], [8, -52], [2, -28], [3, -3]], [[16, -78], [-4, -58], [-15, -32], [-13, -5]], [[15, -80], [-14, -64], [-29, -36], [-27, -2]], [[13, -82], [-20, -68], [-41, -36], [-41, 12]]];
  const right = [[[19, -76], [18, -52], [17, -28], [20, -4]], [[20, -78], [28, -58], [32, -34], [31, -8]], [[20, -82], [42, -64], [49, -34], [46, 12]]];
  const fringe = (tone) => { tress(g, makeRng(8), left, SILVER, { n: 7, w: 13, lines: 6, uneven: 0.24, tone, peak: 0.3, sheetFill: 0.5 }); tress(g, makeRng(9), right, SILVER, { n: 5, w: 11, lines: 4, uneven: 0.24, tone, peak: 0.3, sheetFill: 0.5 }); };
  fairFace(g, { ...NIGHT, fringe: (k, face) => inside(k, face, () => { k.translate(-2, 6); fringe(NIGHT.shade); }) });
  tress(g, rng, [[[19, -70], [36, -54], [45, -24], [47, 8], [45, 44]], [[15, -84], [37, -74], [51, -38], [51, 6], [48, 54]], [[8, -93], [38, -88], [57, -52], [55, 4], [50, 62]]], SILVER, { n: 10, w: 8, lines: 5, uneven: 0.2 });
  tress(g, rng, [[[18, -68], [-8, -54], [-34, -36], [-50, -6], [-58, 30], [-70, 66]], [[16, -78], [-20, -70], [-54, -48], [-72, -12], [-82, 26], [-98, 58]], [[13, -86], [-28, -88], [-68, -64], [-88, -22], [-104, 14], [-128, 40]], [[16, -93], [-30, -101], [-79, -74], [-102, -32], [-124, -4], [-156, 12]]], SILVER, { n: 24, w: 11, lines: 14, shine: 0.13, at: 0.27, uneven: 0.12 });
  elfEar(g);
  fringe();
  tress(g, rng, [[[-34, -40], [-46, -6], [-45, 34], [-46, 70], [-56, 112]], [[-30, -40], [-39, -4], [-36, 36], [-36, 72], [-44, 120]]], SILVER, { n: 3, w: 9, lines: 3, uneven: 0.2, sheetFill: 0 });
}
// a fine stroke of war paint under each eye
function warPaint(g) {
  for (const [p, w] of [[[[-3, 22.6], [-16, 24.4], [-31, 19]], 2.8], [[[21, 22.4], [29, 23.8], [39, 18.8]], 2.4]]) brush(g, p, w, '#c4242c', 0.4);
}

// ---- Brannoch Vael, the Gravedigger ------------------------------------
function brannoch(g, rng) {
  backdrop(g, rng, '#d9d5ca', '#857f76', ['#f6f2e8', '#a49d92', '#bab3a7'], 0.02);
  pool(g, 128, 96, 170, 130, '255,253,244', 0.75);
  // the graves he dug himself, going pale with distance
  for (const [x, y, k] of [[66, 158, 0.42], [90, 150, 0.3], [232, 152, 0.36], [262, 168, 0.55], [30, 176, 0.7], [288, 186, 0.8], [212, 146, 0.24]]) placed(g, x, y, (x % 7) * 0.03 - 0.09, k, () => {
    const c = mix('#4a443e', '#c2bcb0', 1 - k * 0.8);
    fill(g, [[-4, 70], [-3.4, -40], [3.4, -41], [4, 70]], c);
    fill(g, [[-19, -22], [20, -25], [20, -18], [-19, -15]], c);
  });
  fillCurve(g, [[-20, 214], [50, 186], [150, 196], [250, 184], [330, 204], [330, 400], [-20, 400]], '#6d665d');

  // the slab on his back: only its iron neck and the long grip show
  placed(g, 200, 192, 0.17, 1, () => {
    const slab = [[-25, 40, 1], [-26, -26, 1], [-18, -30, 1], [24, -28, 1], [27, -8, 1], [22, -3, 1], [27, 4, 1], [26, 40, 1]];
    form(g, slab, '#8f9190', [[[[-28, 42, 1], [-28, -32, 1], [-15, -32, 1], [-13, 42, 1]], '#e6e4da'], [[[6, 42, 1], [8, -32, 1], [32, -32, 1], [32, 42, 1]], '#45464a']], 2.6);
    within(g, slab, () => { round(g, rng, [[26, -28], [26, 40]], [-22, 7], [0, 2], 30, 1.2); round(g, rng, [[2, -28], [0, 40]], [-9, 3], [0, 1], 16, 0.8); });
    // a crossguard made of two coffin handles
    form(g, [[-44, -34], [-40, -42], [-20, -40], [20, -40], [42, -43], [47, -35], [42, -24], [35, -26], [36, -31], [18, -29], [-18, -29], [-33, -31], [-32, -25], [-40, -23]], '#77736d', [[[[-46, -44], [44, -46], [40, -38], [-42, -36]], '#d9d5c8'], [[[10, -34], [50, -36], [50, -20], [8, -22]], '#2e2c2c']], 2.2);
    for (const x of [-14, 0, 14]) rivet(g, x, -34.5, 2.2, x > 4 ? '#8a8680' : '#dcd8cc');
    limb(g, [[0, -42], [0, -146]], 15.5, INK);
    limb(g, [[0, -42], [0, -146]], 12, '#8c7357');
    limb(g, [[3.4, -42], [3.4, -146]], 5, '#4c3b2c');
    limb(g, [[-3.6, -44], [-3.6, -144]], 2.6, '#c8b08c');
    for (let y = -142; y < -42; y += 8) { brush(g, [[-7, y + 6], [0, y + 1], [7, y - 3]], 2.4); brush(g, [[-6, y + 9], [0, y + 4]], 0.9, '#5f4a36'); }
    round(g, rng, [[6.5, -144], [6.5, -44]], [-7, 2], [0, 0], 34, 0.8);
    g.lineWidth = 8.5; g.strokeStyle = INK; g.beginPath(); g.arc(0, -159, 9, 0, 7); g.stroke();
    g.lineWidth = 4.8; g.strokeStyle = '#a9a59b'; g.stroke();
    g.lineWidth = 1.6; g.strokeStyle = '#efece2'; g.beginPath(); g.arc(-0.6, -159.6, 9.6, 2.6, 4.9); g.stroke();
  });

  // chest in the dark of the cloak
  const chest = [[98, 190], [204, 190], [214, 400], [92, 400]];
  fillCurve(g, chest, '#1b1614');
  const plate = [[112, 196], [150, 206], [190, 196], [198, 260], [188, 306], [150, 318], [114, 306], [105, 258]];
  form(g, plate, '#8b8984', [[[[106, 196], [128, 198], [122, 260], [130, 316], [104, 306]], '#d2cfc4'], [[[152, 200], [200, 194], [206, 320], [158, 322], [166, 260]], '#38373a']], 2.4);
  within(g, plate, () => {
    round(g, rng, [[196, 196], [200, 256], [190, 308]], [-40, 8], [0, 4], 44, 1.3);
    round(g, rng, [[152, 206], [151, 316]], [-16, 4], [0, 3], 34, 0.8);
    round(g, rng, [[112, 200], [106, 256], [114, 306]], [10, 3], [0, 2], 20, 0.7);
    brush(g, [[150, 204], [152, 260], [150, 318]], 3.2);
    fillCurve(g, [[128, 236, 1], [143, 231, 1], [146, 250, 1], [131, 254, 1]], '#a7a298'); // a patch nailed over an old hole
    brush(g, [[128, 236], [143, 231], [146, 250], [131, 254], [128, 236]], 1.4);
    for (const [x, y] of [[130, 238], [141, 234], [143, 248], [133, 251]]) rivet(g, x, y, 1.3);
  });
  // two straps, and what a gravedigger keeps to hand
  const strap = (a, b, w, c) => {
    const nx = (b[1] - a[1]), ny = a[0] - b[0], l = hypot(nx, ny), q = (p, s) => [p[0] + nx / l * s, p[1] + ny / l * s, 1];
    form(g, [q(a, w), q(b, w), q(b, -w), q(a, -w)], c, [[[q(a, -w * 0.1), q(b, -w * 0.1), q(b, -w * 1.2), q(a, -w * 1.2)], dark(c, 0.45)]], 2);
    for (let t = 0.03; t < 1; t += 0.035) for (const s of [w - 2.2, 2.2 - w]) { const p = q([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], s); blob(g, p[0], p[1], 1.1, 0.6, INK, atan2(b[1] - a[1], b[0] - a[0])); }
  };
  strap([108, 200], [204, 344], 8, '#6d4d36');
  // iron nails in loops along the strap
  for (let i = 0; i < 5; i++) placed(g, 123 + i * 14.4, 224 + i * 21.6, 0.62 + (i % 2) * 0.06, 1, () => {
    form(g, [[-2.6, -14, 1], [2.6, -14, 1], [2, 12, 1], [0, 22, 1], [-2, 12, 1]], '#a9a69e', [[[[0.4, -16, 1], [4, -16, 1], [4, 24, 1], [0, 24, 1]], '#3f3d3e']], 1.4);
    form(g, [[-5, -18, 1], [4, -19, 1], [5.6, -14.6, 1], [-4.6, -13.4, 1]], '#d5d1c6', [[[[1, -20, 1], [7, -20, 1], [7, -12, 1], [1, -12, 1]], '#5b5856']], 1.5);
    form(g, [[-6.6, -4], [6.6, -5], [6.6, 2], [-6.6, 3]], '#8d6547', [[[[1, -6], [8, -6], [8, 4], [1, 4]], '#4a3324']], 1.4);
  });
  // short spade, blade up, tucked through the other strap
  placed(g, 128, 338, 0.1, 1, () => {
    limb(g, [[0, -20], [0, 80]], 9.5, INK); limb(g, [[0, -20], [0, 80]], 6.4, '#90714f'); limb(g, [[-1.6, -20], [-1.6, 80]], 1.6, '#cdb088');
    const blade = [[-19, -19, 1], [-17, -46], [-11, -64], [0, -72, 1], [11, -64], [17, -46], [19, -19, 1], [20, -13, 1], [4, -11], [-4, -11], [-20, -13, 1]];
    form(g, blade, '#a5a39c', [[[[-22, -10], [-20, -70], [-6, -74], [-9, -12]], '#e4e1d6'], [[[4, -8], [7, -74], [20, -70], [20, -8]], '#4a494b']], 2.2);
    within(g, blade, () => { round(g, rng, [[16, -64], [15, -14]], [-16, 4], [0, 2], 24, 1); for (let i = 0; i < 26; i++) blob(g, -14 + rng() * 28, -74 + rng() * 16, 1 + rng() * 1.8, 0.8 + rng() * 1.6, i % 3 ? '#4a372a' : '#7a5c44'); });
    form(g, [[-5, -14], [0, -34], [5, -14], [5, 0], [-5, 0]], '#7b7872', [[[[1, -36], [8, -20], [8, 4], [1, 4]], '#35332f']], 1.6);
  });
  // rope
  placed(g, 176, 336, 0, 1, () => {
    for (let r = 27; r > 9; r -= 5) {
      for (const [w, c] of [[6.6, INK], [4.6, '#a98f69']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.ellipse(0, 0, r * 0.82, r, 0.2, 0, 7); g.stroke(); }
      for (let a = 0; a < 6.28; a += 5.2 / r) { const x = cos(a) * r * 0.82, y = sin(a) * r; brush(g, [[x - 1.6, y - 1.8], [x + 1.6, y + 1.8]], 1.1, a < 2.2 || a > 5.6 ? INK : '#5b4630'); }
    }
  });

  // the cloak: grave-cloth, heavy with rain, falling to the ground
  const cloth = ['#b8a78c', '#978369', '#74624f', '#4d4035', '#2a211c'];
  const outer = (s, seed) => {
    const m = (pts) => pts.map(([x, y]) => [150 + s * x, y]);
    const guides = [
      m([[34, 188], [42, 226], [50, 282], [44, 340], [50, 404]]), m([[52, 184], [68, 224], [74, 290], [70, 344], [78, 404]]),
      m([[74, 186], [96, 222], [104, 290], [102, 346], [110, 404]]), m([[92, 194], [126, 220], [136, 292], [138, 348], [146, 404]]),
      m([[106, 206], [150, 232], [160, 300], [168, 350], [178, 404]]),
    ];
    const folds = seed === 0
      ? [[0.07, 0.045, 0.6], [0.24, 0.05, 0.75, -0.03], [0.42, 0.035, 0.5, 0.04], [0.55, 0.06, 0.8, 0.02], [0.75, 0.04, 0.6, -0.04], [0.92, 0.06, 0.7]]
      : [[0.04, 0.07, 0.75], [0.22, 0.05, 0.7, 0.03], [0.38, 0.07, 0.8, -0.02], [0.58, 0.05, 0.7, 0.04], [0.74, 0.07, 0.8], [0.93, 0.08, 0.8]];
    drape(g, rng, guides, pleats(folds, seed ? 0.46 : 0.24), cloth, { strips: 120, lines: 700, w: 1.15, light: 0.4, edge: 3.6 });
    for (let i = 0; i < 9; i++) { const x = 150 + s * (46 + i * 13), y = 398 - rng() * 60; brush(g, [[x, y + 40], [x + 1, y + 16], [x - 1, y]], 3); }
  };
  outer(-1, 0); outer(1, 1);
  // neck, in the shadow of the jaw
  form(g, [[112, 142], [190, 142], [200, 196], [152, 210], [100, 196]], '#a67d5d', [[[[142, 140], [206, 140], [206, 214], [146, 214], [154, 180]], '#5a3a29'], [[[106, 168], [134, 186], [172, 188], [206, 170], [206, 138], [106, 138]], '#2f1e17']], 2);
  round(g, rng, [[196, 160], [198, 196]], [-40, 8], [0, 3], 16, 1.3);
  round(g, rng, [[116, 180], [146, 202]], [3, -16], [2, 0], 10, 0.9, '#3c261b');
  // pelt over the shoulders
  const fur = ['#b7a488', '#9a866b', '#7f6b54', '#d0c0a4', '#8a765d'], shade = ['#5b4d40', '#463a31', '#6d5d4d', '#3a302a'];
  const fan = (a, b) => (t) => a + (b - a) * t;
  for (let r = 0; r < 6; r++) {
    const y = 236 - r * 9.5, reach = 1 - r * 0.075;
    pelt(g, rng, row(rng, [150 - 132 * reach, y + 14 - r * 2.4], [150 - 34, y - 14 + r * 2.6], 22, fan(2.35, 1.35)), fur, 26, 2.9);
    pelt(g, rng, row(rng, [150 + 34, y - 14 + r * 2.6], [150 + 132 * reach, y + 14 - r * 2.4], 22, fan(1.75, 0.8)), r > 3 ? [...shade, '#8a765d'] : shade, 26, 2.9);
  }
  pelt(g, rng, row(rng, [104, 184], [150, 212], 13, fan(2.2, 1.6)), fur, 21, 3.4);
  pelt(g, rng, row(rng, [198, 184], [150, 212], 13, fan(0.95, 1.55)), shade, 21, 3.4);

  // shaved head, seen from the front, and the iron jaw
  placed(g, 150, 112, 0, 1.2, () => {
    for (const s of [-1, 1]) {
      const c = s < 0 ? '#c4966f' : '#6d4835';
      form(g, [[s * 30, -8], [s * 36.5, -12], [s * 38, -2], [s * 35.4, 12], [s * 30, 16]], c, [], 1.6);
      brush(g, [[s * 34, -8], [s * 35, -1], [s * 32, 5]], 1.4);
      brush(g, [[s * 31.6, -4], [s * 33, 2], [s * 31.4, 9]], 1.2);
    }
    visage(g, rng, {
      skin: '#d6a881', deep: '#5e392a', iris: '#8f8a7c', hair: '#5d5248', lips: '#9b6a52', wide: 1.04, jaw: 1.2, turn: 0,
      open: 0.66, slant: 0.6, wing: 0.2, brow: 4.6, brows: 5.6, stern: 1.5, crown: 53, lash: 2.6, nose: 1.22,
      skinned: () => {
        fillCurve(g, [[-36, -12, 1], [-30, -24], [-24, -36], [-6, -43], [10, -42], [25, -33], [31, -22], [36, -10, 1], [44, -74], [-44, -74]], 'rgba(62,48,42,0.26)');
        for (let i = 0; i < 520; i++) { // stubble of a shaved scalp
          const x = -34 + rng() * 68, y = -58 + rng() * 34;
          if (y < -38 + x * x * 0.022) brush(g, [[x, y], [x * 1.03, y - 1.8]], 0.7, rng() < 0.3 ? '#8d8175' : '#3b302a');
        }
        for (const [a, b, c, w] of [[[-22, -19], [-4, -22], [18, -19], 1.3], [[-19, -25], [-2, -28], [17, -25], 1.1], [[-14, -31], [0, -33], [13, -31], 0.8]]) { brush(g, [a, b, c], w, '#6b4030'); brush(g, [[a[0], a[1] + 1.4], [b[0], b[1] + 1.4], [c[0], c[1] + 1.4]], w * 0.7, '#f0cba4'); }
        for (const s of [-1, 1]) { brush(g, [[s * 3, -10], [s * 2.4, -15], [s * 4, -19]], 1.6, '#5e392a'); for (const k of [0, 1, 2]) brush(g, [[s * 25, -2 + k * 2.4], [s * 30, -4 + k * 4.4]], 0.9, '#5e392a'); brush(g, [[s * 7, 6], [s * 14, 9.4], [s * 21, 7]], 1, '#5e392a'); }
      },
    });
    for (const pts of [[[-25, -40], [-20, -30], [-22, -18], [-17, -9]], [[9, -50], [15, -41], [11, -31], [14, -24]], [[-24, 4], [-19, 10], [-20, 18]], [[-6, -52], [-9, -45]]]) { // old wounds, badly sewn
      brush(g, pts, 3, '#7a3b2c');
      brush(g, pts.map(([x, y]) => [x - 0.9, y]), 1.3, '#f6d2b0');
      for (let t = 0.2; t < 0.95; t += 0.2) { const x = along(pts, t, (p) => p[0]), y = along(pts, t, (p) => p[1]); brush(g, [[x - 3.4, y - 0.6], [x + 3.2, y + 0.8]], 0.9, '#4c2519'); }
    }
    const jaw = [[-34, 8, 1], [-24, 15], [-14, 25], [-6, 29], [6, 29], [14, 25], [24, 15], [34, 8, 1], [35.6, 28], [28, 49], [13, 64], [0, 67], [-13, 64], [-28, 49], [-35.6, 28]];
    form(g, jaw, '#8b8c8f', [[[[-40, 4], [-25, 14], [-20, 28], [-23, 48], [-14, 66], [-42, 62]], '#e2e0d8'], [[[4, 27], [16, 22], [40, 2], [42, 50], [20, 72], [2, 72], [6, 48]], '#37373c']], 2.6);
    within(g, jaw, () => {
      round(g, rng, [[36, 10], [34, 32], [26, 50], [10, 66]], [-22, 4], [-1, 4], 40, 1.3);
      round(g, rng, [[4, 30], [5, 66]], [-13, 2], [0, 2], 20, 0.8);
      round(g, rng, [[-35, 14], [-34, 34], [-24, 52]], [9, 2], [0, 2], 18, 0.7);
      brush(g, [[0, 28], [0, 46], [0, 68]], 2.8);
      brush(g, [[-36, 23], [-22, 36], [0, 42], [22, 36], [36, 23]], 2.2);
      brush(g, [[-36, 25], [-22, 38], [-2, 44]], 0.9, '#f8f6ee');
      for (const s of [-1, 1]) for (const x of [6, 12, 18]) { brush(g, [[s * x, 46 - x * 0.22], [s * (x + 0.4), 58 - x * 0.5]], 3.8); brush(g, [[s * x - 1.7, 47 - x * 0.22], [s * (x + 0.4) - 1.7, 57 - x * 0.5]], 0.8, '#f1eee4'); }
      brush(g, [[-28, 28], [-22, 31], [-25, 36]], 1); brush(g, [[14, 30], [19, 27]], 1.1);
      for (const [x, y] of [[-26, 42], [-9, 33], [20, 48]]) pool(g, x, y, 6, 4, '122,66,38', 0.6);
    });
    for (const [x, y] of [[-31, 15], [-30.6, 33], [31, 15], [30.6, 33], [-12, 30.6], [12, 30.6]]) rivet(g, x, y, 1.9, x > 0 ? '#8a8883' : '#ebe7da');
    for (const s of [-1, 1]) { limb(g, [[s * 33, 10], [s * 35, -4]], 4.4, INK); limb(g, [[s * 33, 10], [s * 35, -4]], 2.2, s < 0 ? '#96714e' : '#4a3426'); }
  });
  // breath through the iron, white in the cold
  const puffs = [[120, 162, 7, 4], [110, 158, 9, 6], [100, 154, 11, 9], [88, 158, 7, 5], [90, 144, 14, 11], [104, 140, 7, 6], [74, 142, 9, 7], [80, 128, 13, 11], [94, 124, 7, 7], [66, 128, 6, 5], [72, 114, 9, 8], [84, 112, 6, 6], [62, 106, 6, 5], [72, 100, 5, 5], [56, 96, 3, 3]];
  for (const [x, y, a, b] of puffs) blob(g, x + 0.5, y + 0.7, a + 0.8, b + 0.8, '#6b655c');
  for (const [x, y, a, b] of puffs) blob(g, x, y, a, b, '#f6f4ed');
  for (const [x, y, a, b] of puffs.slice(2)) {
    pool(g, x + a * 0.35, y + b * 0.5, a * 0.9, b * 0.7, '140,134,126', 0.4);
    pool(g, x - a * 0.3, y - b * 0.3, a, b, '255,254,249', 0.9);
    for (let i = 0; i < 9; i++) { const t = -0.4 + rng() * 2; blob(g, x + cos(t) * a * (0.6 + rng() * 0.35), y + sin(t) * b * (0.6 + rng() * 0.35), 0.4, 0.4, '#5a534b'); }
  }
  for (const pts of [[[62, 104], [56, 94], [62, 84], [58, 74]], [[78, 94], [74, 84], [80, 76]]]) { brush(g, pts, 4, '#f4f1e9'); brush(g, move(pts, 1.6, 0.6), 0.9, '#6b665d'); }
}

// ---- Isolde Marrow, the Lantern Saint -------------------------------------
// A quill with a round tip, lying along +x.
function plume(g, x, y, turn, len, w, [light, base, deep, edge]) {
  placed(g, x, y, turn, 1, () => {
    cel(g, `M0,${-w * 0.3} C${len * 0.3},${-w * 0.52} ${len * 0.8},${-w * 0.56} ${len * 0.95},${-w * 0.22} C${len * 1.01},${w * 0.02} ${len * 0.97},${w * 0.26} ${len * 0.88},${w * 0.36} C${len * 0.6},${w * 0.54} ${len * 0.25},${w * 0.46} 0,${w * 0.3} Z`, base,
      [[`M0,${w * 0.06} C${len * 0.4},${w * 0.1} ${len * 0.8},0 ${len},0 L${len},${w} L0,${w} Z`, deep], [`M${len * 0.5},${-w * 0.42} C${len * 0.7},${-w * 0.5} ${len * 0.86},${-w * 0.44} ${len * 0.93},${-w * 0.2} C${len * 0.8},${-w * 0.3} ${len * 0.7},${-w * 0.3} ${len * 0.5},${-w * 0.42} Z`, light]], 1, edge);
    line(g, `M${len * 0.1},${w * 0.04} C${len * 0.4},${w * 0.08} ${len * 0.7},0 ${len * 0.92},${w * 0.02}`, 0.6, edge);
  });
}
// A raised wing seen from the front: the arm climbs from the shoulder at the origin to the wrist, and the feathers hang from it.
function wing(g, tones) {
  const arm = [[4, 6], [-10, -46], [-22, -96], [-40, -134], [-66, -146], [-88, -128]], at = (t) => [0, 1].map((k) => along(arm, t, (p) => p[k]));
  const row = (n, w, len, set, drop) => { for (let i = n - 1; i >= 0; i--) { const t = i / (n - 1), [x, y] = at(0.05 + t * 0.95); plume(g, x - drop * 0.2, y + drop, 1.62 + 0.62 * t ** 1.4, len(t), w, set); } };
  row(15, 25, (t) => 96 + 150 * sin(min(1, t * 1.15) * 1.5), tones, 8);
  row(14, 23, (t) => 62 + 84 * sin(min(1, t * 1.15) * 1.5), [tones[0], mix(tones[0], tones[1], 0.5), mix(tones[1], tones[2], 0.7), tones[3]], 5);
  row(14, 20, (t) => 38 + 36 * t, [tones[0], tones[0], tones[1], tones[3]], 2);
  // the arm itself, under small down
  const down = (w, c) => { g.lineCap = g.lineJoin = 'round'; curve(g, arm, false); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  down(21, tones[3]); down(19, tones[0]);
  for (let i = 0; i < 26; i++) { const [x, y] = at((i + 0.5) / 26), s = i % 2 ? 4 : -4; placed(g, x + s, y + 2, 0.2, 1, () => line(g, 'M-4,-2 C-4,3 4,3 4,-2', 0.9, tones[2])); }
}
function lantern(g) { // hangs from the origin
  glow(g, 0, 32, 78, '255,196,96', 0.9);
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(0, 4, 5.4, 0, 7); g.stroke(); g.strokeStyle = '#e2b863'; g.lineWidth = 1.5; g.stroke();
  cel(g, 'M-9,21 L9,21 L11,53 L-11,53 Z', ramp(g, 0, 21, 0, 53, '#ffb03e', '#fff0b8', '#ffc65c'), [], 1.2);
  shape(g, 'M0,27 C4,34 5,39 3,46 L-3,46 C-5,39 -3,34 0,27 Z', '#fffdf0');
  for (const x of [-4.4, 4.4]) line(g, `M${x * 0.85},21 L${x * 1.1},53`, 1.1);
  cel(g, 'M-13,53 L13,53 L11,58 L-11,58 Z', '#c89a48', [['M2,52 L14,52 L14,59 L2,59 Z', '#7e5a2a']], 1.2);
  cel(g, 'M-12,21 L12,21 C9,14 4,13 3,9 L-3,9 C-4,13 -9,14 -12,21 Z', '#c89a48', [['M3,8 L14,22 L2,22 Z', '#7e5a2a']], 1.2);
}
// The dress of rings under her plate, seen in rows.
function mail(g, rng, shape, c, step = 5) {
  form(g, shape, dark(c, 0.45), [], 2.2);
  const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]), x0 = min(...xs), x1 = max(...xs), y1 = max(...ys);
  within(g, shape, () => {
    for (let y = min(...ys), r = 0; y < y1 + step; y += step * 0.72, r++) for (let x = x0 + (r % 2) * step / 2; x < x1 + step; x += step) {
      const t = (x - x0) / (x1 - x0);
      g.beginPath(); g.arc(x, y, step * 0.5, 0.2, 2.94);
      g.strokeStyle = INK; g.lineWidth = 1.7; g.stroke();
      g.strokeStyle = mix(pale(c, 0.45), dark(c, 0.3), clamp(t * 1.1)); g.lineWidth = 0.9; g.stroke();
    }
  });
}
function isolde(g, rng) {
  // dawn through what is left of the window
  g.fillStyle = ramp(g, 40, 0, 260, 380, '#7fa9d4', '#cfe0ea', '#ffe9c0', '#f3c98e', '#9db4cd');
  g.fillRect(0, 0, 300, 380);
  pool(g, 176, 110, 190, 190, '255,250,226', 1);
  const glass = ['#6fa0d0', '#a9cbe4', '#f2c777', '#e8a86c', '#8fb7dc', '#f7e0a6'];
  g.save();
  g.globalAlpha = 0.6;
  for (let r = 0; r < 4; r++) for (let i = 0, n = 10 + r * 5; i < n; i++) {
    const a = 58 + r * 38, b = a + 34, t0 = (i / n) * 6.283 + r * 0.2, t1 = t0 + 6.283 / n - 0.03, at = (t, d) => [158 + cos(t) * d, 104 + sin(t) * d];
    if (rng() < 0.42) { if (rng() < 0.6) fill(g, [at(t0, b), at(t0 + 0.12, b), at(t0 + 0.05, b - 14)], glass[i % 6]); continue; }
    fill(g, [at(t0, a), at(t0, b), at((t0 + t1) / 2, b + 1), at(t1, b), at(t1, a)], glass[Math.floor(rng() * 6)]);
  }
  g.restore();
  g.globalAlpha = 0.5;
  for (const d of [56, 94, 132, 170]) { g.beginPath(); g.arc(158, 104, d, 0, 7); g.lineWidth = 1.6; g.strokeStyle = '#5c7390'; g.stroke(); }
  for (let i = 0; i < 20; i++) if (i % 5) line(g, `M${158 + cos(i * 0.314) * 56},${104 + sin(i * 0.314) * 56} L${158 + cos(i * 0.314) * 208},${104 + sin(i * 0.314) * 208}`, 1.2, '#5c7390');
  g.globalAlpha = 0.2;
  for (let i = 0; i < 5; i++) fill(g, [[130 + i * 14, 60], [146 + i * 16, 60], [60 + i * 80, 400], [10 + i * 74, 400]], '#fffbe6');
  g.globalAlpha = 1;

  const ash = ['#fdfaf5', '#e3dedd', '#b9b4c0', '#676377'], far = ['#efedf0', '#cfcfda', '#a4a7bd', '#666a84'];
  placed(g, 184, 196, 0, 1, () => { g.scale(-1, 1); wing(g, far); });
  placed(g, 112, 198, 0, 1, () => wing(g, ash));
  // a thin halo, cracked through
  for (const [w, c] of [[4, '#a8762c'], [2.4, '#ffe08a']]) for (const [a, b] of [[-3.3, -1.72], [-1.62, -0.42], [-0.34, 0.3]]) { g.beginPath(); g.ellipse(150, 66, 60, 54, 0.1, a, b); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }

  g.save();
  g.translate(0, -6);
  const white = '#f8f6f8', cool = '#cbd9ec', blue = '#94b0d6', trim = '#6d9ccf', s = DAWN.skin, e = DAWN.ink;
  // robe over the hips, then the breastplate
  cel(g, 'M112,262 C100,310 92,350 84,402 L222,402 C216,350 208,306 194,262 Z', white, [['M176,262 C188,310 196,350 198,402 L230,402 L196,258 Z', cool], ['M140,270 C138,320 132,360 126,402 L144,402 C148,356 150,310 150,270 Z', cool], ['M166,270 C172,320 172,360 170,402 L180,402 C182,356 176,310 170,270 Z', blue]], 1.7);
  const plate = 'M112,184 C104,206 104,236 112,258 C114,268 114,274 112,282 C136,294 172,294 196,282 C194,272 194,266 196,256 C204,234 204,206 192,184 C170,196 134,196 112,184 Z';
  cel(g, plate, '#cfd9e2', [['M108,184 C116,204 116,236 122,258 C124,272 124,284 126,296 L100,290 L98,184 Z', '#f3f7f9'], ['M184,182 C190,206 188,234 180,258 C176,272 176,284 176,298 L204,292 L210,184 Z', '#8a9cb2']], 1.7);
  line(g, 'M152,196 C154,216 153,240 152,262 M112,258 C136,270 172,270 196,257 M112,271 C136,283 172,283 196,271', 1.1, '#4d5d76');
  shadeLines(g, rng, plate, [200, 196], [196, 284], [-16, 4], 22, '#34425a', 0.9);
  placed(g, 171, 224, 0.05, 1, () => { symbol(g, 1, 0, 0, 19, '#d6a64e'); });
  // neck and mail collar
  cel(g, 'M133,130 C135,152 132,166 122,176 L178,176 C168,166 165,152 166,134 Z', s, [['M126,130 L170,134 L172,150 C160,150 146,158 140,178 L122,180 Z', DAWN.shade]], 1.2, e);
  mail(g, rng, [[120, 168], [134, 175], [152, 178], [168, 175], [180, 168], [198, 188], [176, 199], [152, 202], [126, 199], [104, 188]], '#d6e0ea', 5);
  line(g, 'M121,168 C134,180 166,181 180,168', 3, '#8a5f24'); line(g, 'M121,168 C134,180 166,181 180,168', 1.6, '#f0c76a');

  // mantle over the far shoulder, and the raised arm in its wide sleeve
  const upper = 'M180,182 C200,182 214,194 218,212 C222,236 220,262 214,288 C202,296 190,290 186,278 C190,250 190,214 180,182 Z';
  cel(g, upper, white, [['M206,190 C212,220 208,256 200,296 L226,296 L226,200 Z', cool]], 1.6);
  const sleeve = 'M190,284 C196,264 206,244 214,226 C220,224 228,226 231,231 C232,258 236,300 246,352 C228,366 204,366 186,352 C184,326 184,304 190,284 Z';
  cel(g, sleeve, white, [['M224,232 C218,270 222,320 232,368 L252,360 L236,230 Z', cool], ['M200,262 C196,300 198,334 204,368 L214,368 C206,330 204,296 206,254 Z', cool], ['M214,240 C208,280 212,330 220,368 L227,368 C218,326 214,284 219,236 Z', blue]], 1.7);
  shadeLines(g, rng, sleeve, [218, 246], [228, 356], [12, 3], 22, '#5f7fae');
  line(g, 'M186,345 C204,359 228,359 245,345', 5.2, INK); line(g, 'M186,345 C204,359 228,359 245,345', 3.6, trim);
  cel(g, 'M213,226 C218,221 228,222 232,231 C227,236 218,234 213,226 Z', '#6b84ad', [], 1.3);
  // that hand: a loose fist, back towards us, with the lantern's ring over two fingers
  cel(g, 'M214,230 C214,222 212,216 213,208 L231,207 C232,216 230,224 230,232 C226,235 218,234 214,230 Z', s, [['M224,204 C226,214 224,224 222,236 L236,236 L236,204 Z', DAWN.shade]], 1.2, e);
  placed(g, 231, 206, 0.03, 0.88, () => lantern(g));
  for (let i = 0; i < 4; i++) finger(g, [[215 + i * 0.6, 212 - i * 5], [226, 209.6 - i * 5], [235 - i * 1.1, 211 - i * 4.8]], 4.6, i < 1 ? DAWN.shade : s, e);
  cel(g, 'M211,217 C208,208 209,199 214,194 C219,193 222,196 222,201 C222,208 222,214 220,219 Z', s, [], 0, e);
  line(g, 'M212,220 C208,208 209,199 214,194.6', 1.2, e);
  finger(g, [[215, 217], [219, 212], [223, 213]], 4.8, s, e);

  // near arm: silver at the shoulder, sleeve to the elbow and back, the hand laid on her breastplate
  const near = 'M88,196 C76,214 70,244 72,270 C74,288 84,298 98,296 C112,290 128,278 140,268 L131,250 C120,256 112,260 106,260 C108,238 114,216 116,200 Z';
  const fall = 'M76,266 C76,300 70,336 60,372 C84,384 112,380 130,362 C136,332 140,300 145,272 C143,262 138,252 131,249 C116,260 98,268 76,266 Z';
  cel(g, fall, white, [['M112,262 C116,300 112,344 102,386 L134,378 L146,270 L130,250 Z', cool], ['M90,268 C92,306 86,346 74,384 L86,384 C98,344 100,304 98,268 Z', cool], ['M122,262 C126,300 122,340 116,380 L126,376 C132,336 134,300 131,262 Z', blue]], 1.7);
  shadeLines(g, rng, fall, [128, 270], [114, 366], [-12, 4], 26, '#5f7fae');
  line(g, 'M62,364 C84,376 112,372 131,354', 5.2, INK); line(g, 'M62,364 C84,376 112,372 131,354', 3.6, trim);
  cel(g, near, white, [['M112,200 C104,224 100,250 104,262 C116,262 126,256 134,250 L144,268 L100,300 C92,280 92,230 104,196 Z', cool]], 1.7);
  line(g, 'M104,262 C96,266 88,266 80,262 M103,266 C98,274 92,278 84,280', 1.1, '#5f7fae');
  inside(g, near, () => { for (let r = 0; r < 6; r++) for (let i = 0; i < 4; i++) { const x = 74 + i * 13 + (r % 2) * 6.5, y = 216 + r * 12; line(g, `M${x - 5},${y - 5} C${x - 5},${y + 4} ${x - 1},${y + 6} ${x},${y + 7} C${x + 1},${y + 6} ${x + 5},${y + 4} ${x + 5},${y - 5}`, 0.7, 'rgba(96,132,184,0.45)'); } });
  cel(g, 'M131,249 C136,250 143,260 144,270 C139,270 132,260 131,249 Z', '#6b84ad', [], 1.2);
  placed(g, 138, 259, -0.5, 1, () => {
    for (const [y, l, c] of [[8, 25, DAWN.shade], [3.4, 30, s], [-1.4, 31, s], [-6, 28, s]]) finger(g, [[12, y * 0.8], [20, y - 0.6], [l, y + 1.6]], 4.4, c, e);
    cel(g, 'M-3,-7 C3,-9 11,-10 17,-7.4 C19,-2 19,5 16,10 C10,12 3,10 -3,8 Z', s, [['M-3,3 C6,6 12,6 18,4 L16,14 L-3,12 Z', DAWN.shade]], 0, e);
    line(g, 'M-3,-7 C3,-9 9,-10 15,-8.6 M-3,8 C3,10 10,12 15,10.4', 1.1, e);
    finger(g, [[2, -7], [10, -13], [17, -15]], 4.8, s, e);
  });
  for (const [d, k] of [[24, 0], [12, 0], [0, 1]]) cel(g, `M${74 - d * 0.18},${222 + d} C${69 - d * 0.1},${196 + d} 84,${178 + d} 104,${178 + d} C118,${178 + d} 126,${188 + d} 126,${204 + d} C110,${199 + d} 88,${206 + d} ${74 - d * 0.18},${222 + d} Z`, '#cdd8e2', [[`M${60},${230 + d} C68,${194 + d} 86,${182 + d} 106,${176 + d} L70,${176 + d} Z`, '#ffffff'], [`M112,${176 + d} C120,${188 + d} 118,${198 + d} 112,${204 + d} L132,${208 + d} L132,${176 + d} Z`, '#8fa2b8']], k ? 1.7 : 1.4);
  line(g, 'M78,213 C90,201 108,196 122,199', 1.4, '#d6a64e');
  g.restore();

  placed(g, 149, 104, 0.12, 0.72, () => {
    const rope = [[-50, 44], [-56, 78], [-46, 120], [-34, 160], [-34, 200]], n = 9;
    tress(g, rng, [[[-60, 40], [-80, 70], [-84, 104], [-104, 134]], [[-54, 46], [-72, 76], [-74, 110], [-90, 146]]], HONEY, { n: 4, w: 5, lines: 2, uneven: 0.3 });
    for (let i = 0; i < n; i++) {
      const t = i / n, [x, y] = [0, 1].map((k) => along(rope, t, (p) => p[k])), [x2, y2] = [0, 1].map((k) => along(rope, min(1, t + 0.05), (p) => p[k])), a = atan2(y2 - y, x2 - x) - PI / 2, w = 20 * (1 - t * 0.4);
      placed(g, x, y, a, w / 19, () => { const q = i % 2 ? -1 : 1; g.scale(q, 1); cel(g, 'M-15,-6 C-16,8 -6,22 8,27 C17,22 19,8 14,-4 C6,-12 -8,-14 -15,-6 Z', HONEY[1], [[q > 0 ? 'M-15,-6 C-14,10 -4,22 8,28 L-20,28 Z' : 'M14,-4 C16,8 14,20 8,28 L24,28 L24,-8 Z', HONEY[2]], [q > 0 ? 'M0,-6 C8,-2 11,6 10,14 C6,8 2,2 -4,-2 Z' : 'M-10,-3 C-8,6 -4,12 2,17 C-6,14 -12,6 -10,-3 Z', HONEY[0]]], 1.2, HONEY[3]); line(g, 'M-8,-7 C-7,6 0,16 7,22', 0.7, HONEY[3]); });
    }
    tress(g, rng, [[[-41, 204], [-47, 218], [-43, 240]], [[-27, 204], [-22, 220], [-32, 244]]], HONEY, { n: 6, w: 6, lines: 3, uneven: 0.25 });
    cel(g, 'M-44,197 L-25,197 L-25,207 L-44,207 Z', trim, [], 1.2);
    braidedHead(g, rng);
  });

  // feathers and embers going past
  for (const [x, y, t, k] of [[70, 128, 0.7, 0.34], [238, 118, 2.5, 0.3], [246, 300, 0.4, 0.34]]) placed(g, x, y, t, k, () => plume(g, 0, 0, 0, 52, 20, ash));
  g.save();
  g.globalCompositeOperation = 'screen';
  pool(g, 214, 60, 130, 150, '255,232,180', 0.5);
  pool(g, 224, 204, 90, 90, '255,190,96', 0.45);
  g.restore();
  for (let i = 0; i < 40; i++) { const x = 50 + rng() * 210, y = rng() * 380; if (hypot(x - 150, y - 108) < 58) continue; const r = 0.6 + rng() * 1.5; pool(g, x, y, r * 4, r * 4, '255,200,110', 0.7); blob(g, x, y, r, r, '#fff6d8'); }
}

// ---- Maren Sedge, the Marsh Wolf --------------------------------------------
const TEAL = ['#e9fffa', '#7ff0dc', '#1f8f8e', '#0c3a44'];
function hook(g, rng) { // grip at the origin, blade rising along -y and curling to the left
  glow(g, -16, -84, 84, '80,240,215', 0.55);
  limb(g, [[0, 30], [0, -16]], 8, INK); limb(g, [[0, 30], [0, -16]], 5.4, '#5b2a2c');
  for (let y = -10; y < 28; y += 6) line(g, `M-3,${y + 3} L3,${y - 1}`, 1.1);
  const d = 'M-5,-18 C-7,-52 -2,-84 -14,-108 C-24,-128 -48,-134 -66,-118 C-74,-110 -77,-100 -76,-88 C-68,-104 -52,-112 -38,-104 C-20,-94 -20,-70 -14,-48 C-12,-36 -8,-28 -5,-18 Z';
  const blade = 'M6,-18 C10,-54 14,-88 0,-114 C-14,-138 -48,-146 -70,-126 C-80,-116 -84,-102 -80,-84 C-72,-102 -54,-112 -38,-104 C-20,-94 -16,-60 -6,-18 Z';
  cel(g, blade, '#5d7f8e', [['M8,-14 C12,-54 16,-88 2,-114 C-12,-140 -48,-148 -72,-128 C-50,-136 -22,-130 -8,-108 C6,-84 2,-50 0,-14 Z', '#c9e2e6']], 1.6, '#0a2630');
  inside(g, blade, () => { line(g, d, 7, 'rgba(60,220,200,0.55)'); line(g, 'M-6,-18 C-16,-60 -20,-94 -38,-104 C-54,-112 -72,-102 -80,-84', 5, TEAL[1]); line(g, 'M-6,-18 C-16,-60 -20,-94 -38,-104 C-54,-112 -72,-102 -80,-84', 2.2, '#f2fffc'); });
  for (const [x, y] of [[2, -50], [2, -72], [-4, -94]]) line(g, `M${x},${y} l4,-5 l1,6 l-4,5 Z`, 0.9, '#1f8f8e');
  cel(g, 'M-10,-20 C-4,-25 4,-25 10,-20 L8,-13 L-8,-13 Z', '#c89a48', [['M2,-26 L12,-20 L8,-12 L2,-12 Z', '#7a5426']], 1.3);
}
function maren(g, rng) {
  g.fillStyle = ramp(g, 0, 0, 0, 380, '#0d1b3a', '#173a5c', '#1f5a6e', '#0d2c3c');
  g.fillRect(0, 0, 300, 380);
  pool(g, 186, 86, 190, 170, '150,205,235', 0.75);
  blob(g, 188, 84, 66, 66, '#e8f4fb'); pool(g, 172, 66, 60, 60, '255,255,255', 0.9);
  for (const [x, y, r] of [[214, 60, 12], [226, 98, 9], [196, 122, 10]]) pool(g, x, y, r * 1.5, r, '140,175,210', 0.5);
  // drowned trees and their red leaves
  const trunk = (x, w, lean, c) => { cel(g, `M${x - w},300 C${x - w * 0.6},200 ${x + lean - w * 0.6},100 ${x + lean * 1.4 - w * 0.5},-10 L${x + lean * 1.4 + w * 0.5},-10 C${x + lean + w * 0.5},100 ${x + w * 0.5},200 ${x + w},300 Z`, c, [], 0); };
  trunk(92, 6, 10, '#1b4459'); trunk(246, 7, -14, '#1b4459'); trunk(36, 13, 14, '#0e2436'); trunk(284, 14, -12, '#0e2436');
  for (const p of ['M44,150 C66,120 84,108 116,96', 'M48,96 C64,70 80,58 104,44', 'M274,140 C256,112 244,104 224,96']) line(g, p, 4, '#0e2436');
  const leaves = [[40, 40, 52], [92, 26, 44], [18, 110, 40], [84, 84, 30], [276, 30, 46], [290, 96, 36], [236, 14, 30], [112, 92, 14]];
  for (const [tone, k] of [['#4a1526', 1], ['#86202c', 0.86], ['#c43a38', 0.6]]) for (const [cx, cy, R] of leaves) for (let i = 0; i < R * 0.7; i++) { const t = rng() * 6.3, d = sqrt(rng()) * R * k, x = cx + cos(t) * d - (1 - k) * 8, y = cy + sin(t) * d * 0.7 - (1 - k) * 10; blob(g, x, y, 4.6, 2.2, tone, t); }
  // water, with the moon broken on it
  g.fillStyle = ramp(g, 0, 268, 0, 380, '#1f5a6a', '#123c4c', '#0a2430');
  g.fillRect(0, 268, 300, 112);
  g.fillStyle = ramp(g, 0, 236, 0, 300, 'rgba(110,180,190,0)', 'rgba(110,180,190,0.5)', 'rgba(110,180,190,0)'); // mist where the wood meets the water
  g.fillRect(0, 236, 300, 64);
  for (let i = 0; i < 46; i++) { const y = 272 + rng() * 106, x = 190 + (rng() - 0.5) * (60 + (y - 268) * 1.6), l = 8 + rng() * 26; g.globalAlpha = 0.25 + rng() * 0.5; brush(g, [[x - l, y], [x, y - 0.8], [x + l, y]], 1.6, i % 3 ? '#9fe6e0' : '#f2fffc'); }
  g.globalAlpha = 1;
  for (const [x, y, k] of [[64, 300, 1], [84, 330, 0.8], [238, 306, 1], [262, 340, 1.1], [50, 356, 1.2], [226, 364, 0.9]]) { // marsh lights in leaf
    glow(g, x, y - 12 * k, 34 * k, '70,240,215', 0.6);
    for (const a of [-1, -0.5, 0, 0.5, 1]) brush(g, [[x, y], [x + a * 9 * k, y - 14 * k], [x + a * 19 * k, y - (24 - abs(a) * 9) * k]], 5 * k, a ? '#49cdbd' : '#c8fff4', 0.5);
  }

  // hair, streaming away on the wind behind her
  tress(g, rng, [
    [[164, 34], [206, 26], [246, 44], [286, 40], [336, 18]], [[184, 56], [222, 62], [258, 82], [298, 80], [340, 62]],
    [[196, 86], [228, 112], [262, 130], [300, 130], [340, 118]], [[196, 116], [224, 160], [258, 184], [298, 190], [340, 184]],
    [[188, 140], [208, 196], [234, 240], [266, 266], [312, 284]], [[172, 150], [186, 210], [204, 262], [228, 300], [262, 324]]],
  SILVER, { n: 26, w: 23, lines: 19, uneven: 0.34, sheetFill: 0.8, peak: 0.3 });

  // the other blade, slung on her back
  placed(g, 96, 214, -0.1, 0.96, () => hook(g, rng));

  // cloak: red outside, teal within
  const RED = ['#e0433c', '#b3262b', '#741a26', '#3a0f1c'];
  cel(g, 'M112,184 C84,196 70,232 60,280 C50,320 40,350 22,392 L272,392 C262,340 250,290 236,246 C228,216 214,196 190,184 Z', '#1c5862', [['M112,184 C92,220 88,300 70,392 L120,392 L130,200 Z', '#123a46'], ['M190,190 C210,230 220,310 222,392 L280,392 L230,220 Z', '#123a46']], 1.8);
  // fitted leather and scale
  const torso = 'M120,186 C106,206 106,232 117,258 C120,280 112,320 100,392 L204,392 C200,340 190,296 188,264 C198,238 199,206 186,186 Z';
  cel(g, torso, '#2a5560', [['M168,180 C182,210 178,240 168,266 C172,310 176,350 178,392 L210,392 L206,180 Z', '#17343f'], ['M118,186 C106,206 106,232 118,256 L128,254 C118,230 120,206 132,188 Z', '#4f96a0']], 1.7);
  inside(g, torso, () => {
    for (let r = 0; r < 11; r++) for (let i = 0; i < 13; i++) { const x = 100 + i * 9 + (r % 2) * 4.5, y = 196 + r * 7; line(g, `M${x - 4.5},${y} C${x - 4},${y + 5} ${x + 4},${y + 5} ${x + 4.5},${y}`, 0.9, x > 170 ? '#081c24' : '#0f2f3a'); if (x < 160 && (i + r) % 3 === 0) line(g, `M${x - 2.6},${y + 1.6} C${x - 1.6},${y + 3} ${x},${y + 3.2} ${x + 1},${y + 3}`, 0.9, '#8fd6d2'); }
    shape(g, 'M96,264 C130,280 166,280 206,264 L210,296 C170,310 130,310 92,296 Z', '#6b3a34'); shape(g, 'M168,276 L210,264 L212,296 L172,308 Z', '#3f2126');
    line(g, 'M96,264 C130,280 166,280 206,264 M92,296 C130,310 170,310 210,296', 1.5);
    line(g, 'M96,268 C130,284 166,284 206,268', 1, '#d9a855');
    for (let i = 0; i < 5; i++) { const x = 92 + i * 24; cel(g, `M${x},297 L${x + 25},299 L${x + 23},366 L${x + 12},380 L${x},366 Z`, i % 2 ? '#7a2028' : '#a32a2e', [[`M${x + 14},296 L${x + 30},296 L${x + 30},384 L${x + 14},384 Z`, '#561822']], 1.3); }
    // the strap that carries the blade
    line(g, 'M112,200 C132,222 160,246 198,268', 10.6, INK); line(g, 'M112,200 C132,222 160,246 198,268', 8, '#6b3a34'); line(g, 'M114,199 C134,221 162,244 200,266', 1, '#a5695a');
  });
  placed(g, 144, 231, 0.66, 1, () => cel(g, 'M-7,-7 L7,-7 L7,7 L-7,7 Z M-3.4,-3.6 L-3.4,3.6 L3.4,3.6 L3.4,-3.6 Z', '#d9a855', [], 1.2));
  // neck, and the high collar standing round it
  cel(g, 'M133,136 C134,158 131,172 128,186 L168,188 C165,172 165,158 168,140 Z', NIGHT.skin, [['M170,136 L130,134 L131,150 C142,150 152,160 156,190 L172,190 Z', NIGHT.shade]], 1.2, NIGHT.ink);
  cel(g, 'M124,196 C122,184 121,174 117,164 C130,174 140,182 150,194 C162,182 174,172 187,160 C188,174 190,186 190,198 C170,214 142,212 124,196 Z', '#7a2028', [['M150,194 C164,182 176,172 187,160 L194,200 L150,212 Z', '#4a141f'], ['M117,164 C124,174 126,184 126,198 L134,202 C134,188 128,174 117,164 Z', '#c43a38']], 1.6);
  line(g, 'M120,169 C132,178 142,186 150,196 C162,186 174,178 185,166', 1.1, '#e2b863');
  // the red falls from both shoulders
  const left = 'M120,186 C96,190 82,206 76,232 C70,280 54,330 26,392 L92,392 C106,340 112,290 104,250 C104,222 110,202 124,196 Z';
  cel(g, left, RED[1], [['M104,240 C98,290 88,340 70,392 L96,392 C110,340 114,290 106,240 Z', RED[2]], ['M84,232 C78,280 66,330 44,392 L54,392 C74,330 86,280 92,226 Z', RED[2]], ['M112,190 C92,196 82,212 78,232 C74,270 62,310 48,350 C64,310 82,260 88,226 C92,210 100,198 112,190 Z', RED[0]]], 1.7);
  shadeLines(g, rng, left, [106, 236], [92, 390], [-13, 5], 40, RED[3], 0.8);
  const right = 'M184,186 C212,190 232,206 240,238 C248,284 258,336 276,392 L216,392 C212,350 206,300 206,262 C206,230 200,206 184,196 Z';
  cel(g, right, RED[1], [['M210,220 C222,280 228,340 230,392 L246,392 C242,330 236,270 224,220 Z', RED[2]], ['M238,244 C244,300 254,350 264,392 L284,392 L240,230 Z', RED[2]], ['M226,210 C236,250 244,300 252,350 C250,300 244,250 235,218 Z', RED[0]]], 1.7);
  shadeLines(g, rng, right, [214, 240], [232, 390], [15, 5], 40, RED[3], 0.8);

  // near arm: sleeve to the elbow, bracer to the wrist, the lowered blade in her fist
  placed(g, 176, 300, -1.36, 0.94, () => hook(g, rng));
  const S = '#2a5560', D = '#17343f';
  cel(g, 'M200,222 C214,216 230,220 234,234 C240,252 242,268 240,282 C236,294 222,296 214,288 C212,266 208,244 200,222 Z', S, [['M224,216 C230,244 230,270 224,298 L246,298 L246,216 Z', D], ['M206,226 C212,246 216,264 217,284 L213,288 C211,264 206,244 200,224 Z', '#4f96a0']], 1.6);
  line(g, 'M214,262 C222,268 232,268 240,262 M213,270 C222,276 232,276 240,270', 1.1, '#0b222b');
  cel(g, 'M240,278 C240,292 234,302 222,306 C212,309 202,310 193,309 L189,293 C200,291 210,286 216,276 C224,270 236,270 240,278 Z', '#6b3a34', [['M242,282 C232,298 212,304 190,303 L192,312 L246,312 Z', '#3f2126']], 1.6);
  for (const p of ['M216,277 C221,287 225,297 226,304', 'M196,292 C199,298 200,304 200,309']) { line(g, p, 3.4, INK); line(g, p, 1.7, '#d9a855'); }
  {
    const s = NIGHT.skin, e = NIGHT.ink;
    cel(g, 'M193,293 C186,288 177,287 169,290 C166,294 166,299 168,303 L190,308 C193,304 194,298 193,293 Z', s, [], 1.2, e);
    for (let i = 3; i >= 0; i--) finger(g, [[170 + i * 5.4, 292.6 - i * 0.2], [168.6 + i * 5.4, 300], [171 + i * 5.2, 307.4 + i * 0.3]], 4.6, i > 2 ? NIGHT.shade : s, e);
    finger(g, [[186, 291], [176, 288.6], [166, 290]], 4.8, s, e);
  }

  // wolf skull on the shoulder, bedded in short pale fur
  const fur = ['#fbf8fa', '#dcd7e2', '#b8b2c8'], ring = (k, a) => [212 + cos(a) * 35 * k, 216 + sin(a) * 25 * k];
  curve(g, Array.from({ length: 12 }, (_, i) => ring(1, i * 0.5236))); g.fillStyle = '#8f89a6'; g.fill();
  for (const [k, n] of [[1, 54], [0.84, 46], [0.66, 38], [0.46, 28]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + rng() * 0.08, [x, y] = ring(k, a), l = 9 + rng() * 5, dx = cos(a) * 0.7 + 0.2, dy = sin(a) * 0.6 + 0.62, tip = [x + dx * l, y + dy * l], mid = [x + dx * l * 0.5 + 1.2, y + dy * l * 0.45];
    brush(g, [[x, y], mid, tip], 5.4, '#4b4a68', 0.2);
    brush(g, [[x, y], mid, [tip[0] - dx, tip[1] - dy]], 4, fur[(i + (sin(a) > 0.3 ? 1 : 0)) % 3], 0.2);
  }
  placed(g, 211, 206, 0.24, 0.72, () => {
    cel(g, 'M0,-34 C-16,-34 -28,-22 -27,-8 C-33,0 -32,6 -24,12 C-16,16 -14,28 -11,42 C-8,50 8,50 11,42 C14,28 16,16 24,12 C32,6 33,0 27,-8 C28,-22 16,-34 0,-34 Z', '#f3ead9', [['M6,-36 C22,-34 32,-20 30,-6 C36,4 30,10 24,14 C16,18 14,32 12,46 L4,50 C8,30 8,10 4,-10 Z', '#bcaea9']], 2.2);
    for (const s of [-1, 1]) { shape(g, `M${s * 6},0 C${s * 10},-9 ${s * 20},-9 ${s * 23},-2 C${s * 20},7 ${s * 11},8 ${s * 6},0 Z`, '#1d1626'); shape(g, `M${s * 10},40 L${s * 5},46 L${s * 8},60 Z`, '#fffaf0'); line(g, `M${s * 10},40 L${s * 5},46 L${s * 8},60 Z`, 1.4); }
    shape(g, 'M-5,36 L0,30 L5,36 L2,41 L-2,41 Z', '#1d1626');
    line(g, 'M0,-32 C-1,-18 1,-6 0,8 M-14,-26 C-11,-20 -15,-16 -12,-12', 1.4, '#6b5a5e');
  });

  placed(g, 149, 104, -0.09, 0.72, () => { g.scale(-1, 1); silverHead(g, rng); warPaint(g); });

  g.save();
  g.globalCompositeOperation = 'screen';
  pool(g, 214, 60, 120, 120, '120,180,230', 0.42);
  pool(g, 84, 330, 100, 70, '40,200,180', 0.3);
  g.restore();
  for (let i = 0; i < 44; i++) { const x = 44 + rng() * 220, y = 20 + rng() * 350, r = 0.5 + rng() * 1.4; if (hypot(x - 145, y - 110) < 58) continue; pool(g, x, y, r * 4.5, r * 4.5, '90,245,220', 0.75); blob(g, x, y, r, r, '#eafffa'); }
  for (let i = 0; i < 16; i++) { const x = 40 + rng() * 230, y = rng() * 340; if (hypot(x - 145, y - 110) > 60) blob(g, x, y, 3.4, 1.6, i % 3 ? '#c43a38' : '#ef6a55', rng() * 3); }
}

// ---- Lucen Vire, the Pale Prince -------------------------------------------
function lucen(g, rng) {
  backdrop(g, rng, '#3a2f58', '#1a1426', ['#8d78b4', '#2a2142', '#b9a6d6', '#5b4a80'], -0.12);
  // a cold moon
  pool(g, 178, 92, 170, 170, '196,190,240', 0.75);
  blob(g, 180, 92, 84, 84, '#dfe3f2');
  pool(g, 156, 70, 84, 84, '255,255,255', 0.9); pool(g, 222, 130, 60, 60, '110,100,160', 0.5);
  for (const [x, y, r] of [[214, 62, 13], [232, 96, 9], [206, 132, 15], [128, 48, 8], [152, 150, 10], [238, 122, 6], [190, 30, 7]]) { pool(g, x, y, r * 1.3, r, '130,124,176', 0.55); brush(g, [[x - r, y + 1], [x - r * 0.3, y - r * 0.7], [x + r * 0.7, y - r * 0.5]], 1, '#9a94bf'); }
  for (let i = 0; i < 16; i++) { const y = 40 + i * 9 + rng() * 5; g.globalAlpha = 0.35; brush(g, [[60 + rng() * 60, y], [170, y - 6 + rng() * 6], [250 + rng() * 40, y - 12]], 2 + rng() * 5, i % 2 ? '#7d6aa6' : '#4a3b6d'); } g.globalAlpha = 1;
  // rags of old state banners in the haze
  const rag = (guides, base, a) => { g.globalAlpha = a; drape(g, rng, guides, pleats([[0.12, 0.08, 0.6], [0.36, 0.07, 0.6, 0.1], [0.62, 0.08, 0.6, -0.08], [0.88, 0.07, 0.5]], base), ['#cfc3e4', '#9c8cc0', '#6a5a92', '#382c56'], { strips: 60, lines: 260, w: 1.1, light: 0.4, edge: 1.6, ink: '#1d1630' }); g.globalAlpha = 1; };
  rag([[[-10, 40], [20, 70], [50, 66], [84, 96]], [[-14, 90], [18, 112], [44, 118], [66, 142]], [[-16, 150], [14, 164], [44, 176], [92, 180]]], 0.3, 0.85);
  rag([[[310, 110], [280, 134], [252, 128], [220, 150]], [[312, 160], [280, 176], [254, 184], [238, 176]], [[314, 214], [282, 222], [256, 226], [206, 214]]], 0.45, 0.85);

  const violet = ['#a88bcf', '#7a5ca6', '#4d3873', '#241a38'];
  // sabre, raised beside his face
  placed(g, 84, 262, -0.1, 1, () => {
    const steel = [[-5, -20, 1], [-7, -100], [-4, -180], [8, -252, 1], [9, -180], [7, -100], [5, -20, 1]];
    form(g, steel, '#aab2c4', [[[[-10, -16], [-12, -110], [-8, -190], [8, -256], [1, -170], [-1, -16]], '#ffffff']], 2.4);
    within(g, steel, () => { brush(g, [[2, -28], [2.4, -130], [6, -220]], 1.4); round(g, rng, [[7, -26], [8, -110], [9, -200]], [-5, 3], [0, 1], 44, 0.7); });
    for (const y of [-70, -128, -162]) form(g, [[8, y, 1], [4, y + 3, 1], [8.6, y + 6, 1]], '#4a3f66', [], 0.9);
  });

  // the coat: once an officer's, rotted at the seams
  form(g, [[70, 214], [110, 194], [150, 206], [192, 194], [234, 214], [254, 270], [258, 400], [44, 400], [48, 270]], '#1a1326', [], 2.6);
  // shirt and what is left of him inside it
  fillCurve(g, [[118, 196], [184, 196], [194, 270], [186, 400], [116, 400], [108, 270]], '#120d1a');
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { // ribs
    const y = 232 + i * 19, w = 34 - i * 1.6, c = s < 0 ? '#e0d6c2' : '#978aa0', pts = [[150 + s * 3, y + 3], [150 + s * w * 0.55, y - 5], [150 + s * w, y + 3], [150 + s * w * 0.96, y + 13]];
    brush(g, pts, 11, INK, 0.45); brush(g, pts, 7.4, c, 0.45); brush(g, move(pts, 0, 1.8), 1.8, dark(c, 0.45), 0.5); brush(g, move(pts, 0, -1.6), 1.2, pale(c, 0.6), 0.4);
  }
  form(g, [[143, 226], [157, 226], [156, 330], [150, 346], [144, 330]], '#d3c8b4', [[[[151, 222], [162, 222], [160, 350], [150, 350]], '#7f7390']], 1.8);
  for (let y = 244; y < 330; y += 19) brush(g, [[143, y], [150, y + 2], [157, y]], 1.4);
  pool(g, 150, 290, 30, 40, '170,96,255', 0.55); // the cold light that keeps him upright
  for (const s of [-1, 1]) {
    const m = (pts) => pts.map(([x, y]) => [150 + s * x, y]);
    // sleeve and side
    drape(g, rng, [m([[54, 200], [62, 250], [58, 320], [64, 400]]), m([[72, 202], [84, 250], [84, 320], [84, 400]]), m([[88, 212], [104, 262], [106, 330], [108, 400]])], pleats([[0.12, 0.09, 0.7], [0.42, 0.08, 0.7, 0.08], [0.72, 0.08, 0.75, -0.06], [0.97, 0.08, 0.6]], s < 0 ? 0.24 : 0.54), violet, { strips: 70, lines: 460, w: 1.15, light: 0.25, edge: 2.6 });
    // the open breast of the coat, its edge in tatters
    const lap = [m([[30, 196], [34, 236], [40, 300], [44, 360], [46, 400]]), m([[46, 192], [52, 240], [56, 300], [58, 360], [58, 400]]), m([[62, 200], [68, 250], [70, 310], [70, 360], [72, 400]])];
    drape(g, rng, lap, pleats([[0.05, 0.12, 0.5], [0.5, 0.08, 0.45, 0.05], [0.95, 0.12, 0.6]], s < 0 ? 0.2 : 0.5), violet, { strips: 46, lines: 260, w: 1.05, light: 0.3, edge: 2.6 });
    for (let i = 0; i < 8; i++) { const y = 214 + i * 23 + rng() * 8, x = 150 + s * (33 + i * 1.6); form(g, [[x + s * 2, y, 1], [x - s * (5 + rng() * 6), y + 5, 1], [x + s * 2, y + 11, 1]], s < 0 ? '#7a5ca6' : '#3b2b59', [], 1.2); }
    // braided metal fastenings, some torn loose
    for (let i = 0; i < 6; i++) {
      const y = 222 + i * 22, x0 = 40 + i * 1.8, hang = (i + (s > 0 ? 1 : 0)) % 4 === 2 ? 15 : 0, c = s < 0 ? '#e4e2ea' : '#9c98ac';
      const bar = m([[x0, y], [x0 + 12, y + 1 + hang * 0.4], [x0 + 27, y - 1 + hang]]);
      for (const d of [-2.3, 2.3]) { limb(g, move(bar, 0, d), 4.4, INK); limb(g, move(bar, 0, d), 2.5, c); }
      for (let t = 0; t < 1; t += 0.12) { const x = along(bar, t, (p) => p[0]), yy = along(bar, t, (p) => p[1]); brush(g, [[x - 1.4, yy - 3.6], [x + 1.4, yy]], 0.9, '#4a4560'); brush(g, [[x + 1.4, yy + 0.4], [x - 1.4, yy + 3.6]], 0.9, '#4a4560'); }
      rivet(g, bar[2][0], bar[2][1], 4.2, c); rivet(g, bar[0][0], bar[0][1], 3, c);
    }
    // shoulder board and its tired fringe
    for (let i = 0; i < 15; i++) { const x = 150 + s * (62 + i * 2.5), y = 216 + i * 1.7; brush(g, [[x, y], [x + s * 1.4, y + 10], [x + s * (1 + rng() * 3), y + 18 + rng() * 8]], 3.2, INK, 0.3); brush(g, [[x, y], [x + s * 1.4, y + 10], [x + s * (1 + rng() * 2), y + 17 + rng() * 7]], 1.6, s < 0 ? '#efedf4' : '#8d889f', 0.3); }
    form(g, m([[50, 200], [64, 192], [88, 202], [102, 220], [98, 232], [80, 222], [58, 214]]), s < 0 ? '#cfccd9' : '#77718c', [[m([[52, 206], [76, 210], [102, 230], [96, 238], [56, 220]]), s < 0 ? '#8b86a0' : '#443d5c']], 2.2);
    for (let i = 0; i < 5; i++) { const [p] = m([[60 + i * 8.4, 202 + i * 4.4]]); rivet(g, p[0], p[1], 1.7, s < 0 ? '#fff' : '#a49fb6'); }
  }

  // lace at the throat, a cameo of himself, and the bones above it
  for (const y of [200, 189, 178, 167]) form(g, [[137, y], [143, y - 6], [151, y - 4], [159, y - 6], [165, y], [159, y + 5], [151, y + 7], [143, y + 5]], '#dccfb8', [[[[152, y - 8], [170, y - 8], [170, y + 8], [153, y + 8]], '#7d718c'], [[[134, y + 2], [151, y + 4], [168, y + 2], [168, y + 10], [134, y + 10]], '#a3957f']], 1.7);
  for (const s of [-1, 1]) for (const x of [9, 15]) brush(g, [[150 + s * x, 168], [150 + s * (x + 2), 188], [150 + s * (x - 3), 210]], 2.2, s < 0 ? '#8a5f5c' : '#4a2f3f');
  const lace = [[124, 208], [150, 202], [178, 208], [184, 224], [174, 234], [176, 246], [164, 248], [160, 262], [150, 254], [142, 264], [136, 250], [124, 248], [126, 234], [116, 224]];
  form(g, lace, '#e9e3ec', [[[[152, 198], [190, 200], [190, 270], [154, 270], [160, 230]], '#8f86a6']], 1.8);
  within(g, lace, () => { for (let i = 0; i < 26; i++) { const x = 120 + i * 2.5; brush(g, [[150 + (x - 150) * 0.5, 206], [x, 226], [x + (x - 150) * 0.1, 258]], 0.9, i % 3 ? '#8c84a0' : INK); } for (const [x, y] of [[132, 238], [142, 250], [158, 248], [170, 236], [126, 226]]) blob(g, x, y, 1.5, 1.8, INK); });
  form(g, [[142, 214], [150, 209], [158, 214], [159, 224], [150, 230], [141, 224]], '#7d3fc0', [[[[151, 206], [164, 210], [162, 234], [151, 234]], '#42206e']], 2.2);
  fillCurve(g, [[147, 224], [147, 218], [150, 213], [153.6, 217], [152.4, 220], [154, 225]], '#f4eefb');
  // the high collar, torn
  for (const s of [-1, 1]) {
    const m = (pts) => pts.map(([x, y, c]) => [150 + s * x, y, c]), col = m([[17, 226], [26, 200], [31, 172], [38, 148, 1], [44, 157, 1], [49, 150, 1], [58, 176], [78, 204], [66, 226], [52, 250], [40, 276, 1], [30, 250]]);
    form(g, col, s < 0 ? '#8d6dbb' : '#3f2d5f', [[s < 0 ? m([[42, 140], [60, 140], [86, 206], [40, 284], [44, 236], [54, 204]]) : m([[12, 226], [28, 196], [36, 142], [42, 150], [40, 200], [34, 262]]), s < 0 ? '#c3a8e4' : '#6d52a0']], 2.6);
    within(g, col, () => round(g, rng, m(s < 0 ? [[22, 226], [32, 180], [40, 150]] : [[54, 160], [76, 204], [50, 252]]), [s < 0 ? -13 : -20, 7], [0, 3], 32, 1.1));
    brush(g, m([[34, 262], [38, 206], [44, 160]]), 1.6, s < 0 ? '#efe9f6' : '#8f88a8');
  }

  // the head, thrown back in the middle of a cry
  placed(g, 151, 112, -0.13, 1.16, () => {
    const hair = ['#4a2f2c', '#33201f', '#6a453c', '#2a1a1c'];
    strands(g, rng, [[[-22, -46], [-34, -10], [-38, 34], [-50, 84]], [[-10, -58], [-46, -30], [-54, 24], [-84, 74]]], 60, 2.6, hair, { wild: 6 });
    strands(g, rng, [[[22, -48], [34, -10], [40, 34], [58, 86]], [[10, -58], [48, -32], [58, 20], [100, 62]]], 76, 2.6, hair, { wild: 8 });
    const bones = '#e3dac6', mid = '#a89ba6', deep = '#5d5070';
    // the jaw, dropped as far as it goes
    const jaw = [[-27, 10], [-29, 30], [-24, 52], [-14, 70], [0, 75], [14, 70], [24, 52], [29, 30], [27, 10], [20, 14], [20, 40], [12, 55], [0, 59], [-12, 55], [-20, 40], [-20, 14]];
    fillCurve(g, [[-21, 14], [21, 14], [22, 44], [12, 62], [-12, 62], [-22, 44]], '#0d0812');
    pool(g, 0, 46, 15, 15, '150,70,240', 0.75);
    form(g, jaw, bones, [[[[4, 80], [6, 56], [18, 44], [19, 8], [36, 4], [36, 80]], mid], [[[14, 78], [18, 54], [25, 40], [26, 4], [40, 4], [40, 80]], deep]], 2.2);
    within(g, jaw, () => { round(g, rng, [[28, 14], [28, 34], [22, 56], [8, 74]], [-12, 3], [-1, 3], 34, 1); round(g, rng, [[-28, 16], [-27, 40], [-16, 68]], [7, 1], [0, 2], 16, 0.7, deep); brush(g, [[-6, 60], [-7, 68], [-3, 74]], 1.2); brush(g, [[-24, 32], [-20, 40], [-22, 50]], 1.3); });
    for (let i = 0; i < 8; i++) if (i !== 2) { const t = (i - 3.5) / 3.5, x = t * 14, y = 55.5 - t * t * 8; form(g, [[x - 2, y + 3], [x - 1.8, y - 5 + (i % 3)], [x + 1.8, y - 5 + (i % 3)], [x + 2, y + 3]], t > 0.2 ? '#a99c98' : '#efe6d2', [], 1); }
    // skull
    const skull = [[-29, -6], [-33, -28], [-26, -50], [-12, -60], [0, -62], [12, -60], [26, -50], [33, -28], [30, -8], [33, 6], [27, 18], [18, 19], [16, 27], [9, 32], [-9, 32], [-16, 27], [-18, 19], [-28, 18], [-33, 6]];
    form(g, skull, bones, [[[[12, -66], [18, -40], [22, -14], [24, 6], [14, 18], [12, 36], [44, 36], [44, -66]], mid], [[[23, -60], [27, -30], [27, -6], [31, 8], [24, 24], [44, 30], [44, -66]], deep]], 2.4);
    within(g, skull, () => {
      pool(g, -14, -38, 20, 15, '255,255,248', 0.8);
      round(g, rng, [[26, -50], [33, -28], [30, -6], [33, 8], [18, 20], [14, 30]], [-14, 3], [-1, 3], 54, 1);
      round(g, rng, [[19, -48], [23, -24], [21, -14]], [-9, 5], [0, 2], 20, 0.7, deep);
      brush(g, [[14, -60], [10, -48], [17, -40], [12, -30], [16, -22]], 1.6); brush(g, [[17, -40], [25, -36], [24, -28]], 1.1); brush(g, [[26, 6], [20, 9], [22, 14]], 1.3);
    });
    // brow ridge pulled up in the middle: the look of someone crying out
    form(g, [[4, -12], [12, -18], [24, -12], [28, -2], [22, 8], [11, 8], [5, 0]], '#100a16', [], 1.8);
    brush(g, [[3, -17], [12, -22], [24, -16], [30, -6]], 3); brush(g, [[4, -19.6], [12, -24.6], [23, -19]], 1.2, '#f5efdf');
    glow(g, 15, -4, 22, '190,100,255', 1);
    blob(g, 15, -4, 5.2, 5.2, '#a24dff'); blob(g, 15, -4, 3, 3, '#ecd2ff'); blob(g, 14.4, -4.8, 1.3, 1.3, '#fff');
    form(g, [[0, 4, 1], [6, 12], [7, 19], [2.6, 20], [0, 16, 1]], '#100a16', [], 1.2);
    // teeth
    for (let i = 0; i < 8; i++) { const x = -13.4 + i * 3.9, l = 7.6 - abs(i - 3.5) * 0.7; if (i === 5) continue; form(g, [[x - 1.9, 25], [x + 1.9, 25], [x + 1.6, 25 + l], [x - 1.5, 25 + l]], i > 4 ? '#ada097' : '#f3ead6', [], 1); brush(g, [[x + 0.3, 21], [x, 25]], 0.7, deep); }

    // the porcelain: half of a perfect face, still composed
    const mask = [[-1, -57, 1], [2, -44, 1], [-3, -34, 1], [3, -22, 1], [0, -10, 1], [1.6, 0, 1], [0.6, 14, 1], [-1.4, 21.6], [-7, 24, 1], [-12, 20, 1], [-14, 27, 1], [-20, 22, 1], [-27, 25], [-33, 10], [-34, -10], [-34.6, -30], [-27, -50], [-13, -61]];
    form(g, mask, '#fbf8f7', [[[[-40, 4], [-29, 0], [-20, 16], [-18, 32], [-40, 30]], '#d3c9dc'], [[[-3, -60], [6, -60], [6, 26], [-4, 24], [-1, 0], [-5, -30]], '#ded6e4']], 2.4);
    within(g, mask, () => {
      pool(g, -19, -36, 17, 14, '255,255,255', 1); pool(g, -18, 13, 11, 7, '226,120,150', 0.42);
      pool(g, -15, -6, 13, 8, '140,120,170', 0.5);
      round(g, rng, [[-33, -34], [-34, -8], [-32, 12]], [6, 1], [0, 1], 16, 0.6, '#9b8eac');
      // crazing in the glaze
      for (const p of [[[-1, -57], [-10, -46], [-7, -36], [-16, -26]], [[-10, -46], [-22, -44], [-29, -36]], [[-7, -36], [1, -31]], [[-34, 4], [-26, 8], [-22, 17], [-25, 25]], [[-26, 8], [-18, 9]], [[1, 0], [-5, 4], [-4, 12]]]) { brush(g, p, 1.5, INK, 0.2); brush(g, move(p, 1, 0.6), 0.7, '#b9aeca', 0.2); }
      // gold scroll at the temple
      for (const p of [[[-33, -26], [-27, -31], [-22, -27], [-25, -22], [-28, -25]], [[-32, -20], [-27, -16], [-30, -11]]]) { brush(g, p, 2.8, '#7c5a24'); brush(g, p, 1.5, '#e5bd62'); }
    });
    // its painted eye: lid, lashes, nothing behind
    form(g, [[-24.6, -2.6, 1], [-18, -7.6], [-10, -7.6], [-4.6, -2, 1], [-10, 1.6], [-18, 1.8]], '#120b18', [], 1.4);
    pool(g, -14, -2.6, 5, 3.4, '170,90,250', 0.85);
    brush(g, [[-26, -1.8], [-18, -8.4], [-9.6, -8], [-3.6, -1.4]], 2.8); for (let i = 0; i < 6; i++) brush(g, [[-24 + i * 2.6, -4 - i * 0.8], [-27.6 + i * 2.6, -9.4 - i * 0.7]], 1);
    brush(g, [[-27, -15], [-18, -21.6], [-9, -20], [-3.4, -15]], 2.6, '#4a2a3a', 0.35);
    form(g, [[-14.4, 5], [-12.4, 11], [-14.4, 16], [-16.6, 11]], '#7d3fc0', [], 1); // one painted tear
    brush(g, [[0.4, 3], [-3.4, 12], [-7, 15], [-3, 17.4]], 1.4, '#6d5a7c');

    // hair combed for court, long after it stopped mattering
    const cap = (s) => (s < 0 ? [[[-1, -59], [-14, -57], [-26, -46], [-33, -26], [-35, 0]], [[-2, -68], [-22, -66], [-38, -48], [-43, -20], [-44, 14]]] : [[[1, -59], [12, -57], [24, -49], [31, -34], [34, -12]], [[0, -68], [22, -66], [38, -48], [43, -22], [46, 12]]]);
    for (const s of [-1, 1]) {
      drape(g, rng, cap(s), (u, v) => clamp((s < 0 ? 0.4 : 0.62) + 0.28 * sin(u * 15 + v * 4) - 0.35 * exp(-(((v - 0.4) / 0.08) ** 2))), ['#a87666', '#6a453c', '#432a29', '#211417'], { strips: 24, lines: 150, w: 1, light: 0.5, edge: 1.8 });
      strands(g, rng, cap(s), 14, 1.2, hair, { from: 0.3, wild: 6 });
    }
    strands(g, rng, [[[2, -62], [12, -46], [15, -28], [26, -8]], [[6, -62], [20, -48], [27, -26], [36, 4]]], 9, 1.5, hair, { wild: 4 });
    // a thin crown, bent
    form(g, [[-32, -45, 1], [-34, -64, 1], [-22, -59, 1], [-14, -78, 1], [-5, -65, 1], [4, -84, 1], [11, -66, 1], [22, -76, 1], [25, -58, 1], [36, -60, 1], [32, -44, 1], [16, -54], [0, -57], [-16, -55]], '#d9b058', [[[[4, -90], [12, -66], [12, -50], [42, -40], [42, -70]], '#7a5826'], [[[-36, -50], [-16, -60], [0, -62], [-2, -68], [-20, -64], [-36, -58]], '#fff0bf']], 1.9);
    for (const [x, y] of [[-15, -62], [3, -64], [21, -61]]) { blob(g, x, y, 3, 3.4, INK); blob(g, x, y, 2, 2.4, '#8f46e0'); blob(g, x - 0.7, y - 0.9, 0.7, 0.7, '#fff'); }
  });

  // finger bones: one hand on the hilt, one laid to the breast for effect
  const hand = (k, tone) => {
    const c = tone, root = [[-7, 2], [-2.4, 0], [2.4, 0.6], [7, 2.6]], ends = [[-13, -19], [-4.4, -23], [4.6, -22], [12, -17]];
    for (let i = 0; i < 4; i++) {
      const [a, b] = [root[i], ends[i]], dir = [b[0] - a[0], b[1] - a[1]], l = hypot(...dir), u = [dir[0] / l, dir[1] / l], curl = (i - 1.5) * 0.1;
      const p1 = [b[0] + u[0] * 13, b[1] + u[1] * 13], p2 = [p1[0] + (u[0] + curl) * 9.5, p1[1] + (u[1] + 0.2) * 9.5], p3 = [p2[0] + (u[0] + curl * 2) * 7, p2[1] + (u[1] + 0.5) * 7];
      bone(g, a, b, 3.4, dark(c, 0.12)); bone(g, b, p1, 3.8, c); bone(g, p1, p2, 3.3, c); bone(g, p2, p3, 2.6, c);
      if (i === k) { limb(g, [[b[0] + u[0] * 6 - u[1] * 3.4, b[1] + u[1] * 6 + u[0] * 3.4], [b[0] + u[0] * 6 + u[1] * 3.4, b[1] + u[1] * 6 - u[0] * 3.4]], 5.2, INK); limb(g, [[b[0] + u[0] * 6 - u[1] * 3, b[1] + u[1] * 6 + u[0] * 3], [b[0] + u[0] * 6 + u[1] * 3, b[1] + u[1] * 6 - u[0] * 3]], 3, '#e5bd62'); blob(g, b[0] + u[0] * 6, b[1] + u[1] * 6, 3.4, 3.4, INK); blob(g, b[0] + u[0] * 6, b[1] + u[1] * 6, 2.3, 2.3, '#a24dff'); }
    }
    bone(g, [-8, 4], [-17, -8], 3.6, c); bone(g, [-17, -8], [-23, -18], 3, c);
    for (const [x, y] of [[-6, 5], [0, 4], [6, 5.4], [-3, 9], [4, 9.6]]) { blob(g, x, y, 4.3, 3.8, INK); blob(g, x, y, 3.1, 2.7, dark(c, 0.15)); }
    form(g, [[-14, 12], [0, 8], [14, 12], [19, 22], [22, 60], [-22, 60], [-19, 22]], '#efeaf2', [[[[0, 6], [24, 10], [26, 64], [2, 64]], '#8c83a3']], 1.8); // cuff of lace
    for (let x = -14; x < 17; x += 4) brush(g, [[x * 0.7, 12], [x, 20], [x * 1.1, 27]], 1);
    form(g, [[-22, 24], [-10, 28], [0, 24], [10, 28], [22, 24], [30, 80], [-30, 80]], '#6d52a0', [[[[2, 20], [30, 20], [36, 84], [4, 84]], '#33254f']], 2.2);
    round(g, rng, [[22, 28], [28, 78]], [-20, 5], [0, 2], 16, 1.1);
  };
  placed(g, 206, 316, -0.62, 1.02, () => hand(2, '#e6dcc7'));
  // hilt and the hand that holds it up
  placed(g, 84, 262, -0.1, 1, () => {
    form(g, [[-26, -20], [-14, -27], [0, -28], [16, -27], [28, -19], [22, -14], [0, -18], [-20, -14]], '#d9b058', [[[[2, -32], [32, -28], [32, -8], [2, -12]], '#7a5826'], [[[-28, -24], [0, -30], [0, -26], [-24, -18]], '#fff0bf']], 2);
    limb(g, [[0, -18], [0, 34]], 12, INK); limb(g, [[0, -18], [0, 34]], 8.4, '#3b2b59');
    g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(24, -18); g.bezierCurveTo(38, -2, 32, 26, 4, 36); g.stroke(); g.strokeStyle = '#d9b058'; g.lineWidth = 3.8; g.stroke();
    form(g, [[-8, 34], [0, 30], [8, 34], [6, 44], [-6, 44]], '#d9b058', [], 1.8);
    for (let i = 0; i < 4; i++) { const y = -9 + i * 9.6, l = [0, 2, 1, -2][i], c = i > 2 ? '#b8ab9f' : '#e6dcc7'; bone(g, [-15, y + 1], [-5, y - 2], 4, c); bone(g, [-5, y - 2], [7 + l, y - 1], 4.4, c); bone(g, [7 + l, y - 1], [13 + l, y + 4], 3.4, dark(c, 0.25)); }
    bone(g, [-15, 16], [-14, 3], 3.8); bone(g, [-14, 3], [-4, -7], 3.6); bone(g, [-4, -7], [5, -8], 3);
    limb(g, [[-4.6, -1.8 + 8], [-2, 8.8]], 0.1, INK);
    form(g, [[-34, 26], [-22, 20], [-10, 34], [-4, 46], [0, 120], [-44, 120], [-42, 50]], '#8d6dbb', [[[[-20, 18], [2, 40], [6, 124], [-20, 124], [-14, 60]], '#3f2d5f']], 2.4);
    form(g, [[-32, 18], [-22, 8], [-12, 12], [-8, 26], [-12, 38], [-26, 36], [-36, 28]], '#efeaf2', [[[[-20, 6], [-4, 20], [-10, 42], [-22, 38]], '#a298b6']], 1.7);
    for (const [a, b] of [[[-26, 14], [-30, 28]], [[-21, 12], [-23, 33]], [[-15, 14], [-16, 34]]]) brush(g, [a, b], 1);
    round(g, rng, [[-3, 50], [0, 118]], [-22, 5], [0, 2], 24, 1.1);
  });
}

const PAINT = [brannoch, isolde, maren, lucen];
// Where the head is: centre x, centre y, half the side of a square around it.
export const HEADS = [[150, 116, 84], [150, 100, 76], [150, 102, 76], [150, 116, 86]];

// One painting takes a noticeable moment, so each is made once and copied from then on.
const made = [];
function picture(house) {
  if (!made[house]) {
    const c = made[house] = newCanvas(900, 1140), k = c.getContext('2d');
    k.scale(3, 3);
    paint(k, house);
  }
  return made[house];
}
export function paintCaptain(g, house) {
  g.imageSmoothingQuality = 'high';
  g.drawImage(picture(house), 0, 0, 300, 380);
}

// Paints the pictures ahead of time, one per turn of the event loop, so the choice screen opens at once.
export function warmPortraits() {
  const next = PAINT.findIndex((_, i) => !made[i]);
  if (next < 0) return;
  setTimeout(() => { picture(next); warmPortraits(); }, 60);
}

function paint(g, house) {
  const rng = makeRng(70 + house);
  g.save();
  g.beginPath();
  g.rect(0, 0, 300, 380);
  g.clip();
  g.lineJoin = g.lineCap = 'round';
  PAINT[house](g, rng);
  // the corners sink into ink
  const f = g.createRadialGradient(150, 160, 130, 150, 190, 270);
  f.addColorStop(0, 'rgba(18,13,12,0)');
  f.addColorStop(1, 'rgba(18,13,12,0.6)');
  g.fillStyle = f;
  g.fillRect(0, 0, 300, 380);
  for (let i = 0; i < 26; i++) { // drifting ash
    const x = rng() * 300, y = rng() * 380, r = 0.5 + rng() * 1.4;
    if ((house === 1 || house === 2) && hypot(x - 150, y - 110) < 56) continue;
    blob(g, x, y, r * 1.5, r, i % 5 ? 'rgba(240,232,214,0.6)' : pale(EMPIRES[house].colour, 0.3), rng() * 3);
  }
  g.restore();
}
