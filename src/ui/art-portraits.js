// The four heroes, half length, on a field 300 wide and 380 high. Light falls from the left.
// The choice screen crops the sides, so everything that matters stays between x = 55 and x = 245.
import { makeRng } from '../sim/map.js';
import { EMPIRES, INK, blob, dark, fill, glow, limb, mix, newCanvas, pale } from './art.js';
import { brush, curve, form, within } from './art-rig.js';

const { abs, sin, cos, exp, max, min, hypot, atan2 } = Math;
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
  brush(g, [[x - out * 0.7, y + 5], [x + out * 0.1, y + 6.8], [x + out * 0.8, y + 5]], 0.8, o.deep, 0.5);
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
    pool(g, -4, 47 + len, 8, 5, '255,248,230', 0.45);
    o.skinned?.(g);
    // hatching that turns with the cheek
    round(g, rng, right, [-13, 3], [-1, 3], 46, 1);
    round(g, rng, [[21, -46], [27, -12], [22, 12], [16, 34], [7, 50 + len]], [-9, 5], [0, 3], 30, 0.7, dark(deep, 0.25));
    round(g, rng, [[-30, 14], [-22 * j, 36], [-11 * j, 50 + len]], [8, 3], [0, 3], 13, 0.7, deep);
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

// ---- Liora and Saelwyn: the same ink over a few plain shapes --------------
const line = (g, d, w, c = INK) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
// A shape with its darker parts clipped to it, inked heavier on the side away from the light.
function inked(g, d, c, parts = [], w = 2.2) {
  const p = new Path2D(d);
  g.save();
  g.translate(w * 0.4, w * 0.35);
  g.lineWidth = w; g.fillStyle = g.strokeStyle = INK;
  g.fill(p); g.stroke(p);
  g.restore();
  g.fillStyle = c;
  g.fill(p);
  g.save();
  g.clip(p);
  for (const [q, tone] of parts) { g.fillStyle = tone; g.fill(new Path2D(q)); }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = w;
  g.stroke(p);
}
const sides = (g, draw) => { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); draw(s); g.restore(); } };

// A calm face from the front. Origin between the eyes, 60 up to the crown and 58 down to the chin.
function calmFace(g, o) {
  const { skin, shade, deep } = o, half = 'C24,-60 38,-42 38,-14 C38,-2 38,8 36.4,18 C34,31 26.4,43 16,51.6 C10.4,56.4 5.4,58 0,58', rgb = o.rgb;
  const head = `M0,-60 ${half} C-5.4,58 -10.4,56.4 -16,51.6 C-26.4,43 -34,31 -36.4,18 C-38,8 -38,-2 -38,-14 C-38,-42 -24,-60 0,-60 Z`;
  inked(g, head, skin, [['M22,-60 C28,-40 29,-20 30,-4 C31,6 27,14 27,22 C26,33 20,43 9,50 C5,53 4,56 2,62 L50,62 L50,-60 Z', shade]]);
  g.save();
  g.clip(new Path2D(head));
  pool(g, 0, -50, 50, 22, rgb, 0.75); // under the hair
  for (const s of [-1, 1]) { pool(g, s * 15.5, -5, 13, 8, rgb, s < 0 ? 0.3 : 0.42); pool(g, s * 23, 18, 12, 9, o.flush, 0.2); }
  g.restore();
  // nose: one side in shade, its base, two nostrils
  g.fillStyle = shade;
  g.fill(new Path2D('M2.6,-5 C3.4,5 4.4,13 7.6,18.6 C8.6,22 6,24.4 0.6,25 C2.6,20 2.4,8 1.4,-3 Z'));
  pool(g, -1, 17, 3.2, 5, '255,250,240', 0.45);
  brush(g, [[-5.8, 17.4], [-7.6, 20.6], [-5.4, 23.2]], 1.1, deep);
  brush(g, [[5.8, 17.4], [7.8, 20.6], [5.4, 23.2]], 1.3, deep);
  brush(g, [[-5, 23.2], [-2.6, 22.8], [0, 24], [2.6, 22.8], [5, 23.2]], 1.2, deep);
  for (const x of [-3.4, 3.4]) blob(g, x, 22.9, 1.3, 0.65, INK, x * -0.06);
  // mouth
  g.fillStyle = mix(o.lips, deep, 0.35);
  g.fill(new Path2D('M-11.6,36.2 C-7,34.8 -4,33.4 -2.2,33.4 C-1.2,33.4 -0.6,34 0,34 C0.6,34 1.2,33.4 2.2,33.4 C4,33.4 7,34.8 11.6,36.2 C5,38 -5,38 -11.6,36.2 Z'));
  g.fillStyle = o.lips;
  g.fill(new Path2D('M-10.2,36.8 C-5,37.8 5,37.8 10.2,36.8 C6.8,40.8 3.6,42 0,42 C-3.6,42 -6.8,40.8 -10.2,36.8 Z'));
  brush(g, [[-12.6, 35.6], [-6, 37.2], [0, 37], [6, 37.2], [12.6, 35.6]], 1.2, INK, 0.5);
  brush(g, [[-4.6, 45], [0, 45.8], [4.6, 45]], 1.1, deep, 0.5);
  o.paint?.();
  sides(g, (s) => {
    g.translate(-1.4, 0.2); g.scale(1.09, 1.09);
    const lid = 'M8.4,1.8 C11.4,-3 18.4,-5.6 24.4,-0.8', white = new Path2D(`${lid} C21,3.8 13.4,4.6 8.4,1.8 Z`);
    g.fillStyle = s < 0 ? '#f4ede2' : '#d9cec4';
    g.fill(white);
    g.save();
    g.clip(white);
    blob(g, 16.4, -0.2, 4.5, 4.6, INK);
    blob(g, 16.4, -0.2, 3.7, 3.8, o.iris);
    blob(g, 16.4, -0.2, 1.8, 1.9, INK);
    g.translate(0, 1.2);
    line(g, lid, 2, 'rgba(24,16,18,0.45)');
    g.restore();
    blob(g, 16.4 - s * 1.5, -1.7, 0.9, 0.9, '#fff');
    brush(g, [[8, 2.2], [12, -2], [17.4, -3.8], [22, -2.6], [25.8, 0]], 2.5, INK, 0.65);
    brush(g, [[23.6, 0.8], [18, 3.6], [12, 3.5]], 0.9, deep, 0.3);
    brush(g, [[9.6, -3.6], [15.6, -7.4], [21.6, -6.8], [26, -3.4]], 0.9, deep);
    brush(g, [[6.6, -10.8], [13, -13], [20.6, -14.4], [28.4, -11.6]], 3, o.brow, 0.35);
  });
}
// Hair on one side of a middle parting: lines from the parting to the tips, inner edge first.
function curtain(g, rng, s, guides, [light, base, deep, edge]) {
  const at = sheet(guides.map((l) => l.map(([x, y]) => [s * x, y])));
  const run = (u, a, b) => Array.from({ length: 8 }, (_, j) => at(u, a + (b - a) * j / 7));
  const out = [...run(0, 0, 1), ...run(1, 0, 1).reverse()].map(([x, y], i) => [x, y, i % 8 === 0 || i % 8 === 7 ? 1 : 0]); // corners at both ends
  const open = [...out.slice(8).reverse(), ...out.slice(0, 8).reverse()].map(([x, y, c], i) => [x, y, c && i % 15 ? 1 : 0]); // the outline leaves the parting free
  curve(g, open, false);
  g.lineCap = 'butt';
  g.strokeStyle = INK; g.lineWidth = 4.4;
  g.stroke();
  g.lineCap = 'round';
  fillCurve(g, out, base);
  within(g, out, () => {
    for (const [u, w] of s < 0 ? [[0.04, 5], [0.62, 4]] : [[0.04, 7], [0.42, 4], [0.86, 11]]) brush(g, run(u, 0.12, 1.02), w, deep, 0.6);
    for (const [u, a, b, w] of [[0.3, 0.1, 0.42, 4], [0.5, 0.14, 0.36, 3], [0.8, 0.12, 0.46, 4.4]]) brush(g, run(u, a, b), s < 0 ? w : w * 0.7, light, 0.5);
    for (let i = 1; i < 8; i++) brush(g, run(i / 8 + (rng() - 0.5) * 0.05, 0.05 + rng() * 0.2, 0.7 + rng() * 0.3), 1 + rng() * 0.6, i % 3 ? edge : INK, 0.4);
    brush(g, run(0, 0, 0.8), 3, INK, 0.3);
  });
}
// One side of a cloak, from the shoulder to the ground.
function cloakSide(g, rng, s, tones) {
  const guides = [[[36, 190], [44, 226], [52, 282], [48, 340], [54, 404]], [[56, 184], [70, 224], [76, 290], [72, 344], [80, 404]], [[76, 188], [98, 222], [106, 290], [104, 346], [112, 404]], [[96, 204], [134, 226], [146, 296], [150, 350], [160, 404]]];
  drape(g, rng, guides.map((l) => l.map(([x, y]) => [150 + s * x, y])), pleats([[0.1, 0.07, 0.7], [0.36, 0.07, 0.75, s * 0.03], [0.62, 0.08, 0.7, -0.03], [0.9, 0.08, 0.7]], s < 0 ? 0.24 : 0.46), tones, { strips: 90, lines: 210, w: 1.15, light: 0.2, edge: 3.2 });
}

// ---- Liora Vesperine, the Lantern Saint -------------------------------------
const HONEY = ['#d9ae72', '#b98549', '#8d5d33', '#573620'];
// A raised wing: three rows of broad feathers fanned up from the shoulder.
function wing(g, s) {
  const tones = s < 0 ? ['#cfced2', '#e3e1e0', '#f6f4f0'] : ['#a3a3ae', '#bbbbc4', '#d2d1d6'];
  g.save(); g.translate(150, 0); g.scale(s, 1);
  for (const [r, n, len, w] of [[0, 8, 232, 19], [1, 7, 164, 17], [2, 6, 100, 15]]) for (let i = n - 1; i >= 0; i--) {
    const t = i / (n - 1), l = len * (0.86 + 0.5 * t - 0.8 * t * t);
    placed(g, 46 + t * 34, 216 + t * 12, -1.36 + r * 0.05 + t * 1.15, 1, () => {
      inked(g, `M0,-5 C${l * 0.4},${-w} ${l * 0.98},${-w * 1.5} ${l},0 C${l},${w * 1.1} ${l * 0.5},${w} 0,5 Z`, tones[r], [[`M0,2 C${l * 0.5},${w * 0.3} ${l * 0.8},${w * 0.2} ${l},0 L${l},${w * 2} L0,${w * 2} Z`, dark(tones[r], 0.14)]]);
      brush(g, [[l * 0.2, 0], [l * 0.6, 0.6], [l * 0.93, 0]], 1.2, '#6d6a76');
    });
  }
  g.restore();
}
function lantern(g) { // hangs from the origin
  glow(g, 0, 32, 70, '255,190,90', 0.7);
  g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.arc(0, 4, 6, 0, 7); g.stroke();
  g.lineWidth = 2.4; g.strokeStyle = '#e0b355'; g.stroke();
  inked(g, 'M-14,24 L14,24 L16,54 L-16,54 Z', '#ffc95e', [['M-7,24 L7,24 L8,54 L-8,54 Z', '#ffe9a8']]);
  inked(g, 'M0,30 C6,38 6,48 0,50 C-6,48 -6,38 0,30 Z', '#fffdf0', [], 0.8);
  line(g, 'M-7,24 L-8,54 M7,24 L8,54', 2.4);
  inked(g, 'M-19,25 L-8,11 L8,11 L19,25 Z', '#d9a545', [['M3,8 L30,8 L30,30 L8,30 Z', '#8c6227']]);
  inked(g, 'M-19,53 L19,53 L17,61 L-17,61 Z', '#d9a545', [['M4,50 L30,50 L30,64 L4,64 Z', '#8c6227']]);
}
function isolde(g, rng) {
  backdrop(g, rng, '#c9d6e0', '#8f97a0', ['#eef2f3', '#a9b8c6', '#f1dfb8'], 0.02);
  pool(g, 146, 96, 170, 150, '255,246,216', 0.95);
  for (const s of [1, -1]) wing(g, s);
  for (const [w, c] of [[6.4, INK], [3.4, '#f0c65c']]) { g.beginPath(); g.arc(150, 78, 64, 0, 7); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  placed(g, 150, 116, 0, 1.12, () => inked(g, 'M0,-70 C36,-72 54,-46 52,-8 C52,24 50,52 42,82 L-42,82 C-50,52 -52,24 -52,-8 C-54,-46 -36,-72 0,-70 Z', HONEY[3]));
  // breastplate, mantle and shoulder plates
  inked(g, 'M96,196 L204,196 C212,240 206,300 200,400 L100,400 C94,300 88,240 96,196 Z', '#b3bcc4', [['M90,190 L116,190 C108,250 114,320 116,402 L84,402 Z', '#e8ebea'], ['M156,190 L214,190 L214,402 L162,402 C170,320 170,250 156,190 Z', '#626b78']], 2.4);
  line(g, 'M150,206 L150,322 M98,318 C130,332 170,332 202,318', 2.2);
  round(g, rng, [[202, 210], [204, 260], [200, 316]], [-26, 6], [0, 3], 22, 1.1);
  for (const s of [-1, 1]) cloakSide(g, rng, s, ['#d3e3f0', '#a9c4db', '#7898b6', '#4a6684', '#26364c']);
  g.save(); g.translate(150, 0);
  sides(g, (s) => {
    for (const d of [20, 0]) inked(g, `M36,${204 + d} C46,${184 + d} 82,${182 + d} 102,${206 + d} C112,${218 + d} 114,${232 + d} 110,${240 + d} C90,${222 + d} 62,${218 + d} 42,${226 + d} Z`, s < 0 ? '#c9d0d5' : '#828c99', [[`M36,${194 + d} C60,${182 + d} 90,${186 + d} 106,${206 + d} C80,${196 + d} 58,${198 + d} 38,${208 + d} Z`, s < 0 ? '#f6f6f2' : '#b4bcc5']], 2.4);
  });
  g.restore();
  // neck and gorget
  inked(g, 'M127,150 C128,176 124,186 112,198 L188,198 C176,186 172,176 173,150 Z', FAIR.skin, [['M120,146 L180,146 L190,202 L164,202 C168,186 150,186 128,172 Z', FAIR.shade]]);
  inked(g, 'M112,188 C130,202 170,202 188,188 L198,212 C172,230 128,230 102,212 Z', '#c3cad0', [['M156,190 L200,184 L204,232 L160,232 Z', '#6d7683'], ['M108,186 L122,192 L118,226 L98,218 Z', '#f2f3f0']], 2.4);
  // the lantern on its chain
  for (const [w, c] of [[5, INK], [2.6, '#e0b355']]) line(g, 'M108,214 C122,228 138,238 150,240 C162,238 178,228 192,214', w, c);
  for (const x of [108, 192]) rivet(g, x, 213, 5.4, '#e0b355');
  placed(g, 150, 236, 0, 1, () => lantern(g));

  placed(g, 150, 116, 0, 1.12, () => {
    calmFace(g, FAIR);
    for (const s of [1, -1]) curtain(g, rng, s, [[[0, -42], [17, -36], [29.5, -20], [34.6, 2], [34.6, 26], [33, 56]], [[0, -58], [25, -53], [42, -28], [45, 2], [43, 30], [34, 60]], [[0, -72], [32, -70], [53, -40], [55, 0], [51, 34], [36, 66]]], HONEY);
    brush(g, [[0, -72], [0.6, -58], [0, -42]], 1.8, HONEY[3], 0.7);
    // the braid, over one shoulder
    const rope = [[-38, 56], [-46, 76], [-50, 100], [-49, 126], [-45, 150]];
    inked(g, 'M-52,146 C-57,160 -52,172 -45,184 C-38,172 -36,160 -39,146 Z', HONEY[1], [['M-45,140 L-30,140 L-30,186 L-46,186 Z', HONEY[2]]]);
    brush(g, rope, 17, HONEY[3], 0.4);
    for (let i = 10; i >= 0; i--) {
      const [x, y] = [0, 1].map((k) => along(rope, i / 10.6, (p) => p[k])), q = i % 2 ? 1 : -1, k = 1 - i * 0.025;
      placed(g, x + q * 4.4 * k, y, q * -0.72, k, () => inked(g, 'M-11,0 C-9,-9 8,-9 12,0 C8,8 -7,9 -11,0 Z', HONEY[1], [['M-12,2 C-4,5 6,4 14,-1 L14,12 L-12,12 Z', HONEY[2]], ['M-6,-4 C0,-7 6,-5 8,-2 C3,-4 -1,-4 -6,-4 Z', HONEY[0]]]));
    }
    inked(g, 'M-53,143 L-38,143 L-38,151 L-53,151 Z', '#7898b6');
  });
}
const FAIR = { skin: '#e8bd9b', shade: '#c08c6c', deep: '#7c4a37', rgb: '124,74,55', flush: '205,100,80', iris: '#5f86a8', lips: '#b8695a', brow: '#6e4728' };

// ---- Saelwyn Mistmere, the Marsh Wolf --------------------------------------------
const SILVER = ['#e9ebef', '#c3c7d1', '#8f94a5', '#4e5264'];
const ELF = { skin: '#dfc0ae', shade: '#ab8680', deep: '#6b4448', rgb: '107,68,72', flush: '190,90,90', iris: '#5f9488', lips: '#a55a58', brow: '#777b8a' };
function maren(g, rng) {
  backdrop(g, rng, '#a9bbb8', '#3c5254', ['#cfdcd6', '#7d9695', '#5a7475'], 0.02);
  pool(g, 146, 96, 160, 140, '236,243,232', 0.75);
  for (const [x, w, c] of [[74, 5, '#83999a'], [232, 6, '#7a9192'], [40, 11, '#4c6365'], [268, 13, '#435a5d']]) fill(g, [[x - w, 300], [x - w * 0.6, 0], [x + w * 0.6, 0], [x + w, 300]], c);
  placed(g, 150, 116, 0, 1.12, () => inked(g, 'M0,-70 C36,-72 54,-46 52,-8 C52,24 54,60 52,96 L-52,96 C-54,60 -52,24 -52,-8 C-54,-46 -36,-72 0,-70 Z', SILVER[3]));
  // leather coat under a dark-red cloak
  inked(g, 'M96,196 L204,196 C212,240 206,300 200,400 L100,400 C94,300 88,240 96,196 Z', '#5a4438', [['M90,190 L112,190 C104,250 110,320 112,402 L84,402 Z', '#8a6b55'], ['M156,190 L214,190 L214,402 L162,402 C168,320 168,250 156,190 Z', '#2f2420']], 2.4);
  line(g, 'M150,206 L150,400', 2.4);
  for (const y of [246, 274, 302]) { line(g, `M122,${y} L178,${y}`, 11); line(g, `M122,${y} L178,${y}`, 7, '#7d5a44'); rivet(g, 150, y, 4, '#cfc6b4'); }
  for (const s of [-1, 1]) cloakSide(g, rng, s, ['#b04a43', '#8f2f30', '#6b2026', '#42151b', '#210c10']);
  const fur = ['#efeae0', '#d3cbbf', '#b5ab9f'], dim = ['#a89e94', '#8b8279', '#c2b8ac'];
  for (let r = 0; r < 4; r++) {
    const y = 232 - r * 11, reach = 1 - r * 0.1;
    pelt(g, rng, row(rng, [150 - 126 * reach, y + 8], [150 - 32, y - 14], 13, (t) => 2.3 - t * 0.8), fur, 27, 5);
    pelt(g, rng, row(rng, [150 + 32, y - 14], [150 + 126 * reach, y + 8], 13, (t) => 1.65 - t * 0.8), dim, 27, 5);
  }
  // neck and high collar
  inked(g, 'M128,150 C129,176 126,190 118,204 L182,204 C174,190 171,176 172,150 Z', ELF.skin, [['M120,146 L180,146 L190,206 L162,206 C168,186 150,186 128,172 Z', ELF.shade]]);
  g.save(); g.translate(150, 0);
  sides(g, (s) => inked(g, 'M0,232 C8,212 18,194 27,168 C36,176 44,190 46,204 C36,222 18,234 0,240 Z', s < 0 ? '#8f2f30' : '#5a1b22', [[s < 0 ? 'M27,166 C40,176 46,194 48,206 C40,196 32,188 24,184 Z' : 'M0,232 C8,212 18,194 27,168 C28,196 14,222 0,244 Z', s < 0 ? '#b04a43' : '#36100f']], 2.4));
  g.restore();
  rivet(g, 150, 234, 6, '#cfc6b4');

  placed(g, 150, 116, 0, 1.12, () => {
    calmFace(g, { ...ELF, paint: () => brush(g, [[-30, 11], [-14, 12.4], [0, 11.4], [14, 12.4], [30, 11]], 5, '#a3262a', 0.5) });
    for (const s of [1, -1]) curtain(g, rng, s, [[[0, -43], [16, -37], [28.5, -22], [34, 0], [36, 34], [39, 74], [46, 118]], [[0, -58], [25, -53], [42, -28], [45, 2], [47, 38], [50, 76], [48, 122]], [[0, -72], [32, -70], [53, -40], [55, 0], [58, 40], [61, 78], [51, 120]]], SILVER);
    brush(g, [[0, -72], [0.6, -58], [0, -43]], 1.8, SILVER[3], 0.7);
    sides(g, (s) => {
      inked(g, 'M35,0 C44,-7 58,-15 80,-27 C73,-11 60,7 45,18 C41,21 37,21 35,18 Z', s < 0 ? ELF.skin : mix(ELF.skin, ELF.shade, 0.5), [['M41,7 C50,-1 62,-9 80,-27 L84,-10 L46,24 L43,14 Z', s < 0 ? mix(ELF.skin, ELF.shade, 0.6) : ELF.shade]]);
      brush(g, [[40, 13], [46, 4], [62, -8]], 1.4, ELF.deep);
    });
  });

  // wolf skull on the far shoulder
  placed(g, 214, 212, 0.16, 0.78, () => {
    inked(g, 'M0,-34 C-16,-34 -28,-22 -27,-8 C-33,0 -32,6 -24,12 C-16,16 -14,28 -11,42 C-8,50 8,50 11,42 C14,28 16,16 24,12 C32,6 33,0 27,-8 C28,-22 16,-34 0,-34 Z', '#e9e0cc', [['M6,-36 C22,-34 32,-20 30,-6 C36,4 30,10 24,14 C16,18 14,32 12,46 L4,50 C8,30 8,10 4,-10 Z', '#a99d8c']], 2.8);
    sides(g, () => { g.fillStyle = INK; g.fill(new Path2D('M6,0 C10,-9 20,-9 23,-2 C20,7 11,8 6,0 Z')); });
    g.fill(new Path2D('M-5,36 L0,30 L5,36 L2,41 L-2,41 Z'));
    line(g, 'M0,-32 C-1,-18 1,-6 0,8 M-21,13 C-15,12 -11,16 -10,22 M21,13 C15,12 11,16 10,22 M-4,43 L-4,48 M0,43 L0,49 M4,43 L4,48', 1.6);
  });

  // the hooked blade, upright in a gloved fist
  placed(g, 94, 286, -0.04, 1, () => {
    inked(g, 'M-6,-14 C-11,-50 1,-76 -2,-100 C-4,-116 -16,-122 -34,-106 C-33,-130 -14,-150 4,-142 C22,-132 20,-98 15,-66 C12,-46 9,-30 7,-14 Z', '#8d989e', [['M-6,-14 C-11,-50 1,-76 -2,-100 C-4,-116 -16,-122 -34,-106 C-24,-128 2,-132 6,-106 C9,-84 0,-50 0,-14 Z', '#eef0ec']], 2.4);
    line(g, 'M0,-12 L0,60', 12); line(g, 'M0,-12 L0,60', 8, '#4a3a30');
    inked(g, 'M-15,-18 L15,-18 L13,-9 L-13,-9 Z', '#b9a88a', [['M2,-20 L18,-20 L18,-6 L2,-6 Z', '#6e6250']]);
    inked(g, 'M-20,14 C-24,40 -28,80 -30,120 L26,120 C24,80 22,44 18,18 Z', '#5a4438', [['M4,10 L30,10 L30,122 L6,122 Z', '#2f2420']], 2.4);
    for (let i = 0; i < 4; i++) inked(g, `M-15,${-6 + i * 9} C-6,${-9 + i * 9} 8,${-9 + i * 9} 14,${-5 + i * 9} C17,${-2 + i * 9} 16,${3 + i * 9} 12,${4 + i * 9} L-14,${4 + i * 9} Z`, '#7d5a44', [[`M4,${-10 + i * 9} L20,${-10 + i * 9} L20,${6 + i * 9} L4,${6 + i * 9} Z`, '#4b352a']], 1.8);
  });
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
export const HEADS = [[150, 116, 84], [150, 114, 84], [150, 114, 84], [150, 116, 86]];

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
    if ((house === 1 || house === 2) && hypot(x - 150, y - 110) < 66) continue;
    blob(g, x, y, r * 1.5, r, i % 5 ? 'rgba(240,232,214,0.6)' : pale(EMPIRES[house].colour, 0.3), rng() * 3);
  }
  g.restore();
}
