// The mood of the land: nights that come and go, and what a fight leaves lying about. Looks only, no rules.
import { TICKS } from '../sim/data.js';
import { INK, blob, cached, fill, hash, limb, newCanvas, sprite } from './art.js';

// ---- night ---------------------------------------------------------------
const MINUTE = 60 * TICKS;
const DAY = 10 * MINUTE; // from one nightfall to the next
const soft = (t) => t * t * (3 - 2 * t);
// How deep the night is, 0 to 1. Four minutes of day, then a slow dusk, three minutes of red night and a slow dawn.
export function nightAt(tick) {
  const t = (tick % DAY) / MINUTE;
  return t < 4 ? 0 : t < 5.5 ? soft((t - 4) / 1.5) : t < 8.5 ? 1 : soft((10 - t) / 1.5);
}

const spot = (name, rgb) => cached(`spot ${name}`, () => {
  const img = newCanvas(64, 64), g = img.getContext('2d');
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, 1], [0.35, 0.72], [0.7, 0.24], [1, 0]]) f.addColorStop(at, `rgba(${rgb},${a})`);
  g.fillStyle = f;
  g.fillRect(0, 0, 64, 64);
  return { img };
}).img;

const COARSE = 8; // screen pixels to one of the dark's: it is soft everywhere, so nobody sees them
const WHITE = [255, 255, 255], EMBER = [232, 172, 136], NIGHT = [166, 114, 126];
const SHINE = ['110,64,20', '104,118,60', '46,134,34', '64,78,142', '89,100,66']; // by house, and what people carry; added to the dark's own colour
let dark = null;
// Darkens the picture, but for where a light burns. A light is { x, y, r, house }.
export function drawNight(ctx, view, cam, night, lights) {
  if (night <= 0) return;
  const w = Math.ceil(cam.w / COARSE), h = Math.ceil(cam.h / COARSE), k = cam.zoom / COARSE;
  if (dark?.width !== w || dark.height !== h) dark = newCanvas(w, h);
  const g = dark.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  const [from, to, t] = night < 0.5 ? [WHITE, EMBER, night * 2] : [EMBER, NIGHT, night * 2 - 1];
  g.fillStyle = `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * t))})`;
  g.fillRect(0, 0, w, h);
  g.setTransform(k, 0, 0, k, -view.l * k, -view.t * k);
  g.globalCompositeOperation = 'lighter';
  for (const { x, y, r, house } of lights) g.drawImage(spot(house, SHINE[house]), x - r, y - r * 0.62, r * 2, r * 1.24);
  ctx.globalCompositeOperation = 'multiply'; // so what is dark stays dark, and pale ground does not turn milky
  ctx.drawImage(dark, view.l, view.t, w / k, h / k);
  ctx.globalCompositeOperation = 'source-over';
}

// ---- what a fight leaves behind --------------------------------------------
const MACHINES = ['ram', 'catapult'];
const REST = 20 * TICKS, STAIN = 45 * TICKS; // how long the dead lie, and how long the ground remembers
const MOST = globalThis.matchMedia?.('(pointer: coarse)').matches ? 40 : 110;
const noted = new WeakSet();
let field = null, remains = [];
// Notes a death or an impact once. `at` is the moment on the screen's clock, `tick` on the game's.
export function remember(state, event, thing) {
  if (field !== state) { field = state; remains = []; }
  if (noted.has(event)) return;
  noted.add(event);
  remains.push({ ...thing, tick: state.tick });
  if (remains.length > MOST) remains.shift();
}
const ebb = (age, end, last) => Math.max(0, Math.min(1, (end - age) / last));
// Everything still lying there: how much of the body and of the stain is left.
export function remainsOf(state) {
  if (field !== state) return [];
  remains = remains.filter((r) => state.tick - r.tick < STAIN);
  return remains.map((r) => ({ ...r, body: ebb(state.tick - r.tick, REST, 4 * TICKS), stain: ebb(state.tick - r.tick, STAIN, 12 * TICKS), age: state.tick - r.tick }));
}

const BLEED = ['rgba(96,14,14,0.72)', 'rgba(74,48,98,0.6)']; // blood, and what the dead have instead
const stainSprite = (n, kind, scale) => sprite(`stain${kind}${n}`, Math.min(1, scale), () => ({
  box: [-46, -26, 46, 26], line: 0, rim: 0, cast: false, seed: 40 + n * 7,
  paint: (g, rng) => {
    const at = (a, b) => a + (b - a) * rng();
    if (kind === 'scorch') {
      for (let i = 0; i < 9; i++) blob(g, at(-14, 14), at(-6, 6), at(10, 26), at(5, 12), 'rgba(16,13,12,0.2)');
      for (let i = 0; i < 11; i++) { const a = at(0, 6.3), d = at(20, 40); limb(g, [[Math.cos(a) * 12, Math.sin(a) * 6], [Math.cos(a) * d, Math.sin(a) * d * 0.5]], at(1, 3), 'rgba(16,13,12,0.45)'); }
      return;
    }
    if (kind === 'splinters') {
      for (let i = 0; i < 12; i++) { const x = at(-30, 30), y = at(-12, 12), a = at(-0.6, 0.6), l = at(5, 14); limb(g, [[x, y], [x + l, y + l * a]], 4, INK); limb(g, [[x, y], [x + l, y + l * a]], 2.2, i % 3 ? '#7d6750' : '#4d4d54'); }
      return;
    }
    const c = BLEED[kind];
    for (let i = 0; i < 6; i++) blob(g, at(-14, 14), at(-6, 6), at(6, 17), at(3, 8), c);
    for (let i = 0; i < 14; i++) { const a = at(0, 6.3), d = at(16, 40), s = at(0.8, 2.6); blob(g, Math.cos(a) * d, Math.sin(a) * d * 0.5, s * 1.4, s * 0.8, c); }
  },
}));
const gearSprite = (n, scale) => sprite(`gear${n}`, scale, () => ({ // a dropped shield, a broken blade, a snapped shaft
  box: [-20, -12, 20, 12], line: 0.8, rim: 0, cast: false, seed: 70 + n,
  paint: (g) => {
    if (n % 3 === 0) { blob(g, 0, 0, 9, 5.6, ['#5b5f66', '#6e3a32'][n % 2]); blob(g, 0, -0.5, 2.6, 1.6, '#b5ad9b'); fill(g, [[2, -6], [9, -4], [4, 0.6]], INK); }
    else if (n % 3 === 1) { limb(g, [[-13, 3], [6, -4]], 3, '#b9b6ae'); limb(g, [[-10, -1], [-7, 5]], 2.4, '#77695a'); fill(g, [[5, -6], [10, -5.4], [6, -2.4]], '#b9b6ae'); }
    else { limb(g, [[-15, 4], [-2, -1]], 2.4, '#80664b'); limb(g, [[3, 2], [14, -4]], 2.4, '#80664b'); fill(g, [[13, -6], [18, -6], [14, -1.6]], '#b9b6ae'); }
  },
}));

const put = (ctx, s, x, y, k = 1) => ctx.drawImage(s.img, x + s.l * k, y + s.t * k, s.w * k, s.h * k);
export function drawStain(ctx, r, x, y, scale) {
  const n = hash(r.seed, 3) % 4;
  const kind = r.scorch ? 'scorch' : MACHINES.includes(r.type) ? 'splinters' : r.house === 3 ? 1 : 0;
  ctx.globalAlpha = r.stain;
  put(ctx, stainSprite(n, kind, scale), x, y, r.scorch ? r.scorch : 0.55 + 0.45 * Math.min(1, r.age / 40)); // blood spreads
  if (!r.scorch && !MACHINES.includes(r.type) && n < 3) put(ctx, gearSprite(hash(r.seed, 9) % 6, scale), x + (hash(r.seed, 5) % 34) - 17, y + 5 + (hash(r.seed, 6) % 9));
  ctx.globalAlpha = 1;
}

// ---- the ground trembles ---------------------------------------------------
let quake = { at: -1e9, power: 0 };
// A heavy blow at `now`. Blows close together count as one, so a siege does not rattle the screen without end.
export function tremble(now, power) {
  if (now < quake.at || now - quake.at > 900) quake = { at: now, power };
}
export function trembling(now) {
  const t = (now - quake.at) / 300;
  return t < 0 || t >= 1 ? 0 : Math.sin(t * 22) * quake.power * (1 - t) ** 2;
}
