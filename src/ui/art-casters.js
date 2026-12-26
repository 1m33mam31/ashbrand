// Mages and healers: robes to the ground, so nobody takes them for a soldier. Drawn like art-soldiers.js, facing right.
import { INK, blob, dark, fill, limb, pale, path, symbol, markOn, taper } from './art.js';
import { edged } from './art-rig.js';
import { BONECOL, GOLD, SKINS, STEEL, STRIDES, WITCH, body, colourOf, ear, face, held, lerp, shaft, skull } from './art-soldiers.js';

const WAX = '#eee6d0', EMBER = '#ffc25a';
const RGB = ['255,190,110', '255,205,110', '205,232,110', '190,120,255'];

// A bell of cloth from the shoulders to the earth. `rag` tears the hem, `wide` is half its width there.
function robe(g, p, anim, c, { wide = 10, rag = 0, top = 5.6, belt, hem = 0.4, trim } = {}) {
  const [nx, ny] = p.neck, sway = anim === 'walk' ? p.w * 1.8 : p.w * 0.4, trail = anim === 'walk' ? 2.6 : 0;
  const foot = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; foot.push([lerp(wide, -wide - trail, t) - sway * (0.4 + t * 0.6), -hem + Math.sin(t * Math.PI) * 1.8 - (i % 2 ? rag : 0)]); }
  const pts = [[nx - top, ny + 3], [nx - 2, ny + 0.6], [nx + 2, ny + 0.6], [nx + top, ny + 3], [5.4, p.hip[1] - 3], [wide * 0.76, -7], ...foot, [-wide * 0.8 - trail * 0.6, -7], [-5.2, p.hip[1] - 3]];
  fill(g, pts, c);
  fill(g, [[nx + 1.4, ny + 0.6], [nx + top, ny + 3], [5.4, p.hip[1] - 3], [wide * 0.76, -7], ...foot.slice(0, 4), [1.6, p.hip[1]]], dark(c, 0.34));
  if (trim) limb(g, foot.map(([x, y]) => [x, y - 2.2]), 2.2, trim);
  for (const [i, k] of [[2, 0.5], [4, -0.05], [6, -0.55]]) limb(g, [[k * 5, p.hip[1] + 2], [foot[i][0], foot[i][1] - 2]], 1, dark(c, 0.62));
  path(g, pts);
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.stroke();
  if (belt) { limb(g, [[-5.4, p.hip[1] - 3], [5.6, p.hip[1] - 3]], 3.6, INK); limb(g, [[-5, p.hip[1] - 3], [5.2, p.hip[1] - 3]], 1.9, belt); }
  return foot;
}
const shoes = (g, p, c) => { for (const i of [2, 0]) { const [x, y] = [p.step[i], -p.step[i + 1]]; limb(g, [[x, y - 1], [x + 3.4, y - 0.4]], 4.8, INK); limb(g, [[x, y - 1], [x + 3.2, y - 0.6]], 2.8, c); } };
export function fire(g, x, y, s, flick, [low, mid, high] = ['#d6581e', '#ffab3e', '#fff0b8']) {
  const tongue = (k, c, o = 0) => { const w = 3.6 * s * k + o, h = 10 * s * k + o * 1.6; fill(g, [[x - w, y - w * 0.5], [x - w * 0.75, y - h * 0.5], [x + flick * s, y - h], [x + w * 0.85, y - h * 0.45], [x + w, y - w * 0.4], [x + w * 0.4, y + w * 0.55], [x - w * 0.5, y + w * 0.5]], c); };
  tongue(1, INK, 1.1); tongue(1, low); tongue(0.72, mid); tongue(0.4, high);
}
export const VIOLET = ['#7a35c4', '#b26bff', '#f6e6ff'], GREEN = ['#71902f', '#b9d850', '#fbffcf'];

// How far the working arm is held out: struck low and forward at the moment of release for mages, a slow blessing for healers.
const reachOf = (anim, p, t) => (anim === 'strike' ? 1 - p.r : anim === 'mend' ? 0.82 + Math.sin(t * 6.283) * 0.18 : 0);

export const CASTERS = {
  mage(g, house, back, anim, t, risen, lights) {
    const c = colourOf(house), dead = house === 3, p = body(g, house, anim, t, { stride: STRIDES.mage, neck: dead ? -32 : -35 });
    if (dead) p.neck[0] += 3;
    const [nx, ny] = p.neck, cast = anim === 'strike', out = reachOf(anim, p, t);
    const hand = cast ? [nx + lerp(4, 12, out), ny + lerp(1, 9, out)] : [nx + 9.5, ny + 13 + (anim === 'walk' ? p.w : 0)];
    const lean = cast ? lerp(-0.42, 0.42, out) : dead ? 0.1 : 0.06, long = dead ? 24 : 30;
    const tip = [hand[0] + Math.sin(lean) * long, hand[1] - Math.cos(lean) * long];
    const [hx, hy] = [nx + (back ? 0 : 0.9), ny - 5.4];
    shoes(g, p, dead ? BONECOL : '#8b7a60');
    if (dead) { // the Bone Witch: a crooked hat, a rib cage, a goat's skull that burns
      robe(g, p, anim, '#4b4058', { wide: 10.5, rag: 5, belt: BONECOL });
      if (back) edged(g, [[nx - 6, ny + 2], [nx + 6, ny + 2], [7, -12], [3, -7], [0, -13], [-4, -6], [-7, -12]], c);
      else {
        for (let i = 0; i < 3; i++) limb(g, [[nx - 4, ny + 5.4 + i * 3.6], [nx + 0.4, ny + 7 + i * 3.6], [nx + 4.2, ny + 5 + i * 3.6]], 1.7, BONECOL);
        edged(g, [[-3.6, p.hip[1] - 1], [4, p.hip[1] - 1], [4.4, -6], [1.8, -9], [0.2, -3.6], [-2, -8], [-4, -5]], c);
      }
      edged(g, [[nx - 9, ny + 10], [nx - 7, ny + 1], [nx, ny - 1.6], [nx + 7, ny + 1], [nx + 8.6, ny + 8], [nx + 4, ny + 4.6], [nx, ny + 7], [nx - 4, ny + 4.6]], dark(c, 0.12));
      skull(g, hx + 1, hy + 0.8, 1.04, back);
      for (const [x, y] of [[-5, 5], [-3.4, 8]]) limb(g, [[hx - 4, hy], [hx + x, hy + y]], 1.7, '#cfc6d8'); // wisps of hair
      const tipx = hx - 13 - p.w;
      edged(g, [[hx - 5.6, hy - 3.4], [hx - 4.6, hy - 11], [hx - 7, hy - 17], [tipx, hy - 19.5], [hx - 5, hy - 22.5], [hx + 1.6, hy - 16.5], [hx + 6.4, hy - 4]], c, 1.2);
      fill(g, [[hx + 1, hy - 16], [hx + 6.4, hy - 4], [hx + 1.6, hy - 4], [hx - 1.4, hy - 15]], dark(c, 0.4));
      edged(g, [[hx - 13, hy - 0.4], [hx - 6, hy - 5], [hx + 6, hy - 5.4], [hx + 14, hy - 2.4], [hx + 6, hy - 1.6], [hx - 4, hy - 1.4]], dark(c, 0.22), 1.2);
      limb(g, [[hx - 5.4, hy - 5.6], [hx + 6, hy - 6]], 1.8, BONECOL);
      held(g, ...hand, lean, (s) => {
        limb(s, [[0, 16], [-1.6, 4], [1.4, -8], [0, -20]], 4, INK);
        limb(s, [[0, 16], [-1.6, 4], [1.4, -8], [0, -20]], 2.3, '#a89878');
        for (const k of [-1, 1]) { limb(s, [[k * 2.4, -26], [k * 7.4, -29], [k * 7, -36]], 3.4, INK); limb(s, [[k * 2.4, -26], [k * 7.4, -29], [k * 7, -35.4]], 1.7, pale(BONECOL, 0.2)); }
        edged(s, [[-4, -27.6], [4, -27.6], [3, -21], [1.4, -15.6], [-1.4, -15.6], [-3, -21]], BONECOL, 1.2);
        for (const k of [-1.7, 1.7]) blob(s, k, -23.6, 1.2, 1.5, INK);
      });
      fire(g, tip[0] + 0.4, tip[1] - 6, 0.8 + out * 0.35, p.w * 1.6, VIOLET);
      if (cast) for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 6.283, r = 7 + out * 5; blob(g, tip[0] + Math.cos(a) * r, tip[1] - 8 + Math.sin(a) * r * 0.8, 1.7, 1.7, '#d9a2ff'); }
      lights.push([...tip, 13 + out * 9, RGB[3], 0.55]);
    } else { // the Ember Seer: eyes bound, a hoop of gold behind the head, a fire bowl on a tall staff
      const cloth = [ '#8d7d64', '#d6cdb8', '#5f6643'][house];
      if (!back) p.wings(0.72, 0.12);
      robe(g, p, anim, cloth, { wide: 10.5, trim: c, belt: GOLD });
      if (!back) { edged(g, [[nx - 2.6, ny + 3], [nx + 3.4, ny + 3], [4, -4.6], [0.6, -2.4], [-2.8, -4.6]], c); symbol(g, house, 0.9, -15, 8, markOn(house)); }
      if (back) p.wings(0.72, 0.12);
      edged(g, [[nx - 7.8, ny + 8], [nx - 6.4, ny + 1], [nx, ny - 1.8], [nx + 6.4, ny + 1], [nx + 7.6, ny + 7.4], [nx, ny + 4.6]], dark(cloth, 0.12));
      for (const [col, w] of [[INK, 4], [EMBER, 2.1]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(hx - 0.6, hy - 3, 11, 11.6, 0, 0, 7); g.stroke(); }
      for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; taper(g, hx - 0.6 + Math.cos(a) * 11.6, hy - 3 + Math.sin(a) * 12, hx - 0.6 + Math.cos(a) * 16, hy - 3 + Math.sin(a) * 16.4, 2.6, 0.7, EMBER); }
      edged(g, [[hx - 6, hy + 5], [hx - 6, hy - 3], [hx - 2.6, hy - 8.4], [hx + 2.6, hy - 8.4], [hx + 6, hy - 3], [hx + 6, hy + 5]], back ? cloth : pale(cloth, 0.3), 1.2);
      if (!back) {
        edged(g, [[hx - 2.6, hy - 4.4], [hx + 4.8, hy - 4.4], [hx + 4.6, hy + 2.6], [hx + 1.6, hy + 5], [hx - 1.6, hy + 3]], SKINS[house], 1);
        limb(g, [[hx - 3.4, hy - 1.4], [hx + 5.2, hy - 1.4]], 3, c); // the blindfold
        limb(g, [[hx + 0.4, hy + 2.6], [hx + 3.2, hy + 2.5]], 0.9, '#7d4a3a');
      }
      held(g, ...hand, lean, (s) => {
        shaft(s, 17, -26, GOLD, 2.2);
        edged(s, [[-6, -30], [6, -30], [3.6, -25], [-3.6, -25]], '#b18b52', 1.2);
        for (const k of [-1, 1]) limb(s, [[k * 5.6, -30], [k * 6.6, -34]], 1.6, GOLD);
      });
      fire(g, tip[0], tip[1] - 1, 1.15 + out * 0.4, p.w * 1.4);
      if (cast) for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 6.283, r = 8 + out * 5; blob(g, tip[0] + Math.cos(a) * r, tip[1] - 5 + Math.sin(a) * r * 0.8, 1.6, 1.6, EMBER); }
      lights.push([tip[0], tip[1] - 5, 14 + out * 9, RGB[1], 0.6]);
    }
    p.arm(-1, cast ? [nx + lerp(-9, 5, out), ny + lerp(-4, 9, out)] : [nx - 5, ny + 14], dead ? null : dark([ '#8d7d64', '#d6cdb8', '#5f6643'][house] ?? '#fff', 0.08));
    p.arm(1, hand, dead ? null : dark(['#8d7d64', '#d6cdb8', '#5f6643'][house] ?? '#fff', 0.2));
  },

  healer(g, house, back, anim, t, risen, lights) {
    const p = body(g, house, anim, t, { stride: STRIDES.healer, neck: [-33, -34, -31, -32][house] });
    if (anim === 'mend') p.neck[0] += 1.6;
    HEALERS[house](g, p, { c: colourOf(house), back, anim, t, out: reachOf(anim, p, t), lights });
  },
};

const HEALERS = [
  function surgeon(g, p, { c, back, anim, out, lights }) { // beaked mask, bloodied apron, half an apothecary on the back
    const [nx, ny] = p.neck, coat = '#4e4238';
    const pack = () => {
      const x = nx - (back ? 0 : 9), y = ny + 9;
      edged(g, [[x - 7, y - 11], [x + 6, y - 11], [x + 6.6, y + 8], [x - 6.4, y + 8]], '#8a6645', 1.3);
      limb(g, [[x - 6.6, y - 2], [x + 6.2, y - 2]], 1.4, INK);
      for (const [i, col] of ['#c9d0c4', '#a33b2c', '#7f9a62'].entries()) { limb(g, [[x - 4.4 + i * 4.2, y - 11.4], [x - 4.4 + i * 4.2, y - 15]], 4.4, INK); limb(g, [[x - 4.4 + i * 4.2, y - 11.6], [x - 4.4 + i * 4.2, y - 14.6]], 2.6, col); }
      limb(g, [[x - 8, y - 14.6 + 23], [x + 8, y - 14.6 + 23]], 6.4, INK); limb(g, [[x - 7.6, y + 8.4], [x + 7.6, y + 8.4]], 4.4, '#e9dfc8'); // blanket roll
      if (back) { limb(g, [[x, y - 0.6], [x, y + 5.6]], 2.6, '#c22420'); limb(g, [[x - 3, y + 2.5], [x + 3, y + 2.5]], 2.6, '#c22420'); }
    };
    if (!back) pack();
    p.leg(2, '#3f372f', '#33291f');
    p.leg(0, '#574b3f', '#43362a');
    p.coat(coat, -5, '#b69767');
    if (!back) {
      edged(g, [[nx - 4, ny + 3.6], [nx + 4.4, ny + 3.6], [5.4, p.hip[1]], [6, -5.6], [-3.6, -5], [-4, p.hip[1]]], '#efe7d4', 1.2);
      for (const [x, y, r] of [[2.6, -13, 1.8], [0, -9.4, 1.4], [4, -8.6, 1.1]]) blob(g, x, y, r, r * 1.2, '#9c2620');
      limb(g, [[nx + 0.4, ny + 6], [nx + 0.2, ny + 12.6]], 2.7, '#c22420'); limb(g, [[nx - 2.9, ny + 9.2], [nx + 3.5, ny + 9.2]], 2.7, '#c22420');
    } edged(g, [[nx - 7, ny + 5], [nx - 5, ny - 0.4], [nx + 5, ny - 0.4], [nx + 7, ny + 5], [nx, ny + 3]], c);
    const [hx, hy] = [nx + (back ? 0 : 0.4), ny - 5];
    blob(g, hx, hy, 6.4, 7.2, INK); blob(g, hx, hy, 5.2, 6, coat);
    if (!back) { // the beak
      edged(g, [[hx - 1.4, hy - 3.6], [hx + 4, hy - 4], [hx + 9.4, hy - 0.4], [hx + 15, hy + 6], [hx + 7, hy + 4.6], [hx + 1, hy + 5], [hx - 1.6, hy + 2]], '#d9cba8', 1.2);
      fill(g, [[hx + 4, hy + 1.6], [hx + 15, hy + 6], [hx + 7, hy + 4.6], [hx + 1, hy + 5]], '#8d7d5f');
      blob(g, hx + 3, hy - 0.8, 2.5, 2.5, INK); blob(g, hx + 3, hy - 0.8, 1.4, 1.4, '#ffd27a');
    }
    edged(g, [[hx - 6, hy - 4], [hx - 5, hy - 9.4], [hx + 0.6, hy - 11], [hx + 5.4, hy - 8], [hx + 6, hy - 3.8]], c, 1.2); // a close cap
    const hand = out ? [nx + 9 + out * 5, ny + 7] : [nx + 8, ny + 15 + p.w * 0.6];
    if (back) pack();
    if (out) { // a steaming draught, held out
      held(g, ...hand, 0.35, (s) => { edged(s, [[-1.6, -10], [1.6, -10], [1.8, -7], [4.4, -3], [3.6, 1], [-3.6, 1], [-4.4, -3], [-1.8, -7]], '#ffcf7a', 1.2); fill(s, [[-1.4, -8], [0, -8], [-0.6, 0], [-3, 0], [-3.4, -3]], '#fff4d4'); });
      lights.push([hand[0] + 1, hand[1] - 4, 11 + out * 4, RGB[0], 0.7]);
    } else held(g, ...hand, 2.2, (s) => { shaft(s, 4, -2, '#5a4433'); edged(s, [[-1.6, -2], [2.6, -2], [3, -14], [-1.6, -15]], STEEL, 1); for (let i = 0; i < 4; i++) limb(s, [[3, -4 - i * 2.6], [4.4, -5 - i * 2.6]], 1, INK); }); // bone saw
    p.arm(-1, out ? [nx + 5, ny + 11] : [nx - 5, ny + 15], coat, '#8a4a38');
    p.arm(1, hand, dark(coat, 0.1), '#8a4a38');
  },
  function sister(g, p, { c, back, anim, t, out, lights }) { // a wreath of lit candles over a white veil
    const [nx, ny] = p.neck, [hx, hy] = [nx + (back ? 0 : 0.6), ny - 5.2];
    if (!back) p.wings(0.56, 0.2);
    shoes(g, p, '#6d5a48');
    robe(g, p, anim, c, { wide: 10, trim: '#e8e0cc' });
    edged(g, [[nx - 3.4, ny + 3], [nx + 4, ny + 3], [5, -3.4], [-3.6, -3.4]], WAX, 1); // scapular
    if (back) p.wings(0.56, 0.2);
    const veil = [[hx - 6.4, hy - 3], [hx - 3, hy - 8.6], [hx + 3, hy - 8.6], [hx + 6.4, hy - 2], [hx + 7, hy + 6], [hx + 9, hy + 13], [hx + 2, hy + 10.4], [hx - 5, hy + 11.4], [hx - 11 - (anim === 'walk' ? 3 + p.w : 0), hy + 15], [hx - 7.4, hy + 5]];
    edged(g, veil, WAX, 1.3);
    fill(g, [[hx + 3, hy - 8.6], [hx + 6.4, hy - 2], [hx + 7, hy + 6], [hx + 9, hy + 13], [hx + 3.6, hy + 10.6], [hx + 4, hy + 2]], '#a9a08c');
    if (!back) {
      edged(g, [[hx - 2.6, hy - 4], [hx + 4.4, hy - 4], [hx + 4.4, hy + 2], [hx + 1.8, hy + 4.8], [hx - 1.4, hy + 3]], SKINS[1], 1);
      for (const x of [0, 3.2]) limb(g, [[hx + x - 0.7, hy - 0.6], [hx + x + 0.9, hy - 0.5]], 1.2, INK); // eyes lowered
      limb(g, [[hx + 0.8, hy + 2.8], [hx + 2.8, hy + 2.7]], 0.9, '#8a4c40');
    }
    limb(g, [[hx - 7, hy - 5.4], [hx, hy - 7.2], [hx + 7, hy - 5]], 4.6, INK);
    limb(g, [[hx - 6.8, hy - 5.5], [hx, hy - 7.3], [hx + 6.8, hy - 5.1]], 2.6, GOLD);
    for (const [i, x] of [-6.4, -2.2, 2.2, 6.4].entries()) { const h = [3.4, 5.6, 5, 3][i], y = hy - 6.6 + Math.abs(x) * 0.15; limb(g, [[hx + x, y], [hx + x, y - h]], 4, INK); limb(g, [[hx + x, y], [hx + x, y - h]], 2.4, WAX); fire(g, hx + x, y - h - 2, 0.42, Math.sin(t * 6.283 + i) * 1.4); }
    const hand = out ? [nx + 10 + out * 4, ny + 4 - out * 2] : [nx + 11, ny + 14 + p.w * 0.4];
    limb(g, [[hand[0], hand[1] + 2], [hand[0], hand[1] - 9]], 6.6, INK); limb(g, [[hand[0], hand[1] + 2], [hand[0], hand[1] - 9]], 4.4, WAX);
    limb(g, [[hand[0] - 1.6, hand[1] - 8], [hand[0] - 1.6, hand[1] - 3]], 1.2, '#ffffff');
    fire(g, hand[0], hand[1] - 11, 0.8 + out * 0.35, p.w);
    lights.push([hx, hy - 13, 12, RGB[1], 0.4], [hand[0], hand[1] - 14, 10 + out * 9, RGB[1], 0.4 + out * 0.3]);
    p.arm(-1, [hand[0] - 5, hand[1] + (out ? 5 : 2)], c);
    p.arm(1, hand, dark(c, 0.25));
  },
  function witch(g, p, { c, back, anim, t, out, lights }) { // the Moss Witch: under a fly agaric as broad as she is
    p.neck[0] += 2.6;
    const [nx, ny] = p.neck, [hx, hy] = [nx + (back ? 0 : 1), ny - 4.4], green = '#66703a';
    shoes(g, p, SKINS[2]);
    robe(g, p, anim, '#57482f', { wide: 11.5, rag: 4.4, top: 6 });
    // a cloak of living moss, heavy at the back
    const w = anim === 'walk' ? p.w * 1.4 : 0;
    edged(g, [[nx + 6, ny + 1], [nx + 6.6, ny + 9], [nx + 2, ny + 6.6], [back ? 6 : -1, -11], [back ? 2 : -4, -6 + w], [-7, -9], [-11 - w, -3], [-13, -11], [-12, ny + 14], [nx - 9, ny + 3], [nx - 2, ny - 2]], green, 1.3);
    for (const [x, y, r] of [[-9, -20, 3.4], [-6, -13, 3], [-10, -9, 2.8], [-4, -24, 2.6]]) { blob(g, x, y, r, r * 0.7, pale(green, 0.22)); blob(g, x + 1, y + 1.4, r * 0.8, r * 0.5, dark(green, 0.4)); }
    for (const [x, y] of [[-12, -17], [-9.6, -24]]) { limb(g, [[x + 2, y + 4], [x, y]], 2.4, WAX); edged(g, [[x - 4, y + 0.6], [x - 1, y - 3.4], [x + 3.4, y]], '#c98a4a', 1); }
    if (back) blob(g, hx, hy, 5, 6, '#7a6a3a');
    else {
      ear(g, hx - 3, hy + 1, -1, 1.15); ear(g, hx + 4, hy + 1, 1, 1.05);
      for (const [x, l] of [[-4, 10], [-2, 13], [4.6, 9]]) { limb(g, [[hx + x, hy], [hx + x - 1.4, hy + l]], 3.2, INK); limb(g, [[hx + x, hy], [hx + x - 1.4, hy + l - 0.6]], 1.7, '#a9a468'); }
      edged(g, [[hx - 2.8, hy - 4], [hx + 4.4, hy - 4], [hx + 4.8, hy + 1.6], [hx + 2, hy + 5.2], [hx - 1.6, hy + 3.4]], SKINS[2], 1);
      for (const x of [0, 3.2]) { blob(g, hx + x, hy - 0.2, 1.1, 1.1, INK); }
      limb(g, [[hx + 0.6, hy + 2.9], [hx + 3, hy + 2.6]], 0.9, '#5d3426');
    }
    const cap = [[hx - 17, hy + 1.6], [hx - 13.4, hy - 6.6], [hx - 7, hy - 12], [hx - 2, hy - 17.4], [hx + 2.4, hy - 16], [hx + 9, hy - 10], [hx + 14.6, hy - 1.6], [hx + 10.4, hy - 3.6], [hx + 7, hy - 0.8], [hx + 2, hy - 3.4], [hx - 4, hy - 2], [hx - 8, hy - 3.6], [hx - 11.6, hy + 0.6]];
    edged(g, cap, dark(c, 0.16), 1.4);
    fill(g, [[hx + 2.4, hy - 16], [hx + 9, hy - 10], [hx + 14.6, hy - 1.6], [hx + 10.4, hy - 3.6], [hx + 7, hy - 0.8], [hx + 5, hy - 9]], dark(c, 0.48));
    for (const [x, y, r] of [[-9, -6, 1.5], [-3.4, -11, 1.7], [3.4, -8, 1.3], [8.4, -6, 1.1], [-4, -5.4, 1]]) blob(g, hx + x, hy + y, r * 1.2, r * 0.9, '#d9cba6');
    const hand = out ? [nx + 9 + out * 4, ny + 6 - out * 2] : [nx + 9, ny + 13 + p.w * 0.6];
    held(g, ...hand, out ? 0.2 : 0.08, (s) => {
      for (const [w2, col] of [[4.4, INK], [2.6, '#8a7048']]) { limb(s, [[0, 15], [1.4, 4], [-1.4, -8], [1, -17], [7, -21], [10, -17]], w2, col); limb(s, [[-0.6, -13], [-5, -19]], w2 * 0.8, col); }
      limb(s, [[10, -17], [10, -12]], 1, INK);
      edged(s, [[7.4, -11], [9, -13], [11, -13], [12.8, -11], [13.6, -6], [10, -3], [6.4, -6]], '#dbe777', 1.2); // a gourd of marsh light
    });
    lights.push([hand[0] + 10, hand[1] - 7, 11 + out * 9, RGB[2], 0.5 + out * 0.3]);
    if (out) for (let i = 0; i < 4; i++) { const k = (t + i / 4) % 1; blob(g, hand[0] + 10 + Math.sin(i * 2.4 + t * 6) * 6, hand[1] - 10 - k * 16, 1.5 * (1 - k) + 0.5, 1.5 * (1 - k) + 0.5, '#e9f08e'); }
    p.arm(-1, out ? [nx + 5, ny + 11] : [nx - 3, ny + 13], '#57482f');
    p.arm(1, hand, '#4a3d28');
  },
  function gravewright(g, p, { c, back, anim, t, out, lights }) { // undertaker's hat, a coffin on the back and a spade
    p.neck[0] += 3.4;
    const [nx, ny] = p.neck, [hx, hy] = [nx + (back ? 0 : 1.6), ny - 4.6];
    const coffin = () => {
      g.save();
      g.translate(back ? nx - 1 : nx - 9, ny + 8);
      g.rotate(back ? 0.1 : -0.2);
      const pts = [[-4.6, -19], [4.6, -19], [8.4, -9], [5, 17], [-5, 17], [-8.4, -9]];
      edged(g, pts, '#7a604c', 1.5);
      fill(g, [[1, -19], [4.6, -19], [8.4, -9], [5, 17], [1, 17]], '#54413a');
      path(g, pts.map(([x, y]) => [x * 0.7, y * 0.84]));
      g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke();
      limb(g, [[0, -12], [0, 3]], 2.2, BONECOL); limb(g, [[-3.6, -7.6], [3.6, -7.6]], 2.2, BONECOL);
      g.restore();
    };
    if (!back) coffin();
    p.leg(2); p.leg(0);
    robe(g, p, anim, '#3f3a48', { wide: 7.6, rag: 3.6, hem: 6, belt: BONECOL });
    if (!back) { limb(g, [[nx - 5, ny + 3], [4.6, p.hip[1] - 4]], 3.6, INK); limb(g, [[nx - 5, ny + 3], [4.6, p.hip[1] - 4]], 1.9, c); }
    edged(g, [[nx - 7, ny + 5], [nx - 5, ny], [nx + 5, ny], [nx + 7, ny + 5], [nx + 2, ny + 3.4], [nx - 1, ny + 6]], c);
    if (back) coffin();
    skull(g, hx, hy + 0.6, 1.08, back);
    edged(g, [[hx - 5, hy - 4], [hx - 5.8, hy - 17], [hx + 5, hy - 18], [hx + 5.4, hy - 4.6]], '#37313f', 1.3);
    fill(g, [[hx - 4.4, hy - 5], [hx - 5, hy - 16.4], [hx - 2.6, hy - 16.6], [hx - 2.4, hy - 5]], '#6a6178');
    limb(g, [[hx - 5, hy - 6.8], [hx + 5.2, hy - 7.4]], 2.8, c);
    limb(g, [[hx - 9.4, hy - 3.4], [hx + 9.8, hy - 4.4]], 4.6, INK); limb(g, [[hx - 9, hy - 3.5], [hx + 9.4, hy - 4.5]], 2.4, '#4a4255');
    const hand = [nx + 8.6, ny + 14 + p.w * 0.4], light = out ? [nx + 13 + out * 3, ny + 3 - out * 2] : [nx - 3, ny + 16];
    held(g, ...(out ? [nx - 1, ny + 14] : hand), out ? -0.3 : 0.12, (s) => { // the spade, blade up
      shaft(s, 16, -20, '#7a644c', 2.2);
      edged(s, [[-4.6, -19], [4.6, -19], [5, -28], [0, -33.6], [-5, -28]], '#8b8794', 1.2);
      limb(s, [[0, -20], [0, -29]], 1.2, '#cfcad8');
    });
    if (out) { // a jar with somebody in it
      edged(g, [[light[0] - 4, light[1] - 9], [light[0] + 4, light[1] - 9], [light[0] + 5, light[1] - 1], [light[0] - 5, light[1] - 1]], '#5a3486', 1.2);
      fire(g, light[0], light[1] - 3, 0.7 + out * 0.2, Math.sin(t * 6.283) * 1.5, VIOLET);
      lights.push([light[0], light[1] - 6, 12 + out * 7, RGB[3], 0.75]);
      p.arm(-1, [nx - 1, ny + 14]);
      p.arm(1, light);
    } else { p.arm(-1, light); p.arm(1, hand); }
  },
];
