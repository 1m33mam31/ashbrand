// Curves and brush strokes for everything drawn from life: portraits, captains, soldiers, beasts.
import { INK, fill, path } from './art.js';

// Points are [x, y] and flow into each other; [x, y, 1] is a hard corner.
function trace(g, pts, closed) {
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = p1[2] ? [(p2[0] - p1[0]) / 3, (p2[1] - p1[1]) / 3] : [(p2[0] - p0[0]) / 6, (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? [(p2[0] - p1[0]) / 3, (p2[1] - p1[1]) / 3] : [(p3[0] - p1[0]) / 6, (p3[1] - p1[1]) / 6];
    g.bezierCurveTo(p1[0] + c1[0], p1[1] + c1[1], p2[0] - c2[0], p2[1] - c2[1], p2[0], p2[1]);
  }
  if (closed) g.closePath();
}
export const curve = (g, pts, closed = true) => trace(g, pts, closed);

export function within(g, pts, draw) {
  g.save();
  curve(g, pts);
  g.clip();
  draw(g);
  g.restore();
}

// A filled shape with ink round it, heavier on the side away from the light.
// `parts` are [points, colour] painted inside it.
export function form(g, pts, colour, parts = [], w = 2) {
  g.save();
  g.translate(w * 0.55, w * 0.5);
  curve(g, pts);
  g.fillStyle = g.strokeStyle = INK;
  g.lineWidth = w;
  g.fill();
  g.stroke();
  g.restore();
  curve(g, pts);
  g.fillStyle = colour;
  g.fill();
  if (parts.length) within(g, pts, () => {
    for (const [p, c] of parts) {
      curve(g, p);
      g.fillStyle = c;
      g.fill();
    }
  });
  curve(g, pts);
  g.strokeStyle = INK;
  g.lineWidth = w * 0.8;
  g.stroke();
}

function sample(pts, step) {
  const out = [];
  const at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let t = 0; t < 1; t += step) {
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)));
    }
  }
  out.push(at(pts.length - 1));
  return out;
}

// One stroke of a loaded brush: thin, swelling, thin. `peak` is where it is thickest.
export function brush(g, pts, w, colour = INK, peak = 0.45) {
  const line = sample(pts, pts.length > 2 ? 0.125 : 0.25);
  const n = line.length - 1;
  const left = [], right = [];
  line.forEach(([x, y], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = i / n;
    const k = (w / 2) * Math.max(0.06, Math.sin((t < peak ? t / peak : (1 - t) / (1 - peak)) * Math.PI / 2) ** 0.8);
    left.push([x - ((b[1] - a[1]) / len) * k, y + ((b[0] - a[0]) / len) * k]);
    right.unshift([x + ((b[1] - a[1]) / len) * k, y - ((b[0] - a[0]) / len) * k]);
  });
  fill(g, [...left, ...right], colour);
}

// Short strokes side by side along a line, all pulling the same way.
export function strokes(g, from, to, pull, n, w, rng, colour = INK) {
  for (let i = 0; i < n; i++) {
    const t = (i + rng() * 0.6) / n, k = 0.55 + rng() * 0.6;
    const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t;
    brush(g, [[x, y], [x + pull[0] * k * 0.5 + (rng() - 0.5) * 2, y + pull[1] * k * 0.5], [x + pull[0] * k, y + pull[1] * k]], w * (0.6 + rng() * 0.7), colour, 0.2);
  }
}

// ---- small figures -----------------------------------------------------
export function edged(g, pts, colour, w = 1.1) {
  fill(g, pts, colour);
  path(g, pts);
  g.strokeStyle = INK;
  g.lineWidth = w;
  g.stroke();
}
