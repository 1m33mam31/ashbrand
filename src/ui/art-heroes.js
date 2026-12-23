// The four heroes as they stand on the field. Drawn with the soldiers' body, larger, so they never look like one of the crowd.
import { INK, blob, dark, fill, glow, limb, markOn, pale, symbol, taper } from './art.js';
import { brush, edged } from './art-rig.js';
import { BONECOL, GOLD, SKINS, STEEL, WITCH, arc, body, colourOf, face, held, lerp, shaft, wing } from './art-soldiers.js';

export const HERO_STRIDE = 62;
export const HERO_BOX = [-104, -140, 126, 32];
const SIZE = [1.46, 1.4, 1.34, 1.4];

const tufts = (g, x0, x1, y, n, len, colours) => {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = lerp(x0, x1, t), top = y - Math.sin(t * Math.PI) * 3;
    taper(g, x, top, x + (t - 0.5) * 7, top + len * (0.8 + (i % 3) * 0.2), 7, 2, INK);
  }
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = lerp(x0, x1, t), top = y - Math.sin(t * Math.PI) * 3;
    taper(g, x, top, x + (t - 0.5) * 7, top + len * (0.74 + (i % 3) * 0.2), 5, 0.8, colours[i % colours.length]);
  }
};

// Long hair or cloth: a few tapered locks from one point to a spread of ends.
const locks = (g, from, ends, w, colours) => {
  for (const [k, end] of [[2, 0], [0, 1]]) ends.forEach(([x, y], i) => {
    const [a, b] = [from[0] + (i - ends.length / 2) * 0.8, from[1]];
    const pts = [[a, b], [(a + x) / 2 + (x > a ? 1.4 : -1.4), (b + y) / 2 - 1], [x, y]];
    brush(g, pts, w + k, end ? colours[i % colours.length] : INK, 0.35);
  });
};

// A plain open face, for those who wear no helm.
const bare = (g, x, y, [skin, shade], iris) => {
  edged(g, [[x - 4, y - 4.4], [x + 5, y - 4.4], [x + 5, y + 2], [x + 3.2, y + 5], [x + 0.8, y + 6], [x - 1.8, y + 5], [x - 4, y + 2]], skin, 1);
  fill(g, [[x + 3, y - 4], [x + 4.8, y - 4], [x + 4.8, y + 2], [x + 3, y + 4.6], [x + 1, y + 5.6], [x + 2.6, y + 2]], shade);
  for (const ex of [-1.4, 2.6]) { limb(g, [[x + ex - 1, y - 0.6], [x + ex + 1, y - 0.7]], 1.3, INK); blob(g, x + ex, y + 0.2, 0.7, 0.7, iris); }
  limb(g, [[x - 0.4, y + 3.4], [x + 1.8, y + 3.4]], 0.8, '#8d4a3e');
};
// Hair parted in the middle and drawn back to both temples.
const parting = (g, hx, hy, [base, light, deep]) => {
  edged(g, [[hx + 0.8, hy - 8.8], [hx - 4.6, hy - 6.6], [hx - 6.2, hy - 1], [hx - 5.4, hy + 4.4], [hx - 3.4, hy + 2], [hx - 2.8, hy - 2.4], [hx + 0.9, hy - 4.8]], base, 0.9);
  edged(g, [[hx + 0.8, hy - 8.8], [hx + 5, hy - 6.4], [hx + 6.4, hy - 1], [hx + 5.8, hy + 4], [hx + 4.8, hy + 1], [hx + 4.4, hy - 2.6], [hx + 0.9, hy - 4.8]], deep, 0.9);
  limb(g, [[hx - 4.6, hy - 2.6], [hx - 2.6, hy - 5.8]], 1.2, light);
};
const FAIR = ['#e8bd9b', '#c08c6c'], ELF = ['#dfc0ae', '#ab8680'];

const HEROES = [
  function brannoch(g, back, anim, t, c) {
    const p = body(g, 0, anim, t, { stride: HERO_STRIDE / SIZE[0], wide: 1.42, neck: -32, hip: -15 });
    const [nx, ny] = p.neck, strike = anim === 'strike', down = anim === 'down';
    const hand = strike ? [nx + lerp(12, -9, p.r), ny + lerp(9, -5, p.r)] : down ? [nx + 8, ny + 18] : [nx + 9, ny + 12 + (anim === 'walk' ? p.w : 0)];
    const angle = strike ? lerp(2, -1.1, p.r) : down ? 1.66 : -0.78;
    const slab = (h) => { // a headstone with a grip
      shaft(h, 11, 0, '#7c6147', 3);
      const pts = [[-5.2, 0], [5.2, 0], [6, -26], [4.4, -28], [6.4, -30.5], [7, -47], [-0.6, -48.6], [-1.6, -46.6], [-6.6, -47.4]];
      edged(h, pts, '#92948f', 1.4);
      fill(h, [[-5, 0], [-1.8, 0], [-2.4, -46.8], [-6.4, -47]], '#dedcd2');
      fill(h, [[2.6, 0], [5.2, 0], [6, -26], [4.4, -28], [6.4, -30.5], [7, -47], [3.6, -47.8]], '#55565a');
      for (const y of [-10, -23, -37]) { limb(h, [[-6, y], [6.2, y - 0.6]], 4, INK); limb(h, [[-5.6, y], [5.8, y - 0.6]], 2.4, '#7c6a58'); }
      limb(h, [[-7.6, 0], [7.6, 0]], 5, INK);
      limb(h, [[-7.2, 0], [7.2, 0]], 2.8, '#6d6058');
    };
    // the slab rides on his back until he needs it; his hand has the spade
    const worn = !strike && !down, sway = anim === 'walk' ? p.w : 0;
    const spade = (h) => {
      shaft(h, 22, -8, '#90714f', 2.2);
      edged(h, [[-4.4, -8], [4.4, -8], [4.6, -15], [0, -20], [-4.6, -15]], '#a5a39c', 1.2);
      fill(h, [[-4, -8.6], [-1.4, -8.6], [-1.4, -18], [-4.2, -15]], '#e9e6db');
    };
    const slung = () => held(g, nx + 9, ny - 9, Math.PI + 0.42, slab);
    // the cloak falls straight from square shoulders to the ground
    const drop = down ? 1 : -1, C = ['#9a876d', '#6d5d4b', '#40352c'];
    const cloak = [[nx - 10, ny + 3], [nx + 11, ny + 3], [15, -20], [16 - sway * 0.6, drop - 1], [11 - sway, drop - 3], [7 - sway, drop], [1 - sway * 1.4, drop - 3], [-5 - sway * 1.4, drop], [-10 - sway * 1.8, drop - 3], [-17 - sway * 2, drop], [-15.5, -18]];
    const folds = (list) => { for (const [x, tone] of list) { limb(g, [[nx + x * 0.72, ny + 8], [x, -16], [x * 1.08 - sway, drop - 3]], 1.3, tone); } };
    if (!back) {
      if (worn) slung();
      edged(g, cloak, C[2], 1.6);
      if (down) held(g, ...hand, angle, slab);
    }
    p.leg(2, '#51463c', '#453a31');
    p.leg(0, '#6b5d4e', '#5a4b3e');
    p.arm(1, strike ? [hand[0] + 1, hand[1] + 3] : hand, '#8a6048', '#8a6a50', 1.4);
    p.coat('#5b4d40', -8);
    p.plate('#97958e', 1.28);
    edged(g, [[nx - 7, ny + 4], [nx - 3, ny + 3], [7.4, p.hip[1] - 5], [6.6, p.hip[1] - 1]], c, 1);
    edged(g, [[-1, p.hip[1] - 4], [5, p.hip[1] - 4], [5.4, -4], [2.6, -6.4], [0.4, -3.4]], c, 1);
    if (!back) {
      // strap, nails and rope
      limb(g, [[nx - 6, ny + 6], [6, p.hip[1] - 3]], 3.6, INK); limb(g, [[nx - 6, ny + 6], [6, p.hip[1] - 3]], 1.9, '#7a573d');
      for (const k of [0.3, 0.52, 0.74]) { const x = lerp(nx - 6, 6, k), y = lerp(ny + 6, p.hip[1] - 3, k); limb(g, [[x + 1.6, y - 3], [x - 1.2, y + 2.4]], 2.2, INK); limb(g, [[x + 1.6, y - 3], [x - 1.2, y + 2.4]], 0.9, '#e2dfd4'); }
      for (const [w, tone] of [[2.8, INK], [1.4, '#b89c74']]) { g.strokeStyle = tone; g.lineWidth = w; g.beginPath(); g.ellipse(5.4, p.hip[1] + 2, 2.6, 3.4, 0.2, 0, 7); g.stroke(); }
      // the two front falls of the cloak, one lit and one not
      edged(g, [[nx + 5, ny + 4], [nx + 11, ny + 4], [15, -20], [16 - sway * 0.6, drop - 1], [11 - sway, drop - 3], [8.6 - sway, drop - 1], [9, -18]], '#4d4035', 1.4);
      folds([[12.6, INK]]);
    } else {
      edged(g, cloak, C[1], 1.6);
      fill(g, [[nx - 9, ny + 5], [nx - 2, ny + 5], [-6, -16], [-7 - sway * 1.6, drop - 2], [-16 - sway * 2, drop - 1], [-14.6, -18]], C[0]);
      fill(g, [[nx + 5, ny + 5], [nx + 10, ny + 5], [14.2, -20], [15 - sway * 0.6, drop - 2], [8 - sway, drop - 2], [8, -18]], C[2]);
      folds([[-11, C[1]], [-6, INK], [-1, C[2]], [4, INK], [10, INK]]);
      if (worn) slung(); else if (down) held(g, ...hand, angle, slab);
    }
    const [hx, hy] = [nx + (back ? 0.4 : 1.4) + (down ? 1.6 : 0), ny - 4.6 + (down ? 2 : 0)];
    tufts(g, nx - 12, nx + 11, ny + 3, 10, 12, ['#a89171', '#7d674f', '#c2ab8a', '#94795b']);
    // bare scalp and iron jaw
    blob(g, hx + 0.4, hy - 0.4, 5.8, 6.8, INK);
    blob(g, hx + 0.2, hy - 0.8, 4.8, 5.8, SKINS[0]);
    blob(g, hx + 0.2, hy - 4, 4, 2.6, '#a98467');
    if (back) blob(g, hx + 0.6, hy + 2, 3.6, 3, '#a98467');
    else {
      edged(g, [[hx - 4.4, hy + 0.6], [hx + 1.6, hy + 1.8], [hx + 5.6, hy + 0.4], [hx + 5.4, hy + 5], [hx + 2.4, hy + 7.6], [hx - 2, hy + 6.6], [hx - 4.4, hy + 4]], '#aeb1b1', 1);
      fill(g, [[hx + 2, hy + 2], [hx + 5.6, hy + 0.6], [hx + 5.4, hy + 5], [hx + 2.4, hy + 7.4]], '#5b5f64');
      for (const x of [-0.6, 2.4]) limb(g, [[hx + x, hy + 3.8], [hx + x, hy + 6]], 1, INK);
      limb(g, [[hx - 1.6, hy - 1.6], [hx + 5, hy - 1.7]], 1.8, INK);
    }
    if (p.struck) arc(g, nx + 1, ny + 8, 58, -1, 2.1, 17);
    if (strike) held(g, ...hand, angle, slab);
    p.arm(-1, strike ? [hand[0] - 2, hand[1]] : down ? [nx + 4, ny + 18] : [nx - (back ? 14 : 11), ny + 15 + sway], '#c89873', '#d9cdb2', 1.5);
    if (!back && !strike) {
      edged(g, [[nx - 10, ny + 4], [nx - 3, ny + 4], [-6.6, -20], [-6.4 - sway * 1.6, drop - 1], [-10 - sway * 1.8, drop - 3], [-17 - sway * 2, drop], [-15.5, -18]], C[0], 1.5);
      folds([[-13, '#c6b498'], [-10.8, C[2]], [-8.4, C[1]]]);
    }
    if (worn) { const s = [nx - (back ? 15 : 12.6), ny + 15 + sway]; held(g, ...s, -0.1, spade); blob(g, ...s, 3, 2.8, INK); blob(g, ...s, 2.1, 1.9, SKINS[0]); }
    if (!back) { // sewn scars and cold breath
      limb(g, [[hx - 2.4, hy - 5.6], [hx - 1.6, hy - 2.8]], 0.9, '#8f4637'); limb(g, [[hx + 2.6, hy - 6], [hx + 3, hy - 4]], 0.8, '#8f4637');
      if (!strike) for (const [x, y, a] of [[7.6, 5, 1.5], [9.8, 3.6, 2.1], [12, 1.4, 1.6], [13, -1.2, 1]]) blob(g, hx + x + (anim === 'idle' ? p.w * 0.6 : 0), hy + y, a * 1.2, a, 'rgba(250,247,238,0.72)');
    }
    const e = [nx - 8.6, ny + 5];
    tufts(g, e[0] - 4, e[0] + 7, e[1] - 1, 5, 10, ['#b8a07e', '#94795b', '#cdb795']);
  },

  function isolde(g, back, anim, t, c) {
    const p = body(g, 1, anim, t, { stride: HERO_STRIDE / SIZE[1], wide: 1.02, neck: -34, hip: -16 });
    const [nx, ny] = p.neck, strike = anim === 'strike', down = anim === 'down', calm = !strike && !down;
    const bob = anim === 'walk' ? p.w : 0, side = back ? -1 : 1; // calm, she holds the lantern up in her far hand
    const lamp = calm ? [nx + side * 15, ny + 2 - bob] : [nx + 8, ny + 14 - (down ? 3 : 0)];
    const hand = strike ? [nx + lerp(13, -8, p.r), ny + lerp(5, -8, p.r)] : down ? [nx - 10, ny + 17] : [nx - side * 8, ny + 15 + bob];
    const angle = strike ? lerp(1.8, -0.9, p.r) : down ? -1.75 : -0.42;
    const wings = () => {
      const open = down ? 0.2 : strike ? 1.1 - p.r * 0.2 : 0.96 + p.w * (anim === 'walk' ? 0.08 : 0.03);
      wing(g, nx + 3, ny + 7, 1, 1.04, open, '#a9a6b0');
      wing(g, nx - 3, ny + 7, -1, 1.2, open, '#cfcacb');
    };
    const hammer = (h) => {
      shaft(h, 13, -22, '#7b5a3c', 2.4);
      edged(h, [[-8, -33], [7.6, -33], [8.6, -22], [-8, -22]], '#a9b8c6', 1.4);
      fill(h, [[-7.8, -32.6], [-3.4, -32.6], [-3.4, -22.4], [-7.8, -22.4]], '#f2f5f5');
      edged(h, [[-2.4, -34], [2.6, -34], [2.6, -21], [-2.4, -21]], GOLD, 1);
    };
    const flow = anim === 'walk' ? 5 + p.w * 2 : down ? 0 : 2 + p.w, hem = down ? 0 : -2;
    const slung = () => { if (calm) held(g, nx - 2, ny + 9, angle, hammer); };
    if (!back) { slung(); wings(); }
    p.leg(2, '#7f8d9c', '#8f9cab');
    p.leg(0, '#aab8c4', '#c2ced8');
    // pale-blue mantle over plain steel
    const mantle = [[nx - 6, ny + 1], [nx + 6, ny + 1], [7.4, p.hip[1]], [9 - flow * 0.4, hem - 2], [3 - flow * 0.6, hem], [-3 - flow, hem - 1], [-9 - flow * 1.3, hem + 1], [-14 - flow * 1.8, hem - 3], [-8, p.hip[1] - 1]];
    p.arm(1, back ? hand : lamp, '#8f9cab', back ? STEEL : FAIR[0], 1.35);
    edged(g, mantle, '#a9c4db', 1.4);
    fill(g, [[nx + 1.6, ny + 2], [nx + 5.4, ny + 2], [6.8, p.hip[1]], [8 - flow * 0.4, hem - 2.6], [3 - flow * 0.6, hem - 0.8], [1, p.hip[1] + 2]], '#7898b6');
    for (const [x, tone] of [[-9, '#d3e3f0'], [-3, '#5d7d9c']]) limb(g, [[x * 0.5, p.hip[1] + 1], [x - flow, hem - 2]], 1.3, tone);
    if (!back) {
      edged(g, [[nx - 1.4, ny + 2.4], [nx + 5.2, ny + 2.4], [5.6, p.hip[1] - 2], [0.4, p.hip[1] - 2]], '#cfdae4', 1);
      fill(g, [[nx + 2.6, ny + 2.8], [nx + 5, ny + 2.8], [5.4, p.hip[1] - 2.4], [3, p.hip[1] - 2.4]], '#8496ab');
      symbol(g, 1, nx + 1.6, ny + 8, 6, '#c8963c');
    } else for (const y of [8, 13]) for (const x of [-4, 0, 4]) limb(g, [[x, ny + y], [x, ny + y + 2.6]], 0.8, '#9db8da');
    limb(g, [[-6, p.hip[1] - 1], [6.6, p.hip[1] - 1]], 2.8, INK); limb(g, [[-5.6, p.hip[1] - 1], [6.2, p.hip[1] - 1]], 1.5, c);
    if (strike || down) { // the shield comes round when there is fighting
      const [x, y] = [lamp[0] + 1, lamp[1] - 0.6], at = (pts) => pts.map(([u, v]) => [x + u, y + v]);
      edged(g, at([[-7.8, -14], [0, -17], [7.8, -14], [8, 12], [0, 15], [-8, 12]]), '#eef0ee', 1.5);
      edged(g, at([[-5.8, -12], [0, -14.2], [5.8, -12], [6, 10.6], [0, 12.8], [-6, 10.6]]), c, 0.9);
      fill(g, at([[1.2, -13.6], [5.8, -12], [6, 10.6], [1.2, 12.2]]), dark(c, 0.4));
      symbol(g, 1, x, y - 1, 15, markOn(1));
    }
    if (back) { wings(); slung(); }
    const lit = calm ? [lamp[0] + side * 0.6, lamp[1] - 2] : [-7, p.hip[1] + 9];
    if (!calm || back) { if (calm) p.arm(-1, lamp, '#c2ced8', FAIR[0], 1.35); else limb(g, [[-4.8, p.hip[1] - 1], [lit[0], lit[1] - 8]], 1.4, INK); }
    edged(g, [[-3.4, 0], [-3.2, -7], [0, -10.4], [3.2, -7], [3.4, 0]].map(([x, y]) => [lit[0] + x, lit[1] + y]), '#ffc04f', 1.4);
    fill(g, [[-1.3, -1.4], [-1.2, -6], [1.2, -6], [1.3, -1.4]].map(([x, y]) => [lit[0] + x, lit[1] + y]), '#fffbe0');
    if (calm) blob(g, lamp[0], lamp[1], 2, 1.6, FAIR[0]);

    const [hx, hy] = [nx + (back ? 0 : 1.2) + (down ? 2 : 0), ny - 5.4 + (down ? 2 : 0)], honey = ['#b98549', '#d9ae72', '#8d5d33'];
    for (const [w, tone] of [[2.8, INK], [1.4, '#ffdc7c']]) for (const [from, to] of [[-2.9, -1.5], [-1.2, 0.1]]) { g.strokeStyle = tone; g.lineWidth = w; g.beginPath(); g.ellipse(hx, hy - 4, 10.4, 9.6, -0.1, from, to); g.stroke(); } // the cracked halo
    edged(g, [[hx - 6.6, hy + 5], [hx - 7, hy - 3], [hx - 3.4, hy - 8.4], [hx + 1, hy - 9.4], [hx + 5.4, hy - 7], [hx + 6.6, hy - 1], [hx + 5.6, hy + 5]], honey[0], 1.3);
    if (!back) {
      bare(g, hx + 0.4, hy + 0.6, FAIR, '#5f86a8');
      parting(g, hx, hy, honey);
    }
    const from = back ? [hx, hy + 1] : [hx - 5, hy + 3], to = back ? [nx - 1 - flow * 0.4, ny + 21] : [nx - 7.6 - flow * 0.5, ny + 19];
    for (let i = 0; i < 6; i++) { const k = i / 5, x = lerp(from[0], to[0], k) + (i % 2 ? 0.8 : -0.8), y = lerp(from[1], to[1], k), r = 3.2 - k * 1.1; blob(g, x, y, r + 1.1, r + 0.9, INK); blob(g, x, y, r, r - 0.2, honey[i % 2]); }
    if (p.struck) arc(g, nx + 2, ny + 6, 44, -0.9, 1.95, 13, '#ffedc0');
    if (!calm) { held(g, ...hand, angle, hammer); p.arm(-1, hand, '#c2ced8', STEEL, 1.25); }
    p.shoulder(-1, '#d5dfe8', 4.6);
  },

  function maren(g, back, anim, t, c) {
    const p = body(g, 2, anim, t, { stride: HERO_STRIDE / SIZE[2], wide: 0.94, neck: -33, hip: -15.5 });
    p.neck[0] += 1.2;
    const [nx, ny] = p.neck, strike = anim === 'strike', down = anim === 'down';
    const near = strike ? [nx + lerp(14, -9, p.r), ny + lerp(6, -8, p.r)] : down ? [nx - 9, ny + 16] : [nx - 12, ny + 11 - (anim === 'walk' ? p.w * 2 : 0)];
    const off = strike ? [nx + lerp(4, 13, p.r), ny + lerp(15, 3, p.r)] : down ? [nx + 9, ny + 16] : [nx + 12, ny + 10 + (anim === 'walk' ? p.w * 2 : 0)];
    const hook = (s) => (h) => { // steel, bright along the inner edge
      shaft(h, 6, -3, '#4a3a30', 2.6);
      const at = (pts) => pts.map(([a, b]) => [a * s, b]);
      edged(h, at([[-1.8, -2], [2, -2], [2.6, -15], [5.6, -22], [11, -25.6], [17, -23], [18.6, -18], [20.6, -25], [14, -31.4], [6, -30], [-0.4, -23], [-2.4, -13]]), '#8d989e', 1.3);
      fill(h, at([[0.2, -3], [1.8, -3], [2.6, -15], [5.6, -22], [11, -25.6], [17, -23], [18.4, -19], [19, -25], [12, -28], [5, -26], [0.8, -17]]), '#dfe5e4');
      limb(h, at([[2, -5], [2.6, -15], [5.6, -21.6], [11, -25], [16.6, -22.8]]), 1.1, '#ffffff');
    };
    const flow = anim === 'walk' ? 6 + p.w * 2 : down ? -2 : 3 + p.w;
    const cloak = [[nx - 7, ny + 2], [nx + 6, ny + 2], [9, -14], [8 - flow * 0.3, -4], [2 - flow * 0.6, -6], [-3 - flow, -1], [-7 - flow, -5], [-12 - flow * 1.3, 0 + p.w], [-16 - flow * 1.7, -6], [-11 - flow * 0.6, -19]];
    const cape = () => { edged(g, cloak, c, 1.4); fill(g, [[nx + 1, ny + 3], [nx + 5.4, ny + 3], [8.4, -14], [7 - flow * 0.3, -5], [2 - flow * 0.6, -7]], dark(c, 0.4)); for (const x of [-5, -1]) limb(g, [[nx + x, ny + 8], [x * 1.6 - 4 - flow * 0.8, -6]], 1.3, dark(c, 0.5)); };
    const silver = ['#c3c7d1', '#e9ebef', '#8f94a5'], blown = anim === 'walk' ? 3 + p.w * 1.5 : p.w;
    const [hx, hy] = [nx + (back ? 0.2 : 1) + (down ? 1.4 : 0), ny - 5 + (down ? 2 : 0)];
    const mane = () => { // straight, to the small of the back
      edged(g, [[hx - 6.6, hy - 1], [hx - 3.4, hy - 8], [hx + 0.6, hy - 9.2], [hx + 4.8, hy - 7], [hx + 6.4, hy - 1], [hx + 5.8 - blown * 0.4, hy + 13], [hx + 1 - blown * 0.7, hy + 19], [hx - 4 - blown, hy + 20], [hx - 9 - blown, hy + 17], [hx - 7.4 - blown * 0.4, hy + 6]], silver[2], 1.3);
      for (const [x, tone] of [[-6.4, silver[0]], [-3, silver[1]], [0.4, silver[0]]]) limb(g, [[hx + x * 0.6, hy - 6], [hx + x - blown * 0.3, hy + 5], [hx + x - 0.6 - blown * 0.8, hy + 16]], 1.8, tone);
    };
    const second = () => { held(g, ...off, strike ? lerp(2.2, 0.4, p.r) : down ? 1.5 : 0.66, hook(1)); p.arm(1, off, '#3a2b24', ELF[1], 1.06); };
    if (!back) { mane(); cape(); second(); }
    p.leg(2, '#2f2420', '#2a2430');
    p.leg(0, '#5a4438', '#43303a');
    if (back) second();
    p.coat('#4b382e', -9);
    if (back) { cape(); mane(); }
    else {
      edged(g, [[nx - 4.8, ny + 3], [nx + 5, ny + 3], [4.8, p.hip[1] - 3], [-4.2, p.hip[1] - 3]], '#6d5243', 1);
      fill(g, [[nx + 1.8, ny + 3.4], [nx + 4.6, ny + 3.4], [4.4, p.hip[1] - 3.4], [2, p.hip[1] - 3.4]], '#3a2b24');
      for (let i = 0; i < 3; i++) limb(g, [[nx - 2, ny + 7 + i * 3], [nx + 2, ny + 7 + i * 3]], 1.1, '#cfc6b4');
    }
    edged(g, [[nx - 5.4, ny - 2], [nx + 0.4, ny + 3.6], [nx + 5.8, ny - 2], [nx + 5.6, ny + 3.4], [nx + 0.4, ny + 6], [nx - 5.4, ny + 3.4]], dark(c, 0.3), 1.1); // high collar
    for (const s of back ? [-1, 1] : [1, -1]) { // ears, long and slender
      const at = (pts) => pts.map(([x, y]) => [hx + s * x, hy + y]);
      edged(g, at([[4, 3.4], [5, -0.6], [10, -3], [16, -6.4], [12, 1], [7, 4.6]]), s < 0 ? ELF[0] : ELF[1], 1.2);
    }
    edged(g, [[hx - 6.2, hy + 5], [hx - 6.8, hy - 3], [hx - 3.4, hy - 8.4], [hx + 1, hy - 9.4], [hx + 5.4, hy - 7], [hx + 6.6, hy - 1], [hx + 5.4, hy + 5]], back ? silver[0] : silver[1], 1.3);
    if (!back) {
      bare(g, hx + 0.4, hy + 0.6, ELF, '#5f9488');
      limb(g, [[hx - 2.4, hy + 2.6], [hx + 4.2, hy + 2.6]], 1.1, '#a3262a');
      parting(g, hx, hy, silver);
      locks(g, [hx - 5, hy + 2], [[hx - 6.4, hy + 17]], 3.4, silver);
    } else mane();
    // the wolf's skull on her shoulder, in its own fur
    const [sx, sy] = [nx + (back ? -7.4 : 7.6), ny + 3.4];
    tufts(g, sx - 4.6, sx + 4.8, sy + 0.6, 5, 7.4, ['#f4f0f4', '#cfc9d8', '#e2dde8']);
    edged(g, [[-4, -3.4], [0, -5.4], [4.2, -3.2], [3.6, 0.6], [2, 5], [-1, 5], [-3.4, 0.6]].map(([x, y]) => [sx + x, sy + y]), '#f3ead9', 1.2);
    for (const x of [-1.8, 1.9]) blob(g, sx + x, sy - 1, 1.1, 1, INK);
    if (p.struck) { arc(g, nx + 2, ny + 5, 42, -0.8, 1.9, 9, '#f0efe8'); arc(g, nx - 1, ny + 12, 36, 0.4, 2.5, 7, '#f0efe8'); }
    held(g, ...near, strike ? lerp(1.9, -1, p.r) : down ? -1.5 : -0.62, hook(strike ? 1 : -1));
    p.arm(-1, near, '#6d5243', '#7d5a44', 1.1);
  },

  function lucen(g, back, anim, t, c) {
    const p = body(g, 3, anim, t, { stride: HERO_STRIDE / SIZE[3], wide: 0.94, neck: -34.5, hip: -17 });
    const [nx, ny] = p.neck, strike = anim === 'strike', down = anim === 'down';
    if (strike) p.neck[0] += 2 - p.r * 2;
    const hand = strike ? [nx + lerp(19, -4, p.r), ny + lerp(4, 6, p.r)] : down ? [nx + 9, ny + 17] : [nx + 11, ny + 13 + (anim === 'walk' ? p.w : 0)];
    const angle = strike ? lerp(1.55, 1.1, p.r) : down ? 1.7 : 2.5;
    const flow = anim === 'walk' ? 6 + p.w * 2 : down ? 0 : 2 + p.w;
    const pale1 = pale(c, 0.12);
    const hem = down ? 0 : -3;
    // the long coat: narrow waist, wide tails
    const coat = [[nx - 6.4, ny + 1], [nx + 6.4, ny + 1], [6.6, ny + 9], [4.4, p.hip[1] - 4], [8, -10], [9.4 - flow * 0.3, hem], [4 - flow * 0.3, hem - 2], [2, p.hip[1] + 3], [-1 - flow * 0.5, hem - 1], [-7 - flow, hem + 2 + p.w], [-12 - flow * 1.5, hem - 1], [-8.4 - flow * 0.4, -12], [-4.8, p.hip[1] - 4], [-6.8, ny + 9]];
    if (!back) edged(g, [[-4, p.hip[1] - 4], [5, p.hip[1] - 4], [9 - flow * 0.4, hem - 2], [-9 - flow * 1.6, hem - 2]], dark(c, 0.62), 1.1);
    p.leg(2);
    p.leg(0);
    if (back) p.arm(1, hand, null, BONECOL, 1.1);
    edged(g, coat, pale1, 1.4);
    fill(g, [[nx + 1, ny + 1], [nx + 6.4, ny + 1], [6.6, ny + 9], [4.4, p.hip[1] - 4], [8, -10], [9.4 - flow * 0.3, hem], [4 - flow * 0.3, hem - 2], [2, p.hip[1] + 3], [1, p.hip[1]]], dark(c, 0.42));
    for (const [a, b] of [[[-6, ny + 9], [-9 - flow, hem - 1]], [[-3.4, p.hip[1]], [-4 - flow * 0.7, hem - 1]]]) limb(g, [a, b], 1.1, dark(c, 0.5));
    if (!back) {
      edged(g, [[nx - 3.4, ny + 2], [nx + 3.8, ny + 2], [3, p.hip[1] - 3], [-2, p.hip[1] - 3]], '#160f1e', 1);
      for (let i = 0; i < 3; i++) { const y = ny + 9.6 + i * 2.6; brush(g, [[nx - 2.6, y + 1], [nx + 0.3, y - 0.4], [nx + 3, y + 1]], 1.3, '#e0d6c2'); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = ny + 7 + i * 3.4, x = nx + 0.4 + s * 3.4; limb(g, [[x, y], [x + s * 3, y - 0.4]], 2.5, INK); limb(g, [[x, y], [x + s * 3, y - 0.4]], 1.2, s < 0 ? '#f1eff6' : '#a9a4ba'); }
      edged(g, [[nx - 3, ny + 1], [nx + 3.4, ny + 1], [nx + 3, ny + 6], [nx + 0.4, ny + 8], [nx - 2.4, ny + 6]], '#f1ebe9', 0.9); // lace
    }
    // high collar like a pair of blades
    for (const s of back ? [-1, 1] : [1, -1]) edged(g, [[nx + s * 2, ny + 4], [nx + s * 9.4, ny + 3.4], [nx + s * 8.6, ny - 3], [nx + s * 7.4, ny - 10.6], [nx + s * 3.6, ny - 3]], s < 0 ? pale(c, 0.35) : dark(c, 0.3), 1.2);
    const [hx, hy] = [nx + (back ? 0 : 0.8) + (down ? 1.6 : 0), ny - 6 + (down ? 2 : 0)];
    const brown = ['#6a453c', '#4a2f2c', '#7d5548'], lift = flow * 0.5;
    if (back) {
      blob(g, hx, hy - 1, 5.8, 6.8, INK); blob(g, hx, hy - 1.2, 4.8, 5.8, '#4a2f2c');
      locks(g, [hx, hy - 4], [[-7, 9], [-3.6, 12], [0, 13], [3.4, 12], [6.4, 9]].map(([x, y]) => [hx + x - lift, hy + y]), 3.4, brown);
    } else {
      locks(g, [hx - 2, hy - 5], [[-8, 9], [-10.6, 12], [-6, 14]].map(([x, y]) => [hx + x - lift, hy + y]), 3, brown);
      locks(g, [hx + 3, hy - 5], [[8.4, 9], [6.6, 12]].map(([x, y]) => [hx + x - lift * 0.5, hy + y]), 2.6, brown);
      const at = (pts) => pts.map(([a, b]) => [hx + a, hy + b]);
      const gape = strike ? 10.4 : 9;
      edged(g, at([[-3, 1], [4.6, 1], [4.6, gape - 2], [2.6, gape], [-0.6, gape], [-2.8, gape - 2.4]]), '#d6cbb0', 1.2); // the jaw hangs open
      edged(g, at([[-1.8, 2.6], [3.4, 2.6], [3.2, gape - 2.6], [-1.4, gape - 2.8]]), '#1a0f24', 0.6);
      blob(g, hx + 0.9, hy + 5, 1.4, 1.2, '#8f46e0');
      edged(g, at([[-5, -2], [-3.8, -6.4], [0.6, -7.6], [4.8, -6.2], [6.2, -2], [5.2, 1.8], [3.8, 3.4], [-2, 3.4], [-4.4, 1.6]]), '#cfc4b0', 1.2);
      fill(g, at([[-4.6, -2], [-3.6, -6], [0.6, -7.2], [1.4, -4.4], [0.4, -2], [1.2, 0.6], [0.2, 3], [-1.8, 3], [-4, 1.4]]), '#fdfbfa'); // half a porcelain face
      limb(g, at([[0.8, -7], [1.6, -4.4], [0.6, -2], [1.3, 0.6], [0.4, 3]]), 0.9, INK);
      for (const x of [-1, 0.8, 2.6]) limb(g, at([[x, 2.6], [x, 4]]), 1, '#f6efdf');
      blob(g, hx - 1.7, hy - 1.6, 1.4, 1, INK);
      blob(g, hx + 3.4, hy - 1.6, 2, 2.1, INK); blob(g, hx + 3.4, hy - 1.6, 1.2, 1.3, WITCH);
    }
    edged(g, [[-5, -5.4, 1], [-6, -10, 1], [-2.6, -8.6, 1], [0.4, -12.6, 1], [3, -8.8, 1], [6.8, -10.4, 1], [6, -5.2, 1], [0.6, -6.8]].map(([a, b, k]) => [hx + a, hy + b, k]), '#dcb359', 1.2);
    if (p.struck) { g.globalAlpha = 0.85; fill(g, [[nx + 20, ny + 1], [nx + 72, ny + 4.6], [nx + 20, ny + 7]], '#f6e6ff'); g.globalAlpha = 1; }
    held(g, ...hand, angle, (h) => {
      shaft(h, 6, 0, '#2d2436', 2);
      edged(h, [[-1.5, -1], [1.5, -1], [2, -24], [4, -43], [-0.6, -26]], '#dfe3ea', 1.1);
      limb(h, [[-4.6, -0.6], [4, -0.6], [4.4, 5]], 3.4, INK);
      limb(h, [[-4.4, -0.6], [4, -0.6], [4.2, 4.6]], 1.7, GOLD);
    });
    if (!back) p.arm(1, hand, null, BONECOL, 1.1);
    // sleeve, and the other hand kept politely behind his back
    limb(g, [[nx - 5.4, ny + 4], [nx - 9.6, ny + 12], strike ? [nx - 14, ny + 6] : [nx - 5, ny + 17]], 7, INK);
    limb(g, [[nx - 5.4, ny + 4], [nx - 9.6, ny + 12], strike ? [nx - 14, ny + 6] : [nx - 5, ny + 17]], 4.8, pale1);
    if (!back || strike) blob(g, ...(strike ? [nx - 15, ny + 5] : [nx - 4, ny + 17.6]), 2.4, 2.2, BONECOL);
    if (!back) { limb(g, [[nx + 5.4, ny + 4], [nx + 9, ny + 8]], 6.4, INK); limb(g, [[nx + 5.4, ny + 4], [nx + 9, ny + 8]], 4.2, dark(c, 0.35)); }
  },
];

export function hero(g, house, view, anim, t) {
  g.save();
  g.scale(SIZE[house], SIZE[house]);
  HEROES[house](g, view === 'back', anim, t, colourOf(house));
  g.restore();
}
// Light that spills past the ink line.
export function heroGlow(g, house, view, anim) {
  const calm = anim === 'idle' || anim === 'walk', side = view === 'back' ? -1 : 1;
  if (house === 1) glow(g, calm ? side * 22 : -10, calm ? -51 : -15, calm ? 24 : 17, '255,190,90', 0.6);
}
