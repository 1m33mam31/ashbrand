// The newer soldiers: spears and catapults for every race, one elite for each, and the three free peoples who join at a lodge.
// Drawn facing right like everyone in art-soldiers.js. Nothing from there may be used before the first call: the two files load each other.
import { INK, blob, dark, fill, limb, markOn, mix, pale, symbol, taper } from './art.js';
import { VIOLET, fire } from './art-casters.js';
import { edged } from './art-rig.js';
import { BONECOL, GOLD, METAL, SKINS, STEEL, STRIDES, antler, arc, blow, body, bowAt, cart, colourOf, ear, face, foot, held, helm, lerp, shaft, shield, skull, wing } from './art-soldiers.js';

const COLD = '#c4efff', COLD_RGB = '150,215,255', FIRE_RGB = '255,190,90';
const TAU = 6.283;
const GROUND = [0, 12, 4, '20,17,14', 0.05]; // too faint to see: keeps the ground in the picture of those who float, or their shadow is cut off
// The place `k` pixels up a pole held at `hand`.
const along = ([x, y], angle, k) => [x + Math.sin(angle) * k, y - Math.cos(angle) * k];
// A streak where a point has just been driven home.
const thrust = (g, x, y, len, colour = '#fff8e6') => { g.globalAlpha = 0.8; fill(g, [[x, y - 2.4], [x + len, y + 1], [x, y + 3]], colour); g.globalAlpha = 1; };

// ---- spears ------------------------------------------------------------
const PIKES = [
  (g) => { // ash and iron, with lugs to stop a horse
    shaft(g, 20, -46, '#a07b50', 2.4);
    limb(g, [[-5, -43], [5, -43]], 3.6, INK);
    limb(g, [[-4.6, -43], [4.6, -43]], 1.8, STEEL);
    edged(g, [[-1.8, -45], [-4, -52], [0, -66], [4, -52], [1.8, -45]], '#d9dfe0', 1.2);
    limb(g, [[0, -47], [0, -61]], 1, '#7b8388');
  },
  (g) => {
    shaft(g, 20, -46, '#e2dccb', 2.4);
    limb(g, [[-2, -44], [2, -44]], 4.6, INK);
    limb(g, [[-2, -44], [2, -44]], 2.8, GOLD);
    edged(g, [[-2, -46], [-3.2, -56], [0, -67], [3.2, -56], [2, -46]], '#f1ede0', 1.2);
  },
  (g) => { // a briar cut whole, thorns left on
    const stem = [[0.6, 20], [-1.4, 6], [1.4, -10], [-1.2, -26], [0.8, -46]];
    limb(g, stem, 4.4, INK);
    limb(g, stem, 2.6, '#7c6a3c');
    for (const [i, y] of [-16, -23, -30, -37].entries()) { const s = i % 2 ? 1 : -1; taper(g, 0, y, s * 6, y - 4, 3.4, 1.2, INK); taper(g, 0, y, s * 5.2, y - 3.6, 1.8, 0.4, '#b4a25c'); }
    edged(g, [[-1.6, -44], [-5.6, -46], [-2.8, -54], [0, -66], [2.8, -54], [5.6, -46], [1.6, -44]], '#e0d5b6', 1.2);
  },
  (g) => { // a black spike with a hook to pull riders down
    shaft(g, 20, -44, '#5b4f60', 2.4);
    for (const y of [-14, -26, -38]) { blob(g, 0, y, 3, 2.2, INK); blob(g, 0, y, 2, 1.3, BONECOL); }
    edged(g, [[-1.8, -43], [-2.4, -52], [0.6, -68], [2.6, -52], [10, -49], [11, -41], [7, -46], [1.8, -43]], '#a09aa8', 1.2);
  },
];

// ---- catapult ----------------------------------------------------------
// The arm flies up as the shot leaves, is wound down again and loaded.
export function catapult(g, house, back, anim, t, lights = []) {
  const c = colourOf(house), { wood, deep, at, beam, wheel } = cart(g, house, back, anim, t);
  const near = 0.36, far = -0.36, strike = anim === 'strike';
  const wound = !strike ? 1 : t < 0.12 ? 0 : Math.min(1, (t - 0.12) / 0.55);
  const loaded = !strike || t > 0.72, angle = lerp(1.62, 0.5, wound), long = 52;
  const on = (k) => at(0.08 - (Math.cos(angle) * k) / 36, 0, 17 + Math.sin(angle) * k);
  const post = (s) => {
    beam(at(-0.52, s, 13), at(0.12, s, 43), 3, deep);
    beam(at(0.62, s, 13), at(0.16, s, 43), 3, deep);
    beam(at(0.14, s, 11), at(0.14, s, 48), 4.4, s > 0 ? wood : deep);
  };
  for (const a of [-0.62, 0.62]) wheel(a, far);
  beam(at(-0.95, far, 12), at(0.92, far, 12), 4.6, deep);
  post(far);
  for (const a of [-0.88, 0.86]) beam(at(a, far, 12), at(a, near, 12), 4, deep);
  beam(at(-0.62, far, 14), at(-0.62, near, 14), 5, '#7a6146'); // windlass
  if (wound > 0) { const [a, b] = [at(-0.62, 0, 16), on(long * 0.72)]; limb(g, [a, b], 2.2, INK); limb(g, [a, b], 1, '#d8c69c'); }
  beam(at(0.08, far, 17), at(0.08, near, 17), 8, '#b59b6c'); // twisted rope
  for (let i = 1; i < 6; i++) { const [x, y] = at(0.08, lerp(far, near, i / 6), 17); limb(g, [[x - 1.6, y - 4], [x + 1.6, y + 4]], 1, INK); }

  const arm = () => {
    const pts = house === 2 ? [on(-4), [on(26)[0] + 2, on(26)[1] + 4], on(long)] : [on(-4), on(long)];
    limb(g, pts, house === 3 ? 6 : 7.6, INK);
    limb(g, pts, house === 3 ? 3.6 : 5, ['#7e6042', '#efe8d6', '#6b5a34', BONECOL][house]);
    if (house === 3) for (let k = 6; k < long; k += 7) { const [x, y] = on(k); blob(g, x, y, 4.6, 4, INK); blob(g, x, y, 3.4, 2.8, k % 2 ? BONECOL : '#b9ad90'); } // a spine
    else for (const k of [14, 30]) { const [x, y] = on(k); limb(g, [[x - 1, y - 3.4], [x + 1, y + 3.4]], 3.4, ['#b9bfc0', GOLD, '#8a2d26'][house]); }
    const [x, y] = on(long);
    if (loaded) {
      const [bx, by] = [x, y - 8];
      if (house === 0) { blob(g, bx, by, 9.4, 9, INK); blob(g, bx, by, 8, 7.6, '#8d877c'); blob(g, bx - 2, by - 2.6, 4.4, 3, '#c4beb0'); limb(g, [[bx + 1, by - 6], [bx + 3, by - 1], [bx + 1.4, by + 3]], 1, INK); }
      if (house === 1) {
        for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2; taper(g, bx + Math.cos(a) * 5, by + Math.sin(a) * 5, bx + Math.cos(a) * 14, by + Math.sin(a) * 14, 6, 1.6, INK); }
        for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2; taper(g, bx + Math.cos(a) * 5, by + Math.sin(a) * 5, bx + Math.cos(a) * 12.6, by + Math.sin(a) * 12.6, 4, 0.6, '#ffc65e'); }
        blob(g, bx, by, 7, 7, '#ffdf92'); blob(g, bx - 1, by - 1, 4, 4, '#fffbe6');
        lights.push([bx, by, 24, FIRE_RGB, 0.6]);
      }
      if (house === 2) { // a seed as big as a man's chest, already sprouting
        blob(g, bx, by, 9.6, 8.6, INK); blob(g, bx, by, 8.2, 7.2, '#8b6a3a'); blob(g, bx - 2.4, by - 2.4, 4, 2.6, '#c39f62');
        for (const d of [-4, 0, 4]) limb(g, [[bx + d, by - 6], [bx + d * 1.4, by], [bx + d, by + 6]], 1, INK);
        for (const s of [-1, 1]) edged(g, [[bx, by - 7], [bx + s * 8, by - 15], [bx + s * 3, by - 7]], '#8fa04a', 1);
      }
      if (house === 3) { skull(g, bx, by - 1, 1.55, back); fire(g, bx, by - 8, 0.9, 1, VIOLET); lights.push([bx, by - 8, 18, '190,120,255', 0.6]); }
    }
    edged(g, [[x - 10, y - 5], [x + 10, y - 5], [x + 6.4, y + 4], [x - 6.4, y + 4]], ['#5d4a38', GOLD, '#4e4e30', '#4b4356'][house], 1.4);
  };
  const bar = () => beam(at(0.14, far - 0.06, 48), at(0.14, near + 0.06, 48), 6, wood);
  // Seen from the front the arm rests behind the crossbar, from behind it comes first.
  if (!back) { arm(); bar(); } else { bar(); arm(); }
  post(near);
  beam(at(-0.95, near, 12), at(0.92, near, 12), 5, wood);
  for (const a of [-0.62, 0.62]) wheel(a, near + 0.05);
  // the empire's cloth over the near side
  const cloth = [[-0.34, 27], [0.44, 27], [0.42, 5], [0.24, 9], [0.05, 2], [-0.14, 9], [-0.32, 5]].map(([a, z]) => at(a, near + 0.07, z));
  edged(g, cloth, back ? dark(c, 0.2) : c, 1.4);
  const [mx, my] = at(0.05, near + 0.07, 17);
  symbol(g, house, mx, my, 15, markOn(house));
  const tops = [at(0.14, far, 50), at(0.14, near, 50)];
  if (house === 0) for (const [x, y] of tops) { blob(g, x, y, 4, 3.4, INK); blob(g, x, y, 2.8, 2.2, '#b9bfc0'); }
  if (house === 1) { wing(g, tops[1][0], tops[1][1] + 3, -1, 0.62, 0.9); wing(g, tops[0][0], tops[0][1] + 3, 1, 0.62, 0.9, '#8d8883'); }
  if (house === 2) for (const [i, [x, y]] of tops.entries()) antler(g, x, y, i === (back ? 1 : 0) ? 1 : -1, 1.05);
  if (house === 3) for (const [x, y] of tops) skull(g, x, y - 3, 0.95, back);
  if (strike && t < 0.12) { const [x, y] = on(long); for (const d of [-7, 0, 7]) limb(g, [[x - 18, y + d - 2], [x - 34 + Math.abs(d), y + d + 5]], 2, '#fff3cf'); }
}

// ---- crossbow ----------------------------------------------------------
// Points along +x. The bow lies flat, so it is seen crossing the stock at a slant.
const crossbow = (drawn, loaded, back) => (g) => {
  const s = back ? -1 : 1, tips = [[8, -11 * s], [-7, 12 * s]];
  const nut = drawn ? [-2, -2] : [9, -1];
  limb(g, [[-15, 1.6], [-5, 0], [20, 0]], 6.6, INK);
  limb(g, [[-15, 1.6], [-5, 0], [20, 0]], 4.2, '#8a5f3c');
  limb(g, [[-12, 0.2], [18, -1.2]], 1.2, '#c4976a');
  for (const [col, w] of [[INK, 5], ['#b7bec1', 2.8]]) for (const [x, y] of tips) limb(g, [[17, 0], [(17 + x) / 2 + 3, y * 0.62], [x, y]], w, col);
  limb(g, [tips[0], nut, tips[1]], 1.1, '#f3ead4');
  g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(23, 0, 3.4, 2.8, 0, 0, 7); g.stroke();
  if (loaded) { limb(g, [[-1, -2.6], [22, -2.6]], 3, INK); limb(g, [[-1, -2.6], [21, -2.6]], 1.4, '#e8dcbc'); edged(g, [[21, -5.4], [29, -2.6], [21, 0.2]], '#eef1f0', 1); }
};
const PAVISE = [[-10.5, -19], [-3, -21.5], [3, -21.5], [10.5, -19], [11, 17], [3, 20], [-3, 20], [-11, 17]];

// Feathers in rows, each laid over the one below. `row` is [x0, x1, y, length, lean].
function plumage(g, rows, tones) {
  for (const [r, [x0, x1, y, len, lean]] of rows.entries()) {
    const n = Math.max(4, Math.round(Math.abs(x1 - x0) / 3.6));
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = lerp(x0, x1, k), top = y - Math.sin(k * Math.PI) * 3, l = len * (0.82 + ((i * 7 + r * 3) % 4) * 0.09), dx = (k - 0.5) * lean * 2;
      taper(g, x, top, x + dx, top + l, 7, 2.4, INK);
      taper(g, x, top, x + dx * 0.94, top + l * 0.92, 4.8, 0.9, tones[(i + r) % tones.length]);
    }
  }
}

export const FRONTLINE = {
  spearman(g, house, back, anim, t, risen, lights) {
    const c = colourOf(house), dead = house === 3, strike = anim === 'strike';
    const p = body(g, house, anim, t, { stride: STRIDES.spearman, wide: 0.96 }), [nx, ny] = p.neck;
    const hand = strike ? [nx + lerp(6, -9, p.r), ny + lerp(9, 11, p.r)] : [nx + 8.5, ny + 13 + (anim === 'walk' ? p.w * 0.8 : 0)];
    const angle = strike ? lerp(1.62, 1.44, p.r) : anim === 'walk' ? 0.2 : 0.06; // upright on the road, levelled to fight
    const ahead = along(hand, angle, strike ? 13 : 9);
    const pike = () => {
      if (p.struck) thrust(g, hand[0] + 34, hand[1] + 1, 58);
      held(g, ...hand, angle, PIKES[house]);
      if (house === 1) { // a small lantern swings below the blade
        const [x, y] = along(hand, angle, 41), lx = x + (strike ? -2 : 7) + p.w * 0.8;
        limb(g, [[x, y], [lx, y + 3]], 1.6, INK);
        edged(g, [[lx - 3, y + 4], [lx, y + 1.6], [lx + 3, y + 4], [lx + 3.4, y + 11], [lx - 3.4, y + 11]], GOLD, 1.2);
        fill(g, [[lx - 1.6, y + 5], [lx + 1.6, y + 5], [lx + 1.8, y + 9.6], [lx - 1.8, y + 9.6]], '#fff0b8');
        lights.push([lx, y + 7, 13, FIRE_RGB, 0.55]);
      }
    };
    const cloth = ['#8b7356', '#d2ccbd', '#5f6a3c', '#4b4356'][house];
    if (!back) p.wings(0.56, 0.3);
    p.leg(2, '#4a4038', '#4c4035');
    p.leg(0, '#5f5348', '#6b5a49');
    if (back) { p.arm(1, ahead, dark(cloth, 0.3)); pike(); }
    p.coat(cloth, -8);
    if (dead) p.plate();
    // a tabard front and back is all the armour most of them get
    edged(g, [[nx - 4.4, ny + 2], [nx + 4.8, ny + 2], [4.8, p.hip[1]], [5, -7.4], [1.6, dead || house === 2 ? -10 : -5.6], [-1.2, -8], [-4, dead || house === 2 ? -4.6 : -6]], c, 1.1);
    fill(g, [[nx + 1.4, ny + 2], [nx + 4.8, ny + 2], [4.8, p.hip[1]], [5, -7.4], [1.6, -8.6]], dark(c, 0.36));
    limb(g, [[-5, p.hip[1] - 2], [5.4, p.hip[1] - 2]], 3.2, INK);
    limb(g, [[-4.8, p.hip[1] - 2], [5.2, p.hip[1] - 2]], 1.6, '#b69767');
    if (back) p.wings(0.56, 0.3);
    const [hx, hy] = [nx + (back ? 0.2 : 0.9), ny - 5.4];
    edged(g, [[nx - 7.4, ny + 7], [nx - 5.6, ny], [nx + 5.6, ny], [nx + 7.4, ny + 6], [nx + 0.4, ny + 9]], ['#7d858a', '#c9ced0', '#4c4e2c', '#5b5064'][house], 1.2); // collar
    if (house === 2) { // hair like rushes under a wreath of briar
      ear(g, hx - 3.4, hy + 0.4, -1, 1.1);
      ear(g, hx + 3.6, hy + 0.4, 1, 1.1);
      for (const [x, y] of [[-10, 8], [-7, 11], [-4, 12]]) { taper(g, hx - 3, hy - 3, hx + x, hy + y, 5, 1.6, INK); taper(g, hx - 3, hy - 3, hx + x + 0.4, hy + y - 1, 3, 0.7, '#6f7440'); }
      if (back) blob(g, hx, hy, 5, 6, '#6f7440'); else { face(g, hx - 0.6, hy + 0.4, SKINS[2]); limb(g, [[hx - 0.4, hy + 3], [hx + 4, hy + 2.8]], 1.4, c); }
      edged(g, [[hx - 5.4, hy + 1], [hx - 5, hy - 5.6], [hx, hy - 8], [hx + 5, hy - 5.4], [hx + 5.4, hy - 2], [hx, hy - 3.4]], '#6f7440');
      for (const [w, col] of [[4.6, INK], [2.6, '#5d4c28']]) limb(g, [[hx - 6, hy - 2.6], [hx - 2, hy - 5.6], [hx + 2, hy - 4], [hx + 6.2, hy - 3.4]], w, col);
      for (const [x, y, u, v] of [[-5, -3, -9, -3.4], [-3, -5, -4.6, -9.4], [1.4, -4.6, 3.6, -8.6], [5, -3.6, 9, -5.4]]) { taper(g, hx + x, hy + y, hx + u, hy + v, 3.4, 1.4, INK); taper(g, hx + x, hy + y, hx + u * 0.95, hy + v * 0.95, 1.8, 0.5, '#b4a25c'); }
    } else if (dead) { // a rag tied over the skull
      skull(g, hx + 0.4, hy, 1.04, back);
      if (back) edged(g, [[hx - 6, hy + 4], [hx - 5, hy - 5], [hx + 5, hy - 5], [hx + 6.2, hy + 1], [hx + 3, hy + 6.4], [hx - 1, hy + 4.6]], dark(c, 0.25), 1.1);
      edged(g, [[hx - 6, hy + 3], [hx - 6.4, hy - 4], [hx - 1, hy - 8.6], [hx + 5, hy - 6], [hx + 6.4, hy - 2.4], [hx, hy - 3.4], [hx - 3, hy - 1], [hx - 3.4, hy + 4]], c, 1.2);
      taper(g, hx - 5, hy, hx - 13 - p.w, hy + 6, 5, 1.8, INK);
      taper(g, hx - 5, hy, hx - 12 - p.w, hy + 5.4, 3, 0.8, dark(c, 0.15));
    } else helm(g, house, hx, hy, back, c);
    if (!back) { pike(); p.arm(1, ahead, dark(cloth, 0.2)); }
    p.arm(-1, strike ? hand : [nx - 6.4, ny + 14 + (anim === 'walk' ? p.w * 1.6 : 0)], cloth, ['#6d747a', '#b9bfc0', SKINS[2], BONECOL][house]);
    if (house < 2) p.shoulder(-1, METAL[house], 3.6);
  },

  arbalest(g, house, back, anim, t) {
    const c = colourOf(house), p = body(g, 0, anim, t, { stride: STRIDES.arbalest, wide: 1.12, neck: -34, hip: -15 }), [nx, ny] = p.neck;
    const strike = anim === 'strike';
    // level at the shot, then nose down to be wound, and up again
    const level = !strike ? 0 : t < 0.12 ? 1 : t < 0.3 ? 1 - (t - 0.12) / 0.18 : t < 0.7 ? 0 : Math.min(1, (t - 0.7) / 0.2);
    const grip = strike ? [nx + lerp(5, 9, level) - (p.struck ? 3 : 0), ny + lerp(12, 6, level)] : [nx + 6, ny + 13 + p.w * 0.5];
    const angle = strike ? lerp(1.05, 0, level) : -0.5;
    const drawn = !strike || t > 0.5, bow = () => held(g, ...grip, back && !strike ? angle - 0.1 : angle, crossbow(drawn, !strike || t > 0.7, back));
    const pavise = () => { g.save(); g.translate(back ? nx - 1 : nx - 10, ny + 13); g.rotate(back ? 0.05 : -0.1); shield(g, 0, 0, PAVISE, house, 17, '#8d9396'); g.restore(); };
    if (!back) pavise();
    p.leg(2, '#4b4d50', '#4b4d50');
    p.leg(0, '#777d81', '#8d9498');
    if (back) { p.arm(1, along(grip, angle + 1.571, 9), '#5d646a', STEEL); bow(); }
    p.coat('#6b5442', -8.5, '#b69767');
    p.plate('#858c90', 1.02);
    if (!back) { limb(g, [[nx - 6, ny + 4], [5, p.hip[1] - 3]], 4.2, INK); limb(g, [[nx - 6, ny + 4], [5, p.hip[1] - 3]], 2.4, c); }
    const [hx, hy] = [nx + (back ? 0 : 1), ny - 4.8];
    edged(g, [[nx - 7, ny + 4.6], [nx - 5, ny - 1], [nx + 5, ny - 1], [nx + 7, ny + 4.6], [nx, ny + 7]], c, 1.2);
    // a deep iron hat drawn down over the eyes, long at the neck
    edged(g, [[hx - 11, hy + 4], [hx - 6, hy - 2], [hx - 5, hy - 7.6], [hx, hy - 10.4], [hx + 5, hy - 7.4], [hx + 7.4, hy - 0.6], [hx + 7, hy + 3], [hx - 4, hy + 4.4]], '#a4abae', 1.3);
    fill(g, [[hx + 1, hy - 10], [hx + 5, hy - 7.4], [hx + 7.4, hy - 0.6], [hx + 7, hy + 3], [hx + 1.4, hy + 3.6]], '#646b70');
    limb(g, [[hx, hy - 10], [hx + 0.6, hy - 3]], 1.2, '#e4e8e6');
    if (!back) { limb(g, [[hx - 0.4, hy - 0.6], [hx + 7, hy - 0.6]], 2.6, INK); edged(g, [[hx, hy + 3], [hx + 5.6, hy + 2.6], [hx + 4.4, hy + 6], [hx + 1, hy + 6]], SKINS[0], 1); }
    if (!back) { bow(); p.arm(1, along(grip, angle + 1.571, 9), '#6b7278', STEEL); }
    if (p.struck) thrust(g, grip[0] + 24, grip[1] - 3, 34);
    const crank = strike && level === 0 ? [grip[0] - 4 + Math.cos(t * 40) * 3, grip[1] - 6 + Math.sin(t * 40) * 3] : along(grip, angle + 1.571, -6);
    p.arm(-1, crank, '#858c90', STEEL, 1.1);
    p.shoulder(-1, '#a4abae', 4.8);
    if (back) pavise();
  },

  seraph(g, house, back, anim, t, risen, lights) {
    const c = colourOf(house), p = body(g, 1, anim, t, { stride: STRIDES.seraph, wide: 0.9 });
    const strike = anim === 'strike', walk = anim === 'walk', up = 15 + p.w * (walk ? 2.4 : 1.4) - (strike ? (1 - p.r) * 5 : 0);
    // never touches the ground: the legs trail behind
    const lean = walk ? 6 : strike ? lerp(8, -2, p.r) : 1, trail = walk ? -8 : strike ? lerp(-8, -2, p.r) : -2;
    p.hip = [0, -14 - up];
    p.neck = [lean, -32 - up];
    p.step = [trail + 3, up - 1 + p.w, trail - 4, up + 3 - p.w];
    const [nx, ny] = p.neck, [hx, hy] = [nx + (back ? 0 : 0.9), ny - 5.4];
    const beat = p.w * (walk ? 0.34 : 0.16) + (strike ? lerp(0.25, -0.35, p.r) : -0.1);
    const wings = () => { for (const [s, x, tone] of [[1, 3, '#a8a29a'], [-1, -3, '#d8d3c8']]) { g.save(); g.translate(nx + x, ny + 6); g.rotate(s * beat); wing(g, 0, 0, s, s > 0 ? 1.12 : 1.28, 1.06, tone); g.restore(); } };
    const hand = strike ? [nx + lerp(12, -8, p.r), ny + lerp(9, 0, p.r)] : [nx + 9, ny + 11];
    const angle = strike ? lerp(1.9, 1.2, p.r) : walk ? 0.75 : 0.3, tip = along(hand, angle, 34);
    const lance = () => {
      if (p.struck) { g.globalAlpha = 0.85; const [ax, ay] = along(hand, angle, 16), [bx, by] = along(hand, angle, 72); taper(g, ax, ay, bx, by, 12, 1, '#ffd98a'); g.globalAlpha = 1; }
      held(g, ...hand, angle, (h) => {
        shaft(h, 24, -26, GOLD, 2.4);
        edged(h, [[-2, -25], [-5, -31], [-2.4, -33], [0, -48], [2.4, -33], [5, -31], [2, -25]], '#fff0c4', 1.2);
      });
      fire(g, ...along(hand, angle, 30), 0.95, p.w * 1.6 - (walk ? 3 : 0));
      fire(g, ...along(hand, angle, 41), 0.75, -p.w * 1.4 - (walk ? 3 : 0));
      lights.push([tip[0], tip[1] - 4, 20, FIRE_RGB, 0.6]);
    };
    if (!back) wings();
    p.leg(2, '#8d8a84', GOLD);
    p.leg(0, SKINS[1], '#d9b660');
    if (back) { p.arm(1, hand, SKINS[1]); lance(); }
    // a short skirt of cloth that streams away behind
    const y = p.hip[1], s = p.w * 1.6;
    edged(g, [[-5, y - 3], [5.4, y - 3], [7 + trail * 0.4, y + 8], [3 + trail * 0.6, y + 6], [trail * 0.8, y + 12 + s], [-4 + trail * 0.9, y + 7], [-9 + trail * 1.4, y + 12 - s], [-7 + trail * 0.6, y + 3]], c, 1.2);
    fill(g, [[1.4, y - 3], [5.4, y - 3], [7 + trail * 0.4, y + 8], [3 + trail * 0.6, y + 6]], dark(c, 0.36));
    p.plate('#e3e0d4', 0.86);
    limb(g, [[-5, y - 3], [5.4, y - 3]], 3.4, INK);
    limb(g, [[-4.8, y - 3], [5.2, y - 3]], 1.8, GOLD);
    if (back) wings();
    const hair = '#e2c98c', blown = walk ? 7 : strike ? 4 : 2;
    for (const [x, v] of [[-7, 9], [-9, 5], [-5, 12]]) { taper(g, hx - 2, hy - 3, hx + x - blown, hy + v - blown * 0.6 + p.w, 6, 2, INK); taper(g, hx - 2, hy - 3, hx + x + 0.6 - blown, hy + v - 0.8 - blown * 0.6 + p.w, 4, 0.8, hair); }
    if (back) blob(g, hx, hy, 5, 5.8, hair);
    else {
      edged(g, [[hx - 3, hy - 4.4], [hx + 4.6, hy - 4.4], [hx + 4.6, hy + 2], [hx + 2, hy + 5], [hx - 1.4, hy + 3.4]], SKINS[1], 1);
      for (const x of [0.2, 3.4]) blob(g, hx + x, hy - 0.4, 1.2, 1, '#ff9d3c');
    }
    edged(g, [[hx - 5.4, hy + 1], [hx - 5, hy - 5.4], [hx, hy - 8], [hx + 5, hy - 5.4], [hx + 5, hy - 2.6], [hx, hy - 4]], hair, 1.1);
    // a ring of fire over the head
    const ry = hy - 13;
    for (const [col, w] of [[INK, 4.2], ['#ffb347', 2.3]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(hx, ry, 8.4, 3, -0.08, 0, 7); g.stroke(); }
    for (const [i, x] of [-7, 0, 7].entries()) fire(g, hx + x, ry - (x ? 1 : -2), 0.34, Math.sin(t * TAU + i * 2) * 1.5);
    lights.push([hx, ry, 14, FIRE_RGB, 0.45], GROUND);
    if (!back) { lance(); p.arm(1, hand, SKINS[1]); }
    p.arm(-1, strike ? along(hand, angle, -13) : [nx - 7, ny + 12], SKINS[1], SKINS[1]);
    p.shoulder(-1, '#e3e0d4', 3.8);
  },

  wolf(g, house, back, anim, t, risen, lights) {
    const c = colourOf(house), walk = anim === 'walk', strike = anim === 'strike', r = strike ? blow(t) : 0, w = Math.sin(t * TAU), w2 = Math.sin(t * TAU * 2);
    const fur = '#716f62', back2 = '#3b3a34', pelt = '#a39e8b';
    const size = 1.2, y = walk ? -w2 * 1.6 : -w * 0.4;
    g.save();
    g.transform(size, size * (back ? -0.1 : 0.1), 0, size, 0, 0); // it runs along the ground of the map, not across the page
    if (strike) g.translate(lerp(7, -5, r), 0);
    const leg = (x, phase, hind, col) => {
      const [dx, lift] = walk ? foot(t + phase, STRIDES.wolf / 4 / size, 7) : strike ? [hind ? -4 : lerp(5, 1, r), 0] : [hind ? -2 : 1, 0];
      const hip = [x, (hind ? -19 : -20) + y], f = [x + dx, -1.4 - lift];
      const knee = hind ? [x + dx * 0.4 - 4.6, -9 - lift * 0.6] : [x + dx * 0.5 + 1.6 + lift * 0.4, -10 - lift * 0.5];
      for (const [k, tone] of [[2.2, INK], [0, col]]) { taper(g, ...hip, ...knee, 7 + k, 3.2 + k, tone); taper(g, ...knee, ...f, 3.2 + k, 2.4 + k, tone); limb(g, [f, [f[0] + 3, f[1] + 0.2]], 3 + k, tone); }
    };
    const sway = walk ? w2 * 3 : w * 1.2;
    const tail = () => { taper(g, -16, -23 + y, -26, -17 + y + sway, 6, 7.6, INK); taper(g, -26, -17 + y + sway, -35, -11 + y + sway, 7.6, 1.6, INK); taper(g, -16, -23 + y, -26, -17 + y + sway, 3.8, 5.4, fur); taper(g, -26, -17 + y + sway, -34, -11.4 + y + sway, 5.4, 0.8, back2); };
    const head = () => {
      const [x, v] = strike ? [lerp(23, 17, r), lerp(-25, -31, r) + y] : [19 + (walk ? 2 : 0), -29 + y + (walk ? w2 : 0)];
      const gape = strike ? 0.35 + r * 0.35 : 0;
      for (const [ex, col] of [[1.6, dark(fur, 0.4)], [-3, fur]]) edged(g, [[x + ex - 2, v - 3], [x + ex - 1.4, v - 12.6], [x + ex + 3.4, v - 4]], col, 1.1);
      if (back) { edged(g, [[x - 6, v + 6], [x - 6, v - 3], [x - 1, v - 6], [x + 5, v - 4], [x + 13, v - 0.6], [x + 13, v + 2], [x + 5, v + 5]], dark(fur, 0.15), 1.3); return; }
      held(g, x + 1, v + 2, gape, () => { edged(g, [[-1, 0], [13, 0.4], [11, 3.4], [1, 4.4]], dark(fur, 0.35), 1.1); if (gape) for (const k of [5, 8, 11]) fill(g, [[k - 1, 0.6], [k + 1, 0.6], [k, -2.4]], '#f6eeda'); });
      edged(g, [[x - 7, v + 5], [x - 6, v - 3], [x - 1, v - 6.4], [x + 5, v - 4.4], [x + 15, v - 1.6], [x + 16, v + 1], [x + 14, v + 2.6], [x + 5, v + 3], [x, v + 5.6]], fur, 1.3);
      fill(g, [[x + 1, v + 0.4], [x + 14, v + 1], [x + 14, v + 2.4], [x + 5, v + 2.8], [x, v + 5]], pelt);
      if (gape) for (const k of [7, 11, 13.4]) fill(g, [[x + k - 1, v + 2.4], [x + k + 1, v + 2.4], [x + k, v + 6]], '#f6eeda');
      blob(g, x + 15.4, v - 0.6, 1.7, 1.5, INK);
      limb(g, [[x + 2, v - 3], [x + 6.4, v - 1.6]], 1.6, INK);
      blob(g, x + 4.4, v - 1.3, 1.5, 1.1, '#f2d64a');
      limb(g, [[x - 1.4, v - 5], [x - 0.2, v + 3.4]], 1.8, c); // war paint
      lights.push([(x + 4.4) * size, (v - 1.3) * size + (x + 4.4) * size * 0.1, 5, '242,214,74', 0.5]);
    };
    if (!back) tail();
    leg(-13, 0.4, true, dark(fur, 0.5));
    leg(11, 0.9, false, dark(fur, 0.5));
    if (back) head();
    const up = (pts) => pts.map(([a, b]) => [a, b + y]);
    // deep chest, starved belly
    edged(g, up([[-19, -22], [-14, -27], [-4, -26], [5, -29], [12, -33], [21, -30], [21, -22], [14, -12], [7, -11], [-2, -17], [-10, -17], [-16, -13], [-20, -16]]), fur, 1.4);
    fill(g, up([[21, -24], [14, -12], [7, -11], [-2, -17], [-10, -17], [-9, -19], [0, -19.4], [8, -16], [15, -20]]), pelt);
    for (const x of [-4, 0, 4]) limb(g, up([[x, -24], [x + 1.4, -19]]), 1, dark(fur, 0.5)); // ribs
    for (let i = 0; i < 9; i++) { const k = i / 8, x = lerp(17, -15, k), top = lerp(-32, -25, k) + (i > 3 ? 1.4 : 0) + y, l = i < 5 ? 8 : 5; taper(g, x, top, x - l, top - 3.4 + k * 3, 6.4, 1.6, INK); }
    for (let i = 0; i < 9; i++) { const k = i / 8, x = lerp(17, -15, k), top = lerp(-32, -25, k) + (i > 3 ? 1.4 : 0) + y, l = i < 5 ? 8 : 5; taper(g, x, top, x - l * 0.9, top - 3 + k * 3, 4.6, 0.7, back2); }
    leg(-15, 0, true, fur);
    leg(9, 0.5, false, fur);
    if (back) tail(); else head();
    // a red cord of bones round the neck, and one across the ribs
    const cord = back ? up([[8, -32], [9, -24], [14, -16]]) : up([[9, -32], [11, -23], [18, -18]]);
    limb(g, cord, 4.6, INK);
    limb(g, cord, 2.8, c);
    const swing = walk ? w2 * 1.2 : 0;
    for (const [x, v] of up(back ? [[9, -27], [10.6, -22]] : [[10.4, -28], [12, -22.6], [16.4, -18.6]])) { taper(g, x, v, x - 1.4 - swing, v + 6.6, 5, 1.8, INK); taper(g, x, v, x - 1.3 - swing, v + 5.8, 3, 0.6, '#efe4c8'); } // fangs
    const [sx, sy] = [12 - swing, -13.5 + y];
    edged(g, [[sx - 3.4, sy - 3.6], [sx + 3.4, sy - 3.6], [sx + 2.8, sy + 0.6], [sx + 1, sy + 5], [sx - 1, sy + 5], [sx - 2.8, sy + 0.6]], BONECOL, 1.1); // some small beast's skull
    for (const d of [-1.5, 1.5]) blob(g, sx + d, sy - 0.8, 0.9, 1.1, INK);
    limb(g, up([[-6, -27], [-8, -21], [-7, -16.4]]), 3.6, INK);
    limb(g, up([[-6, -27], [-8, -21], [-7, -16.4]]), 2, c);
    if (strike && t < 0.12) arc(g, 30, -22, 15, 0.1, 2.4, 6);
    g.restore();
  },

  wraith(g, house, back, anim, t, risen, lights) {
    const c = colourOf(house), walk = anim === 'walk', strike = anim === 'strike', r = strike ? blow(t) : 0, w = Math.sin(t * TAU), v = Math.cos(t * TAU);
    const drift = walk ? 9 : strike ? lerp(10, -2, r) : 2, up = 9 + w * 1.8, lean = walk ? 6 : strike ? lerp(9, -4, r) : 1.4;
    const [nx, ny] = [lean, -42 - up], pall = mix('#8f8ba6', c, 0.18), deep = dark(pall, 0.62);
    // a shroud with nobody in it, torn to ribbons where the legs should be
    const tatter = (from, to, col, wide = 8) => { const mid = [(from[0] + to[0]) / 2 + 3, (from[1] + to[1]) / 2]; for (const [k, tone] of [[2.4, INK], [0, col]]) { taper(g, ...from, ...mid, wide + k, wide * 0.7 + k, tone); taper(g, ...mid, ...to, wide * 0.7 + k, 0.8 + k * 0.5, tone); } };
    tatter([4, -24 - up], [6 - drift, -4 - up * 0.4 + v], deep);
    tatter([-4, -24 - up], [-10 - drift * 1.6, -5 - up * 0.4 - v], deep);
    tatter([0, -24 - up], [-2 - drift * 1.4, 1 - up * 0.3 + w * 2], dark(pall, 0.3), 9);
    tatter([-7, -28 - up], [-15 - drift * 1.8, -13 - up * 0.4 + w * 2], dark(pall, 0.15), 7);
    tatter([6, -26 - up], [10 - drift, -9 - up * 0.5 - w * 2], dark(pall, 0.4), 6);
    const hands = strike ? [[nx + lerp(22, -12, r), ny + lerp(16, -9, r)], [nx + lerp(25, 6, r), ny + lerp(7, -13, r)]] : [[nx - 6 - drift * 0.4, ny + 23 + v], [nx + 17, ny + 13 - v]];
    const claw = ([x, y], side) => { // a sleeve hanging open, long fingers out of it
      const a = [nx + side * 6, ny + 5], col = side < 0 ? pall : dark(pall, 0.4), e = [(a[0] + x) / 2 - 2, (a[1] + y) / 2 + 3];
      for (const [k, tone] of [[2.4, INK], [0, col]]) { taper(g, ...a, ...e, 7 + k, 7 + k, tone); taper(g, ...e, x, y, 7 + k, 8 + k, tone); taper(g, x - 3, y + 1, x - 7, y + 12, 7 + k, 0.8 + k * 0.5, tone); }
      const turn = Math.atan2(y - e[1], x - e[0]) + (strike ? 0.2 : 0.5);
      for (const [k, tone, l] of [[3.2, INK, 12], [1.7, '#e6f4f6', 11.4]]) for (const d of [-0.5, 0, 0.5]) limb(g, [[x, y], [x + Math.cos(turn + d) * 6, y + Math.sin(turn + d) * 6], [x + Math.cos(turn + d * 0.5) * l, y + Math.sin(turn + d * 0.5) * l]], k, tone);
    };
    claw(hands[1], 1);
    edged(g, [[nx - 8, ny + 3], [nx, ny - 1], [nx + 8, ny + 3], [8, -26 - up], [6, -18 - up], [1, -22 - up], [-4, -15 - up], [-9, -22 - up]], pall, 1.4);
    fill(g, [[nx + 2, ny], [nx + 8, ny + 3], [8, -26 - up], [6, -18 - up], [2, -21 - up]], dark(pall, 0.4));
    if (!back) { // the light it lives by, behind the ribs
      const [x, y] = [lerp(nx, 0, 0.45) + 1, ny + 12];
      edged(g, [[x - 5, y - 7], [x + 5, y - 7], [x + 4.6, y + 5], [x, y + 10], [x - 4.4, y + 5]], '#17141f', 1);
      blob(g, x, y - 0.6, 3.4, 4.4, '#6fc3e8'); blob(g, x, y - 0.8, 1.9, 2.8, '#f2fdff');
      for (const d of [-4, 0, 4]) limb(g, [[x - 4.6, y + d - 1], [x, y + d + 0.8], [x + 4.6, y + d - 1]], 1.4, BONECOL);
      lights.push([x, y, 13, COLD_RGB, 0.4]);
    } else for (const x of [-4, 0, 4]) limb(g, [[nx + x, ny + 6], [x * 1.3, -21 - up]], 1.2, deep);
    lights.push(GROUND);
    // mantle in the empire's colour, then the hood
    edged(g, [[nx - 11, ny + 10], [nx - 7.4, ny], [nx, ny - 3], [nx + 7.4, ny], [nx + 10, ny + 8], [nx + 5, ny + 5], [nx + 1, ny + 8], [nx - 4, ny + 5], [nx - 7, ny + 12]], c, 1.3);
    fill(g, [[nx + 1, ny - 2.6], [nx + 7.4, ny], [nx + 10, ny + 8], [nx + 5, ny + 5], [nx + 1.6, ny + 7]], dark(c, 0.38));
    const [hx, hy] = [nx + 1.4, ny - 6.6];
    edged(g, [[hx - 7, hy + 7], [hx - 8.4, hy - 2], [hx - 11 - drift * 0.3, hy - 9 + w], [hx - 3, hy - 11], [hx + 4, hy - 9.4], [hx + 8, hy - 2], [hx + 6.4, hy + 7], [hx, hy + 9]], pall, 1.4);
    if (back) { fill(g, [[hx + 1, hy - 10], [hx + 4, hy - 9.4], [hx + 8, hy - 2], [hx + 6.4, hy + 7], [hx + 2, hy + 8]], dark(pall, 0.4)); limb(g, [[hx - 2, hy - 8], [hx - 1, hy + 6]], 1.1, deep); }
    else {
      edged(g, [[hx - 3.4, hy + 5], [hx - 4, hy - 3], [hx + 0.6, hy - 7], [hx + 5, hy - 5], [hx + 6.4, hy - 1], [hx + 4.6, hy + 5.4], [hx + 0.6, hy + 7]], '#0f0d16', 1);
      for (const x of [-0.6, 4]) { blob(g, hx + x, hy - 0.4, 1.9, 1.3, '#6fc3e8', 0.2); blob(g, hx + x, hy - 0.4, 1.1, 0.8, '#f2fdff'); }
      lights.push([hx + 1.8, hy - 0.4, 11, COLD_RGB, 0.55]);
    }
    if (strike && t < 0.12) { arc(g, nx + 2, ny + 8, 36, -0.3, 2.1, 10, COLD); arc(g, nx + 2, ny + 10, 24, 0, 2.1, 6, '#ffffff'); }
    claw(hands[0], -1);
  },
};

// ---- the free peoples --------------------------------------------------
const ROCK = '#8c897e', LICHEN = '#7d8a3c';
// A boulder of so many corners, lit from the left. Small `turn`s keep two of them from looking alike.
function rock(g, x, y, rx, ry, turn = 0, c = ROCK) {
  const pts = Array.from({ length: 7 }, (_, i) => { const a = turn + (i / 7) * TAU, k = 0.9 + ((i * 5 + Math.round(turn * 10)) % 3) * 0.08; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; });
  edged(g, pts, c, 1.4);
  const mid = [x + rx * 0.1, y - ry * 0.1], lit = (dx, dy) => dx * -0.75 + dy * -0.65;
  for (let i = 0; i < 7; i++) {
    const a = pts[i], b = pts[(i + 1) % 7], l = lit((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y) / Math.max(rx, ry);
    const inset = ([u, v]) => [lerp(u, x, 0.06), lerp(v, y, 0.06)];
    fill(g, [inset(a), inset(b), mid], l > 0 ? pale(c, l * 0.42) : dark(c, -l * 0.55));
  }
}
function tuft(g, x, y, r) {
  blob(g, x, y, r + 1.1, r * 0.55 + 1.1, INK);
  blob(g, x, y, r, r * 0.55, LICHEN);
  blob(g, x - r * 0.3, y - r * 0.18, r * 0.55, r * 0.25, pale(LICHEN, 0.35));
  for (const k of [-0.5, 0.1, 0.6]) limb(g, [[x + r * k, y + r * 0.3], [x + r * k - 0.4, y + r * (0.8 + Math.abs(k))]], 1.6, dark(LICHEN, 0.25));
}

export const ALLIES = {
  stonekin(g, house, back, anim, t) {
    const c = colourOf(house), walk = anim === 'walk', strike = anim === 'strike', r = strike ? blow(t) : 0, w = Math.sin(t * TAU);
    const step = walk ? [...foot(t, STRIDES.stonekin / 4, 5), ...foot(t + 0.5, STRIDES.stonekin / 4, 5)] : strike ? [4, 0, -4, 0] : [1, 0, -1, 0];
    const bob = walk ? Math.abs(w) * 2 : w * 0.5, lean = strike ? lerp(8, -4, r) : walk ? 3 : 0, y = -bob;
    const cx = lean, sh = -44 + y + (strike ? (1 - r) * 4 : 0);
    const leg = (x, i, col) => { const f = [x + step[i], -step[i + 1]]; rock(g, (x + f[0]) / 2, -13 + y * 0.5 + f[1] * 0.4, 7.4, 8.4, 0.4 + i, col); rock(g, f[0] + 1, f[1] - 4, 8.4, 5.6, 0.1, dark(col, 0.12)); };
    const hands = strike ? [[lerp(28, -3, r), lerp(-9, -74, r)], [lerp(33, 9, r), lerp(-14, -76, r)]] : [[-23 + (walk ? w * 5 : 0), -14 + y], [23 - (walk ? w * 5 : 0), -16 + y]];
    const arm = (side, col) => {
      const s = [cx + side * 18, sh + 2], h = hands[side < 0 ? 0 : 1], e = strike ? [(s[0] + h[0]) / 2 + side * 5, (s[1] + h[1]) / 2 - 2] : [side * 25, -29 + y];
      limb(g, [s, e, h], 9, INK);
      rock(g, ...e, 7.6, 8.2, 0.7 + side, col);
      const m = [(e[0] + h[0]) / 2, (e[1] + h[1]) / 2];
      if (side < 0) { limb(g, [[m[0] - 5.4, m[1] - 1.6], [m[0] + 5.4, m[1] + 0.4]], 5, INK); limb(g, [[m[0] - 5, m[1] - 1.6], [m[0] + 5, m[1] + 0.4]], 3, c); }
      rock(g, ...h, 9.4, 8.6, 0.2 + side, side < 0 ? pale(col, 0.1) : col);
      rock(g, s[0], s[1] - 1, 10.4, 9.4, 1.1 + side, col);
      tuft(g, s[0] - side * 1.5, s[1] - 8.6, 6.4);
    };
    const head = () => { // set low between the shoulders
      const [x, v] = [cx + (back ? 0 : 3), sh - 6];
      rock(g, x, v, 7.8, 7.6, 0.5, pale(ROCK, 0.08));
      if (!back) {
        fill(g, [[x - 5, v - 1.8], [x + 7, v - 2.6], [x + 6.4, v + 1.6], [x - 4, v + 1.8]], INK); // a brow like a ledge
        for (const d of [-1.2, 3.8]) blob(g, x + d, v, 1.4, 1.1, '#ffcf6a');
        limb(g, [[x - 1.6, v + 4.6], [x + 4, v + 4.2]], 1.2, INK);
      }
      tuft(g, x - 1.6, v - 7, 5);
    };
    leg(8, 2, dark(ROCK, 0.25));
    leg(-7, 0, ROCK);
    if (strike && r > 0.45) { arm(1, dark(ROCK, 0.2)); }
    if (back) { head(); if (!strike) arm(1, dark(ROCK, 0.2)); }
    // chest: three slabs leaning on each other
    rock(g, cx * 0.4, -23 + y, 13, 9.6, 0.3, dark(ROCK, 0.18));
    rock(g, cx + 7, sh + 7, 12.6, 12, 0.9, dark(ROCK, 0.12));
    rock(g, cx - 6, sh + 7, 13.6, 12.6, 0.2, ROCK);
    limb(g, [[cx - 3, sh + 2], [cx + 1, sh + 9], [cx - 1, sh + 16]], 1.3, INK);
    tuft(g, cx - 11, sh + 12, 4.4);
    if (back) { tuft(g, cx + 2, sh + 1, 8); tuft(g, cx + 6, sh + 13, 5); }
    // cloth of the empire they have joined
    const b = -20 + y;
    edged(g, [[-9, b], [9, b], [8, b + 10], [5, b + 8], [2, b + 14], [-3, b + 10], [-7, b + 13]], c, 1.3);
    fill(g, [[3, b], [9, b], [8, b + 10], [5, b + 8], [3, b + 12]], dark(c, 0.36));
    symbol(g, house, -0.6, b + 5.6, 9, markOn(house));
    limb(g, [[-12, b - 1], [12, b - 1]], 5, INK);
    limb(g, [[-11.6, b - 1], [11.6, b - 1]], 2.8, '#a58a5c');
    if (!back) { head(); if (!strike || r <= 0.45) arm(1, dark(ROCK, 0.2)); }
    else if (strike && r <= 0.45) arm(1, dark(ROCK, 0.2));
    arm(-1, ROCK);
    if (strike && t < 0.12) for (let i = 0; i < 7; i++) { const a = -3 + i * 0.48; limb(g, [[31 + Math.cos(a) * 13, -4 + Math.sin(a) * 9], [31 + Math.cos(a) * 22, -4 + Math.sin(a) * 18]], 2.2, '#e9dfc4'); }
  },

  crowfolk(g, house, back, anim, t) {
    const c = colourOf(house), p = body(g, 0, anim, t, { stride: STRIDES.crowfolk, wide: 0.88, neck: -34 });
    p.neck[0] += 1.4; // they peer
    const [nx, ny] = p.neck, [hx, hy] = [nx + (back ? 0 : 1), ny - 5];
    const shoot = anim === 'strike', pull = shoot && t > 0.12 ? p.r : 0, blown = anim === 'walk' ? 5 + p.w * 1.4 : 0;
    const grip = shoot ? [nx + 15, ny + 5] : [nx + 11, ny + 14 + p.w * 0.6];
    const tones = ['#3c4150', '#2f3340', '#4c5468'], bow = () => bowAt(g, grip, '#54443c', shoot, pull);
    const cloak = () => {
      plumage(g, [[-9 - blown, back ? 8 - blown : 1 - blown, -16, 13, 4], [-10 - blown * 0.6, back ? 9 - blown * 0.5 : 2, -23, 12, 5]], tones);
      plumage(g, [[nx - 9, nx + (back ? 9 : 2), ny + 6, 12, 4]], [c, dark(c, 0.2)]);
    };
    if (!back) cloak();
    p.leg(2, '#4a4440', '#8d7a4a'); // bound like a bird's shanks
    p.leg(0, '#5d544c', '#b19a5c');
    if (back) { bow(); p.arm(1, grip, '#54493f'); }
    p.coat('#6d5f50', -11, c);
    if (back) cloak();
    plumage(g, [[nx - 9, nx + 8.6, ny + 1, 10, 6]], tones); // ruff
    // crest, then the mask
    for (const [i, [x, y]] of [[-13, 1], [-15, -5], [-12, -10], [-6, -12.4]].entries()) { taper(g, hx - 1, hy - 4, hx + x, hy + y, 5.6, 2, INK); taper(g, hx - 1, hy - 4, hx + x * 0.93, hy + y * 0.93, 3.6, 0.9, i % 2 ? c : tones[2]); }
    blob(g, hx, hy, 6.6, 7.2, INK);
    blob(g, hx, hy, 5.4, 6, tones[0]);
    if (back) plumage(g, [[hx - 4, hx + 4, hy - 4, 10, 2]], tones);
    else {
      edged(g, [[hx - 2.4, hy - 5], [hx + 4, hy - 5.4], [hx + 10, hy - 3], [hx + 17, hy + 3.4], [hx + 18, hy + 8], [hx + 12, hy + 3.6], [hx + 5, hy + 3.6], [hx + 0.6, hy + 5.4], [hx - 2.6, hy + 2]], '#ddd0b0', 1.3);
      fill(g, [[hx + 4, hy + 0.6], [hx + 12, hy + 1.6], [hx + 18, hy + 8], [hx + 12, hy + 3.6], [hx + 5, hy + 3.6], [hx + 1, hy + 5]], '#94866a');
      limb(g, [[hx + 6, hy - 0.4], [hx + 15, hy + 3.4]], 1, INK);
      blob(g, hx + 2.8, hy - 1.4, 2.6, 2.4, INK);
      blob(g, hx + 3, hy - 1.4, 1.2, 1.2, '#f4d36a');
      bow();
      p.arm(1, grip, '#6b5d50');
    }
    p.arm(-1, shoot ? [grip[0] - 5 - pull * 13, grip[1]] : [nx - 5, ny + 15], '#6d5f50');
    plumage(g, [[nx - 9.4, nx - 3, ny + 3, 8, 3]], tones);
  },

  tuskrider(g, house, back, anim, t) {
    const c = colourOf(house), walk = anim === 'walk', strike = anim === 'strike', r = strike ? blow(t) : 0, w = Math.sin(t * TAU), w2 = Math.sin(t * TAU * 2);
    const y = walk ? -w2 * 1.8 : -w * 0.4, hide = '#6e5542', shade = dark(hide, 0.45), up = (pts, d = 0) => pts.map(([a, b]) => [a, b + y + d]);
    const push = strike ? lerp(5, -3, r) : 0;
    const leg = (x, phase, col) => {
      const [dx, lift] = walk ? foot(t + phase, STRIDES.tuskrider / 4, 6) : [0, 0], f = [x + dx, -1.6 - lift], knee = [x + dx * 0.5 + 1, -9 - lift * 0.6];
      for (const [k, tone] of [[2.4, INK], [0, col]]) { taper(g, x, -18 + y, ...knee, 10 + k, 6 + k, tone); taper(g, ...knee, ...f, 6 + k, 4.6 + k, tone); }
      limb(g, [[f[0] - 1, f[1] + 0.4], [f[0] + 2.4, f[1] + 0.6]], 5.6, INK);
    };
    g.save();
    g.translate(push - 4, 0);
    leg(-17, 0.6, shade);
    leg(13, 0.1, shade);
    const tail = walk ? w2 * 2 : w;
    limb(g, up([[-27, -30], [-33, -31 + tail], [-34, -24 + tail]]), 3.4, INK);
    limb(g, up([[-27, -30], [-33, -31 + tail], [-34, -25 + tail]]), 1.6, hide);
    const dip = strike ? lerp(4, -7, r) : walk ? w2 * 1.2 : 0; // gores upward as the blow is gathered
    const tusk = (x, k, col) => { for (const [q, tone] of [[2.4, INK], [0, col]]) { taper(g, x, -18 + y + dip, x + 7 * k, -20 + y + dip, 5 + q, 4 + q, tone); taper(g, x + 7 * k, -20 + y + dip, x + 9 * k, -33 + y + dip, 4 + q, 0.6 + q * 0.6, tone); } };
    // ridge of bristles behind the hump
    for (const [q, tone, l] of [[1, INK, 11], [0, '#2f2722', 9.4]]) for (let i = 0; i < 11; i++) { const k = i / 10, x = lerp(26, -22, k), top = -34 - Math.sin(Math.min(1, k * 1.25 + 0.15) * Math.PI) * 9; taper(g, x, top + y + 2, x - 6, top + y + 2 - l * (1 - k * 0.5), 5 + q * 2, 0.8 + q, tone); }
    tusk(31, 0.85, '#b9ab8a');
    edged(g, up([[-29, -24], [-25, -34], [-14, -39], [-2, -41], [9, -44], [20, -40], [27, -31], [27, -17], [18, -11], [4, -11], [-10, -12], [-22, -12], [-29, -17]]), hide, 1.5);
    fill(g, up([[27, -22], [27, -17], [18, -11], [4, -11], [-10, -12], [-22, -12], [-28, -16], [-12, -18], [6, -18]]), shade);
    leg(-20, 0, hide);
    leg(10, 0.5, hide);
    // the head hangs from the hump like a wedge
    const h = (pts) => up(pts, dip);
    edged(g, h([[22, -40], [24, -50], [29, -41]]), dark(hide, 0.3), 1.2);
    edged(g, h([[12, -38], [20, -42], [29, -38], [39, -27], [44, -24], [44, -17], [39, -15], [28, -13], [18, -15], [12, -24]]), pale(hide, 0.06), 1.5);
    fill(g, h([[18, -18], [30, -19], [40, -19], [43, -18], [39, -15], [28, -13], [18, -15]]), shade);
    edged(g, h([[13, -38], [13, -49], [21, -41], [19, -36]]), hide, 1.2);
    edged(g, h([[41, -26], [45, -25], [45.4, -17], [42, -16]]), '#a3796a', 1.1);
    if (!back) { blob(g, 43.6, -22 + y + dip, 0.9, 1.2, INK); limb(g, h([[24, -33], [31, -30]]), 2, INK); blob(g, 27.6, -29.6 + y + dip, 1.8, 1.5, '#e8502c'); }
    limb(g, h([[17, -30], [23, -23], [21, -16]]), 2.2, c); // paint on the cheek
    tusk(35, 1.08, '#efe4c8');
    edged(g, up([[-16, -40], [4, -43], [7, -28], [3, -31], [0, -20], [-5, -26], [-10, -18], [-13, -26], [-18, -22]]), c, 1.4);
    symbol(g, house, -6, -30.5 + y, 11, markOn(house));

    // the rider, nearly as broad as tall
    const nx = -5 + (strike ? 4 - r * 6 : walk ? 2 : 0), ny = -60 + y;
    const hand = strike ? [nx + lerp(16, -9, r), ny + lerp(6, -9, r)] : [nx + 9, ny + 10], angle = strike ? lerp(1.9, -0.9, r) : 0.5;
    limb(g, up([[-4, -42], [3, -34], [-1, -26]]), 8.4, INK);
    limb(g, up([[-4, -42], [3, -34], [-1, -26]]), 5.8, '#7b6046');
    limb(g, up([[-1, -26], [4, -25.4]]), 5, INK);
    edged(g, [[nx - 8, ny + 1], [nx + 8, ny + 1], [3, -41 + y], [-12, -41 + y]], '#8d7150', 1.3);
    fill(g, [[nx + 1.4, ny + 1], [nx + 8, ny + 1], [3, -41 + y], [-3, -41 + y]], '#4d3a2a');
    limb(g, [[nx - 7, ny + 3], [1, -43 + y]], 4.4, INK);
    limb(g, [[nx - 7, ny + 3], [1, -43 + y]], 2.6, c);
    for (const [q, tone] of [[2, INK], [0, '#b8a686']]) for (let i = 0; i < 7; i++) taper(g, nx - 8 + i * 2.7, ny, nx - 10 + i * 3.3, ny + 7.4 - Math.abs(i - 3) * 0.5, 5 + q, 1 + q * 0.7, tone); // fur
    const [hx, hy] = [nx + (back ? 0 : 1.4), ny - 5];
    if (back) blob(g, hx, hy, 6, 6.4, '#4a382b');
    else {
      edged(g, [[hx - 4, hy - 4], [hx + 5.4, hy - 4], [hx + 5.6, hy + 2], [hx + 3, hy + 6], [hx - 2, hy + 5]], '#b98a68', 1.1);
      for (const d of [0, 3.6]) blob(g, hx + d, hy - 0.8, 1.1, 1, INK);
    }
    // a cap of boar's hide with the bristles left on, and a carved wooden jaw
    for (const [q, tone] of [[2, INK], [0, '#2f2722']]) for (let i = 0; i < 6; i++) { const a = -2.9 + i * 0.36; taper(g, hx + Math.cos(a) * 5, hy - 2 + Math.sin(a) * 6, hx - 3 + Math.cos(a) * 12, hy - 3 + Math.sin(a) * 13, 4 + q, 0.8 + q * 0.6, tone); }
    edged(g, [[hx - 7, hy + 5], [hx - 7, hy - 5], [hx - 2, hy - 9.4], [hx + 4, hy - 8.4], [hx + 9.4, hy - 3], [hx + 8, hy - 1.4], [hx + 1, hy - 3.4], [hx - 3.4, hy - 0.4]], '#7a5a40', 1.3);
    if (!back) {
      edged(g, [[hx - 3.4, hy + 2], [hx + 7, hy + 1.4], [hx + 6.4, hy + 6], [hx + 2, hy + 8.4], [hx - 2.6, hy + 6]], c, 1.2);
      for (const d of [-1, 5.4]) { taper(g, hx + d, hy + 4.4, hx + d + 0.8, hy - 1.6, 3.4, 1.4, INK); taper(g, hx + d, hy + 4.2, hx + d + 0.7, hy - 1, 1.9, 0.6, '#efe4c8'); }
    }
    if (strike && t < 0.12) arc(g, nx + 2, ny + 7, 42, -0.6, 2.1, 11);
    held(g, ...hand, angle, (k) => { // a cleaver on a long haft
      shaft(k, 13, -24, '#6d4f36', 2.8);
      edged(k, [[-2.4, -18], [9, -17], [11.6, -26], [9, -38], [1, -34], [-2.4, -33]], '#a9adab', 1.3);
      fill(k, [[7, -17.6], [9, -17], [11.6, -26], [9, -38], [7, -36.6], [9, -26]], '#f0f0e8');
      blob(k, 2.4, -29, 1.8, 1.8, INK);
    });
    const elbow = [nx - 9, ny + 9 - r * 7];
    limb(g, [[nx - 7, ny + 3], elbow, hand], 7.6, INK);
    limb(g, [[nx - 7, ny + 3], elbow, hand], 5.2, '#b98a68');
    blob(g, ...hand, 3.4, 3.4, INK);
    blob(g, ...hand, 2.3, 2.3, '#b98a68');
    g.restore();
  },
};
