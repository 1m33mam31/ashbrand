// Watchtowers, the twelve turrets, walls and gates. A turret is a still base plus a head drawn once per direction.
import { INK, blob, dark, fill, hatch, ink, iso, limb, mix, outline, pale, plain, stone, timber } from './art.js';
import {
  ANGEL, BARK, BLACK, BONES, BRONZE, ELF, GOLD, HIDE, HUMAN, IRON, LEAD, LIGHT, SLATE, STONE, UNDEAD, WHITE, WOOD, antlers, arch, at, beam,
  bonewall, canopy, cracks, dome, gateway, hang, lancet, lantern, moss, plane, plates, shape, skull, spike, spire, thorns, trunk, wing,
} from './art-kit.js';

// ---- watchtowers --------------------------------------------------------
function humanTower(p, house) {
  p.box(-0.8, -0.8, 0.8, 0.8, 0, 6, stone, dark(STONE, 0.3));
  p.box(-0.62, -0.62, 0.62, 0.62, 6, 56, stone, STONE);
  p.lit(-0.62, 0.62, 6, 1.24, 56, (c, w) => { lancet(c, w * 0.76, -30, 3.6, 13, house); arch(c, w * 0.26, 5.4, 11, INK); arch(c, w * 0.26, 4.4, 10.5, '#5a4634'); });
  p.dark(0.62, 0.62, 6, 1.24, 56, (c, w) => lancet(c, w * 0.5, -28, 3.6, 13, house));
  for (const [x, y] of [[-0.6, 0.6], [0, 0.62], [0.6, 0.6], [0.62, 0], [0.6, -0.6]]) beam(p, [[x * 0.95, y * 0.95, 50], [x * 1.35, y * 1.35, 63]], 3.4, 3.4, WOOD, false);
  p.box(-0.84, -0.84, 0.84, 0.84, 62, 22, timber, '#a99b80');
  p.lit(-0.84, 0.84, 62, 1.68, 22, (c, w) => [0.2, 0.5, 0.8].forEach((t) => lancet(c, w * t, -6, 6, 9, house)));
  p.dark(0.84, 0.84, 62, 1.68, 22, (c, w) => [0.2, 0.5, 0.8].forEach((t) => lancet(c, w * t, -6, 6, 9, house)));
  p.hip(-0.98, -0.98, 0.98, 0.98, 84, 42, SLATE);
  hang(p, house, 0.02, 0.63, 60, 13, 27);
}
function angelTower(p, house) {
  p.box(-0.8, -0.8, 0.8, 0.8, 0, 6, stone, dark(WHITE, 0.3));
  p.box(-0.52, -0.52, 0.52, 0.52, 6, 72, stone, WHITE);
  for (const [x, y] of [[-0.56, 0.56], [0.56, 0.56], [0.56, -0.56]]) { p.box(x - 0.12, y - 0.12, x + 0.12, y + 0.12, 0, 34, stone, pale(WHITE, 0.12)); spire(p, x, y, 0.17, 34, 22, WHITE); }
  p.lit(-0.52, 0.52, 6, 1.04, 72, (c, w) => { lancet(c, w * 0.5, -48, 7, 17, house, pale(WHITE, 0.4)); gateway(c, w * 0.5, 5, 10, house, p.rng, pale(WHITE, 0.4), false); });
  p.dark(0.52, 0.52, 6, 1.04, 72, (c, w) => lancet(c, w * 0.5, -46, 6, 17, house));
  p.box(-0.62, -0.62, 0.62, 0.62, 78, 5, stone, dark(WHITE, 0.12));
  wing(p, -0.2, -0.3, 82, -1, 0.9);
  wing(p, 0.3, -0.2, 82, 1, 0.9);
  // open lantern room
  for (const [x, y] of [[-0.46, -0.46], [-0.46, 0.46], [0.46, -0.46]]) p.box(x - 0.08, y - 0.08, x + 0.08, y + 0.08, 83, 30, stone, WHITE);
  if (!p.shadow && p.limit > 100) { const [a, b] = iso(0, 0, 90); blob(p.g, a, b - 8, 11, 12, INK); blob(p.g, a, b - 8, 9, 10, LIGHT[1].lo); blob(p.g, a, b - 8, 5, 7, LIGHT[1].hi); }
  p.box(0.39, 0.39, 0.53, 0.53, 83, 30, stone, WHITE);
  p.box(-0.58, -0.58, 0.58, 0.58, 113, 5, stone, dark(WHITE, 0.1));
  spire(p, 0, 0, 0.6, 118, 36, LEAD);
  hang(p, house, 0.02, 0.53, 46, 12, 24);
}
function elfTower(p, house) {
  for (const [a, b] of [[-54, 2], [48, 4], [-18, 26], [24, 25], [-30, -16]]) trunk(p, 0, 0, 0, [[a, -b], [a * 0.55, 5 - b * 0.5], [a * 0.2, 22]], 4, 15, BARK);
  trunk(p, 0, 0, 0, [[0, -8], [-6, 24], [3, 52], [-1, 84]], 34, 17, BARK);
  trunk(p, 0, 0, 0, [[0, 40], [22, 58], [34, 74]], 8, 5, BARK);
  trunk(p, 0, 0, 0, [[0, 40], [-22, 58], [-34, 74]], 8, 5, BARK);
  if (!p.shadow && p.limit > 60) for (let i = 0; i < 6; i++) { const q = plane(p, 0, 0, 8 + i * 10); limb(p.g, [q(-8, 0), q(9, 2)], 3.4, INK); limb(p.g, [q(-8, 0), q(9, 2)], 1.6, '#b59a72'); } // rungs
  p.tube(0, 0, 0.74, 74, 15, BARK, true);
  if (!p.shadow && p.limit > 80) for (let i = 0; i < 13; i++) trunk(p, 0, 0, 74, [[-33 + i * 5.4, -Math.sqrt(1 - ((i - 6) / 6.6) ** 2) * 15 - 2], [-34 + i * 5.7, 14 - Math.sqrt(1 - ((i - 6) / 6.6) ** 2) * 15 + (i % 3) * 4]], 4.4, 1.4, i % 2 ? BARK : dark(BARK, 0.2), false);
  for (const [x, y] of [[-0.62, 0.3], [0.3, -0.62], [0.45, 0.45]]) beam(p, [[x, y, 84], [x * 0.9, y * 0.9, 108]], 3.6, 3, BARK, false);
  canopy(p, 0, 0, 0.84, 106, 42, HIDE);
  moss(p, -0.25, 0.1, 122, 12, 5);
  antlers(p, 0.04, 0.04, 143, 0.6);
  hang(p, house, 0.02, 0.76, 92, 13, 30, 'flat');
}
function undeadTower(p, house) {
  p.box(-0.8, -0.8, 0.8, 0.8, 0, 7, stone, dark(BLACK, 0.3));
  p.box(-0.58, -0.58, 0.58, 0.58, 7, 34, stone, BLACK);
  p.box(-0.46, -0.46, 0.46, 0.46, 41, 34, stone, pale(BLACK, 0.05));
  p.lit(-0.58, 0.58, 7, 1.16, 34, (c, w) => gateway(c, w * 0.5, 5, 10, house, p.rng, BONES, false));
  p.lit(-0.46, 0.46, 41, 0.92, 34, (c, w) => lancet(c, w * 0.5, -11, 5, 14, house));
  p.dark(0.46, 0.46, 41, 0.92, 34, (c, w) => lancet(c, w * 0.5, -11, 5, 14, house));
  p.box(-0.62, -0.62, 0.62, 0.62, 75, 6, stone, dark(BLACK, 0.2));
  // caged witch-light, held by ribs
  if (!p.shadow && p.limit > 100) { const [a, b] = iso(0, 0, 96); blob(p.g, a, b, 13, 15, INK); blob(p.g, a, b, 11.4, 13.4, LIGHT[3].lo); blob(p.g, a - 1.5, b - 1, 6.6, 8.6, LIGHT[3].hi); }
  for (const [x, y] of [[-0.56, -0.56], [-0.56, 0.56], [0.56, -0.56], [0, 0.6], [0.6, 0], [0.56, 0.56]]) beam(p, [[x, y, 80], [x * 1.25, y * 1.25, 98], [x * 0.8, y * 0.8, 116], [x * 0.1, y * 0.1, 126]], 5.4, 2, x + y > 0.9 || x > 0.5 ? dark(BONES, 0.25) : BONES, false);
  for (const [x, y] of [[-0.6, 0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, -0.6]]) spike(p, x, y, 81, 26, 5);
  spike(p, 0, 0, 122, 26, 7);
  hang(p, house, 0.02, 0.6, 44, 13, 27);
}

// ---- turning parts ------------------------------------------------------
// `a` runs along the aim, `b` across it, both in tiles; pieces are painted from the back forward.
function rig(p, cos, sin) {
  const spot = (a, b, z) => [cos * a - sin * b, sin * a + cos * b, z];
  const parts = [];
  return {
    spot,
    P: (a, b, z) => at(p, ...spot(a, b, z)),
    add(a, b, z, fn) { const [x, y] = spot(a, b); parts.push([x + y + z / 200, fn]); },
    beam(pts, w0, w1, colour, grain = false, bias = 0) {
      const m = pts[pts.length >> 1];
      this.add(m[0], m[1], m[2] + bias, () => beam(p, pts.map((v) => spot(...v)), w0, w1, colour, grain));
    },
    // A tapering block: [a, half width, low, high] at each end.
    block([a0, w0, l0, h0], [a1, w1, l1, h1], colour, bias = 0, draw) {
      const v = [[a0, -w0, l0], [a0, w0, l0], [a0, w0, h0], [a0, -w0, h0], [a1, -w1, l1], [a1, w1, l1], [a1, w1, h1], [a1, -w1, h1]].map((c) => spot(...c));
      const mid = [0, 1, 2].map((k) => v.reduce((n, c) => n + c[k], 0) / 8);
      this.add((a0 + a1) / 2, 0, (l0 + h1) / 2 + bias, () => {
        for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) {
          const [q, r, , s] = f.map((i) => v[i]);
          const u = r.map((n, k) => (n - q[k]) / (k === 2 ? 39 : 1)), w = s.map((n, k) => (n - q[k]) / (k === 2 ? 39 : 1));
          let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
          const c = [0, 1, 2].map((k) => f.reduce((t, i) => t + v[i][k], 0) / 4 - mid[k]);
          const len = Math.hypot(...n) || 1, out = n[0] * c[0] + n[1] * c[1] + (n[2] * c[2]) / 39 < 0 ? -1 : 1;
          n = n.map((t) => (t * out) / len);
          if (!p.shadow && n[0] + n[1] + n[2] * 0.82 < 0.02) continue;
          const light = -n[0] * 0.5 + n[1] * 0.35 + n[2] * 0.7;
          shape(p, f.map((i) => at(p, ...v[i])), light > 0 ? pale(colour, light * 0.35) : dark(colour, -light * 0.9 + 0.12), 1);
        }
        draw?.();
      });
    },
    flush() { parts.sort((m, n) => m[0] - n[0]).forEach(([, fn]) => fn()); },
  };
}

const footing = (p, colour, r = 0.84, h = 6) => p.box(-r, -r, r, r, 0, h, stone, dark(colour, 0.3));

const TURRET = {
  skewer: {
    base(p, house) {
      footing(p, STONE);
      p.tube(0, 0, 0.72, 6, 34, STONE);
      p.tube(0, 0, 0.8, 38, 7, dark(STONE, 0.2));
      for (let i = 0; i < 8; i++) { const t = -0.75 + i * 0.4; beam(p, [[Math.cos(t) * 0.8, Math.sin(t) * 0.8, 26], [Math.cos(t) * 1, Math.sin(t) * 1, 46]], 5, 1, WOOD, false); }
      hang(p, house, -0.04, 0.74, 34, 14, 27, 'flat');
    },
    head(p, r, pose) { // 0 drawn, 1 loosed, 2 winding back
      const nock = [-0.42, 0.3, -0.05][pose];
      if (!p.shadow) { const [a, b] = iso(0, 0, 46); blob(p.g, a, b, 24, 12, INK); blob(p.g, a, b - 1, 22, 10.6, '#6f6a62'); }
      r.block([-0.86, 0.1, 47, 58], [0.62, 0.13, 50, 62], WOOD);
      r.block([-0.8, 0.26, 50, 60], [-0.62, 0.26, 50, 60], IRON, 6);
      for (const s of [-1, 1]) {
        r.beam([[-0.71, s * 0.26, 55], [-0.71, s * 0.42, 55], [-0.6, s * 0.42, 68]], 3.4, 3, IRON);
        r.beam([[0.52, 0, 65], [0.56, s * 0.34, 67], [0.3, s * 0.72, 69], [0.02, s * 0.93, 73]], 11, 3.4, '#8a5f3d', true, 8);
        for (const [k, a] of [[0.24, 0.56], [0.5, 0.47]]) r.beam([[a + 0.05, s * k, 61], [a + 0.05, s * k, 75]], 4, 4, IRON, false, 14);
        r.add(0.1, s * 0.4, 72, () => ink(p.g, [r.P(0.02, s * 0.93, 73), r.P(nock, 0, 66)], p.rng, 1.8, p.shadow ? '#000' : '#e4d6b2', 0));
      }
      r.block([0.44, 0.17, 54, 78], [0.6, 0.15, 56, 76], IRON, 10);
      if (pose === 1) return;
      r.beam([[nock, 0, 66], [0.98, 0, 70]], 4.6, 4, '#b39a70', false, 24);
      r.add(1.05, 0, 100, () => {
        shape(p, [r.P(0.92, -0.13, 70), r.P(1.32, 0, 72), r.P(0.92, 0.13, 70), r.P(1, 0, 70)], '#c9c8c8', 1.2);
        shape(p, [r.P(0.92, 0, 76), r.P(1.32, 0, 72), r.P(0.92, 0, 64), r.P(1, 0, 70)], '#8f8e92', 1.2);
      });
      r.add(nock, 0, 95, () => { for (const z of [73, 60]) shape(p, [r.P(nock - 0.05, 0, 66), r.P(nock - 0.1, 0, z), r.P(nock + 0.16, 0, 66)], '#e9dfc6', 0.8); });
    },
  },
  dragon: {
    base(p, house) {
      footing(p, STONE, 0.92);
      p.box(-0.8, -0.8, 0.8, 0.8, 6, 30, stone, dark(STONE, 0.12));
      p.lit(-0.8, 0.8, 6, 1.6, 30, (c, w) => { for (const t of [0.12, 0.88]) { c.fillStyle = INK; c.fillRect(w * t - 4.4, -30, 8.8, 30); c.fillStyle = '#5a5a62'; c.fillRect(w * t - 3, -30, 6, 30); for (let y = -4; y > -30; y -= 7) blob(c, w * t, y, 1.4, 1.4, '#a3a3aa'); } });
      p.dark(0.8, 0.8, 6, 1.6, 30, (c, w) => { arch(c, w * 0.5, 7, 12, INK); arch(c, w * 0.5, 5.6, 11.5, '#c0682c'); for (let i = -1; i < 2; i++) ink(c, [[w / 2 + i * 3.4, 0], [w / 2 + i * 3.4, -20]], p.rng, 1.4); });
      p.box(-0.88, -0.88, 0.88, 0.88, 36, 5, stone, dark(STONE, 0.25));
      p.teeth(-0.88, -0.88, 0.88, 0.88, 41, STONE, 3, 0.2, 8);
      hang(p, house, 0.02, 0.89, 38, 14, 26);
    },
    head(p, r) {
      const c = '#5c5b60';
      r.block([-0.34, 0.3, 41, 50], [0.22, 0.3, 41, 50], '#6f5844');
      r.beam([[-0.72, 0, 62], [-0.6, 0, 62]], 14, 24, c, false);
      r.beam([[-0.6, 0, 62], [-0.1, 0, 63], [0.45, 0, 66]], 29, 23, c, false, 4);
      for (const a of [-0.45, -0.12, 0.2]) r.beam([[a, 0, 62 + a * 6], [a + 0.09, 0, 62.5 + a * 6]], 33 - a * 6, 33 - a * 6, BRONZE, false, 8);
      for (let i = 0; i < 4; i++) r.add(-0.4 + i * 0.24, 0, 120, () => shape(p, [r.P(-0.48 + i * 0.24, 0, 75), r.P(-0.5 + i * 0.24, 0, 90 - i * 1.5), r.P(-0.28 + i * 0.24, 0, 75)], '#7b7a80', 1));
      // the head: lower jaw, throat, upper jaw, brow and swept horns
      r.block([0.34, 0.2, 54, 62], [0.96, 0.11, 50, 55], '#535258', 4);
      r.add(0.62, 0, 66, () => { if (!p.shadow) fill(p.g, [r.P(0.45, -0.16, 62), r.P(0.45, 0.16, 62), r.P(0.88, 0.08, 57), r.P(0.88, 0, 70), r.P(0.88, -0.08, 57)], '#ff8c30'); });
      r.block([0.3, 0.23, 68, 84], [1.02, 0.1, 68, 75], '#6b6a70', 14);
      r.block([0.94, 0.08, 72, 80], [1.08, 0.06, 69, 74], '#7a7980', 22);
      for (const s of [-1, 1]) {
        r.beam([[0.36, s * 0.2, 82], [0.1, s * 0.34, 94], [-0.22, s * 0.36, 110]], 8, 1, BONES, false, 40);
        r.beam([[0.3, s * 0.24, 72], [0.05, s * 0.38, 74], [-0.1, s * 0.44, 82]], 6, 1, BONES, false, 10);
        r.add(0.56, s * 0.24, 90, () => { const [x, y] = r.P(0.52, s * 0.21, 79); if (!p.shadow && r.spot(0, s, 0)[0] + r.spot(0, s, 0)[1] > -0.35) { blob(p.g, x, y, 3.4, 2.8, INK); blob(p.g, x, y, 2.2, 1.7, '#ffd23f'); } });
        for (const a of [0.55, 0.72, 0.88]) r.add(a + 0.02, s * 0.14, 80, () => { shape(p, [r.P(a, s * 0.15, 69), r.P(a + 0.05, s * 0.13, 60), r.P(a + 0.1, s * 0.13, 69)], '#efe4c6', 0.8); shape(p, [r.P(a, s * 0.13, 55), r.P(a + 0.04, s * 0.13, 62), r.P(a + 0.09, s * 0.12, 54)], '#efe4c6', 0.8); });
      }
    },
  },
  bell: {
    base(p, house) {
      footing(p, WHITE, 0.9);
      p.box(-0.75, -0.75, 0.75, 0.75, 6, 12, stone, dark(WHITE, 0.08));
      wing(p, -0.55, 0.3, 78, -1, 0.8);
      wing(p, 0.3, -0.55, 78, 1, 0.8);
      for (const [x, y] of [[-0.58, 0.58], [0.58, -0.58]]) {
        p.box(x - 0.17, y - 0.17, x + 0.17, y + 0.17, 18, 66, stone, WHITE);
        p.lit(x - 0.17, y + 0.17, 18, 0.34, 66, (c, w) => lancet(c, w / 2, -20, 4, 24, house));
        p.box(x - 0.22, y - 0.22, x + 0.22, y + 0.22, 84, 5, stone, dark(WHITE, 0.1));
        spire(p, x, y, 0.24, 89, 34, LEAD, x < 0 ? 1 : 0.62);
      }
      if (p.limit > 104) {
        const q = plane(p, 0, 0, 0);
        shape(p, [q(-34, 82), q(-22, 98), q(0, 112), q(22, 98), q(34, 82), q(34, 92), q(18, 110), q(0, 126), q(-18, 110), q(-34, 92)], WHITE, 1.2);
        if (!p.shadow) { ink(p.g, [q(-30, 84), q(-18, 101), q(0, 116)], p.rng, 1); cracks(p.g, ...q(14, 106), 3, p.rng, 6); }
        spike(p, 0, 0, 124, 18, 6, GOLD);
      }
      hang(p, house, 0.02, 0.77, 18, 14, 17);
      for (const [x, y] of [[-0.72, 0.72], [0.72, 0.72]]) lantern(p, x, y, 18, house, 0.9);
    },
  },
  sunlance: {
    base(p, house) {
      footing(p, WHITE, 0.88);
      p.box(-0.62, -0.62, 0.62, 0.62, 6, 30, stone, WHITE);
      p.lit(-0.62, 0.62, 6, 1.24, 30, (c, w) => gateway(c, w * 0.5, 6, 10, house, p.rng, pale(WHITE, 0.4), false));
      p.dark(0.62, 0.62, 6, 1.24, 30, (c, w) => [0.3, 0.7].forEach((t) => lancet(c, w * t, -7, 5, 13, house)));
      for (const [x, y] of [[-0.64, -0.64], [-0.64, 0.64], [0.64, -0.64], [0.64, 0.64]]) { p.box(x - 0.12, y - 0.12, x + 0.12, y + 0.12, 0, 38, stone, pale(WHITE, 0.12)); spire(p, x, y, 0.17, 38, 24, WHITE); }
      p.tube(0, 0, 0.36, 36, 34, WHITE, false);
      p.tube(0, 0, 0.44, 68, 6, GOLD);
      hang(p, house, 0.3, 0.63, 34, 11, 21);
    },
    head(p, r) {
      const Z = 101, R = 25;
      const spin = (a, t, k) => r.P(a, (Math.cos(t) * k) / 45.25, Z + Math.sin(t) * k);
      for (const s of [-1, 1]) r.beam([[0, s * 0.1, 74], [0, s * 0.42, 82], [0, s * 0.62, 96]], 7, 5, GOLD);
      r.beam([[-0.62, 0, Z - 1], [0, 0, Z]], 3, 6, GOLD);
      r.add(0, 0, 100, () => {
        const { g } = p;
        for (let i = 0; i < 12; i++) { const t = i * 0.5236 + 0.26, l = i % 2 ? 14 : 8; shape(p, [spin(0, t - 0.13, R), spin(-0.03, t, R + l), spin(0, t + 0.13, R)], i % 2 ? GOLD : dark(GOLD, 0.2), 1); }
        const loop = (k, a = 0) => Array.from({ length: 26 }, (_, i) => spin(a, (i / 26) * 6.283, k));
        shape(p, loop(R + 2, -0.04), dark(GOLD, 0.45), 1.2);
        shape(p, loop(R + 1, 0.04), GOLD, 1.2);
        shape(p, loop(R - 5, 0.05), '#7c4d1c', 1);
        if (p.shadow) return;
        fill(g, loop(R - 6.5, 0.05), '#f6c65a');
        fill(g, loop(R - 12, 0.05), '#fff0b8');
        for (let i = 0; i < 8; i++) ink(g, [spin(0.05, i * 0.785, 5), spin(0.05, i * 0.785, R - 6)], p.rng, 1.5, '#8a5a20', 0);
      });
      r.add(0.4, 0, 101, () => { // the lance itself, a splinter of burning glass
        const w = 0.075;
        shape(p, [r.P(0.02, -w, Z), r.P(0.2, -w * 1.5, Z), r.P(1.0, 0, Z + 2), r.P(0.2, w * 1.5, Z), r.P(0.02, w, Z)], '#ffe9a6', 1.1);
        shape(p, [r.P(0.02, 0, Z + 4), r.P(0.2, 0, Z + 6), r.P(1.0, 0, Z + 2), r.P(0.2, 0, Z - 5), r.P(0.02, 0, Z - 3)], '#f3bd57', 1.1);
        if (!p.shadow) ink(p.g, [r.P(0.05, 0, Z + 1), r.P(0.9, 0, Z + 2)], p.rng, 1.4, '#fffbe8', 0);
      });
    },
  },
  thorn: {
    base(p, house) {
      for (const [a, b] of [[-58, 2], [56, 2], [-34, 18], [30, 21], [-30, -19], [32, -18], [0, 27]]) { const v = [[a, -b], [a * 0.62, 9 - b * 0.6], [a * 0.3, 14 - b * 0.2], [a * 0.12, 34]]; trunk(p, 0, 0, 0, v, 4, 19, BARK); thorns(p, 0, 0, 0, v.slice(0, 3), 9, 4, BARK); }
      for (const [a, c] of [[-9, 1], [9, -1], [0, 1]]) { const v = [[a * 2, 4], [a + c * 12, 26], [a - c * 10, 46], [a * 0.6 + c * 5, 64]]; trunk(p, 0, 0, 0, v, 21, 13, a ? BARK : pale(BARK, 0.08)); thorns(p, 0, 0, 0, v, 13, 5, BARK); }
      moss(p, -0.35, 0.35, 22, 12, 5);
      moss(p, 0.32, 0.12, 40, 9, 4);
      hang(p, house, -0.18, 0.5, 46, 12, 26, 'flat');
    },
    head(p, r, pose) {
      const strike = pose === 1 ? 1 : 0;
      for (let i = 0; i < 5; i++) { // a hand of five thorns, thumb at the back
        const t = i * 1.2566 + 0.63, a = Math.cos(t), b = Math.sin(t);
        const v = [[a * 0.1, b * 0.1, 56], [a * 0.62, b * 0.7, 74 - strike * 4], [a * 0.72 + 0.1 + strike * 0.25, b * 0.8, 108 - strike * 12], [a * 0.3 + 0.4 + strike * 0.62, b * 0.34, 138 - strike * 34]];
        const c = b - a > 0.2 ? '#8f765c' : BARK;
        r.beam(v, 17, 1, c, true);
        r.add(a * 0.62 + 0.02, b * 0.72, 100, () => { if (!p.shadow) thorns(p, 0, 0, 0, v.map((k) => { const [m, n] = iso(...r.spot(...k)); return [m, -n]; }), 13, 5, c); });
      }
      r.beam([[0, 0, 52], [0.03, 0, 74], [0.12 + strike * 0.3, 0, 96 - strike * 8]], 15, 2, '#8f3a2c', true);
      r.add(0, 0, 58, () => { if (p.shadow) return; const [a, b] = iso(0, 0, 66); blob(p.g, a, b, 11, 9, INK); blob(p.g, a, b, 8, 6.4, LIGHT[2].lo); blob(p.g, a, b, 4.4, 3.6, LIGHT[2].hi); });
    },
  },
  hive: {
    base(p, house) {
      for (const [a, b] of [[-54, 0], [50, 4], [-26, 22], [24, 24], [36, -14]]) trunk(p, 0, 0, 0, [[a, -b], [a * 0.55, 6 - b * 0.5], [a * 0.2 - 6, 24]], 4, 17, BARK);
      trunk(p, -0.25, -0.25, 0, [[4, -14], [-10, 26], [-26, 62], [-24, 94], [-4, 116]], 34, 14, BARK);
      trunk(p, -0.25, -0.25, 0, [[-8, 112], [10, 122], [30, 118], [44, 128]], 12, 2, BARK);
      trunk(p, -0.25, -0.25, 0, [[-24, 74], [-40, 90], [-46, 108]], 9, 2, BARK);
      trunk(p, -0.25, -0.25, 0, [[6, 10], [30, 26], [42, 60], [40, 84]], 13, 3, BARK);
      moss(p, -0.7, 0.2, 112, 16, 8);
      moss(p, -0.25, -0.25, 126, 24, 11);
      moss(p, 0.35, -0.75, 122, 14, 7);
      hang(p, house, -0.5, 0.2, 40, 12, 24, 'flat');
    },
    head(p, r) {
      const { g, rng } = p, [x, y] = plane(p, 0.12, 0.05, 0)(0, 70);
      if (p.shadow) return blob(g, x, y, 24, 20, '#000');
      limb(g, [[x - 3, y - 46], [x, y - 28]], 7, INK);
      limb(g, [[x - 3, y - 46], [x, y - 28]], 4, BARK);
      const rows = [[-30, 9], [-23, 16], [-14, 22], [-4, 25.5], [7, 25], [17, 21], [26, 14], [32, 7]];
      for (const [d, w] of rows) blob(g, x, y + d, w + 1.4, 8.4, INK);
      for (const [d, w] of [...rows].reverse()) {
        const f = g.createLinearGradient(x - w, 0, x + w, 0);
        f.addColorStop(0, '#d9ad62'); f.addColorStop(0.35, '#c08b45'); f.addColorStop(0.7, '#7b522c'); f.addColorStop(1, '#4a3120');
        blob(g, x, y + d, w, 7, f);
        ink(g, Array.from({ length: 9 }, (_, i) => { const t = 0.15 + (i / 8) * 2.84; return [x + Math.cos(t) * w, y + d + Math.sin(t) * 7]; }), rng, 1.1);
        ink(g, Array.from({ length: 6 }, (_, i) => { const t = 1.7 + (i / 5) * 1.2; return [x + Math.cos(t) * w * 0.93, y + d - 1.6 + Math.sin(t) * 6]; }), rng, 0.8, '#f2d393', 0.2);
      }
      const [dx, dy] = r.spot(1, 0), side = (dx - dy) * 0.707, face = (dx + dy) * 0.707; // mouths look where the swarm will go
      for (const [turn, d, s] of [[0, 4, 1], [0.6, -13, 0.6], [-0.55, 18, 0.6]]) {
        const u = side * Math.cos(turn) + face * Math.sin(turn), v = face * Math.cos(turn) - side * Math.sin(turn);
        if (v < -0.25) continue;
        const k = Math.max(0.25, Math.sqrt(1 - Math.min(0.94, u * u)));
        blob(g, x + u * 22, y + d + 2, 8.6 * s * k + 1.4, 8 * s + 1.4, INK);
        blob(g, x + u * 22, y + d + 2, 7 * s * k, 6.6 * s, '#8a4d12');
        blob(g, x + u * 22 - k, y + d + 2.6, 4 * s * k, 4 * s, '#ffc14a');
      }
    },
  },
  pyre: {
    base(p, house) {
      footing(p, BLACK, 0.88, 7);
      p.box(-0.62, -0.62, 0.62, 0.62, 7, 20, plates, IRON);
      p.lit(-0.62, 0.62, 7, 1.24, 20, (c, w) => { arch(c, w / 2, 8, 7, INK); arch(c, w / 2, 6.6, 6.5, LIGHT[3].lo); arch(c, w / 2, 4, 4, LIGHT[3].hi); for (let i = -2; i < 3; i++) ink(c, [[w / 2 + i * 3, 0], [w / 2 + i * 3, -17]], p.rng, 1.3); });
      for (const [x, y] of [[-0.62, -0.62], [-0.62, 0.62], [0.62, -0.62]]) beam(p, [[x * 1.25, y * 1.25, 0], [x * 1.42, y * 1.42, 30], [x * 1.1, y * 1.1, 58], [x * 1.24, y * 1.24, 74]], 9, 1, x > 0 && y > 0 ? BONES : dark(BONES, x > 0 ? 0.35 : 0.1), false);
      p.tube(0, 0, 0.24, 27, 18, IRON, false);
      p.tube(0, 0, 0.62, 44, 13, '#57565e');
      if (!p.shadow && p.limit > 57) { const [a, b] = iso(0, 0, 57); blob(p.g, a, b, 23, 11, '#3a1b56'); for (let i = 0; i < 16; i++) blob(p.g, a + (p.rng() - 0.5) * 34, b + (p.rng() - 0.5) * 11, 3, 2.2, i % 3 ? LIGHT[3].lo : LIGHT[3].hi); }
      hang(p, house, 0.64, 0.02, 40, 13, 24, 'dark');
    },
    head(p, r) { // a horned war-beast's skull that spits witch-fire
      const c = BONES;
      r.block([-0.42, 0.16, 58, 74], [0.06, 0.27, 58, 92], c, 0);
      r.block([0.04, 0.27, 66, 92], [0.42, 0.18, 68, 84], c, 6);
      r.block([0.1, 0.19, 53, 59], [0.8, 0.11, 47, 52], dark(c, 0.12), -4);
      r.add(0.45, 0, 62, () => { if (!p.shadow) fill(p.g, [r.P(0.2, -0.15, 60), r.P(0.2, 0.15, 60), r.P(0.7, 0.09, 53), r.P(0.74, 0, 67), r.P(0.7, -0.09, 53)], LIGHT[3].lo); });
      r.block([0.38, 0.18, 66, 82], [0.9, 0.1, 64, 72], pale(c, 0.1), 12);
      for (const s of [-1, 1]) {
        r.beam([[0, s * 0.24, 86], [-0.12, s * 0.55, 94], [0.08, s * 0.76, 108], [0.34, s * 0.72, 120]], 11, 1.2, '#6d6474', false, 30);
        r.add(0.44, s * 0.3, 90, () => { const [nx, ny] = r.spot(0.25, s * 0.97); if (p.shadow || nx + ny < -0.1) return; const [x, y] = r.P(0.34, s * 0.23, 79); blob(p.g, x, y, 5, 4.6, INK); blob(p.g, x, y, 2.8, 2.6, LIGHT[3].hi); });
        for (const a of [0.42, 0.56, 0.7]) r.add(a, s * 0.16, 76, () => { shape(p, [r.P(a, s * 0.14, 66), r.P(a + 0.05, s * 0.12, 57), r.P(a + 0.09, s * 0.13, 66)], '#f4ead0', 0.8); });
      }
    },
  },
  soulwell: {
    base(p, house) {
      footing(p, BLACK, 0.9, 7);
      for (const [x, y] of [[-0.7, -0.7]]) beam(p, [[x, y, 4], [x * 1.12, y * 1.12, 44], [x * 0.7, y * 0.7, 80], [x * 0.18, y * 0.18, 102]], 13, 1.4, dark(BONES, 0.2), false);
      p.tube(0, 0, 0.7, 7, 22, '#6c6574');
      if (!p.shadow && p.limit > 28) {
        const { g } = p, [a, b] = iso(0, 0, 29);
        for (let i = 0; i < 13; i++) { const t = 0.1 + i * 0.245, x = a + Math.cos(t) * 31, y = b + 11 + Math.sin(t) * 15.4; blob(g, x, y, 4.2, 4.5, INK); blob(g, x - 0.3, y - 0.3, 3.2, 3.5, mix(BONES, '#17130f', Math.max(0, Math.cos(t)) * 0.45)); blob(g, x - 1.2, y, 0.8, 1, INK); blob(g, x + 1.2, y, 0.8, 1, INK); }
        blob(g, a, b, 26, 13, INK); blob(g, a, b + 0.6, 24, 11.6, '#3d1a62'); blob(g, a, b + 1.2, 18, 8, LIGHT[3].lo); blob(g, a - 1, b + 1.4, 10, 4.2, LIGHT[3].hi);
      }
      for (const [x, y] of [[-0.7, 0.7], [0.7, -0.7], [0.7, 0.7]]) { // tusks close over the well, open to the front
        if (x + y < 0.5) beam(p, [[x, y, 4], [x * 1.14, y * 1.14, 44], [x * 0.78, y * 0.78, 80], [x * 0.3, y * 0.3, 102]], 13, 1.4, x > 0 ? dark(BONES, 0.25) : BONES, false);
        skull(p, x * 1.12, y * 1.12, 4, 0.75, LIGHT[3].hi);
      }
      hang(p, house, -0.33, 0.72, 27, 11, 20, 'flat');
    },
  },
  repeater: {
    base(p, house) {
      footing(p, STONE, 0.88);
      p.box(-0.7, -0.7, 0.7, 0.7, 6, 20, stone, STONE);
      p.lit(-0.7, 0.7, 6, 1.4, 20, (c, w) => { arch(c, w * 0.24, 5.4, 9, INK); arch(c, w * 0.24, 4.4, 8.6, '#5a4634'); });
      p.box(-0.78, -0.78, 0.78, 0.78, 26, 16, timber, '#a99b80');
      p.lit(-0.78, 0.78, 26, 1.56, 16, (c, w) => [0.16, 0.84].forEach((t) => lancet(c, w * t, -4, 5, 7, house)));
      p.dark(0.78, 0.78, 26, 1.56, 16, (c, w) => [0.3, 0.7].forEach((t) => lancet(c, w * t, -4, 5, 7, house)));
      p.box(-0.86, -0.86, 0.86, 0.86, 42, 4, plain, '#6f5844');
      for (const [x, y] of [[-0.74, 0.74], [0.74, -0.74]]) { // quivers as tall as a man, always being filled
        p.tube(x, y, 0.13, 46, 12, '#7d5f42', false);
        if (!p.shadow && p.limit > 60) for (let i = -2; i < 3; i++) { const q = plane(p, x, y, 56); limb(p.g, [q(i * 2, 0), q(i * 2.7, 11 - Math.abs(i))], 2.6, INK); limb(p.g, [q(i * 2, 0), q(i * 2.7, 10 - Math.abs(i))], 1.2, '#e9dfc6'); }
      }
      hang(p, house, 0.02, 0.79, 40, 14, 26);
    },
    head(p, r, pose) { // 0 loaded; 1 and 2 have loosed one half of the bolts or the other
      r.block([-0.24, 0.16, 46, 57], [0.2, 0.16, 46, 57], IRON);
      r.block([-0.66, 0.27, 57, 79], [0.5, 0.33, 57, 81], '#8a6a4a', 4);
      for (const a of [-0.45, 0.02]) r.add(a, 0, 82, () => { // iron straps, on the sides that can be seen
        const s = r.spot(0, 1, 0)[0] + r.spot(0, 1, 0)[1] > 0 ? 1 : -1, w = 0.285 + a * 0.05;
        for (const [k, c] of [[5, INK], [3, '#7b7a80']]) limb(p.g, [r.P(a, s * w, 57), r.P(a, s * w, 80), r.P(a, -s * w, 80)], k, p.shadow ? '#000' : c);
      });
      r.block([-0.42, 0.13, 80, 97], [0.02, 0.16, 81, 99], '#6f5844', 16); // the hopper
      for (let i = 0; i < 4; i++) r.add(-0.34 + i * 0.1, 0, 130, () => { const b = -0.09 + i * 0.06; ink(p.g, [r.P(-0.45, b, 98), r.P(0.2, b, 101)], p.rng, 3.4, INK, 0); ink(p.g, [r.P(-0.45, b, 98), r.P(0.2, b, 101)], p.rng, 1.7, p.shadow ? '#000' : '#d8c08c', 0); });
      for (const z of [62, 75]) for (const s of [-1, 1]) {
        const back = (pose === 1) === (z < 70) && pose ? 0.12 : 0;
        r.beam([[0.46, s * 0.26, z], [0.44 - back * 0.5, s * 0.58, z + 1], [0.24 - back, s * 0.84, z + 3]], 6.6, 2.2, '#a06a3e', false, 6);
        r.add(0.2, s * 0.5, z, () => ink(p.g, [r.P(0.24 - back, s * 0.84, z + 3), r.P(pose ? 0.42 : -0.06, s * 0.3, z)], p.rng, 1.3, p.shadow ? '#000' : '#e4d6b2', 0));
      }
      r.add(0.53, 0, 78, () => { // the face: eight mouths, and whichever bolts are ready
        shape(p, [r.P(0.51, -0.31, 58), r.P(0.51, 0.31, 58), r.P(0.51, 0.31, 80), r.P(0.51, -0.31, 80)], '#4d4d54', 1.1);
        for (const [k, z] of [62.5, 75].entries()) for (let i = 0; i < 4; i++) {
          const b = -0.21 + i * 0.14, [x, y] = r.P(0.52, b, z);
          if (!p.shadow) blob(p.g, x, y, 3.2, 3.4, INK);
          if (pose && (i + k) % 2 === pose - 1) continue;
          shape(p, [r.P(0.52, b - 0.026, z), r.P(0.8, b - 0.026, z + 1), r.P(0.8, b + 0.026, z + 1), r.P(0.52, b + 0.026, z)], '#b39a70', 0.9);
          shape(p, [r.P(0.78, b - 0.06, z + 1), r.P(0.98, b, z + 1.4), r.P(0.78, b + 0.06, z + 1)], '#d3d5d6', 0.9);
          shape(p, [r.P(0.78, b, z + 3.4), r.P(0.98, b, z + 1.4), r.P(0.78, b, z - 1.6)], '#a4a7ab', 0.9);
        }
      });
      for (const s of [-1, 1]) r.add(-0.36, s * 0.36, 74, () => { // crank wheels, a third of a turn at each volley
        const rim = (k) => Array.from({ length: 14 }, (_, i) => r.P(-0.36 + (Math.cos(i * 0.4488) * k) / 40, s * 0.36, 68 + Math.sin(i * 0.4488) * k));
        shape(p, rim(11), WOOD, 1.2);
        if (p.shadow) return;
        fill(p.g, rim(7.6), INK);
        for (let i = 0; i < 3; i++) { const t = pose * 0.7 + i * 1.047, u = (Math.cos(t) * 10) / 40, v = Math.sin(t) * 10; limb(p.g, [r.P(-0.36 - u, s * 0.36, 68 - v), r.P(-0.36 + u, s * 0.36, 68 + v)], 2.4, '#a58a66'); }
        const t = pose * 0.7 + 0.5, [x, y] = r.P(-0.36 + (Math.cos(t) * 10) / 40, s * 0.42, 68 + Math.sin(t) * 10); blob(p.g, x, y, 3, 3, INK); blob(p.g, x, y, 1.9, 1.9, BRONZE);
      });
    },
  },
  halo: {
    base(p, house) { // the ring itself floats above and is drawn live
      footing(p, WHITE, 0.88);
      p.box(-0.7, -0.7, 0.7, 0.7, 6, 5, stone, dark(WHITE, 0.12));
      for (const [x, y] of [[-0.56, -0.56], [-0.56, 0.56], [0.56, -0.56]]) { p.box(x - 0.1, y - 0.1, x + 0.1, y + 0.1, 11, 26, stone, pale(WHITE, 0.12)); spire(p, x, y, 0.15, 37, 20, WHITE); }
      p.box(-0.4, -0.4, 0.4, 0.4, 11, 40, stone, WHITE);
      p.lit(-0.4, 0.4, 11, 0.8, 40, (c, w) => lancet(c, w / 2, -5, 9, 27, house, pale(WHITE, 0.4)));
      p.dark(0.4, 0.4, 11, 0.8, 40, (c, w) => lancet(c, w / 2, -5, 8, 27, house));
      p.box(0.46, 0.46, 0.66, 0.66, 11, 22, stone, pale(WHITE, 0.12)); spire(p, 0.56, 0.56, 0.15, 33, 18, WHITE);
      p.box(-0.46, -0.46, 0.46, 0.46, 51, 4, stone, dark(WHITE, 0.12));
      spire(p, 0, 0, 0.44, 55, 60, LEAD, 0.72); // cut off where the light took its place
      p.tube(0, 0, 0.17, 94, 5, GOLD);
      for (const s of [-1, 1]) trunk(p, 0, 0, 96, [[s * 3, 0], [s * 17, 5], [s * 20, 17], [s * 13, 26]], 4.6, 1.4, s < 0 ? GOLD : dark(GOLD, 0.3), false);
      hang(p, house, 0.02, 0.47, 52, 11, 17);
      for (const [x, y] of [[-0.74, 0.74], [0.74, -0.74]]) lantern(p, x, y, 6, house, 0.9);
    },
    rest(p) { ringOfLight(p.g, 0, -124, 1, 0, -1); emberIn(p.g, 0, -122, 1); ringOfLight(p.g, 0, -124, 1, 0, 1); },
  },
  spore: {
    base(p, house) {
      for (const [a, b] of [[-54, 0], [50, 4], [-28, 21], [26, 24], [34, -15], [-32, -15]]) trunk(p, 0, 0, 0, [[a, -b], [a * 0.55, 5 - b * 0.6], [a * 0.2, 14]], 4, 14, BARK);
      const flesh = '#c3b28d', cap = (x, y, h, r, lean) => { // its young
        trunk(p, x, y, 0, [[0, -2], [lean * 0.5, h * 0.6], [lean, h]], r * 0.62, r * 0.4, flesh, false);
        const q = plane(p, x, y, h), top = [q(lean - r, -1), q(lean - r * 0.8, r * 0.55), q(lean, r * 0.92), q(lean + r * 0.8, r * 0.5), q(lean + r, -1), q(lean, -r * 0.4)];
        shape(p, top, SPORE_CAP, 1.2);
        if (!p.shadow) { fill(p.g, [top[2], top[3], top[4], q(lean + r * 0.2, -r * 0.3)], dark(SPORE_CAP, 0.4)); blob(p.g, ...q(lean - r * 0.35, r * 0.4), r * 0.17, r * 0.13, '#e6e6a4'); blob(p.g, ...q(lean + r * 0.2, r * 0.55), r * 0.13, r * 0.1, '#e6e6a4'); }
      };
      cap(-0.3, -0.72, 34, 15, 5); cap(0.72, -0.3, 25, 12, 5);
      trunk(p, 0, 0, 0, [[0, -11], [-4, 18], [3, 46], [0, 76]], 47, 29, flesh);
      if (!p.shadow && p.limit > 60) for (const [z, w] of [[56, 21], [50, 24]]) { const q = plane(p, 0, 0, z), hem = Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * 3.14; return q(-Math.cos(t) * w, -Math.sin(t) * 8 - (i % 2) * 5); }); fill(p.g, [q(-w * 0.8, 4), q(w * 0.8, 4), ...hem.reverse()], z > 52 ? pale(flesh, 0.25) : dark(flesh, 0.12)); outline(p.g, [q(-w * 0.8, 4), q(w * 0.8, 4), ...hem], p.rng, 1); } // a torn veil
      cap(-0.72, 0.42, 21, 14, -4); cap(0.36, 0.72, 15, 11, 3); cap(-0.35, 0.8, 10, 8, -2);
      moss(p, 0.28, 0.1, 12, 10, 5);
      hang(p, house, -0.05, 0.42, 46, 12, 24, 'flat');
    },
    rest(p) { p.g.save(); p.g.translate(0, -72); sporeCap(p); p.g.restore(); },
  },
  dread: {
    base(p, house) {
      footing(p, BLACK, 0.9, 7);
      p.box(-0.66, -0.66, 0.66, 0.66, 7, 12, bonewall, BONES, '#3a3540');
      for (const [x, y] of [[-0.62, -0.62], [-0.72, 0.5], [0.5, -0.72]]) beam(p, [[x, y, 8], [x * 1.3, y * 1.3, 34], [x * 0.95, y * 0.95, 62]], 9, 1.2, x > 0 ? dark(BONES, 0.3) : BONES, false);
      trunk(p, 0, 0, 19, [[0, -2], [-1, 50], [0, 104]], 17, 10, IRON);
      for (const [z, w] of [[56, 30], [91, 37]]) for (const s of [-1, 1]) trunk(p, 0, 0, z, [[0, 0], [s * w * 0.6, -3], [s * w, 9], [s * (w - 3), 22]], 7.4, 1.2, s < 0 ? BONES : dark(BONES, 0.3), false);
      if (!p.shadow && p.limit > 90) for (const [d, z, l] of [[-25, 57, 13], [25, 57, 18], [-31, 93, 20], [31, 93, 12]]) { const q = plane(p, 0, 0, z); limb(p.g, [q(d, 0), q(d, -l)], 2.4, INK); for (let i = 2; i < l; i += 4) limb(p.g, [q(d, -i), q(d, -i - 1.6)], 1.2, '#8f8a9c'); skull(p, d / 64, -d / 64, z - l - 9, 0.56, LIGHT[3].hi); }
      skull(p, 0, 0.01, 21, 1.75, LIGHT[3].lo); skull(p, 0, 0.01, 53, 1.95, LIGHT[3].lo); skull(p, 0, 0.01, 88, 2.5, LIGHT[3].lo);
      for (const s of [-1, 1]) trunk(p, 0, 0, 112, [[s * 11, 0], [s * 27, 5], [s * 31, 20], [s * 20, 34]], 9, 1.2, s < 0 ? '#6d6474' : '#494252', false);
      for (let i = -1; i < 2; i++) spike(p, 0.05 * i, -0.05 * i, 125, 15 - Math.abs(i) * 4, 5, IRON, i * 3);
      for (const [x, y] of [[-0.8, 0.8], [0.8, 0.8], [0.8, -0.8]]) spike(p, x, y, 5, 24, 5);
      hang(p, house, 0.02, 0.67, 19, 13, 17);
    },
  },
};
const SPORE_CAP = '#8c7a3a';
// A hoop of light seen from a little above: `side` -1 paints the half behind what floats in it, 1 the half before.
export function ringOfLight(g, x, y, k, turn, side, bright = 0) {
  const from = side < 0 ? Math.PI : 0, R = 31 * k;
  const arc = (r, w, c, a = from, b = from + Math.PI) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * 0.4, 0, a, b); g.stroke(); };
  arc(R, 7.6, INK); arc(R, 5, side < 0 ? '#c98a2c' : '#f0b94c'); arc(R, 2 + bright * 2, side < 0 ? '#ffe3a0' : '#fffbe6');
  for (let i = 0; i < 12; i++) { // tongues of light standing out from it
    const t = i * 0.5236 + turn, u = Math.cos(t), v = Math.sin(t);
    if (v * side < 0) continue;
    const l = (i % 2 ? 11 : 6) * (1 + bright), at = (d, s) => [x + (u - v * s) * d, y + (v + u * s) * d * 0.4];
    fill(g, [at(R + 2, -0.1), at(R + 2 + l, 0), at(R + 2, 0.1)], INK);
    fill(g, [at(R + 1.4, -0.07), at(R + l, 0), at(R + 1.4, 0.07)], '#ffd27a');
  }
}
export function emberIn(g, x, y, k) { for (const [m, c] of [[1.22, INK], [1, '#e2902c'], [0.7, '#ffd27a'], [0.38, '#fffbe6']]) fill(g, [[0, -17], [6, -6], [8, 3], [4, 10], [-4, 10], [-8, 3], [-5, -6]].map(([a, b]) => [x + a * k * m, y + b * k * m]), c); }
// The giant's cap with its mouth at the top; (0, 0) is where it sits on the stalk.
export function sporeCap(p) {
  const { g, rng } = p;
  if (p.shadow) return;
  blob(g, 0, 3, 47, 20, INK); blob(g, 0, 3, 45.4, 18.6, '#5c4c34');
  for (let i = 0; i < 22; i++) { const t = (i / 22) * 6.283; limb(g, [[Math.cos(t) * 13, 4 + Math.sin(t) * 6], [Math.cos(t) * 43, 3 + Math.sin(t) * 17]], 1.5, i % 2 ? '#d8c595' : '#a8935f'); } // gills
  dome(p, 0, 0, 1.1, 0, 43, SPORE_CAP, (c, cx, cy, rx, ry, h) => {
    for (const [a, b, s] of [[-34, -5, 6], [-20, -20, 7.5], [-24, 7, 6], [-4, -8, 8], [-9, 13, 6], [16, -20, 6.5], [15, 3, 7], [33, -7, 5.5], [30, 8, 5]]) { blob(c, a, b, s + 1.4, s * 0.72 + 1.4, INK); blob(c, a, b, s, s * 0.72, a > 10 ? '#aeb060' : '#d9dc8c'); blob(c, a - s * 0.25, b - s * 0.2, s * 0.45, s * 0.3, '#f7f9cf'); }
    for (let i = -3; i <= 3; i++) ink(c, [[i * 15, ry], [i * 13, -h * 0.4], [i * 5, -h * 0.9]], rng, 0.8, INK, 0.8);
  });
  blob(g, 0, -40, 14, 6.4, INK); blob(g, 0, -40.4, 12.4, 5, '#d0a85a'); blob(g, 0, -39.8, 9.4, 3.5, '#33401a'); blob(g, 0, -39.4, 6, 2, LIGHT[2].hi);
}
export const TOWERS = [humanTower, angelTower, elfTower, undeadTower];
export const TURRETS = TURRET;
export const DIRECTIONS = 24;
export function turretHead(p, type, dir, pose) {
  const t = (dir / DIRECTIONS) * 6.2832, r = rig(p, Math.cos(t), Math.sin(t));
  TURRET[type].head(p, r, pose);
  r.flush();
}
// The bell alone, hanging from (0, 0).
export function bellShape(g, rng) {
  const side = [[-4, 2], [-11, 6], [-13, 20], [-16, 32], [-23, 41], [-22, 45]];
  blob(g, 0, 48, 5, 6, INK); blob(g, 0, 48, 3.6, 4.4, '#77767c');
  const pts = [...side, ...side.map(([x, y]) => [-x, y]).reverse()];
  const f = g.createLinearGradient(-22, 0, 22, 0);
  f.addColorStop(0, '#c99a55'); f.addColorStop(0.28, '#f0d08c'); f.addColorStop(0.5, BRONZE); f.addColorStop(1, '#4a3420');
  fill(g, pts, f);
  outline(g, pts, rng, 1.2);
  for (const [y, w] of [[10, 11.6], [30, 15.4], [37, 20]]) ink(g, [[-w, y], [0, y + 2.6], [w, y]], rng, 1.4);
  for (let i = -2; i <= 2; i++) ink(g, [[i * 4.6, 16], [i * 4.9, 26]], rng, 1.2);
  cracks(g, 8, 36, 2, rng, 7, 1.2);
  limb(g, [[0, -6], [0, 3]], 6, INK); limb(g, [[0, -6], [0, 3]], 3, '#77767c');
}

// ---- walls --------------------------------------------------------------
// Outlined only along its length, so neighbouring tiles read as one wall.
function run(p, axis, a, b, half, z, h, tex, colour) {
  if (b - a < 0.02 || z >= p.limit) return;
  const { g, rng } = p, top = pale(colour, 0.24);
  const [x0, y0, x1, y1] = axis ? [-half, a, half, b] : [a, -half, b, half];
  if (p.shadow) return p.box(x0, y0, x1, y1, z, h, tex, colour);
  h = Math.min(h, p.limit - z);
  if (axis) p.dark(x1, y1, z, b - a, h, (c, w, fh) => { tex(c, w, fh, rng, dark(colour, 0.52)); hatch(c, 0, -fh, w, 0, rng, 3.4, 0.45); });
  else p.lit(x0, y1, z, b - a, h, (c, w, fh) => tex(c, w, fh, rng, colour));
  const lid = [iso(x0, y0, z + h), iso(x1, y0, z + h), iso(x1, y1, z + h), iso(x0, y1, z + h)];
  fill(g, lid, top);
  const [far, near] = axis ? [[lid[0], lid[3]], [lid[1], lid[2]]] : [[lid[0], lid[1]], [lid[3], lid[2]]];
  ink(g, far, rng, 1.8);
  ink(g, near, rng, 1.2);
  ink(g, axis ? [iso(x1, y0, z), iso(x1, y1, z)] : [iso(x0, y1, z), iso(x1, y1, z)], rng, 1.9);
}
const along = (axis, t, off = 0) => (axis ? [off, t] : [t, off]);

const WALLS = [
  { // coursed stone and merlons
    run(p, axis, a, b) {
      run(p, axis, a, b, 0.2, 0, 26, stone, STONE);
      for (let t = -0.375; t < 0.5; t += 0.25) if (t > a && t < b) { const [x, y] = along(axis, t); p.box(x - (axis ? 0.2 : 0.075), y - (axis ? 0.075 : 0.2), x + (axis ? 0.2 : 0.075), y + (axis ? 0.075 : 0.2), 26, 8, plain, STONE); }
    },
    post(p) {
      p.box(-0.29, -0.29, 0.29, 0.29, 0, 34, stone, dark(STONE, 0.08));
      p.lit(-0.29, 0.29, 0, 0.58, 34, (c, w) => lancet(c, w / 2, -15, 3, 9, HUMAN));
      p.box(-0.33, -0.33, 0.33, 0.33, 34, 4, stone, dark(STONE, 0.2));
      p.teeth(-0.33, -0.33, 0.33, 0.33, 38, STONE, 2, 0.17, 7);
    },
  },
  { // pale stone, blind arches with a light behind them
    run(p, axis, a, b) {
      run(p, axis, a, b, 0.17, 0, 25, stone, WHITE);
      const lights = (c, w) => { for (let t = -0.25; t < 0.5; t += 0.5) if (t > a && t < b) lancet(c, (axis ? b - t : t - a) * 36, -7, 3.6, 10, ANGEL, axis ? null : pale(WHITE, 0.35)); };
      if (axis) p.dark(0.17, b, 0, b - a, 25, lights); else p.lit(a, 0.17, 0, b - a, 25, lights);
      run(p, axis, a, b, 0.21, 25, 4, plain, pale(WHITE, 0.12));
      if (a < 0 && b > 0) spire(p, 0, 0, 0.1, 29, 11, WHITE);
    },
    post(p) {
      p.box(-0.25, -0.25, 0.25, 0.25, 0, 36, stone, pale(WHITE, 0.06));
      p.lit(-0.25, 0.25, 0, 0.5, 36, (c, w) => lancet(c, w / 2, -13, 5, 13, ANGEL, pale(WHITE, 0.4)));
      p.dark(0.25, 0.25, 0, 0.5, 36, (c, w) => lancet(c, w / 2, -13, 4, 13, ANGEL));
      p.box(-0.3, -0.3, 0.3, 0.3, 36, 4, plain, WHITE);
      spire(p, 0, 0, 0.3, 40, 22, LEAD);
    },
  },
  { // a hedge of living thorn
    run(p, axis, a, b) {
      if (p.shadow) return run(p, axis, a, b, 0.14, 0, 22, plain, BARK);
      const n = Math.max(2, Math.round((b - a) * 8)), top = (t) => 19 + Math.sin(t * 12.566) * 4; // the same height at every tile edge
      const c = axis ? dark(BARK, 0.35) : BARK, T = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
      const lim = Math.min(1, p.limit / 24);
      fill(p.g, [...T.map((t) => iso(...along(axis, t, 0.14), 0)), ...[...T].reverse().map((t) => iso(...along(axis, t, 0), top(t) * lim))], '#2b231c');
      for (const [off, h, w] of [[-0.12, 21, 6], [0.02, 10, 7], [0.14, 4, 7], [0.12, 15, 6]]) {
        const v = T.map((t) => [...along(axis, t, off), (h + Math.sin(t * 12.566 + h) * 5) * lim]);
        beam(p, v, w, w, mix(c, '#d8c4a2', p.rng() * 0.12), true);
        for (const t of T.slice(0, -1)) {
          const [x, y] = along(axis, t + 0.05, off), z = (h + Math.sin(t * 12.566 + h) * 5) * lim, s = p.rng() < 0.5 ? -1 : 1;
          const q = plane(p, x, y, z);
          shape(p, [q(-2.4, 0), q(s * (3 + p.rng() * 5), 8 + p.rng() * 7), q(2.4, 0)], pale(c, 0.35), 0.8);
        }
      }
      for (const t of T) if (p.rng() < 0.09) moss(p, ...along(axis, t, 0.05), 18 * lim, 8, 4);
    },
    post(p) {
      const v = [[[-13, -3], [-8, 16], [5, 34], [-2, 50]], [[13, -2], [7, 14], [-6, 30], [5, 47]], [[0, -7], [4, 16], [-3, 34], [9, 40]]];
      for (const l of v) { trunk(p, 0, 0, 0, l, 13, 2, BARK); thorns(p, 0, 0, 0, l, 8, 4, BARK); }
      moss(p, -0.05, 0.1, 24, 8, 4);
    },
  },
  { // stacked dead under iron stakes
    run(p, axis, a, b) {
      run(p, axis, a, b, 0.17, 0, 19, bonewall, BONES);
      for (let t = -0.4375; t < 0.5; t += 0.125) if (t > a && t < b) {
        const i = Math.round((t + 0.4375) * 8), [x, y] = along(axis, t), tilt = [2, -2, 1, -3][i % 4];
        if (i % 2) spike(p, x, y, 15, 24, 5, IRON, tilt * 0.6);
        else trunk(p, x, y, 16, [[0, 0], [tilt, 9], [tilt * -0.4, 18 + (i % 4)]], 5.6, 1, axis ? dark(BONES, 0.2) : BONES, false);
      }
    },
    post(p) {
      p.box(-0.25, -0.25, 0.25, 0.25, 0, 30, stone, BLACK);
      p.box(-0.3, -0.3, 0.3, 0.3, 30, 4, plain, BLACK);
      for (const [x, y] of [[-0.27, 0.27], [0.27, -0.27], [0.27, 0.27]]) spike(p, x, y, 34, 13, 4.4);
      skull(p, 0, 0, 33, 1.15, LIGHT[3].hi);
    },
  },
];
// mask: 1 = x+1, 2 = y+1, 4 = x-1, 8 = y-1
export function wall(p, house, mask, post) {
  const W = WALLS[house], stand = post || (mask !== 5 && mask !== 10), e = stand ? 0.2 : 0;
  if (!stand) return W.run(p, mask === 10 ? 1 : 0, -0.5, 0.5);
  if (mask & 8) W.run(p, 1, -0.5, -e);
  if (mask & 4) W.run(p, 0, -0.5, -e);
  W.post(p);
  if (mask & 1) W.run(p, 0, e, 0.5);
  if (mask & 2) W.run(p, 1, e, 0.5);
}
export const gateAxis = (mask) => (mask & 10 && !(mask & 5) ? 1 : 0);
export function gate(p, house, mask) {
  const axis = gateAxis(mask), { rng } = p, H = 40, t = 0.27;
  const colour = [STONE, WHITE, BARK, BLACK][house], trim = [pale(STONE, 0.25), pale(WHITE, 0.4), '#a58d6c', BONES][house];
  const face = (draw) => (axis ? p.dark(t, 0.5, 0, 1, H, draw) : p.lit(-0.5, t, 0, 1, H, draw));
  const ends = (s) => along(axis, s * 0.4);
  if (house === ELF) { // two old trunks leaning together
    WALLS[2].run(p, axis, -0.5, -0.3);
    const q = (s) => { const [sx, sy] = iso(...ends(s)); return [sx, sy]; }, [ax, ay] = q(-1), [bx, by] = q(1);
    if (!p.shadow && p.limit > 36) {
      const deep = [[ax + 5, ay - 1], [bx - 5, by - 1], [bx - 4, by - 34], [0, -47], [ax + 4, ay - 34]];
      fill(p.g, deep, INK);
      fill(p.g, deep.map(([x, y]) => [x * 0.8, y * 0.94]), dark(LIGHT[2].lo, 0.35));
      for (let i = 1; i < 6; i++) { const k = i / 6, x = ax + (bx - ax) * k, y = ay + (by - ay) * k; ink(p.g, [[x, y - 1], [x + 2, y - 18], [x - 1, y - 36]], rng, 2.2, INK, 0.8); }
      ink(p.g, [[ax + 5, ay - 20], [0, -16], [bx - 5, by - 20]], rng, 2, INK, 1);
    }
    for (const s of axis ? [1, -1] : [-1, 1]) { const u = s * (axis ? -1 : 1), v = [[u * 5, -3], [u * 8, 18], [u * 1, 38], [-u * 17, 52], [-u * 22, 58]]; trunk(p, ...ends(s), 0, v, 15, 4, BARK); thorns(p, ...ends(s), 0, v.slice(0, 4), 8, 4, BARK); }
    WALLS[2].run(p, axis, 0.34, 0.5);
    moss(p, 0, 0, 51, 13, 6);
    antlers(p, 0.02, 0.02, 52, 0.5);
    return hang(p, house, 0.02, 0.05, 50, 10, 17, 'flat');
  }
  run(p, axis, -0.5, 0.5, t, 0, H, stone, colour);
  face((c, w) => gateway(c, w / 2, 9.4, 17, house, rng, trim));
  if (house === HUMAN) {
    for (const s of [-1, 1]) { const [x, y] = ends(s); p.box(x - 0.13, y - 0.13, x + 0.13, y + 0.13, H, 11, plain, STONE); }
    for (const s of [-0.13, 0.13]) { const [x, y] = along(axis, s); p.box(x - 0.08, y - 0.08, x + 0.08, y + 0.08, H, 7, plain, STONE); }
  } else if (house === ANGEL) {
    for (const s of [-1, 1]) spire(p, ...ends(s), 0.15, H, 28, LEAD);
    if (p.limit > 60) { wing(p, 0, 0, H - 2, -1, 0.5); wing(p, 0, 0, H - 2, 1, 0.5); }
    lantern(p, 0, 0, H, house, 1);
  } else {
    for (const s of [-1, 1]) { spike(p, ...ends(s), H, 22, 7); beam(p, [[...along(axis, s * 0.42, t + 0.03), 0], [...along(axis, s * 0.46, t + 0.08), 24], [...along(axis, s * 0.24, t + 0.05), 42]], 7, 1.6, axis ? dark(BONES, 0.2) : BONES, false); }
    skull(p, 0, 0, H - 3, 1.35, LIGHT[3].hi);
  }
  if (house !== UNDEAD) { const [x, y] = along(axis, 0.36, t + 0.01); hang(p, house, x, y, H - 6, 8, 18, axis ? 'dark' : 'lit'); }
  else { const [x, y] = along(axis, 0, t + 0.02); hang(p, house, x, y, H - 1, 8, 10, axis ? 'dark' : 'lit'); }
}
