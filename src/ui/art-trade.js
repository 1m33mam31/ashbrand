// Markets, trading posts, way stones and treasure; what each race lays on the ground round its buildings, and what an age adds.
import { EMPIRES, INK, blob, dark, fill, glow, ink, iso, limb, mix, outline, pale, path, planks, soil, solids, sprite, stone, timber } from './art.js';
import {
  ANGEL, BARK, BLACK, BONES, ELF, GOLD, HIDE, HUMAN, IRON, LEAD, LIGHT, MOSS, SLATE, STONE, TIMBER, UNDEAD, WHITE, WOOD, antlers, arch, at, bark,
  beam, canopy, dome, door, gateway, hang, lancet, lantern, moss, pile, plane, shape, skull, spike, spire, standard, trunk, vault, wheel,
} from './art-kit.js';

const CLOTH = EMPIRES.map((e) => e.colour), STRIPE = ['#8f3a2c', '#eee6d2', '#7a6a3e', '#33303a'];

// A striped cloth on poles, high at the back and low where the buyers stand; undead and elf cloth is torn.
function awning(p, house, x0, y0, x1, y1, z, drop = 13) {
  const wood = TIMBER[house];
  for (const [x, y, h] of [[x0, y0, z + drop], [x1, y0, z + drop], [x0, y1, z], [x1, y1, z]]) trunk(p, x, y, 0, [[0, -1], [0, h]], 3.2, 2.6, house === UNDEAD ? BONES : wood, false);
  if (p.limit < z + drop) return;
  const n = 7, edge = (i, y, h) => at(p, x0 - 0.08 + ((x1 - x0 + 0.16) * i) / n, y, h);
  if (p.shadow) return shape(p, [edge(0, y0, z + drop), edge(n, y0, z + drop), edge(n, y1, z), edge(0, y1, z)], '#000');
  const ragged = house > ANGEL;
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? STRIPE[house] : CLOTH[house], a = edge(i, y1 + 0.1, z), b = edge(i + 1, y1 + 0.1, z), hem = ragged ? 3 + p.rng() * 6 : 5;
    const strip = [edge(i, y0, z + drop), edge(i + 1, y0, z + drop), b, ragged ? [(a[0] + b[0]) / 2 + 1, (a[1] + b[1]) / 2 + hem] : [b[0], b[1] + 4], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (ragged ? hem - 3 : 6)], [a[0], a[1] + (ragged ? 1 : 4)], a];
    fill(p.g, strip, c);
    fill(p.g, [a, b, ...strip.slice(3, 6)], dark(c, 0.3));
    outline(p.g, strip, p.rng, 0.9);
  }
}
const crate = (p, x, y, z, s = 0.15, c = '#9a7a54') => p.box(x - s, y - s, x + s, y + s, z, s * 72, planks, c);
const barrel = (p, x, y, z = 0, c = '#7d5f42') => { p.tube(x, y, 0.15, z, 13, c); };
function sack(p, x, y, z = 0, c = '#b8a47c', s = 1) {
  const q = plane(p, x, y, z);
  shape(p, [q(-6 * s, 0), q(-6.6 * s, 6 * s), q(-2.4 * s, 10 * s), q(-3.4 * s, 13 * s), q(3 * s, 13 * s), q(2.2 * s, 10 * s), q(6.4 * s, 6 * s), q(5.6 * s, -1.4 * s)], c, 1);
  if (!p.shadow) { fill(p.g, [q(1.6 * s, 9 * s), q(6 * s, 6 * s), q(5.2 * s, -0.8 * s), q(1.4 * s, -0.6 * s)], dark(c, 0.34)); limb(p.g, [q(-2.8 * s, 10.4 * s), q(2.6 * s, 10.4 * s)], 1.3, INK); }
}
// Fruit, fish, bread or bones heaped on a board.
function heap(p, x, y, z, colours, n = 9) {
  if (p.shadow || z > p.limit) return;
  const [a, b] = iso(x, y, z);
  for (let i = 0; i < n; i++) { const u = a + (p.rng() - 0.5) * 15, v = b - p.rng() * 4 + (u - a) * 0.3; blob(p.g, u, v, 3, 2.7, INK); blob(p.g, u, v - 0.3, 2.1, 1.8, colours[i % colours.length]); }
}
const WARES = [['#c25a2c', '#e0a640', '#7f9a4a'], ['#e9dcb8', '#d8a94c', '#c9714a'], ['#d8432f', '#8aa04a', '#b98a5a'], ['#e6dcc3', '#a78fc4', '#77707c']];
function stall(p, house, x0, y0, x1, y1, z) {
  const my = y1 - 0.18;
  p.box(x0 + 0.06, my - 0.16, x1 - 0.06, my + 0.1, 0, 14, house === UNDEAD ? planks : house === ELF ? bark : planks, [WOOD, '#a59a84', BARK, '#5d4a48'][house]);
  heap(p, x0 + (x1 - x0) * 0.28, my, 15, WARES[house]);
  heap(p, x0 + (x1 - x0) * 0.72, my, 15, [...WARES[house]].reverse());
  awning(p, house, x0, y0, x1, y1, z);
}
// The great scales say "market" in every race.
function scales(p, x, y, z, s = 1, metal = GOLD) {
  if (z + 20 * s > p.limit) return;
  const q0 = plane(p, x, y, z), q = (a, b) => q0(a * s, b * s);
  if (p.shadow) return shape(p, [q(-1.5, 0), q(-1.5, 24), q(1.5, 24), q(1.5, 0)], '#000');
  for (const [w, c] of [[2.4, INK], [0, metal]]) {
    limb(p.g, [q(0, 0), q(0, 25)], 2.6 * s + w, c);
    limb(p.g, [q(-14, 19), q(0, 22), q(14, 23.5)], 2.4 * s + w, c);
  }
  for (const [a, b] of [[-14, 19], [14, 23.5]]) {
    limb(p.g, [q(a - 5.4, b - 13), q(a, b), q(a + 5.4, b - 13)], 1.1, INK);
    shape(p, [q(a - 7, b - 12.6), q(a + 7, b - 12.6), q(a + 3.6, b - 17.4), q(a - 3.6, b - 17.4)], metal, 1);
  }
  blob(p.g, ...q(0, 25.6), 3.6 * s, 3.6 * s, INK); blob(p.g, ...q(0, 25.6), 2.2 * s, 2.2 * s, pale(metal, 0.3));
}

const MARKETS = [
  function human(p, house) { // the weigh-house, with stalls crowding round it
    p.box(-1.28, -1.3, 0.12, -0.08, 0, 36, stone, STONE);
    p.lit(-1.28, -0.08, 0, 1.4, 36, (c, w) => { gateway(c, w * 0.5, 9, 13, house, p.rng, pale(STONE, 0.25), false); lancet(c, w * 0.15, -13, 5, 10, house); lancet(c, w * 0.86, -13, 5, 10, house); });
    p.box(-1.36, -1.38, 0.2, 0, 36, 22, timber, '#b5a78c');
    p.lit(-1.36, 0, 36, 1.56, 22, (c, w) => [0.25, 0.75].forEach((t) => lancet(c, w * t, -6, 6, 9, house)));
    p.dark(0.2, 0, 36, 1.38, 22, (c, w) => [0.3, 0.7].forEach((t) => lancet(c, w * t, -6, 6, 9, house)));
    p.hip(-1.48, -1.5, 0.32, 0.12, 58, 46, SLATE);
    scales(p, -0.5, 0.04, 37, 0.86);
    stall(p, house, 0.52, -1.25, 1.34, -0.4, 27);
    stall(p, house, -1.3, 0.35, -0.3, 1.12, 27);
    stall(p, house, 0.22, 0.42, 1.24, 1.16, 27);
    barrel(p, 1.32, 0.12); barrel(p, 1.3, -0.2); crate(p, -0.05, 1.28, 0); crate(p, 0.3, 1.34, 0, 0.12); sack(p, -1.34, 1.34);
  },
  function angel(p, house) { // a round counting-house under a gilded dome
    p.box(-1.36, -1.36, 0.62, 0.62, 0, 5, stone, dark(WHITE, 0.25));
    p.tube(-0.37, -0.37, 0.86, 5, 36, WHITE, false);
    if (!p.shadow && p.limit > 34) { const [x, y] = iso(-0.37, -0.37, 5); for (const a of [-26, -9, 11, 27]) { const k = Math.sqrt(1 - (a / 39) ** 2) * 19; p.g.save(); p.g.translate(x + a, y + k); if (a === -9) gateway(p.g, 0, 6.4, 12, house, p.rng, pale(WHITE, 0.4), false); else lancet(p.g, 0, -7, 6, 16, house, pale(WHITE, 0.35)); p.g.restore(); } }
    p.tube(-0.37, -0.37, 0.94, 41, 6, pale(WHITE, 0.1), false);
    dome(p, -0.37, -0.37, 0.84, 47, 34, '#b98e46', (g, cx, cy, rx, ry, h) => { for (let i = -3; i <= 3; i++) ink(g, [[cx + i * rx * 0.3, cy + 8], [cx + i * rx * 0.2, cy - h * 0.6], [cx, cy - h]], p.rng, 1.3); });
    spire(p, -0.37, -0.37, 0.15, 80, 24, WHITE);
    stall(p, house, 0.72, -1.24, 1.38, -0.42, 27);
    stall(p, house, -1.3, 0.5, -0.42, 1.2, 27);
    scales(p, 0.7, 0.75, 13, 1); p.box(0.45, 0.5, 0.95, 1.0, 0, 13, stone, pale(WHITE, 0.15)); scales(p, 0.7, 0.75, 13, 1.1);
    sack(p, 0.2, 1.26, 0, '#d8cdb0'); sack(p, 0.42, 1.34, 0, '#c2b492', 0.8); lantern(p, 1.34, 1.3, 0, house, 1.2); hang(p, house, -0.1, 0.63, 44, 11, 18, 'flat');
  },
  function elf(p, house) { // a felled giant, its rings worn smooth by a hundred years of haggling
    for (const [a, b] of [[-76, 6], [-56, -20], [58, -22], [78, 4], [30, 32], [-34, 30]]) trunk(p, -0.1, -0.1, 0, [[a, -b], [a * 0.68, 6 - b * 0.6], [a * 0.44, 20]], 5, 17, BARK);
    trunk(p, -0.85, -0.95, 0, [[0, 0], [-6, 40], [4, 74], [26, 92], [48, 92]], 20, 3, BARK);
    trunk(p, -0.85, -0.95, 60, [[0, 0], [-16, 16], [-20, 34]], 8, 2, BARK);
    moss(p, -1.05, -0.8, 96, 17, 8); moss(p, -0.6, -1.0, 92, 15, 7);
    p.tube(-0.1, -0.1, 1.04, 0, 25, BARK, false);
    if (p.limit > 25 && !p.shadow) {
      const [x, y] = iso(-0.1, -0.1, 25);
      blob(p.g, x, y, 47, 23.5, INK); blob(p.g, x, y, 45.6, 22.4, '#b59468');
      for (const r of [38, 30, 21, 12, 5]) { p.g.strokeStyle = '#6f5338'; p.g.lineWidth = 1.2; p.g.beginPath(); p.g.ellipse(x + 2, y, r, r / 2, 0.06, 0, 7); p.g.stroke(); }
      ink(p.g, [[x + 2, y], [x + 26, y + 12], [x + 34, y + 14]], p.rng, 1.6);
      for (const [u, v, c] of [[-22, -3, WARES[2]], [-4, 9, ['#8aa04a', '#d9cba6']], [22, -5, ['#b98a5a', '#d8432f']]]) for (let i = 0; i < 8; i++) { const a = x + u + (p.rng() - 0.5) * 15, b = y + v + (p.rng() - 0.5) * 7; blob(p.g, a, b, 3.1, 2.8, INK); blob(p.g, a, b - 0.3, 2.2, 1.9, c[i % c.length]); }
    }
    if (p.limit > 88) for (const [x, y, z] of [[-0.42, -1.22, 66], [-0.2, -1.4, 72]]) { const q = plane(p, x, y, z); if (!p.shadow) { limb(p.g, [q(0, 20), q(0, 8)], 1.2, INK); shape(p, [q(-3, 8), q(3, 8), q(5, 1), q(0, -4), q(-5, 1)], LIGHT[2].hi, 1); } }
    canopy(p, 0.95, -0.75, 0.52, 36, 28, HIDE); for (const [x, y] of [[0.6, -0.5], [1.25, -0.5]]) trunk(p, x, y, 0, [[0, 0], [0, 36]], 3, 2.6, BARK, false);
    stall(p, house, -1.36, 0.62, -0.44, 1.28, 26);
    scales(p, 0.9, 0.85, 2, 1.15, BONES);
    sack(p, 1.3, 0.4, 0, '#7d7a4a'); sack(p, 0.35, 1.34, 0, '#96744c'); antlers(p, 0.3, -0.75, 26, 0.5);
  },
  function undead(p, house) { // coffin-lid counters between the tombs, and a gibbet to hang the lamps on
    p.box(-1.3, -1.3, 0.1, -0.35, 0, 30, stone, BLACK);
    p.lit(-1.3, -0.35, 0, 1.4, 30, (c, w) => { gateway(c, w * 0.5, 8, 12, house, p.rng, BONES); lancet(c, w * 0.16, -8, 5, 11, house); lancet(c, w * 0.84, -8, 5, 11, house); });
    vault(p, -1.36, -1.36, 0.16, -0.29, 30, 30, BLACK, 5);
    trunk(p, 0.55, -0.55, 0, [[0, 0], [-2, 40], [0, 92]], 7, 4, IRON, false);
    beam(p, [[0.15, -0.15, 80], [0.55, -0.55, 88], [0.95, -0.95, 80]], 4.6, 4.6, IRON, false);
    for (const [x, y, z] of [[0.15, -0.15, 52], [0.95, -0.95, 52]]) { if (!p.shadow && p.limit > 82) { const q = plane(p, x, y, z); limb(p.g, [q(0, 27), q(0, 14)], 1.4, INK); } if (p.limit > 82) lantern(p, x, y, z, house, 1.25); }
    skull(p, 0.55, -0.55, 88, 0.9, LIGHT[3].hi);
    stall(p, house, 0.6, -0.42, 1.36, 0.28, 25);
    stall(p, house, -1.3, 0.3, -0.35, 1.1, 27);
    scales(p, 0.32, 0.62, 2, 1.2, '#a9a3b4');
    p.box(0.5, 0.82, 1.28, 1.16, 0, 9, planks, '#5d4a48'); heap(p, 0.75, 1, 10, WARES[3]); heap(p, 1.08, 1, 10, ['#e6dcc3', '#8d6bb0']);
    pile(p, -0.1, 1.3, 9, BONES, 9, 0.5); spike(p, -1.36, 1.34, 0, 34, 5); spike(p, 1.4, -1.36, 0, 40, 5);
  },
];
export const market = (p, house) => MARKETS[house](p, house);

// ---- way stones and the posts built on them --------------------------------
// A leaning stone from before all four races, cut with a road that winds upwards.
function menhir(p, x, y, z, h, light = '#ffe6a8') {
  if (z + h * 0.4 > p.limit) return;
  const q = plane(p, x, y, z), k = h / 60;
  shape(p, [q(-11 * k, -3), q(-12 * k, h * 0.45), q(-8 * k, h * 0.88), q(-1 * k, h), q(6 * k, h * 0.93), q(10 * k, h * 0.5), q(11 * k, 0), q(3 * k, -5)], '#98938a', 1.5);
  if (p.shadow) return;
  const { g, rng } = p;
  fill(g, [q(1 * k, h * 0.97), q(6 * k, h * 0.93), q(10 * k, h * 0.5), q(11 * k, 0), q(3 * k, -5), q(5 * k, h * 0.45)], '#57534f');
  for (const [w, c] of [[4.4, INK], [2.2, light]]) limb(g, [q(-5 * k, h * 0.12), q(0, h * 0.24), q(-6 * k, h * 0.36), q(1 * k, h * 0.5), q(-5 * k, h * 0.64), q(-1 * k, h * 0.78)], w, c);
  for (const t of [0.2, 0.55, 0.85]) ink(g, [q(-10 * k, h * t), q(-7 * k, h * t - 4)], rng, 1);
}
const POSTS = [
  function human(p, house) {
    p.box(-0.9, -0.9, 0.9, 0.9, 0, 5, stone, dark(STONE, 0.2));
    menhir(p, -0.42, -0.42, 5, 74);
    p.box(-0.05, -0.72, 0.74, 0.1, 5, 23, timber, '#b5a78c');
    p.lit(-0.05, 0.1, 5, 0.79, 23, (c, w) => { door(c, w * 0.3, 9, 15, p.rng, '#5a4634'); lancet(c, w * 0.74, -7, 6, 7, house); });
    p.gable(-0.18, -0.86, 0.86, 0.24, 28, 27, '#6b5a48', '#b5a78c', 3);
    trunk(p, -0.5, 0.62, 5, [[0, 0], [0, 50]], 4, 3.4, WOOD, false);
    if (p.limit > 50) for (const [z, d, c] of [[42, -1, '#a98a5e'], [32, 1, '#8f7148'], [22, -1, '#a98a5e']]) { const q = plane(p, -0.5, 0.62, z); shape(p, [q(-5 * d, 4), q(12 * d, 4), q(17 * d, 0), q(12 * d, -4), q(-5 * d, -4)], c, 1.1); if (!p.shadow) limb(p.g, [q(-1 * d, 0), q(10 * d, 0)], 1.1, INK); }
    crate(p, 0.3, 0.62, 5, 0.17); crate(p, 0.32, 0.6, 17, 0.12); barrel(p, 0.68, 0.62, 5); wheel(p, house, 0.92, 0.95, 9); hang(p, house, 0.75, -0.3, 27, 11, 18, 'dark');
  },
  function angel(p, house) { // the stone stands in a chapel of its own
    for (const [i, r] of [0.94, 0.8].entries()) p.box(-r, -r, r, r, i * 4, 4, stone, dark(WHITE, 0.2 - i * 0.1));
    for (const [x, y] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62]]) p.box(x - 0.1, y - 0.1, x + 0.1, y + 0.1, 8, 48, stone, WHITE);
    menhir(p, -0.05, -0.05, 8, 50, '#fff0b8');
    p.box(0.52, 0.52, 0.72, 0.72, 8, 9, stone, pale(WHITE, 0.1)); // the front pillar fell long ago, so the stone can be seen
    p.box(-0.76, -0.76, 0.76, 0.76, 56, 6, stone, WHITE);
    spire(p, 0, 0, 0.72, 62, 34, LEAD);
    for (const [x, y] of [[-0.7, 0.7], [0.7, 0.7], [0.7, -0.7]]) spire(p, x, y, 0.12, 62, 18, WHITE);
    lantern(p, -0.62, 0.78, 26, house, 1); lantern(p, 0.62, 0.78, 26, house, 1); hang(p, house, 0, 0.77, 56, 12, 20); sack(p, 0.2, 0.92, 0, '#d8cdb0', 0.8);
  },
  function elf(p, house) { // roots have taken the stone in their arms
    for (const [a, b] of [[-46, 2], [-26, -14], [44, 0], [26, 17], [-14, 19]]) trunk(p, 0, 0, 0, [[a, -b], [a * 0.6, 5 - b * 0.6], [a * 0.3, 16]], 4, 10, BARK);
    trunk(p, 0.1, -0.3, 0, [[8, 0], [22, 26], [16, 56], [-6, 78], [-22, 76]], 11, 2, BARK);
    menhir(p, -0.1, -0.1, 0, 72, LIGHT[2].hi);
    trunk(p, -0.1, -0.1, 0, [[-20, -2], [-17, 18], [2, 30], [15, 42], [7, 56]], 8, 2, BARK);
    trunk(p, -0.1, -0.1, 0, [[17, -4], [14, 10], [-4, 18], [-15, 34]], 7, 1.6, BARK);
    moss(p, -0.32, -0.2, 78, 13, 6); moss(p, 0.25, -0.55, 74, 11, 5);
    awning(p, house, -0.86, 0.3, 0, 0.86, 22, 10); heap(p, -0.5, 0.7, 5, WARES[2]); sack(p, 0.5, 0.72, 0, '#7d7a4a'); sack(p, 0.72, 0.55, 0, '#96744c', 0.8);
    hang(p, house, 0.46, 0.2, 48, 10, 19, 'flat'); antlers(p, 0.75, 0.2, 14, 0.4);
  },
  function undead(p, house) { // pay the skull or turn back
    p.box(-0.9, -0.9, 0.9, 0.9, 0, 5, stone, dark(BLACK, 0.2));
    for (const [x, y] of [[-0.75, -0.2], [-0.2, -0.75]]) beam(p, [[x, y, 5], [x * 1.4, y * 1.4, 34], [x * 0.9, y * 0.9, 66], [x * 0.2, y * 0.2, 80]], 7, 2, BONES, false);
    menhir(p, -0.12, -0.12, 5, 66, LIGHT[3].hi);
    for (const [x, y] of [[-0.35, 0.68], [0.68, -0.35], [0.4, 0.4]]) beam(p, [[x, y, 5], [x * 1.45, y * 1.45, 32], [x, y, 62], [x * 0.25, y * 0.25, 82]], 7.4, 2, x > 0.5 ? dark(BONES, 0.25) : BONES, false);
    skull(p, -0.15, 0.82, 5, 1.5, LIGHT[3].hi);
    p.box(0.34, 0.5, 0.84, 0.86, 5, 10, planks, '#5d4a48'); heap(p, 0.6, 0.68, 16, ['#dfe5ea', '#b9b4c4', '#cda14c'], 8);
    for (const [x, y] of [[-0.88, 0.88], [0.88, -0.88]]) spike(p, x, y, 5, 38, 5); hang(p, house, 0.92, -0.25, 32, 11, 18, 'dark');
  },
];
export const post = (p, house) => POSTS[house](p, house);

export const stoneSprite = (scale) => sprite('way-stone', scale, () => ({
  box: [-60, -80, 60, 36], seed: 12, line: 1.3, rim: 0.4,
  under: (g, rng) => {
    soil(g, 0, 2, 58, 0.6);
    for (let i = 0; i < 46; i++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * 40, x = Math.cos(a) * d, y = Math.sin(a) * d * 0.5; blob(g, x, y, 4.4, 2.6, INK); blob(g, x - 0.4, y - 0.5, 3.5, 1.9, mix('#a59d90', '#17130f', rng() * 0.3)); }
    glow(g, 0, 0, 46, '255,226,160', 0.28);
  },
  paint: (g, rng) => {
    const p = solids(g, rng);
    for (let i = 0; i < 9; i++) { const a = 3.5 + (i / 9) * 6.283, x = Math.cos(a) * 0.84, y = Math.sin(a) * 0.84; if (i === 5) menhir(p, 0, 0, 0, 62); const q = plane(p, x, y), h = 7 + rng() * 8; shape(p, [q(-5, -1), q(-4.6, h * 0.8), q(0, h), q(4.6, h * 0.7), q(5, -1.6)], mix('#98938a', '#17130f', rng() * 0.3), 1); }
  },
  over: (g) => glow(g, -2, -34, 24, '255,226,160', 0.3),
}));

// A strongbox beside whoever last tried to carry it off. `kind` is what is in it, `open` once a hero has begun.
export const treasureSprite = (kind, open, scale) => sprite(`treasure-${kind}${open}`, scale, () => ({
  box: [-34, -38, 36, 18], seed: 5, line: 1.3, rim: 0.4,
  under: (g) => { soil(g, 0, 2, 32, 0.6); glow(g, 0, -4, 28, '255,214,120', 0.4); },
  paint: (g, rng) => {
    const p = solids(g, rng), heart = { food: '#e8a33c', wood: '#c08a50', silver: '#e6eef4', xp: '#8fd0ff' }[kind];
    if (kind === 'wood') for (let i = 0; i < 4; i++) { const y = -10 + (i % 2) * 5 - (i > 1 ? 5 : 0); limb(g, [[-26, y - 2], [-6, y - 10]], 7, INK); limb(g, [[-26, y - 2], [-6, y - 10]], 5, i % 2 ? '#8a6a45' : '#a5835a'); blob(g, -26, y - 2, 2.6, 2.8, '#e0c08e'); }
    if (kind === 'food') { sack(p, -0.42, 0.1, 0, '#c4ad7c', 1.1); sack(p, -0.3, 0.32, 0, '#a98f62', 0.9); }
    p.box(-0.32, -0.24, 0.32, 0.24, 0, 13, planks, '#7a5637', INK);
    const [cx, cy] = iso(0, 0, 13);
    if (open) { // thrown back, and shining
      fill(g, [iso(-0.32, -0.24, 13), iso(0.32, -0.24, 13), iso(0.32, -0.34, 28), iso(-0.32, -0.34, 28)], '#5d3f28');
      outline(g, [iso(-0.32, -0.24, 13), iso(0.32, -0.24, 13), iso(0.32, -0.34, 28), iso(-0.32, -0.34, 28)], rng, 1.4);
    }
    for (let i = 0; i < 16; i++) { const x = cx + (rng() - 0.5) * 24, y = cy + (rng() - 0.5) * 8 - (open ? 2 : 0); blob(g, x, y, 3, 2.5, INK); blob(g, x, y - 0.4, 2.2, 1.6, i % 3 ? heart : GOLD); }
    if (!open) { // a barrel lid, a hand's breadth ajar
      const bow = (x, r = 1) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return iso(x, Math.cos(a) * 0.28 * r, 14 + Math.sin(a) * 13 * r); });
      const near = bow(0.36), far = bow(-0.36);
      for (let i = 0; i < 6; i++) { const f = [near[i], near[i + 1], far[i + 1], far[i]]; fill(g, f, [ '#7c5733', '#966d43', '#aa8152', '#a27a4d', '#8a643d', '#6d4c2e'][i]); }
      fill(g, near, '#4a3221'); outline(g, near, rng, 1.3); outline(g, [...near.slice(0, 7), ...far.slice(0, 7).reverse()], rng, 1.3);
      for (const x of [-0.2, 0.2]) { const band = bow(x, 1.03).slice(0, 6); limb(g, band, 3.4, INK); limb(g, band, 1.8, GOLD); }
      limb(g, near, 1.4, GOLD);
    }
    for (const x of [-0.2, 0.2]) { limb(g, [iso(x, 0.25, 0), iso(x, 0.25, 13)], 3.6, INK); limb(g, [iso(x, 0.25, 0.5), iso(x, 0.25, 13)], 1.9, GOLD); }
    const [u, v] = iso(0, 0.26, 9); blob(g, u, v, 3.6, 4, INK); blob(g, u, v, 2.4, 2.8, GOLD);
    limb(g, [[12, 9], [19, 12], [25, 9]], 3.4, INK); limb(g, [[12, 9], [19, 12], [25, 9]], 1.8, BONES); // the last one's arm
    skull(p, 0.62, -0.08, 0, 0.62);
  },
  over: (g) => { glow(g, 0, -14, open ? 26 : 15, '255,224,150', open ? 0.75 : 0.4); },
}));

// ---- what an age adds ------------------------------------------------------
const flameTo = (p, x, y, z, s, [a, b, c]) => { if (p.limit < z) return; const q = plane(p, x, y, z); if (p.shadow) return; for (const [k, col] of [[1.25, INK], [1, a], [0.68, b], [0.36, c]]) fill(p.g, [q(-4 * s * k, 0), q(-3.4 * s * k, 5 * s * k), q(1 * s, 14 * s * k), q(3.6 * s * k, 5 * s * k), q(3.6 * s * k, 0), q(0, -2.4 * s * k)], col); };
const EMBERS = ['#c8431a', '#f08a2a', '#ffe08a'], VIOLET = ['#6a2fb0', '#a765ee', '#f3deff'];
// One upright by the wall: taller and richer with every age. `k` 1..3.
const MARKS = [
  (p, house, x, y, k, s) => {
    const r = 0.09 * s, h = (8 + k * 8) * s;
    p.box(x - r * 1.3, y - r * 1.3, x + r * 1.3, y + r * 1.3, 0, 4, stone, dark(STONE, 0.15));
    p.box(x - r, y - r, x + r, y + r, 4, h, stone, pale(STONE, 0.12));
    p.box(x - r * 1.4, y - r * 1.4, x + r * 1.4, y + r * 1.4, 4 + h, 3, stone, k > 2 ? GOLD : pale(STONE, 0.2));
    flameTo(p, x, y, 8 + h, 0.6 * s + k * 0.1, EMBERS);
    if (k > 1) hang(p, house, x, y + r, h, 8 * s, h * 0.66);
  },
  (p, house, x, y, k, s) => {
    const r = 0.085 * s, h = (12 + k * 9) * s;
    p.box(x - r, y - r, x + r, y + r, 0, h, stone, pale(WHITE, 0.15));
    spire(p, x, y, r * 1.7, h, 15 * s + k * 3, k > 2 ? GOLD : WHITE);
    if (k > 1) lantern(p, x, y + r * 1.4, h * 0.5, house, 0.8 * s);
  },
  (p, house, x, y, k, s) => {
    const h = (16 + k * 8) * s;
    trunk(p, x, y, 0, [[0, -2], [2 * s, h * 0.5], [0, h]], 7 * s, 4.4 * s, BARK, false);
    moss(p, x, y, h * 0.3, 7 * s, 4 * s);
    if (k > 1) skull(p, x, y, h - 3, 0.72 * s, k > 2 ? LIGHT[2].hi : null);
    antlers(p, x, y, h + (k > 1 ? 6 : -2), (0.28 + k * 0.07) * s);
  },
  (p, house, x, y, k, s) => {
    const h = (20 + k * 9) * s;
    spike(p, x, y, 0, h, 6 * s);
    for (const d of [-1, 1]) spike(p, x + d * 0.07 * s, y - d * 0.07 * s, 0, h * 0.62, 5 * s, IRON, d * 5);
    skull(p, x, y + 0.02, h * 0.5, (0.6 + k * 0.08) * s, LIGHT[3].hi);
    if (k > 2) flameTo(p, x, y, h - 2, 0.75 * s, VIOLET);
  },
];
export const AGED = new Set(['keep', 'house', 'barracks', 'market', 'forge', 'post', 'masons', 'shrine', 'grove', 'ossuary']);
export function finery(p, type, house, age, half) {
  if (!age) return;
  const big = type === 'keep', h = big ? 2.06 : half - 0.06, s = big ? 1.55 : half < 1.2 ? 0.8 : 1;
  const spots = big ? [[-1, h, 1], [1, h, 1], [h, -1, 2], [h, 1, 2], [-h + 0.05, h, 3], [h, -h + 0.05, 3]] : [[-h, h, 1], [h, -h, 2]];
  for (const [x, y, from] of spots) if (age >= from) MARKS[house](p, house, x, y, age, s);
}

// ---- the ground of a town ----------------------------------------------------
const setts = (g, rng, x, y, w, tone) => { blob(g, x, y, w + 1.1, w * 0.56 + 0.9, '#2f2a26'); blob(g, x - 0.4, y - 0.5, w, w * 0.52, mix(tone, rng() < 0.5 ? '#17130f' : '#f4ecd8', rng() * 0.22)); };
// Laid under a building of `size` tiles. `n` picks one of three.
export function yardSprite(size, scale, house = 0, type = '', n = 0) {
  const crypt = house === UNDEAD && type === 'house', key = crypt ? 'crypt' : size;
  const rx = size * 0.5 * 45 * (crypt ? 2 : 1.45), base = ['#5c4a3a', '#8b8069', '#4b5030', '#352b33'][house];
  return sprite(`yard${key}/${house}/${n}`, scale, () => ({
    box: [-rx * 1.3, -rx * 0.8, rx * 1.3, rx * 0.72], line: 0, rim: 0, cast: false, seed: 60 + size * 7 + n,
    paint: (g, rng) => {
      for (let i = 0; i < 40; i++) { // earth trodden in overlapping patches, so there is no hard rim
        const a = i * 2.4, r = rx * (0.35 + 0.55 * Math.sqrt(i / 40)), w = rx * (0.16 + rng() * 0.14);
        g.globalAlpha = 0.27 * (1 - i / 48);
        blob(g, Math.cos(a) * r, Math.sin(a) * r * 0.5 + 3, w * 1.5, w * 0.7, base);
      }
      g.globalAlpha = 1;
      // round the building, never under it; back to front
      const rim = (count, from, to) => Array.from({ length: count }, () => { const a = rng() * 6.283, r = rx * (from + rng() * (to - from)); return [Math.cos(a) * r, Math.sin(a) * r * 0.5 + 3]; }).sort((a, b) => a[1] - b[1]);
      if (house === HUMAN) for (const [x, y] of rim(size * 34, 0.66, 0.98)) setts(g, rng, x, y, 3 + rng() * 1.6, '#938b7f');
      if (house === ANGEL) for (const [x, y] of rim(size * 22, 0.66, 1)) { const w = 5 + rng() * 4; fill(g, [[x - w, y], [x, y - w * 0.5], [x + w, y], [x, y + w * 0.5]].map(([a, b]) => [a + 0.5, b + 1.2]), '#5b523f'); fill(g, [[x - w, y], [x, y - w * 0.5], [x + w, y], [x, y + w * 0.5]], mix('#cfc3a2', '#17130f', rng() * 0.25)); }
      if (house === ELF) {
        for (const [x, y] of rim(size * 26, 0.6, 1.08)) { const r = 4 + rng() * 6, c = rng() < 0.22 ? MOSS : rng() < 0.5 ? '#6d7a3a' : '#525f2e'; blob(g, x, y + 1, r, r * 0.5, dark(c, 0.45)); blob(g, x - 0.6, y, r * 0.86, r * 0.4, c); blob(g, x - r * 0.3, y - r * 0.12, r * 0.4, r * 0.16, pale(c, 0.25)); }
        for (const [x, y] of rim(size * 6, 0.86, 1.1)) { const h = 9 + rng() * 9; limb(g, [[x, y], [x + 1, y - h]], 2.8, INK); limb(g, [[x, y], [x + 1, y - h]], 1.4, '#7a6544'); for (let i = 0; i < 4; i++) { const u = x + (i % 2 ? 5 : -4), v = y - h * (0.55 + i * 0.16); blob(g, (x + u) / 2 + 0.6, v, 4, 2.6, INK); blob(g, (x + u) / 2 + 0.4, v - 0.3, 3, 1.8, i % 3 ? '#7f8f42' : '#a4b45a'); } } // saplings
      }
      if (house === UNDEAD) {
        for (const [x, y] of rim(size * 16, 0.6, 1.08)) { const r = 2 + rng() * 5; blob(g, x, y + 0.8, r, r * 0.5, '#1c161c'); blob(g, x - 0.6, y - 0.4, r * 0.8, r * 0.36, mix('#5a4a50', '#17130f', rng() * 0.4)); }
        const graves = crypt ? 7 : 3;
        for (let i = 0; i < graves; i++) {
          const a = 0.35 + (i + rng() * 0.5) * (6.283 / graves), r = rx * (crypt ? 0.84 : 0.98), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.5;
          const pit = [[-13, 0], [-3, -6], [14, 2], [4, 8]].map(([u, v]) => [x + u, y + 5 + v]);
          fill(g, pit, i % 3 === 0 ? '#0f0b10' : '#4a3c42'); path(g, pit); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
          if (i % 3 === 0) for (let k = 0; k < 7; k++) blob(g, x + 9 + rng() * 9, y + 1 + rng() * 6, 3, 2, k % 2 ? '#5f4e52' : '#3b3036');
          const h = 11 + rng() * 6, l = (rng() - 0.5) * 3, tomb = [[x - 13, y + 2], [x - 13 + l, y - h], [x - 9 + l, y - h - 3.6], [x - 4 + l, y - h - 0.8], [x - 3, y + 6]];
          fill(g, tomb, '#8a8391'); fill(g, [tomb[2], tomb[3], tomb[4], [x - 6, y + 4.6], [x - 6.4 + l, y - h - 2]], '#4c4654'); path(g, tomb); g.stroke();
          limb(g, [[x - 9.6 + l, y - h + 2], [x - 9.4, y - h + 8]], 1.1, INK); limb(g, [[x - 11.6 + l, y - h + 4], [x - 7.4 + l, y - h + 5]], 1.1, INK);
        }
      }
    },
  }));
}
// A stretch of paved street, laid end to end between two human buildings.
export const streetSprite = (n, scale) => sprite(`street${n}`, scale, () => ({
  box: [-34, -18, 34, 18], line: 0, rim: 0, cast: false, seed: 80 + n,
  paint: (g, rng) => {
    g.globalAlpha = 0.5; blob(g, 0, 0, 27, 13.5, '#4d443b'); g.globalAlpha = 1;
    for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) { const x = i * 6.4 + (j % 2 ? 3.2 : 0) + rng() * 1.4, y = j * 3.8 + rng(); if (Math.hypot(x, y * 2) < 25 + rng() * 3) setts(g, rng, x, y, 3 + rng() * 0.6, '#a39b8e'); }
  },
}));
// Lamplight lying on the ground: soft, and wide enough for neighbouring pools to meet.
export const poolSprite = () => sprite('pool', 1, () => ({ box: [-128, -64, 128, 64], line: 0, rim: 0, cast: false, paint: (g) => { g.scale(1, 0.5); const f = g.createRadialGradient(0, 0, 0, 0, 0, 128); for (const [t, a] of [[0, 0.52], [0.45, 0.33], [0.75, 0.16], [0.9, 0.07], [1, 0]]) f.addColorStop(t, `rgba(255,214,132,${a})`); g.fillStyle = f; g.fillRect(-128, -128, 256, 256); } }));
