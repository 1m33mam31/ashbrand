import { makeRng } from '../sim/map.js';
import { INK, blob, cached, fill, hash, ink, limb, mix, newCanvas, outOfTime, has, outline, pale, soil, sprite } from './art.js';

// Ground is painted in "world pixels": wx = (x-y)*32, wy = (x+y)*16.
export const CHUNK = 512;
const TONE = 8; // world pixels per pixel of the big tone painting
const LEFT = -4608, TOP = -512, WIDE = 9216, HIGH = 5120; // whole chunks, with room for fog all round
export const VOID = '#2b292a'; // the ash-fog beyond the edge of the map

function noise(x, y, salt) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const n = (a, b) => (hash(ix + a, iy + b, salt) & 0xffff) / 0xffff;
  const top = n(0, 0) + (n(1, 0) - n(0, 0)) * u, low = n(0, 1) + (n(1, 1) - n(0, 1)) * u;
  return top + (low - top) * v;
}
const cloud = (x, y, salt) => noise(x, y, salt) * 0.55 + noise(x * 2.1, y * 2.1, salt + 1) * 0.3 + noise(x * 4.3, y * 4.3, salt + 2) * 0.15;
const ramp = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));

const grassAt = (x, y) => ramp(0.5, 0.68, cloud(x / 11, y / 11, 40));
const earthAt = (x, y) => ramp(0.5, 0.7, cloud(x / 15 + 7, y / 15, 60));
function roadAt(x, y, size) { // old roads run from every start to the centre
  const last = size - 1;
  const wander = (noise(x / 5, y / 5, 80) - 0.5) * 1.1;
  const d = Math.min(Math.abs(x - y + wander), Math.abs(x + y - last + wander));
  const from = Math.max(Math.abs(x - last / 2), Math.abs(y - last / 2));
  const middle = Math.hypot(x - last / 2, y - last / 2);
  return Math.max(from < 42 ? 1 - ramp(0.8, 2.1, d) : 0, 1 - ramp(4.2, 5.6, middle));
}

const C = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const ASH0 = C('#605c59'), ASH1 = C('#aca79e'), EARTH = C('#665648'), GRASS = C('#86805e'), DRIFT = C('#c5bfb1'), ROAD = C('#a08e76');

function paintTone(map) {
  const w = WIDE / TONE, h = HIGH / TONE;
  const tone = newCanvas(w, h), edge = newCanvas(w, h);
  const a = tone.getContext('2d'), b = edge.getContext('2d');
  const ia = a.createImageData(w, h), ib = b.createImageData(w, h);
  const add = (p, q, t) => { for (let i = 0; i < 3; i++) p[i] += (q[i] - p[i]) * t; };
  for (let py = 0, o = 0; py < h; py++) for (let px = 0; px < w; px++, o += 4) {
    const wx = (LEFT + (px + 0.5) * TONE) / 32, wy = (TOP + (py + 0.5) * TONE) / 16;
    const x = (wx + wy) / 2, y = (wy - wx) / 2;
    const inside = Math.min(x, y, map.size - 1 - x, map.size - 1 - y) + 0.5;
    ib.data[o] = 43; ib.data[o + 1] = 41; ib.data[o + 2] = 42;
    if (inside < -4) { ib.data[o + 3] = 255; continue; }
    const p = [...ASH0];
    add(p, ASH1, ramp(0.24, 0.76, cloud(x / 9, y / 9, 1) * 0.7 + cloud(x / 26, y / 26, 9) * 0.3));
    add(p, EARTH, earthAt(x, y) * 0.75);
    add(p, GRASS, grassAt(x, y) * 0.5);
    add(p, DRIFT, ramp(0.55, 0.8, cloud(x / 4 + y / 9, y / 3.4, 20)) * 0.55);
    let near = 99;
    for (const s of map.starts) near = Math.min(near, Math.hypot(x - s.x, y - s.y));
    add(p, EARTH, (1 - ramp(3, 7.5, near + noise(x, y, 33) * 2)) * 0.6);
    add(p, ROAD, roadAt(x, y, map.size) * 0.55);
    const grit = 0.93 + noise(x * 2.4, y * 2.4, 90) * 0.14;
    for (let i = 0; i < 3; i++) ia.data[o + i] = p[i] * grit;
    ia.data[o + 3] = 255;
    ib.data[o + 3] = 255 * (1 - ramp(-0.4, 5.5, inside + (cloud(x / 3, y / 3, 70) - 0.5) * 5));
  }
  a.putImageData(ia, 0, 0);
  b.putImageData(ib, 0, 0);
  return { img: tone, edge };
}

// A repeating sheet of fine grain and short brush strokes.
function grain(scale, size, salt) {
  return cached(`grain${salt}@${scale}`, () => {
    const img = newCanvas(size * scale, size * scale);
    const g = img.getContext('2d');
    const rng = makeRng(salt);
    g.scale(scale, scale);
    g.lineCap = 'round';
    for (let i = 0; i < size * size / 42; i++) {
      const x = rng() * size, y = rng() * size;
      g.globalAlpha = 0.05 + rng() * 0.16;
      g.fillStyle = rng() < 0.55 ? INK : '#fff3dc';
      g.fillRect(x, y, 0.8 + rng() * 2.4, 0.6 + rng() * 0.8);
    }
    for (let i = 0; i < size * size / 900; i++) {
      const x = rng() * size, y = rng() * size, l = 5 + rng() * 14;
      g.globalAlpha = 0.05 + rng() * 0.1;
      g.lineWidth = 0.7 + rng() * 1.6;
      g.strokeStyle = rng() < 0.6 ? INK : '#fff3dc';
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + l / 2, y + (rng() - 0.5) * 5, x + l, y + (rng() - 0.5) * 6);
      g.stroke();
    }
    return { img };
  }).img;
}

// ---- things lying on the ground ----------------------------------------
const between = (rng, a, b) => a + (b - a) * rng();
const LITTER = {
  tuft: [[-16, -18, 18, 5], 14, (g, rng) => {
    const c = ['#a59b74', '#8f8765', '#b8ae8c'][Math.floor(rng() * 3)];
    const n = 4 + Math.floor(rng() * 12), wide = between(rng, 3, 9), high = between(rng, 6, 14), wind = between(rng, -1, 6);
    for (let i = 0; i < n; i++) {
      const x = between(rng, -wide, wide), l = high * between(rng, 0.5, 1), b = x * between(rng, 0.2, 0.7) + wind * between(rng, 0.4, 1);
      limb(g, [[x, 0], [x + b * 0.4, -l * 0.6], [x + b, -l]], 1.8, '#5f583f');
      limb(g, [[x, 0], [x + b * 0.4, -l * 0.6], [x + b, -l]], 1, i % 3 ? c : pale(c, 0.3));
    }
  }],
  scorch: [[-80, -40, 80, 40], 3, (g, rng) => {
    for (let i = 0; i < 4; i++) soil(g, between(rng, -24, 24), between(rng, -9, 9), between(rng, 40, 56), 0.1);
  }],
  crack: [[-64, -34, 64, 34], 9, (g, rng) => {
    const run = (x, y, a, n, w) => {
      for (let i = 0; i < n; i++) {
        const l = between(rng, 6, 13);
        const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l * 0.5;
        limb(g, [[x, y + 1], [nx, ny + 1]], w * 0.7, 'rgba(255,243,220,0.18)');
        limb(g, [[x, y], [nx, ny]], w, 'rgba(24,19,15,0.4)');
        if (rng() < 0.4 && w > 0.9) run(nx, ny, a + (rng() < 0.5 ? -1 : 1), 2, w * 0.55);
        [x, y] = [nx, ny];
        a += between(rng, -0.7, 0.7);
        w *= 0.86;
      }
    };
    const a = rng() * 3;
    run(0, 0, a, 6, 2);
    run(0, 0, a + 2.1, 5, 1.8);
    run(0, 0, a + 4.2, 5, 1.6);
  }],
  stones: [[-20, -14, 20, 10], 6, (g, rng) => {
    const n = 2 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      const x = between(rng, -13, 13), y = between(rng, -5, 5), s = between(rng, 2, i ? 4 : 7);
      blob(g, x + s * 0.7, y + s * 0.35, s * 1.15, s * 0.5, 'rgba(13,11,16,0.35)');
      const pts = [[x - s, y], [x - s * 0.5, y - s * 0.8], [x + s * 0.4, y - s * 0.85], [x + s, y - s * 0.1], [x + s * 0.5, y + s * 0.4], [x - s * 0.6, y + s * 0.4]];
      fill(g, pts, '#a59e90');
      fill(g, [[x + s * 0.4, y - s * 0.85], [x + s, y - s * 0.1], [x + s * 0.5, y + s * 0.4], [x + s * 0.1, y]], '#59544d');
      outline(g, pts, rng, 0.8, '#45403a');
    }
  }],
  drift: [[-70, -24, 70, 24], 4, (g, rng) => { // wind lines in the ash
    g.globalAlpha = 0.28;
    for (let i = 0; i < 5; i++) {
      const x = between(rng, -40, 0), y = between(rng, -9, 9);
      g.strokeStyle = '#efe9dc';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 17, y - 5, x + between(rng, 28, 42), y - 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }],
  slab: [[-20, -11, 20, 12], 6, (g, rng) => { // paving left from the old road
    const w = between(rng, 9, 15), h = w * between(rng, 0.42, 0.52), k = between(rng, -3, 3);
    const pts = [[-w, k * 0.3], [k, -h], [w, -k * 0.2], [w * 0.2 + k, h]];
    fill(g, pts.map(([x, y]) => [x + 0.6, y + 2]), 'rgba(20,16,13,0.6)');
    fill(g, pts, mix('#a0967f', '#c0b6a0', rng()));
    fill(g, [pts[2], pts[3], [w * 0.2 + k, h - 2], [w - 2, -k * 0.2 - 1]], '#5d554a');
    outline(g, pts, rng, 0.65);
  }],
  bones: [[-18, -16, 18, 8], 3, (g, rng) => {
    for (let i = 0; i < 5; i++) {
      const x = -9 + i * 3.6;
      g.strokeStyle = INK; g.lineWidth = 2.6;
      for (const [c, lw] of [[INK, 2.8], ['#d8cdb2', 1.4]]) {
        g.strokeStyle = c; g.lineWidth = lw;
        g.beginPath(); g.moveTo(x, 2); g.quadraticCurveTo(x - 2, -8 - rng(), x + 4, -7); g.stroke();
      }
    }
    limb(g, [[-12, 2], [9, 1]], 3, INK); limb(g, [[-12, 2], [9, 1]], 1.6, '#d8cdb2');
    blob(g, 13, 0, 4.4, 3.8, INK); blob(g, 13, 0, 3.4, 2.9, '#e0d6bc'); blob(g, 14, 0.4, 1, 1.1, INK);
  }],
  grave: [[-14, -34, 16, 8], 3, (g, rng) => { // a sword left standing over a burial
    blob(g, 9, 4, 15, 3, 'rgba(13,11,16,0.35)', 0.2);
    blob(g, 0, 2, 11, 4.4, '#4c4238'); blob(g, -1, 1, 9, 3, '#6d6153');
    g.save(); g.rotate(between(rng, -0.25, 0.25));
    limb(g, [[0, 1], [0, -20]], 4.6, INK); limb(g, [[0, 1], [0, -20]], 2.6, '#a7a49c');
    limb(g, [[-6, -20], [6, -20]], 4, INK); limb(g, [[-5.6, -20], [5.6, -20]], 1.8, '#77695a');
    limb(g, [[0, -21], [0, -28]], 3.6, INK); limb(g, [[0, -21], [0, -27.5]], 1.8, '#6b5a48');
    g.restore();
  }],
  scrub: [[-18, -20, 18, 6], 4, (g, rng) => {
    for (let i = 0; i < 9; i++) {
      const x = between(rng, -13, 13), y = between(rng, -16, -6);
      limb(g, [[0, 0], [x * 0.5, y * 0.7], [x, y]], 1.9, '#2b241e');
      limb(g, [[x * 0.5, y * 0.7], [x * 0.9 + 3, y - 1]], 1, '#2b241e');
      limb(g, [[0, 0], [x * 0.5, y * 0.7], [x, y]], 0.8, '#81705d');
    }
  }],
};
function litter(g, kind, n, scale, x, y, flip) {
  const [box, variants, paint] = LITTER[kind];
  const v = n % variants;
  const s = sprite(`g-${kind}${v}`, scale, () => ({ box, seed: 900 + v * 31, line: 0, rim: 0, cast: false, paint }));
  if (!flip) return g.drawImage(s.img, x + s.l, y + s.t, s.w, s.h);
  g.save();
  g.translate(x, y);
  g.scale(-1, 1);
  g.drawImage(s.img, s.l, s.t, s.w, s.h);
  g.restore();
}

const CELL = 64;
function paintChunk(map, tone, cx, cy, scale) {
  const img = newCanvas(CHUNK * scale, CHUNK * scale);
  const g = img.getContext('2d', { alpha: false }); // opaque, so it is copied instead of blended
  const wx = cx * CHUNK, wy = cy * CHUNK;
  g.setTransform(scale, 0, 0, scale, -wx * scale, -wy * scale);
  g.imageSmoothingQuality = 'high';
  g.drawImage(tone.img, LEFT, TOP, WIDE, HIGH);
  for (const [size, salt] of [[384, 5], [292, 6]]) {
    const p = g.createPattern(grain(scale, size, salt), 'repeat');
    p.setTransform(new DOMMatrix().scale(1 / scale));
    g.fillStyle = p;
    g.fillRect(wx, wy, CHUNK, CHUNK);
  }
  // Every cell scatters its own litter, so neighbouring chunks agree where it crosses the seam.
  const late = [];
  for (let j = Math.floor(wy / CELL) - 1; j <= (wy + CHUNK) / CELL + 1; j++) {
    for (let i = Math.floor(wx / CELL) - 2; i <= (wx + CHUNK) / CELL + 1; i++) {
      const rng = makeRng(hash(i, j, 77));
      const put = (kind, list = late) => {
        const px = (i + rng()) * CELL, py = (j + rng()) * CELL;
        const x = (px / 32 + py / 16) / 2, y = (py / 16 - px / 32) / 2;
        const n = Math.floor(rng() * 97), flip = rng() < 0.5;
        if (x > 0 && y > 0 && x < map.size - 1 && y < map.size - 1) list.push({ kind, px, py, x, y, n, flip });
        return list;
      };
      const flat = (kind) => { for (const d of put(kind, [])) litter(g, kind, d.n, scale, d.px, d.py, d.flip); };
      const mx = ((i + 0.5) * CELL) / 32, my = ((j + 0.5) * CELL) / 16;
      const x = (mx + my) / 2, y = (my - mx) / 2;
      const road = roadAt(x, y, map.size);
      const dry = ramp(0.5, 0.66, noise(x / 6, y / 6, 120)) * (1 - road); // cracks and stones gather in their own places
      const rocky = ramp(0.52, 0.7, noise(x / 5, y / 5, 130));
      if (rng() < 0.1) flat('scorch');
      if (rng() < 0.12) flat('drift');
      for (let k = 0; k < dry * 2; k++) if (rng() < 0.55) flat('crack');
      for (let k = 0; k < road * 13; k++) for (const d of put('slab', [])) if (roadAt(d.x, d.y, map.size) > 0.6) litter(g, 'slab', d.n, scale, d.px, d.py, d.flip);
      const lush = grassAt(x, y);
      for (let k = 0; k < lush * lush * 6 * (1 - road) + 0.12; k++) if (rng() < 0.75) put('tuft');
      for (let k = 0; k < rocky * 2; k++) put('stones');
      if (rng() < 0.1) put('stones');
      if (rng() < 0.05) put('scrub');
      if (rng() < 0.012) put('bones');
      if (rng() < 0.014 + road * 0.03) put('grave');
    }
  }
  late.sort((a, b) => a.py - b.py);
  for (const d of late) litter(g, d.kind, d.n, scale, d.px, d.py, d.flip);
  g.drawImage(tone.edge, LEFT, TOP, WIDE, HIGH);
  return { img };
}

const tones = new WeakMap();
let serial = 0;
export function toneOf(map) {
  let t = tones.get(map);
  if (!t) tones.set(map, t = { ...paintTone(map), id: ++serial });
  return t;
}

// Lays the painted land under a minimap whose corners are the corners of the map.
export function drawTone(g, map, w, h) {
  const kx = w / (map.size * 64), ky = h / (map.size * 32);
  g.drawImage(toneOf(map).img, (LEFT + map.size * 32) * kx, (TOP + 16) * ky, WIDE * kx, HIGH * ky);
}

// Whether any of a piece of land has ever been seen.
function known(sight, size, x0, y0, side) {
  for (let wy = y0 - 32; wy <= y0 + side + 32; wy += 24) for (let wx = x0 - 32; wx <= x0 + side + 32; wx += 48) {
    const x = Math.round((wx / 32 + wy / 16) / 2), y = Math.round((wy / 16 - wx / 32) / 2);
    if (x >= 0 && y >= 0 && x < size && y < size && sight[y * size + x]) return true;
  }
  return false;
}

export function drawGround(ctx, map, view, scale, sight, zoom) {
  // Only the fog needs a flat backdrop; over solid ground it would be painted twice.
  const out = [[view.l, view.t], [view.r, view.t], [view.r, view.b], [view.l, view.b]].some(([x, y]) => Math.abs(x) / 32 + Math.abs(y / 16 - map.size) > map.size);
  if (out) {
    ctx.fillStyle = VOID;
    ctx.fillRect(view.l - 1, view.t - 1, view.r - view.l + 2, view.b - view.t + 2);
  }
  const tone = toneOf(map);
  // By zoom, not by how fine the screen is: at double size the explored land would not fit in the cache and be painted over and over.
  const s = zoom > 1 ? 2 : scale > 0.5 ? 1 : 0.5;
  const x0 = Math.max(Math.floor(view.l / CHUNK), Math.floor(LEFT / CHUNK)), x1 = Math.min(Math.floor(view.r / CHUNK), Math.floor((LEFT + WIDE) / CHUNK));
  const y0 = Math.max(Math.floor(view.t / CHUNK), Math.floor(TOP / CHUNK)), y1 = Math.min(Math.floor(view.b / CHUNK), Math.floor((TOP + HIGH) / CHUNK));
  let whole = true, ahead = null;
  for (let cy = y0 - 1; cy <= y1 + 1; cy++) for (let cx = x0 - 1; cx <= x1 + 1; cx++) {
    const x = cx * CHUNK, y = cy * CHUNK;
    // the map is a diamond: skip chunks wholly in the dark
    const half = map.size * 16;
    const dx = Math.max(0, x, -(x + CHUNK)) / 2, dy = Math.max(0, y - half, half - (y + CHUNK));
    if (dx + dy > half + 70) continue;
    if (sight && !known(sight, map.size, x, y, CHUNK)) {
      ctx.fillStyle = '#0f0d0f';
      if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) ctx.fillRect(x, y, CHUNK + 1, CHUNK + 1);
      continue;
    }
    const key = `ground${tone.id}/${cx}/${cy}@${s}`;
    if (cx < x0 || cx > x1 || cy < y0 || cy > y1) { // just off screen: painted in advance, see below
      if (!has(key)) ahead ??= { key, cx, cy };
      continue;
    }
    let img;
    if (has(key) || !outOfTime()) img = cached(key, () => paintChunk(map, tone, cx, cy, s)).img;
    else { // borrow another size until there is time to paint this one
      const other = [1, 2, 0.5].map((o) => `ground${tone.id}/${cx}/${cy}@${o}`).find(has);
      if (other) img = cached(other).img;
    }
    // A hair of overlap hides the seams, but pixel-for-pixel copies are far cheaper and have none.
    const side = Number.isInteger(CHUNK * scale) ? CHUNK : CHUNK + 0.4;
    if (img) ctx.drawImage(img, x, y, side, side);
    else {
      whole = false;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, CHUNK + 1, CHUNK + 1);
      ctx.clip();
      ctx.drawImage(tone.img, LEFT, TOP, WIDE, HIGH);
      ctx.drawImage(tone.edge, LEFT, TOP, WIDE, HIGH);
      ctx.restore();
    }
  }
  if (ahead && whole && !outOfTime()) cached(ahead.key, () => paintChunk(map, tone, ahead.cx, ahead.cy, s));
}

// Banks of ash-fog rolling slowly beyond, and a little over, the edge of the map.
// Returns whether any was in view.
export function drawFog(ctx, map, view, now) {
  let any = false;
  const { img } = cached('fog', () => {
    const c = newCanvas(240, 112);
    const g = c.getContext('2d');
    const pixels = g.createImageData(c.width, c.height);
    for (let y = 0, o = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, o += 4) {
      const far = Math.hypot(x / c.width - 0.5, y / c.height - 0.5) * 2;
      const thick = ramp(0.25, 0.8, cloud(x / 48, y / 20, 140)) * (1 - ramp(0.25, 1, far));
      pixels.data.set([128, 121, 116, 150 * thick], o);
    }
    g.putImageData(pixels, 0, 0);
    return { img: c };
  });
  const stepX = 560, stepY = 270, w = 1080, h = 500;
  for (let j = Math.floor((view.t - h) / stepY); j <= (view.b + h) / stepY; j++) for (let i = Math.floor((view.l - w) / stepX); i <= (view.r + w) / stepX; i++) {
    const n = hash(i, j, 8) % 628 / 100;
    const x = (i + (j & 1) / 2) * stepX, y = j * stepY;
    const outside = Math.abs(x) / 32 + Math.abs(y / 16 - map.size) - map.size;
    if (outside < 3) continue;
    const px = x + Math.sin(now / 9000 + n) * 130 - w / 2, py = y + Math.cos(now / 13000 + n) * 40 - h / 2;
    if (px > view.r || px + w < view.l || py > view.b || py + h < view.t) continue;
    ctx.drawImage(img, px, py, w, h);
    any = true;
  }
  return any;
}
