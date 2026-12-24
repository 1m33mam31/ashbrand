// Shared drawing tools: palette, ink line, sprite cache and the small isometric solids everything is built from.
import { makeRng } from '../sim/map.js';

export const INK = '#14110e';
export const BLOOD = '#c22420';
export const BONE = '#e6dcc3';
export const EMPIRES = [
  { name: 'Ashen Company', colour: '#dccfae', symbol: 'sword' },
  { name: 'Ember Choir', colour: '#5f8fb8', symbol: 'ember' },
  { name: 'Red Fen', colour: '#b5302a', symbol: 'fang' },
  { name: 'Hollow Crown', colour: '#8d6bb0', symbol: 'crown' },
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const [p, q] = [rgb(a), rgb(b)];
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export const dark = (c, t) => mix(c, '#17130f', t);
export const pale = (c, t) => mix(c, '#f4ecd8', t);

export function hash(x, y, salt = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return (h ^ (h >>> 16)) >>> 0;
}

export function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// ---- cache -------------------------------------------------------------
// Everything drawn once is kept here, oldest thrown out first when over the limit.
const LIMIT = globalThis.matchMedia?.('(pointer: coarse)').matches ? 120e6 : 260e6; // phones close pages that take too much
const cache = new Map();
let bytes = 0;
let frame = 0;
let budget = Infinity;
let spare = 0;

export function beginFrame(ms) {
  frame++;
  spare = 3; // even a slow machine makes some progress every frame
  budget = performance.now() + ms;
  if (bytes < LIMIT) return;
  const old = [...cache].filter(([, e]) => e.used < frame - 2).sort((a, b) => a[1].used - b[1].used);
  for (const [key, e] of old) {
    if (bytes < LIMIT * 0.8) break;
    cache.delete(key);
    bytes -= e.bytes;
  }
}
export const cacheBytes = () => bytes;
export const outOfTime = () => performance.now() > budget && spare-- <= 0;

export function cached(key, make) {
  let e = cache.get(key);
  if (!e) {
    const value = make();
    e = { value, used: 0, bytes: 4 * [value.img, value.shadow].reduce((n, c) => n + (c ? c.width * c.height : 0), 0) };
    cache.set(key, e);
    bytes += e.bytes;
  }
  e.used = frame;
  return e.value;
}
export const has = (key) => cache.has(key);

// ---- sprites -----------------------------------------------------------
export const SHADOW = { x: 0.72, y: 0.2 }; // where a point one pixel up lands on the ground; light comes from the left

const SCALES = [0.5, 1, 2, 4];
const sizeFor = (scale) => SCALES.find((s) => s >= scale * 0.98) ?? 4;
// Whether a sprite is still missing with no time left this frame to paint it.
export const busy = (name, scale) => !has(name + '@' + sizeFor(scale)) && outOfTime();

// `make()` returns { box:[l,t,r,b], paint, under?, over?, cast?, line?, rim?, halo?, seed }.
// under/over skip the heavy outline; `cast` draws a custom shadow, `cast:false` none.
export function sprite(name, scale, make) {
  const size = sizeFor(scale);
  if (busy(name, scale)) {
    // A zoom step needs every sprite again at once: borrow another size and catch up over the next frames.
    for (const s of SCALES) if (has(name + '@' + s)) return cached(name + '@' + s);
  }
  return cached(name + '@' + size, () => render(name, make(), size));
}

// The part of a sprite's box that has anything in it: empty margins still cost time to draw.
const bounds = new Map();
function trim(name, d) {
  if (bounds.has(name)) return bounds.get(name);
  const [l, t, r, b] = d.box;
  const c = newCanvas((r - l) / 2, (b - t) / 2);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.lineJoin = g.lineCap = 'round';
  for (const fn of [d.under, d.paint, d.over]) {
    if (!fn) continue;
    g.setTransform(0.5, 0, 0, 0.5, -l / 2, -t / 2);
    fn(g, makeRng(d.seed ?? 1));
  }
  const { data } = g.getImageData(0, 0, c.width, c.height);
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0, i = 3; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) {
    if (data[i] < 5) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const pad = (d.line ?? 1.3) + 2 + (d.halo?.[1] ?? 0);
  const even = (v) => 2 * Math.round(v / 2); // whole pixels at every scale
  const box = x1 < x0 ? d.box : [
    Math.max(l, even(l + x0 * 2 - pad)), Math.max(t, even(t + y0 * 2 - pad)),
    Math.min(r, even(l + x1 * 2 + 2 + pad)), Math.min(b, even(t + y1 * 2 + 2 + pad)),
  ];
  bounds.set(name, box);
  return box;
}

function render(name, d, s) {
  const [l, t, r, b] = trim(name, d);
  const w = r - l, h = b - t;
  const layer = (fn) => {
    const c = newCanvas(w * s, h * s);
    const g = c.getContext('2d');
    g.setTransform(s, 0, 0, s, -l * s, -t * s);
    g.lineJoin = g.lineCap = 'round';
    fn(g, makeRng(d.seed ?? 1));
    return c;
  };
  const body = layer(d.paint);
  const flat = (g) => g.setTransform(1, 0, 0, 1, 0, 0);

  // A lit left edge on everything keeps the light direction consistent.
  if (d.rim !== 0) {
    const edge = layer((g) => {
      flat(g);
      g.drawImage(body, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(body, 1.1 * s, 0.5 * s);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#fff4dc';
      g.fillRect(0, 0, w * s, h * s);
    });
    const g = body.getContext('2d');
    flat(g);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = d.rim ?? 0.4;
    g.drawImage(edge, 0, 0);
  }

  const img = layer((g, rng) => {
    const line = (d.line ?? 1.3) * s;
    if (line) {
      flat(g);
      for (let a = 0; a < 12; a++) g.drawImage(body, Math.cos(a * 0.5236) * line, Math.sin(a * 0.5236) * line);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = INK;
      g.fillRect(0, 0, w * s, h * s);
      g.globalCompositeOperation = 'destination-over';
    }
    if (d.halo) { // a coloured edge outside the ink, so one body stands clear of the next
      const c = layer((o) => {
        flat(o);
        for (let a = 0; a < 12; a++) o.drawImage(body, Math.cos(a * 0.5236) * (line + d.halo[1] * s), Math.sin(a * 0.5236) * (line + d.halo[1] * s));
        o.globalCompositeOperation = 'source-in';
        o.fillStyle = d.halo[0];
        o.fillRect(0, 0, w * s, h * s);
      });
      flat(g);
      g.drawImage(c, 0, 0);
    }
    if (d.under) {
      const under = layer(d.under);
      flat(g);
      g.drawImage(under, 0, 0);
    }
    g.globalCompositeOperation = 'source-over';
    flat(g);
    g.drawImage(body, 0, 0);
    if (d.over) {
      g.setTransform(s, 0, 0, s, -l * s, -t * s);
      d.over(g, rng);
    }
  });

  let shadow = null, sl = l, st = t;
  if (d.cast !== false) {
    const up = -t;
    const sr = r + up * SHADOW.x, sb = b + up * SHADOW.y;
    st = d.cast ? t / 2 : -6;
    shadow = newCanvas((sr - sl) * s / 2, (sb - st) * s / 2); // half size: shadows are soft anyway
    const g = shadow.getContext('2d');
    const k = s / 2;
    if ('filter' in g) g.filter = `blur(${1.3 * k}px)`;
    if (d.cast) {
      g.setTransform(k, 0, 0, k, -sl * k, -st * k);
      g.fillStyle = '#000';
      d.cast(g, makeRng(d.seed ?? 1));
    } else {
      g.setTransform(k, 0, -SHADOW.x * k, -SHADOW.y * k, -sl * k, -st * k);
      g.drawImage(body, l, t, w, h);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.filter = 'none';
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#0d0b10';
    g.fillRect(0, 0, shadow.width, shadow.height);
    shadow.w = sr - sl;
    shadow.h = sb - st;
  }
  return { img, shadow, l, t, w, h, sl, st };
}

// ---- ink ---------------------------------------------------------------
export function path(g, pts, closed = true) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (closed) g.closePath();
}
export function fill(g, pts, colour) {
  path(g, pts);
  g.fillStyle = colour;
  g.fill();
}
// A line drawn by an unsteady hand: broken into short pieces that wander and swell.
export function ink(g, pts, rng, w = 1, colour = INK, wobble = 0.5) {
  g.strokeStyle = colour;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 9));
    let px = ax, py = ay;
    for (let k = 1; k <= n; k++) {
      const j = k === n ? 0 : wobble;
      const x = ax + ((bx - ax) * k) / n + (rng() - 0.5) * 2 * j;
      const y = ay + ((by - ay) * k) / n + (rng() - 0.5) * 2 * j;
      g.lineWidth = w * (0.65 + rng() * 0.7);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(x, y);
      g.stroke();
      [px, py] = [x, y];
    }
  }
}
export const outline = (g, pts, rng, w, colour) => ink(g, [...pts, pts[0]], rng, w, colour);

export function hatch(g, x0, y0, x1, y1, rng, gap = 3.4, alpha = 0.4, slant = 0.7) {
  g.save();
  g.strokeStyle = INK;
  g.globalAlpha *= alpha;
  const h = y1 - y0;
  for (let x = x0 - Math.abs(h * slant); x < x1 + Math.abs(h * slant); x += gap * (0.7 + rng() * 0.6)) {
    const a = rng() * 0.35, b = 0.6 + rng() * 0.4;
    g.lineWidth = 0.5 + rng() * 0.6;
    g.beginPath();
    g.moveTo(x + h * slant * a, y0 + h * a);
    g.lineTo(x + h * slant * b, y0 + h * b);
    g.stroke();
  }
  g.restore();
}

// Tapered limb, for branches, roots and horns.
export function taper(g, ax, ay, bx, by, wa, wb, colour) {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const nx = -(by - ay) / len / 2, ny = (bx - ax) / len / 2;
  fill(g, [[ax + nx * wa, ay + ny * wa], [bx + nx * wb, by + ny * wb], [bx - nx * wb, by - ny * wb], [ax - nx * wa, ay - ny * wa]], colour);
  g.beginPath();
  g.arc(ax, ay, wa / 2, 0, 7);
  g.fill();
}

export function limb(g, pts, w, colour) {
  g.strokeStyle = colour;
  g.lineWidth = w;
  path(g, pts, false);
  g.stroke();
}
export function blob(g, x, y, rx, ry, colour, turn = 0) {
  g.fillStyle = colour;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, 7);
  g.fill();
}
// Trodden, darkened earth that seats a thing in the ground.
export function soil(g, x, y, rx, a = 0.55) {
  g.save();
  g.translate(x, y);
  g.scale(1, 0.5);
  const f = g.createRadialGradient(0, 0, rx * 0.3, 0, 0, rx);
  f.addColorStop(0, `rgba(26,20,16,${a})`);
  f.addColorStop(1, 'rgba(26,20,16,0)');
  g.fillStyle = f;
  g.fillRect(-rx, -rx, 2 * rx, 2 * rx);
  g.restore();
}
export function glow(g, x, y, r, colour = '255,150,60', a = 0.5) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${colour},${a})`);
  f.addColorStop(1, `rgba(${colour},0)`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// ---- empire marks ------------------------------------------------------
const SYMBOLS = {
  sword: [[[0, -10], [1.8, -7.5], [1.8, 3], [-1.8, 3], [-1.8, -7.5]], [[-5.5, 3], [5.5, 3], [5.5, 5], [-5.5, 5]], [[-1, 5], [1, 5], [1.8, 10], [-1.8, 10]]],
ember: [[[0, -10], [3.4, -4], [4, 2], [0, 6.4], [-4, 2], [-2.6, -2.4], [-0.6, -3.6]], [[-4.6, 4], [-10, -5], [-9.6, 1], [-7.4, 3.6], [-7.6, 6], [-4.6, 7], [-2, 9]], [[4.6, 4], [10, -5], [9.6, 1], [7.4, 3.6], [7.6, 6], [4.6, 7], [2, 9]]],
  fang: [[[-7, -8], [-1.5, -7], [-2, 1], [-4, 9], [-7, 0]], [[7, -8], [1.5, -7], [2, 1], [4, 9], [7, 0]]],
  crown: [[[-8, 6], [-8, -6], [-4, 0], [0, -9], [4, 0], [8, -6], [8, 6], [4, 8], [0, 6], [-4, 8]]],
};
export function symbol(g, empire, x, y, size, colour) {
  g.save();
  g.translate(x, y);
  g.scale(size / 20, size / 20);
  for (const part of SYMBOLS[EMPIRES[empire].symbol]) fill(g, part, colour);
  g.restore();
}
// The pale company needs a dark mark; the others carry a bone one.
export const markOn = (empire) => (empire === 0 ? '#2a211b' : '#eee3ca');

export function banner(g, empire, x, y, w, h, rng) {
  const c = EMPIRES[empire].colour;
  const pts = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h * 0.86], [x + w * 0.22, y + h * 0.78], [x + w * 0.1, y + h], [x - w * 0.2, y + h * 0.8], [x - w / 2, y + h * 0.92]];
  fill(g, pts, c);
  fill(g, [[x + w * 0.2, y], [x + w / 2, y], [x + w / 2, y + h * 0.86], [x + w * 0.22, y + h * 0.78]], dark(c, 0.3));
  symbol(g, empire, x, y + h * 0.4, w * 0.82, markOn(empire));
  outline(g, pts, rng, 0.9);
  g.fillStyle = INK;
  g.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 2.4);
}

// ---- isometric solids --------------------------------------------------
// x and y in tiles from the footprint's centre, z in pixels upward.
export const iso = (x, y, z = 0) => [(x - y) * 32, (x + y) * 16 - z];

function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length > 1 && turn(out.at(-2), out.at(-1), q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}

const UNIT = 36; // pixels along a wall per tile

// Draws solids up to `limit` pixels high, so one description serves both the finished
// building and every stage of its construction. In shadow mode it only casts.
export function solids(g, rng, { limit = Infinity, shadow = false } = {}) {
  const cast = (corners) => fill(g, hull(corners.map(([x, y, z]) => {
    const [sx, sy] = iso(x, y);
    return [sx + z * SHADOW.x, sy + z * SHADOW.y];
  })), '#000');

  const face = (origin, w, h, draw) => {
    g.save();
    g.transform(32 / UNIT, 16 / UNIT, 0, 1, origin[0], origin[1]);
    g.beginPath();
    g.rect(0, -h, w, h);
    g.clip();
    draw(g, w, h, rng);
    g.restore();
  };

  const api = {
    g, rng, shadow, limit,
    box(x0, y0, x1, y1, z0, h, tex, colour, top = pale(colour, 0.22)) {
      if (z0 >= limit) return;
      const cut = z0 + h > limit;
      h = Math.min(h, limit - z0);
      const z = z0 + h;
      if (shadow) return cast([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);
      const lit = [iso(x0, y1, z0), iso(x1, y1, z0), iso(x1, y1, z), iso(x0, y1, z)];
      const shade = [iso(x1, y1, z0), iso(x1, y0, z0), iso(x1, y0, z), iso(x1, y1, z)];
      const lid = [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z)];
      face(iso(x0, y1, z0), (x1 - x0) * UNIT, h, (c, w, fh) => tex(c, w, fh, rng, colour));
      this.dark(x1, y1, z0, y1 - y0, h, (c, w, fh) => {
        tex(c, w, fh, rng, dark(colour, 0.6));
        hatch(c, 0, -fh, w, 0, rng, 3.4, 0.6);
      });
      fill(g, lid, cut ? dark(top, 0.35) : top);
      outline(g, lit, rng, 1);
      outline(g, shade, rng, 1);
      outline(g, lid, rng, 0.9);
    },
    // Wall coordinates on the side facing right, starting at its front corner.
    dark(x1, y1, z, w, h, draw) {
      if (shadow || z >= limit) return;
      g.save();
      const [ox, oy] = iso(x1, y1, z);
      g.transform(32 / UNIT, -16 / UNIT, 0, 1, ox, oy);
      g.beginPath();
      g.rect(0, -Math.min(h, limit - z), w * UNIT, Math.min(h, limit - z));
      g.clip();
      draw(g, w * UNIT, h, rng);
      g.restore();
    },
    lit(x0, y1, z, w, h, draw) {
      if (shadow || z >= limit) return;
      face(iso(x0, y1, z), w * UNIT, Math.min(h, limit - z), (c) => draw(c, w * UNIT, h, rng));
    },
    teeth(x0, y0, x1, y1, z, colour, n, size = 0.13, h = 8) {
      if (z >= limit) return;
      const at = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0 - size) * t, y = y0 + (y1 - y0 - size) * t;
        at.push([x, y0], [x, y1 - size]);
        if (i && i < n) at.push([x0, y], [x1 - size, y]);
      }
      at.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
      for (const [x, y] of at) if (rng() > 0.06) this.box(x, y, x + size, y + size, z, h * (0.75 + rng() * 0.35), plain, colour);
    },
    tube(x, y, r, z0, h, colour, open = true) {
      if (z0 >= limit) return;
      h = Math.min(h, limit - z0);
      const [cx, cy] = iso(x, y, z0);
      const rx = r * 45.25, ry = r * 22.6;
      if (shadow) {
        const ring = [];
        for (let a = 0; a < 6.28; a += 0.5) for (const z of [z0, z0 + h]) ring.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]);
        return cast(ring);
      }
      const side = () => {
        g.beginPath();
        g.moveTo(cx - rx, cy - h);
        g.lineTo(cx - rx, cy);
        g.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
        g.lineTo(cx + rx, cy - h);
        g.ellipse(cx, cy - h, rx, ry, 0, 0, Math.PI);
        g.closePath();
      };
      g.save();
      side();
      const f = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
      f.addColorStop(0, colour);
      f.addColorStop(0.3, pale(colour, 0.16));
      f.addColorStop(0.58, dark(colour, 0.35));
      f.addColorStop(0.8, dark(colour, 0.72));
      f.addColorStop(1, dark(colour, 0.85));
      g.fillStyle = f;
      g.fill();
      g.clip();
      let odd = 0;
      for (let z = 0; z < h; z += 6.5) {
        g.strokeStyle = INK;
        g.globalAlpha = 0.5;
        g.lineWidth = 0.6 + rng() * 0.3;
        g.beginPath();
        g.ellipse(cx, cy - z, rx, ry, 0, 0.05, Math.PI - 0.05);
        g.stroke();
        odd ^= 1;
        for (let a = 0.25 + odd * 0.22; a < 3; a += 0.45) {
          const jx = cx + Math.cos(a) * rx, jy = cy - z + Math.sin(a) * ry;
          if (rng() < 0.25) {
            g.globalAlpha = 0.16;
            g.fillStyle = rng() < 0.5 ? INK : '#fff';
            g.fillRect(jx - rx * 0.2, jy - 6, rx * 0.38, 6);
          }
          g.globalAlpha = 0.45;
          g.beginPath();
          g.moveTo(jx, jy);
          g.lineTo(jx, jy - 6.5);
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      hatch(g, cx + rx * 0.2, cy - h, cx + rx, cy + ry, rng, 3.2, 0.45, 0.15);
      g.restore();
      side();
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.stroke();
      if (open) {
        blob(g, cx, cy - h, rx, ry, pale(colour, 0.15));
        blob(g, cx, cy - h + 1, rx * 0.72, ry * 0.72, dark(colour, 0.6));
        g.beginPath();
        g.ellipse(cx, cy - h, rx, ry, 0, 0, 7);
        g.stroke();
      }
    },
    crown(x, y, r, z, colour, h = 8, n = 9) {
      const at = Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.283) * r - 0.06, y + Math.sin((i / n) * 6.283) * r - 0.06]);
      at.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
      for (const [px, py] of at) this.box(px, py, px + 0.13, py + 0.13, z, h * (0.7 + rng() * 0.4), plain, colour);
    },
    cone(x, y, r, z, h, colour) {
      if (z + h * 0.4 > limit) return;
      const [cx, cy] = iso(x, y, z);
      const rx = r * 45.25, ry = r * 22.6;
      if (shadow) {
        const ring = [[x, y, z + h]];
        for (let a = 0; a < 6.28; a += 0.5) ring.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]);
        return cast(ring);
      }
      const lean = (rng() - 0.5) * 3;
      g.save();
      g.beginPath();
      g.moveTo(cx - rx, cy);
      g.quadraticCurveTo(cx - rx * 0.3, cy - h * 0.45, cx + lean, cy - h);
      g.quadraticCurveTo(cx + rx * 0.3, cy - h * 0.45, cx + rx, cy);
      g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
      g.closePath();
      const f = g.createLinearGradient(cx - rx, 0, cx + rx, 0);
      f.addColorStop(0, pale(colour, 0.12));
      f.addColorStop(0.35, pale(colour, 0.2));
      f.addColorStop(0.6, dark(colour, 0.3));
      f.addColorStop(1, dark(colour, 0.65));
      g.fillStyle = f;
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.stroke();
      g.clip();
      for (let t = 0.1; t < 0.95; t += 5 / h) {
        const k = (1 - t) ** 1.35;
        g.lineWidth = 0.7;
        g.globalAlpha = 0.6;
        for (let a = 0; a < Math.PI; a += 0.28) {
          const x0 = cx + Math.cos(a) * rx * k + lean * t, y0 = cy - h * t + Math.sin(a) * ry * k;
          const x1 = cx + Math.cos(a + 0.28) * rx * k + lean * t, y1 = cy - h * t + Math.sin(a + 0.28) * ry * k;
          g.beginPath();
          g.moveTo(x0, y0);
          g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 1.8 * k + rng(), x1, y1);
          g.stroke();
        }
      }
      g.restore();
      ink(g, [[cx + lean, cy - h + 1], [cx + lean, cy - h - 8]], rng, 1.6);
    },
    // Four-sided steep roof.
    hip(x0, y0, x1, y1, z, h, colour, tex = shingles) {
      if (z + h * 0.4 > limit) return;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      if (shadow) return cast([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [mx, my, z + h]]);
      const top = iso(mx, my, z + h);
      const slope = (a, b, c) => {
        g.save();
        path(g, [a, b, top]);
        g.clip();
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const len = Math.hypot(top[0] - mid[0], top[1] - mid[1]);
        g.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (mid[0] - top[0]) / len, (mid[1] - top[1]) / len, a[0], a[1]);
        tex(g, w, len, rng, c);
        g.restore();
        outline(g, [a, b, top], rng, 1.2);
      };
      slope(iso(x0, y1, z), iso(x1, y1, z), colour);
      slope(iso(x1, y1, z), iso(x1, y0, z), dark(colour, 0.62));
    },
    // Pitched roof with its ridge along x; the lit slope faces left, the gable end faces right.
    gable(x0, y0, x1, y1, z, h, colour, wall, sag = 3) {
      if (z >= limit) return;
      const my = (y0 + y1) / 2;
      if (z + h * 0.7 > limit) { // rafters only
        if (shadow) return;
        for (let x = x0 + 0.1; x <= x1; x += (x1 - x0 - 0.2) / 4) {
          ink(g, [iso(x, y0, z), iso(x, my, z + h), iso(x, y1, z)], rng, 2.2, '#6d5a45');
        }
        return ink(g, [iso(x0, my, z + h), iso(x1, my, z + h)], rng, 2.2, '#6d5a45');
      }
      if (shadow) return cast([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, my, z + h], [x1, my, z + h]]);
      const end = [iso(x1 - 0.12, y1 - 0.08, z), iso(x1 - 0.12, y0 + 0.08, z), iso(x1 - 0.12, my, z + h - 3)];
      fill(g, end, dark(wall, 0.62));
      g.save();
      path(g, end);
      g.clip();
      hatch(g, end[0][0], end[2][1], end[1][0], end[0][1], rng, 3, 0.5);
      g.restore();
      const a = iso(x0, y1, z), b = iso(x1, y1, z), c = iso(x1, my, z + h), d = iso(x0, my, z + h);
      const mid = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2 + sag];
      const slope = [a, b, c, mid, d];
      g.save();
      path(g, slope);
      g.clip();
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const len = Math.hypot(d[0] - a[0], d[1] - a[1]);
      g.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (a[0] - d[0]) / len, (a[1] - d[1]) / len, a[0], a[1]);
      shingles(g, w, len, rng, colour);
      g.restore();
      outline(g, slope, rng, 1.3);
      // thick barge board along the gable
      const e = iso(x1, y0, z);
      ink(g, [b, c, e], rng, 3.4, INK);
      ink(g, [b, c, e], rng, 1.6, '#7b6a55');
    },
  };
  return api;
}

// ---- surfaces: drawn in wall coordinates, x 0..w, y -h..0 --------------
export function plain(c, w, h, rng, colour) {
  c.fillStyle = colour;
  c.fillRect(0, -h, w, h);
}
export function stone(c, w, h, rng, colour) {
  plain(c, w, h, rng, colour);
  let row = 0;
  for (let y = 0; y > -h; y -= 6.5, row++) {
    for (let x = row % 2 ? -5 : 0; x < w;) {
      const bw = 8 + rng() * 9;
      const r = rng();
      c.fillStyle = r < 0.3 ? dark(colour, 0.16 + rng() * 0.12) : r > 0.72 ? pale(colour, 0.08 + rng() * 0.12) : colour;
      c.fillRect(x, y - 6.5, bw, 6.5);
      c.strokeStyle = INK;
      c.globalAlpha = 0.5;
      c.lineWidth = 0.7;
      if (rng() < 0.86) c.strokeRect(x, y - 6.5, bw, 6.5);
      c.globalAlpha = 1;
      x += bw;
    }
  }
  // soot and damp creeping up from the ground, streaks from the top
  const f = c.createLinearGradient(0, -h, 0, 0);
  f.addColorStop(0, 'rgba(20,17,14,0.12)');
  f.addColorStop(0.35, 'rgba(20,17,14,0)');
  f.addColorStop(1, 'rgba(20,17,14,0.4)');
  c.fillStyle = f;
  c.fillRect(0, -h, w, h);
  c.fillStyle = INK;
  for (let x = rng() * 14; x < w; x += 8 + rng() * 22) {
    c.globalAlpha = 0.12 + rng() * 0.14;
    c.fillRect(x, -h, 0.8 + rng() * 2, h * (0.15 + rng() * 0.4));
  }
  c.globalAlpha = 1;
}
export function timber(c, w, h, rng, colour) { // plaster between crooked beams
  plain(c, w, h, rng, colour);
  for (let i = 0; i < w * h / 60; i++) {
    c.fillStyle = rng() < 0.6 ? dark(colour, 0.2) : pale(colour, 0.15);
    c.globalAlpha = 0.5;
    c.fillRect(rng() * w, -rng() * h, 2 + rng() * 5, 1 + rng() * 2);
  }
  c.globalAlpha = 1;
  const beam = (pts) => {
    ink(c, pts, rng, 4.4, INK);
    ink(c, pts, rng, 2.8, dark('#6b5540', parseInt(colour.slice(1, 3), 16) < 130 ? 0.5 : 0));
  };
  const n = Math.max(2, Math.round(w / 17));
  for (let i = 0; i < n; i++) if (i % 2 === 0) beam([[(i * w) / n + 2, 0], [((i + 1) * w) / n - 2, -h]]);
  for (let i = 0; i <= n; i++) beam([[(i * w) / n, 0], [(i * w) / n, -h]]);
  beam([[0, -1.5], [w, -1.5]]);
  beam([[0, -h + 1], [w, -h + 1]]);
}
export function planks(c, w, h, rng, colour) {
  for (let x = 0; x < w;) {
    const bw = 4 + rng() * 3;
    c.fillStyle = mix(colour, rng() < 0.5 ? '#17130f' : '#c9b99a', rng() * 0.25);
    c.fillRect(x, -h, bw, h);
    ink(c, [[x, 0], [x, -h]], rng, 0.8);
    x += bw;
  }
}
export function shingles(c, w, h, rng, colour) {
  plain(c, w + 60, h + 10, rng, colour);
  c.fillRect(-60, -h - 10, 60, h + 20);
  for (let y = 0; y > -h - 6; y -= 5.5) {
    for (let x = -60 + rng() * 4; x < w + 60;) {
      const bw = 4.5 + rng() * 4;
      const drop = rng() * 1.8;
      c.fillStyle = mix(colour, rng() < 0.55 ? '#17130f' : '#cfc3aa', rng() * 0.3);
      c.fillRect(x, y - 6, bw, 6 + drop);
      c.strokeStyle = INK;
      c.globalAlpha = 0.65;
      c.lineWidth = 0.6;
      c.strokeRect(x, y - 6, bw, 6 + drop);
      c.globalAlpha = 1;
      x += bw;
    }
  }
}
