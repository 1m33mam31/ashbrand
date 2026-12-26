// Markets, trading posts, way stones and treasure; what each race lays on the ground round its buildings, and what an age adds.
import { EMPIRES, INK, blob, dark, fill, glow, ink, iso, limb, mix, outline, pale, path, plain, planks, soil, solids, sprite, stone, timber } from './art.js';
import {
  ANGEL, BARK, BLACK, BONES, ELF, GOLD, HIDE, HUMAN, IRON, LEAD, LIGHT, MOSS, SLATE, STONE, TIMBER, UNDEAD, WHITE, WOOD, antlers, arch, at, bark,
  beam, canopy, dome, door, gateway, hang, lancet, lantern, moss, pile, plane, plates, shape, skull, spike, spire, standard, trunk, vault, wheel,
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

// ---- great works: what an empire of the last age builds to be rich without anybody's hands ------------
// A furnace mouth in wall coordinates.
function mouth(c, x, r, h, trim, [low, mid, hot]) {
  arch(c, x, r + 4.4, h + 1, INK); arch(c, x, r + 3, h + 0.6, trim); arch(c, x, r + 0.9, h, INK);
  const f = c.createLinearGradient(0, -h - r * 1.4, 0, 0);
  f.addColorStop(0, low); f.addColorStop(0.55, mid); f.addColorStop(1, hot);
  arch(c, x, r, h - 0.5, f);
  for (let i = 0; i < r; i++) blob(c, x - r + 1.5 + i * 2, -1.4, 2.2, 2 + (i % 3), i % 2 ? dark(low, 0.4) : INK);
}
const WORKS = [
  function human(p, house) { // two great stacks, a casting hall and a furnace that is never let go out
    p.box(-1.94, -1.94, 1.94, 1.94, 0, 5, stone, dark(STONE, 0.32));
    for (const [x, y, h] of [[-0.35, -1.5, 150], [-1.5, -0.35, 128]]) {
      p.box(x - 0.42, y - 0.42, x + 0.42, y + 0.42, 5, 44, stone, dark(STONE, 0.12));
      p.tube(x, y, 0.34, 49, h - 62, '#7d6a5e', false);
      for (const z of [70, 96]) p.tube(x, y, 0.37, z, 4, IRON, false);
      p.tube(x, y, 0.4, h - 13, 9, dark(STONE, 0.2));
    }
    p.box(-1.15, -1.15, 1.7, 0.55, 5, 42, stone, STONE);
    p.lit(-1.15, 0.55, 5, 2.85, 42, (c, w) => [0.62, 0.75, 0.88].forEach((t) => lancet(c, w * t, -10, 8, 18, house, pale(STONE, 0.2))));
    p.dark(1.7, 0.55, 5, 1.7, 42, (c, w) => { mouth(c, w * 0.5, 11, 15, pale(STONE, 0.2), ['#3a1c10', '#a8431b', '#f6b04e']); for (const t of [0.14, 0.86]) lancet(c, w * t, -12, 6, 14, house); });
    p.gable(-1.28, -1.28, 1.84, 0.7, 47, 36, SLATE, STONE, 4);
    p.box(-0.55, -0.62, 1.2, 0.05, 70, 15, timber, '#a99b80'); // a louvred lantern along the ridge lets the heat out
    p.lit(-0.55, 0.05, 70, 1.75, 15, (c, w) => { for (let t = 0.1; t < 1; t += 0.16) lancet(c, w * t, -3, 5, 7, house); });
    p.gable(-0.66, -0.76, 1.32, 0.18, 85, 19, SLATE, STONE, 2);
    p.box(-1.75, 0.3, -0.45, 1.4, 5, 46, stone, dark(STONE, 0.08));
    p.lit(-1.75, 1.4, 5, 1.3, 46, (c, w) => mouth(c, w / 2, 13, 17, pale(STONE, 0.25), ['#6d2110', '#f07a22', '#ffe6a0']));
    p.teeth(-1.75, 0.3, -0.45, 1.4, 51, STONE, 5, 0.15, 7);
    hang(p, house, 0.05, 0.56, 45, 14, 26);
    // the yard: ingots still glowing, coal, a loaded cart
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) p.box(0.1 + k * 0.26 + i * 0.13, 1.1, 0.32 + k * 0.26 + i * 0.13, 1.55, 5 + i * 7, 7, plain, i === 2 ? '#e8842c' : i ? '#8f8f96' : '#6f6f77');
    pile(p, -0.1, 1.72, 13, '#34313a', 14, 0.6);
    p.box(1.12, 1.0, 1.7, 1.5, 10, 9, planks, '#7d5f42'); pile(p, 1.4, 1.22, 10, '#4a4650', 9, 0.6); wheel(p, house, 1.28, 1.62, 8); wheel(p, house, 1.78, 1.2, 8);
  },
  function angel(p, house) { // a glass dome where broken holy things are melted into coin and light
    for (const [i, r] of [1.94, 1.78].entries()) p.box(-r, -r, r, r, i * 5, 5, stone, dark(WHITE, 0.3 - i * 0.12));
    const tower = (x, y, h) => {
      p.box(x - 0.32, y - 0.32, x + 0.32, y + 0.32, 10, h, stone, WHITE);
      p.lit(x - 0.32, y + 0.32, 10, 0.64, h, (c, w) => { lancet(c, w / 2, -h * 0.55, 6, 22, house, pale(WHITE, 0.35)); lancet(c, w / 2, -10, 6, 16, house, pale(WHITE, 0.35)); });
      p.dark(x + 0.32, y + 0.32, 10, 0.64, h, (c, w) => lancet(c, w / 2, -h * 0.55, 6, 22, house));
      p.box(x - 0.4, y - 0.4, x + 0.4, y + 0.4, 10 + h, 5, stone, dark(WHITE, 0.1));
      p.tube(x, y, 0.3, 15 + h, 9, GOLD);
      for (const [u, v] of [[-0.34, 0.34], [0.34, 0.34], [0.34, -0.34]]) spire(p, x + u, y + v, 0.1, 15 + h, 17, WHITE);
    };
    tower(-1.4, -1.4, 92);
    p.box(-1.4, -1.4, 1.35, 1.0, 10, 38, stone, WHITE);
    p.lit(-1.4, 1.0, 10, 2.75, 38, (c, w) => [0.24, 0.35, 0.65, 0.76].forEach((t) => lancet(c, w * t, -8, 7, 20, house, pale(WHITE, 0.35))));
    p.dark(1.35, 1.0, 10, 2.4, 38, (c, w) => [0.2, 0.4, 0.6, 0.8].forEach((t) => lancet(c, w * t, -8, 7, 20, house, dark(WHITE, 0.2))));
    p.box(-1.48, -1.48, 1.43, 1.08, 48, 5, stone, dark(WHITE, 0.12));
    for (const [x, y] of [[-1.35, 1.0], [-0.55, 1.0], [0.5, 1.0], [1.35, 1.0], [1.35, 0.2], [1.35, -0.6]]) spire(p, x, y, 0.13, 53, 20, WHITE);
    p.tube(-0.05, -0.2, 0.96, 53, 14, pale(WHITE, 0.08), false);
    dome(p, -0.05, -0.2, 0.92, 67, 58, '#e3a63e', (g, cx, cy, rx, ry, h) => { // leaded panes
      const f = g.createRadialGradient(cx - 6, cy - h * 0.35, 0, cx, cy - h * 0.35, rx); f.addColorStop(0, 'rgba(255,249,222,0.95)'); f.addColorStop(0.6, 'rgba(255,220,130,0.45)'); f.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = f; g.fillRect(cx - rx, cy - h, rx * 2, h + ry);
      for (let i = -3; i <= 3; i++) ink(g, [[cx + i * rx * 0.31, cy + ry], [cx + i * rx * 0.28, cy - h * 0.4], [cx + i * rx * 0.15, cy - h * 0.8], [cx, cy - h]], p.rng, 1.9, INK, 0.2);
      for (const t of [0.02, 0.32, 0.62]) { g.strokeStyle = INK; g.lineWidth = 1.7; g.beginPath(); g.ellipse(cx, cy - h * t, rx * Math.sqrt(1 - t * t), ry * Math.sqrt(1 - t * t), 0, 0, Math.PI); g.stroke(); }
    });
    p.tube(-0.05, -0.2, 0.15, 122, 6, GOLD); spire(p, -0.05, -0.2, 0.17, 128, 28, WHITE);
    p.box(-0.5, 1.0, 0.45, 1.55, 10, 34, stone, pale(WHITE, 0.12));
    p.lit(-0.5, 1.55, 10, 0.95, 34, (c, w) => gateway(c, w / 2, 9, 14, house, p.rng, pale(WHITE, 0.4), false));
    p.gable(-0.58, 0.95, 0.53, 1.6, 44, 20, LEAD, WHITE, 0);
    tower(-1.45, 1.42, 54); tower(1.45, -1.42, 54);
    hang(p, house, -0.93, 1.09, 50, 13, 27); hang(p, house, 1.36, 0.6, 50, 13, 26, 'dark');
    sack(p, 1.05, 1.5, 10, '#d8cdb0'); p.box(1.28, 1.3, 1.62, 1.6, 10, 9, planks, GOLD); heap(p, 1.45, 1.45, 20, ['#e6eef4', '#ffe08a'], 8);
  },
  function elf(p, house) { // the living heart of a felled giant, still beating, still giving
    for (const [a, b] of [[-122, 4], [-92, -26], [-30, -54], [40, -52], [96, -22], [122, 6]]) trunk(p, 0, 0, 0, [[a, b], [a * 0.72, b * 0.7 + 8], [a * 0.44, 16]], 5, 27, BARK);
    trunk(p, -1.0, -1.0, 10, [[-22, 20], [-46, 62], [-42, 112], [-8, 146], [14, 138]], 27, 5, BARK);
    trunk(p, -0.9, -0.9, 10, [[34, 20], [62, 58], [58, 104], [30, 132], [8, 128]], 23, 4, dark(BARK, 0.1));
    trunk(p, -1.0, -1.0, 100, [[-40, 0], [-62, 18], [-66, 40]], 9, 2, BARK); trunk(p, -0.9, -0.9, 90, [[60, 0], [82, 14], [84, 38]], 9, 2, BARK);
    p.tube(-0.05, -0.05, 1.32, 0, 42, BARK, false);
    if (!p.shadow && p.limit > 42) { // the cut, full of glowing sap
      const [x, y] = iso(-0.05, -0.05, 42), { g } = p;
      blob(g, x, y, 60, 30, INK); blob(g, x, y, 58.4, 28.8, '#a98a60'); blob(g, x, y + 1, 46, 22, INK); blob(g, x, y + 2, 44, 20, '#4c6420'); blob(g, x, y + 3, 35, 14.6, LIGHT[2].lo); blob(g, x - 2, y + 4, 22, 8, LIGHT[2].hi);
      for (let i = 0; i < 9; i++) ink(g, [[x + Math.cos(i * 0.7) * 47, y + Math.sin(i * 0.7) * 23], [x + Math.cos(i * 0.7 + 0.1) * 56, y + Math.sin(i * 0.7 + 0.1) * 27.6]], p.rng, 1.2);
    }
    if (!p.shadow) { // sap running out into troughs
      const { g } = p, [x, y] = iso(-0.05, -0.05);
      for (const [a, z] of [[-38, 30], [-8, 24], [27, 29]]) {
        const k = y + Math.sqrt(1 - (a / 60) ** 2) * 30;
        limb(g, [[x + a, k - z], [x + a + 1, k - 3]], 6.4, INK); limb(g, [[x + a, k - z], [x + a + 1, k - 3]], 4, LIGHT[2].lo); limb(g, [[x + a - 0.6, k - z], [x + a, k - 4]], 1.6, LIGHT[2].hi);
        blob(g, x + a, k - z - 2, 7, 5.4, INK); blob(g, x + a, k - z - 2, 4.6, 3.4, LIGHT[2].hi);
        shape(p, [[x + a - 12, k - 5], [x + a + 12, k - 5], [x + a + 9, k + 7], [x + a - 9, k + 7]], '#7a6143', 1.2); blob(g, x + a, k - 5, 11, 3.4, INK); blob(g, x + a, k - 5, 9.6, 2.4, LIGHT[2].hi);
      }
      for (const [a, z, w] of [[-55, 24, 13], [-51, 32, 9], [51, 20, 13], [54, 28, 9]]) { const k = y + 10 - z; fill(g, [[x + a - w, k], [x + a - w * 0.6, k - 6], [x + a + w * 0.6, k - 6], [x + a + w, k], [x + a, k + 4]], INK); fill(g, [[x + a - w + 2, k - 0.6], [x + a - w * 0.5, k - 4.6], [x + a + w * 0.5, k - 4.6], [x + a + w - 2, k - 0.6], [x + a, k + 2]], '#c98a4a'); } // bracket fungus
    }
    const q = plane(p, -0.95, -0.95, 0); // the heart, hung from both boughs
    if (!p.shadow) for (const [a, b] of [[8, 146], [16, 137]]) { limb(p.g, [q(a, b), q(6, 116)], 5, INK); limb(p.g, [q(a, b), q(6, 116)], 2.8, BARK); }
    shape(p, [[6, 119], [0, 125], [-9, 126], [-18, 120], [-21, 109], [-18, 97], [-9, 85], [5, 72], [19, 84], [28, 98], [30, 111], [25, 121], [16, 125]].map((v) => q(...v)), '#a3352a', 1.6);
    if (!p.shadow) { fill(p.g, [q(14, 124), q(24, 120), q(29, 110), q(27, 98), q(18, 85), q(5, 73), q(16, 96)], '#6d1f1b'); fill(p.g, [q(-8, 123), q(-16, 118), q(-18, 107), q(-12, 112)], '#cf5a48'); for (const v of [[[6, 118], [0, 106], [-9, 100]], [[2, 108], [6, 96], [4, 84]], [[8, 112], [17, 106], [18, 98]]]) { limb(p.g, v.map((k) => q(...k)), 3, INK); limb(p.g, v.map((k) => q(...k)), 1.4, LIGHT[2].hi); } }
    moss(p, -1.65, -0.35, 92, 15, 8); moss(p, 0.1, -1.75, 100, 14, 7); moss(p, -1.15, -0.85, 147, 15, 7); moss(p, 0.85, 0.65, 34, 11, 5);
    for (const [a, b] of [[-96, -30], [-40, -58], [52, -54], [104, -24]]) trunk(p, 0, 0, 0, [[a, b], [a * 0.74, b * 0.74 + 9], [a * 0.46, b * 0.5 + 12]], 5, 17, BARK);
    hang(p, house, 1.08, 0.62, 44, 13, 24, 'flat'); standard(p, house, 1.75, -1.1, 50); sack(p, -1.5, 1.45, 0, '#7d7a4a');
  },
  function undead(p, house) { // the last thing the dead have to give, boiled down
    p.box(-1.94, -1.94, 1.94, 1.94, 0, 6, stone, dark(BLACK, 0.25));
    for (const [x, y, h] of [[-0.2, -1.5, 128], [1.35, -1.5, 100]]) {
      p.box(x - 0.36, y - 0.36, x + 0.36, y + 0.36, 6, h - 20, plates, IRON);
      p.dark(x + 0.36, y + 0.36, 6, 0.72, h - 20, (c, w) => lancet(c, w / 2, -h * 0.55, 6, 20, house));
      p.box(x - 0.44, y - 0.44, x + 0.44, y + 0.44, h - 14, 7, stone, dark(BLACK, 0.15));
      for (const [u, v] of [[-0.4, 0.4], [0.4, 0.4], [0.4, -0.4]]) spike(p, x + u, y + v, h - 7, 20, 5);
    }
    p.box(-1.7, -1.35, 0.9, 0.05, 6, 40, stone, BLACK);
    p.lit(-1.7, 0.05, 6, 2.6, 40, (c, w) => [0.56, 0.68, 0.8, 0.92].forEach((t) => lancet(c, w * t, -10, 6, 20, house, BONES)));
    p.dark(0.9, 0.05, 6, 1.4, 40, (c, w) => gateway(c, w / 2, 8, 14, house, p.rng, BONES));
    vault(p, -1.78, -1.42, 0.98, 0.12, 46, 44, BLACK, 7);
    p.box(-1.72, 0.0, -0.55, 0.95, 6, 40, plates, IRON);
    p.lit(-1.72, 0.95, 6, 1.17, 40, (c, w) => mouth(c, w / 2, 11, 14, BONES, ['#2c1246', LIGHT[3].lo, LIGHT[3].hi]));
    for (const [x, y] of [[-1.72, 0.95], [-0.55, 0.95]]) spike(p, x, y, 46, 24, 6);
    skull(p, -1.13, 0.97, 41, 1.7, LIGHT[3].hi);
    // the vat, held in a cage of ribs
    beam(p, [[0.55, 0.2, 6], [0.4, 0.05, 40], [0.6, 0.3, 74]], 11, 2, dark(BONES, 0.2), false);
    beam(p, [[1.6, 0.25, 6], [1.85, 0.1, 40], [1.45, 0.45, 74]], 11, 2, dark(BONES, 0.35), false);
    p.tube(0.95, 0.95, 0.78, 6, 9, dark(BLACK, 0.1), false); p.tube(0.95, 0.95, 0.68, 15, 25, '#55525f');
    if (!p.shadow && p.limit > 40) { const [x, y] = iso(0.95, 0.95, 40), { g } = p; blob(g, x, y, 26, 12.6, INK); blob(g, x, y + 0.6, 24.6, 11.4, LIGHT[3].lo); blob(g, x - 1, y + 1.6, 16, 6.6, LIGHT[3].hi); for (let i = 0; i < 6; i++) blob(g, x + (p.rng() - 0.5) * 34, y + (p.rng() - 0.5) * 12, 2.4, 1.8, '#f6eaff'); }
    for (const [x, y] of [[0.2, 1.0], [0.5, 1.65], [1.75, 1.2]]) beam(p, [[x, y, 6], [0.95 + (x - 0.95) * 1.3, 0.95 + (y - 0.95) * 1.3, 32], [0.95 + (x - 0.95) * 0.75, 0.95 + (y - 0.95) * 0.75, 66]], 10, 1.6, x > 1 ? dark(BONES, 0.25) : BONES, false);
    for (const [x, y, z] of [[-1.05, 1.5, 6], [-0.25, 1.5, 6], [-0.65, 1.5, 15]]) p.box(x - 0.36, y - 0.16, x + 0.36, y + 0.16, z, 9, planks, '#4e4550'); // coffins on their way in
    pile(p, -1.6, 1.6, 10, BONES, 9, 0.5); hang(p, house, -0.32, 0.06, 44, 14, 26); standard(p, house, 1.78, -0.6, 50);
  },
];
export const works = (p, house) => WORKS[house](p, house);

// ---- the free folk: stonekin in split geodes, crowfolk in rookeries, tuskfolk in bristled burrows -----
// Each draws one home at (x, y); a village has three small ones, a lodge a great one under its empire's banner.
const upTo = (p, x, y, draw) => { // these are not made of solids, so a building site cuts them off level
  if (p.limit === Infinity || p.shadow) return draw();
  const [a, b] = iso(x, y);
  p.g.save(); p.g.beginPath(); p.g.rect(a - 200, b - p.limit, 400, p.limit + 200); p.g.clip(); draw(); p.g.restore();
};
const CRYSTAL = ['#4b9c9a', '#8fd8cf', '#e4fff8'];
function crystal(p, x, y, z, w, h, lean = 0) {
  const q = plane(p, x, y, z);
  shape(p, [q(-w, 0), q(-w + lean * 0.7, h * 0.7), q(lean, h), q(w + lean * 0.7, h * 0.66), q(w, 0)], CRYSTAL[1], 1.1);
  if (!p.shadow) { fill(p.g, [q(w * 0.1, 0), q(lean * 0.7 + w * 0.1, h * 0.62), q(lean, h), q(w + lean * 0.7, h * 0.66), q(w, 0)], CRYSTAL[0]); limb(p.g, [q(-w * 0.45, 1), q(-w * 0.45 + lean * 0.7, h * 0.66)], 1, CRYSTAL[2]); }
}
function rock(p, x, y, r, h, colour = '#8f897e') {
  const q0 = plane(p, x, y), { rng } = p, j = () => 0.9 + rng() * 0.2, q = (a, b) => q0(a * r, b * h);
  const rim = [[-0.9, -0.05], [-1 * j(), 0.32], [-0.8 * j(), 0.72], [-0.3, 0.98 * j()], [0.25, 0.95 * j()], [0.76 * j(), 0.7], [1 * j(), 0.3], [0.88, -0.06], [0.3, -0.2 * r / h], [-0.35, -0.2 * r / h]];
  shape(p, rim.map((v) => q(...v)), colour, 1.5);
  if (p.shadow) return;
  const ridge = [0.12, 0.66], foot = [0.2, 0.1];
  fill(p.g, [q(...rim[4]), q(...rim[5]), q(...rim[6]), q(...rim[7]), q(...rim[8]), q(...foot), q(...ridge)], dark(colour, 0.42));
  fill(p.g, [q(...rim[6]), q(...rim[7]), q(...rim[8]), q(0.5, 0.2)], dark(colour, 0.6));
  fill(p.g, [q(...rim[2]), q(...rim[3]), q(...rim[4]), q(...ridge), q(-0.4, 0.68)], pale(colour, 0.26));
  ink(p.g, [q(...rim[2]), q(-0.4, 0.68), q(...ridge), q(...rim[4])], rng, 1.1); ink(p.g, [q(...ridge), q(...foot), q(...rim[8])], rng, 1);
}
const FOLK = [
  function stonekin(p, x, y, s) {
    rock(p, x, y, 29 * s, 37 * s);
    const q0 = plane(p, x, y), q = (a, b) => q0(a * s, b * s);
    if (!p.shadow) {
      const { g } = p, cave = [[-15, -5], [-17, 8], [-12, 20], [-3, 24], [5, 17], [7, 5], [4, -6]];
      fill(g, cave.map(([a, b]) => q(a * 1.16 + 0.8, b * 1.12)), '#c9c2b2'); fill(g, cave.map(([a, b]) => q(a, b)), INK); // the split shell shows a pale rind
      const [a, b] = q(-5, 6); glow(g, a, b, 19 * s, '143,216,207', 0.75);
      for (const [u, v, d] of [[-15, 3, 1], [-14, 11, 1], [-9, 19, 1], [5, 13, -1], [6, 4, -1]]) fill(g, [q(u, v - 2.6), q(u + d * 7, v + 0.5), q(u, v + 2.6)], CRYSTAL[1]);
      for (const [u, v, r] of [[-17, 30, 6], [-8, 35, 7], [15, 29, 6], [22, 20, 4.5], [-25, 14, 4]]) { blob(g, ...q(u, v), r * s + 1.2, r * 0.5 * s + 1.2, INK); blob(g, ...q(u, v), r * s, r * 0.5 * s, u > 8 ? '#566021' : '#7f8c34'); blob(g, ...q(u - r * 0.3, v + r * 0.12), r * 0.5 * s, r * 0.22 * s, u > 8 ? '#6f7b2e' : '#a5b04e'); } // moss, as on themselves
    }
    const [sx, sy] = [x - 0.12 * s, y - 0.12 * s];
    crystal(p, sx + 0.16 * s, sy - 0.16 * s, 27 * s, 3.4 * s, 17 * s, 4 * s); crystal(p, sx + 0.05 * s, sy - 0.05 * s, 33 * s, 4 * s, 23 * s, -1 * s); crystal(p, sx - 0.1 * s, sy + 0.1 * s, 29 * s, 3 * s, 14 * s, -4 * s);
  },
  function crowfolk(p, x, y, s) {
    const q0 = plane(p, x, y), q = (a, b) => q0(a * s, b * s), { rng, g } = p, wood = '#6b5a4c';
    for (const [a, l] of [[-15, -5], [13, 6], [-3, 3], [5, -7]]) trunk(p, x, y, 0, [[(a + l) * s, (a === -3 ? -8 : a === 5 ? 3 : -2) * s], [(a - l * 0.4) * s, 13 * s], [a * 0.7 * s, 29 * s]], 4.6 * s ** 0.5, 4 * s ** 0.5, wood, false);
    if (p.shadow) return shape(p, [q(-25, 26), q(-18, 42), q(0, 74), q(18, 42), q(25, 26)], '#000');
    { const [a, b] = q(0, 28); blob(g, a, b, 25.4 * s, 10.6 * s, INK); blob(g, a, b, 24 * s, 9.4 * s, '#4a3d33'); }
    for (let i = 0; i < 26 + 14 * s; i++) { const t = rng() * 3.4 - 0.13, r = 20 + rng() * 5, u = Math.cos(t) * r, v = 29 - Math.sin(t) * 8 + (rng() - 0.5) * 7, k = (rng() - 0.5) * 7, l = 7 + rng() * 8; limb(g, [q(u - l * 0.7, v - k * 0.6), q(u + l * 0.7, v + k * 0.6)], 3, INK); limb(g, [q(u - l * 0.7, v - k * 0.6), q(u + l * 0.7, v + k * 0.6)], 1.5, i % 3 ? '#8a7560' : '#b09a7c'); }
    // a roof of shed feathers, laid from the hem upwards
    fill(g, [q(-22, 34), q(-13, 50), q(1, 74), q(14, 49), q(22, 34), q(0, 28)], INK);
    const rows = Math.round(5 + s * 1.5);
    for (let i = 0; i < rows; i++) { const t = i / rows, w = 21 * (1 - t) ** 0.85, n = Math.max(2, Math.round((7 - i * 0.7) * s ** 0.5)); for (let k = 0; k <= n; k++) { const f = (k / n) * 2 - 1, u = f * w, z = 34 + t * 37 - Math.sqrt(1 - f * f) * 7 * (1 - t), l = 13 * (1 - t * 0.35); const c = ['#3d3b49', '#5a5a70', '#46445a'][(i * 3 + k) % 3], fe = [q(u - 3.4, z + 5), q(u + f * 3 - 2.6, z - l * 0.4), q(u + f * 5, z - l * 0.75), q(u + f * 3 + 2.8, z - l * 0.3), q(u + 3.4, z + 5)]; fill(g, fe, f > 0.25 ? dark(c, 0.45) : c); outline(g, fe, rng, 0.8); if (f < 0.25) limb(g, [q(u, z + 3), q(u + f * 4, z - l * 0.55)], 0.8, '#a4a7c0'); } }
    { const d = [q(-9, 27), q(-9, 36), q(-2, 44), q(5, 36), q(5, 27)]; fill(g, d, '#c08a3c'); outline(g, d, rng, 1.2); fill(g, [q(-7, 27), q(-7, 35), q(-2, 41), q(3, 35), q(3, 27)], INK); for (const u of [-4.2, 0]) blob(g, ...q(u, 33), 1.3 * s ** 0.5, 1.5 * s ** 0.5, '#ffd766'); } // somebody is always looking out
    fill(g, [q(-1, 72), q(4, 82), q(13, 79), q(5, 75), q(4, 70)], INK); fill(g, [q(5, 79.6), q(12, 78.6), q(6, 76.6)], '#d8a94c'); // a carved beak on the peak
    for (let z = 3; z < 26; z += 5) limb(g, [q(-7 + z * 0.1, z), q(1 + z * 0.1, z + 0.8)], 2.2, z % 2 ? '#a08a6c' : '#8a7560'); // rungs
    for (const [u, z] of [[-20, 20], [19, 19]]) { limb(g, [q(u, z + 8), q(u, z)], 1.1, INK); blob(g, ...q(u, z - 1), 2.9, 3.1, INK); blob(g, ...q(u, z - 1), 1.9, 2.1, '#f0d070'); } // shiny things
  },
  function tuskfolk(p, x, y, s) {
    const q0 = plane(p, x, y), q = (a, b) => q0(a * s, b * s), { rng, g } = p, hide = '#7a5f45';
    const back = [[-32, -3], [-34, 6], [-31, 16], [-25, 23], [-17, 28], [-6, 31], [6, 31], [16, 28], [24, 22], [31, 13], [33, 4], [32, -2], [22, -8], [12, -11], [-12, -11], [-23, -8]];
    for (let i = 0; i < 9; i++) { const a = -22 + i * 5.6, z = 25 + Math.sin((i + 0.6) * 0.34) * 6; shape(p, [q(a - 2.6, z - 4), q(a + 5, z + 13 + (i % 3) * 3), q(a + 3, z - 3)], i % 2 ? '#3a2c26' : '#574234', 0.9); }
    shape(p, back.map((v) => q(...v)), hide, 1.5);
    if (!p.shadow) {
      fill(g, [q(6, 31), q(16, 28), q(24, 22), q(31, 13), q(33, 4), q(32, -2), q(22, -8), q(12, -11), q(10, 8)], dark(hide, 0.42));
      fill(g, [q(-29, 18), q(-25, 23), q(-17, 28), q(-6, 31), q(6, 31), q(2, 25), q(-14, 22)], pale(hide, 0.22));
      for (let i = 0; i < 26 * s; i++) { const u = -28 + rng() * 56, z = -4 + rng() * 28 * (1 - Math.abs(u) / 60); limb(g, [q(u, z + 3), q(u + 1.6, z - 1.5)], 1.1, u > 8 ? '#33261f' : i % 3 ? '#50392a' : '#b0936a'); }
      for (const v of [[[-20, 26], [-24, 10], [-22, -7]], [[14, 28], [19, 10], [17, -8]]]) ink(g, v.map((k) => q(...k)), rng, 1.6);
      const door = [q(-13, -10), q(-13, 5), q(-7, 15), q(3, 15), q(9, 5), q(9, -11)];
      fill(g, door, INK); fill(g, [q(-10, -9), q(-10, 4), q(-6, 11), q(2, 11), q(6, 4), q(6, -10)], '#8c3f1c'); const [a, b] = q(-2, -2); glow(g, a, b, 13 * s, '255,170,70', 0.8);
      fill(g, [q(-2, 13), q(3, 13), q(8, 4), q(8, -9), q(3, -6)], '#96744c'); outline(g, [q(-2, 13), q(3, 13), q(8, 4), q(8, -9), q(3, -6)], rng, 1);
    }
    for (const d of [-1, 1]) trunk(p, x, y, 0, [[(-2 + d * 13) * s, -12 * s], [(-2 + d * 25) * s, 4 * s], [(-2 + d * 23) * s, 22 * s], [(-2 + d * 9) * s, 33 * s]], 8.4 * s, 1.2 * s, d < 0 ? BONES : dark(BONES, 0.2), false);
  },
];
// A ring of stones with logs in it; the flames are drawn live.
function hearth(p, x, y, s = 1) {
  if (p.shadow) return;
  const [a, b] = iso(x, y), { g } = p;
  blob(g, a, b, 13 * s, 6.5 * s, '#1d1613');
  const ring = Array.from({ length: 9 }, (_, i) => { const t = -2.8 + i * 0.698; return [a + Math.cos(t) * 13 * s, b + Math.sin(t) * 6.6 * s]; });
  for (const [u, v] of ring) { blob(g, u, v, 4.4 * s, 3.6 * s, INK); blob(g, u - 0.4, v - 0.7, 3.3 * s, 2.5 * s, '#8d877c'); }
  for (const d of [-1, 1]) { limb(g, [[a - 8 * s * d, b + 2], [a + 7 * s * d, b - 4]], 4.4, INK); limb(g, [[a - 8 * s * d, b + 2], [a + 7 * s * d, b - 4]], 2.6, '#6a4a34'); }
}
// What lies about between their homes.
const ODDS = [
  (p, x, y) => { rock(p, x, y, 8, 8); crystal(p, x + 0.2, y - 0.02, 0, 2.6, 13, 2); crystal(p, x + 0.3, y + 0.08, 0, 2.2, 9, -2); },
  (p, x, y) => { trunk(p, x, y, 0, [[0, -1], [-1, 16], [2, 31]], 3.6, 2.6, '#6b5a4c', false); trunk(p, x, y, 26, [[-10, 2], [10, -1]], 3, 2.4, '#6b5a4c', false); if (!p.shadow) for (const d of [-7, 7]) { const q = plane(p, x, y, 27); shape(p, [q(d - 4, 6), q(d - 2, 10), q(d + 1, 10), q(d + 4, 8), q(d + 1, 7), q(d + 2, 2), q(d - 6, -2)], '#2f2d38', 0.8); } },
  (p, x, y) => { barrel(p, x, y, 0, '#6f5338'); skull(p, x + 0.3, y + 0.04, 0, 0.62); },
];
const HOMES_AT = [[-0.62, -0.66, 0.92], [0.78, -0.55, 0.74], [-0.72, 0.72, 0.8]];
const LODGE_SIZE = [2, 1.3, 1.95];
export const FIRE_AT = { village: [0.42, 0.5], lodge: [0.78, 0.98] };
export function lodge(p, house, tribe = 0) {
  const folk = FOLK[tribe] ?? FOLK[0], s = LODGE_SIZE[tribe] ?? 2;
  upTo(p, 0.95, -0.95, () => folk(p, 0.98, -0.98, 0.72));
  upTo(p, -0.35, -0.35, () => folk(p, -0.35, -0.35, s));
  ODDS[tribe]?.(p, -1.22, 0.95);
  hearth(p, ...FIRE_AT.lodge, 1.1);
  standard(p, house, -0.72, 1.28, 58, 17);
  standard(p, house, 1.3, 0.12, 50, 15);
}
export const villageSprite = (tribe, scale) => sprite(`village${tribe}`, scale, () => ({
  box: [-130, -110, 130, 66], seed: 21 + tribe, line: 1.3, rim: 0.35,
  under: (g, rng) => {
    soil(g, 0, 2, 104, 0.62);
    for (let i = 0; i < 70; i++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * 88; g.globalAlpha = 0.5; blob(g, Math.cos(a) * d, Math.sin(a) * d * 0.5, 3 + rng() * 9, 1.6 + rng() * 3.4, ['#7c776c', '#4b4540', '#5e4630'][tribe]); g.globalAlpha = 1; }
    const [x, y] = iso(...FIRE_AT.village); glow(g, x, y, 52, '255,160,70', 0.4);
  },
  paint: (g, rng) => {
    const p = solids(g, rng);
    for (const [x, y, s] of HOMES_AT) FOLK[tribe](p, x, y, s * [1, 0.82, 1][tribe]);
    ODDS[tribe](p, 1.1, 0.35); ODDS[tribe](p, 0.1, 1.18);
    hearth(p, ...FIRE_AT.village);
  },
}));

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
export const AGED = new Set(['keep', 'house', 'barracks', 'market', 'forge', 'post', 'works', 'lodge', 'masons', 'shrine', 'grove', 'ossuary']);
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
