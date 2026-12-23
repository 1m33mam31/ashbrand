import { EMPIRES, INK, blob, dark, fill, hatch, ink, limb, mix, outline, pale, path, sprite, symbol, taper, markOn } from './art.js';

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
};

// Ground covered in one full cycle of steps. A planted foot travels back a quarter of this each way, so it never slides.
export const STRIDE = { villager: 40, hero: 62 };
function foot(t, reach, lift) {
  t = ((t % 1) + 1) % 1;
  if (t < 0.5) return [reach * (1 - 4 * t), 0];
  const u = (t - 0.5) * 2;
  return [-reach * Math.cos(Math.PI * u), Math.sin(Math.PI * u) * lift];
}

const smooth = (t) => t * t * (3 - 2 * t);
// 1 is fully raised, 0 is the moment of impact and after.
const swing = (t) => (t < 0.5 ? smooth(t / 0.5) : t < 0.63 ? 1 - ((t - 0.5) / 0.13) ** 2 : 0);

const IRON = '#aab0b4';
const HAFT = '#96714a';
const SKIN = '#d3a884';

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

function villager(g, empire, view, anim, t, look) {
  const back = view === 'back';
  const hood = mix(empire === 0 ? '#ddd1b2' : EMPIRES[empire].colour, '#584c40', [0.04, 0.2, 0.34][look]);
  const cloth = ['#75624d', '#66686a', '#7d7050'][look];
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
    const foot = [x, -1 - lift];
    const knee = [(hip[0] + foot[0]) / 2 + 1.1, (hip[1] + foot[1]) / 2];
    limb(g, [[hip[0] + Math.sign(x) * 1.4, hip[1]], knee, foot], 5.2, INK);
    limb(g, [[hip[0] + Math.sign(x) * 1.4, hip[1]], knee, foot], 3.5, c);
    limb(g, [foot, [foot[0] + 2.4, foot[1] + 0.4]], 4.2, INK);
    limb(g, [foot, [foot[0] + 2.2, foot[1] + 0.2]], 2.6, '#40342a');
  };
  const arm = (hand, side, c) => {
    const a = [neck[0] + side * 3.6, neck[1] + 3];
    const elbow = [(a[0] + hand[0]) / 2 - 1.4, (a[1] + hand[1]) / 2 + 2];
    limb(g, [a, elbow, hand], 5.2, INK);
    limb(g, [a, elbow, hand], 3.5, c);
    blob(g, hand[0], hand[1], 2.5, 2.5, INK);
    blob(g, hand[0], hand[1], 1.7, 1.7, SKIN);
  };
  const basket = () => {
    const [x, y] = [hands[1][0] + 1, hands[1][1] + 2];
    fill(g, [[x - 6, y - 3], [x + 6, y - 3], [x + 4.4, y + 4], [x - 4.4, y + 4]], '#b08a55');
    for (let i = 0; i < 6; i++) blob(g, x - 4.6 + i * 1.8, y - 3.6 - (i % 2), 1.7, 1.6, i % 2 ? '#e0702c' : '#f0923c');
    outline(g, [[x - 6, y - 3], [x + 6, y - 3], [x + 4.4, y + 4], [x - 4.4, y + 4]], () => 0.5, 0.9);
  };

  leg(step[2], step[3], dark(cloth, 0.55));
  leg(step[0], step[1], dark(cloth, 0.38));
  if (back) {
    arm(hands[0], 1, dark(cloth, 0.25));
    if (held) tool(g, held, ...hands[0], angle);
    if (anim === 'pick') basket();
  }
  arm(hands[1], -1, dark(cloth, 0.35));

  // tunic: a ragged bell, belted
  const hem = -6.5 - bob * 0.6;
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
  if (back) limb(g, [[hx - 1.4, hy - 8], [hx - 0.4, hy + 4]], 0.8, INK);
  else {
    blob(g, hx + 1.5, hy + 0.6, 3.3, 4.5, INK, 0.08); // the face stays in the hood's shadow
    fill(g, [[hx + 0.1, hy + 1.6], [hx + 4.2, hy + 1.2], [hx + 3.6, hy + 3.6], [hx + 2, hy + 4.6], [hx + 0.6, hy + 3.4]], dark(SKIN, 0.12));
  }

  if (!back) {
    if (anim === 'pick') basket();
    if (held) tool(g, held, ...hands[0], angle);
    arm(hands[0], 1, dark(cloth, 0.12));
  }
}

// The hero's blade: a slab as long as a man, ember still alive in the cracks.
function brand(g, x, y, angle, size = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(size, size);
  const blade = [[-5.4, 0], [5.4, 0], [6, 44], [4.6, 49], [5.4, 54], [-1, 62], [-5.8, 53]];
  fill(g, blade, '#8f9398');
  fill(g, [[-5.4, 0], [-1.6, 0], [-1.8, 60], [-5.8, 53]], '#ccd0d0');
  fill(g, [[2.6, 0], [5.4, 0], [6, 44], [4.6, 49], [5.4, 54], [2.4, 57.5]], '#575b62');
  limb(g, [[0.4, 7], [-0.6, 16], [1.6, 23], [0, 33], [1, 42]], 3, '#5c1e10');
  limb(g, [[0.4, 7], [-0.6, 16], [1.6, 23], [0, 33], [1, 42]], 1.5, '#ff8f3a');
  path(g, blade);
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  g.stroke();
  const guard = [[-9.5, -3.6], [9.5, -3.6], [8, 1.6], [-8, 1.6]];
  fill(g, guard, '#4a4742');
  path(g, guard);
  g.stroke();
  limb(g, [[0, -4], [0, -17]], 5, INK);
  limb(g, [[0, -4], [0, -17]], 3, '#8a6f4f');
  for (let i = 0; i < 4; i++) limb(g, [[-1.6, -6 - i * 3], [1.6, -7.4 - i * 3]], 0.8, INK);
  blob(g, 0, -19, 3.4, 3.4, INK);
  blob(g, 0, -19, 2.1, 2.1, '#8f9398');
  g.restore();
}

function hero(g, empire, view, anim, t) {
  const back = view === 'back';
  const w = Math.sin(t * 6.283), c2 = Math.cos(t * 6.283);
  const walk = anim === 'walk';
  const bob = walk ? Math.abs(w) * 2 : w * 0.6;
  const lean = walk ? 4.5 : 0.6;
  const colour = EMPIRES[empire].colour;
  const CLOAK = '#26232a', FOLD = '#4a4652', STEEL = '#80848a';
  const neck = [lean, -43 - bob];
  const flow = walk ? 7 + w * 2 : 1 + w * 1.2;
  const line = (pts, lw = 1.2) => { path(g, pts); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); };

  const leg = (x, lift, c) => {
    const foot = [x, -1.6 - lift];
    const pts = [[Math.sign(x) * 2.4, -20 - bob], [x * 0.7 + 1.4, -11 - lift * 0.6], foot];
    limb(g, pts, 7.4, INK);
    limb(g, pts, 5, c);
    limb(g, [foot, [foot[0] + 3.2, foot[1] + 0.3]], 5.6, INK);
    limb(g, [foot, [foot[0] + 3, foot[1]]], 3.2, '#6b6d73');
    limb(g, [[x * 0.7 + 1.6, -11 - lift * 0.6], [foot[0] + 0.4, foot[1] - 2]], 2.6, STEEL);
  };
  const step = walk ? [...foot(t, STRIDE.hero / 4, 5), ...foot(t + 0.5, STRIDE.hero / 4, 5)] : [5.4, 0, -4.6, 0];
  // the cloak: a great black shape, torn along the hem, streaming when they walk
  const cloak = [
    [neck[0] - 8, neck[1]], [neck[0] + 8, neck[1]], [neck[0] + 14, neck[1] + 9], [15 - flow * 0.3, -20], [17 - flow * 0.8, -5],
    [13 - flow, -9 + c2], [11 - flow, -2], [7 - flow, -7], [3 - flow, -1 + w], [-1 - flow, -6], [-5 - flow, 0], [-9 - flow, -6 + c2],
    [-14 - flow * 1.2, -1], [-16 - flow * 1.4, -7], [-21 - flow * 1.7, -5 + w], [-16 - flow * 0.7, -20], [neck[0] - 14, neck[1] + 9],
  ];
  const drawCloak = () => {
    fill(g, cloak, CLOAK);
    g.save();
    path(g, cloak);
    g.clip();
    for (let i = 0; i < 7; i++) limb(g, [[neck[0] - 9 + i * 2.7, neck[1] + 5], [-10 + i * 3 - flow * 0.5, -20], [-17 - flow + i * 5, 1]], i % 2 ? 2 : 1.1, i % 2 ? '#0f0d10' : i < 4 ? FOLD : '#37343d');
    g.restore();
    line(cloak, 1.3);
  };

  if (!back) {
    drawCloak();
    brand(g, neck[0] + 11, neck[1] - 6, 0.6, 1.08);
  }
  leg(step[2], step[3], '#2c2a30');
  leg(step[0], step[1], '#45424b');
  if (back) {
    drawCloak();
    brand(g, neck[0] + 12, neck[1] - 5, 0.56, 1.1);
    limb(g, [[neck[0] - 10, neck[1] + 4], [neck[0] + 9, neck[1] + 20]], 5, INK);
    limb(g, [[neck[0] - 10, neck[1] + 4], [neck[0] + 9, neck[1] + 20]], 3, colour);
  } else {
    const torso = [[neck[0] - 8, neck[1] + 3], [neck[0] + 8, neck[1] + 3], [6.4, -24 - bob], [8, -14 - bob], [2.6, -12 - bob], [0, -15 - bob], [-3, -12 - bob], [-7.6, -14 - bob], [-6, -24 - bob]];
    fill(g, torso, STEEL);
    fill(g, [[neck[0] + 1, neck[1] + 3], [neck[0] + 8, neck[1] + 3], [6.4, -24 - bob], [8, -14 - bob], [2.6, -12 - bob], [0.8, -15 - bob]], '#33343a');
    line(torso);
    limb(g, [[neck[0] - 4, neck[1] + 7], [neck[0] - 3.6, -26 - bob]], 1.5, '#d4d6d2');
    const sash = [[-6.8, -25 - bob], [7, -25 - bob], [7, -20 - bob], [1.4, -19.6 - bob], [0.4, -6 - bob + w], [-3, -8.4 - bob], [-6, -5 - bob + w], [-4.8, -19.6 - bob], [-7, -20 - bob]];
    fill(g, sash, colour);
    fill(g, [[1, -25 - bob], [7, -25 - bob], [7, -20 - bob], [1.4, -19.6 - bob], [0.4, -6 - bob + w], [-1, -7 - bob]], dark(colour, 0.35));
    line(sash, 1.1);
    const arm = (side, hx, hy) => {
      const pts = [[neck[0] + side * 9.5, neck[1] + 6], [neck[0] + side * 12.5, neck[1] + 15], [hx, hy]];
      limb(g, pts, 7, INK);
      limb(g, pts, 4.6, side > 0 ? '#3f4046' : '#797d84');
      blob(g, hx, hy, 3.7, 3.7, INK);
      blob(g, hx, hy, 2.4, 2.4, side > 0 ? '#5c5e64' : '#a2a6aa');
    };
    arm(-1, -10 - (walk ? w * 5 : 0), -20 - bob);
    arm(1, 11.5 + (walk ? w * 5 : 0), -20 - bob);
    // the near half of the cloak hangs over the sword-side shoulder
    const drape = [[neck[0] - 1, neck[1] + 1], [neck[0] + 9, neck[1] + 1], [neck[0] + 15, neck[1] + 10], [15.5 - flow * 0.2, -17], [10 - flow * 0.2, -20 + w], [8 - flow * 0.2, -15], [neck[0] + 6, neck[1] + 15]];
    fill(g, drape, CLOAK);
    limb(g, [[neck[0] + 6, neck[1] + 5], [11, -20]], 1.2, FOLD);
    line(drape);
    // spiked pauldron
    const [px, py] = [neck[0] - 9.6, neck[1] + 4.5];
    for (const [dx, dy] of [[-8, -6], [-9.6, 0.5]]) taper(g, px - 2, py - 1, px + dx, py + dy, 5, 0.8, INK);
    blob(g, px, py, 6.8, 5.8, INK);
    blob(g, px, py, 5.6, 4.6, '#8e9298');
    blob(g, px - 1.4, py - 1.6, 2.6, 1.6, '#d6d8d6');
    limb(g, [[px - 5, py + 2.6], [px + 5, py + 2.4]], 1, INK);
  }
  // fur collar
  for (let i = 0; i < 9; i++) {
    const x = neck[0] - 10 + i * 2.5;
    taper(g, x, neck[1] + 1 - Math.sin((i / 8) * 3.14) * 3, x + (i - 4) * 0.7, neck[1] + 7 - Math.sin((i / 8) * 3.14) * 2, 6, 1, i % 2 ? '#857a6b' : '#554c44');
  }
  // cropped pale hair with a trailing lock, iron half-mask
  const [hx, hy] = [neck[0] + (back ? 0.4 : 1.6), neck[1] - 7];
  if (!back) {
    blob(g, hx + 1, hy + 0.4, 5.2, 6.2, INK);
    blob(g, hx + 1.2, hy + 0.4, 4.2, 5.2, SKIN);
    fill(g, [[hx - 3, hy + 0.8], [hx + 5.8, hy + 0.4], [hx + 5, hy + 4.4], [hx + 1.8, hy + 6.6], [hx - 2, hy + 4.4]], '#3a3c42');
    limb(g, [[hx - 1.4, hy + 1.6], [hx + 4.6, hy + 1.3]], 0.9, '#a4a8ac');
    fill(g, [[hx - 2.4, hy - 2.2], [hx + 5, hy - 2.4], [hx + 4.8, hy - 0.4], [hx - 2, hy - 0.2]], INK);
    g.fillStyle = '#ff9a4a';
    g.fillRect(hx + 2.4, hy - 1.7, 1.4, 1);
  }
  const mane = back
    ? [[hx - 5.6, hy + 4], [hx - 6.6, hy - 2], [hx - 8, hy - 7], [hx - 3, hy - 8], [hx - 1, hy - 11.4], [hx + 2, hy - 8.6], [hx + 6.6, hy - 9], [hx + 5.8, hy - 2], [hx + 5, hy + 4], [hx + 1.6, hy + 2], [hx - 1 - flow * 0.5, hy + 13], [hx - 2, hy + 3]]
    : [[hx - 5, hy + 4], [hx - 7 - flow * 0.6, hy + 8], [hx - 6.4, hy + 1], [hx - 9, hy - 3], [hx - 6, hy - 5], [hx - 6.4, hy - 9.6], [hx - 1.4, hy - 8.6], [hx + 2, hy - 11.6], [hx + 4, hy - 7.4], [hx + 7.6, hy - 6], [hx + 5, hy - 2], [hx + 2, hy - 4], [hx - 1, hy - 1.6], [hx - 2.6, hy - 3.4]];
  fill(g, mane, '#ebe6da');
  line(mane, 1.1);
  limb(g, [[hx - 3, hy - 6], [hx - 4.4, hy - 1]], 0.8, '#8d8779');
  limb(g, [[hx + 1.6, hy - 8], [hx + 0.6, hy - 5]], 0.8, '#8d8779');
}

export function unitSprite(type, empire, scale, view, anim, frame, look = 0) {
  const t = frame / ANIMS[anim].frames;
  return sprite(`${type}${look}/${empire}/${view}/${anim}${frame}`, scale, () => type === 'hero'
    ? {
        box: [-54, -84, 38, 22], line: 1.5, rim: 0.5,
        paint: (g) => hero(g, empire, view, anim, t),
      }
    : {
        box: [-28, -56, 42, 9], line: 1.1, rim: 0.35,
        paint: (g) => villager(g, empire, view, anim, t, look),
        over: HITS[anim] && ((g) => chips(g, t, ...HITS[anim])),
      });
}

// ---- busts for the selection panel, drawn on a 100 x 100 field ----------
export function bust(g, type, empire, rng) {
  const colour = empire === 0 ? '#d9ccab' : EMPIRES[empire].colour;
  const line = (pts, w = 2.2) => outline(g, pts, rng, w);
  const part = (pts, c, w) => { fill(g, pts, c); line(pts, w); };
  const shadeOn = (pts, a = 0.5, gap = 3.6) => {
    g.save();
    path(g, pts);
    g.clip();
    hatch(g, 0, 0, 110, 110, rng, gap, a, -0.5);
    g.restore();
  };
  if (type === 'hero') {
    // blade behind the shoulder
    g.save();
    g.translate(80, 26);
    g.rotate(0.5);
    g.scale(2.1, 2.1);
    brand(g, 0, 0, 0);
    g.restore();
    part([[4, 104], [10, 76], [26, 66], [74, 66], [92, 78], [98, 104]], '#29262b');
    part([[30, 104], [34, 74], [66, 74], [72, 104]], '#74777c');
    shadeOn([[52, 74], [66, 74], [72, 104], [52, 104]], 0.7);
    for (const [x, c] of [[17, '#9a9da0'], [84, '#5a5c61']]) {
      blob(g, x, 80, 16, 13, INK);
      blob(g, x, 80, 14, 11, c);
      blob(g, x - 3, 76, 7, 4, pale(c, 0.3));
    }
    for (let i = 0; i < 15; i++) {
      const x = 22 + i * 4.1;
      part([[x - 4, 77], [x - 1, 62 - Math.sin(i * 1.7) * 3], [x + 5, 76], [x, 84 + (i % 3) * 3]], i % 2 ? '#7d7264' : '#5a5047', 1.2);
    }
    // hair falling behind, then face
    part([[27, 40], [30, 20], [48, 9], [66, 16], [73, 36], [70, 60], [74, 76], [62, 70], [38, 70], [24, 82], [28, 62]], '#cfc8b8');
    const face = [[36, 34], [40, 24], [58, 23], [66, 33], [65, 52], [58, 64], [50, 68], [42, 63], [36, 50]];
    part(face, SKIN);
    shadeOn([[54, 23], [66, 33], [65, 52], [58, 64], [50, 68], [55, 45]], 0.55, 2.8);
    const mask = [[35, 46], [49, 43], [52, 47], [66, 44], [65, 55], [58, 67], [50, 72], [42, 66], [36, 56]];
    part(mask, '#5b5e64');
    shadeOn([[52, 47], [66, 44], [65, 55], [58, 67], [50, 72]], 0.7, 2.6);
    for (let i = 0; i < 4; i++) limb(g, [[44 + i * 4, 58], [44.5 + i * 4, 64]], 1.6, INK);
    for (const [x, d] of [[43, 1], [59, -1]]) {
      fill(g, [[x - 5, 38], [x + 5, 38], [x + 3, 42], [x - 3, 42]], '#f1e9d8');
      blob(g, x + 0.5, 40, 1.9, 2.1, '#8d2a16');
      ink(g, [[x - 6 * d, 34.5], [x + 5 * d, 37.5]], rng, 2.6);
      ink(g, [[x - 5, 38], [x + 5, 38]], rng, 1.5);
    }
    ink(g, [[37, 28], [41, 37], [40, 47]], rng, 1.4, '#7c3428');
    const lock = [[34, 48], [30, 34], [36, 16], [52, 8], [68, 18], [70, 40], [64, 30], [60, 22], [56, 33], [50, 21], [45, 34], [42, 24]];
    part(lock, '#efeade');
    shadeOn([[56, 10], [68, 18], [70, 40], [64, 30], [60, 22]], 0.4, 3);
    fill(g, [[40, 92], [66, 92], [64, 104], [40, 104]], colour);
    return;
  }
  const cloth = '#75624d';
  part([[8, 104], [14, 80], [34, 68], [68, 68], [86, 80], [94, 104]], cloth);
  shadeOn([[54, 68], [86, 80], [94, 104], [54, 104]], 0.6);
  const mantle = [[10, 94], [18, 72], [38, 62], [64, 62], [82, 74], [90, 94], [70, 88], [52, 100], [34, 88]];
  part(mantle, colour);
  shadeOn([[54, 62], [82, 74], [90, 94], [70, 88], [52, 100]], 0.5);
  const hood = [[20, 66], [17, 40], [26, 18], [42, 6], [58, 8], [76, 24], [82, 46], [78, 68], [60, 78], [40, 78]];
  part(hood, colour, 2.8);
  shadeOn([[58, 8], [76, 24], [82, 46], [78, 68], [66, 74], [68, 36]], 0.55);
  part([[31, 64], [28, 42], [36, 25], [50, 19], [63, 27], [70, 45], [66, 64], [50, 75]], '#1d1814', 1.6);
  const face = [[36, 42], [40, 34], [58, 34], [63, 43], [62, 55], [57, 64], [51, 71], [46, 70], [39, 60]];
  part(face, SKIN, 1.6);
  // half the face is lost to the hood: brow in shadow, one cheek black, the other hollow
  fill(g, [[34, 32], [64, 32], [64, 45], [57, 46.5], [50, 44.5], [42, 46.5], [35, 45]], '#1d1814');
  fill(g, [[58, 45], [64, 42], [63, 56], [57, 65], [51, 71], [54, 60], [58, 54]], '#2c211b');
  shadeOn([[36, 52], [44, 57], [45, 68], [38, 60]], 0.8, 2.4);
  shadeOn([[50, 44], [60, 44], [58, 60], [51, 60]], 0.5, 2.6);
  for (const x of [43.5, 56]) {
    fill(g, [[x - 4, 45.4], [x + 3.8, 45], [x + 2.6, 49], [x - 2.2, 49.4]], INK);
    fill(g, [[x - 2.8, 46.4], [x + 2.8, 46.2], [x + 1.8, 48], [x - 1.8, 48.2]], '#efe6d2');
    blob(g, x + 0.6, 47.2, 1.2, 1.2, INK);
  }
  ink(g, [[50, 47], [52.6, 56], [48.4, 57.4]], rng, 1.5);
  ink(g, [[44.6, 63.4], [50, 62], [55.6, 63.8]], rng, 1.7);
  for (let i = 0; i < 16; i++) limb(g, [[40.5 + i * 1.2, 64 + (i % 3)], [41 + i * 1.1, 67.5 + (i % 4)]], 0.8, '#3a2c22'); // stubble
  // clasp with the empire's mark
  blob(g, 50, 84, 9.5, 9.5, INK);
  blob(g, 50, 84, 7.8, 7.8, dark(colour, 0.25));
  symbol(g, empire, 50, 84, 11, markOn(empire));
}
