// The four heroes as they stand on the field. Drawn with the soldiers' body, larger, so they never look like one of the crowd.
import { INK, blob, dark, fill, glow, limb, markOn, pale, symbol, taper } from './art.js';
import { edged } from './art-rig.js';
import { BONECOL, GOLD, SKINS, STEEL, WITCH, arc, body, colourOf, ear, face, held, lerp, shaft, wing } from './art-soldiers.js';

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
    if (!back && !strike) held(g, ...hand, angle, slab);
    p.leg(2, '#51463c', '#453a31');
    p.leg(0, '#6b5d4e', '#5a4b3e');
    p.arm(1, strike ? [hand[0] + 1, hand[1] + 3] : hand, '#8a6048', '#8a6a50', 1.4);
    p.coat('#6b5c4c', -8);
    p.plate('#97958e', 1.28);
    edged(g, [[nx - 7, ny + 4], [nx - 3, ny + 3], [7.4, p.hip[1] - 5], [6.6, p.hip[1] - 1]], c, 1);
    edged(g, [[-1, p.hip[1] - 4], [5, p.hip[1] - 4], [5.4, -4], [2.6, -6.4], [0.4, -3.4]], c, 1);
    if (back && !strike) held(g, ...hand, angle, slab);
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
    p.arm(-1, strike ? [hand[0] - 2, hand[1]] : down ? [nx + 4, ny + 18] : [nx + 2, ny + 16], '#c89873', '#d9cdb2', 1.5);
    const e = [nx - 8.6, ny + 5];
    tufts(g, e[0] - 4, e[0] + 7, e[1] - 1, 5, 10, ['#b8a07e', '#94795b', '#cdb795']);
  },

  function isolde(g, back, anim, t, c) {
    const p = body(g, 1, anim, t, { stride: HERO_STRIDE / SIZE[1], wide: 1.1, neck: -33, hip: -15.5 });
    const [nx, ny] = p.neck, strike = anim === 'strike', down = anim === 'down';
    const guard = [nx + 8, ny + 14 - (down ? 3 : 0)];
    const hand = strike ? [nx + lerp(13, -8, p.r), ny + lerp(5, -8, p.r)] : down ? [nx - 10, ny + 17] : [nx - 9, ny + 9 + (anim === 'walk' ? p.w : 0)];
    const angle = strike ? lerp(1.8, -0.9, p.r) : down ? -1.75 : -0.32;
    const wings = () => {
      const open = down ? 0.2 : strike ? 1.1 - p.r * 0.2 : 0.86 + p.w * (anim === 'walk' ? 0.08 : 0.03);
      wing(g, nx + 3, ny + 7, 1, 0.98, open, '#8d8883');
      wing(g, nx - 3, ny + 7, -1, 1.14, open);
    };
    const wall = () => {
      p.arm(1, guard, '#7f8990', STEEL);
      const [x, y] = [guard[0] + 1, guard[1] - 0.6];
      const pts = [[-8.4, -15], [0, -18], [8.4, -15], [8.8, 13], [0, 16], [-8.8, 13]].map(([a, b]) => [x + a, y + b]);
      fill(g, pts.map(([a, b]) => [a + 1, b + 0.8]), INK);
      edged(g, pts, '#dfe2df', 1.4);
      const inner = [[-6.4, -12.8], [0, -15.2], [6.4, -12.8], [6.6, 11.4], [0, 13.8], [-6.6, 11.4]].map(([a, b]) => [x + a, y + b]);
      edged(g, inner, c, 0.9);
      fill(g, [[1.4, -14.6], [6.4, -12.8], [6.6, 11.4], [1.4, 13.2]].map(([a, b]) => [x + a, y + b]), dark(c, 0.42));
      symbol(g, 1, x, y - 1, 16, markOn(1));
    };
    const hammer = (h) => {
      shaft(h, 13, -22, '#7b5a3c', 2.4);
      edged(h, [[-8, -33], [7.6, -33], [8.6, -22], [-8, -22]], '#a4adb2', 1.4);
      fill(h, [[-7.8, -32.6], [-3.4, -32.6], [-3.4, -22.4], [-7.8, -22.4]], '#eef0ec');
      edged(h, [[-2.4, -34], [2.6, -34], [2.6, -21], [-2.4, -21]], GOLD, 1);
      taper(h, 0, -34, 0, -40, 3.6, 0.8, INK);
    };
    if (!back) wings();
    p.leg(2, '#565f67', '#5f6a72');
    p.leg(0, '#8f999f', '#a9b2b6');
    if (back) wall();
    p.coat(c, -6, '#d2b064');
    p.plate('#aab4ba', 1);
    // the lantern at her belt
    const [lx, ly] = [-5.6 + (anim === 'walk' ? p.w * 1.6 : 0), p.hip[1] + 2];
    limb(g, [[-4.8, p.hip[1] - 3], [lx, ly]], 1.4, INK);
    edged(g, [[lx - 3, ly], [lx, ly - 2.6], [lx + 3, ly], [lx + 3.2, ly + 6.6], [lx - 3.2, ly + 6.6]], '#ffbe55', 1.3);
    fill(g, [[lx - 1.2, ly + 1.4], [lx + 1.2, ly + 1.4], [lx + 1.2, ly + 5], [lx - 1.2, ly + 5]], '#fff3cc');
    if (back) wings(); else wall();
    // mail coif with a gilt band
    const [hx, hy] = [nx + (back ? 0 : 1) + (down ? 2 : 0), ny - 5 + (down ? 2 : 0)];
    edged(g, [[hx - 7, hy + 9], [hx - 6, hy - 3], [hx - 2.6, hy - 8], [hx + 2.6, hy - 8], [hx + 6, hy - 3], [hx + 7, hy + 8.4], [hx, hy + 11]], '#8f999f', 1.2);
    fill(g, [[hx + 2, hy - 8], [hx + 6, hy - 3], [hx + 7, hy + 8.4], [hx + 1.6, hy + 10.6]], '#4a545c');
    if (!back) face(g, hx - 0.8, hy, SKINS[1]);
    limb(g, [[hx - 5.6, hy - 2.8], [hx, hy - 4], [hx + 5.8, hy - 2.8]], 3, INK);
    limb(g, [[hx - 5.4, hy - 2.9], [hx, hy - 4.1], [hx + 5.6, hy - 2.9]], 1.6, '#e2b355');
    if (p.struck) arc(g, nx + 2, ny + 6, 44, -0.9, 1.95, 13, '#ffedc0');
    held(g, ...hand, angle, hammer);
    p.arm(-1, hand, '#aab4ba', STEEL, 1.15);
    p.shoulder(-1, '#c3cbce', 5);
  },

  function maren(g, back, anim, t, c) {
    const p = body(g, 2, anim, t, { stride: HERO_STRIDE / SIZE[2], wide: 0.96, neck: -31.5, hip: -14.5 });
    p.neck[0] += 1.6;
    const [nx, ny] = p.neck, strike = anim === 'strike', down = anim === 'down';
    const near = strike ? [nx + lerp(14, -9, p.r), ny + lerp(6, -8, p.r)] : down ? [nx - 9, ny + 16] : [nx - 12, ny + 9 - (anim === 'walk' ? p.w * 2 : 0)];
    const off = strike ? [nx + lerp(4, 13, p.r), ny + lerp(15, 3, p.r)] : down ? [nx + 9, ny + 16] : [nx + 12, ny + 8 + (anim === 'walk' ? p.w * 2 : 0)];
    const hook = (s, tone) => (h) => {
      shaft(h, 6, -3, '#6d4a34', 2.6);
      const pts = [[-1.8, -2], [2, -2], [2.6, -15], [5.6, -22], [11, -25.6], [17, -23], [18.6, -18], [20.6, -25], [14, -31.4], [6, -30], [-0.4, -23], [-2.4, -13]].map(([a, b]) => [a * s, b]);
      edged(h, pts, tone, 1.3);
      fill(h, [[-1.6, -3], [-0.2, -3], [0.4, -14], [3, -23], [8, -28.6], [14, -30.4], [6, -29], [-0.2, -22.6], [-2.2, -13]].map(([a, b]) => [a * s, b]), '#f8f7ee');
    };
    const flow = anim === 'walk' ? 6 + p.w * 2 : down ? -2 : 2 + p.w;
    const cloak = [[nx - 7, ny + 2], [nx + 5, ny + 2], [7, -14], [6 - flow * 0.3, -6], [2 - flow * 0.6, -9], [-2 - flow, -2], [-6 - flow, -7], [-10 - flow * 1.3, -1 + p.w], [-14 - flow * 1.7, -7], [-10 - flow * 0.6, -19]];
    const cape = () => { edged(g, cloak, c, 1.3); for (const x of [-4, 0, 4]) limb(g, [[nx + x, ny + 8], [x * 1.4 - 3 - flow * 0.7, -8]], 1.2, dark(c, 0.55)); };
    if (!back) cape();
    if (!back) { held(g, ...off, strike ? lerp(2.2, 0.4, p.r) : down ? 1.5 : 0.66, hook(1, '#a9adab')); p.arm(1, off, '#8a7050', SKINS[2], 1.06); }
    p.leg(2, '#5b4632', '#3f3127');
    p.leg(0, '#7a5f44', '#5a4634');
    if (back) { held(g, ...off, strike ? lerp(2.2, 0.4, p.r) : down ? 1.5 : 0.66, hook(1, '#a9adab')); p.arm(1, off, '#8a7050', SKINS[2], 1.06); }
    p.coat('#6f5a42', -10, GOLD);
    if (back) cape();
    else { edged(g, [[nx - 5.4, ny + 3], [nx + 5.4, ny + 3], [5, p.hip[1] - 4], [-4.6, p.hip[1] - 4]], '#8a6c4c', 1); for (let i = 0; i < 4; i++) limb(g, [[nx - 1.6, ny + 5 + i * 3], [nx + 1.8, ny + 6.6 + i * 3]], 1.1, c); }
    tufts(g, nx - 9, nx + 8, ny + 3, 8, 8, ['#a59c92', '#6d645d', '#c4bbad']);
    const [hx, hy] = [nx + (back ? 0.4 : 1.4) + (down ? 1.4 : 0), ny - 4 + (down ? 2 : 0)];
    ear(g, hx - 3.4, hy - 0.6, -1, 1.5);
    ear(g, hx + 3.8, hy - 0.6, 1, 1.5);
    edged(g, [[hx - 6.4, hy + 7], [hx - 6.6, hy - 5], [hx, hy - 10], [hx + 6, hy - 6], [hx + 6.4, hy + 6]], '#7d746b', 1.2);
    if (!back) {
      face(g, hx - 0.8, hy + 1.6, SKINS[2]);
      limb(g, [[hx - 0.6, hy + 2.4], [hx + 5, hy + 2]], 2.6, '#d8402f');
      for (const x of [0.8, 3.8]) blob(g, hx + x, hy + 2, 0.7, 0.7, '#ffe9a0');
      for (const [x, s] of [[-5, -1], [6, 1]]) { limb(g, [[hx + x, hy + 4], [hx + x + s, hy + 14]], 4, INK); limb(g, [[hx + x, hy + 4], [hx + x + s, hy + 13.6]], 2.2, '#7e2b20'); }
    }
    // the wolf's skull over her brow, muzzle forward
    for (const s of [-1, 1]) edged(g, [[hx + s * 3, hy - 9], [hx + s * 6.6, hy - 17], [hx + s * 7.4, hy - 6]], s < 0 ? '#a59c92' : '#6d645d', 1.2);
    const sk = back ? [[-5, -4], [-4, -10], [0, -12], [4, -10], [5, -4], [0, -2]] : [[-4.6, -4], [-4.4, -9.6], [0, -12], [5, -10.6], [9.4, -5], [12, -1.6], [9.6, 0.6], [5, -1.6], [0, -2.6]];
    edged(g, sk.map(([a, b]) => [hx + a, hy + b]), '#efe6cf', 1.3);
    if (!back) { fill(g, [[5, -1.6], [9.6, 0.6], [12, -1.6], [7, -4], [0, -4], [0, -2.6]].map(([a, b]) => [hx + a, hy + b]), '#a3947a'); blob(g, hx + 2.4, hy - 6.8, 2, 1.7, INK); for (const x of [5.4, 8]) fill(g, [[x - 1, -1.2], [x + 1, -0.8], [x, 2.6]].map(([a, b]) => [hx + a, hy + b]), '#fff7e4'); }
    if (p.struck) { arc(g, nx + 2, ny + 5, 42, -0.8, 1.9, 9, '#ffd9cc'); arc(g, nx - 1, ny + 12, 36, 0.4, 2.5, 7, '#ffd9cc'); }
    held(g, ...near, strike ? lerp(1.9, -1, p.r) : down ? -1.5 : -0.62, hook(strike ? 1 : -1, '#c3c7c4'));
    p.arm(-1, near, '#a58560', SKINS[2], 1.1);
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
      edged(g, [[nx - 2.6, ny + 2], [nx + 3, ny + 2], [2.4, p.hip[1] - 4], [-1.4, p.hip[1] - 4]], '#2d2436', 1);
      edged(g, [[nx - 3, ny + 1], [nx + 3.4, ny + 1], [nx + 3, ny + 6], [nx + 0.4, ny + 9.6], [nx - 2.4, ny + 6]], '#f1ebe9', 0.9); // lace
      for (let i = 0; i < 3; i++) blob(g, 0.6, p.hip[1] - 7 - i * 3, 0.8, 0.8, '#e8e2ea');
    }
    // high collar like a pair of blades
    for (const s of back ? [-1, 1] : [1, -1]) edged(g, [[nx + s * 2, ny + 4], [nx + s * 9.4, ny + 3.4], [nx + s * 8.6, ny - 3], [nx + s * 7.4, ny - 10.6], [nx + s * 3.6, ny - 3]], s < 0 ? pale(c, 0.35) : dark(c, 0.3), 1.2);
    const [hx, hy] = [nx + (back ? 0 : 0.8) + (down ? 1.6 : 0), ny - 6 + (down ? 2 : 0)];
    blob(g, hx - 0.4, hy - 1, 5.6, 6.6, INK);
    blob(g, hx - 0.4, hy - 1.2, 4.6, 5.6, '#5b352c');
    taper(g, hx - 3.4, hy + 1, hx - 9 - flow * 0.5, hy + 12, 5, 1.6, INK); // tied hair
    taper(g, hx - 3.4, hy + 1, hx - 8.6 - flow * 0.5, hy + 11, 3, 0.7, '#7b4a3a');
    if (!back) {
      const f = [[-2.6, -4], [0.6, -5.4], [5, -4], [5.6, 0], [4.4, 4], [2, 6], [-1.6, 3.6]].map(([a, b]) => [hx + a, hy + b]);
      edged(g, f, '#fbf7f0', 1.1); // porcelain
      fill(g, [[2.4, -4.8], [5, -4], [5.6, 0], [4.4, 4], [2.2, 5.8], [1.8, 2], [3, -1]].map(([a, b]) => [hx + a, hy + b]), dark(BONECOL, 0.28)); // and what is under it
      limb(g, [[hx + 2.4, hy - 5], [hx + 3, hy - 1], [hx + 1.8, hy + 2], [hx + 2.4, hy + 5.6]], 1, INK);
      blob(g, hx - 0.2, hy - 0.8, 1, 1.1, INK);
      blob(g, hx + 4, hy - 0.8, 1.6, 1.8, INK);
      blob(g, hx + 4, hy - 0.8, 1, 1.1, WITCH);
    }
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
  if (house === 1) glow(g, -9, anim === 'down' ? -6 : -16, 17, '255,180,80', 0.5);
}
