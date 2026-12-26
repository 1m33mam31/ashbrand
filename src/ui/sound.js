import { UNITS } from '../sim/data.js';
import { canSee } from '../sim/sight.js';
import { toScreen } from './view.js';

// Everything heard is made here. Effects are drawn once into short buffers by plain arithmetic, so that a battle
// only plays buffers back; the music is played live and never repeats itself.
const ME = 0;
const RATE = 32000; // samples per second of the buffers
const TAU = Math.PI * 2;
const VOICES = 22; // effects at once; warnings and endings may go over it
const REACH = 1.7; // half screens from the middle at which nothing is heard any more
const HAND = 2; // tiles, as far as a hand weapon reaches

const { exp, max, min, random, sin } = Math;
const any = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];

// ---- arithmetic for the buffers ----

const noise = () => random() * 2 - 1;
const fade = (t, seconds) => (t < 0 ? 0 : exp(-t / seconds)); // starts at 0
const swell = (t, rise, seconds) => (t < 0 ? 0 : min(1, t / rise) * exp(-max(0, t - rise) / seconds));
const sine = () => { let p = 0; return (hz) => sin((p += (TAU * hz) / RATE)); };
const saw = () => { let p = random(); return (hz) => { p = (p + hz / RATE) % 1; return p * 2 - 1; }; };
const low = () => { let y = 0; return (x, hz) => (y += (1 - exp((-TAU * hz) / RATE)) * (x - y)); };
const high = () => { const under = low(); return (x, hz) => x - under(x, hz); };
const band = (narrow) => { // hz up to 5000
  let l = 0, b = 0;
  return (x, hz) => {
    const f = 2 * sin((Math.PI * hz) / RATE);
    l += f * b;
    b += f * (x - l - b / narrow);
    return b;
  };
};
// Something struck: [hz, loudness, seconds] for each of its tones.
const ring = (tones) => (t) => { let y = 0; if (t >= 0) for (const [hz, amp, s] of tones) y += amp * sin(TAU * hz * t) * exp(-t / s); return y; };
const metal = (hz, s) => ring([[hz, 1, s], [hz * 1.47, 0.7, s * 0.8], [hz * 2.09, 0.5, s * 0.6], [hz * 2.56, 0.35, s * 0.4]]);
const tolling = (hz) => ring([[hz / 2, 0.5, 1.8], [hz, 1, 1.3], [hz * 1.19, 0.6, 1.1], [hz * 1.5, 0.35, 0.8], [hz * 2, 0.5, 0.7], [hz * 2.67, 0.25, 0.4], [hz * 4.1, 0.12, 0.15]]);
const drop = (from, to, bend) => { const o = sine(); return (t) => (t < 0 ? 0 : o(to + (from - to) * exp(-t / bend))); };
const blow = (from, to, s) => { const o = drop(from, to, s / 4); return (t) => Math.tanh(2 * o(t)) * fade(t, s); }; // a deep thud, bent so that small speakers have something of it
// A few horns together: brighter when louder.
function horns(notes, rise = 0.09) {
  const parts = notes.map(([at, long, ...hz]) => ({ at, long, voices: hz.map((h) => ({ h, a: saw(), b: saw(), one: low(), two: low() })) }));
  return (t) => {
    let y = 0;
    for (const { at, long, voices } of parts) {
      if (t < at || t > at + long + 0.6) continue;
      const loud = min(1, (t - at) / rise) * (t > at + long ? exp((at + long - t) / 0.12) : 1);
      for (const { h, a, b, one, two } of voices) y += loud * two(one(a(h) + b(h * 1.004), 250 + 900 * loud), 1600) / voices.length;
    }
    return y;
  };
}
const knocks = (times, make) => { const all = times.map((at) => [at, make()]); return (t) => all.reduce((y, [at, one]) => (t < at || t > at + 1 ? y : y + one(t - at)), 0); };
const wood = (hz, s = 0.04) => { const b = band(4), r = ring([[hz * 0.45, 0.8, s * 1.4], [hz * 1.31, 0.3, s]]); return (t) => 1.6 * b(noise(), hz) * fade(t, s) + r(t); };
const rubble = (many, long) => { // stones and splinters, thinning out
  const all = Array.from({ length: many }, () => ({ at: any(0, 1) ** 1.6 * long, hz: any(250, 1500), b: band(5), amp: any(0.3, 1), s: any(0.02, 0.07) }));
  return (t) => { let y = 0; for (const { at, hz, b, amp, s } of all) if (t >= at && t < at + 0.35) y += amp * b(noise(), hz) * fade(t - at, s); return y; };
};

// ---- the effects ----
// loud: against the others. gap: least seconds between two. most: at once. takes: different buffers, 3 if not said. stays: heard in a pause too. Each `make` gives its length and its wave.
const KINDS = {
  sword: { loud: 0.5, gap: 0.09, most: 5, make() { const m = metal(any(1500, 2500), any(0.06, 0.13)), h = high(), b = blow(190, 120, 0.05); return [0.5, (t) => 0.5 * m(t) + 0.5 * h(noise(), 3000) * fade(t, 0.012) + 0.7 * b(t)]; } },
  spear: { loud: 0.42, gap: 0.1, most: 4, make() { const w = wood(any(600, 850), 0.035), m = metal(any(2600, 3200), 0.04), b = band(2); return [0.35, (t) => w(t) + 0.25 * m(t - 0.01) + 0.8 * b(noise(), 1900) * swell(t, 0.03, 0.02)]; } },
  bite: { loud: 0.4, gap: 0.14, most: 3, make() { const b = band(3), o = saw(), hz = any(85, 120), g = band(3); return [0.35, (t) => (b(noise(), 1300 - 2000 * t) * 0.7 + g(o(hz + 90 * t), 520)) * swell(t, 0.03, 0.07) * (1 + 0.6 * sin(TAU * 38 * t))]; } },
  blunt: { loud: 0.6, gap: 0.16, most: 3, make() { const b = blow(120, 52, 0.13), w = wood(any(300, 420), 0.05), r = rubble(5, 0.25); return [0.6, (t) => 1.2 * b(t) + 0.7 * w(t) + 0.5 * r(t)]; } },
  impact: { loud: 0.22, gap: 0.11, most: 3, make() { const l = low(), b = blow(210, 120, 0.04); return [0.2, (t) => 1.5 * l(noise(), 1300) * fade(t, 0.022) + 0.5 * b(t)]; } },
  arrow: { loud: 0.3, gap: 0.09, most: 4, make() { const b = band(2), r = ring([[any(190, 240), 0.8, 0.05], [any(480, 540), 0.4, 0.03]]); return [0.4, (t) => r(t) + 0.8 * b(noise(), 3000 - 4500 * min(t, 0.4)) * swell(t, 0.05, 0.08)]; } },
  bolt: { loud: 0.48, gap: 0.14, most: 3, make() { const b = band(2), w = wood(any(380, 460), 0.05), r = ring([[any(95, 115), 1, 0.09], [235, 0.5, 0.05]]); return [0.6, (t) => w(t) + r(t) + 0.8 * b(noise(), 2200 - 2600 * min(t, 0.6)) * swell(t, 0.04, 0.12)]; } },
  mage: { loud: 0.4, gap: 0.13, most: 4, make() { const b = band(1.5), l = low(), m = ring([[any(600, 700), 0.4, 0.2], [any(900, 1000), 0.25, 0.15]]); return [0.8, (t) => (b(noise(), 350 + 1700 * exp(-(((t - 0.08) / 0.1) ** 2))) + l(noise(), 300)) * swell(t, 0.05, 0.14) + 0.4 * m(t)]; } },
  spark: { loud: 0.36, gap: 0.16, most: 3, make() { const m = ring([[any(1050, 1200), 0.6, 0.2], [any(1600, 1750), 0.4, 0.14], [2650, 0.25, 0.08]]), h = high(); return [0.7, (t) => m(t) + 0.5 * h(noise(), 3500) * swell(t, 0.02, 0.05)]; } },
  catapult: { loud: 0.65, gap: 0.25, most: 2, make() { const w = wood(330, 0.07), b = blow(120, 50, 0.16), n = band(1.5), c = saw(), k = band(6); return [1.1, (t) => 0.5 * k(c(38 + 60 * t), 700) * swell(t, 0.1, 0.05) + w(t - 0.16) + 1.2 * b(t - 0.16) + 0.8 * n(noise(), 1100 - 700 * min(t, 1)) * swell(t - 0.16, 0.12, 0.15)]; } },
  cannon: { loud: 0.85, gap: 0.25, most: 2, make() { const b = blow(130, 38, 0.32), l = low(), h = high(); return [1.6, (t) => 1.5 * b(t) + 1.6 * l(noise(), 250 + 2200 * exp(-t / 0.08)) * fade(t, 0.24) + 0.4 * h(noise(), 2000) * fade(t, 0.02)]; } },
  boom: { loud: 0.8, gap: 0.2, most: 3, make() { const b = blow(90, 34, 0.34), l = low(), r = rubble(16, 0.9); return [1.7, (t) => 1.6 * b(t) + 1.4 * l(noise(), 600) * fade(t, 0.12) + 0.6 * r(t)]; } },
  sun: { loud: 0.24, gap: 0.8, most: 3, make() { const m = [sine(), sine(), sine()], hz = any(320, 335), h = band(3); return [1.7, (t) => (0.5 * m[0](hz) + 0.35 * m[1](hz * 1.503) + 0.25 * m[2](hz * 2.01) + 0.5 * h(noise(), 3600)) * min(1, t / 0.3) * min(1, (1.7 - t) / 0.7) * (1 + 0.15 * sin(TAU * 11 * t))]; } },
  soul: { loud: 0.26, gap: 0.8, most: 3, make() { const a = saw(), b = saw(), f = band(5), g = band(5), hz = any(104, 116); return [1.7, (t) => { const x = a(hz * (1 + 0.02 * sin(TAU * 4.5 * t))) + b(hz * 1.49) * 0.6 + noise() * 0.3; return (f(x, 380 + 120 * sin(TAU * 0.7 * t)) + 0.4 * g(x, 1100)) * min(1, t / 0.3) * min(1, (1.7 - t) / 0.7); }]; } },
  bell: { takes: 1, loud: 0.5, gap: 1.2, most: 2, make() { const m = tolling(any(172, 178)), h = band(2); return [4.5, (t) => m(t) + 0.5 * h(noise(), 1500) * fade(t, 0.015)]; } },
  thorn: { loud: 0.45, gap: 0.3, most: 2, make() { const r = rubble(14, 0.45), b = blow(110, 60, 0.12), l = low(); return [0.9, (t) => 1.3 * r(t) + 0.8 * b(t) + 0.6 * l(noise(), 500) * swell(t, 0.1, 0.15)]; } },
  fire: { loud: 0.4, gap: 0.3, most: 2, make() { const l = low(), b = band(1.2), r = rubble(12, 0.9); return [1.4, (t) => 1.6 * l(noise(), 450) * swell(t, 0.1, 0.35) + 0.7 * b(noise(), 900) * swell(t, 0.06, 0.2) + 0.4 * r(t)]; } },
  swarm: { loud: 0.3, gap: 0.5, most: 2, make() { const a = saw(), b = saw(), f = band(2), hz = any(175, 205); let w = 0; return [1.4, (t) => { w += (noise() * 0.02 - w) * 0.002; return f(a(hz * (1 + 0.06 * sin(TAU * 7 * t) + w)) + b(hz * 1.13 * (1 + 0.05 * sin(TAU * 9.3 * t))), 1200) * swell(t, 0.3, 0.35) * (1 + 0.4 * sin(TAU * 27 * t)); }]; } },
  spore: { loud: 0.4, gap: 0.3, most: 2, make() { const l = low(), o = sine(); return [0.9, (t) => 1.6 * l(noise(), 300 + 900 * exp(-t / 0.1)) * swell(t, 0.03, 0.16) + 0.6 * o(130 + 260 * min(t, 0.2)) * swell(t, 0.02, 0.05)]; } },
  dread: { loud: 0.5, gap: 0.6, most: 2, make() { const a = saw(), b = saw(), f = low(), g = band(3); return [1.7, (t) => { const x = a(55) + b(58.5) + noise() * 0.4; return (f(x, 420) + 0.6 * g(x, 640)) * swell(t, 0.12, 0.4) * (1 + 0.5 * sin(TAU * 13 * t)); }]; } },
  fall: { loud: 0.36, gap: 0.14, most: 4, make() { const b = blow(125, 58, 0.08), o = saw(), f = band(4), g = band(4), hz = any(95, 140), r = rubble(5, 0.3), l = low(); return [0.7, (t) => 0.8 * (f(o(hz * (1 - 0.5 * min(t, 1))), 560) + 0.4 * g(noise(), 1000)) * swell(t, 0.04, 0.09) + b(t - 0.17) + l(noise(), 700) * fade(t - 0.17, 0.05) + 0.4 * r(t - 0.17)]; } },
  collapse: { loud: 0.85, gap: 0.4, most: 2, make() { const b = blow(80, 36, 0.4), l = low(), k = low(), r = rubble(46, 1.8), c = saw(), f = band(6); return [3, (t) => 0.5 * f(c(30 + 25 * t), 600) * swell(t, 0.2, 0.1) + 1.2 * b(t - 0.25) + 2.6 * k(l(noise(), 500), 700) * swell(t - 0.1, 0.25, 0.5) + 1.1 * r(t - 0.15)]; } },

  chop: { loud: 0.3, gap: 0.12, most: 3, make() { const w = wood(any(700, 950), 0.03), b = blow(170, 110, 0.05), r = rubble(3, 0.12); return [0.35, (t) => w(t) + 0.6 * b(t) + 0.4 * r(t)]; } },
  mine: { loud: 0.24, gap: 0.12, most: 3, make() { const m = metal(any(2100, 2700), 0.05), b = band(2), r = rubble(4, 0.2); return [0.4, (t) => 0.6 * m(t) + b(noise(), 2400) * fade(t, 0.02) + 0.5 * r(t - 0.03)]; } },
  gather: { loud: 0.13, gap: 0.2, most: 2, make() { const b = band(1.2), at = any(0.15, 0.25); return [0.6, (t) => b(noise(), 2800) * (swell(t, 0.05, 0.05) + 0.7 * swell(t - at, 0.04, 0.07))]; } },
  hammer: { loud: 0.3, gap: 0.12, most: 3, make() { const w = wood(any(1000, 1350), 0.025), m = metal(any(1700, 2100), 0.04); return [0.3, (t) => w(t) + 0.2 * m(t)]; } },

  finished: { loud: 0.45, gap: 0.5, most: 1, make() { const w = knocks([0, 0.17], () => wood(1100, 0.03)), b = blow(95, 60, 0.25), h = horns([[0.36, 0.55, 147, 220]]); return [1.7, (t) => 0.8 * w(t) + b(t - 0.36) + 0.9 * h(t)]; } },
  trained: { loud: 0.36, gap: 0.6, most: 1, make() { const b = knocks([0, 0.14], () => blow(120, 75, 0.12)), h = horns([[0.14, 0.3, any(194, 198)]]); return [1.1, (t) => b(t) + 0.6 * h(t)]; } },
  age: { takes: 1, loud: 0.8, gap: 2, most: 1, make() { const h = horns([[0, 0.4, 147, 220], [0.5, 0.2, 147, 220], [0.75, 0.5, 175, 262], [1.35, 0.35, 165, 247], [1.8, 1.5, 147, 220, 294, 370]]), b = knocks([0, 0.75, 1.35, 1.8, 2.05], () => blow(95, 50, 0.25)), m = tolling(294); return [4.4, (t) => 1.2 * h(t) + 0.8 * b(t) + 0.3 * m(t - 1.8)]; } },
  ability: { loud: 0.6, gap: 0.4, most: 2, make() { const n = band(1.5), b = blow(100, 40, 0.35), h = horns([[0.4, 0.5, 110, 165, 220]], 0.03); return [2, (t) => n(noise(), 300 + 3500 * min(t, 0.4)) * (t < 0.4 ? (t / 0.4) ** 2 : fade(t - 0.4, 0.08)) + 1.3 * b(t - 0.4) + 0.8 * h(t)]; } },
  alarm: { loud: 0.75, gap: 8, most: 1, make() { const h = horns([[0, 0.45, 110, 165], [0.6, 1.15, 146, 220]], 0.12); return [2.6, h]; } },
  ally: { loud: 0.6, gap: 1, most: 1, make() { const b = knocks([0, 0.3, 0.45, 0.9], () => blow(130, 70, 0.15)), o = sine(), l = band(3); const notes = [[0.35, 330], [0.65, 392], [0.95, 494]]; return [2.2, (t) => { const [at, hz] = notes.findLast((n) => t >= n[0]) ?? [9, 0]; return b(t) + (hz ? (0.8 * o(hz * (1 + 0.008 * sin(TAU * 5 * t))) + 0.4 * l(noise(), hz * 2)) * swell(t - at, 0.06, 0.4) : 0); }]; } },
  door: { loud: 0.4, gap: 0.4, most: 2, make() { const c = saw(), f = band(7), w = wood(240, 0.07), b = blow(110, 65, 0.09), hz = any(45, 60); return [0.9, (t) => 0.6 * f(c(hz + 45 * sin(5 * t)), 900) * swell(t, 0.15, 0.12) + w(t - 0.42) + b(t - 0.42)]; } },
  treasure: { loud: 0.5, gap: 0.5, most: 1, make() { const w = wood(400, 0.05), m = knocks(Array.from({ length: 11 }, () => any(0.15, 0.85)), () => metal(any(2300, 3900), any(0.05, 0.12))); return [1.6, (t) => w(t) + 0.45 * m(t)]; } },
  victory: { takes: 1, stays: true, loud: 0.9, gap: 5, most: 1, make() { const h = horns([[0, 0.7, 147, 220, 294], [0.85, 0.7, 117, 233, 294], [1.7, 0.7, 131, 196, 330], [2.55, 2.4, 147, 220, 294, 370]]), b = knocks([0, 0.85, 1.7, 2.1, 2.55, 2.8], () => blow(95, 45, 0.3)), m = tolling(294); return [6.5, (t) => 1.2 * h(t) + 0.8 * b(t) + 0.4 * m(t - 2.55)]; } },
  defeat: { takes: 1, stays: true, loud: 0.85, gap: 5, most: 1, make() { const h = horns([[0, 1, 147, 175, 220], [1.2, 1, 131, 156, 196], [2.4, 2.4, 110, 131, 165]], 0.25), b = knocks([0, 1.2, 2.4], () => blow(75, 36, 0.5)), m = tolling(110); return [7, (t) => h(t) + b(t) + 0.6 * m(t - 2.4)]; } },
  click: { stays: true, loud: 0.16, gap: 0.04, most: 2, make() { const w = wood(any(850, 950), 0.012); return [0.09, w]; } },

  // For the music.
  drum: { loud: 1, make() { const b = blow(any(82, 90), 46, 0.26), l = low(); return [1.3, (t) => b(t) + 0.8 * l(noise(), 500) * fade(t, 0.03)]; } },
  pluck: { loud: 1, make: () => string(220, 0.9965) },
  harp: { loud: 1, make: () => string(220, 0.9988) },
};
// A plucked string: a burst of noise that goes round and round, and dulls.
function string(hz, holds) {
  const loop = Array.from({ length: Math.round(RATE / hz - 0.5) }, noise);
  let i = 0;
  return [3, () => {
    const next = (i + 1) % loop.length, y = loop[i];
    loop[i] = ((y + loop[next]) / 2) * holds;
    i = next;
    return y;
  }];
}
const TAKES = 3;

// Draws one buffer. All are brought to the same loudness, measured over the loudest tenth of a second.
// It pauses now and then, so that it can be spread over many frames.
function* draw(kind) {
  const [seconds, at] = KINDS[kind].make();
  const data = new Float32Array(Math.round(seconds * RATE));
  const part = RATE / 10, ends = min(0.25, seconds / 4) * RATE;
  let sum = 0, most = 0, peak = 0;
  for (let i = 0; i < data.length; i++) {
    const y = at(i / RATE) * min(1, i / 40, (data.length - 1 - i) / ends);
    data[i] = y;
    sum += y * y - (i >= part ? data[i - part] ** 2 : 0);
    most = max(most, sum);
    peak = max(peak, Math.abs(y));
    if (i % 500 === 499) yield;
  }
  const by = min(0.25 / Math.sqrt(most / part), 1 / peak);
  for (let i = 0; i < data.length; i++) data[i] *= by;
  return data;
}
export function wave(kind) {
  const drawing = draw(kind);
  for (;;) {
    const { done, value } = drawing.next();
    if (done) return value;
  }
}
export const kinds = Object.keys(KINDS);

// Who makes which sound. A blow is told by who struck it, a shot by who shot.
const BLOWS = { spearman: 'spear', wolf: 'bite', tuskrider: 'bite', ram: 'blunt', stonekin: 'blunt', villager: 'spear' };
const SHOTS = {
  arbalest: 'bolt', skewer: 'bolt', mage: 'mage', halo: 'spark', catapult: 'catapult', dragon: 'cannon', bell: 'bell',
  thorn: 'thorn', pyre: 'fire', hive: 'swarm', spore: 'spore', dread: 'dread', sunlance: 'sun', soulwell: 'soul',
};
const WORK = { tree: 'chop', grove: 'chop', mine: 'mine' }; // the rest is picked by hand

// ---- the music ----
// Half tones of the scales, and what makes each race sound a little different. `chords` are steps of the scale.
const DORIAN = [0, 2, 3, 5, 7, 9, 10], AEOLIAN = [0, 2, 3, 5, 7, 8, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const COLOURS = [
  { root: 73.4, scale: DORIAN, dark: AEOLIAN, string: 'pluck', bow: 'sawtooth', vowel: [430, 900], bells: 0.5, choir: 0.7, chords: [0, 0, 3, 6, 2, 4] },
  { root: 87.3, scale: AEOLIAN, dark: PHRYGIAN, string: 'harp', bow: 'sine', vowel: [650, 1150], bells: 1, choir: 1, chords: [0, 5, 3, 2, 6, 0] },
  { root: 82.4, scale: DORIAN, dark: PHRYGIAN, string: 'pluck', bow: 'triangle', vowel: [380, 1300], bells: 0.25, choir: 0.6, chords: [0, 6, 0, 3, 4, 1] },
  { root: 65.4, scale: PHRYGIAN, dark: PHRYGIAN, string: 'harp', bow: 'sawtooth', vowel: [320, 750], bells: 0.8, choir: 0.9, chords: [0, 1, 0, 5, 6, 3] },
];

// Plays into `out` and `echo` until stopped. It looks half a second ahead, so a slow frame is not heard.
function startMusic(ctx, out, echo, play, colour) {
  const now = ctx.currentTime;
  const node = (made, to, set = {}) => {
    for (const [what, value] of Object.entries(set)) if (made[what] instanceof Object) made[what].value = value; else made[what] = value;
    made.connect(to);
    return made;
  };
  const gain = (to, value = 0) => node(ctx.createGain(), to, { gain: value });
  const all = gain(out);
  all.gain.setTargetAtTime(1, now, 2);
  const wet = gain(echo);
  wet.gain.setTargetAtTime(1, now, 2);

  // The drone, on all the time.
  const droneLoud = gain(all, 0.03);
  const droneTone = node(ctx.createBiquadFilter(), droneLoud, { type: 'lowpass', frequency: 300 });
  const drones = [[1, 0.8], [1.003, 0.25], [1.5, 0.4], [2.004, 0.4]].map(([times, loud]) => {
    const o = node(ctx.createOscillator(), gain(droneTone, loud), { type: 'sawtooth', frequency: colour.root * times });
    o.start();
    return { o, times };
  });
  // The choir sings through two filters that make a vowel.
  const choir = gain(all, 0.6);
  choir.connect(wet);
  const mouth = colour.vowel.map((frequency, i) => node(ctx.createBiquadFilter(), gain(choir, i ? 0.45 : 1), { type: 'bandpass', frequency, Q: 3.5 }));

  function sing(hz, at, long, loud) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + long * 0.4);
    g.gain.setValueAtTime(loud, at + long * 0.6);
    g.gain.linearRampToValueAtTime(0, at + long);
    for (const m of mouth) g.connect(m);
    [-any(3, 8), any(3, 8)].forEach((detune, i) => {
      const o = node(ctx.createOscillator(), g, { type: 'sawtooth', frequency: hz, detune });
      o.start(at);
      o.stop(at + long + 0.05);
      if (i) o.onended = () => g.disconnect();
    });
  }
  function bow(hz, at, long, loud) {
    const g = node(ctx.createGain(), all);
    g.connect(wet);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + min(0.9, long * 0.35));
    g.gain.linearRampToValueAtTime(loud * 0.7, at + long * 0.7);
    g.gain.linearRampToValueAtTime(0, at + long);
    const f = node(ctx.createBiquadFilter(), g, { type: 'lowpass', frequency: min(1500, hz * 3) });
    const o = node(ctx.createOscillator(), f, { type: colour.bow, frequency: hz });
    const shake = node(ctx.createOscillator(), gain(o.detune, 7), { frequency: any(4.2, 5.4) });
    for (const x of [o, shake]) {
      x.start(at);
      x.stop(at + long + 0.05);
    }
    o.onended = () => { g.disconnect(); shake.disconnect(); };
  }
  const struck = (kind, base, hz, at, loud, pan) => play(kind, { at, loud, rate: hz / base, pan, to: [all, wet] });

  let part = null, next = { shade: 0, chord: now + 1.5, note: now + 6, bell: now + any(12, 25), drum: 0 }, chord = 0, shift = 0, beat = 0, fight = 0;
  let tune = [], left = [];
  // Every minute or so other instruments take over, sometimes in another key.
  function newPart(at) {
    const before = part;
    do part = { until: at + any(45, 95), lead: pick(['string', 'string', 'bow', 'both', 'none']), sung: random() < 0.75 * colour.choir + 0.2, slow: any(0.9, 1.6), drone: any(0.6, 1.1), up: pick([0, 0, 1]) };
    while (before && part.lead === before.lead);
    if (before) shift = pick([0, 0, -2, 3, 5, -4].filter((s) => s !== shift));
    for (const { o, times } of drones) o.frequency.setTargetAtTime(colour.root * times * 2 ** (shift / 12), at, 3);
    let step = pick([0, 2, 4]);
    tune = Array.from({ length: Math.floor(any(3, 7)) }, () => (step = max(-2, min(9, step + pick([-2, -1, -1, 1, 1, 2, 3])))));
  }
  const pitch = (step) => { // a step of the scale, any octave
    const scale = fight > 0.35 ? colour.dark : colour.scale;
    return colour.root * 2 ** ((shift + scale[((step % 7) + 7) % 7]) / 12 + Math.floor(step / 7));
  };

  return {
    // `heat`: 0 at peace to 1 in the thick of a battle.
    update(heat) {
      const t = ctx.currentTime, ahead = t + 0.5;
      fight = heat;
      if (!part || t > part.until) newPart(t);
      for (const what of ['chord', 'note', 'bell']) next[what] = max(next[what], t + 0.02); // after a long stop
      if (next.shade < t) {
        next.shade = t + 1;
        droneTone.frequency.setTargetAtTime(300 + 130 * sin(t / 17) + 90 * sin(t / 7.3) - 60 * heat, t, 1.5);
        droneLoud.gain.setTargetAtTime((0.03 + 0.03 * heat) * part.drone * (1 + 0.3 * sin(t / 23)), t, 3);
        for (const { o } of drones) o.detune.setTargetAtTime(any(-7, 7), t, 4); // they drift, so their beating has no pulse
        mouth.forEach((m, i) => m.frequency.setTargetAtTime(colour.vowel[i] * (1 + 0.18 * sin(t / (11 + 6 * i))) * (1 - 0.25 * heat), t, 1.5));
      }
      if (next.chord < ahead) {
        const long = any(9, 16);
        chord = heat > 0.35 ? pick([0, 1, 5]) : pick(colour.chords);
        if (part.sung || heat > 0.35) for (const step of pick([[0, 4, 7], [0, 4, 9], [0, 2, 4], [0, 4], [0, 7, 8]])) sing(pitch(chord + step) * 2, next.chord + any(0, 1.2), long * 1.25, 0.085);
        next.chord += long * (random() < 0.2 ? 1.5 : 1);
      }
      if (next.note < ahead) {
        if (!left.length) {
          left = tune.map((step) => (random() < 0.2 ? step + pick([-1, 1]) : step)); // never quite the same again
          next.note += any(3, 11) * part.slow; // breath between two phrases
        } else {
          const step = left.shift() + chord * (random() < 0.6 ? 1 : 0) + 7 * part.up;
          const long = pick([0.7, 0.7, 1.05, 1.4, 2.1]) * part.slow;
          const hz = pitch(step % 14) * 2;
          const isBow = part.lead === 'bow' || (part.lead === 'both' && random() < 0.35);
          if (part.lead !== 'none') {
            if (isBow) bow(hz, next.note, max(1.6, long * 1.9), 0.05 * (1 - 0.4 * heat));
            else struck(colour.string, 220, hz, next.note, any(0.16, 0.28) * (1 - 0.5 * heat), any(-0.5, 0.5));
          }
          next.note += long + any(0, 0.06);
        }
      }
      if (next.bell < ahead) {
        struck('bell', 175, pitch(pick([0, 0, 4])) * pick([1, 2]), next.bell, any(0.06, 0.12), any(-0.7, 0.7));
        next.bell += any(14, 45) / colour.bells;
      }
      if (heat > 0.15) {
        if (next.drum < t) next.drum = t + 0.1;
        while (next.drum < ahead) { // two low strokes and a rest, with changing small ones between
          const loud = [1, 0, 0.35, 0, 0.75, 0, 0, 0.3][beat % 8] || (random() < 0.12 + 0.2 * heat ? 0.25 : 0);
          if (loud) struck('drum', 1, any(0.9, 1.05), next.drum, loud * (0.12 + 0.3 * heat), any(-0.3, 0.3));
          next.drum += 0.34;
          beat++;
        }
      }
    },
    stop() {
      const t = ctx.currentTime;
      for (const g of [all, wet]) g.gain.setTargetAtTime(0, t, 0.4);
      for (const { o } of drones) o.stop(t + 3);
      drones[0].o.onended = () => { all.disconnect(); wet.disconnect(); };
    },
  };
}

// ---- together ----

export function createSound(game) {
  const Context = globalThis.AudioContext;
  const page = globalThis.document;
  let ctx = null, broken = !Context, isOn = true, music = true;
  let mix = null, tunes = null, state = null, heat = 0;
  const buffers = new Map(), last = new Map(), playing = new Map(), next = new Map(), sites = new Set();
  let voices = 0, scanned = -1, time = 0, pressed = false, drawing = null;

  // Sound may fail, and then there is none; the game must never stop for it.
  const safely = (run) => (...given) => {
    if (broken) return;
    try {
      run(...given);
    } catch (error) {
      broken = true;
      console.error(error);
      ctx?.close?.()?.catch?.(() => {});
    }
  };

  function open() {
    ctx = new Context({ latencyHint: 'interactive' });
    const gain = (to, value) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
    const end = gain(ctx.destination, 0.75); // the compressor makes everything louder by itself
    const press = ctx.createDynamicsCompressor();
    for (const [what, value] of Object.entries({ threshold: -16, knee: 12, ratio: 12, attack: 0.002, release: 0.22 })) press[what].value = value;
    press.connect(end);
    const hall = ctx.createConvolver();
    hall.buffer = echoes();
    hall.connect(gain(press, 0.55));
    const effects = gain(press, 0);
    effects.connect(gain(hall, 0.16));
    mix = { press, effects, stays: gain(press, 1), music: gain(press, 0), hall: gain(hall, 0) };
  }
  // A hall made of fading noise that loses its brightness first.
  function echoes() {
    const long = 2.8, buffer = ctx.createBuffer(2, ctx.sampleRate * long, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      let y = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate;
        y += (0.06 + 0.5 * exp(-t / 0.35)) * (noise() - y);
        data[i] = y * min(1, t / 0.015) * exp(-t / 0.6) * min(1, long - t);
      }
    }
    return buffer;
  }

  const isDrawn = (kind) => (buffers.get(kind)?.length ?? 0) >= (KINDS[kind].takes ?? TAKES);
  function keep(kind, data) {
    const buffer = ctx.createBuffer(1, data.length, RATE);
    buffer.getChannelData(0).set(data);
    buffers.set(kind, [...(buffers.get(kind) ?? []), buffer]);
  }
  function bufferOf(kind) {
    if (!buffers.has(kind)) keep(kind, wave(kind));
    return pick(buffers.get(kind));
  }
  // Two milliseconds of drawing a frame, so that nothing stutters when it is needed.
  function drawAhead() {
    drawing ??= { kind: kinds.find((kind) => !isDrawn(kind)) };
    if (!drawing.kind) return;
    drawing.steps ??= draw(drawing.kind);
    for (const until = performance.now() + 2; performance.now() < until;) {
      const { done, value } = drawing.steps.next();
      if (!done) continue;
      keep(drawing.kind, value);
      drawing = null;
      return;
    }
  }

  const isRunning = () => ctx && ctx.state === 'running' && !page?.hidden;

  function play(kind, { at = ctx.currentTime, loud = 1, pan = 0, rate = any(0.93, 1.07), to }) {
    const source = ctx.createBufferSource(), g = ctx.createGain();
    source.buffer = bufferOf(kind);
    source.playbackRate.value = rate;
    g.gain.value = loud;
    source.connect(g);
    let end = g;
    if (pan && ctx.createStereoPanner) {
      end = ctx.createStereoPanner();
      end.pan.value = pan;
      g.connect(end);
    }
    for (const one of to) end.connect(one);
    source.start(at);
    source.onended = () => { source.disconnect(); g.disconnect(); end.disconnect(); };
    return source;
  }

  // An effect, unless there are too many already. `always` is for what must not be missed.
  function effect(kind, { loud = 1, pan = 0, wait = 0, always = false } = {}) {
    if (!isRunning() || !isOn) return;
    const { gap, most, loud: usual } = KINDS[kind];
    const at = ctx.currentTime + wait;
    const alive = playing.get(kind) ?? 0;
    if (loud < 0.04 || at - (last.get(kind) ?? -Infinity) < gap || alive >= most || (!always && voices >= VOICES)) return;
    last.set(kind, at);
    playing.set(kind, alive + 1);
    voices++;
    const source = play(kind, { at, pan, loud: usual * loud * any(0.85, 1.1), to: [KINDS[kind].stays ? mix.stays : mix.effects] });
    const { onended } = source;
    source.onended = () => {
      onended();
      voices--;
      playing.set(kind, playing.get(kind) - 1);
    };
  }

  // How something at this place sounds from where the player looks, or null if it is too far or not in sight.
  function heardAt(x, y, empire) {
    if (!game.ui?.reveal && !canSee(game.state, ME, { kind: 'unit', x, y, empire })) return null;
    const { cam } = game;
    const s = toScreen(cam, x, y);
    const across = (s.x - cam.w / 2) / (cam.w / 2), down = (s.y - cam.h / 2) / (cam.h / 2);
    const far = Math.hypot(across, down) / REACH;
    if (!(far < 1)) return null;
    return { loud: (1 - far * far) * min(1, 0.45 + 0.55 * cam.zoom), pan: max(-0.8, min(0.8, across * 0.7)) };
  }

  // The hand weapon behind a blow; anything else that hurts is an arrow or alike, and burns and beams have their own sound.
  function blowOf(e) {
    const { tick, entities } = game.state;
    const target = entities.get(e.id);
    const { buffs } = target ?? {};
    let near = null, gap = HAND + (target?.kind === 'building' ? 3 : 1);
    for (const u of entities.values()) {
      if (u.kind !== 'unit' || u.hitAt !== tick || u.empire !== e.by || !(UNITS[u.type]?.range <= HAND)) continue;
      const d = Math.hypot(u.x - e.x, u.y - e.y);
      if (d < gap) [near, gap] = [u, d];
    }
    if (near) return BLOWS[near.type] ?? 'sword';
    return buffs?.burning > tick || buffs?.stung > tick || game.state.beams?.some((b) => b.to === e.id) ? null : 'impact';
  }

  const own = (e) => e.empire === ME;
  const always = { always: true };
  // Heard wherever the player looks.
  const NEWS = {
    attacked(e) {
      if (own(e) && !['attack', 'attackMove'].includes(game.state.entities.get(e.id)?.order?.type)) effect('alarm', always); // you sent them, so it is no surprise
    },
    down: (e) => own(e) && e.unit === 'hero' && effect('bell', always),
    age: (e) => own(e) && effect('age', always),
    allied: (e) => own(e) && effect('ally', always),
    treasure: (e) => own(e) && effect('treasure', always),
    victory: (e) => own(e) && effect('victory', always),
    eliminated: (e) => effect(own(e) ? 'defeat' : 'collapse', always),
    trained: (e) => own(e) && effect('trained', { loud: heardAt(e.x, e.y, ME)?.loud ?? 0.35 }),
    studied: (e) => own(e) && effect('finished', { loud: 0.6 }),
  };
  // Heard near the place where it happens.
  const HERE = { death: () => 'fall', down: () => 'fall', razed: (e) => (e.unit === 'wall' ? 'boom' : 'collapse'), ability: () => 'ability', sheltered: () => 'door', shot: (e) => SHOTS[e.unit ?? game.state.entities.get(e.id)?.type] ?? 'arrow', hit: blowOf };

  function hear(events) {
    if (!ctx) return;
    const loudest = new Map(); // of a crowd only the nearest is heard
    const offer = (key, e, kind) => {
      const heard = heardAt(e.x, e.y, e.empire);
      if (heard && heard.loud > (loudest.get(key)?.loud ?? 0)) loudest.set(key, { ...heard, e, kind });
      return heard;
    };
    for (const e of events) {
      NEWS[e.type]?.(e);
      if (HERE[e.type]) {
        const heard = offer(e.type, e, HERE[e.type]);
        if (e.type === 'hit' && (heard || own(e) || e.by === ME)) heat = min(1, heat + 0.03);
      }
    }
    for (const s of game.state.shots ?? []) // a ball comes down with the next tick
      if (s.type === 'ball' && s.lands === game.state.tick + 1) offer('ball', { ...s.to, empire: s.empire }, () => (game.state.entities.get(s.by?.id)?.type === 'spore' ? 'spore' : 'boom'));
    for (const { kind, e, loud, pan } of loudest.values()) {
      const name = kind(e);
      if (name) effect(name, { loud, pan, wait: random() * 0.045 });
    }
  }

  // What goes on without events: work, beams, a tolling bell, and buildings that get finished.
  function lookAround() {
    const { tick, entities, beams = [] } = game.state;
    const found = new Map(); // kind: how many, and one of them
    const find = (kind, x, y, empire) => {
      const heard = heardAt(x, y, empire);
      if (!heard) return;
      const all = found.get(kind) ?? { many: 0 };
      all.many++;
      if (random() < 1 / all.many) all.heard = heard;
      found.set(kind, all);
    };
    for (const e of entities.values()) {
      if (e.kind === 'unit') {
        const type = e.order?.type;
        if (type !== 'gather' && type !== 'construct' && type !== 'repair') continue;
        if (e.path?.length || !entities.has(e.order.targetId)) continue;
        find(type === 'gather' ? WORK[entities.get(e.order.targetId).type] ?? 'gather' : 'hammer', e.x, e.y, e.empire);
      } else if (e.kind === 'building') {
        if (e.type === 'bell' && tick - e.hitAt < 5) find('bell', e.x, e.y, e.empire);
        if (!own(e) || e.type === 'wall') continue;
        if (e.progress < 1) sites.add(e.id);
        else if (sites.delete(e.id)) effect('finished', { loud: heardAt(e.x, e.y, ME)?.loud ?? 0.35 });
      }
    }
    for (const b of beams) {
      const from = b.type !== 'mend' && entities.get(b.from);
      if (from) find(b.type, from.x, from.y, from.empire);
    }
    for (const [kind, { many, heard }] of found) {
      if (ctx.currentTime < (next.get(kind) ?? 0)) continue;
      effect(kind, { ...heard, wait: random() * 0.1 });
      next.set(kind, ctx.currentTime + any(0.7, 1.3) * max(0.24, 1 / many));
    }
  }

  // Browsers let sound begin only with a press; phones also stop it for a call and want another.
  const isWanted = () => (isOn || music) && !page?.hidden;
  const wake = safely(() => {
    if (!pressed || !isWanted()) return;
    if (!ctx) open();
    if (ctx.state !== 'running') ctx.resume()?.catch?.(() => {});
  });
  const rest = safely(() => { if (ctx && !isWanted()) ctx.suspend()?.catch?.(() => {}); });
  if (!broken && page?.addEventListener) {
    const press = () => { pressed = true; wake(); };
    for (const what of ['pointerdown', 'pointerup', 'touchend', 'keydown']) page.addEventListener(what, press, { capture: true, passive: true });
    page.addEventListener('visibilitychange', () => (page.hidden ? rest() : wake()));
  }
  // Moves a level gently, and only when it changes: phones keep every such order for good.
  const levels = new Map();
  function level(name, value, seconds) {
    if (levels.get(name) === value) return;
    levels.set(name, value);
    mix[name].gain.setTargetAtTime(value, ctx.currentTime, seconds);
  }

  const update = safely(() => {
    if (!isRunning()) return;
    const t = ctx.currentTime;
    const passed = max(0, t - time);
    time = t;
    if (state !== game.state) { // a new match
      state = game.state;
      heat = 0;
      scanned = -1;
      sites.clear();
      tunes?.stop();
      tunes = null;
    }
    if (!state) return;
    if (!game.paused) heat *= exp(-passed / 10);
    level('effects', isOn && !game.paused ? 1 : 0, 0.04);
    if (music) {
      tunes ??= startMusic(ctx, mix.music, mix.hall, play, COLOURS[state.empires?.[ME]?.house ?? 0]);
      for (const name of ['music', 'hall']) level(name, game.paused ? 0.55 : 1, 0.8);
      tunes.update(game.paused ? 0 : heat);
    }
    if (isOn && !game.paused && Math.abs(state.tick - scanned) >= 4) {
      scanned = state.tick;
      lookAround();
    }
    drawAhead();
  });

  // With both switches off everything stops, but only after it has faded out.
  const settle = () => (isWanted() ? wake() : ctx && setTimeout(rest, 1500));

  return {
    hear: safely(hear),
    update,
    click: safely(() => effect('click')),
    get isOn() { return isOn; },
    setOn(on) {
      isOn = Boolean(on);
      safely(() => { if (ctx) for (const name of ['effects', 'stays']) level(name, isOn && !(name === 'effects' && game.paused) ? 1 : 0, 0.04); })();
      settle();
    },
    get music() { return music; },
    setMusic(on) {
      music = Boolean(on);
      if (!music) {
        safely(() => tunes?.stop())();
        tunes = null;
      }
      settle();
    },
  };
}
