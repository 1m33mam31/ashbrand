// Halls, homes, fields, keeps and the one special building of each race. Towers and walls are in art-towers.js.
import { INK, banner, blob, dark, fill, glow, ink, iso, limb, mix, outline, pale, path, planks, stone } from './art.js';
import {
  ANGEL, BARK, BLACK, BONES, CHINA, ELF, GOLD, HIDE, HUMAN, IRON, LEAD, LIGHT, MOSS, SLATE, STONE, TIMBER, UNDEAD, WHITE, WOOD, antlers,
  anvil, arch, at, bark, beam, bonewall, canopy, cracks, dome, door, gateway, hang, lancet, lantern, moss, pile, plane, plates,
  rack, shape, skull, spike, spire, standard, target, tent, trunk, vault, wheel, wing,
} from './art-kit.js';
import { lodge, market, post, works } from './art-trade.js';

const TRIM = [pale(STONE, 0.25), pale(WHITE, 0.4), '#a58d6c', BONES];
export const WALL = [STONE, WHITE, BARK, BLACK];
export const SKIN = [stone, stone, bark, stone];

// ---- one long hall per race: walls, whatever opens in them, and the roof -
function hall(p, house, x0, y0, x1, y1, h, rh, front, side) {
  const w = x1 - x0, d = y1 - y0;
  if (house !== ELF) p.box(x0 - 0.06, y0 - 0.06, x1 + 0.06, y1 + 0.06, 0, 5, stone, dark(WALL[house], 0.3));
  if (house === ELF) for (const [x, y, s] of [[x0, y1, -1], [x1, y0, 1]]) trunk(p, x, y, 0, [[s * 10, -2], [s * 3, 6], [0, h], [s * 3, h + 22]], 13, 5, BARK);
  const z = house === ELF ? 0 : 5;
  p.box(x0, y0, x1, y1, z, h, SKIN[house], WALL[house]);
  p.lit(x0, y1, z, w, h, (c, fw) => front(c, fw));
  p.dark(x1, y1, z, d, h, (c, fw) => side ? side(c, fw) : [0.3, 0.7].forEach((t) => lancet(c, fw * t, -h * 0.35, 5, h * 0.36, house)));
  const top = z + h;
  if (house === HUMAN) p.gable(x0 - 0.12, y0 - 0.14, x1 + 0.12, y1 + 0.14, top, rh, SLATE, STONE, 4);
  if (house === ANGEL) {
    for (let x = x0 + 0.02; x < x1; x += (w - 0.14) / 3) p.box(x, y1, x + 0.12, y1 + 0.13, 0, h * 0.8, stone, pale(WHITE, 0.15)); // buttresses
    p.gable(x0 - 0.06, y0 - 0.08, x1 + 0.06, y1 + 0.08, top, rh * 1.25, LEAD, WHITE, 1);
    for (const [x, y] of [[x0, y1], [x1, y1]]) { p.box(x - 0.11, y - 0.11, x + 0.11, y + 0.11, 0, top + 6, stone, pale(WHITE, 0.1)); spire(p, x, y, 0.17, top + 6, 24, WHITE); }
  }
  if (house === ELF) {
    tent(p, x0 - 0.12, y0 - 0.1, x1 + 0.12, y1 + 0.16, top, rh * 1.05);
    const m = (y0 + y1) / 2;
    moss(p, x0 + w * 0.3, m + 0.1, top + rh * 0.72, 15, 7);
    moss(p, x0 + w * 0.62, m + 0.12, top + rh * 0.66, 10, 5);
  }
  if (house === UNDEAD) vault(p, x0 - 0.04, y0 - 0.06, x1 + 0.04, y1 + 0.06, top, rh * 0.95, BLACK, Math.round(w * 2));
}
const boards = ['#5a4634', '#7e6f5c', '#54402f', '#3a3342'];

function barracks(p, house) {
  const h = house === ELF ? 32 : 30;
  if (house === ANGEL) { // bell-less tower with raised wings
    p.box(0.5, -1.35, 1.1, -0.75, 0, 84, stone, WHITE);
    p.lit(0.5, -0.75, 0, 0.6, 84, (c, w) => lancet(c, w / 2, -58, 8, 18, house));
    wing(p, 0.72, -0.95, 62, -1, 0.8);
    wing(p, 0.95, -0.95, 62, 1, 0.8);
    spire(p, 0.8, -1.05, 0.44, 84, 40, LEAD);
  }
  hall(p, house, -1.3, -1.2, 1.2, 0.15, h, 36, (c, w) => {
    gateway(c, w * 0.7, 9, 14, house, p.rng, TRIM[house], false);
    door(c, w * 0.7, 10, 0, p.rng, boards[house]);
    for (const t of [0.12, 0.3, 0.48]) lancet(c, w * t, -12, 5, 11, house);
  });
  if (house === UNDEAD) { skull(p, 0.42, 0.2, 34, 0.9, LIGHT[3].hi); for (const x of [-1.3, 1.2]) spike(p, x, 0.2, 0, 62, 6, IRON); }
  else hang(p, house, 0.28, 0.2, 38, 12, 15);
  hang(p, house, 1.22, -0.35, 33, 13, 24, 'dark');
  // the yard: weapons, shields and a butt full of arrows
  rack(p, house, -1.05, 0.72);
  rack(p, house, -0.2, 0.98);
  target(p, house, 1.22, 1.02);
  standard(p, house, -1.36, 1.3, 44);
}

function forge(p, house) {
  const wall = WALL[house];
  // a great stack behind everything
  if (house === ELF) {
    trunk(p, -0.72, -0.8, 0, [[-22, -4], [-9, 10], [-6, 50], [2, 84], [-3, 98]], 44, 24, BARK);
    trunk(p, -0.72, -0.8, 60, [[6, 0], [22, 14], [27, 34]], 9, 2, BARK);
    moss(p, -0.62, -0.7, 78, 15, 7);
  } else if (house === UNDEAD) {
    p.box(-1.12, -1.2, -0.32, -0.4, 0, 74, plates, IRON);
    for (const [x, y] of [[-1.12, -0.4], [-0.32, -0.4], [-0.32, -1.2]]) beam(p, [[x, y, 52], [x + (x < -0.7 ? -0.12 : 0.12), y + 0.05, 76], [x * 0.6 - 0.28, y * 0.6 - 0.32, 102]], 6.5, 1.2, BONES, false);
  } else {
    p.box(-1.16, -1.24, -0.28, -0.36, 0, 58, stone, dark(wall, 0.08));
    p.box(-1.02, -1.1, -0.42, -0.5, 58, 38, stone, dark(wall, 0.18));
    if (house === ANGEL) p.crown(-0.72, -0.8, 0.32, 96, WHITE, 16, 6);
    else p.box(-1.08, -1.16, -0.36, -0.44, 92, 7, stone, dark(wall, 0.3));
  }
  hall(p, house, -0.5, -1.1, 1.25, 0.12, 26, 26, (c, w) => {
    door(c, w * 0.8, 10, 17, p.rng, boards[house], TRIM[house]);
    lancet(c, w * 0.55, -9, 6, 10, house);
  });
  // furnace mouth in front of the stack
  if (house === ELF) p.tube(-0.88, 0.02, 0.44, 0, 34, dark(BARK, 0.15), false);
  p.box(-1.3, -0.5, -0.5, 0.3, 0, 40, house === UNDEAD ? plates : stone, house === ELF ? '#7b7264' : house === UNDEAD ? IRON : dark(wall, 0.1));
  p.lit(-1.3, 0.3, 0, 0.8, 40, (c, w) => {
    arch(c, w / 2, 12, 15, INK);
    arch(c, w / 2, 10.6, 14.5, dark(TRIM[house], 0.25));
    arch(c, w / 2, 8.6, 13.5, INK);
    const f = c.createLinearGradient(0, -26, 0, 0);
    f.addColorStop(0, '#6d2110');
    f.addColorStop(0.55, '#f07a22');
    f.addColorStop(1, '#ffe6a0');
    arch(c, w / 2, 7.8, 13, f);
    for (let i = 0; i < 5; i++) blob(c, w / 2 - 6 + i * 3, -1.5, 2.2, 2, i % 2 ? '#7a2a14' : INK);
  });
  if (house === ANGEL) { spire(p, -1.22, 0.24, 0.12, 40, 18, WHITE); spire(p, -0.58, 0.24, 0.12, 40, 18, WHITE); }
  if (house === UNDEAD) { skull(p, -0.88, 0.3, 27, 0.95, '#ffb04a'); spike(p, -1.24, 0.28, 40, 18, 5); spike(p, -0.55, 0.28, 40, 18, 5); }
  if (house === ELF) antlers(p, -0.88, 0.32, 36, 0.62);
  hang(p, house, 1.27, -0.3, 30, 13, 22, 'dark');
  // work in progress: anvil, coal, an iron-headed ram on its cradle
  anvil(p, house, -0.2, 0.95);
  pile(p, -1.18, 1.02, 14, '#3a363a', 14, 0.55);
  if (p.limit > 26) {
    const wood = TIMBER[house];
    for (const x of [0.5, 1.1]) trunk(p, x, 0.95, 0, [[-7, 0], [0, 12], [7, 0]], 3, 3, wood, false);
    beam(p, [[0.3, 0.95, 14], [1.3, 0.95, 14]], 9, 9, wood, true);
    const [a, b] = at(p, 0.26, 0.95, 14);
    blob(p.g, a, b, 6.4, 7, p.shadow ? '#000' : INK);
    if (!p.shadow) { blob(p.g, a, b, 5, 5.6, '#77767c'); blob(p.g, a - 1.4, b - 1.6, 2, 2.2, '#b9b8bc'); }
  }
  wheel(p, house, 1.32, 1.2, 9);
}

// ---- homes --------------------------------------------------------------
function angelHouse(p, house, v) { // a lantern first and a home second: the light can be seen from the next one
  const h = [40, 47, 43][v], top = 31 + h;
  p.box(-0.84, -0.84, 0.84, 0.84, 0, 5, stone, dark(WHITE, 0.25));
  p.box(-0.6, -0.6, 0.6, 0.6, 5, 26, stone, WHITE);
  p.lit(-0.6, 0.6, 5, 1.2, 26, (c, w) => { gateway(c, w * 0.5, 5.6, 9, ANGEL, p.rng, TRIM[1], false); arch(c, w * 0.5, 4.4, 8, '#6a5846'); for (const t of [0.15, 0.85]) lancet(c, w * t, -7, 5, 12, ANGEL); });
  p.dark(0.6, 0.6, 5, 1.2, 26, (c, w) => [0.3, 0.7].forEach((t) => lancet(c, w * t, -7, 6, 13, ANGEL)));
  p.box(-0.42, -0.42, 0.42, 0.42, 31, h, stone, pale(WHITE, 0.06));
  p.lit(-0.42, 0.42, 31, 0.84, h, (c, w) => lancet(c, w * 0.5, -9, 9, 25, ANGEL, TRIM[1]));
  p.dark(0.42, 0.42, 31, 0.84, h, (c, w) => lancet(c, w * 0.5, -9, 9, 25, ANGEL));
  for (const [x, y] of [[-0.6, 0.6], [0.6, -0.6], [0.6, 0.6]]) { p.box(x - 0.1, y - 0.1, x + 0.1, y + 0.1, 0, 36, stone, pale(WHITE, 0.15)); spire(p, x, y, 0.16, 36, 22 + v * 2, WHITE); }
  p.box(-0.5, -0.5, 0.5, 0.5, top, 4, stone, dark(WHITE, 0.12));
  // the lamp room is nearly all light
  p.box(-0.33, -0.33, 0.33, 0.33, top + 4, 21, stone, pale(WHITE, 0.1));
  for (const side of ['lit', 'dark']) p[side](side === 'lit' ? -0.33 : 0.33, 0.33, top + 4, 0.66, 21, (c, w) => { arch(c, w / 2, 9.4, 9, INK, -1); arch(c, w / 2, 8, 9, LIGHT[1].lo, -1.6); arch(c, w / 2, 5.6, 8, LIGHT[1].hi, -2); limb(c, [[w / 2, -1], [w / 2, -20]], 1.3, INK); });
  p.box(-0.42, -0.42, 0.42, 0.42, top + 25, 3, stone, dark(WHITE, 0.1));
  spire(p, 0, 0, 0.46, top + 28, [56, 52, 60][v], v === 2 ? '#6f8494' : LEAD);
  hang(p, house, 0.02, 0.61, 34, 8, 15);
}
function elfHouse(p, house, v) {
  // a hollow stump with a skin roof: the trunk goes on growing through it
  for (const [a, b] of [[-44, 0], [38, 8], [-14, 21], [22, 20]]) trunk(p, 0, 0, 2, [[a, -b], [a * 0.6, 3 - b * 0.6], [a * 0.3, 14]], 5, 12, BARK);
  p.tube(-0.02, 0.02, 0.66, 0, v === 1 ? 36 : 29, BARK, false);
  if (!p.shadow && p.limit > 30) {
    const { g, rng } = p, [x, y] = iso(-0.02, 0.02);
    for (let i = 0; i < 9; i++) { const a = -27 + i * 6.8, k = Math.sqrt(1 - (a / 31) ** 2) * 14; ink(g, [[x + a, y + k], [x + a + 1, y + k - 28]], rng, 1.4, INK, 1); }
    g.save();
    g.translate(x - 9, y + 13.6);
    g.transform(1, 0.18, 0, 1, 0, 0);
    gateway(g, 0, 6.6, 11, ELF, rng, TRIM[2], false);
    lancet(g, 19, -10, 5, 8, ELF);
    lancet(g, -14, -14, 4.4, 7, ELF);
    g.restore();
  }
  const top = v === 1 ? 35 : 28;
  trunk(p, 0.1, -0.1, top + 20, [[2, 0], [5, 16], [v === 2 ? 14 : -2, 34]], 10, 3, BARK);
  canopy(p, -0.02, 0.02, 0.86, top, 46, v === 2 ? '#74503d' : HIDE);
  for (const s of [-1, 1]) trunk(p, -0.02, 0.02, top + 38, [[-s * 3, -6], [s * 5, 9], [s * 10, 22]], 4, 1, BONES, false);
  moss(p, -0.28, 0.12, top + 19, 12, 5);
  if (v !== 2) antlers(p, 0.02, 0.05, top + 42, v ? 0.7 : 0.55);
  hang(p, house, 0.36, 0.62, top + 2, 9, 16, 'flat');
}
function undeadHouse(p, house, v) {
  // a family vault with its lid ajar and somebody still living in it
  p.box(-0.82, -0.7, 0.76, 0.7, 0, 5, stone, dark(BLACK, 0.2));
  p.box(-0.72, -0.58, 0.64, 0.58, 5, 26, v === 1 ? bonewall : stone, v === 1 ? BONES : BLACK);
  p.lit(-0.72, 0.58, 5, 1.36, 26, (c, w) => {
    gateway(c, w * 0.62, 6.4, 11, UNDEAD, p.rng, BONES);
    lancet(c, w * 0.2, -8, 6, 10, UNDEAD);
  });
  p.dark(0.64, 0.58, 5, 1.16, 26, (c, w) => { lancet(c, w * 0.32, -8, 5, 10, UNDEAD); lancet(c, w * 0.68, -8, 5, 10, UNDEAD); });
  if (v === 2) {
    p.box(-0.8, -0.66, 0.72, 0.66, 31, 7, stone, dark(BLACK, 0.1));
    dome(p, -0.04, 0, 0.58, 38, 30, CHINA, (g, cx, cy) => { cracks(g, cx - 4, cy - 14, 4, p.rng, 9, 1.1); fill(g, [[cx - 3, cy - 20], [cx + 4, cy - 16], [cx + 1, cy - 9], [cx - 5, cy - 12]], INK); });
    spike(p, -0.04, 0, 67, 17, 5);
  } else vault(p, -0.78, -0.64, 0.7, 0.64, 31, 30, BLACK, 4);
  for (const [x, y] of [[-0.76, 0.64], [0.7, 0.64], [0.7, -0.64]]) spike(p, x, y, 5, 44, 5);
  hang(p, house, -0.3, 0.6, 31, 8.5, 15);
  skull(p, 0.13, 0.64, 30, 0.7, LIGHT[3].hi);
}

// ---- fields -------------------------------------------------------------
const CROP = [
  null,
  { earth: '#6d6457', furrow: '#494237', ridge: '#948a76', path: '#b3ab9b' }, // pale barley in a stone garden
  { earth: '#4a4338', furrow: '#2c2f2b', ridge: '#6a5a44', path: '#5b5a3a' }, // bog berries between wet ditches
  { earth: '#46404a', furrow: '#29242c', ridge: '#655b66', path: '#574e58' }, // grave wheat among headstones
];
export function raceFarm(g, rng, house, done) {
  const c = CROP[house], grown = Math.max(0, (done - 0.35) / 0.65);
  const p = { g, rng, shadow: false, limit: 200 };
  const edge = [iso(-1.45, -1.45), iso(1.45, -1.45), iso(1.45, 1.45), iso(-1.45, 1.45)];
  fill(g, edge, c.earth);
  g.save();
  path(g, edge);
  g.clip();
  const rows = house === ELF ? 8 : 10;
  const row = (i) => -1.28 + (i * 2.56) / (rows - 1);
  for (let i = 0; i < rows; i++) {
    ink(g, [iso(-1.5, row(i) + 0.09), iso(1.5, row(i) + 0.09)], rng, house === ELF ? 6 : 3.4, c.furrow, 0.9);
    ink(g, [iso(-1.5, row(i) - 0.05), iso(1.5, row(i) - 0.05)], rng, 2, c.ridge, 0.9);
    if (house === ELF) for (let x = -1.4; x < 1.4; x += 0.34) ink(g, [iso(x, row(i) + 0.09), iso(x + 0.12, row(i) + 0.09)], rng, 1, '#8b9a8c', 0);
  }
  if (house === ANGEL) for (const k of [0, 1]) for (let t = -1.4; t < 1.4; t += 0.17) { // a cross of worn flagstones
    const [x, y] = k ? iso(t, 0) : iso(0, t);
    blob(g, x, y, 5, 2.6, INK);
    blob(g, x - 0.3, y - 0.5, 4.2, 2, mix(c.path, '#17130f', rng() * 0.25));
  }
  g.restore();
  const free = (x, y) => (house === ANGEL ? Math.abs(x) > 0.13 && Math.abs(y) > 0.13 && Math.hypot(x, y) > 0.36 : Math.hypot(x - 0.1, y - 0.2) > 0.2);
  if (grown > 0) for (let i = 0; i < rows; i++) for (let x = -1.32; x < 1.34; x += [0, 0.062, 0.17, 0.08][house]) {
    const y = row(i) + (rng() - 0.5) * 0.1;
    if (rng() > grown * 0.95 || !free(x, y)) continue;
    const [a, b] = iso(x, y), k = 0.5 + grown * 0.5;
    if (house === ANGEL) {
      const h = (9 + rng() * 6) * k, l = rng() * 3 - 1;
      limb(g, [[a, b + 1], [a + 0.4, b - h * 0.6]], 2, '#6b6250');
      limb(g, [[a, b], [a + l, b - h]], 1, '#d8ccaa');
      limb(g, [[a + l, b - h + 2.5], [a + l * 1.5, b - h - 2]], 2.3, rng() < 0.2 ? '#fff4d2' : '#cfbf92');
    } else if (house === ELF) {
      const r = (4 + rng() * 2.4) * k;
      blob(g, a, b - r * 0.6, r + 1.4, r + 0.6, INK);
      blob(g, a, b - r * 0.6, r, r * 0.8, '#4d5a35');
      blob(g, a - r * 0.3, b - r * 0.9, r * 0.5, r * 0.4, '#7e8a4a');
      for (let n = 0; n < 4; n++) blob(g, a + (rng() - 0.5) * r * 1.6, b - r * rng() * 1.3, 1.5, 1.5, n % 2 ? '#d8432f' : '#f07a55');
    } else {
      const h = (9 + rng() * 7) * k, l = 1 + rng() * 3;
      limb(g, [[a, b + 1], [a + l * 0.4, b - h * 0.7], [a + l, b - h]], 1.8, '#1d1820');
      limb(g, [[a, b], [a + l * 0.4, b - h * 0.7], [a + l, b - h]], 0.9, '#9a8f8c');
      limb(g, [[a + l * 0.7, b - h + 2], [a + l * 1.6, b - h - 1]], 2.4, rng() < 0.3 ? '#c79af0' : '#77618c');
    }
  }
  // border
  const last = Math.round(done * 9);
  for (const side of [0, 1]) for (let i = 0; i <= last; i++) {
    const [x, y] = side ? [1.45, 1.45 - i * 0.32] : [-1.45 + i * 0.32, 1.45];
    if (side === 0 && (i === 4 || i === 5)) continue;
    if (house === ANGEL) { if (rng() > 0.12) solidStone(p, x, y, 5 + rng() * 4, i % 3 === 0); }
    else if (house === ELF) { trunk(p, x, y, 0, [[-4, -1], [0, 6 + rng() * 5], [6, 9 + rng() * 5], [12 * 1, (side ? 8 : -3) + rng() * 3]], 4, 1.6, BARK, false); if (i % 3 === 1) moss(p, x, y, 8, 6, 3); }
    else { trunk(p, x, y, 0, [[0, -1], [-2, 8], [2, 14 + rng() * 5]], 4.4, 1, i % 2 ? BONES : dark(BONES, 0.25), false); if (i % 4 === 2) skull(p, x, y, 12, 0.55, LIGHT[3].hi); }
  }
  if (done < 1) return;
  if (house === ANGEL) { // what is left of the statue that watched the garden
    blob(g, 0, 1, 15, 8, INK);
    blob(g, 0, -1, 13, 6.6, '#b9b2a2');
    wing(p, 0, 0, 12, -1, 0.42);
    wing(p, 0, 0, 12, 1, 0.42);
    trunk(p, 0, 0, 2, [[0, -2], [0.6, 12], [0, 23]], 10, 5, WHITE, true);
    const [a, b] = iso(0, 0);
    symbolCloth(p, house, a, b - 17);
  } else if (house === ELF) {
    trunk(p, 0.1, 0.2, 0, [[0, -1], [1, 14], [-1, 26]], 5, 3.4, BARK);
    skull(p, 0.1, 0.2, 22, 0.6);
    antlers(p, 0.1, 0.2, 30, 0.5);
    symbolCloth(p, house, 3 * -1 + 0.8, 4.8 - 21);
  } else {
    trunk(p, 0.1, 0.2, 0, [[0, -1], [0, 26]], 3.4, 3, IRON, false);
    trunk(p, 0.1, 0.2, 18, [[-13, -3], [0, 1], [12, 5]], 3, 2, BONES, false);
    symbolCloth(p, house, -3.2, 4.8 - 19);
    skull(p, 0.1, 0.2, 21, 0.7, LIGHT[3].hi);
    for (const [x, y, h] of [[-1.05, -0.9, 13], [0.95, -0.55, 15], [-0.75, 0.95, 12]]) { // headstones
      const [a, b] = iso(x, y);
      shape(p, [[a - 6, b + 2], [a - 6, b - h], [a - 2, b - h - 4], [a + 3, b - h - 3], [a + 6, b - h + 3], [a + 6, b + 4]], '#77707c');
      ink(g, [[a - 2, b - h + 3], [a + 2, b - h + 3]], rng, 1.2);
      ink(g, [[a, b - h], [a, b - h + 8]], rng, 1.2);
    }
  }
}
// Silverleaf: pale tufts set apart in dark beds, never in a farm's furrows, with bundles of it hung up to dry.
export function silverleaf(g, rng, house, done) {
  const earth = ['#4b4844', '#625f58', '#3a4038', '#38333e'][house], grown = Math.max(0, (done - 0.25) / 0.75);
  const p = { g, rng, shadow: false, limit: 200 }, edge = [iso(-1.45, -1.45), iso(1.45, -1.45), iso(1.45, 1.45), iso(-1.45, 1.45)];
  fill(g, edge, earth);
  g.save();
  path(g, edge);
  g.clip();
  for (let i = 0; i < 130; i++) { const [x, y] = iso((rng() - 0.5) * 2.9, (rng() - 0.5) * 2.9); g.globalAlpha = 0.5; blob(g, x, y, 3 + rng() * 9, 1.5 + rng() * 3.5, rng() < 0.6 ? dark(earth, 0.45) : pale(earth, 0.14)); }
  g.restore();
  const last = Math.round(done * 9), kerb = (side, i) => (side ? [1.45, 1.45 - i * 0.32] : [-1.45 + i * 0.32, 1.45]);
  const spots = [];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) {
    const x = -1.26 + k * 0.47 + (i % 2) * 0.18 + (rng() - 0.5) * 0.08, y = -1.2 + i * 0.48 + (rng() - 0.5) * 0.08;
    if (Math.hypot(x - 0.1, y - 0.2) > 0.3) spots.push([x, y]);
  }
  for (const [x, y] of spots.sort((a, b) => a[0] + a[1] - b[0] - b[1])) {
    const [a, b] = iso(x, y);
    blob(g, a, b + 0.5, 9.5, 4.8, dark(earth, 0.6));
    blob(g, a - 0.6, b - 0.4, 8, 3.6, pale(earth, 0.1));
    if (grown <= 0) continue;
    const k = (0.35 + grown * 0.65) * (0.85 + rng() * 0.3), n = 7;
    for (const j of [0, 6, 1, 5, 2, 4, 3]) { // the outer leaves first, the upright one last
      const t = (j - (n - 1) / 2) / 3, l = (14 - Math.abs(t) * 3.4 + rng() * 2.6) * k, u = Math.sin(t * 1.15), v = Math.cos(t * 1.15), w = 2.5 * k;
      const tip = [a + u * l, b - v * l], mid = [a + u * l * 0.55, b - v * l * 0.55];
      const leaf = [[a, b], [mid[0] - v * w, mid[1] - u * w], tip, [mid[0] + v * w, mid[1] + u * w]];
      path(g, leaf); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
      fill(g, leaf, t > 0.4 ? '#6f828d' : t > 0 ? '#93a5ad' : '#b7c6cb');
      fill(g, [[a, b], leaf[1], tip], t > 0.4 ? '#8b9ea8' : '#dde8ea');
    }
    if (grown > 0.8 && rng() < 0.4) { blob(g, a, b - 15 * k, 2.5, 2.7, INK); blob(g, a, b - 15 * k, 1.6, 1.8, '#f4fbff'); }
  }
  for (const side of [0, 1]) for (let i = 0; i <= last; i++) {
    const [x, y] = kerb(side, i);
    if (side === 0 && (i === 4 || i === 5)) continue;
    if (house === HUMAN) { if (i % 3) solidStone(p, x, y, 3 + rng() * 3); else trunk(p, x, y, 0, [[0, -1], [0, 13]], 3.6, 2.8, IRON, false); }
    else if (house === ANGEL) { solidStone(p, x, y, 4); if (i % 3 === 0) lantern(p, x, y, 5, house, 0.8); }
    else if (house === ELF) { trunk(p, x, y, 0, [[-7, -1], [0, 7], [7, (side ? 9 : -3)]], 4.4, 2, BARK, false); if (i % 3 === 1) { blob(g, ...iso(x, y, 9), 4.6, 3, INK); blob(g, ...iso(x, y, 9.4), 3.6, 2.2, '#c9d4a8'); } }
    else spike(p, x, y, 0, i % 3 ? 9 + rng() * 4 : 18, 4.4, i % 3 ? BONES : IRON);
  }
  if (done < 1) return;
  const wood = TIMBER[house];
  for (const s of [-1, 1]) trunk(p, 0.1 + s * 0.24, 0.2 - s * 0.24, 0, [[0, -1], [0, 30]], 3.8, 3, wood, false);
  trunk(p, 0.1, 0.2, 29, [[-19, 0], [19, 0]], 3.4, 3, wood, false);
  for (const d of [-11, 11]) { // drying upside down
    const q = plane(p, 0.1, 0.2, 0);
    for (const s of [-4, 4, 0]) { const l = [q(d, 28), q(d + s - 2.4, 17), q(d + s * 1.3, 11), q(d + s + 2.4, 17)]; path(g, l); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); fill(g, l, s > 0 ? '#a3b5be' : '#e6eff1'); }
    limb(g, [q(d - 2, 25), q(d + 2, 25)], 2.2, '#8a5a3a');
  }
  symbolCloth(p, house, -3.2, 4.8 - 27);
}
function solidStone(p, x, y, h, tall) {
  const [a, b] = iso(x, y), k = tall ? h + 7 : h;
  shape(p, [[a - 6, b + 1], [a - 5.5, b - k], [a, b - k - 2], [a + 5.5, b - k + 1], [a + 6, b + 2], [a, b + 3.5]], tall ? '#d3cdbe' : mix('#b0a99a', '#17130f', p.rng() * 0.2));
}
const symbolCloth = (p, house, x, y) => banner(p.g, house, x, y, 11, 15, p.rng);

// ---- keeps --------------------------------------------------------------
function angelKeep(p, house) {
  const { rng } = p;
  p.box(-1.95, -1.95, 1.95, 1.95, 0, 6, stone, dark(WHITE, 0.35));
  p.box(-1.8, -1.8, -1.3, -1.3, 6, 74, stone, dark(WHITE, 0.1));
  spire(p, -1.55, -1.55, 0.34, 80, 50, LEAD, 0.45);
  // broken north tower, a fire kept burning in the stump
  p.box(1.15, -1.8, 1.75, -1.2, 6, 82, stone, WHITE);
  p.lit(1.15, -1.2, 40, 0.6, 48, (c, w) => lancet(c, w / 2, -14, 9, 24, house, TRIM[1]));
  p.crown(1.45, -1.5, 0.3, 88, WHITE, 20, 7);
  // nave
  p.box(-1.65, -1.65, 1.65, 1.5, 6, 32, stone, WHITE, '#847d70');
  p.box(-0.3, -1.2, 1.5, 0.6, 38, 36, stone, WHITE);
  p.lit(-0.3, 0.6, 38, 1.8, 36, (c, w) => [0.5, 0.68, 0.86].forEach((t) => lancet(c, w * t, -7, 6, 18, house, TRIM[1])));
  p.dark(1.5, 0.6, 38, 1.8, 36, (c, w) => { // rose window
    const x = w / 2, y = -17;
    blob(c, x, y, 13.5, 13.5, INK); blob(c, x, y, 12, 12, dark(WHITE, 0.3)); blob(c, x, y, 9.8, 9.8, LIGHT[1].lo); blob(c, x, y, 6, 6, LIGHT[1].hi);
    for (let i = 0; i < 6; i++) { const a = i * 0.524; ink(c, [[x - Math.cos(a) * 10, y - Math.sin(a) * 10], [x + Math.cos(a) * 10, y + Math.sin(a) * 10]], rng, 1.3); }
    blob(c, x, y, 2.6, 2.6, INK);
  });
  p.gable(-0.4, -1.28, 1.58, 0.68, 74, 46, LEAD, WHITE, 1);
  // the great tower with its wings
  wing(p, -0.75, -0.72, 96, -1, 1.45);
  wing(p, -0.35, -0.72, 96, 1, 1.45);
  p.box(-1.1, -1.1, 0.1, 0.1, 38, 76, stone, pale(WHITE, 0.05));
  p.lit(-1.1, 0.1, 38, 1.2, 76, (c, w) => {
    lancet(c, w * 0.5, -46, 12, 22, house, TRIM[1]);
    lancet(c, w * 0.16, -40, 4, 16, house);
    lancet(c, w * 0.84, -40, 4, 16, house);
  });
  p.dark(0.1, 0.1, 76, 1.2, 38, (c, w) => { lancet(c, w * 0.32, -8, 6, 20, house); lancet(c, w * 0.68, -8, 6, 20, house); });
  hang(p, house, -0.5, 0.11, 80, 19, 38);
  p.box(-1.18, -1.18, 0.18, 0.18, 114, 6, stone, dark(WHITE, 0.15));
  for (const [x, y] of [[-1.08, -1.08], [0.08, -1.08], [-1.08, 0.08], [0.08, 0.08]]) spire(p, x, y, 0.13, 120, 34, WHITE);
  spire(p, -0.5, -0.5, 0.62, 120, 104, LEAD);
  // flying buttresses down the lit side
  for (const x of [-1.5, 1.2]) {
    p.box(x - 0.11, 1.62, x + 0.11, 1.84, 6, 46, stone, pale(WHITE, 0.1));
    spire(p, x, 1.73, 0.17, 52, 26, WHITE);
  }
  for (const y of [1.2, -0.1]) {
    p.box(1.68, y - 0.11, 1.88, y + 0.11, 6, 42, stone, WHITE);
    spire(p, 1.78, y, 0.16, 48, 24, WHITE);
  }
  for (const v of [[[-1.5, 1.62, 50], [-1.3, 0.9, 74], [-0.95, 0.12, 90]], [[1.2, 1.62, 50], [1.02, 1.1, 60], [0.85, 0.62, 66]]]) beam(p, v, 7, 5, pale(WHITE, 0.1), false);
  p.lit(-1.65, 1.5, 6, 3.3, 32, (c, w) => [0.18, 0.26, 0.72, 0.8].forEach((t) => lancet(c, w * t, -8, 5.5, 15, house, TRIM[1])));
  p.dark(1.65, 1.5, 6, 3.1, 32, (c, w) => [0.26, 0.38, 0.62, 0.74].forEach((t) => lancet(c, w * t, -8, 5.5, 15, house)));
  // porch
  p.box(-0.55, 1.45, 0.55, 1.95, 0, 40, stone, pale(WHITE, 0.12));
  p.lit(-0.55, 1.95, 0, 1.1, 40, (c, w) => gateway(c, w / 2, 9.6, 17, house, rng, TRIM[1]));
  p.gable(-0.6, 1.4, 0.6, 2, 40, 20, LEAD, WHITE, 0);
  for (const x of [-0.55, 0.55]) { p.box(x - 0.1, 1.86, x + 0.1, 2.0, 0, 44, stone, pale(WHITE, 0.2)); spire(p, x, 1.92, 0.15, 44, 26, WHITE); lantern(p, x, 2, 26, house, 0.9); }
  hang(p, house, 1.67, 0.72, 40, 17, 32, 'dark');
}

function elfKeep(p, house) {
  const { rng } = p;
  for (const [a, b, w] of [[-112, 4, 12], [-86, -20, 15], [-40, -46, 16], [26, -48, 14], [84, -24, 15], [108, 0, 12]]) {
    trunk(p, 0, 0, 0, [[a, b], [a * 0.72, b * 0.72 + 7], [a * 0.42, b * 0.35 + 10], [a * 0.2, 30]], 5, w * 1.7, BARK);
  }
  // back boughs, then the trunk
  const limbTo = (z, pts, w, w1 = 2) => trunk(p, -0.35, -0.35, z, pts, w, w1, dark(BARK, 0.12));
  limbTo(118, [[8, 0], [40, 24], [66, 34], [82, 62]], 17);
  limbTo(118, [[50, 26], [60, 50], [54, 76]], 9);
  limbTo(118, [[-8, 0], [-36, 28], [-62, 34], [-84, 60]], 17);
  limbTo(118, [[-44, 30], [-48, 56], [-66, 80]], 9);
  trunk(p, -0.35, -0.35, 0, [[-6, -30], [-3, 20], [3, 70], [-4, 118], [6, 152], [2, 186], [12, 212]], 92, 5, BARK);
  for (const [a, b, c] of [[-22, 22, 44], [-9, 40, 60], [14, 30, 50], [2, 88, 34]]) if (!p.shadow && p.limit > b + c) { const q = plane(p, -0.35, -0.35, 0); ink(p.g, [q(a, b), q(a + 3, b + c / 2), q(a, b + c)], rng, 1.5, INK, 1.4); }
  limbTo(128, [[4, 0], [26, 40], [24, 66], [36, 88]], 11);
  limbTo(128, [[-4, 0], [-22, 36], [-20, 60], [-32, 84]], 11);
  for (const [a, b, z, r] of [[84, 0, 176, 25], [54, 0, 192, 20], [-86, 0, 174, 25], [-62, 0, 200, 20], [34, 0, 214, 18], [-30, 0, 212, 18], [4, 0, 208, 17], [46, 0, 156, 15], [-44, 0, 158, 15]]) moss(p, -0.35 + a / 64, -0.35 - a / 64, z, r, r * 0.5);
  // huts slung about the trunk
  const hut = (x, y, z, r, h, roof) => {
    if (z + 20 > p.limit) return;
    beam(p, [[x, y, z - 26], [x, y, z]], 4, 12, BARK);
    p.tube(x, y, r, z, h, BARK, false);
    if (!p.shadow) { const [a, b] = iso(x, y, z); lancet(p.g, a - r * 18, b + r * 14, 6, h * 0.55, house, TRIM[2]); lancet(p.g, a + r * 14, b + r * 17, 5, h * 0.5, house); }
    canopy(p, x, y, r * 1.35, z + h, r * 74, roof);
    moss(p, x - 0.1, y + 0.1, z + h + r * 26, r * 20, r * 8);
  };
  hut(0.95, -1.2, 62, 0.42, 20, HIDE);
  // longhouse in the roots
  p.box(0.1, -0.7, 1.55, 0.75, 0, 40, bark, BARK);
  p.dark(1.55, 0.75, 0, 1.45, 40, (c, w) => [0.25, 0.5, 0.75].forEach((t) => lancet(c, w * t, -12, 7, 15, house)));
  tent(p, 0.0, -0.82, 1.68, 0.88, 40, 44);
  moss(p, 0.75, 0.05, 72, 17, 8);
  hut(-1.3, 0.72, 34, 0.46, 20, '#7d4b38');
  // the hollow that serves as a gate, under a stag skull
  const [gx, gy] = [0.15, 1.45];
  for (const s of [-1, 1]) trunk(p, gx, gy, 0, [[s * 34, -8], [s * 25, 14], [s * 21, 38], [s * 6, 57], [s * -8, 60]], 19, 7, BARK);
  if (!p.shadow && p.limit > 56) {
    const { g } = p, [a, b] = iso(gx, gy);
    g.save();
    g.translate(a, b - 2);
    g.transform(1, 0.22, 0, 1, 0, 0);
    arch(g, 0, 19, 30, INK);
    const f = g.createLinearGradient(0, -52, 0, 2);
    f.addColorStop(0, '#171b10'); f.addColorStop(0.55, '#3f541f'); f.addColorStop(0.85, '#a9c456'); f.addColorStop(1, '#5d6b33');
    arch(g, 0, 16, 28, f);
    for (const x of [-9, 0, 8]) ink(g, [[x, -46], [x + 2, -30], [x - 1, -18]], rng, 2.2, INK, 1);
    g.restore();
  }
  skull(p, gx, gy, 50, 1.25, LIGHT[2].hi);
  antlers(p, gx, gy, 68, 1.05);
  hang(p, house, -0.52, 1.35, 62, 17, 36);
  hang(p, house, 1.2, 1.02, 40, 17, 32, 'dark');
  // stakes along the front
  for (let i = 0; i < 9; i++) if (i < 4 || i > 6) trunk(p, -1.85 + i * 0.42, 1.86, 0, [[0, -2], [-3, 12], [2, 22 + rng() * 9]], 7, 1, BARK, false);
  for (let i = 0; i < 9; i++) trunk(p, 1.86, 1.75 - i * 0.42, 0, [[0, -2], [3, 12], [-2, 22 + rng() * 9]], 7, 1, dark(BARK, 0.3), false);
  moss(p, -1.6, 1.8, 9, 13, 5);
}

function undeadKeep(p, house) {
  const { rng } = p;
  p.box(-1.95, -1.95, 1.95, 1.95, 0, 7, stone, dark(BLACK, 0.3));
  const needle = (x, y, r, h, top) => { p.box(x - r, y - r, x + r, y + r, 0, h, stone, BLACK); p.box(x - r - 0.05, y - r - 0.05, x + r + 0.05, y + r + 0.05, h, 5, stone, dark(BLACK, 0.2)); p.hip(x - r, y - r, x + r, y + r, h + 5, top, '#3b3646'); };
  needle(-1.5, -1.5, 0.27, 96, 66);
  needle(1.5, -1.5, 0.27, 84, 60);
  p.box(-1.65, -1.65, 1.65, 1.6, 7, 34, stone, BLACK, '#3a3540');
  p.dark(1.65, 1.6, 7, 3.25, 34, (c, w) => [0.2, 0.35, 0.65, 0.8].forEach((t) => lancet(c, w * t, -9, 6, 15, house)));
  p.lit(-1.65, 1.6, 7, 3.3, 34, (c, w) => [0.12, 0.25, 0.75, 0.88].forEach((t) => lancet(c, w * t, -9, 6, 15, house)));
  // throne tower under a cracked porcelain dome, clasped by a giant's ribs
  p.box(-0.95, -0.95, 0.95, 0.95, 41, 62, stone, pale(BLACK, 0.06));
  p.lit(-0.95, 0.95, 41, 1.9, 62, (c, w) => { lancet(c, w * 0.18, -16, 7, 26, house); lancet(c, w * 0.82, -16, 7, 26, house); });
  p.dark(0.95, 0.95, 41, 1.9, 62, (c, w) => [0.25, 0.5, 0.75].forEach((t) => lancet(c, w * t, -16, 7, 26, house)));
  p.box(-1.05, -1.05, 1.05, 1.05, 103, 7, stone, dark(BLACK, 0.2));
  dome(p, 0, 0, 0.95, 110, 62, CHINA, (g, cx, cy, rx, ry, h) => {
    // the face of the first prince, cast and broken
    const fx = cx - 6, eye = cy - h * 0.34;
    for (const s of [-1, 1]) {
      const e = fx + s * 11;
      fill(g, [[e - s * 7, eye + 2.5], [e, eye - 4], [e + s * 9, eye - 6.5], [e + s * 6, eye + 3], [e - s * 1, eye + 5]], INK);
      fill(g, [[e - s * 3, eye + 1.6], [e + s * 1, eye - 1.4], [e + s * 5.5, eye - 3], [e + s * 3, eye + 1.8]], LIGHT[3].hi);
      ink(g, [[fx + s * 3, eye - 8], [e + s * 1, eye - 11.5], [e + s * 11, eye - 13]], rng, 1.7);
    }
    fill(g, [[fx, eye - 6], [fx + 4.4, eye + 15], [fx - 0.6, eye + 16.5]], dark(CHINA, 0.45));
    ink(g, [[fx - 3.4, eye + 14.5], [fx, eye + 17], [fx + 4.4, eye + 14.5]], rng, 1.2);
    fill(g, [[fx - 9, eye + 24], [fx - 3, eye + 23], [fx, eye + 24], [fx + 3, eye + 23], [fx + 9, eye + 23.4], [fx + 2, eye + 26.4], [fx - 3, eye + 26.4]], '#3b2745');
    ink(g, [[fx - 12, eye + 23], [fx, eye + 24.6], [fx + 12, eye + 22]], rng, 1.3);
    fill(g, [[cx + 8, cy - h], [cx + 26, cy - h * 0.8], [cx + 19, cy - h * 0.5], [cx + 25, cy - h * 0.34], [cx + 12, cy - h * 0.55], [cx + 14, cy - h * 0.75]], INK);
    glow(g, cx + 18, cy - h * 0.66, 13, LIGHT[3].rgb, 0.95);
    cracks(g, cx + 14, cy - h * 0.5, 7, rng, 13, 1.2);
    cracks(g, cx - 22, cy - h * 0.3, 3, rng, 9, 1);
    ink(g, [[fx - 12, eye + 5], [fx - 13, eye + 19]], rng, 2, '#7d3fb5'); // a painted tear
  });
  for (const [x, y] of [[-0.62, -0.62], [0, -0.85], [0.7, -0.5], [0.85, 0.05], [0.62, 0.62], [0, 0.85], [-0.6, 0.62], [-0.85, 0]].sort((a, b) => a[0] + a[1] - b[0] - b[1])) spike(p, x * 0.62, y * 0.62, 158 - (x + y) * 4, x + y < 0 ? 42 : 32, 8, IRON, x * 5);
  for (const [i, y] of [-0.75, 0.05, 0.85].entries()) beam(p, [[1.72, y, 8], [1.86, y, 62], [1.45, y, 104], [0.85, y - 0.05, 118]], 11, 3, i % 2 ? dark(BONES, 0.3) : dark(BONES, 0.2), false);
  for (const x of [-0.95, 0.95]) beam(p, [[x * 1.1, 1.72, 8], [x * 1.16, 1.9, 62], [x * 1.05, 1.45, 104], [x * 0.7, 0.9, 120]], 12, 3, BONES, false);
  // front towers
  needle(-1.6, 1.6, 0.27, 66, 58);
  needle(1.6, 1.6, 0.27, 56, 52);
  for (const [x, y, z] of [[-1.6, 1.87, 46], [1.6, 1.87, 38]]) { if (p.limit > z + 20 && !p.shadow) { const [a, b] = iso(x, y, z); lancet(p.g, a, b, 5, 13, house); } }
  // the gate is a mouth
  p.box(-0.62, 1.55, 0.62, 1.95, 0, 48, stone, pale(BLACK, 0.08));
  p.lit(-0.62, 1.95, 0, 1.24, 48, (c, w) => {
    gateway(c, w / 2, 12, 17, house, rng, BONES, false);
    for (let i = -3; i <= 3; i++) { fill(c, [[w / 2 + i * 3.6 - 1.9, -29 + Math.abs(i) * 2.4], [w / 2 + i * 3.6, -19 + Math.abs(i)], [w / 2 + i * 3.6 + 1.9, -29 + Math.abs(i) * 2.4]], '#efe4c6'); fill(c, [[w / 2 + i * 3.6 - 1.9, 0], [w / 2 + i * 3.6, -7], [w / 2 + i * 3.6 + 1.9, 0]], '#efe4c6'); }
  });
  skull(p, 0, 1.97, 38, 1.7, LIGHT[3].hi);
  for (const s of [-1, 1]) trunk(p, 0, 1.97, 54, [[s * 8, 0], [s * 20, 5], [s * 24, 19]], 6, 1, BONES, false);
  for (const x of [-0.62, 0.62]) spike(p, x, 1.96, 48, 24, 6);
  hang(p, house, -1.02, 1.63, 40, 15, 30);
  hang(p, house, 1.67, 0.45, 40, 18, 34, 'dark');
}

// ---- the one special building -------------------------------------------
function masons(p, house) {
  const { rng } = p;
  // open shed over half-cut stone
  for (const [x, y] of [[-1.25, -1.25], [0.35, -1.25], [-1.25, -0.1]]) p.box(x - 0.07, y - 0.07, x + 0.07, y + 0.07, 0, 40, planks, WOOD);
  p.box(-1.1, -1.05, -0.5, -0.45, 0, 19, stone, pale(STONE, 0.2));
  p.box(-0.35, -1.0, 0.15, -0.55, 0, 12, stone, pale(STONE, 0.12));
  // a statue half out of its block
  trunk(p, -0.55, -0.35, 0, [[0, 0], [1, 14], [0, 26]], 15, 9, '#a9a294', false);
  skullless(p, -0.55, -0.35, 28);
  p.box(0.28, -0.17, 0.42, -0.03, 0, 40, planks, WOOD);
  p.gable(-1.42, -1.42, 0.52, 0.08, 40, 30, '#6b5a48', WOOD, 5);
  // treadwheel crane
  p.box(0.62, -1.1, 1.3, -0.42, 0, 12, stone, STONE);
  trunk(p, 0.96, -0.76, 12, [[-18, 0], [0, 88]], 7, 5, WOOD);
  trunk(p, 0.96, -0.76, 12, [[18, 0], [0, 88]], 7, 5, WOOD);
  if (p.limit > 60 && !p.shadow) {
    const { g } = p, [a, b] = iso(0.96, -0.76, 36);
    const hoop = (r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(a, b, r * 0.8, r, 0, 0, 7); g.stroke(); };
    hoop(21, 7, INK); hoop(21, 4.4, WOOD); hoop(18, 1.2, INK);
    for (let i = 0; i < 6; i++) { const t = i * 0.524 + 0.2; limb(g, [[a - Math.cos(t) * 16, b - Math.sin(t) * 20], [a + Math.cos(t) * 16, b + Math.sin(t) * 20]], 2, dark(WOOD, 0.2)); }
    blob(g, a, b, 3.6, 4, INK);
  }
  beam(p, [[1.15, -1.15, 78], [0.96, -0.76, 101], [0.62, 0.72, 124]], 7, 4.6, WOOD);
  if (p.limit > 124 && !p.shadow) ink(p.g, [iso(1.1, -1.05, 82), iso(0.96, -0.76, 114), iso(0.62, 0.72, 124)], rng, 1.3, '#2b2520', 0);
  // the yard: dressed blocks, a chisel bench, chips
  p.box(-1.3, 0.55, -0.8, 1.0, 0, 13, stone, pale(STONE, 0.18));
  p.box(-0.76, 0.55, -0.3, 1.0, 0, 13, stone, pale(STONE, 0.1));
  p.box(-1.08, 0.6, -0.56, 1.0, 13, 12, stone, pale(STONE, 0.24));
  p.box(-0.05, 1.0, 0.45, 1.32, 0, 10, planks, WOOD);
  p.box(0.05, 1.06, 0.3, 1.26, 10, 9, stone, pale(STONE, 0.28));
  if (!p.shadow && p.limit > 26) { const q = plane(p, 0.2, 1.16, 19); limb(p.g, [q(2, 0), q(10, 9)], 3.6, INK); limb(p.g, [q(2, 0), q(10, 9)], 1.8, '#a58a66'); fill(p.g, [q(-3, 0), q(1, 6), q(6, 4), q(2, -3)], '#55545a'); }
  pile(p, 1.12, 1.0, 13, '#a19b8f', 12, 0.45);
  standard(p, house, -1.36, 1.34, 44);
}
const skullless = (p, x, y, z) => { const [a, b] = at(p, x, y, z); blob(p.g, a, b, 5, 6, p.shadow ? '#000' : INK); if (!p.shadow) blob(p.g, a, b, 4, 5, '#b5ae9f'); };

function shrine(p, house) {
  const { rng } = p;
  for (const [i, r] of [1.38, 1.18, 0.98].entries()) p.tube(0, 0, r, i * 5, 5, dark(WHITE, 0.22 - i * 0.08), false);
  if (!p.shadow) { const [a, b] = iso(0, 0, 15); blob(p.g, a, b, 44, 22, pale(WHITE, 0.05)); outline(p.g, Array.from({ length: 24 }, (_, i) => [a + Math.cos(i * 0.2618) * 34, b + Math.sin(i * 0.2618) * 17]), rng, 1); }
  const post = (a, h) => { const x = Math.cos(a) * 0.86, y = Math.sin(a) * 0.86; p.tube(x, y, 0.15, 15, 5, WHITE, false); p.tube(x, y, 0.1, 20, h, pale(WHITE, 0.1), h < 45); };
  const ring = (from, to) => {
    if (p.limit < 74) return;
    const pts = Array.from({ length: 13 }, (_, i) => { const a = from + ((to - from) * i) / 12; return [Math.cos(a) * 0.86, Math.sin(a) * 0.86]; });
    shape(p, [...pts.map(([x, y]) => at(p, x, y, 66)), ...[...pts].reverse().map(([x, y]) => at(p, x, y, 76))], WHITE, 1.2);
  };
  // columns behind, wings, the bowl, columns in front
  for (const a of [3.4, 4.2, 5]) post(a, 48);
  ring(2.6, 5.6);
  wing(p, -0.15, -0.45, 44, -1, 1.2);
  wing(p, 0.15, -0.45, 44, 1, 1.2);
  p.tube(0, 0, 0.24, 15, 18, WHITE, false);
  p.tube(0, 0, 0.46, 33, 8, GOLD);
  if (!p.shadow && p.limit > 41) { const [a, b] = iso(0, 0, 41); blob(p.g, a, b, 17, 8, '#ffcf6a'); for (let i = 0; i < 16; i++) blob(p.g, a + (rng() - 0.5) * 26, b + (rng() - 0.5) * 9, 2.6, 2, i % 3 ? '#e07a24' : '#4a2416'); }
  post(2.55, 48);
  post(5.85, 26);
  post(0.75, 13);
  post(1.65, 30);
  lantern(p, Math.cos(0.75) * 0.86, Math.sin(0.75) * 0.86, 34, house, 1.1);
  pile(p, 0.95, 1.05, 11, WHITE, 9, 0.4);
  hang(p, house, -0.72, 0.62, 66, 13, 28, 'flat');
  standard(p, house, 1.32, 0.2, 44);
}

function grove(p, house) {
  const { rng } = p;
  for (const [a, b] of [[-78, 2], [-58, -22], [-16, -40], [40, -32], [76, -6]]) trunk(p, 0, 0, 0, [[a, b], [a * 0.6, b * 0.6 + 6], [a * 0.25, 18]], 4, 19, BARK);
  const b = (pts, w, w1 = 2) => trunk(p, -0.2, -0.2, 0, pts, w, w1, BARK);
  b([[6, 50], [34, 66], [54, 92]], 14);
  b([[-6, 46], [-32, 66], [-56, 86]], 15);
  b([[-2, -20], [-7, 24], [6, 54], [-2, 84], [8, 112]], 48, 6);
  if (!p.shadow && p.limit > 50) { // a face the years have worn into it
    const [x, y] = plane(p, -0.2, -0.2)(-3, 26), { g } = p;
    for (const s of [-1, 1]) { blob(g, x + s * 6.5, y - 5, 4, 2.8, INK, s * 0.4); blob(g, x + s * 6.5, y - 4.6, 2, 1.4, LIGHT[2].hi, s * 0.4); }
    blob(g, x, y + 7, 5.5, 3.4, INK);
    ink(g, [[x - 13, y - 12], [x - 4, y - 8], [x, y + 2], [x + 4, y - 8], [x + 12, y - 11]], rng, 1.6);
  }
  for (const [a, z, r] of [[56, 92, 25], [-58, 88, 26], [34, 108, 24], [-34, 110, 25], [2, 124, 28], [20, 86, 16], [-18, 84, 15]]) moss(p, -0.2 + a / 64, -0.2 - a / 64, z, r, r * 0.58, a === 2 ? '#a83a2e' : MOSS);
  for (const [x, y] of [[-1.25, 0.55], [-0.62, 1.2], [1.2, -0.2]]) { // saplings
    trunk(p, x, y, 0, [[0, -1], [2, 13], [-1, 26]], 5, 1.5, BARK, false);
    moss(p, x, y, 27, 10, 6);
  }
  for (const [x, y, h] of [[-1.2, -0.75, 24], [1.05, 0.55, 26]]) { // carved stones
    const q = plane(p, x, y);
    shape(p, [q(-7, -1), q(-6, h - 4), q(1, h), q(7, h - 7), q(8, -2)], '#8d897c', 1.2);
    if (!p.shadow) { ink(p.g, [q(-3, h - 8), q(2, h - 12), q(-2, h - 16), q(3, 4)], rng, 1.8, LIGHT[2].lo); }
  }
  // cut limbs, stacked, with an axe in the block
  for (let i = 0; i < 6; i++) beam(p, [[0.1 + (i > 3 ? 0.08 : 0), 1.0 + (i % 4) * 0.12 - (i > 3 ? -0.06 : 0), i > 3 ? 11 : 4], [0.82, 1.0 + (i % 4) * 0.12 + (i > 3 ? 0.06 : 0), i > 3 ? 11 : 4]], 7, 7, '#8a7258', false);
  if (!p.shadow) for (let i = 0; i < 6; i++) { const [x, y] = at(p, 0.84, 1.0 + (i % 4) * 0.12 + (i > 3 ? 0.06 : 0), i > 3 ? 11 : 4); blob(p.g, x, y, 4.4, 4.6, INK); blob(p.g, x, y, 3.2, 3.4, '#d0b387'); blob(p.g, x, y, 1.3, 1.4, '#8a6a45'); }
  standard(p, house, -1.36, 1.3, 46);
}

function ossuary(p, house) {
  const { rng } = p;
  p.box(-1.35, -1.35, 1.35, 1.35, 0, 6, stone, dark(BLACK, 0.2));
  p.box(-1.15, -1.15, 1.15, 1.15, 6, 24, bonewall, BONES, '#3a3540');
  p.box(-0.88, -0.88, 0.88, 0.88, 30, 20, bonewall, BONES, '#3a3540');
  p.box(-0.6, -0.6, 0.6, 0.6, 50, 16, bonewall, pale(BONES, 0.1), '#3a3540');
  for (const [x, y] of [[-1.15, -1.15], [1.15, -1.15]]) spike(p, x, y, 30, 34, 7);
  for (const [x, y] of [[-0.88, 0.88], [0.88, 0.88], [0.88, -0.88]]) spike(p, x, y, 50, 24, 6);
  // the great skull at the top, wearing iron
  if (p.limit > 100) {
    skull(p, 0, 0, 60, 2.9, LIGHT[3].hi);
    for (let i = -2; i <= 2; i++) spike(p, 0.05 * i, -0.05 * i, 101 - Math.abs(i) * 3, 18 - Math.abs(i) * 2, 6, IRON, i * 2.5);
  }
  p.box(-0.42, 1.05, 0.42, 1.38, 0, 34, stone, BLACK);
  p.lit(-0.42, 1.38, 0, 0.84, 34, (c, w) => gateway(c, w / 2, 8, 13, house, rng, BONES));
  for (const s of [-1, 1]) beam(p, [[s * 0.52, 1.4, 0], [s * 0.7, 1.42, 26], [s * 0.4, 1.42, 48], [s * 0.08, 1.42, 52]], 8, 2, BONES, false);
  for (const y of [0.75, -0.55]) beam(p, [[1.4, y, 0], [1.46, y, 28], [1.1, y, 50], [0.92, y, 54]], 8, 2, dark(BONES, 0.3), false);
  // coffins waiting their turn
  p.box(-1.32, 1.1, -0.66, 1.34, 6, 9, planks, '#4e4550');
  hang(p, house, 1.17, 0.3, 31, 15, 24, 'dark');
  hang(p, house, -0.88, 1.17, 31, 13, 20);
}

export const SPECIAL = { masons, shrine, grove, ossuary };
export const COMMON = { barracks, market, post, forge, works, lodge };
export const HOMES = [null, angelHouse, elfHouse, undeadHouse];
export const KEEPS = [null, angelKeep, elfKeep, undeadKeep];
