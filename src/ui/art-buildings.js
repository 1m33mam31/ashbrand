import { BUILDINGS } from '../sim/data.js';
import { makeRng } from '../sim/map.js';
import {
  INK, banner, blob, dark, fill, glow, ink, iso, limb, mix, outline, pale, plain, planks, soil, solids, sprite, stone, timber,
} from './art.js';

const STONE = '#8d877c';
const SLATE = '#4a4a52';
const WOOD = '#7d6750';

// What can be clicked, as seen on screen, relative to the footprint's centre.
export const OUTLINES = {
  keep: [[-126, 0], [-126, -92], [-104, -142], [-82, -96], [-36, -112], [-42, -146], [0, -230], [26, -186], [44, -232], [62, -172], [84, -92], [126, -86], [126, 4], [22, 66], [-22, 66]],
  house: [[-62, 0], [-58, -34], [-16, -76], [24, -84], [54, -36], [60, 2], [0, 32]],
  farm: [[-96, 0], [0, -48], [96, 0], [0, 48]],
};
const TOP = { keep: 233, house: 84, farm: 20 };
export const buildingHeight = (type) => TOP[type];
export const STAGES = 10;
export const VARIANTS = { keep: 1, house: 3, farm: 1 };
// Where the waving flag and the smoke go, in pixels from the footprint's centre.
export const FLAGS = { keep: [0, -223] };
export const CHIMNEYS = { keep: [[99, -84]], house: [[10, -92], [28, -80], [10, -92]] };

function slit(c, x, y, w = 4, h = 11) {
  c.fillStyle = INK;
  c.fillRect(x - w / 2 - 1.2, y - h - 1.2, w + 2.4, h + 2.4);
  const f = c.createLinearGradient(0, y - h, 0, y);
  f.addColorStop(0, '#f6b04e');
  f.addColorStop(1, '#a8431b');
  c.fillStyle = f;
  c.fillRect(x - w / 2, y - h, w, h);
}

function keep(p, empire) {
  const { g, rng } = p;
  const low = dark(STONE, 0.14);
  p.box(-1.95, -1.95, 1.95, 1.95, 0, 6, stone, dark(STONE, 0.35));
  p.tube(-1.55, -1.55, 0.42, 6, 74, low);
  p.box(-1.72, -1.72, 1.72, 1.72, 6, 40, stone, low, '#5b564e');
  p.teeth(-1.72, -1.72, 1.72, 1.72, 46, low, 11, 0.15, 9);

  // great hall leaning against the tower
  p.box(0.35, -1.25, 1.3, 1.05, 46, 26, stone, STONE);
  p.dark(1.3, 1.05, 46, 2.3, 26, (c) => { slit(c, 16, -8, 5, 11); slit(c, 40, -8, 5, 11); slit(c, 64, -8, 5, 11); });
  p.gable(0.2, -1.35, 1.42, 1.15, 72, 34, SLATE, STONE);

  // the tower itself, narrowing in steps
  p.box(-1.15, -1.15, 0.45, 0.45, 46, 66, stone, STONE);
  p.lit(-1.15, 0.45, 46, 1.6, 66, (c, w) => {
    slit(c, w * 0.17, -34, 4, 13);
    slit(c, w * 0.83, -34, 4, 13);
    ink(c, [[w * 0.9, -66], [w * 0.84, -54], [w * 0.92, -48], [w * 0.8, -28]], rng, 1.3);
    if (p.limit > 112) banner(c, empire, w / 2, -58, 21, 46, rng);
  });
  p.dark(0.45, 0.45, 72, 1.6, 40, (c, w) => { slit(c, w * 0.3, -18, 4, 13); slit(c, w * 0.72, -18, 4, 13); });
  p.box(-1.25, -1.25, 0.55, 0.55, 112, 11, stone, dark(STONE, 0.2));
  if (!p.shadow && p.limit > 112) {
    for (let i = 0; i < 7; i++) {
      const a = iso(-1.2 + i * 0.28, 0.55, 112), b = iso(0.55, 0.5 - i * 0.28, 112);
      fill(g, [a, [a[0] + 5, a[1] + 2.5], [a[0] + 3, a[1] + 9]], INK);
      fill(g, [b, [b[0] + 5, b[1] - 2.5], [b[0] + 2, b[1] + 6]], INK);
    }
  }
  p.teeth(-1.25, -1.25, 0.55, 0.55, 123, STONE, 6, 0.17, 9);
  p.box(-0.95, -0.95, 0.25, 0.25, 123, 20, stone, STONE);
  p.lit(-0.95, 0.25, 123, 1.2, 20, (c, w) => slit(c, w * 0.5, -5, 5, 10));
  p.hip(-1.08, -1.08, 0.38, 0.38, 143, 70, SLATE);
  // slim stair turret
  p.tube(0.55, -0.85, 0.24, 72, 92, STONE);
  p.cone(0.55, -0.85, 0.33, 164, 50, SLATE);

  // corner towers: one roofed, one broken with a watch fire, one squat in front
  p.tube(-1.55, 1.55, 0.45, 0, 78, STONE, false);
  p.tube(-1.55, 1.55, 0.52, 78, 12, dark(STONE, 0.15));
  p.cone(-1.55, 1.55, 0.56, 90, 48, SLATE);
  p.tube(1.55, -1.55, 0.45, 0, 74, STONE);
  p.crown(1.55, -1.55, 0.42, 74, STONE, 11, 8);
  if (!p.shadow && p.limit > 60) {
    const [x, y] = iso(-1.55, 1.55, 60);
    slit(g, x - 5, y + 9, 3.6, 11);
    const [u, v] = iso(1.55, -1.55, 52);
    slit(g, u - 5, v + 9, 3.6, 11);
  }
  p.tube(1.55, 1.55, 0.5, 0, 50, STONE);
  p.crown(1.55, 1.55, 0.46, 50, STONE, 9, 9);

  // gatehouse on the lit side
  p.box(-0.6, 1.55, 0.6, 2, 0, 58, stone, pale(STONE, 0.07));
  p.teeth(-0.6, 1.55, 0.6, 2, 58, STONE, 4, 0.16, 9);
  p.lit(-0.6, 2, 0, 1.2, 58, (c, w) => {
    const arch = (r, h, colour) => {
      c.fillStyle = colour;
      c.beginPath();
      c.moveTo(w / 2 - r, 0);
      c.lineTo(w / 2 - r, -h);
      c.quadraticCurveTo(w / 2 - r, -h - r * 0.9, w / 2, -h - r * 1.35);
      c.quadraticCurveTo(w / 2 + r, -h - r * 0.9, w / 2 + r, -h);
      c.lineTo(w / 2 + r, 0);
      c.fill();
    };
    arch(14.5, 17, INK);
    arch(13, 17, pale(STONE, 0.25));
    arch(10.6, 16, INK);
    const f = c.createLinearGradient(0, -30, 0, 0);
    f.addColorStop(0, '#3a1c10');
    f.addColorStop(1, '#c0682c');
    arch(9.6, 15.5, f);
    for (let x = w / 2 - 8; x < w / 2 + 10; x += 3.6) ink(c, [[x, -30], [x, -7]], rng, 1.5);
    for (let y = -11; y > -30; y -= 5) ink(c, [[w / 2 - 10, y], [w / 2 + 10, y]], rng, 1.2);
  });
  if (!p.shadow && p.limit > 58) {
    const [x, y] = iso(0, 2, 54);
    banner(g, empire, x, y - 2, 12, 17, rng);
    const [u, v] = iso(1.72, 0.1, 45);
    g.save();
    g.transform(1, -0.5, 0, 1, u, v);
    banner(g, empire, 0, 0, 19, 36, rng);
    g.restore();
    const [s, t] = iso(-1.72, 1.72, 0);
    g.save();
    g.transform(1, 0.5, 0, 1, s + 42, t + 21 - 44);
    banner(g, empire, 0, 0, 13, 28, rng);
    g.restore();
  }
}

function house(p, empire, variant) {
  const { g, rng } = p;
  const roof = ['#6b5a48', '#565057', '#75644a'][variant];
  const wall = ['#b5a78c', '#a39a88', '#ab9a7a'][variant];
  p.box(-0.82, -0.7, 0.78, 0.7, 0, 5, stone, dark(STONE, 0.2));
  const tall = variant === 1 ? 32 : 24;
  if (variant !== 1) p.box(-0.32, -0.62, -0.08, -0.38, 5, 76, stone, dark(STONE, 0.12));
  p.box(-0.76, -0.62, 0.72, 0.62, 5, tall, timber, wall);
  p.lit(-0.76, 0.62, 5, 1.48, tall, (c, w) => {
    c.fillStyle = INK;
    c.fillRect(w * 0.6 - 1.5, -19, 13, 19);
    c.fillStyle = '#5a4634';
    c.fillRect(w * 0.6, -17.5, 10, 17.5);
    for (let i = 1; i < 4; i++) ink(c, [[w * 0.6 + i * 2.5, 0], [w * 0.6 + i * 2.5, -17]], rng, 0.7);
    slit(c, w * 0.25, -8, 8, 8);
    ink(c, [[w * 0.25, -8], [w * 0.25, -16]], rng, 1.2);
    if (variant === 1) slit(c, w * 0.45, -22, 6, 6);
  });
  p.dark(0.72, 0.62, 5, 1.24, tall, (c, w) => { slit(c, w * 0.55, -9, 7, 8); ink(c, [[w * 0.55, -9], [w * 0.55, -17]], rng, 1.1); });
  p.gable(-0.92, -0.86, 0.9, 0.86, 5 + tall, variant === 1 ? 40 : 42, roof, wall, variant === 2 ? 6 : 3);
  if (variant === 1) p.box(0.42, -0.45, 0.66, -0.2, 40, 42, stone, dark(STONE, 0.12));
  if (p.shadow || p.limit < TOP.house) return;
  if (variant !== 1) { // repaired patch of roof
    const [x, y] = iso(0.25, 0.45, 42);
    fill(g, [[x, y], [x + 15, y + 7], [x + 11, y - 3], [x - 3, y - 10]], '#8b7658');
    outline(g, [[x, y], [x + 15, y + 7], [x + 11, y - 3], [x - 3, y - 10]], rng, 0.9);
  }
  const [bx, by] = iso(-0.76, 0.62, 30);
  g.save();
  g.transform(1, 0.5, 0, 1, bx + 26, by + 13 - (tall - 24));
  banner(g, empire, 0, 0, 9.5, 17, rng);
  g.restore();
  // firewood and a barrel by the dark wall
  for (let i = 0; i < 6; i++) {
    const [x, y] = iso(0.86, 0.42 - (i % 3) * 0.16 - (i > 2 ? 0.08 : 0), i > 2 ? 6 : 1);
    blob(g, x, y - 2, 3.4, 3.2, INK);
    blob(g, x, y - 2, 2.4, 2.2, '#a58a66');
  }
}

function field(g, rng, grown) {
  const edge = [iso(-1.45, -1.45), iso(1.45, -1.45), iso(1.45, 1.45), iso(-1.45, 1.45)];
  fill(g, edge, '#5b4a3a');
  g.save();
  g.beginPath();
  edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.clip();
  const rows = 11;
  for (let i = 0; i < rows; i++) {
    const y = -1.4 + (i * 2.8) / (rows - 1);
    ink(g, [iso(-1.5, y + 0.07), iso(1.5, y + 0.07)], rng, 3.2, '#3a2e25', 0.8);
    ink(g, [iso(-1.5, y - 0.05), iso(1.5, y - 0.05)], rng, 1.8, '#80694f', 0.8);
  }
  g.restore();
  if (grown <= 0) return;
  for (let i = 0; i < rows; i++) {
    const y = -1.3 + (i * 2.6) / (rows - 1);
    if (i === 3 || i === 7) continue; // walking strips
    for (let x = -1.38; x < 1.38; x += 0.052) {
      if (rng() > grown * 0.97) continue;
      const [sx, sy] = iso(x, y + (rng() - 0.5) * 0.1);
      const h = (9 + rng() * 6) * (0.5 + grown * 0.5), lean = 1 + rng() * 3.5;
      const c = mix('#8f7038', '#c9a75c', rng());
      limb(g, [[sx, sy + 1], [sx + 0.4, sy - h * 0.5]], 1.9, '#43341f');
      limb(g, [[sx, sy], [sx + lean * 0.4, sy - h * 0.6], [sx + lean, sy - h]], 1, c);
      limb(g, [[sx + lean * 0.6, sy - h * 0.72], [sx + lean * 1.2, sy - h - 1.5]], 2.1, c);
    }
  }
}

function farm(g, rng, empire, done) {
  field(g, rng, Math.max(0, (done - 0.35) / 0.65));
  const post = (x, y, h = 9) => {
    const [a, b] = iso(x, y);
    limb(g, [[a, b + 1], [a, b - h]], 3.6, INK);
    limb(g, [[a, b], [a, b - h + 1]], 1.9, '#8d7557');
  };
  // leaning fence on the two front edges
  const last = Math.round(done * 7);
  for (const side of [0, 1]) {
    const at = (i) => (side ? [1.47, 1.47 - i * 0.42] : [-1.47 + i * 0.42, 1.47]);
    for (let i = 0; i <= last; i++) {
      if (i > 0 && !(side === 0 && i === 4)) {
        const [a, b] = [iso(...at(i - 1), 6), iso(...at(i), 5 + rng() * 3)];
        limb(g, [a, b], 3, INK);
        limb(g, [a, b], 1.4, '#9a8263');
      }
      post(...at(i), 8 + rng() * 4);
    }
  }
  if (done < 1) return;
  // scarecrow in empire colours, with a crow on its arm
  const [x, y] = iso(0.1, 0.25);
  limb(g, [[x, y], [x, y - 27]], 3.4, INK);
  limb(g, [[x, y], [x, y - 27]], 1.8, '#8d7557');
  limb(g, [[x - 11, y - 18], [x + 11, y - 21]], 3, INK);
  limb(g, [[x - 11, y - 18], [x + 11, y - 21]], 1.5, '#8d7557');
  banner(g, empire, x, y - 20, 11, 15, rng);
  blob(g, x, y - 27, 4.6, 5, INK);
  blob(g, x, y - 27, 3.4, 3.8, '#b8a27a');
  blob(g, x + 9, y - 24, 3, 2.1, INK, -0.4);
  fill(g, [[x + 11, y - 26], [x + 15, y - 24.5], [x + 11, y - 24]], INK);
}

function scaffold(g, rng, half, height, front) {
  const wood = (a, b, w = 2) => {
    limb(g, [a, b], w + 1.8, INK);
    limb(g, [a, b], w, '#a58a66');
  };
  const n = half > 1 ? 4 : 2;
  const e = half + 0.08;
  const lines = front
    ? [(t) => [-e + t * 2 * e, e], (t) => [e, e - t * 2 * e]]
    : [(t) => [-e, e - t * 2 * e], (t) => [-e + t * 2 * e, -e]];
  for (const at of lines) {
    for (let z = 14; z < height; z += 20) for (let i = 0; i < n; i++) {
      wood(iso(...at(i / n), z), iso(...at((i + 1) / n), z), 2.6);
      if (rng() < 0.45) wood(iso(...at(i / n), Math.max(0, z - 18)), iso(...at((i + 1) / n), z), 1.2);
    }
    for (let i = 0; i <= n; i++) wood(iso(...at(i / n), -1), iso(...at(i / n), height + 4 + rng() * 9), 2);
  }
}

// `stage` 0..STAGES; STAGES is finished.
export function buildingSprite(type, empire, scale, stage = STAGES, variant = 0) {
  const size = BUILDINGS[type].size;
  const done = stage / STAGES;
  return sprite(`${type}${variant}/${empire}/${stage}`, scale, () => {
    const seed = 40 + variant * 7;
    const half = size / 2;
    const w = size * 32 + 14;
    if (type === 'farm') {
      return { box: [-w, -size * 16 - 14, w, size * 16 + 8], seed, line: 1, rim: 0, cast: false, paint: (g, rng) => farm(g, rng, empire, done) };
    }
    const art = type === 'keep' ? keep : house;
    const limit = stage === STAGES ? Infinity : 8 + done * TOP[type] * 0.95;
    const poles = Math.min(limit + 10, type === 'keep' ? 110 : 58);
    return {
      box: [-w, -TOP[type] - 24, w, size * 16 + 14],
      seed,
      rim: 0.25,
      under: (g, rng) => {
        // trodden earth so the building sits in the ground instead of on it
        soil(g, 0, 2, half * 56, 0.6);
        for (let i = 0; i < size * 14; i++) {
          const a = rng() * 6.28, r = half * (0.98 + rng() * 0.12);
          blob(g, Math.cos(a) * r * 43, Math.sin(a) * r * 21.5 + 2, 1 + rng() * 2.4, 0.8 + rng() * 1.3, rng() < 0.5 ? '#3a342d' : '#8b8478');
        }
      },
      paint: (g, rng) => {
        if (stage < STAGES) {
          fill(g, [iso(-half + 0.1, -half + 0.1), iso(half - 0.1, -half + 0.1), iso(half - 0.1, half - 0.1), iso(-half + 0.1, half - 0.1)], '#4b3f34');
          scaffold(g, rng, half - 0.2, poles, false);
        }
        art(solids(g, makeRng(seed), { limit }), empire, variant);
        if (stage < STAGES) scaffold(g, rng, half - 0.2, poles, true);
      },
      over: stage < STAGES ? null : (g) => {
        if (type === 'house') {
          const [x, y] = iso(-0.35, 0.7, 14);
          glow(g, x, y, 15, '255,160,70', 0.4);
          return;
        }
        const [x, y] = iso(0, 2.1, 12);
        glow(g, x, y, 34, '255,140,60', 0.42);
        const [u, v] = iso(1.55, -1.55, 80);
        glow(g, u, v, 26, '255,140,50', 0.6);
        for (const [dx, h, c] of [[-4, 11, '#d6581e'], [3, 13, '#e8842c'], [0, 9, '#ffd27a']]) fill(g, [[u + dx - 4, v], [u + dx + 4, v], [u + dx + 1, v - h]], c);
      },
      cast: (g) => art(solids(g, makeRng(seed), { limit, shadow: true }), empire, variant),
    };
  });
}

// Bare, trampled earth around a building, ragged at the rim and scored by feet and carts.
export function yardSprite(size, scale) {
  const rx = size * 0.5 * 45 * 1.45;
  return sprite(`yard${size}`, scale, () => ({
    box: [-rx * 1.25, -rx * 0.62, rx * 1.25, rx * 0.66], line: 0, rim: 0, cast: false, seed: 60 + size,
    paint: (g, rng) => {
      const n = 26;
      for (const [k, a] of [[1.08, 0.3], [1, 0.4], [0.9, 0.5]]) {
        g.globalAlpha = a;
        fill(g, Array.from({ length: n }, (_, i) => {
          const r = rx * k * (0.9 + rng() * 0.2);
          return [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r * 0.5 + 3];
        }), '#5c4a3a');
      }
      for (let i = 0; i < size * 16; i++) {
        const a = rng() * 6.283, r = rx * (0.72 + rng() * 0.36), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.5 + 3;
        g.globalAlpha = 0.3 + rng() * 0.3;
        if (i % 3) blob(g, x, y, 1 + rng() * 2.6, 0.7 + rng(), i % 2 ? '#3b2f26' : '#8d7a64');
        else limb(g, [[x, y], [x + 7 + rng() * 9, y + (rng() - 0.5) * 7]], 1.1, '#3b2f26');
      }
      g.globalAlpha = 1;
    },
  }));
}
