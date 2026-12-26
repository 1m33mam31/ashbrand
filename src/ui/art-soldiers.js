// Everyone who fights for a wage, in four race looks. Drawn facing right and mirrored for left, like the villagers.
// A house is a race: 0 humans, 1 angels, 2 elves, 3 undead.
import { EMPIRES, INK, blob, dark, fill, iso, limb, markOn, pale, path, symbol, taper } from './art.js';
import { ALLIES, FRONTLINE, catapult } from './art-allies.js';
import { CASTERS } from './art-casters.js';
import { edged } from './art-rig.js';

// Ground covered in one full cycle of steps.
export const STRIDES = {
  swordsman: 42, archer: 42, mage: 40, healer: 40, greatblade: 48, oathshield: 40, hollowed: 40, cavalry: 92, bloodrider: 104, ram: 60,
  spearman: 42, catapult: 60, arbalest: 40, seraph: 64, wolf: 66, wraith: 60, stonekin: 50, crowfolk: 42, tuskrider: 60,
};

export const STEEL = '#aab1b5', GOLD = '#c39a48';
export const BONECOL = '#d6cbb0';
export const SKINS = ['#d3a884', '#e4c3a4', '#c3a27c', BONECOL];
export const WITCH = '#d9a2ff'; // the light behind every dead eye
export const METAL = [STEEL, '#c9ced0', '#8f8468', '#6f6a74'];

const smooth = (t) => t * t * (3 - 2 * t);
export const lerp = (a, b, t) => a + (b - a) * t;
// A blow, starting at the moment it lands: hold, recover, gather, and down again. 1 is fully raised.
export const blow = (t) => (t < 0.12 ? 0 : t < 0.4 ? 0.4 * smooth((t - 0.12) / 0.28) : t < 0.55 ? 0.4 : t < 0.9 ? 0.4 + 0.6 * smooth((t - 0.55) / 0.35) : 1 - ((t - 0.9) / 0.1) * 0.7);
export function foot(t, reach, lift) {
  t = ((t % 1) + 1) % 1;
  if (t < 0.5) return [reach * (1 - 4 * t), 0];
  const u = (t - 0.5) * 2;
  return [-reach * Math.cos(Math.PI * u), Math.sin(Math.PI * u) * lift];
}
export const colourOf = (house) => (house === 0 ? '#d6c8a4' : EMPIRES[house].colour);

// The pale crescent a blade leaves in the air on the frame it lands.
export function arc(g, x, y, r, from, to, w = 7, colour = '#fff8e6') {
  const outer = [], inner = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, a = from + (to - from) * t;
    outer.push([x + Math.sin(a) * r, y - Math.cos(a) * r]);
    inner.unshift([x + Math.sin(a) * (r - w * t), y - Math.cos(a) * (r - w * t)]);
  }
  g.globalAlpha = 0.85;
  fill(g, [...outer, ...inner], colour);
  g.globalAlpha = 1;
}

// ---- what tells the races apart ----------------------------------------
// One torn wing. `open` 0 hangs folded down the back, 1 is spread; side -1 goes left.
export function wing(g, x, y, side, k, open, tone = '#a9a49e') {
  g.save();
  g.translate(x, y);
  g.scale(side * k, k);
  const wrist = [lerp(5, 15, open), lerp(-9, -17, open)];
  const n = 8;
  for (const ink of [true, false]) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = lerp(lerp(1.35, 1.72, t), lerp(-0.62, 1.5, t), open); // from the leading edge round to the back
      const len = lerp(lerp(27, 14, t), lerp(31, 13, t), open) * (i === 2 || i === 5 ? 0.7 : 1); // some were burnt short
      const fx = lerp(wrist[0], 2, t), fy = lerp(wrist[1], 0, t);
      const ex = fx + Math.cos(a) * len, ey = fy + Math.sin(a) * len;
      if (ink) taper(g, fx, fy, ex, ey, 7.4, 3.4, INK);
      else {
        taper(g, fx, fy, ex, ey, 5.2, 1.7, i % 2 ? tone : pale(tone, 0.35));
        taper(g, fx + (ex - fx) * 0.68, fy + (ey - fy) * 0.68, ex, ey, 2.7, 1.5, '#4a4442'); // scorched tips
      }
    }
    taper(g, 0, 1, ...wrist, ink ? 7.4 : 5, ink ? 6 : 3.8, ink ? INK : pale(tone, 0.45));
  }
  g.restore();
}
// Long, notched and held level: the first thing that says "elf".
export function ear(g, x, y, side, k = 1, skin = SKINS[2]) {
  edged(g, [[0, 2.4], [4, -2], [13, -5.6], [9.4, -1.6], [10.4, 0], [6, 1.6], [2, 4.4]].map(([a, b]) => [x + a * side * k, y + b * k]), side < 0 ? skin : dark(skin, 0.25), 1.1);
}
export function antler(g, x, y, side, k = 1, c = '#dccfae') {
  const bone = (ax, ay, bx, by, wa, wb) => {
    const p = [x + ax * side * k, y + ay * k, x + bx * side * k, y + by * k];
    taper(g, ...p, wa * k + 1.8, wb * k + 1.6, INK);
    return () => taper(g, ...p, wa * k, wb * k, side < 0 ? c : dark(c, 0.22));
  };
  for (const f of [bone(0, 0, 6, -7, 3, 2.4), bone(6, -7, 8.5, -17, 2.4, 1), bone(5, -6, 12.5, -9.5, 2, 0.8), bone(7.4, -12, 13, -16, 1.8, 0.7), bone(3, -3.6, 1.4, -10.5, 1.8, 0.7)]) f();
}
export function skull(g, x, y, k = 1, back = false) {
  blob(g, x, y - 0.6 * k, 5.6 * k, 5.8 * k, INK);
  blob(g, x, y - 0.8 * k, 4.5 * k, 4.7 * k, BONECOL);
  if (back) return;
  edged(g, [[x - 0.6 * k, y + 2.4 * k], [x + 4.4 * k, y + 2.2 * k], [x + 3.8 * k, y + 6 * k], [x + 0.4 * k, y + 6.2 * k]], dark(BONECOL, 0.12), 1);
  for (const d of [0.4, 3.9]) { blob(g, x + d * k, y, 1.8 * k, 2 * k, INK); blob(g, x + d * k, y, 1.1 * k, 1.1 * k, WITCH); }
  limb(g, [[x + 2 * k, y + 3 * k], [x + 2 * k, y + 5.6 * k]], 0.8, INK);
}
export function face(g, x, y, skin) {
  blob(g, x + 1.4, y + 1, 3.8, 4.6, INK);
  blob(g, x + 1.8, y + 1.2, 2.8, 3.6, skin);
  fill(g, [[x, y - 1], [x + 4.8, y - 1], [x + 4.4, y + 0.9], [x + 0.2, y + 0.9]], INK);
}

// A soldier's head by race: a kettle helm, a lamplit hood of mail, a horned hide cowl, a crowned skull.
export function helm(g, house, x, y, back, c) {
  const metal = METAL[house];
  if (house === 3) {
    skull(g, x, y, 1.02, back);
    edged(g, [[x - 5.8, y - 1.6], [x - 5, y - 6.6], [x, y - 9], [x + 5, y - 6.6], [x + 6, y - 1.4], [x + 2, y - 3]], metal);
    taper(g, x, y - 7.6, x + 0.6, y - 17, 5, 1.8, INK);
    taper(g, x, y - 7.6, x + 0.6, y - 16, 3, 0.6, pale(metal, 0.4));
    return;
  }
  if (house === 2) {
    ear(g, x - 3.4, y + 0.4, -1);
    ear(g, x + 3.6, y + 0.4, 1);
    if (back) blob(g, x, y + 0.6, 5, 5.8, dark(c, 0.2)); else face(g, x - 0.6, y + 0.4, SKINS[2]);
    antler(g, x - 2.4, y - 6.6, -1, 0.92);
    antler(g, x + 2.8, y - 6.6, 1, 0.92);
    edged(g, [[x - 5.4, y + (back ? 4 : 1)], [x - 5.2, y - 5], [x, y - 8.4], [x + 5, y - 5.4], [x + 5.6, y - 1.6], [x + 1.6, y - 3], [x - 2.4, y - 1]], '#6f5a42');
    return;
  }
  if (back) blob(g, x, y + 1, 4.6, 5.2, '#4d5359'); else face(g, x - 0.6, y + 0.6, SKINS[house]);
  edged(g, [[x - 5, y - 1], [x - 4.4, y - 6], [x, y - 9], [x + 4.6, y - 6], [x + 5.4, y - 1]], metal);
  fill(g, [[x + 1.4, y - 8], [x + 4.6, y - 6], [x + 5.4, y - 1], [x + 1.8, y - 1]], dark(metal, 0.5));
  if (house === 0) { // broad brim
    limb(g, [[x - 8, y + 0.6], [x, y - 1.4], [x + 8.4, y + 0.6]], 3.4, INK);
    limb(g, [[x - 7.6, y + 0.3], [x, y - 1.6], [x + 8, y + 0.3]], 1.7, '#cfd4d4');
  } else { // nose guard and a small flame on the crest
    limb(g, [[x + 2.6, y - 2], [x + 2.8, y + 2.4]], 1.8, metal);
    edged(g, [[x - 2, y - 8], [x - 3, y - 12], [x + 0.4, y - 17], [x + 2.6, y - 11.6], [x + 1.8, y - 8]], '#f0b45a', 1.1);
  }
}

// ---- arms --------------------------------------------------------------
// Each is held at the origin and points up; angle 0 is upright, positive leans forward.
export function held(g, x, y, angle, draw) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  draw(g);
  g.restore();
}
export const shaft = (g, from, to, c = '#8a6a48', w = 2.1) => { limb(g, [[0, from], [0, to]], w + 1.6, INK); limb(g, [[0, from], [0, to]], w, c); };
const straight = (len, w, metal, hilt) => (g) => {
  shaft(g, 6, 0, '#5a4433');
  edged(g, [[-w, -1], [w, -1], [w * 0.8, -len + 4], [0, -len], [-w * 0.8, -len + 4]], metal);
  fill(g, [[-w * 0.7, -2], [0, -2], [0, -len + 1.5], [-w * 0.6, -len + 5]], pale(metal, 0.65));
  limb(g, [[-w - 3, -1], [w + 3, -1]], 3.4, INK);
  limb(g, [[-w - 2.6, -1], [w + 2.6, -1]], 1.8, hilt);
};
const SWORDS = [
  straight(24, 2.3, STEEL, GOLD),
  (g) => { // a mace like a censer, still smoking
    shaft(g, 6, -16, '#b18b52');
    blob(g, 0, -19, 5.6, 5.8, INK);
    blob(g, 0, -19, 4.2, 4.4, '#d8dcdb');
    for (const x of [-2, 1.2]) limb(g, [[x, -21.6], [x, -16.6]], 1.4, '#ff9d3c');
    taper(g, 0, -23, 0, -28, 3.4, 1, INK);
  },
  (g) => { // hooked
    shaft(g, 6, 0, '#6d4a34');
    edged(g, [[-1.8, 0], [2, 0], [3, -12], [9, -20], [15, -20], [10, -25], [2, -22], [-2, -12]], '#c3bda5');
  },
  (g) => { // black iron, notched
    shaft(g, 6, 0, '#3a3038');
    edged(g, [[-2, 0], [2, 0], [2.2, -7], [0.8, -8.4], [2.6, -10], [3, -19], [6, -26], [-1, -23], [-2.6, -10]], '#85808c');
    fill(g, [[-1.8, -2], [-0.6, -2], [0, -22], [-2, -10]], '#cfc9d6');
    limb(g, [[-4.6, -0.6], [4.6, -0.6]], 3, INK);
  },
];
const spear = (g) => {
  shaft(g, 22, -26);
  edged(g, [[-2.8, -26], [0, -41], [2.8, -26], [0, -23]], pale(STEEL, 0.4));
};

const ringOf = (n, rx, ry) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283) * rx, Math.sin(i / n * 6.283) * ry]);
const SHIELDS = [
  ringOf(14, 8.4, 9.7),
  [[-7, -9.5], [0, -12], [7, -9.5], [6.4, 3], [0, 11.6], [-6.4, 3]],
  [[0, -12.5], [5, -8], [8, -1], [5.4, 7], [0, 12.5], [-5.4, 7], [-8, -1], [-5, -8]],
  [[-7.6, -10], [-3, -7.6], [0, -11], [3, -7.6], [7.6, -10], [6.4, 2], [2, 5], [1, 11], [-3, 6], [-6.8, 3]],
];
export function shield(g, x, y, pts, house, size, rim = ['#8d9396', '#e6e4da', '#4f5a38', '#4b4653'][house]) {
  g.save();
  g.translate(x, y);
  const c = colourOf(house);
  fill(g, pts.map(([a, b]) => [a + 0.8, b + 0.7]), INK);
  edged(g, pts, c, 3.6);
  g.save();
  path(g, pts);
  g.clip();
  g.fillStyle = dark(c, 0.4);
  g.fillRect(1.6, -40, 30, 80);
  g.restore();
  path(g, pts);
  g.strokeStyle = rim;
  g.lineWidth = 1.7;
  g.stroke();
  symbol(g, house, 0, 0, size, markOn(house));
  g.restore();
}
const TALL = [[-7.5, -13], [0, -15.5], [7.5, -13], [7.5, 8], [0, 14.5], [-7.5, 8]].map(([x, y]) => [x * 1.14, y * 1.16]);

// ---- one body for all who walk -----------------------------------------
export function body(g, house, anim, t, { stride, wide = 1, hip = -14.5, neck = -33 }) {
  const dead = house === 3, thin = dead ? 0.72 : 1;
  const w = Math.sin(t * 6.283), r = anim === 'strike' ? blow(t) : 0;
  const p = { w, r, bob: 0, lean: 0.4, step: [4, 0, -4, 0], struck: anim === 'strike' && t < 0.12, skin: SKINS[house] };
  if (anim === 'walk') Object.assign(p, { bob: Math.abs(w) * 1.7, lean: 2.6, step: [...foot(t, stride / 4, 4.4), ...foot(t + 0.5, stride / 4, 4.4)] });
  else if (anim === 'strike') Object.assign(p, { bob: -1.4 + r * 1.4, lean: 5 - r * 6.5, step: [7.4, 0, -5.6, 0] });
  else if (anim === 'down') Object.assign(p, { bob: -8.6 + w * 0.3, lean: 6.5, step: [8, 0, -8.5, 0] }); // on one knee
  else p.bob = w * 0.5;
  p.hip = [0, hip - p.bob];
  p.neck = [p.lean, neck - p.bob];
  p.leg = (i, c, boot) => {
    if (dead) [c, boot] = i ? ['#8b8068', '#5d5463'] : [BONECOL, '#7b7184'];
    const f = [p.step[i], -1 - p.step[i + 1]], s = i ? -1.8 : 1.8;
    const pts = [[s * wide, p.hip[1]], [(s + f[0]) / 2 + 1.3, (p.hip[1] + f[1]) / 2], f];
    limb(g, pts, 6.2 * wide * thin, INK);
    limb(g, pts, 4.2 * wide * thin * thin, c);
    limb(g, [pts[1], f], 3 * wide, boot);
    limb(g, [f, [f[0] + 3, f[1] + 0.4]], 5, INK);
    limb(g, [f, [f[0] + 2.8, f[1] + 0.2]], 3, boot);
  };
  p.arm = (side, hand, c, glove = p.skin, w = 1) => {
    if (dead) { c = side < 0 ? BONECOL : '#94886e'; w *= 0.72; }
    const a = [p.neck[0] + side * 5 * wide, p.neck[1] + 4];
    const len = Math.hypot(hand[0] - a[0], hand[1] - a[1]);
    const elbow = [(a[0] + hand[0]) / 2 - 1.6, (a[1] + hand[1]) / 2 + Math.max(0, 14 - len) * 0.5 + 1.5];
    limb(g, [a, elbow, hand], 6 * w, INK);
    limb(g, [a, elbow, hand], 4.1 * w * thin, c);
    if (dead) { blob(g, ...elbow, 2.2, 2.2, INK); blob(g, ...elbow, 1.3, 1.3, c); }
    blob(g, hand[0], hand[1], 2.9, 2.9, INK);
    blob(g, hand[0], hand[1], 2, 2, glove);
  };
  // a coat to the knees, dark on the side away from the light
  p.coat = (c, hem = -7.5, belt = '#b69767') => {
    const [nx, ny] = p.neck, y = hem - p.bob * 0.6, k = wide;
    const sway = anim === 'walk' ? p.w * 1.2 : 0, rag = dead || house === 2 ? 3 : 0;
    const left = [[nx - 6 * k, ny + 2], [nx + 0.8, ny + 1.6], [1.4, p.hip[1]], [1 - sway, y + 1.4 - rag], [-3.6 - sway, y - 0.6 + rag], [-7 * k - sway, y + 1 - rag], [-5.4 * k, p.hip[1] - 1]];
    const right = [[nx + 0.8, ny + 1.6], [nx + 6 * k, ny + 2.4], [5.8 * k, p.hip[1] - 1], [7.6 * k - sway, y - rag], [4.4 - sway, y + 1.4 + rag], [1 - sway, y + 1.4 - rag], [1.4, p.hip[1]]];
    const all = [...left.slice(0, 2), ...right.slice(1, 6), ...left.slice(3)];
    fill(g, all, c);
    fill(g, right, dark(c, 0.36));
    path(g, all);
    g.strokeStyle = INK;
    g.lineWidth = 1.1;
    g.stroke();
    limb(g, [[-5.6 * k, p.hip[1] - 2], [5.8 * k, p.hip[1] - 2]], 3.2, INK);
    limb(g, [[-5.2 * k, p.hip[1] - 2], [5.4 * k, p.hip[1] - 2]], 1.6, belt);
  };
  p.plate = (c, w = 1) => {
    const [nx, ny] = p.neck;
    if (dead) { // an open cage of ribs where a coat of plates used to be
      edged(g, [[nx - 5.4, ny + 2], [nx + 5.2, ny + 2], [5, p.hip[1] - 4], [-4.6, p.hip[1] - 4]], '#2a2230');
      limb(g, [[nx + 0.4, ny + 2], [0.4, p.hip[1] - 4]], 1.6, BONECOL);
      for (let i = 0; i < 3; i++) limb(g, [[nx - 4 - i * 0.4, ny + 5 + i * 3.6], [nx + 0.4 - i * 0.4, ny + 6.6 + i * 3.6], [nx + 4 - i * 0.4, ny + 4.8 + i * 3.6]], 1.6, BONECOL);
      return;
    }
    edged(g, [[nx - 6 * w, ny + 2], [nx + 6 * w, ny + 2], [6.4 * w, p.hip[1] - 4], [0.6, p.hip[1] - 0.6], [-5.8 * w, p.hip[1] - 4]], c);
    fill(g, [[nx + 1, ny + 2], [nx + 6 * w, ny + 2], [6.4 * w, p.hip[1] - 4], [0.6, p.hip[1] - 0.6]], dark(c, 0.48));
    limb(g, [[nx - 3.4 * w, ny + 5], [-3 * w, p.hip[1] - 5]], 1.3, pale(c, 0.6));
  };
  p.shoulder = (side, c, r = 4) => {
    const [x, y] = [p.neck[0] + side * 6 * wide, p.neck[1] + 3.8];
    blob(g, x, y, r + 1.2, r + 0.6, INK);
    blob(g, x, y, r, r - 0.6, side > 0 ? dark(c, 0.35) : c);
    blob(g, x - 1, y - 1.2, r * 0.45, r * 0.3, pale(c, 0.6));
  };
  p.wings = (k, open) => {
    if (house !== 1) return;
    const beat = anim === 'walk' ? p.w * 0.08 : anim === 'strike' ? (1 - p.r) * 0.25 : p.w * 0.03;
    wing(g, p.neck[0] + 3, p.neck[1] + 6, 1, k * 0.86, open + beat, '#8d8883');
    wing(g, p.neck[0] - 3, p.neck[1] + 6, -1, k, open + beat);
  };
  return p;
}

// A bow held at `grip`: hanging at rest, upright when shooting; `pull` 0..1 is how far it is drawn.
export function bowAt(g, grip, wood, shoot, pull) {
  g.save();
  g.translate(...grip);
  g.rotate(shoot ? 0 : 0.5);
  const bend = 6 + pull * 3.5, tip = 21 - pull * 2.4;
  limb(g, [[-bend, -tip], [shoot && pull ? -5 - pull * 13 : -bend, 0], [-bend, tip]], 1, '#f3ead4');
  for (const [col, w] of [[INK, 4.4], [wood, 2.5]]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(-bend, -tip);
    g.quadraticCurveTo(bend * 0.4 - 1, -tip * 0.6, 0, 0);
    g.quadraticCurveTo(bend * 0.4 - 1, tip * 0.6, -bend, tip);
    g.stroke();
  }
  if (shoot && pull > 0.3) {
    limb(g, [[-4 - pull * 13, 0], [9, 0]], 2.2, INK);
    limb(g, [[-4 - pull * 13, 0], [8, 0]], 1, '#e8dcbc');
    fill(g, [[7, -2.4], [13, 0], [7, 2.4]], '#dfe5e6');
  }
  g.restore();
}

const FOOT = {
  swordsman(g, house, back, anim, t) {
    const c = colourOf(house), p = body(g, house, anim, t, { stride: STRIDES.swordsman });
    const [nx, ny] = p.neck;
    const guard = [nx + 8 - p.r * 3, ny + 13];
    const hand = anim === 'strike' ? [nx + lerp(12, -8, p.r), ny + lerp(5, -7, p.r)] : [nx - 8, ny + 15 + (anim === 'walk' ? p.w * 1.5 : 0)];
    const angle = anim === 'strike' ? lerp(1.75, -0.75, p.r) : 0.4;
    const offhand = () => { p.arm(1, guard, dark(c, 0.3), STEEL); shield(g, guard[0] + 1, guard[1], SHIELDS[house], house, 11); };
    if (!back) p.wings(0.66, 0.62);
    p.leg(2, '#4a4038', '#57504a');
    p.leg(0, '#5c5047', '#77706a');
    if (back) offhand();
    p.coat(c);
    p.plate(['#8d9296', '#cfd2cf', '#7a6246'][house], 0.8);
    if (back) p.wings(0.66, 0.62);
    else offhand();
    limb(g, [[nx - 4, ny + 2], [nx + 4.6, ny + 2]], 6, INK);
    limb(g, [[nx - 4, ny + 2], [nx + 4.6, ny + 2]], 4, ['#6d747a', '#8b9296', '#6a7044', '#4b4356'][house]);
    helm(g, house, nx + (back ? 0.2 : 0.9), ny - 5.4, back, c);
    if (p.struck) arc(g, nx + 2, ny + 6, 31, -0.7, 1.85);
    held(g, ...hand, angle, SWORDS[house]);
    p.arm(-1, hand, c, ['#6d747a', '#b9bfc0', SKINS[2], BONECOL][house]);
    if (house !== 2) p.shoulder(-1, METAL[house]);
  },

  archer(g, house, back, anim, t) {
    const c = colourOf(house), p = body(g, house, anim, t, { stride: STRIDES.archer, wide: 0.92 });
    const [nx, ny] = p.neck;
    const shoot = anim === 'strike', pull = shoot && t > 0.12 ? p.r : 0;
    const grip = shoot ? [nx + 14, ny + 4] : [nx + 9, ny + 13 + p.w * 0.6];
    const wood = ['#9a6c3c', '#e2dccb', '#6b7342', '#cbbf9f'][house];
    const bow = () => bowAt(g, grip, wood, shoot, pull);
    const quiver = () => {
      g.save();
      g.translate(nx - 5, ny + 10);
      g.rotate(-0.42);
      for (const x of [-2.6, 0, 2.6]) { limb(g, [[x, -8], [x, -15]], 1.2, '#d9cba8'); fill(g, [[x - 1.7, -13], [x + 1.7, -13], [x + 1.2, -18], [x - 1.2, -18]], x ? '#efe6d0' : dark(c, 0.1)); }
      edged(g, [[-4, -9], [4, -9], [3, 9], [-3, 9]], '#6b4c34');
      g.restore();
    };
    if (!back) { p.wings(0.6, 0.5); quiver(); }
    p.leg(2, '#4c4337', '#3f342b');
    p.leg(0, '#625747', '#54463a');
    if (back) { bow(); p.arm(1, grip, '#5e4c3a'); }
    p.coat(['#77644c', '#b9b4a6', '#5f6643', '#4c4258'][house], -9);
    const [hx, hy] = [nx + (back ? 0 : 0.8), ny - 5];
    // short cape in the house's colour
    edged(g, [[nx - 8, ny + 10], [nx - 6.6, ny + 1], [nx, ny - 2], [nx + 6.6, ny + 1], [nx + 7.4, ny + 8], [nx + 3, ny + 6.4], [nx, ny + 9], [nx - 4, ny + 7]], c);
    fill(g, [[nx, ny - 2], [nx + 6.6, ny + 1], [nx + 7.4, ny + 8], [nx + 3, ny + 6.4], [nx + 1, ny + 8]], dark(c, 0.36));
    if (back) { quiver(); p.wings(0.6, 0.5); }
    if (house === 2) { // bare-headed, hair tied back, a feather in it
      ear(g, hx - 3.4, hy, -1, 1.12);
      ear(g, hx + 3.6, hy, 1, 1.12);
      taper(g, hx - 3, hy - 4, hx - 13, hy + 5, 6, 1.2, INK);
      taper(g, hx - 3, hy - 4, hx - 12, hy + 4.4, 4, 0.6, '#7d3a28');
      if (back) blob(g, hx, hy, 5, 5.8, '#7d3a28');
      else { face(g, hx - 0.6, hy, SKINS[2]); limb(g, [[hx - 1, hy + 2.4], [hx + 4, hy + 2.2]], 1.6, c); }
      edged(g, [[hx - 5, hy], [hx - 4.6, hy - 6], [hx, hy - 8.4], [hx + 5, hy - 5], [hx + 5, hy - 1.6], [hx, hy - 3.4]], '#7d3a28');
      taper(g, hx - 3, hy - 6, hx - 8, hy - 17, 3.6, 1, INK);
      taper(g, hx - 3, hy - 6, hx - 7.6, hy - 16, 2, 0.5, '#e6dcc3');
    } else {
      const hood = [[hx - 5.4, hy + 5], [hx - 6.4, hy - 2], [hx - 4, hy - 7], [hx + 1, hy - 9.4], [hx + 5.4, hy - 6.4], [hx + 8.4, hy - 1.6], [hx + 5, hy + 1], [hx + 4.8, hy + 5]];
      edged(g, hood, c, 1.2);
      fill(g, [[hx + 2, hy - 9], [hx + 5.4, hy - 6.4], [hx + 8.4, hy - 1.6], [hx + 5, hy + 1], [hx + 4.8, hy + 5], [hx + 2.6, hy + 5]], dark(c, 0.36));
      if (!back && house === 3) skull(g, hx + 0.8, hy + 1.2, 0.8);
      else if (!back) { blob(g, hx + 2.4, hy + 1.6, 3, 3.8, INK); fill(g, [[hx + 1.4, hy + 1.6], [hx + 5, hy + 1.4], [hx + 4, hy + 4.4], [hx + 2, hy + 4.2]], p.skin); }
    }
    if (!back) { bow(); p.arm(1, grip, '#7a644c'); }
    p.arm(-1, shoot ? [grip[0] - 5 - pull * 13, grip[1]] : [nx - 6, ny + 15], ['#8f7657', '#d0cabb', SKINS[2]][house]);
  },

  greatblade(g, house, back, anim, t) {
    const c = colourOf(house), p = body(g, 0, anim, t, { stride: STRIDES.greatblade, wide: 1.16, neck: -35.5, hip: -15.5 });
    const [nx, ny] = p.neck;
    const strike = anim === 'strike';
    const hand = strike ? [nx + lerp(11, -7, p.r), ny + lerp(8, -4, p.r)] : [nx + 7, ny + 10 + (anim === 'walk' ? p.w : 0)];
    const angle = strike ? lerp(1.95, -1.05, p.r) : -0.62;
    const blade = (h) => {
      shaft(h, 13, 0, '#6a4a32', 2.6);
      blob(h, 0, 13.5, 2.8, 2.8, INK);
      blob(h, 0, 13.5, 1.6, 1.6, GOLD);
      const pts = [[-3.4, 0], [3.4, 0], [3.8, -36], [0.6, -48], [-3.8, -38]];
      edged(h, pts, '#a5abad', 1.3);
      fill(h, [[-3.2, -1], [-0.4, -1], [0, -46], [-3.6, -38]], '#eceeea');
      edged(h, [[-3.4, -9], [-6.6, -12], [-3.4, -14], [3.4, -14], [6.6, -12], [3.4, -9]], '#8d9397');
      limb(h, [[-9, -0.6], [9, -0.6]], 4.2, INK);
      limb(h, [[-8.6, -0.6], [8.6, -0.6]], 2.2, GOLD);
    };
    if (!strike && !back) held(g, ...hand, angle, blade);
    p.leg(2, dark(c, 0.55), '#4a3b30');
    p.leg(0, dark(c, 0.3), '#5e4b3c');
    p.arm(1, strike ? [hand[0] + 1, hand[1] + 3] : hand, dark(c, 0.35), '#8a6a50', 1.25);
    p.coat('#5d4d3f', -11);
    p.plate('#7f8486', 1.02);
    limb(g, [[nx - 6, ny + 5], [5.6, p.hip[1] - 3]], 4.4, INK);
    limb(g, [[nx - 6, ny + 5], [5.6, p.hip[1] - 3]], 2.6, c);
    if (!strike && back) held(g, ...hand, angle, blade);
    // slashed sleeve, broad hat with a plume
    const [hx, hy] = [nx + (back ? 0 : 1), ny - 5.6];
    if (back) blob(g, hx, hy, 4.6, 5.4, '#4b3527'); else { face(g, hx - 0.6, hy + 1, SKINS[0]); fill(g, [[hx - 1, hy + 3], [hx + 4.6, hy + 2.6], [hx + 3, hy + 9], [hx, hy + 7]], '#5a3d28'); }
    taper(g, hx - 3, hy - 6, hx - 15, hy - 11, 5.6, 1.4, INK);
    taper(g, hx - 3, hy - 6, hx - 14, hy - 10.6, 3.8, 0.8, c);
    edged(g, [[hx - 4.6, hy - 3], [hx - 3.6, hy - 9], [hx + 2, hy - 10], [hx + 5, hy - 4]], '#6b5648');
    edged(g, [[hx - 11, hy - 1], [hx - 4, hy - 5], [hx + 4, hy - 5], [hx + 11, hy - 0.4], [hx + 3, hy - 2], [hx - 4, hy - 1.6]], '#7d6757');
    if (p.struck) arc(g, nx + 1, ny + 8, 54, -0.9, 2, 13);
    if (strike) held(g, ...hand, angle, blade);
    p.arm(-1, strike ? [hand[0] - 2, hand[1]] : [nx + 1, ny + 16], c, '#a57e60', 1.35);
    for (const k of [-8.2, -5.4]) limb(g, [[nx + k, ny + 3], [nx + k - 0.6, ny + 10]], 1, INK);
  },

  oathshield(g, house, back, anim, t) { // the Wingshield: more wing than man
    const c = colourOf(house), p = body(g, 1, anim, t, { stride: STRIDES.oathshield, wide: 1.14, neck: -34.5, hip: -15 });
    const [nx, ny] = p.neck;
    const strike = anim === 'strike';
    const guard = [nx + 7 + (strike ? 1 : 0), ny + 13];
    const hand = strike ? [nx + lerp(13, -9, p.r), ny + lerp(3, 1, p.r)] : [nx - 9, ny + 13];
    const angle = strike ? lerp(1.62, 1.3, p.r) : 0.06;
    const offhand = () => { p.arm(1, guard, '#7f8990', STEEL); shield(g, guard[0] + 1.6, guard[1] + 1, TALL, house, 15, '#e6e4da'); };
    if (!back) p.wings(1.02, 0.95);
    p.leg(2, '#565f67', '#565f67');
    p.leg(0, '#a6adb0', '#b3babb');
    if (back) offhand();
    p.coat(c, -8, '#d2b064');
    p.plate('#cfd3d2', 1.05);
    if (back) p.wings(1.02, 0.95); else offhand();
    const [hx, hy] = [nx + (back ? 0 : 0.8), ny - 5.6];
    edged(g, [[hx - 5.4, hy + 5.4], [hx - 5.8, hy - 5], [hx - 2, hy - 9.4], [hx + 2.6, hy - 9.4], [hx + 6, hy - 4], [hx + 6.6, hy + 1], [hx + 4, hy + 6.4]], '#d3d6d3', 1.3);
    fill(g, [[hx + 1.6, hy - 9.4], [hx + 2.6, hy - 9.4], [hx + 6, hy - 4], [hx + 6.6, hy + 1], [hx + 4, hy + 6.4], [hx + 2, hy + 6]], '#7a8288');
    if (!back) { limb(g, [[hx - 1.6, hy - 1.6], [hx + 6, hy - 1.6]], 2.4, INK); limb(g, [[hx + 0.4, hy - 1.6], [hx + 5, hy - 1.6]], 1, '#ffb347'); limb(g, [[hx + 2.6, hy], [hx + 2.6, hy + 5]], 1, INK); }
    edged(g, [[hx - 2.4, hy - 8.6], [hx - 3.6, hy - 13], [hx + 0.4, hy - 19], [hx + 3, hy - 13], [hx + 2, hy - 8.8]], '#f0b45a', 1.1);
    held(g, ...hand, angle, spear);
    if (p.struck) { g.globalAlpha = 0.8; fill(g, [[nx + 12, ny - 1], [nx + 58, ny + 2], [nx + 12, ny + 4]], '#fff8e6'); g.globalAlpha = 1; }
    p.arm(-1, hand, '#cfd3d2', STEEL, 1.15);
    p.shoulder(-1, '#dfe1dd', 5);
  },

  hollowed(g, house, back, anim, t, risen) {
    const c = colourOf(house), p = body(g, 3, anim, t, { stride: STRIDES.hollowed, wide: 0.9, neck: -33, hip: -15 });
    p.neck[0] += 3.4; // they stoop
    const [nx, ny] = p.neck;
    const strike = anim === 'strike';
    const light = risen ? '#8dffce' : WITCH;
    const hand = strike ? [nx + lerp(12, -9, p.r), ny + lerp(7, -9, p.r)] : [nx + 7, ny + 15 + p.w];
    const angle = strike ? lerp(2, -0.9, p.r) : 0.3;
    const flow = anim === 'walk' ? 5 + p.w * 2 : 1.5 + p.w;
    const shroud = [[nx - 6, ny], [nx + 2, ny + 1], [2, -20], [-2 - flow * 0.4, -5], [-5 - flow * 0.6, -9], [-8 - flow, -2 + p.w], [-11 - flow, -8], [-14 - flow * 1.4, -4], [-9, -20]];
    if (!back) { edged(g, shroud, dark(c, 0.4)); limb(g, [[nx - 4, ny + 4], [-7 - flow * 0.5, -6]], 1.2, c); }
    p.leg(2);
    p.leg(0);
    p.plate();
    const rag = [[-5.4, p.hip[1] - 4.6], [5.8, p.hip[1] - 4.6], [6.8, -6], [3.4, -9], [1.2, -3.6], [-1.4, -8], [-4, -4], [-6.8, -9]];
    edged(g, rag, c);
    fill(g, [[1, p.hip[1] - 4.6], [5.8, p.hip[1] - 4.6], [6.8, -6], [3.4, -9], [1.2, -3.6]], dark(c, 0.42));
    if (back) { edged(g, shroud, c); limb(g, [[nx - 4, ny + 4], [-7 - flow * 0.5, -6]], 1.2, dark(c, 0.4)); limb(g, [[nx - 1, ny + 4], [-3 - flow * 0.3, -9]], 1.2, dark(c, 0.4)); }
    p.arm(1, strike ? [hand[0] + 2, hand[1] + 3] : [nx + 10, ny + 12 - p.w], null, BONECOL);
    // skull under a broken crown
    const [hx, hy] = [nx + 2, ny - 4.8];
    skull(g, hx, hy, 1.16, back);
    if (risen && !back) for (const d of [0.5, 4.5]) blob(g, hx + d, hy, 1.5, 1.5, light);
    edged(g, [[hx - 5.8, hy - 2.4], [hx - 8, hy - 10.4], [hx - 3.4, hy - 6.4], [hx - 1.6, hy - 14], [hx + 1.4, hy - 6.6], [hx + 6.6, hy - 10], [hx + 5.8, hy - 2.4]], GOLD);
    fill(g, [[hx + 1.4, hy - 6.4], [hx + 6.6, hy - 10], [hx + 5.8, hy - 2.4], [hx + 1.4, hy - 2.4]], dark(GOLD, 0.45));
    if (p.struck) arc(g, nx, ny + 6, 38, -0.7, 2, 9, light);
    held(g, ...hand, angle, (h) => { // a headsman's bill, eaten by rust
      shaft(h, 14, -14, '#4d4038');
      edged(h, [[-2, -12], [3, -14], [10, -25], [8, -35], [0, -30], [-2.4, -20]], '#9c8f8a', 1.2);
      fill(h, [[4, -15], [10, -25], [8, -35], [6, -25]], '#e6dfd6');
    });
    p.arm(-1, strike ? [hand[0] - 1, hand[1] - 1] : hand, null, BONECOL);
    if (risen) { g.globalAlpha = 0.6; for (const [x, y] of [[-9, -30], [10, -42], [-5, -48], [13, -14]]) blob(g, x + p.w, y - p.w * 2, 1.8, 3.4, light, 0.3); g.globalAlpha = 1; }
  },
};

// ---- horses and stags --------------------------------------------------
function mount(g, anim, t, coat, mane, { bones, draped, slim = 1 } = {}) {
  const walk = anim === 'walk';
  const bob = walk ? Math.sin(t * 12.566) * 1.8 : Math.sin(t * 6.283) * 0.5;
  const rear = anim === 'strike' ? 1.6 * (1 - blow(t)) : 0;
  const y = -bob;
  const thick = (bones ? 0.6 : 1) * slim;
  const leg = (x, phase, hind, c) => {
    const [dx, lift] = walk ? foot(t + phase, 13, 9) : [hind ? -1 : 1.5, 0];
    const hip = [x, -21 + y], f = [x + dx, -1.4 - lift];
    const knee = [x + dx * 0.5 + (hind ? -2.6 - lift * 0.2 : 2 + lift * 0.5), -11 - lift * 0.5];
    taper(g, ...hip, ...knee, 7 * thick + 2.4, 3.8 * thick + 2.2, INK);
    taper(g, ...knee, ...f, 3.8 * thick + 2.2, 3 * thick + 2, INK);
    taper(g, ...hip, ...knee, 7 * thick, 3.8 * thick, c);
    taper(g, ...knee, ...f, 3.8 * thick, 3 * thick, c);
    limb(g, [[f[0] - 0.6, f[1]], [f[0] + 2, f[1] + 0.6]], 5 * slim, INK);
  };
  const up = (pts, d) => pts.map(([a, b]) => [a, b + d]);
  return {
    y: y - rear, up,
    far() { leg(-15, 0.12, true, dark(coat, 0.5)); leg(13, 0.62, false, dark(coat, 0.5)); },
    near() { leg(-13, 0, true, coat); leg(11, 0.5, false, coat); },
    tail() {
      const s = walk ? 8 + Math.sin(t * 12.566) * 3 : 1;
      if (slim < 1) { taper(g, -20, -30 + y, -26, -34 + y, 6, 3, INK); taper(g, -20, -30 + y, -25.4, -33.6 + y, 4, 1.6, '#e6dcc3'); return; }
      taper(g, -21, -30 + y, -27 - s * 0.6, -22 + y, 6.6, 6, INK);
      taper(g, -27 - s * 0.6, -22 + y, -27 - s * 1.5, -7 + y - s * 0.6, 6, 1, INK);
      taper(g, -21, -30 + y, -27 - s * 0.6, -22 + y, 4.4, 3.8, mane);
      taper(g, -27 - s * 0.6, -22 + y, -27 - s * 1.5, -8 + y - s * 0.6, 3.8, 0.5, mane);
    },
    body() {
      edged(g, up([[-22, -29], [-18, -34], [-6, -32], [6, -33], [15, -35], [19, -28], [15, -19], [3, -16], [-10, bones ? -21 : -17], [-19, -19]], y), bones ? '#2b2331' : coat, 1.4);
      if (bones) {
        limb(g, up([[-20, -31], [-6, -31], [6, -32], [16, -33]], y), 3, coat);
        for (let i = 0; i < 6; i++) limb(g, up([[-7 + i * 3.8, -31], [-9 + i * 4, -24], [-6 + i * 3.6, -18.4]], y), 1.7, coat);
      } else fill(g, up([[-19, -22], [-8, -21], [6, -21], [17, -25], [15, -19], [3, -16], [-10, -17], [-19, -19]], y), dark(coat, 0.45));
      draped?.(y);
    },
    head(guard) {
      const nod = y - rear + (walk ? Math.sin(t * 12.566 + 1) * 1.4 : 0);
      edged(g, up(bones ? [[10, -32], [18, -46], [23, -52], [26, -49], [22, -40], [17, -28]] : [[8, -33], [15, -45], [21, -53], [27, -50], [24, -40], [19, -26]], nod), coat, 1.4);
      if (bones) for (let i = 0; i < 5; i++) limb(g, up([[12 + i * 2.6, -33 - i * 4], [18 + i * 1.8, -31 - i * 4]], nod), 1, INK);
      else fill(g, up([[24, -51], [27, -50], [24, -40], [19, -26], [17, -30], [21, -42]], nod), dark(coat, 0.4));
      edged(g, up([[20, -55], [27, -56], [36, -46], [38, -41], [34, -38], [28, -42], [22, -45]], nod), coat, 1.3);
      fill(g, up([[27, -46], [36, -42], [38, -41], [34, -38], [28, -42]], nod), dark(coat, 0.45));
      if (!bones) for (const x of [21, 25]) edged(g, up([[x, -55], [x + 0.6, -61], [x + 3.6, -55]], nod), coat, 1);
      blob(g, 28.4, -49.4 + nod, bones ? 2.4 : 1.3, bones ? 2.4 : 1.3, INK);
      if (bones) blob(g, 28.4, -49.4 + nod, 1.2, 1.2, WITCH);
      blob(g, 36, -41 + nod, 0.9, 0.9, INK);
      if (mane) for (let i = 0; i < 6; i++) taper(g, 20.4 - i * 2.4, -55 + i * 4 + nod, 13 - i * 2.4 - (walk ? 3 : 0), -49 + i * 4.4 + nod, 5, 1, i % 2 ? mane : dark(mane, 0.35));
      guard?.(nod);
      limb(g, [[33, -42 + nod], [18, -37 + nod], [8, -41 + y]], 1.3, '#3a2a20');
    },
  };
}

const RIDERS = {
  cavalry(g, house, back, anim, t) {
    const c = colourOf(house);
    const h = mount(g, anim, t, ['#7a6552', '#cfcac0', '#6f6a4c', BONECOL][house], ['#3a2f28', '#8f8a84', '#4c5a2e', null][house], {
      bones: house === 3,
      draped: (y) => { // trapper to the knees
        const long = [[-22, -30], [-17, -35], [-5, -33], [7, -34], [16, -35], [20, -27], [19, -12], [14, -15], [10, -10], [5, -14], [0, -9], [-5, -14], [-10, -9], [-15, -14], [-21, -10]];
        const pts = (house === 0 || house === 1 ? long : [[-22, -30], [-17, -35], [-3, -33], [-2, -19], [-6, -24], [-9, -14], [-13, -20], [-17, -12], [-21, -18]]).map(([a, b]) => [a, b + y]);
        edged(g, pts, c, 1.4);
        if (house < 2) fill(g, [[-21, -18], [0, -19], [19, -20], [19, -12], [14, -15], [10, -10], [5, -14], [0, -9], [-5, -14], [-10, -9], [-15, -14], [-21, -10]].map(([a, b]) => [a, b + y]), dark(c, 0.36));
        symbol(g, house, -12, -25 + y, 11, markOn(house));
      },
    });
    const r = anim === 'strike' ? blow(t) : 0;
    const y = h.y, nx = 1 + (anim === 'strike' ? 3 - r * 4 : anim === 'walk' ? 2 : 0), ny = -55 + y;
    const wings = () => {
      const beat = Math.sin(t * 6.283) * (anim === 'walk' ? 0.1 : 0.03);
      wing(g, nx + 2, ny + 6, 1, 0.76, 0.9 + beat, '#8d8883');
      wing(g, nx - 3, ny + 6, -1, 0.9, 0.95 + beat);
    };
    if (house === 1 && !back) wings();
    h.tail(); h.far(); h.near(); h.body(); h.head((n) => {
      if (house === 2) { antler(g, 23, -55 + n, -1, 0.8); antler(g, 25, -55 + n, 1, 0.8); }
      if (house < 2) edged(g, h.up([[22, -55], [27, -56], [35, -47], [31, -45], [25, -49]], n), house ? '#d9c58c' : '#a9b0b4', 1);
      if (house !== 2) { taper(g, 28, -54 + n, 34, -62 + n, 3.4, 1, INK); if (house) taper(g, 28, -54 + n, 33.6, -61 + n, 1.8, 0.4, house === 3 ? '#6f6a74' : '#ffc65e'); }
    });
    const hand = anim === 'strike' ? [nx + lerp(12, -5, r), ny + 9] : [nx + 6, ny + 11];
    const metal = METAL[house];
    limb(g, [[0, -34 + y], [5, -25 + y], [2, -16 + y]], house === 3 ? 5 : 7, INK);
    limb(g, [[0, -34 + y], [5, -25 + y], [2, -16 + y]], house === 3 ? 2.8 : 4.6, house === 3 ? BONECOL : house === 2 ? '#6b513c' : metal);
    limb(g, [[2, -16 + y], [6, -15.4 + y]], 4.4, INK);
    edged(g, [[nx - 6.4, ny + 2], [nx + 6.4, ny + 2], [6, -34 + y], [-6, -33 + y]], house === 2 ? '#7a6246' : house === 3 ? '#463c52' : metal, 1.3);
    fill(g, [[nx + 1.4, ny + 2], [nx + 6.4, ny + 2], [6, -34 + y], [1, -34 + y]], house === 2 ? '#45382a' : '#3f454b');
    if (house === 3) for (let i = 0; i < 3; i++) limb(g, [[nx - 4, ny + 6 + i * 4], [nx + 0.4, ny + 8 + i * 4], [nx + 4.6, ny + 6 + i * 4]], 1.6, BONECOL);
    limb(g, [[nx - 5, ny + 4], [4.6, -36 + y]], 3, c);
    if (house === 1 && back) wings();
    if (house === 0) { // closed helm with a plume
      taper(g, nx - 1, ny - 12, nx - 13, ny - 15 + Math.sin(t * 6.283), 6.4, 1.6, INK);
      taper(g, nx - 1, ny - 12, nx - 12, ny - 14.6 + Math.sin(t * 6.283), 4.2, 0.8, c);
      edged(g, [[nx - 4.8, ny + 1], [nx - 5.4, ny - 7], [nx - 1, ny - 12], [nx + 4, ny - 10], [nx + 7, ny - 4], [nx + 4, ny + 1.6]], STEEL, 1.3);
      fill(g, [[nx + 1.6, ny - 11], [nx + 4, ny - 10], [nx + 7, ny - 4], [nx + 4, ny + 1.6], [nx + 1.6, ny + 1]], dark(STEEL, 0.5));
      if (!back) limb(g, [[nx - 0.6, ny - 4.6], [nx + 6, ny - 4.4]], 1.9, INK);
    } else helm(g, house, nx + 0.6, ny - 4.6, back, c);
    held(g, ...hand, anim === 'strike' ? 1.66 : 0.34, (k) => {
      shaft(k, 18, -40, ['#a58358', '#e2dccb', '#6b7342', '#5b5064'][house], 2.6);
      edged(k, [[-2.8, -40], [0, -53], [2.8, -40]], '#dfe4e4');
      const wave = Math.sin(t * 6.283) * 2;
      edged(k, [[0.6, -38], [-10, -35 + wave], [-8, -31 + wave], [-13, -28 + wave], [0.6, -27]], c);
    });
    if (anim === 'strike' && t < 0.12) { g.globalAlpha = 0.8; fill(g, [[nx + 24, ny + 7], [nx + 74, ny + 12], [nx + 24, ny + 14]], '#fff8e6'); g.globalAlpha = 1; }
    const skin = house === 3;
    limb(g, [[nx - 5, ny + 4], [nx - 3, ny + 11], hand], skin ? 4.8 : 6.6, INK);
    limb(g, [[nx - 5, ny + 4], [nx - 3, ny + 11], hand], skin ? 2.6 : 4.4, skin ? BONECOL : house === 2 ? SKINS[2] : metal);
    blob(g, ...hand, 3, 3, INK);
    blob(g, ...hand, 2, 2, house > 1 ? SKINS[house] : '#7d868c');
  },

  bloodrider(g, house, back, anim, t) { // the Stagrider
    const c = colourOf(house);
    const h = mount(g, anim, t, '#94704f', '#6d5a3c', { slim: 0.84, draped: (y) => { // a hide, and trophies that swing
      edged(g, [[-13, -34], [5, -34], [8, -22], [3, -25], [-1, -20], [-5, -25], [-9, -19], [-14, -23]].map(([a, b]) => [a, b + y]), c, 1.2);
      blob(g, -17, -25 + y, 1.3, 1.1, '#e2ceaa'); blob(g, -19, -29 + y, 1.3, 1.1, '#e2ceaa'); blob(g, -15, -30 + y, 1.2, 1, '#e2ceaa');
      limb(g, [[10, -29 + y], [10, -22 + y]], 1.2, INK); skull(g, 9.4, -20 + y, 0.6);
    } });
    const r = anim === 'strike' ? blow(t) : 0;
    h.tail(); h.far(); h.near(); h.body(); h.head((n) => {
      edged(g, h.up([[10, -34], [15, -43], [22, -40], [22, -30], [18, -23], [15, -28], [12, -24]], n), '#d9c7a2', 1); // pale ruff
      antler(g, 22, -55 + n, -1, 1.65);
      antler(g, 26, -55 + n, 1, 1.65);
      limb(g, h.up([[27, -52], [34, -44]], n), 2, c); // war paint
      blob(g, 28.4, -49.4 + n, 1.5, 1.5, INK);
    });
    const y = h.y, nx = 1 + (anim === 'strike' ? 4 - r * 5 : anim === 'walk' ? 3 : 0), ny = -53 + y;
    const strike = anim === 'strike';
    const hand = strike ? [nx + lerp(14, -7, r), ny + lerp(8, -10, r)] : [nx - 7, ny + 9];
    const flow = anim === 'walk' ? 8 + Math.sin(t * 12.566) * 2 : 2;
    edged(g, [[nx - 5, ny + 1], [nx + 2, ny + 2], [-3, -34 + y], [-12 - flow, -27 + y], [-11 - flow, -33 + y], [-18 - flow, -35 + y], [-13 - flow, -41 + y]], c, 1.2);
    limb(g, [[0, -34 + y], [6, -27 + y], [1, -17 + y]], 6.6, INK);
    limb(g, [[0, -34 + y], [6, -27 + y], [1, -17 + y]], 4.2, '#6b513c');
    edged(g, [[nx - 5.6, ny + 2], [nx + 5.6, ny + 2], [5, -34 + y], [-5, -33 + y]], '#8a6848', 1.2);
    fill(g, [[nx + 1, ny + 2], [nx + 5.6, ny + 2], [5, -34 + y], [0.6, -34 + y]], '#4a3526');
    for (let i = 0; i < 4; i++) taper(g, nx - 3 + i, ny - 6, nx - 10 - flow * 0.6 - i * 1.4, ny + 3 - i * 3, 4, 0.8, i % 2 ? '#a3382a' : '#7e211c');
    ear(g, nx - 2.6, ny - 4, -1, 1.2);
    ear(g, nx + 4.4, ny - 4, 1, 1.2);
    if (back) blob(g, nx + 1, ny - 4.4, 5, 5.8, '#7e211c');
    else { face(g, nx, ny - 4.6, SKINS[2]); limb(g, [[nx + 0.4, ny - 1.6], [nx + 5, ny - 1.8]], 1.7, c); }
    edged(g, [[nx - 4.4, ny - 5], [nx - 3, ny - 10.4], [nx + 2, ny - 11.4], [nx + 6, ny - 6], [nx + 1, ny - 7.6]], '#7e211c', 1.2);
    if (strike && t < 0.12) arc(g, nx + 2, ny + 8, 42, -0.7, 2.1, 11, '#ffd9cc');
    held(g, ...hand, strike ? lerp(1.95, -0.9, r) : -0.35, (k) => {
      shaft(k, 9, -25, '#6d4a34', 2.4);
      edged(k, [[-1, -17], [8, -13], [13, -20], [10, -29], [2, -30], [5, -24], [-1, -23]], '#b7bcbc', 1.2);
      fill(k, [[8, -14], [13, -20], [10, -29], [9, -21]], '#f3f3ec');
    });
    limb(g, [[nx - 4, ny + 4], [nx - 5, ny + 9 - r * 8], hand], 6, INK);
    limb(g, [[nx - 4, ny + 4], [nx - 5, ny + 9 - r * 8], hand], 3.9, SKINS[2]);
    blob(g, ...hand, 2.6, 2.6, INK);
    blob(g, ...hand, 1.7, 1.7, SKINS[2]);
  },
};

// ---- the ram: built in tiles so it lies along its own path ----------------
const FRAME = [ // frame wood, dark wood, roof, log, snout
  ['#93785a', '#6d5640', '#76614b', '#6a5038', '#7d848a'],
  ['#d6d0c1', '#9a9488', '#c3bdae', '#a08a66', '#c39a48'],
  ['#747248', '#4e4e30', '#5b6238', '#5f4c34', '#d6cbb0'],
  ['#cfc4a8', '#8b8068', '#4b4356', '#3f3848', '#d6cbb0'],
];
export function cart(g, house, back, anim, t) {
  const [wood, deep] = FRAME[house];
  const at = (a, s, z) => (back ? iso(s, -a, z) : iso(a, s, z)); // along, sideways, up
  const beam = (a, b, w, col) => { limb(g, [a, b], w + 2, INK); limb(g, [a, b], w, col); };
  const roll = anim === 'walk' ? t * 6.283 : 0;
  const wheel = (a, s) => {
    const [x, y] = at(a, s, 8);
    g.save();
    g.transform(1, back ? -0.5 : 0.5, 0, 1, x, y);
    blob(g, 0, 0, 9.4, 9.4, INK);
    blob(g, 0, 0, 7.8, 7.8, wood);
    blob(g, 0, 0, 5.2, 5.2, dark(deep, 0.4));
    for (let i = 0; i < 3; i++) { const r = roll + i * 1.047; limb(g, [[Math.cos(r) * 7, Math.sin(r) * 7], [-Math.cos(r) * 7, -Math.sin(r) * 7]], 1.8, wood); }
    blob(g, 0, 0, 2.4, 2.4, INK);
    g.restore();
  };
  return { wood, deep, at, beam, wheel };
}
function ram(g, house, back, anim, t) {
  const c = colourOf(house), [, , roof, trunk, snout] = FRAME[house];
  const { wood, deep, at, beam, wheel } = cart(g, house, back, anim, t);
  const near = 0.34, far = -0.34;
  const log = anim === 'strike' ? 0.34 - blow(t) * 0.62 : 0;
  for (const a of [-0.55, 0.5]) wheel(a, far);
  for (const a of [-0.72, 0.68]) beam(at(a, far, 8), at(a, far, 36), 3, deep);
  beam(at(-0.8, far, 10), at(0.78, far, 10), 4, deep);
  const a = at(-0.7 + log, 0, 22), b = at(0.92 + log, 0, 22), tip = at(1.16 + log, 0, 21);
  limb(g, [a, b], 13, INK);
  limb(g, [a, b], 10, trunk);
  limb(g, [[a[0] - 0.6, a[1] - 2.6], [b[0] - 0.6, b[1] - 2.6]], 2.6, pale(trunk, 0.3));
  for (const k of [-0.4, 0.1, 0.6]) { const m = at(k + log, 0, 22); limb(g, [[m[0], m[1] - 6], [m[0], m[1] + 6]], 3, INK); }
  if (house === 3) skull(g, tip[0] - 4, tip[1] - 2, 1.9, back);
  else {
    taper(g, ...b, ...tip, 17, 9, INK);
    taper(g, ...b, ...tip, 13.6, 6, snout);
    blob(g, b[0], b[1] - 3, 3.6, 2, pale(snout, 0.6));
    if (house === 2) { antler(g, b[0], b[1] - 5, -1, 0.9); antler(g, b[0] + 2, b[1] - 5, 1, 0.9); blob(g, tip[0] - 5, tip[1] - 4, 1.6, 1.8, INK); }
    if (house === 0) for (const k of [-1, 1]) { // horns: it is a ram, after all
      taper(g, b[0], b[1] + k * 5, b[0] - 3, b[1] + k * 11, 5, 3.6, INK);
      taper(g, b[0] - 3, b[1] + k * 11, b[0] + 6, b[1] + k * 12, 3.6, 1, INK);
      taper(g, b[0] - 2.6, b[1] + k * 10.6, b[0] + 5, b[1] + k * 11.6, 2.2, 0.6, '#d9ccaa');
    }
  }
  if (anim === 'strike' && t < 0.12) { const [x, y] = at(1.26 + log, 0, 21); for (let i = 0; i < 7; i++) { const r = i * 0.9; limb(g, [[x + Math.cos(r) * 5, y + Math.sin(r) * 5], [x + Math.cos(r) * 13, y + Math.sin(r) * 13]], 1.8, '#fff3cf'); } }
  beam(at(-0.8, near, 10), at(0.78, near, 10), 4.4, wood);
  for (const k of [-0.72, 0, 0.68]) beam(at(k, near, 8), at(k, near, 36), 3.4, wood);
  for (const k of [-0.55, 0.5]) wheel(k, near + 0.05);
  // roof of planks and wet hides
  const ridge = [at(-0.88, 0, 58), at(0.84, 0, 58)];
  const eaveN = [at(-0.92, 0.46, 34), at(0.88, 0.46, 34)], eaveF = [at(-0.92, -0.46, 34), at(0.88, -0.46, 34)];
  const mid = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  edged(g, [ridge[0], ridge[1], eaveF[1], eaveF[0]], dark(roof, 0.2), 1.4);
  edged(g, [ridge[0], ridge[1], eaveN[1], eaveN[0]], back ? dark(roof, 0.3) : roof, 1.6);
  for (let i = 0; i < 9; i++) limb(g, [mid(...ridge, i / 8), mid(...eaveN, i / 8)], house === 3 ? 3 : 1, house === 3 ? BONECOL : INK);
  const hide = [[-0.5, 0.02, 57], [0.42, 0.02, 57], [0.46, 0.42, 36], [0.2, 0.36, 39], [0, 0.45, 34], [-0.24, 0.36, 39], [-0.52, 0.42, 36]].map((p) => at(...p));
  edged(g, hide, back ? dark(c, 0.2) : c, 1.3);
  const [sx, sy] = at(-0.03, 0.2, 48);
  symbol(g, house, sx, sy, 17, markOn(house));
  const gable = back ? [ridge[0], eaveN[0], eaveF[0]] : [ridge[1], eaveN[1], eaveF[1]];
  beam(gable[1], gable[0], 2.4, wood);
  beam(gable[0], gable[2], 2.4, wood);
  if (house === 1) { const m = mid(...ridge, 0.5); wing(g, m[0] - 2, m[1] + 4, -1, 0.8, 0.8); wing(g, m[0] + 2, m[1] + 4, 1, 0.8, 0.8, '#8d8883'); }
  if (house === 2) for (let i = 0; i < 9; i++) { const m = mid(...ridge, i / 8); taper(g, m[0], m[1] + 2, m[0] + (i % 2 ? 5 : -5), m[1] - 9, 4, 0.8, INK); }
}

const BOXES = { ram: [-64, -100, 74, 50], horse: [-56, -106, 86, 14], foot: [-52, -92, 66, 20], long: [-84, -130, 116, 24], siege: [-90, -112, 90, 60] };
const boxes = { ram: 'ram', catapult: 'siege', spearman: 'long', seraph: 'long', tuskrider: 'long', stonekin: 'long', wolf: 'long', arbalest: 'long' };
export const boxOf = (type) => BOXES[boxes[type] ?? (type in RIDERS ? 'horse' : 'foot')];
// `lights` collects what glows: [x, y, radius, rgb, strength], laid over the finished figure.
export function soldier(g, type, house, view, anim, t, risen, lights = []) {
  const back = view === 'back';
  if (type === 'ram') return ram(g, house, back, anim, t);
  if (type === 'catapult') return catapult(g, house, back, anim, t, lights);
  return (FOOT[type] ?? CASTERS[type] ?? RIDERS[type] ?? FRONTLINE[type] ?? ALLIES[type])(g, house, back, anim, t, risen, lights);
}
