import { EMPIRES, INK, blob, busy, dark, fill, glow, limb, mix, outline, pale, path, sprite } from './art.js';
import { HERO_BOX, HERO_STRIDE, hero, heroGlow } from './art-heroes.js';
import { HEADS, paintCaptain } from './art-portraits.js';
import { colourOf, BONECOL, SKINS, STRIDES, boxOf, ear, foot, skull, soldier, wing } from './art-soldiers.js';

// Frames per loop and how long one loop lasts. Figures are drawn facing right and mirrored for left.
export const ANIMS = {
  idle: { frames: 4, ms: 2400 },
  walk: { frames: 10 }, // driven by distance, see STRIDE
  chop: { frames: 12, ms: 1150 },
  mine: { frames: 12, ms: 1250 },
  farm: { frames: 12, ms: 1700 },
  hammer: { frames: 10, ms: 620 },
  pick: { frames: 10, ms: 1500 },
  carve: { frames: 10, ms: 900 },
  strike: { frames: 10 }, // starts at the moment a blow lands and lasts until the next
  mend: { frames: 10, ms: 1500 }, // a healer at work
  down: { frames: 4, ms: 3000 }, // a fallen hero
};

// Ground covered in one full cycle of steps. A planted foot travels back a quarter of this each way, so it never slides.
export const STRIDE = { villager: 40, hero: HERO_STRIDE, ...STRIDES };

const smooth = (t) => t * t * (3 - 2 * t);
// 1 is fully raised, 0 is the moment of impact and after.
const swing = (t) => (t < 0.5 ? smooth(t / 0.5) : t < 0.63 ? 1 - ((t - 0.5) / 0.13) ** 2 : 0);

const IRON = '#aab0b4';
const HAFT = '#96714a';

// Handle runs up from the grip; angle 0 is upright, positive leans forward.
function tool(g, kind, x, y, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const haft = (from, to) => {
    limb(g, [[0, from], [0, to]], 3.4, INK);
    limb(g, [[0, from], [0, to]], 2, HAFT);
  };
  const metal = (pts) => {
    fill(g, pts, IRON);
    path(g, pts);
    g.strokeStyle = INK;
    g.lineWidth = 1;
    g.stroke();
  };
  if (kind === 'chop') {
    haft(6, -14);
    metal([[-1.5, -15], [2, -15.5], [8, -18], [9, -12], [8, -7.5], [2, -10], [-1.5, -10]]);
  } else if (kind === 'mine') {
    haft(6, -14);
    metal([[-9, -10], [-4, -14.5], [1, -15.5], [6, -14], [11.5, -8.5], [5, -11.5], [1, -12], [-3, -11.5]]);
  } else if (kind === 'farm') {
    haft(9, -17);
    metal([[-1, -18], [2, -18], [8.5, -15], [7.5, -9.5], [5, -14], [-1, -15]]);
  } else if (kind === 'carve') {
    haft(3, -3);
    metal([[-1.8, -3], [2, -3], [2.2, -10], [-1.4, -14]]);
  } else if (kind === 'hammer') {
    haft(3, -9);
    metal([[-4, -13], [5.5, -13], [5.5, -7.5], [-4, -7.5]]);
  }
  g.restore();
}

function chips(g, t, x, y, colour) {
  if (t < 0.6 || t > 0.95) return;
  const k = (t - 0.6) / 0.35;
  for (let i = 0; i < 6; i++) {
    const a = -2.7 + i * 0.42;
    const r = 5 + k * (9 + (i % 3) * 4);
    g.fillStyle = i % 2 ? colour : pale(colour, 0.4);
    g.globalAlpha = 1 - k * 0.7;
    g.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r + k * k * 11, 2.2, 1.8);
  }
  g.globalAlpha = 1;
}

const HITS = { chop: [19, -17, '#e0b276'], mine: [18, -10, '#e6eef4'], farm: [20, -4, '#5c4837'], hammer: [17, -16, '#e0b276'] };

const CLOTH = [['#75624d', '#66686a', '#7d7050'], ['#b5ad9d', '#a39f98', '#c2b79f'], ['#6b6a45', '#73593f', '#5b6549'], ['#5b5163', '#4f4a55', '#6a5a62']];
function villager(g, empire, view, anim, t, look) {
  const dead = empire === 3, skin = SKINS[empire];
  const back = view === 'back';
  const hood = mix(empire === 0 ? '#ddd1b2' : EMPIRES[empire].colour, '#584c40', [0.04, 0.2, 0.34][look]);
  const cloth = CLOTH[empire][look];
  const w = Math.sin(t * 6.283);
  let bob = 0, lean = 0, step = [2.6, 0, -2.6, 0], hands, held = null, angle = 0;
  const s = swing(t);

  if (anim === 'walk') {
    bob = Math.abs(w) * 1.7;
    lean = 2.8;
    step = [...foot(t, STRIDE.villager / 4, 4), ...foot(t + 0.5, STRIDE.villager / 4, 4)];
    hands = [[2 - step[0] * 0.6, -15 - Math.abs(w)], [2 + step[0] * 0.6, -15 - Math.abs(w)]];
  } else if (anim === 'chop' || anim === 'mine') {
    lean = 3.6 - s * 5;
    bob = anim === 'mine' ? s * 1.5 - 1.5 : 0;
    step = [5, 0, -4.6, 0];
    const h = anim === 'mine' ? 2 - s * 2.1 : 1.8 - s * 1.75;
    const p = [lean + 1 + Math.sin(h) * 9.5, -24 - Math.cos(h) * 9.5];
    hands = [p, [p[0] - 2, p[1] + 1.5]];
    held = anim;
    angle = anim === 'mine' ? 2.05 - s * 2.95 : 1.65 - s * 2.6;
  } else if (anim === 'farm') {
    lean = 5.5 - s * 2.6;
    step = [4.4, 0, -4.2, 0];
    const p = [lean + 5 + s * 1, -15 - s * 6];
    hands = [p, [p[0] - 5, p[1] + 1]];
    held = 'farm';
    angle = 2.15 - s * 1.35;
  } else if (anim === 'hammer') {
    lean = 2.5 - s;
    step = [3.6, 0, -3.6, 0];
    hands = [[lean + 8 - s * 3, -19 - s * 9], [lean + 7, -14]];
    held = 'hammer';
    angle = 1.6 - s * 1.9;
  } else if (anim === 'carve') {
    lean = 5.5;
    bob = -2;
    step = [5, 0, -4.4, 0];
    hands = [[lean + 6 - s * 2, -13 - s * 7], [lean + 6, -10]];
    held = 'carve';
    angle = 2.3 - s * 1.5;
  } else if (anim === 'pick') {
    const r = (1 - Math.cos(t * 6.283)) / 2;
    lean = 3 + r * 2.6;
    step = [3.6, 0, -3.2, 0];
    hands = [[lean + 3 + r * 7, -16 - r * 3 + w * 1.5], [lean + 4, -11.5]];
  } else {
    bob = w * 0.45;
    hands = [[4.2, -13 + bob], [-3.6, -13 + bob]];
  }

  const hip = [0, -11 - bob], neck = [lean, -27.5 - bob];
  const leg = (x, lift, c) => {
    if (dead) c = x < 0 ? '#8b8068' : BONECOL;
    const foot = [x, -1 - lift];
    const knee = [(hip[0] + foot[0]) / 2 + 1.1, (hip[1] + foot[1]) / 2];
    limb(g, [[hip[0] + Math.sign(x) * 1.4, hip[1]], knee, foot], dead ? 3.8 : 5.2, INK);
    limb(g, [[hip[0] + Math.sign(x) * 1.4, hip[1]], knee, foot], dead ? 2 : 3.5, c);
    limb(g, [foot, [foot[0] + 2.4, foot[1] + 0.4]], 4.2, INK);
    limb(g, [foot, [foot[0] + 2.2, foot[1] + 0.2]], 2.6, '#40342a');
  };
  const arm = (hand, side, c) => {
    const a = [neck[0] + side * 3.6, neck[1] + 3];
    const elbow = [(a[0] + hand[0]) / 2 - 1.4, (a[1] + hand[1]) / 2 + 2];
    if (dead) c = side < 0 ? BONECOL : '#94886e';
    limb(g, [a, elbow, hand], dead ? 3.8 : 5.2, INK);
    limb(g, [a, elbow, hand], dead ? 2 : 3.5, c);
    blob(g, hand[0], hand[1], 2.5, 2.5, INK);
    blob(g, hand[0], hand[1], 1.7, 1.7, skin);
  };
  const basket = () => {
    const [x, y] = [hands[1][0] + 1, hands[1][1] + 2];
    fill(g, [[x - 6, y - 3], [x + 6, y - 3], [x + 4.4, y + 4], [x - 4.4, y + 4]], '#b08a55');
    for (let i = 0; i < 6; i++) blob(g, x - 4.6 + i * 1.8, y - 3.6 - (i % 2), 1.7, 1.6, i % 2 ? '#e0702c' : '#f0923c');
    outline(g, [[x - 6, y - 3], [x + 6, y - 3], [x + 4.4, y + 4], [x - 4.4, y + 4]], () => 0.5, 0.9);
  };

  // small, singed wings, folded out of the way of the work
  const wings = () => {
    if (empire !== 1) return;
    wing(g, neck[0] + 1, neck[1] + 6, 1, 0.5, 0.42, '#8d8883');
    wing(g, neck[0] - 3, neck[1] + 6, -1, 0.6, 0.42 + w * 0.03);
  };
  if (!back) wings();
  leg(step[2], step[3], dark(cloth, 0.55));
  leg(step[0], step[1], dark(cloth, 0.38));
  if (back) {
    arm(hands[0], 1, dark(cloth, 0.25));
    if (held) tool(g, held, ...hands[0], angle);
    if (anim === 'pick') basket();
  }
  arm(hands[1], -1, dark(cloth, 0.35));

  // tunic: a ragged bell, belted
  const hem = (dead ? -8.6 : -6.5) - bob * 0.6;
  const body = [
    [neck[0] - 5.4, neck[1] + 2], [neck[0] + 5.2, neck[1] + 2], [5.6, hip[1] - 2], [7.4, hem], [4.6, hem + 1.6], [2.6, hem - 0.4],
    [0, hem + 1.8], [-2.8, hem], [-5, hem + 1.5], [-7, hem - 0.4], [-5.2, hip[1] - 2],
  ];
  fill(g, body, cloth);
  fill(g, [[neck[0] + 1.6, neck[1] + 2], [neck[0] + 5.2, neck[1] + 2], [5.6, hip[1] - 2], [7.4, hem], [4.6, hem + 1.6], [2.6, hem - 0.4]], dark(cloth, 0.38));
  path(g, body);
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.stroke();
  if (dead) for (let i = 0; i < 3; i++) limb(g, [[neck[0] - 3.4, neck[1] + 8 + i * 3], [neck[0] + 0.6, neck[1] + 9.4 + i * 3], [neck[0] + 4, neck[1] + 7.6 + i * 3]], 1.4, BONECOL);
  limb(g, [[-3, hip[1] + 1], [-3.8, hem]], 0.8, INK);
  limb(g, [[1, hip[1] + 1], [1.2, hem]], 0.8, INK);
  limb(g, [[-5.4, hip[1] - 1.6], [5.8, hip[1] - 1.6]], 2.4, INK);
  limb(g, [[-5, hip[1] - 1.6], [5.4, hip[1] - 1.6]], 1, '#b69767');

  // hood and mantle in the empire's colour: the first thing you read at any zoom
  const [hx, hy] = [neck[0] + (back ? 0.3 : 0.8), neck[1] - 5.2];
  const mantle = [[neck[0] - 9, neck[1] + 11], [neck[0] - 6.6, neck[1] + 0.6], [neck[0], neck[1] - 3], [neck[0] + 6.4, neck[1] + 0.6], [neck[0] + 7.8, neck[1] + 6.4], [neck[0] + 3.4, neck[1] + 5], [neck[0] + 0.4, neck[1] + 8.4], [neck[0] - 4, neck[1] + 7.4], [neck[0] - 5.6, neck[1] + 12.4]];
  fill(g, mantle, hood);
  fill(g, [mantle[2], mantle[3], mantle[4], mantle[5], mantle[6]], dark(hood, 0.32));
  path(g, mantle);
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.stroke();
  const cowl = () => {
    g.beginPath();
    g.moveTo(hx - 4.4, hy + 5);
    g.bezierCurveTo(hx - 6.6, hy, hx - 6, hy - 6, hx - 4.6, hy - 8.6); // the peak droops backwards
    g.bezierCurveTo(hx + 2, hy - 8, hx + 6.4, hy - 3, hx + 4.4, hy + 5);
    g.closePath();
  };
  if (dead) { // the hood rotted away long ago; a rag keeps the skull on
    skull(g, hx + 0.4, hy - 0.6, 1.12, back);
    limb(g, [[hx - 5, hy - 3.6], [hx, hy - 5], [hx + 5.6, hy - 3.8]], 4.6, INK);
    limb(g, [[hx - 4.8, hy - 3.7], [hx, hy - 5.1], [hx + 5.4, hy - 3.9]], 2.8, hood);
    limb(g, [[hx - 4.6, hy - 3.4], [hx - 9.4, hy + 0.6 + w * 0.5]], 3.8, INK);
    limb(g, [[hx - 4.6, hy - 3.4], [hx - 9, hy + 0.4 + w * 0.5]], 2, hood);
  } else {
    if (empire === 2) {
      ear(g, hx - 3.6, hy + 0.6, -1, 1.04);
      ear(g, hx + 3.4, hy + 0.6, 1, 1.04);
    }
    cowl();
    g.fillStyle = hood;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = dark(hood, 0.32);
    g.fillRect(hx + (back ? 1.4 : 3.8), hy - 11, 9, 20);
    g.restore();
    cowl();
    g.lineWidth = 1.1;
    g.stroke();
    if (back) {
      limb(g, [[hx - 1.4, hy - 8], [hx - 0.4, hy + 4]], 0.8, INK);
      wings();
    }
    else {
      blob(g, hx + 1.5, hy + 0.6, 3.3, 4.5, INK, 0.08); // the face stays in the hood's shadow
      fill(g, [[hx + 0.1, hy + 1.6], [hx + 4.2, hy + 1.2], [hx + 3.6, hy + 3.6], [hx + 2, hy + 4.6], [hx + 0.6, hy + 3.4]], dark(skin, 0.12));
    }
  }

  if (!back) {
    if (anim === 'pick') basket();
    if (held) tool(g, held, ...hands[0], angle);
    arm(hands[0], 1, dark(cloth, 0.12));
  }
}

// Every figure that has been asked for but is not painted yet borrows the last one of its kind, so a battle never stalls.
const last = new Map();
export function unitSprite(type, house, scale, view, anim, frame, look = 0) {
  const { frames } = ANIMS[anim];
  const t = frame / frames;
  const who = `${type}${look}/${house}`;
  const name = `${who}/${view}/${anim}${frame}`;
  if (last.has(who) && busy(name, scale)) return last.get(who);
  const s = sprite(name, scale, () => {
    if (type === 'hero') return { box: HERO_BOX, line: 1.5, rim: 0.5, halo: [colourOf(house), 1.8], paint: (g) => hero(g, house, view, anim, t), over: (g) => heroGlow(g, house, view, anim) };
    if (type !== 'villager') {
      let lights;
      return {
        box: boxOf(type), line: 1.2, rim: 0.42, halo: [colourOf(house), 1.4],
        paint: (g) => soldier(g, type, house, view, anim, t, look === 1, lights = []),
        over: (g) => { for (const l of lights) glow(g, ...l); },
      };
    }
    return {
      box: [-34, -60, 42, 9], line: 1.1, rim: 0.35, halo: [colourOf(house), 0.9],
      paint: (g) => villager(g, house, view, anim, t, look),
      over: HITS[anim] && ((g) => chips(g, t, ...HITS[anim])),
    };
  });
  last.set(who, s);
  return s;
}

// Head and shoulders for the selection panel, on a 100 x 100 field. `s` is one of the sprites above, painted large.
const CLOSE = { villager: [1, -28, 15], foot: [2, -33, 19], mage: [3, -42, 25], healer: [2, -38, 23], cavalry: [6, -50, 27], bloodrider: [10, -54, 32], ram: [4, -34, 46],
  arbalest: [2, -32, 21], seraph: [4, -52, 27], wolf: [16, -32, 23], wraith: [4, -52, 24], stonekin: [0, -41, 28], crowfolk: [5, -36, 19], tuskrider: [4, -48, 38], catapult: [-6, -36, 58] };
export function bust(g, type, house) {
  if (type === 'hero') {
    const [x, y, half] = HEADS[house];
    g.scale(50 / half, 50 / half);
    g.translate(half - x, half - y);
    return paintCaptain(g, house);
  }
  const [x, y, half] = CLOSE[type] ?? CLOSE.foot;
  const s = unitSprite(type, house, 4, 'front', 'idle', 0);
  g.scale(50 / half, 50 / half);
  g.translate(half - x, half - y);
  g.imageSmoothingQuality = 'high';
  g.drawImage(s.img, s.l, s.t, s.w, s.h);
}
