// Everything that flies, burns, glows or fades. Coordinates are pixels at zoom 1 with tile (0,0) at the origin.
import { BONE, INK, blob, dark, fill, glow, hash, limb, pale, path, sprite, taper } from './art.js';
import { colourOf, skull } from './art-soldiers.js';
import { edged } from './art-rig.js';

const put = (ctx, s, x, y, k = 1) => ctx.drawImage(s.img, x + s.l * k, y + s.t * k, s.w * k, s.h * k);
const ease = (t) => 1 - (1 - t) ** 3;
const px = (p) => [(p.x - p.y) * 32, (p.x + p.y) * 16];

// ---- stamps: painted once, laid down often -------------------------------
const FLAMES = [ // edge, middle, heart
  ['#c93f16', '#f28a2a', '#ffe08a'],
  ['#d98a22', '#ffc552', '#fff4cf'],
  ['#8a9a2c', '#cfe05c', '#fbffcf'],
  ['#6a35b8', '#b26bff', '#f2dcff'],
];
export function flame(kind, n, scale) {
  return sprite(`flame${kind}/${n}`, Math.min(scale, 2), () => ({
    box: [-18, -44, 18, 10], line: 0, rim: 0, cast: false,
    under: (g) => glow(g, 0, -10, 18, ['255,130,40', '255,200,90', '200,225,90', '170,100,255'][kind], 0.55),
    paint: (g) => {
      const a = (n / 8) * 6.283;
      const tongue = (x, h, w, c) => {
        const sway = Math.sin(a + x) * 4;
        g.beginPath();
        g.moveTo(x - w, 0);
        g.quadraticCurveTo(x - w * 1.2, -h * 0.5, x + sway, -h);
        g.quadraticCurveTo(x + w * 1.4, -h * 0.45, x + w, 0);
        g.quadraticCurveTo(x, 4, x - w, 0);
        g.fillStyle = c;
        g.fill();
      };
      const lift = (p) => 1 + Math.sin(a * 2 + p) * 0.16;
      for (const [k, c] of [[1.16, INK], [1, FLAMES[kind][0]], [0.74, FLAMES[kind][1]], [0.42, FLAMES[kind][2]]]) {
        tongue(-6, 19 * k * lift(1), 4.6 * k, c);
        tongue(6.4, 17 * k * lift(3), 4.4 * k, c);
        tongue(0, 31 * k * lift(0), 7 * k, c);
      }
    },
  }));
}
export const flameAt = (seed, now) => Math.floor(now / 85 + seed) % 8;
export function puff(n, tone, scale) {
  const [a, b] = { dark: ['#38353a', '#767077'], dust: ['#8d8071', '#c8bca8'], pale: ['#b9b2a6', '#f0eadd'], witch: ['#5b3a86', '#b78be6'], gas: ['#5f7a2a', '#b7cf62'] }[tone];
  return sprite(`cloud-${tone}${n}`, Math.min(1, scale), () => ({
    box: [-18, -16, 18, 16], line: 0, rim: 0, cast: false, seed: n + 1,
    paint: (g, rng) => { for (let k = 0; k < 7; k++) { g.globalAlpha = 0.42; blob(g, (rng() - 0.5) * 15, (rng() - 0.5) * 11, 4 + rng() * 4, 3.5 + rng() * 3, k % 3 ? a : b); } },
  }));
}
function spray(ctx, x, y, t, n, reach, colours, seed, size = 2.2, fall = 26) {
  ctx.globalAlpha = Math.max(0, 1 - t * t);
  for (let i = 0; i < n; i++) {
    const h = hash(seed, i, 5), a = (h % 628) / 100, r = reach * (0.4 + (h >> 10) % 100 / 160) * ease(t);
    const s = size * (0.6 + (h >> 5) % 10 / 14);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(x + Math.cos(a) * r - s / 2, y + Math.sin(a) * r * 0.6 - Math.sin(t * 3.1) * reach * 0.5 + t * t * fall - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}
function hoop(ctx, x, y, r, colour, w, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r / 2, 0, 0, 7);
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// ---- things in flight --------------------------------------------------
const ARROWS = ['#efe4c8', '#ffd98a', '#d6df8a', '#cfa2ff'];
export function drawShot(ctx, shot, tick, house, from0, scale) {
  const t = Math.max(0, Math.min(1, (tick - shot.born) / Math.max(1, shot.lands - shot.born)));
  const [ax, ay] = px(shot.from), [bx, by] = px(shot.to);
  const far = Math.hypot(bx - ax, by - ay);
  const high = shot.type === 'ball' ? far * 0.2 : shot.type === 'bolt' ? 0 : shot.type === 'swarm' ? 14 : far * 0.12;
  const at = (k) => [ax + (bx - ax) * k, ay + (by - ay) * k - (from0 + (14 - from0) * k) - Math.sin(k * Math.PI) * high];
  const [x, y] = at(t), [u, v] = at(Math.max(0, t - 0.03) - (t < 0.03 ? 0.03 : 0));
  const turn = Math.atan2(y - v, x - u);
  if (shot.type === 'swarm') {
    for (let i = 0; i < 16; i++) {
      const h = hash(shot.id, i), k = Math.max(0, t - (h % 14) / 100), [sx, sy] = at(k);
      const a = tick * 0.5 + i * 2.1, r = 4 + (h >> 6) % 8;
      blob(ctx, sx + Math.cos(a) * r, sy + Math.sin(a * 1.3) * r * 0.7, 2.6, 2.2, INK);
      blob(ctx, sx + Math.cos(a) * r, sy + Math.sin(a * 1.3) * r * 0.7, 1.6, 1.2, i % 3 ? '#d9e06a' : '#fff6b8');
    }
    return;
  }
  if (shot.type === 'spark') { // a live coal thrown from a staff, shedding light as it goes
    const [low, mid, hot] = FLAMES[house === 3 ? 3 : 1];
    for (let i = 6; i > 0; i--) {
      const k = t - i * 0.05;
      if (k < 0) continue;
      const [sx, sy] = at(k), a = tick * 0.9 + i * 1.7;
      ctx.globalAlpha = 0.75 - i * 0.1;
      blob(ctx, sx + Math.cos(a) * i * 0.7, sy + Math.sin(a) * i * 0.6, 5.4 - i * 0.65, 5 - i * 0.6, i % 2 ? low : mid);
    }
    ctx.globalAlpha = 1;
    glow(ctx, x, y, 19, house === 3 ? '176,110,255' : '255,200,90', 0.75);
    blob(ctx, x, y, 6.4, 6, INK);
    blob(ctx, x, y, 5, 4.7, mid);
    blob(ctx, x, y, 2.7, 2.5, hot);
    return;
  }
  // its shadow on the ground keeps the height readable
  ctx.globalAlpha = 0.3;
  blob(ctx, ax + (bx - ax) * t, ay + (by - ay) * t, shot.type === 'arrow' ? 5 : 10, shot.type === 'arrow' ? 1.6 : 4, INK, turn);
  ctx.globalAlpha = 1;
  if (shot.type === 'ball' && (shot.unit === 'spore' || shot.unit === 'catapult')) return lob(ctx, shot, house, at, t, tick, scale);
  if (shot.type === 'ball') {
    for (let i = 1; i < 7; i++) {
      const k = t - i * 0.055;
      if (k < 0) break;
      const [sx, sy] = at(k);
      ctx.globalAlpha = 0.6 - i * 0.08;
      put(ctx, puff(i % 3, 'dark', scale), sx, sy, 0.5 + i * 0.13);
    }
    ctx.globalAlpha = 1;
    blob(ctx, x, y, 9, 9, INK);
    blob(ctx, x, y, 7, 7, '#54535a');
    blob(ctx, x - 2.4, y - 2.6, 2.2, 1.8, '#d8d4cc');
    return;
  }
  const bolt = shot.type === 'bolt', k = bolt ? shot.unit === 'arbalest' ? 1.35 : 2.3 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.globalAlpha = 0.5;
  fill(ctx, [[-13 * k, -0.6 * k], [bolt ? -52 * k : -34, 0], [-13 * k, 0.6 * k]], ARROWS[house]);
  ctx.globalAlpha = 1;
  limb(ctx, [[-13 * k, 0], [4 * k, 0]], 3.2 * k * 0.8, INK);
  limb(ctx, [[-13 * k, 0], [4 * k, 0]], 1.5 * k * 0.8, bolt ? '#a98256' : ARROWS[house]);
  for (const s of [-1, 1]) fill(ctx, [[-14 * k, s * 3 * k], [-8 * k, s * 0.5 * k], [-12 * k, 0]], bolt ? colourOf(house) : pale(ARROWS[house], 0.4));
  edged(ctx, [[3 * k, -2.4 * k], [9.4 * k, 0], [3 * k, 2.4 * k]], '#dfe5e6', 1);
  ctx.restore();
}

// What catapults and the Spore Cap throw: a boulder, a fallen star, a seed case, a knot of bones, a ball of spores.
const LOBBED = [['#8d877c', 'dust'], ['#ffc552', 'pale'], ['#7d6a3c', 'dust'], ['#d5c9ab', 'witch']];
function lob(ctx, shot, house, at, t, tick, scale) {
  const spore = shot.unit === 'spore', [x, y] = at(t), [colour, tail] = spore ? ['#a9b84e', 'gas'] : LOBBED[house];
  for (let i = 1; i < 6; i++) {
    const k = t - i * 0.05;
    if (k < 0) break;
    ctx.globalAlpha = (spore ? 0.75 : 0.45) - i * 0.07;
    put(ctx, puff(i % 3, tail, scale), ...at(k), 0.35 + i * (spore ? 0.12 : 0.06));
  }
  ctx.globalAlpha = 1;
  if (!spore && house === 1) glow(ctx, x, y, 26, '255,205,100', 0.8);
  ctx.save();
  ctx.translate(x, y);
  if (!spore) { ctx.rotate((tick + shot.id) * 0.32); ctx.scale(1.35, 1.35); }
  if (!spore && house === 1) for (const [r, c] of [[12.5, INK], [10.6, colour], [5.5, '#fff6d2']]) fill(ctx, Array.from({ length: 12 }, (_, i) => { const a = i * 0.5236, d = i % 2 ? r * 0.5 : r; return [Math.cos(a) * d, Math.sin(a) * d]; }), c);
  else if (!spore && house === 3) { for (const a of [0.3, 1.35, 2.4]) { const v = [[Math.cos(a) * -9, Math.sin(a) * -9], [Math.cos(a) * 9, Math.sin(a) * 9]]; limb(ctx, v, 5.6, INK); limb(ctx, v, 3.4, colour); } skull(ctx, 0, 0, 1.1); }
  else {
    const r = spore ? 9.5 : 8;
    if (house === 2 && !spore) for (let i = 0; i < 8; i++) limb(ctx, [[0, 0], [Math.cos(i * 0.785) * 12, Math.sin(i * 0.785) * 12]], 2.6, INK);
    blob(ctx, 0, 0, r + 1.8, r + 1.4, INK);
    blob(ctx, 0, 0, r, r - 0.4, dark(colour, 0.35));
    blob(ctx, -1.2, -1.2, r - 2, r - 2.4, colour);
    for (const [a, b] of [[-3, -3.6], [3, 0.6], [-2, 3]]) blob(ctx, a, b, 1.9, 1.6, spore ? '#eef5a8' : house === 2 ? '#c5b06a' : dark(colour, 0.5));
  }
  ctx.restore();
}

// What is left where something struck.
export function drawImpact(ctx, hit, t, scale) {
  const [x, y] = px(hit);
  if (hit.type === 'ball' && hit.unit === 'spore') {
    for (let i = 0; i < 12; i++) { const a = i * 0.52 + hit.id, d = (i % 3 + 1) * 24 * ease(t); ctx.globalAlpha = 0.8 * (1 - t); put(ctx, puff(i % 3, 'gas', scale), x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5 - t * 12, 0.8 + t * 1.3); }
    spray(ctx, x, y, t, 14, 70, ['#eef5a8', '#8fa03a', '#5b4a30'], hit.id, 3.4, 20);
  } else if (hit.type === 'ball' && hit.unit === 'catapult') {
    if (hit.house === 1 && t < 0.4) glow(ctx, x, y - 6, 70, '255,205,100', 0.8 * (1 - t * 2.5));
    hoop(ctx, x, y, 66 * ease(t), ['#d8ccb6', '#ffe2a0', '#c9d08a', '#cfa2ff'][hit.house], 4 * (1 - t), 0.8 * (1 - t));
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + hit.id; ctx.globalAlpha = 0.8 * (1 - t); put(ctx, puff(i % 3, 'dust', scale), x + Math.cos(a) * 44 * ease(t), y + Math.sin(a) * 21 * ease(t) - t * 20, 0.7 + t * 1.2); }
    spray(ctx, x, y, t, 14, 72, [LOBBED[hit.house][0], '#4a4038', '#8d7a64'], hit.id, 4.6, 40);
  } else if (hit.type === 'ball') {
    if (t < 0.25) { ctx.globalAlpha = 1 - t * 4; put(ctx, flame(0, 2, scale), x, y + 8, 2.4 + t * 5); ctx.globalAlpha = 1; }
    hoop(ctx, x, y, 90 * ease(t), '#ffd9a0', 5 * (1 - t), 1 - t);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + hit.id; ctx.globalAlpha = 0.85 * (1 - t); put(ctx, puff(i % 3, i % 2 ? 'dust' : 'dark', scale), x + Math.cos(a) * 62 * ease(t), y + Math.sin(a) * 30 * ease(t) - t * 26, 0.8 + t * 1.6); }
    spray(ctx, x, y, t, 18, 96, ['#4a4038', '#8d7a64', '#ff9a48'], hit.id, 5, 40);
  } else if (hit.type === 'spark') {
    const kind = hit.house === 3 ? 3 : 1;
    if (t < 0.3) { ctx.globalAlpha = 1 - t * 3.2; put(ctx, flame(kind, Math.floor(t * 24) % 8, scale), x, y + 2, 0.9 + t * 1.6); }
    hoop(ctx, x, y, 50 * ease(Math.min(1, t * 1.6)), FLAMES[kind][1], 4 * (1 - t), (1 - t) * 0.9);
    spray(ctx, x, y - 10, t, 9, 42, FLAMES[kind], hit.id, 3, 22);
  } else if (hit.type === 'swarm') spray(ctx, x, y - 14, t, 12, 34, ['#d9e06a', INK], hit.id, 2.4, -10);
  else spray(ctx, x, y - 12, t, hit.type === 'bolt' ? 10 : 4, hit.type === 'bolt' ? 34 : 15, ['#fff3d0', '#b98f62'], hit.id, 2.2);
}

export function drawFire(ctx, f, tick, house, now, scale) {
  const [x, y] = px(f);
  const left = Math.min(1, (f.until - tick) / 24), r = f.radius * 45;
  if (f.cloud) { // spores: a low green fog that rolls about, with an edge one can keep out of
    ctx.globalAlpha = 0.3 * left;
    blob(ctx, x, y, r, r / 2, '#4d6420');
    hoop(ctx, x, y, r * 0.98, '#c3d86a', 2, 0.55 * left);
    for (let i = 0; i < 18; i++) {
      const h = hash(Math.round(f.x * 10), Math.round(f.y * 10), i), a = i * 2.4 + now / (2600 + (h % 900)) * (i % 2 ? 1 : -1), d = r * Math.sqrt((i + 0.5) / 18) * 0.86;
      ctx.globalAlpha = (0.8 + 0.15 * Math.sin(now / 500 + i)) * left;
      put(ctx, puff(h % 3, 'gas', scale), x + Math.cos(a) * d, y + Math.sin(a) * d / 2 - 8 - (h % 9), 1.9 + (h % 50) / 50);
    }
    ctx.fillStyle = '#eef5a8';
    for (let i = 0; i < 8; i++) { const t = (now / 2400 + i / 8) % 1; ctx.globalAlpha = Math.sin(t * Math.PI) * left; ctx.fillRect(x + Math.cos(i * 2.4) * r * 0.7, y + Math.sin(i * 2.4) * r * 0.3 - t * 34, 2.4, 2.4); }
    ctx.globalAlpha = 1;
    return;
  }
  const kind = house === 3 ? 3 : 0;
  ctx.globalAlpha = 0.5 * left;
  blob(ctx, x, y, r, r / 2, '#1c1418');
  hoop(ctx, x, y, r * 0.98, FLAMES[kind][1], 2, 0.6 * left);
  const spots = Array.from({ length: 9 }, (_, i) => {
    const h = hash(Math.round(f.x * 10), Math.round(f.y * 10), i), a = i * 2.4, d = r * Math.sqrt((i + 0.5) / 9) * 0.86;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d / 2, h];
  }).sort((a, b) => a[1] - b[1]);
  for (const [sx, sy, h] of spots) {
    ctx.globalAlpha = 0.95 * left;
    put(ctx, flame(kind, flameAt(h % 8, now), scale), sx, sy, (0.62 + (h % 40) / 100) * (0.5 + left * 0.5));
  }
  ctx.globalAlpha = 1;
}

// A steady ray from a tower to whoever it holds. `heat` 0..1 is how long it has held them.
const MEND = [['#e88a3a', '255,190,110', '#ffe6bd'], ['#e2a640', '255,214,120', '#fff6d6'], ['#8fae36', '196,220,90', '#f6ffc4'], ['#8f55d8', '176,110,255', '#f3e4ff']];
export function drawBeam(ctx, type, a, b, heat, now, still, house = 0) {
  const [x0, y0] = a, [x1, y1] = b;
  if (type === 'mend') { // a thread of light in a high arc, and small crosses travelling along it
    const [deep, rgb, hot] = MEND[house], far = Math.hypot(x1 - x0, y1 - y0), high = 12 + far * 0.2;
    const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * high];
    const line = Array.from({ length: 13 }, (_, i) => at(i / 12));
    for (const [w, c, alpha] of [[6.5, deep, 0.3], [2.6, deep, 0.85], [1.1, hot, 1]]) { ctx.globalAlpha = alpha; limb(ctx, line, w, c); }
    ctx.globalAlpha = 1;
    glow(ctx, x1, y1, 22, rgb, 0.55);
    for (let i = 0; i < 3; i++) {
      const t = ((still ? 0.2 : now / 900) + i / 3) % 1, [x, y] = at(t), k = 2 + Math.sin(t * Math.PI) * 1.6;
      for (const [w, c] of [[k + 1.6, INK], [k * 0.8, hot]]) { limb(ctx, [[x - k, y], [x + k, y]], w, c); limb(ctx, [[x, y - k], [x, y + k]], w, c); }
    }
    for (let i = 0; i < 4; i++) { // and rising off the one it mends
      const t = ((still ? 0.4 : now / 1100) + i / 4) % 1;
      ctx.globalAlpha = 1 - t;
      blob(ctx, x1 + Math.sin(i * 2.4 + t * 4) * 11, y1 + 12 - t * 40, 1.9, 1.9, hot);
    }
    ctx.globalAlpha = 1;
    return;
  }
  const nx = -(y1 - y0), ny = x1 - x0, len = Math.hypot(nx, ny) || 1;
  const strand = (amp, phase, w, c, alpha) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, s = Math.sin(t * 9 + phase + (still ? 0 : now / 110)) * amp * Math.sin(t * Math.PI);
      pts.push([x0 + (x1 - x0) * t + (nx / len) * s, y0 + (y1 - y0) * t + (ny / len) * s]);
    }
    ctx.globalAlpha = alpha;
    limb(ctx, pts, w, c);
  };
  if (type === 'sun') {
    const w = 3 + heat * 8, beat = still ? 1 : 1 + Math.sin(now / 45) * 0.12;
    strand(0, 0, (w + 12) * beat, '#ff9d2e', 0.24);
    strand(0, 0, (w + 4) * beat, '#ffc552', 0.75);
    strand(0, 0, w * 0.55, '#fffbe6', 1);
    glow(ctx, x0, y0, 22 + heat * 14, '255,220,130', 0.9);
    glow(ctx, x1, y1, 26 + heat * 26, '255,190,80', 0.95);
    if (!still) spray(ctx, x1, y1, (now / 420) % 1, 7, 20 + heat * 20, ['#fff3c4', '#ffb347'], Math.floor(now / 420), 2.6);
  } else {
    strand(9, 0, 6, INK, 0.5);
    strand(9, 0, 3.4, '#a45cff', 0.9);
    strand(11, 2.6, 5, INK, 0.4);
    strand(11, 2.6, 2.6, '#d9a2ff', 0.9);
    strand(4, 4.4, 1.8, '#ffffff', 0.8);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) { // life, drawn back towards the well
      const t = 1 - (((still ? 0 : now / 900) + i / 4) % 1), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      blob(ctx, x, y, 5, 4, INK);
      blob(ctx, x, y, 3.6, 2.8, '#c8ffe0');
    }
    glow(ctx, x1, y1, 24, '170,90,255', 0.7);
    glow(ctx, x0, y0, 20, '200,140,255', 0.8);
  }
  ctx.globalAlpha = 1;
}

// ---- marks a person carries --------------------------------------------
// Under the feet, painted before anyone stands on them.
export function groundMark(ctx, name, x, y, r, now, scale, still) {
  const n = still ? 0 : Math.floor(now / 110) % 6;
  const s = sprite(`mark-${name}${n}`, scale, () => ({ box: [-34, -20, 34, 20], line: 0, rim: 0, cast: false, paint: (g) => MARKS[name](g, n / 6) }));
  put(ctx, s, x, y, r / 24);
}
const around = (n, turn, r, draw) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + turn; draw(Math.cos(a) * r, Math.sin(a) * r / 2, a, i); } };
const MARKS = {
  redHour(g, t) {
    blob(g, 0, 0, 25, 12.5, 'rgba(190,20,14,0.45)');
    around(12, t * 0.52, 1, (x, y, a, i) => fill(g, [[Math.cos(a - 0.17) * 19, Math.sin(a - 0.17) * 9.5], [Math.cos(a) * (i % 2 ? 31 : 27), Math.sin(a) * (i % 2 ? 15.5 : 13.5)], [Math.cos(a + 0.17) * 19, Math.sin(a + 0.17) * 9.5]], i % 2 ? '#ff4a2e' : '#8e120c'));
  },
  vow(g, t) {
    blob(g, 0, 0, 24, 12, 'rgba(255,205,110,0.3)');
    for (const [c, w] of [[INK, 5], ['#ffd27a', 2.8]]) around(6, t * 1.047, 1, (x, y, a) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, 25, 12.5, 0, a, a + 0.68); g.stroke(); });
  },
  hunt(g, t) {
    for (const [c, w] of [[INK, 4.6], ['#ff7a3c', 2.4]]) around(3, -t * 2.09, 1, (x, y, a) => { g.strokeStyle = c; g.lineWidth = w; for (const r of [25, 19]) { g.beginPath(); g.ellipse(0, 0, r, r / 2, 0, a, a + 1.15 - (25 - r) * 0.06); g.stroke(); } });
  },
  slowed(g, t) {
    for (const [c, w] of [[INK, 5], ['#aebdd0', 2.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, 21 + t * 6, 10.5 + t * 3, 0, 0, 7); g.stroke(); }
  },
};
// The disc an enemy stands on: toothed, in the house's colour, so friend and foe differ by shape as well.
export function standing(ctx, house, x, y, r, scale) {
  const s = sprite(`foe${house}`, scale, () => ({
    box: [-32, -18, 32, 18], line: 0, rim: 0, cast: false,
    paint: (g) => {
      const c = colourOf(house), ringOf = (a, b) => Array.from({ length: 28 }, (_, i) => { const k = (i / 28) * 6.283, d = i % 2 ? a : b; return [Math.cos(k) * d, Math.sin(k) * d / 2]; });
      fill(g, ringOf(26, 30), INK);
      fill(g, ringOf(23.6, 27), c);
      g.globalCompositeOperation = 'destination-out';
      blob(g, 0, 0, 20.5, 10.2, '#000');
      g.globalCompositeOperation = 'source-over';
      blob(g, 0, 0, 20.5, 10.2, `${dark(c, 0.55)}66`);
    },
  }));
  put(ctx, s, x, y, r / 26);
}

// On the body itself, painted after it.
export function bodyMark(ctx, buffs, on, x, y, tall, seed, now, scale, still) {
  if (on(buffs.rooted)) put(ctx, sprite('roots', scale, () => ({
    box: [-24, -34, 24, 12], line: 1.2, cast: false, paint: (g) => {
      for (const [a, b, c, d, e, f] of [[-17, 5, -14, -12, -4, -20], [15, 6, 17, -10, 5, -16], [-6, 8, -3, -8, 8, -25], [8, 8, 2, -5, -10, -10]]) {
        taper(g, a, b, c, d, 6, 4.4, '#5f4c34');
        taper(g, c, d, e, f, 4.4, 0.8, '#7a6544');
        for (const [u, v] of [[(a + c) / 2, (b + d) / 2], [c, d]]) taper(g, u, v, u + (a < 0 ? -6 : 6), v - 5, 2.6, 0.5, '#a33329');
      }
    },
  })), x, y);
  if (on(buffs.burning)) put(ctx, flame(0, flameAt(seed, now), scale), x + (seed % 7) - 3, y - tall * 0.3, 0.8);
  if (on(buffs.stung)) for (let i = 0; i < 5; i++) {
    const a = (still ? 0 : now / 140) + i * 1.3 + seed;
    blob(ctx, x + Math.cos(a) * 13, y - tall * 0.6 + Math.sin(a * 1.7) * 11, 2.2, 1.8, INK);
    blob(ctx, x + Math.cos(a) * 13, y - tall * 0.6 + Math.sin(a * 1.7) * 11, 1.3, 1, '#eef07c');
  }
  if (on(buffs.redHour)) for (let i = 0; i < 6; i++) {
    const t = ((still ? 0.4 : now / 700) + i / 6) % 1, dx = ((hash(seed, i) % 40) - 20) * 1.1;
    ctx.globalAlpha = 1 - t;
    fill(ctx, [[x + dx - 2, y - t * tall], [x + dx, y - t * tall - 9], [x + dx + 2, y - t * tall]], i % 2 ? '#ff5a34' : '#ffb06a');
  }
  if (on(buffs.vow)) put(ctx, sprite('ward', scale, () => ({ box: [-9, -12, 9, 10], line: 1.2, cast: false, paint: (g) => { fill(g, [[-6, -7], [0, -9], [6, -7], [5, 2], [0, 7], [-5, 2]], '#ffd27a'); fill(g, [[-3, -4], [0, -5], [3, -4], [2.4, 1], [0, 3.6], [-2.4, 1]], '#fff6da'); } })), x + 11, y - tall - 4);
  if (on(buffs.hunt)) put(ctx, sprite('fang', scale, () => ({ box: [-10, -12, 10, 10], line: 1.2, cast: false, paint: (g) => { fill(g, [[-6, -7], [-1, -7], [-2, 5]], '#ff7a3c'); fill(g, [[1, -7], [6, -7], [2, 5]], '#ff7a3c'); } })), x + 11, y - tall - 4);
  ctx.globalAlpha = 1;
}

// ---- events: each lasts at most a second and a half -----------------------
// Four abilities that cannot be mistaken for each other. `t` 0..1.
const ABILITIES = [
  function redHour(ctx, x, y, t, still) { // the ground splits and the hour turns red
    const r = still ? 90 : 40 + 110 * ease(t);
    ctx.globalAlpha = 0.34 * (1 - t);
    blob(ctx, x, y, r * 1.2, r * 0.6, '#b3130c');
    ctx.globalAlpha = 1 - t * t;
    around(14, 0.2, 1, (_, __, a, i) => {
      const l = r * (i % 2 ? 1.25 : 0.85), w = 0.085;
      const spike = [[Math.cos(a - w) * r * 0.32, Math.sin(a - w) * r * 0.16], [Math.cos(a) * l, Math.sin(a) * l / 2], [Math.cos(a + w) * r * 0.32, Math.sin(a + w) * r * 0.16]].map(([p, q]) => [x + p, y + q]);
      edged(ctx, spike, i % 2 ? '#ff3a22' : '#1c0f0e', 2);
    });
    for (let i = 0; i < 7; i++) { const dx = (i - 3) * 17, h = (150 - Math.abs(i - 3) * 26) * (still ? 0.7 : Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.8)); taper(ctx, x + dx, y - 4, x + dx * 1.2, y - h, 11 * (1 - t), 1, i % 2 ? '#7c0d08' : '#ff4a2e'); }
    ctx.globalAlpha = 1;
  },
  function vow(ctx, x, y, t, still, range) { // a dome of lamplight, shields standing along its rim
    const r = range * (still ? 1 : ease(Math.min(1, t * 1.8))), a = t < 0.6 ? 1 : (1 - t) / 0.4;
    ctx.globalAlpha = 0.13 * a;
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI);
    ctx.ellipse(x, y, r, r * 0.72, 0, Math.PI, 0);
    ctx.fill();
    hoop(ctx, x, y, r, INK, 8, 0.6 * a);
    hoop(ctx, x, y, r, '#ffe2a0', 4.5, a);
    ctx.globalAlpha = a;
    around(12, still ? 0 : t * 0.5, r, (dx, dy) => {
      const k = 1.7 * Math.min(1, t * 4 + (still ? 1 : 0));
      edged(ctx, [[-9, -20], [0, -24], [9, -20], [8, -4], [0, 3], [-8, -4]].map(([p, q]) => [x + dx + p * k, y + dy + q * k]), '#ffe9b4', 2);
      limb(ctx, [[x + dx, y + dy - 19 * k], [x + dx, y + dy - 4 * k]], 3, '#d9962e');
    });
    for (let i = -2; i <= 2; i++) taper(ctx, x + i * 9, y - 10, x + i * 34, y - 190 * (1 - Math.abs(i) * 0.12), 5, 16, `rgba(255,226,150,${0.35 * a})`);
    ctx.globalAlpha = 1;
  },
  function hunt(ctx, x, y, t, still, range) { // a wolf made of smoke leaps out, claws tear the ring open
    const r = range * (still ? 1 : ease(t)), a = 1 - t ** 3;
    ctx.globalAlpha = a;
    around(9, 0.3, 1, (_, __, k) => {
      for (const d of [-0.07, 0, 0.07]) taper(ctx, x + Math.cos(k + d) * r * 0.5, y + Math.sin(k + d) * r * 0.25, x + Math.cos(k + d * 1.6) * r, y + Math.sin(k + d * 1.6) * r / 2, 9 * (1 - t) + 1, 1, d ? '#e2512e' : '#7c1c12');
    });
    const k = still ? 1.7 : 0.9 + ease(t) * 1.3, wy = y - 64 - (still ? 10 : 46 * ease(t));
    const at = (pts, m = 1) => pts.map(([p, q]) => [x + p * k * m, wy + q * k]);
    const half = [[0, -22], [9, -27], [16, -31], [27, -56], [31, -24], [36, -6], [47, 2], [37, 6], [45, 18], [32, 17], [34, 29], [20, 25], [15, 40], [9, 53], [0, 57]];
    const wolf = at([...half, ...half.slice(1, -1).reverse().map(([p, q]) => [-p, q])]);
    ctx.globalAlpha = a * 0.94;
    edged(ctx, wolf, '#33201d', 3);
    for (const m of [-1, 1]) {
      fill(ctx, at([[20, -32], [26, -47], [27, -26]], m), '#8e2a1c'); // ear
      fill(ctx, at([[4, -20], [16, -24], [28, -9], [33, 6], [19, 9], [12, 2], [7, 26], [3, 30]], m), '#5d3a30'); // brow and cheek
      fill(ctx, at([[6, 2], [22, -9], [19, 4], [11, 6]], m), INK);
      fill(ctx, at([[9, 2], [20, -6], [17, 3], [12, 4.4]], m), '#ffd15c');
      fill(ctx, at([[2, 39], [13, 34], [11, 41], [9, 53], [6, 41]], m), '#fff1d6');
      taper(ctx, ...at([[5, 28], [15, 22]], m).flat(), 2.4 * k, 0.6, INK);
    }
    fill(ctx, at([[-6, 24], [6, 24], [3, 31], [0, 33], [-3, 31]]), '#0f0b0c');
    ctx.strokeStyle = '#ff7a3c';
    ctx.lineWidth = 2;
    path(ctx, wolf);
    ctx.stroke();
    ctx.globalAlpha = 1;
  },
  function tongue(ctx, x, y, t, still, range) { // golden ribbons unwind from his mouth
    const a = 1 - t ** 3, grow = still ? 1 : ease(Math.min(1, t * 1.4));
    ctx.globalAlpha = 0.22 * a;
    blob(ctx, x, y, range * grow, range * grow / 2, '#7a3fc0');
    for (let i = 0; i < 5; i++) {
      const pts = [];
      for (let k = 0; k <= 60; k++) {
        const s = (k / 60) * grow, ang = i * 1.257 + s * 5 + (still ? 0 : t * 1.6), r = range * s;
        pts.push([x + Math.cos(ang) * r, y + Math.sin(ang) * r / 2 - 58 * (1 - s) - Math.sin(s * 9 + i) * 7]);
      }
      ctx.globalAlpha = a;
      limb(ctx, pts, 8, INK);
      limb(ctx, pts, 5, i % 2 ? '#b98a2c' : '#ffd766');
      limb(ctx, pts, 1.5, '#fff7d2');
    }
    crown(ctx, x, y - 112 - (still ? 0 : t * 26), 2.1);
    ctx.globalAlpha = 1;
  },
];
const crown = (ctx, x, y, k, c = '#ffd766') => edged(ctx, [[-13, 8], [-15, -7], [-7, 0], [0, -13], [7, 0], [15, -7], [13, 8]].map(([a, b]) => [x + a * k, y + b * k]), c, 2);

// Drawn over everyone. `ground` runs first and lies flat.
export function drawEvent(ctx, e, t, { house, still, scale, range, tall }) {
  const [x, y] = px(e);
  const seed = Math.round(e.x * 31 + e.y * 17);
  if (e.type === 'ability') return ABILITIES[house](ctx, x, y, t, still, range * 45.25);
  if (e.type === 'hit') {
    if (t > 0.16) return;
    const k = t / 0.16;
    if (tall) { spray(ctx, x + (seed % 40) - 20, y - tall * 0.25, k, 6, 26, ['#c8bca8', '#6d6458', '#ffd9a0'], seed, 3.4); return; }
    ctx.globalAlpha = 1 - k;
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + seed; taper(ctx, x + Math.cos(a) * 3, y - 24 + Math.sin(a) * 3, x + Math.cos(a) * (9 + k * 7), y - 24 + Math.sin(a) * (9 + k * 7), 4, 0.6, i % 2 ? '#fff6dc' : '#ffcf7a'); }
    ctx.globalAlpha = 1;
  } else if (e.type === 'razed' || e.type === 'eliminated') {
    const size = e.type === 'eliminated' ? 2.2 : 1;
    if (t < 0.5) hoop(ctx, x, y, 150 * size * ease(t * 2), '#d8ccb6', 7 * (1 - t * 2), 0.8);
    for (let i = 0; i < 16; i++) {
      const h = hash(seed, i), a = (h % 628) / 100, r = (20 + (h >> 8) % 60) * size * ease(t);
      ctx.globalAlpha = Math.min(1, 2.2 * (1 - t)) * 0.9;
      put(ctx, puff(i % 3, i % 3 ? 'dust' : 'dark', scale), x + Math.cos(a) * r, y + Math.sin(a) * r / 2 - t * (26 + (h >> 4) % 60) * size, (1.1 + t * 1.9) * size);
    }
    spray(ctx, x, y - 20, t, 26, 130 * size, ['#5a5148', '#8d877c', '#3b322b'], seed, 8, 110);
  } else if (e.type === 'converted') {
    const a = 1 - t ** 3;
    ctx.globalAlpha = a;
    for (let i = 0; i < 2; i++) {
      const pts = [];
      for (let k = 0; k <= 18; k++) { const s = k / 18, g = s * 11 + i * 3.14 + (still ? 0 : t * 5); pts.push([x + Math.cos(g) * 17, y - s * 56 + Math.sin(g) * 7]); }
      limb(ctx, pts, 5.4, INK);
      limb(ctx, pts, 3, i ? '#b26bff' : '#ffd766');
    }
    crown(ctx, x, y - 66 - (still ? 0 : ease(t) * 14), 1.05);
    ctx.globalAlpha = 1;
  } else if (e.type === 'recovered') {
    const c = house === 3 ? '170,100,255' : '255,220,140', a = 1 - t;
    ctx.globalAlpha = a;
    for (const [k, w] of [[0.16, 1], [0.24, 0.55], [0.4, 0.2]]) taper(ctx, x, y, x, y - 120 * (1 - w * 0.2), 30 * a * w, 3 * w, `rgba(${c},${k})`);
    ctx.globalAlpha = 1;
    hoop(ctx, x, y, 14 + 34 * (still ? 0.6 : ease(t)), `rgb(${c})`, 4 * a, a);
    if (e.unit === 'hollowed') { ctx.globalAlpha = a; skull(ctx, x, y - 62 - t * 26, 1.7); ctx.globalAlpha = 1; }
  } else if (e.type === 'down') {
    hoop(ctx, x, y, 20 + 90 * (still ? 0.5 : ease(t)), '#e8382f', 7 * (1 - t), 1 - t);
    for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.7 * (1 - t); put(ctx, puff(i % 3, 'dust', scale), x + Math.cos(i) * 46 * ease(t), y + Math.sin(i) * 20 * ease(t), 0.7 + t); }
    ctx.globalAlpha = 1;
  } else if (e.type === 'allied') { // drums, and everybody out of doors
    for (let i = 0; i < 3; i++) { const k = still ? 0.6 + i * 0.15 : t * 1.5 - i * 0.2; if (k > 0 && k < 1) hoop(ctx, x, y, 40 + 130 * ease(k), i % 2 ? BONE : colourOf(house), 6 * (1 - k), 1 - k); }
    spray(ctx, x, y - 50, t, 18, 90, [colourOf(house), BONE, '#ffb347'], seed, 4, 90);
  } else if (e.type === 'sheltered' && t < 0.4) hoop(ctx, x, y, 24 * (1 - t * 2.5) + 4, '#ffd27a', 2.6, 1 - t * 2.5);
  else if (e.type === 'trained' && t < 0.5) hoop(ctx, x, y, 10 + 30 * t * 2, BONE, 3 * (1 - t * 2), 1 - t * 2);
}

// Faint on the ground, always: how far a Halo Spire guards its friends, or a Dread Totem unnerves its foes.
export function drawAura(ctx, type, x, y, r, now) {
  const kind = type === 'halo', c = kind ? '#ffdc8c' : '#a56be0';
  ctx.globalAlpha = kind ? 0.06 : 0.055;
  blob(ctx, x, y, r, r / 2, c);
  hoop(ctx, x, y, r, c, 1.6, 0.32);
  ctx.globalAlpha = 0.5;
  around(16, now / (kind ? 30000 : -30000), r, (dx, dy, a) => { // small flames standing on the rim, or teeth pointing in
    const u = x + dx, v = y + dy;
    fill(ctx, kind ? [[u - 3, v], [u, v - 9], [u + 3, v], [u, v + 2]] : [[u - Math.sin(a) * 5, v + Math.cos(a) * 2.5], [u - Math.cos(a) * 16, v - Math.sin(a) * 8], [u + Math.sin(a) * 5, v - Math.cos(a) * 2.5]], c);
  });
  ctx.globalAlpha = 1;
}

// The slow ring that rolls out from a tolling bell, or a totem's dread.
export function drawToll(ctx, x, y, t, reach, still, [first, rest] = ['#ffe2a0', '#aebdd0']) {
  for (let i = 0; i < 3; i++) {
    const k = still ? 1 - i * 0.2 : t * 1.35 - i * 0.16;
    if (k <= 0 || k > 1) continue;
    const a = (1 - (still ? t : k)) * 0.85;
    hoop(ctx, x, y, reach * ease(k), INK, 7 - i, a * 0.6);
    hoop(ctx, x, y, reach * ease(k), i ? rest : first, 3.6 - i * 0.7, a);
  }
}

