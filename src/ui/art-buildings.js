// Every building of every race: drawn through `drawBuilding`, still parts cached, only small parts alive.
import { BUILDINGS } from '../sim/data.js';
import { makeRng } from '../sim/map.js';
import {
  EMPIRES, INK, banner, blob, dark, fill, glow, hash, ink, iso, limb, markOn, mix, outline, pale, path, soil, solids, sprite, stone, symbol,
  timber,
} from './art.js';
import {
  ANGEL, BARK, BONES, ELF, HUMAN, IRON, LIGHT, STONE, SLATE, TIMBER, UNDEAD, WHITE, antlers, at, beam, cracks, moss, pile, skull, spike,
  trunk, wing,
} from './art-kit.js';
import { COMMON, HOMES, KEEPS, SKIN, SPECIAL, WALL, raceFarm, silverleaf } from './art-races.js';
import { puff } from './art-effects.js';
import { AGED, FIRE_AT, finery } from './art-trade.js';
import { DIRECTIONS, TOWERS, TURRETS, bellShape, emberIn, gate, ringOfLight, sporeCap, turretHead, wall } from './art-towers.js';

export const STAGES = 10;
export const isField = (type) => type === 'farm' || type === 'silverleaf'; // flat, and walked on
const sizeOf = (type) => BUILDINGS[type].size;

// How tall each stands, in pixels at zoom 1, for health bars, picking and construction. [human, angel, elf, undead]
const TOP = {
  keep: [233, 250, 240, 220], house: [84, 168, 98, 90], farm: [20, 48, 46, 50],
  barracks: [104, 138, 108, 108], market: [106, 106, 108, 104], post: [82, 98, 90, 90], forge: [112, 124, 120, 114],
  watchtower: [130, 164, 168, 150], wall: [46, 62, 50, 52], gate: [58, 78, 74, 68],
  silverleaf: 40, works: [164, 158, 160, 146], lodge: 112,
  masons: 118, shrine: 122, grove: 150, ossuary: 120,
  skewer: 84, dragon: 112, bell: 146, sunlance: 140, thorn: 140, hive: 150, pyre: 122, soulwell: 108,
  repeater: 104, halo: 146, spore: 122, dread: 146,
};
export const buildingHeight = (type, house = 0) => TOP[type][house] ?? TOP[type];

// What can be clicked, as seen on screen, relative to the footprint's centre.
const KEEP = [[-126, 0], [-126, -92], [-104, -142], [-82, -96], [-36, -112], [-42, -146], [0, -230], [26, -186], [44, -232], [62, -172], [84, -92], [126, -86], [126, 4], [22, 66], [-22, 66]];
export function buildingOutline(type, house = 0) {
  if (type === 'keep' && house === HUMAN) return KEEP;
  const w = sizeOf(type) * 32, h = buildingHeight(type, house);
  if (isField(type)) return [[-w, 0], [0, -w / 2], [w, 0], [0, w / 2]];
  return [[-w, 0], [-w * 0.86, -h * 0.5], [-w * 0.3, -h * 0.97], [w * 0.3, -h * 0.97], [w * 0.86, -h * 0.5], [w, 0], [0, w / 2]];
}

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

function cottage(p, empire, variant) {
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
  if (p.shadow || p.limit < TOP.house[0]) return;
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

function scaffold(g, rng, half, height, front, tone = '#a58a66') {
  const wood = (a, b, w = 2) => {
    limb(g, [a, b], w + 1.8, INK);
    limb(g, [a, b], w, tone);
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

// ---- one still picture --------------------------------------------------
const turret = (type) => type in TURRETS;
function paintBuilding(p, type, house, variant) {
  if (type === 'keep') return (KEEPS[house] ?? keep)(p, house);
  if (type === 'house') return (HOMES[house] ?? cottage)(p, house, variant);
  if (type === 'watchtower') return TOWERS[house](p, house);
  if (type === 'wall') return wall(p, house, variant & 15, variant > 15);
  if (type === 'gate') return gate(p, house, variant);
  if (turret(type)) {
    TURRETS[type].base(p, house);
    // variant 1 leaves the turning part out: it is drawn live on top
    if ((variant === 0 || p.shadow) && p.limit === Infinity) {
      if (TURRETS[type].head) turretHead(p, type, 5, 0);
      else if (TURRETS[type].rest && !p.shadow) TURRETS[type].rest(p);
      else if (type === 'bell' && !p.shadow) { p.g.save(); p.g.translate(0, -88); bellShape(p.g, p.rng); p.g.restore(); }
    }
    return;
  }
  (COMMON[type] ?? SPECIAL[type])(p, house, variant); // a lodge's variant is its tribe
}
const diamond = (h) => [iso(-h, -h), iso(h, -h), iso(h, h), iso(-h, h)];

// Each race raises its buildings in its own way: scaffolds, lifted stones, growth, and the grave giving up.
function raise(g, rng, type, house, variant, done, half, top) {
  const seed = 40 + variant * 7;
  const make = (limit) => paintBuilding(solids(g, makeRng(seed), { limit }), type, house, variant);
  if (type !== 'wall') fill(g, diamond(half - 0.1), house === UNDEAD ? '#2e2832' : '#4b3f34');
  if (house === ELF) {
    const p = solids(g, rng, {});
    g.save();
    g.scale(0.25 + done * 0.72, 0.2 + done * 0.77);
    make(Infinity);
    g.restore();
    for (let i = 0; i < half * 9; i++) { // feeding roots, thinning out as it is done
      const a = i * 2.4, r = half * (0.72 + (i % 3) * 0.12), x = Math.cos(a) * r, y = Math.sin(a) * r, s = x - y > 0 ? -1 : 1;
      trunk(p, x, y, 0, [[-7 * s, -1], [0, 5], [7 * s, 9 + (1 - done) * 13 * half ** 0.5], [15 * s, 6]], 4, 1, BARK, false);
    }
    return;
  }
  if (house === UNDEAD) {
    const [, e, s, w] = diamond(half + 0.02);
    g.save();
    path(g, [w, s, e, [e[0] + 20, e[1]], [e[0] + 20, -top - 60], [w[0] - 20, -top - 60], [w[0] - 20, w[1]]]);
    g.clip();
    g.translate(0, (1 - done) * top * 0.92);
    make(Infinity);
    g.restore();
    glowLine(g, [w, s, e], LIGHT[3].hi, 1 - done);
    const p = solids(g, rng, {});
    const n2 = Math.round(half * 9);
    for (let i = 0; i <= n2; i++) { // turned earth along the front
      const t = i / n2, x = t < 0.5 ? -half + 4 * half * t : half, y = t < 0.5 ? half : half - 4 * half * (t - 0.5);
      pile(p, x * 0.97, y * 0.97, 5 + rng() * 3 + half, '#4a4048', 5, 0.7);
      if (i % 4 === 2) beam(p, [[x * 0.97, y * 0.97, 2], [x * 1.0, y * 1.0, 11], [x * 0.94, y * 0.94, 18]], 3.4, 1.4, BONES, false);
    }
    return;
  }
  const limit = 6 + done * top * 0.95;
  if (type === 'wall') return make(limit);
  const poles = Math.min(limit + 10, type === 'keep' ? 110 : type === 'works' ? 84 : 58);
  if (house === HUMAN) scaffold(g, rng, half - 0.2, poles, false);
  make(limit);
  if (house === HUMAN) return scaffold(g, rng, half - 0.2, poles, true);
  // angels: blocks hang in the light above where they belong
  const p = solids(g, rng, {});
  for (const [x, y] of [[-half + 0.12, half - 0.12], [half - 0.12, half - 0.12], [half - 0.12, -half + 0.12]]) {
    trunk(p, x, y, 0, [[0, 0], [0, poles + 8]], 3.6, 2.6, WHITE, false);
    const [a, b] = iso(x, y, poles + 8);
    blob(g, a, b, 5, 5.6, INK); blob(g, a, b, 3.6, 4.2, LIGHT[1].hi);
  }
  for (let i = 0; i < 3 + half * 3; i++) {
    const x = (rng() - 0.5) * half * 1.4, y = (rng() - 0.5) * half * 1.4, z = limit + 10 + rng() * 22, w = 0.1 + rng() * 0.12;
    p.box(x - w, y - w, x + w, y + w, z, 7 + rng() * 5, stone, pale(WHITE, 0.1));
  }
}
function glowLine(g, pts, colour, a) {
  g.save();
  for (const [w, k] of [[9, 0.25], [4, 0.5], [1.6, 0.9]]) { g.globalAlpha = k * (0.4 + a * 0.6); limb(g, pts, w, colour); }
  g.restore();
}

// Soot, cracks and holes burnt in the body; `level` 1 or 2.
function wounds(g, rng, half, top, level) {
  const w = half * 58, h = top * 0.8;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 4 + level * 5 * half; i++) {
    const x = (rng() - 0.5) * 2 * w, y = -rng() * h + 8, r = 8 + rng() * 11 * half;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(18,14,13,${0.3 + level * 0.18})`);
    f.addColorStop(1, 'rgba(18,14,13,0)');
    g.fillStyle = f;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 3 + level * 4 * half; i++) cracks(g, (rng() - 0.5) * 1.5 * w, -rng() * h * 0.8, 3, rng, 9, 1.3);
  if (level > 1) for (let i = 0; i < 1 + half * 2; i++) { // burnt through to the beams
    const x = [-0.34, 0.3, 0.02, -0.12, 0.55][i] * w, y = -h * [0.2, 0.66, 0.42, 0.74, 0.3][i], r = [8, 5, 6, 7, 5][i] * (0.7 + half * 0.4); // set unevenly, or two holes look like eyes
    const pts = Array.from({ length: 9 }, (_, k) => { const d = r * (0.6 + rng() * 0.6); return [x + Math.cos(k * 0.7) * d * 1.1, y + Math.sin(k * 0.7) * d * 0.8]; });
    fill(g, pts, '#120e0d');
    outline(g, pts, rng, 1.6, '#c4511d');
    ink(g, [[x - r, y + 3], [x + r, y - 4]], rng, 2.2, '#4f3b2b');
  }
  g.restore();
}

// `stage` 0..STAGES, STAGES is finished. `variant`: which house, the neighbour mask of walls and gates,
// 1 for a turret without its turning part. `harm` 0..2 is how battered it looks, `age` 0..3 how far its owner has come.
export function buildingSprite(type, house, scale, stage = STAGES, variant = 0, harm = 0, age = 0) {
  const size = sizeOf(type), top = buildingHeight(type, house), half = size / 2, done = stage / STAGES;
  return sprite(`${type}${variant}/${house}/${stage}/${harm}/${age}`, scale, () => {
    const seed = 40 + (size === 1 ? 0 : variant * 7);
    const w = size * 32 + 14;
    if (isField(type)) {
      return {
        box: [-w, -size * 16 - 24, w, size * 16 + 8], seed, line: 1, rim: 0, cast: false,
        paint: (g, rng) => { if (type === 'silverleaf') silverleaf(g, rng, house, done); else if (house) raceFarm(g, rng, house, done); else farm(g, rng, house, done); if (harm) wounds(g, rng, half, 30, harm); },
      };
    }
    const small = size === 1, wide = 34; // wings and horns may lean out; empty margins are trimmed away
    return {
      box: [-w - wide, -top - 44, w + wide, size * 16 + 14],
      seed,
      rim: type === 'wall' ? 0 : 0.25, // a lit edge would show as a seam at every tile
      line: type === 'wall' ? 0 : small ? 0.9 : 1.3,
      under: small ? null : (g, rng) => {
        // trodden earth so the building sits in the ground instead of on it
        soil(g, 0, 2, half * 56, 0.6);
        for (let i = 0; i < size * 14; i++) {
          const a = rng() * 6.28, r = half * (0.98 + rng() * 0.12);
          blob(g, Math.cos(a) * r * 43, Math.sin(a) * r * 21.5 + 2, 1 + rng() * 2.4, 0.8 + rng() * 1.3, rng() < 0.5 ? '#3a342d' : '#8b8478');
        }
      },
      paint: (g, rng) => {
        if (stage < STAGES) return raise(g, rng, type, house, variant, done, half, top);
        paintBuilding(solids(g, makeRng(seed)), type, house, variant);
        finery(solids(g, rng), type, house, age, half);
        if (harm) wounds(g, rng, half, top, harm);
      },
      over: stage < STAGES || !GLOWS[type] ? null : (g) => {
        for (const [x, y, r, a] of GLOWS[type][house] ?? GLOWS[type][0]) glow(g, x, y, r, type === 'forge' ? '255,140,50' : LIGHT[house].rgb, a);
        if (type === 'keep' && house === HUMAN) {
          const [u, v] = iso(1.55, -1.55, 80);
          for (const [dx, h, c] of [[-4, 11, '#d6581e'], [3, 13, '#e8842c'], [0, 9, '#ffd27a']]) fill(g, [[u + dx - 4, v], [u + dx + 4, v], [u + dx + 1, v - h]], c);
        }
      },
      cast: (g) => {
        const rising = stage < STAGES && house >= ELF;
        if (rising) g.scale(1, 0.2 + done * 0.8);
        paintBuilding(solids(g, makeRng(seed), { limit: stage < STAGES && !rising ? 6 + done * top * 0.95 : Infinity, shadow: true }), type, house, variant);
        finery(solids(g, makeRng(seed), { shadow: true }), type, house, age, half);
      },
    };
  });
}
// Light spilling from doors and fires: [x, y, radius, strength] per race.
const GLOWS = {
  keep: [[[-67, 21, 34, 0.42], [99, -80, 26, 0.6]], [[-62, 20, 34, 0.5]], [[-42, 14, 38, 0.5]], [[-62, 20, 36, 0.5]]],
  house: [[[-34, -8, 15, 0.4]], [[0, -86, 34, 0.6], [-19, -30, 22, 0.3]], [[-9, 8, 16, 0.45]], [[-8, 8, 15, 0.45]]],
  barracks: [[[8, 10, 18, 0.35]]],
  forge: [[[-38, 6, 34, 0.75]]],
  watchtower: [[[-30, 2, 1, 0]], [[-16, 0, 14, 0.4]], [[0, -84, 1, 0]], [[0, -96, 34, 0.5]]],
  ossuary: [[[-44, 14, 26, 0.5]]],
  shrine: [[[0, -46, 48, 0.55]]],
  pyre: [[[0, -60, 40, 0.5]]],
  works: [[[-74, 14, 40, 0.65], [84, 14, 26, 0.35]], [[0, -96, 64, 0.4], [-38, 14, 24, 0.4]], [[2, -48, 58, 0.45]], [[-68, 4, 36, 0.6], [0, -10, 40, 0.55]]],
  halo: [[[0, -24, 22, 0.35]]],
  dread: [[[0, -100, 34, 0.35]]],
  soulwell: [[[0, -32, 44, 0.55]]],
};

// ---- small living parts -------------------------------------------------
const put = (ctx, s, x = 0, y = 0, k = 1) => ctx.drawImage(s.img, x + s.l * k, y + s.t * k, s.w * k, s.h * k);
const faint = (ctx, a, draw) => { const old = ctx.globalAlpha; ctx.globalAlpha = old * Math.max(0, Math.min(1, a)); draw(); ctx.globalAlpha = old; };
function halo(ctx, x, y, r, rgb, a) {
  const s = sprite(`halo${rgb}`, 1, () => ({ box: [-32, -32, 32, 32], line: 0, rim: 0, cast: false, paint: (g) => glow(g, 0, 0, 32, rgb, 0.9) }));
  faint(ctx, a, () => put(ctx, s, x, y, r / 32));
}
function puffs(ctx, x, y, big, scale, now, seed, tint = 0) {
  for (let n = 0; n < 6; n++) {
    const t = (now / 6400 + n / 6 + (seed % 100) / 100) % 1;
    const s = sprite(`smoke${n % 3}${tint}`, Math.min(1, scale), () => ({
      box: [-18, -16, 18, 16], line: 0, rim: 0, cast: false, seed: n % 3 + 1,
      paint: (g, rng) => {
        for (let k = 0; k < 7; k++) { g.globalAlpha = 0.42; blob(g, (rng() - 0.5) * 15, (rng() - 0.5) * 11, 4 + rng() * 4, 3.5 + rng() * 3, k % 3 ? ['#38353a', '#1f1c1d', '#4b3a63'][tint] : ['#767077', '#4a4446', '#9a7fc0'][tint]); }
      },
    }));
    faint(ctx, Math.min(1, t * 8) * (1 - t) ** 0.8 * 0.85, () => put(ctx, s, x + t * t * 58 + Math.sin(t * 7 + n) * 3, y - t * 84 * big, (0.55 + t * 2) * big));
  }
}
const FIRE = ['#c8431a', '#f08a2a', '#ffe08a'];
const WITCH = ['#6a2fb0', '#a765ee', '#f3deff'];
function flame(ctx, x, y, s, now, seed, tones = FIRE) {
  for (let i = 0; i < 3; i++) {
    const w = s * [0.5, 0.34, 0.18][i], h = s * [1.25, 0.88, 0.5][i] * (0.86 + 0.16 * Math.sin(now / 85 + seed * 7 + i));
    const lean = Math.sin(now / 170 + seed * 3 + i * 0.6) * s * 0.16 + s * 0.08;
    ctx.fillStyle = tones[i];
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 1.15, y - h * 0.45, x + lean, y - h);
    ctx.quadraticCurveTo(x + w * 1.25, y - h * 0.4, x + w, y);
    ctx.quadraticCurveTo(x, y + w * 0.6, x - w, y);
    ctx.fill();
  }
}
// Sparks, wisps, bees and falling leaves: `n` specks along a path given by t 0..1.
function specks(ctx, n, now, ms, seed, colour, size, where) {
  ctx.fillStyle = colour;
  for (let i = 0; i < n; i++) {
    const t = (now / ms + i / n + (seed % 97) / 97) % 1, [x, y] = where(t, i);
    faint(ctx, Math.sin(t * Math.PI) * 1.6, () => ctx.fillRect(x - size / 2, y - size / 2, size, size));
  }
}
function flag(ctx, house, x, y, now) {
  const w = 40, h = 24, c = EMPIRES[house].colour;
  limb(ctx, [[x, y + 26], [x, y - 2]], 3.4, INK);
  limb(ctx, [[x, y + 26], [x, y - 2]], 1.5, TIMBER[house]);
  const lift = (t) => Math.sin(now / 330 + t * 4.2 + x) * 3.2 * t;
  const upper = [], lower = [];
  for (let t = 0; t <= 1.001; t += 0.2) {
    upper.push([x + w * t, y + lift(t)]);
    lower.unshift([x + w * t * (t > 0.9 ? 0.86 : 1), y + h * (1 - t * 0.12) + lift(t)]);
  }
  const pts = [...upper, ...lower], k = 0.45 + Math.sin(now / 330) * 0.08;
  fill(ctx, pts, c);
  fill(ctx, [[x + w * k, y + lift(k)], [x + w * (k + 0.2), y + lift(k + 0.2)], [x + w * (k + 0.2), y + h * 0.9 + lift(k + 0.2)], [x + w * k, y + h * 0.94 + lift(k)]], dark(c, 0.3));
  symbol(ctx, house, x + w * 0.42, y + h * 0.5 + lift(0.42), h * 0.72, markOn(house));
  path(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

// What moves on a finished building: [kind, x, height, size] per race.
const LIVE = {
  keep: [
    [['flag', 0, 223], ['smoke', 99, 84, 1.5]],
    [['flag', 0, 226], ['fire', 94, 96, 15], ['light', 94, 100, 40], ['light', 80, 60, 34]],
    [['flag', 9, 204], ['light', -42, 24, 42], ['motes', 0, 60, 80], ['leaves', 0, 170, 100]],
    [['flag', 0, 190], ['light', 20, 152, 34], ['motes', 18, 150, 14], ['light', -62, 14, 36]],
  ],
  house: [[], [['light', 0, 86, 46], ['light', -10, 50, 24]], [['motes', 0, 30, 30]], [['light', -8, 14, 20]]],
  barracks: [[], [['light', 60, 70, 18]], [], [['light', 4, 48, 16]]],
  forge: [[['smoke', 3, 100, 1.2], ['sparks', -38, 14]], [['smoke', 3, 104, 1.2], ['sparks', -38, 14]], [['smoke', 0, 102, 1.2], ['sparks', -38, 14]], [['smoke', 3, 84, 1.2], ['sparks', -38, 14]]],
  watchtower: [[], [['light', 0, 92, 34]], [['light', 0, 96, 22]], [['light', 0, 96, 34]]],
  masons: [[['hoist', 0, 0]]],
  shrine: [null, [['fire', -7, 44, 17], ['fire', 8, 43, 15], ['fire', 0, 41, 24], ['light', 0, 56, 66], ['motes', 0, 50, 40]]],
  grove: [null, null, [['leaves', 0, 110, 90], ['motes', 0, 20, 90]]],
  silverleaf: [[['glints', 0, 12, 64]], [['glints', 0, 12, 64]], [['glints', 0, 12, 64]], [['glints', 0, 12, 64]]],
  works: [
    [['smoke', 37, 150, 1.7], ['smoke', -37, 128, 1.4], ['light', -74, -10, 44], ['sparks', -74, -4], ['sparks', 37, 146]],
    [['light', 5, 96, 74], ['fire', -92, 70, 10], ['fire', 92, 70, 10], ['fire', 0, 162, 13], ['smoke', 0, 160, 0.6], ['motes', 0, 70, 90]],
    [['light', 4, 42, 60], ['light', 6, 156, 44], ['motes', 0, 44, 84], ['leaves', 0, 130, 90], ['smoke', 2, 48, 0.6]],
    [['witchfire', 42, 146, 22], ['witchfire', 91, 101, 18], ['light', 0, 12, 48], ['wisps', 0, 14, 34], ['light', -68, 0, 34], ['smoke', 42, 158, 1.1]],
  ],
  lodge: Array(4).fill([['fire', (FIRE_AT.lodge[0] - FIRE_AT.lodge[1]) * 32, -(FIRE_AT.lodge[0] + FIRE_AT.lodge[1]) * 16, 14], ['smoke', (FIRE_AT.lodge[0] - FIRE_AT.lodge[1]) * 32, -10, 0.5], ['sparks', (FIRE_AT.lodge[0] - FIRE_AT.lodge[1]) * 32, -18]]),
  ossuary: [null, null, null, [['light', -44, 10, 34], ['light', 0, 82, 32], ['wisps', 0, 30, 70]]],
};
const PENNANTS = [[[-99, 140], [35, 208]], [[-103, 76], [60, 48]], [[-67, 74], [68, 100]], [[-102, 124], [96, 148]]]; // a second at age III, a third at IV
function houseSmoke(b, house) { // chimneys sit elsewhere on each kind of home
  const v = variantOf(b);
  return house === HUMAN ? ['smoke', [10, 28, 10][v], [92, 80, 92][v], 1] : house === ELF ? ['smoke', 10, 74, 0.7] : null;
}
function enliven(ctx, part, b, house, scale, now) {
  const [kind, x, up, size] = part, light = LIGHT[house], seed = hash(b.id ?? 1, 3) % 100;
  if (kind === 'flag') flag(ctx, house, x, -up - 26, now);
  if (kind === 'smoke') puffs(ctx, x, -up, size, scale, now, seed);
  if (kind === 'fire') flame(ctx, x, -up, size, now, x);
  if (kind === 'witchfire') { halo(ctx, x, -up - size * 0.4, size * 2, light.rgb, 0.5); flame(ctx, x, -up, size, now, x, WITCH); }
  if (kind === 'glints') specks(ctx, 5, now, 3600, seed, '#ffffff', 2.6, (t, i) => [Math.sin(i * 2.4 + seed) * size, Math.cos(i * 1.7 + seed) * size * 0.4 - up]);
  if (kind === 'light') halo(ctx, x, -up, size, light.rgb, 0.34 + 0.14 * Math.sin(now / 420 + x) + 0.07 * Math.sin(now / 97 + x));
  if (kind === 'motes') specks(ctx, 6, now, 5200, seed, light.hi, 2.2, (t, i) => [x + Math.sin(i * 2.4 + t * 3) * size * 0.6, -up - t * 46 + Math.cos(i * 1.7) * size * 0.2]);
  if (kind === 'sparks') specks(ctx, 7, now, 1500, seed, '#ffbf5a', 2, (t, i) => [x + Math.sin(i * 2.1) * 9 + t * 16, -up - t * (30 + (i % 3) * 14)]);
  if (kind === 'leaves') specks(ctx, 7, now, 7000, seed, '#c2453a', 2.8, (t, i) => [x + Math.sin(i * 2.6) * size * 0.8 + Math.sin(t * 9 + i) * 7 + t * 12, -up + t * (up - 6)]);
  if (kind === 'wisps') for (let i = 0; i < 3; i++) { const t = (now / 5200 + i / 3) % 1; faint(ctx, Math.sin(t * Math.PI), () => flame(ctx, x + Math.sin(i * 2.4 + t * 5) * size * 0.6, -up - t * 62, 11, now, i, WITCH)); }
  if (kind === 'hoist') { // a dressed block on the crane's rope
    const [cx, cy] = iso(0.62, 0.72, 122), a = Math.sin(now / 1100) * 0.05, l = 62 + Math.sin(now / 4000) * 9;
    const bx = cx + Math.sin(a) * l, by = cy + l;
    limb(ctx, [[cx, cy], [bx, by]], 1.6, INK);
    const s = sprite('hoisted', scale, () => ({ box: [-24, -30, 24, 24], cast: false, paint: (g) => solids(g, makeRng(3)).box(-0.24, -0.2, 0.24, 0.2, 0, 14, stone, pale(STONE, 0.24)) }));
    put(ctx, s, bx, by + 20);
    limb(ctx, [[bx, by], [bx - 11, by + 7]], 1.2, INK);
    limb(ctx, [[bx, by], [bx + 11, by + 7]], 1.2, INK);
  }
}

// What is alive in a free village: its fire. The centre of its ground is at (0, 0).
export function villageLife(ctx, id, scale, now, still) {
  const [x, y] = iso(...FIRE_AT.village), seed = id % 100;
  halo(ctx, x, y - 8, 34, '255,160,70', 0.4 + (still ? 0 : 0.12 * Math.sin(now / 300 + seed)));
  if (!still) puffs(ctx, x, y - 12, 0.45, scale, now, seed);
  flame(ctx, x, y, 13, still ? 0 : now, seed);
}

// ---- turrets ------------------------------------------------------------
const TURN = 6.2832;
const seedOf = (b) => hash(b.id ?? 1, 5) % 100;
const swing = new WeakMap(); // where each turret's head points now, so it turns instead of jumping
function heading(b, now, calm, busy) {
  const seed = hash(b.id ?? 1, 5) % 100;
  let want = b.aim ? Math.atan2(b.aim.y, b.aim.x) : 0.8 + seed * 0.03;
  if (!calm && !busy) want += Math.sin(now / 2600 + seed) * 0.32; // looks about when there is nothing to do
  let s = swing.get(b);
  if (!s) swing.set(b, s = { a: want, now });
  const d = ((((want - s.a) % TURN) + TURN * 1.5) % TURN) - TURN / 2;
  s.a += calm ? d : d * (1 - Math.exp(-Math.max(0, Math.min(200, now - s.now)) / 90));
  s.now = now;
  return s.a;
}
const HEADS = { // where the head's centre of mass is and how far a shot throws it back
  skewer: { kick: 5, far: 0.98, z: 70 }, dragon: { kick: 10, far: 1.05, z: 64 }, sunlance: { kick: 0, far: 0.95, z: 102 },
  thorn: { kick: -3, far: 0.8, z: 90 }, hive: { kick: -2, far: 0.4, z: 70 }, pyre: { kick: 3, far: 0.86, z: 60 },
  repeater: { kick: 3, far: 0.95, z: 70 },
};
function drawTurret(ctx, b, house, scale, { now, tick, calm }) {
  const since = b.hitAt == null ? 1e9 : Math.max(0, tick - b.hitAt), busy = since < 60;
  const a = heading(b, now, calm, busy);
  const cos = Math.cos(a), sin = Math.sin(a), type = b.type, light = LIGHT[house];
  const reach = (d, z) => [(cos - sin) * 32 * d, (cos + sin) * 16 * d - z];
  if (type === 'bell') {
    const turn = since < 90 ? 0.5 * Math.cos(since * 0.36) * Math.exp(-since / 30) : calm ? 0 : 0.035 * Math.sin(now / 900);
    const s = sprite('bell-metal', scale, () => ({ box: [-30, -12, 30, 60], cast: false, rim: 0.35, paint: (g, rng) => bellShape(g, rng) }));
    ctx.save();
    ctx.translate(0, -88);
    ctx.rotate(turn);
    put(ctx, s);
    ctx.restore();
    if (since < 16) for (let i = 0; i < 2; i++) faint(ctx, (1 - since / 16) * 0.8, () => {
      const r = 22 + since * 3 + i * 9;
      ctx.strokeStyle = light.hi;
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0, -58, r, r * 0.8, 0, s > 0 ? -0.5 : 2.64, s > 0 ? 0.5 : 3.64); ctx.stroke(); }
    });
    return;
  }
  if (type === 'soulwell') {
    const fed = Math.exp(-since / 8), bob = calm ? 0 : Math.sin(now / 700) * 4, [ax, ay] = b.aim ? reach(0.22 + fed * 0.2, 0) : [0, 0];
    halo(ctx, 0, -34, 42 + fed * 20, light.rgb, 0.45 + fed * 0.5 + (calm ? 0 : Math.sin(now / 300) * 0.1));
    for (let i = 0; i < 5; i++) { const t = (calm ? 0 : now / 1500) + i * 1.257; flame(ctx, Math.cos(t) * 17, -30 + Math.sin(t) * 7, 10 + fed * 6, now, i, WITCH); }
    const s = sprite('lost-soul', scale, () => ({ box: [-14, -20, 14, 14], cast: false, line: 1, rim: 0, paint: (g, rng) => { const p = solids(g, rng); fill(g, [[-9, -4], [-7, 12], [-3, 6], [0, 13], [3, 6], [7, 12], [9, -4]], '#b28be0'); skull(p, 0, 0, -8, 1.25, '#7a35c4', '#efe6fb'); } }));
    halo(ctx, ax, -66 + bob + ay, 26 + fed * 18, light.rgb, 0.6 + fed * 0.4);
    faint(ctx, 0.92, () => put(ctx, s, ax, -64 + bob + ay, 1 + fed * 0.35));
    return;
  }
  if (type === 'halo') { // the ring dips and flares as it throws a spark
    const fed = Math.exp(-since / 6), y = -124 + (calm ? 0 : Math.sin(now / 800) * 2.4) + fed * 9, turn = calm ? 0 : now / 2600, k = 1 + fed * 0.2;
    halo(ctx, 0, y, 58 + fed * 26, light.rgb, 0.42 + fed * 0.5 + (calm ? 0 : 0.08 * Math.sin(now / 420)));
    ringOfLight(ctx, 0, y, k, turn, -1, fed);
    emberIn(ctx, 0, y + 2, 1 + fed * 0.35 + (calm ? 0 : Math.sin(now / 130) * 0.05));
    ringOfLight(ctx, 0, y, k, turn, 1, fed);
    if (since < 4) { const [x, v] = reach(0.5, 0); burst(ctx, x, y + v * 0.6, 13 - since * 2, a, ['#e8a63a', '#fff6d2']); }
    return;
  }
  if (type === 'spore') { // it draws breath before every throw, then collapses
    const { reload } = BUILDINGS.spore, full = since < reload ? Math.max(0, (since - reload * 0.7) / (reload * 0.3)) : 0;
    const squash = since < 26 ? Math.exp(-since / 7) * Math.cos(since * 0.5) : 0, breath = calm ? 0 : Math.sin(now / 1300 + (b.id ?? 0)) * 0.02;
    const s = sprite('spore-cap', scale, () => ({ box: [-60, -60, 60, 34], cast: false, rim: 0.3, paint: (g, rng) => sporeCap(solids(g, rng)) }));
    const [lx] = b.aim && busy ? reach(1, 0) : [0];
    ctx.save();
    ctx.translate(0, -72);
    ctx.rotate((lx / 45) * 0.1);
    ctx.scale(1 + squash * 0.14 - full * 0.03, 1 - squash * 0.3 + full * 0.14 + breath);
    put(ctx, s);
    if (full) halo(ctx, 0, -40, 16 + full * 16, light.rgb, full * 0.9);
    ctx.restore();
    if (since < 30) for (let i = 0; i < 9; i++) { const t = since / 30, w = i * 0.7 + seedOf(b), d = (10 + (i % 3) * 9) * Math.sqrt(t); faint(ctx, (1 - t) * 0.9, () => put(ctx, puff(i % 3, 'gas', scale), Math.cos(w) * d, -112 - t * 24 + Math.sin(w) * d * 0.5, 0.45 + t * 0.7)); }
    if (!calm) specks(ctx, 5, now, 4200, seedOf(b), light.hi, 2.2, (t, i) => [Math.sin(i * 2.4 + t * 4) * 34, -84 - t * 40]);
    return;
  }
  if (type === 'dread') { // three faces light up one after another, and all at once when it strikes
    const fed = Math.exp(-since / 9), beat = calm ? 0 : (now / 1500) % 1;
    if (since < 16) { ctx.save(); faint(ctx, (1 - since / 16) * 0.8, () => { const k = 1 + since * 0.012; ctx.transform(k, 0, 0, k, 0, 0); halo(ctx, 0, -76, 96, light.rgb, 0.9); }); ctx.restore(); }
    for (const [i, [z, s]] of [[21, 1.75], [53, 1.95], [88, 2.5]].entries()) {
      const on = Math.max(fed, calm ? 0.4 : Math.max(0, 1 - Math.abs(beat * 4 - i - 0.6)));
      for (const d of [-1, 1]) { const x = d * 2.5 * s, y = -z - 7.8 * s; halo(ctx, x, y, 6 * s + fed * 9, light.rgb, 0.25 + on * 0.75); faint(ctx, 0.35 + on, () => blob(ctx, x, y, 1.2 * s, 1.3 * s, on > 0.5 ? '#ffffff' : light.hi)); }
    }
    for (const [x, y, s] of [[-7, -133, 11], [7, -132, 10], [0, -135, 16]]) flame(ctx, x, y, s * (1 + fed * 0.8), calm ? 0 : now, x, WITCH);
    return;
  }
  const { kick, far, z } = HEADS[type], push = calm ? 0 : -kick * Math.exp(-since / 3.2) / 32;
  const [px, py] = reach(push, 0);
  const pose = type === 'skewer' ? (since < 34 ? 1 : since < 72 ? 2 : 0) : type === 'thorn' ? +(since < 14) : type === 'repeater' && since < 14 ? 1 + (Math.floor((b.hitAt ?? 0) / BUILDINGS.repeater.reload) & 1) : 0;
  const dir = ((Math.round((a / TURN) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
  const head = sprite(`${type}-head${dir}/${pose}`, scale, () => ({ box: [-80, -190, 80, 40], cast: false, rim: 0.3, paint: (g) => turretHead(solids(g, makeRng(9)), type, dir, pose) }));
  const sway = calm || kick > 0 ? 0 : type === 'sunlance' ? 0 : Math.sin(now / 1100 + (b.id ?? 0)) * 0.018;
  const [mx, my] = reach(far, z);
  if (type === 'sunlance') halo(ctx, 0, -101, since < 12 ? 62 : 44, light.rgb, since < 12 ? 0.95 : 0.4 + (calm ? 0 : 0.12 * Math.sin(now / 500)));
  if (sway) { ctx.save(); ctx.rotate(sway); }
  put(ctx, head, px, py + (type === 'sunlance' && !calm ? Math.sin(now / 900) * 1.5 : 0));
  if (sway) ctx.restore();
  if (type === 'dragon') {
    if (!calm) puffs(ctx, mx, my - 6, since < 60 ? 0.6 : 0.28, scale, now, hash(b.id ?? 1, 2));
    if (since < 5) { halo(ctx, mx, my, 62, '255,190,90', 1); burst(ctx, mx, my, 30 - since * 4, a); }
  }
  if (type === 'sunlance' && since < 12) { halo(ctx, mx, my, 26, '255,244,200', 1); burst(ctx, mx, my, 11 + Math.sin(now / 60) * 2, a, ['#e8a63a', '#fff6d2']); }
  if (type === 'repeater' && since < 3) burst(ctx, mx, my, 10, a, ['#8d8375', '#f1e6cc']);
  if (type === 'skewer' && since < 3) burst(ctx, mx, my, 9, a, ['#8d8375', '#f1e6cc']);
  if (type === 'pyre') {
    const hot = Math.exp(-since / 10);
    halo(ctx, 0, -84, 46 + hot * 26, light.rgb, 0.4 + hot * 0.5);
    for (const [x, y, s] of [[-13, -58, 13], [13, -57, 12], [0, -53, 11], [-4, -92, 17]]) flame(ctx, x, y, s * (1 + hot * 0.5), calm ? 0 : now, x, WITCH);
    if (since < 14) for (let i = 7; i > 0; i--) { // far end first, so the jet pours out of the jaws
      const [x, y] = reach(far + i * 0.2 * Math.min(1, since / 4), z - 6 - i * 5), r = 7 + i * 3.4;
      faint(ctx, 1 - since / 16, () => { halo(ctx, x, y, r * 1.9, light.rgb, 0.45); flame(ctx, x + Math.sin(i * 2.3 + now / 90) * i, y + r * 0.4, r * 0.8, now, i, WITCH); });
    }
  }
  if (type === 'hive') {
    const near = [reach(0.2, 0), reach(1.1, 0)], swarm = since < 26 ? since / 26 : 0;
    ctx.fillStyle = INK;
    for (let i = 0; i < 16; i++) {
      const t = (calm ? 0 : now / (520 + (i % 5) * 90)) + i * 2.4, r = 16 + (i % 4) * 7;
      const k = i % 2 ? swarm : 0;
      const x = 4 + Math.cos(t) * r + near[1][0] * k * 1.6, y = -70 + Math.sin(t * 1.3) * r * 0.75 + (near[1][1] + 26) * k;
      ctx.fillStyle = INK; ctx.fillRect(x - 1.7, y - 1.3, 3.6, 2.8);
      ctx.fillStyle = '#ffc94a'; ctx.fillRect(x - 0.9, y - 0.8, 1.7, 1.6);
    }
  }
  if (type === 'thorn') halo(ctx, 0, -66, 20 + 16 * Math.exp(-since / 8), light.rgb, 0.45 + 0.5 * Math.exp(-since / 8));
}
function burst(ctx, x, y, r, a, tones = ['#f08a2a', '#fff0b8']) {
  if (r <= 0) return;
  for (const [i, c] of tones.entries()) {
    const k = r * (1 - i * 0.42);
    fill(ctx, Array.from({ length: 16 }, (_, n) => { const t = a + (n / 16) * TURN, d = n % 2 ? k * 0.42 : k * (n % 4 ? 0.8 : 1.15); return [x + Math.cos(t) * d, y + Math.sin(t) * d * 0.85]; }), c);
  }
}

// ---- ruin ---------------------------------------------------------------
function rubbleSprite(type, house, scale) {
  const size = sizeOf(type), half = size / 2;
  return sprite(`rubble${size}/${house}`, scale, () => ({
    box: [-size * 32 - 16, -34 - size * 9, size * 32 + 16, size * 16 + 12], seed: 70 + size, rim: 0.2, line: 1.1,
    under: (g, rng) => { soil(g, 0, 1, half * 60, 0.75); for (let i = 0; i < size * 16; i++) blob(g, (rng() - 0.5) * size * 58, (rng() - 0.5) * size * 27, 1 + rng() * 2.6, 0.8 + rng() * 1.4, i % 3 ? '#2b2624' : '#8b8478'); },
    paint: (g, rng) => {
      const p = solids(g, rng, {}), c = dark(WALL[house], 0.12), e = half - 0.14;
      if (size > 1) { // what is left of the corners
        p.box(-e, -e, -e + 0.5, -e + 0.16, 0, 15 + size * 3, SKIN[house], c);
        p.box(-e, -e, -e + 0.16, -e + 0.62, 0, 10 + size * 3, SKIN[house], c);
        p.box(e - 0.16, -e, e, -e + half * 0.6, 0, 9 + size * 2, SKIN[house], c);
        pile(p, e - 0.2, -e + half * 0.7, half * 11, c, 6 + size * 2, 0.4);
      }
      pile(p, -half * 0.25, -half * 0.2, half * 26, c, 12 + size * 7, 0.42);
      pile(p, half * 0.35, half * 0.1, half * 21, c, 10 + size * 5, 0.42);
      pile(p, -half * 0.45, half * 0.5, half * 17, dark(c, 0.15), 8 + size * 4, 0.4);
      for (let i = 0; i < size * 2; i++) { const x = (rng() - 0.5) * size * 0.55, y = (rng() - 0.5) * size * 0.6; beam(p, [[x, y, 2], [x + (rng() - 0.5) * half * 1.1, y + (rng() - 0.5) * half * 0.9, 8 + rng() * 9 * half ** 0.5]], 4.4, 3.4, dark(TIMBER[house], 0.35), false); }
      if (size > 1) {
        if (house === ANGEL) wing(p, 0.1, 0.35, 6, 1, 0.55);
        if (house === ELF) { moss(p, -0.4, 0.2, 10, 11, 5); antlers(p, 0.4, 0.3, 6, 0.5); }
        if (house === UNDEAD) { skull(p, 0.25, 0.45, 5, 1); spike(p, -0.45, 0.2, 5, 22, 5, IRON, 8); }
        g.save(); g.translate(...iso(-0.15, half * 0.62, 6)); g.rotate(-0.7); banner(g, house, 0, 0, 13, 21, rng); g.restore();
      }
    },
  }));
}

// ---- everything together -------------------------------------------------
const stageOf = (b) => (b.progress == null || b.progress >= 1 ? STAGES : Math.max(0, Math.min(STAGES - 1, Math.floor(b.progress * STAGES))));
const variantOf = (b) => hash(b.x, b.y, 11) % 3;
const harmOf = (h) => (h >= 0.66 ? 2 : h >= 0.33 ? 1 : 0);
const hurtOf = (b, hurt) => (typeof hurt === 'number' ? hurt : b.hp != null ? Math.max(0, 1 - b.hp / BUILDINGS[b.type].hp) : 0);
const upgradeOf = (b) => (b.upgrade ? 1 - b.upgrade.ticksLeft / BUILDINGS[b.upgrade.to].upgradeTicks : 0);

// The still picture of `b` as it is now. view.js lays its `shadow` on the ground before anything stands.
export function spriteOf(b, house, scale, { hurt, neighbours = 0, age = 0 } = {}) {
  if (b.kind === 'rubble') return rubbleSprite(b.type, house, scale);
  const stage = stageOf(b), harm = stage < STAGES ? 0 : harmOf(hurtOf(b, hurt));
  if (b.upgrade) {
    const t = upgradeOf(b);
    return t < 0.35 ? buildingSprite('watchtower', house, scale, STAGES, 0, harm) : buildingSprite(b.upgrade.to, house, scale, Math.min(STAGES - 1, 2 + Math.floor(((t - 0.35) / 0.65) * 8)), 1);
  }
  const { type } = b;
  // a post at every fourth tile gives a long wall its rhythm
  const variant = type === 'wall' ? neighbours + ((neighbours === 5 || neighbours === 10) && (b.x + b.y) % 4 === 0 ? 16 : 0)
    : type === 'gate' ? neighbours : type === 'house' ? variantOf(b) : type === 'lodge' ? b.tribe ?? 0 : turret(type) ? 1 : 0;
  // walls change with every tile built, so they rise in fewer steps
  return buildingSprite(type, house, scale, type === 'wall' && stage < STAGES ? stage - (stage % 3) : stage, variant, harm, stage === STAGES && AGED.has(type) ? age : 0);
}

// Draws building or rubble `b` with the centre of its footprint at (0, 0), one unit being a pixel at zoom 1.
// `hurt` is the share of health lost, 0 to 1 (worked out from `b.hp` if left out); `mending` while somebody repairs it.
export function drawBuilding(ctx, b, house, { now = 0, tick = 0, hurt, neighbours = 0, still = false, mending = false, age = 0 } = {}) {
  const m = ctx.getTransform(), scale = Math.hypot(m.a, m.b) || 1;
  const { type } = b, size = sizeOf(type), half = size / 2, seed = hash(b.id ?? 1, 9) % 100, time = still ? 0 : now;
  put(ctx, spriteOf(b, house, scale, { hurt, neighbours, age }));
  if (b.kind === 'rubble') { if (!still && size > 1) puffs(ctx, 0, -8, 0.5, scale, now, seed); return; }
  if (stageOf(b) < STAGES) {
    if (house === ANGEL && size > 1) halo(ctx, 0, -8 - b.progress * buildingHeight(type, house), half * 34, LIGHT[1].rgb, 0.4);
    if (house === UNDEAD && size > 1) halo(ctx, 0, half * 14, half * 46, LIGHT[3].rgb, 0.35);
    return;
  }
  if (b.upgrade) {
    put(ctx, polesSprite(size, house, scale));
    if (!still) specks(ctx, 6, now, 1200, seed, '#ffcf73', 2.4, (t, i) => [Math.sin(i * 2.1) * 34 + t * 8, -30 - (i % 3) * 22 + t * t * 26 - t * 12]);
    return;
  }
  if (turret(type)) drawTurret(ctx, b, house, scale, { now, tick, calm: still });
  for (const part of LIVE[type]?.[house] ?? []) if (!(still && part[0] !== 'flag' && part[0] !== 'fire' && part[0] !== 'light' && part[0] !== 'hoist')) enliven(ctx, part, b, house, scale, time);
  if (type === 'keep') for (const [x, up] of PENNANTS[house].slice(0, Math.max(0, age - 1))) { ctx.save(); ctx.translate(x, -up - 14); ctx.scale(0.62, 0.62); flag(ctx, house, 0, 0, time + x * 9); ctx.restore(); }
  if (type === 'house' && !still) { const s = houseSmoke(b, house); if (s) enliven(ctx, s, b, house, scale, now); }

  const lost = hurtOf(b, hurt);
  if (lost > 0.33 && size > 1) { // smoke first, then fire, more of both as it fails
    const n = Math.ceil((lost - 0.33) * (2 + size * 2)), body = isField(type) ? 6 : Math.min(76, buildingHeight(type, house) * 0.5);
    for (let i = 0; i < n; i++) {
      const [x, y] = iso([-0.45, 0.6, 0.05, 0.7, -0.7, 0.2, 0.4][i % 7] * half, [0.6, -0.1, 0.1, 0.6, 0.1, 0.8, -0.5][i % 7] * half);
      const up = body * [0.35, 0.8, 1.35, 0.15, 0.95, 0.6, 1.1][i % 7], s = (9 + size * 2.6) * (0.6 + lost * 0.7) * [1, 0.7, 1.15, 0.6, 0.8, 0.9, 0.7][i % 7];
      if (i < 2 && !still) puffs(ctx, x, y - up - 8, 0.8 + size * 0.14, scale, now, seed + i * 40, 1);
      halo(ctx, x, y - up - 4, s * 1.5, '255,130,40', 0.55);
      flame(ctx, x, y - up, s, time, i + seed);
    }
  }
  if (mending && size > 1) {
    put(ctx, polesSprite(size, house, scale));
    if (!still) specks(ctx, 5, now, 900, seed, '#f3e3bd', 2.2, (t, i) => [-half * 26 + Math.sin(i * 2.4) * 20 + t * 7, -14 - (i % 3) * 13 + t * t * 20 - t * 10]);
  }
}
const polesSprite = (size, house, scale) => sprite(`poles${size}/${house}`, scale, () => ({
  box: [-size * 32 - 12, -72, size * 32 + 12, size * 16 + 14], cast: false, line: 0.6, rim: 0, seed: 5,
  paint: (g, rng) => scaffold(g, rng, size / 2 - 0.1, size > 2 ? 30 : 44, true, TIMBER[house]),
}));
