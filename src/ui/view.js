import { BUILDINGS, UNITS } from '../sim/data.js';
import { makeRng } from '../sim/map.js';
import { BLOOD, BONE, EMPIRES, INK, beginFrame, blob, cached, dark, fill, hash, hatch, iso, limb, markOn, mix, newCanvas, path, sprite, symbol } from './art.js';
import { CHIMNEYS, FLAGS, OUTLINES, STAGES, VARIANTS, buildingHeight, buildingSprite } from './art-buildings.js';
import { VOID, drawGround, toneOf } from './art-ground.js';
import { TREES, berrySprite, deerSprite, mineSprite, planRuins, ruinSprite, treeSprite } from './art-nature.js';
import { ANIMS, bust, unitSprite } from './art-units.js';

export { EMPIRES };

// ---- where things are --------------------------------------------------
export function toScreen(cam, x, y) {
  return {
    x: ((x - y) - (cam.x - cam.y)) * 32 * cam.zoom + cam.w / 2,
    y: ((x + y) - (cam.x + cam.y)) * 16 * cam.zoom + cam.h / 2,
  };
}
export function toTile(cam, sx, sy) {
  const a = (sx - cam.w / 2) / (32 * cam.zoom) + cam.x - cam.y;
  const b = (sy - cam.h / 2) / (16 * cam.zoom) + cam.x + cam.y;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

// The minimap is the whole map as a diamond, turned like the main view.
const SIZE = 128;
const onMinimap = (x, y, w, h) => [((x - y) / SIZE + 1) * w / 2, ((x + y + 1) / (2 * SIZE)) * h];
export function minimapToTile(mx, my, w, h) {
  const a = ((2 * mx) / w - 1) * SIZE, b = (my / h) * 2 * SIZE - 1;
  const keepIn = (v) => Math.max(0, Math.min(SIZE - 1, v));
  return { x: keepIn((a + b) / 2), y: keepIn((b - a) / 2) };
}

// Centre of an entity in tiles, between the last tick and this one for units.
function place(e, ui) {
  if (e.kind === 'building') {
    const half = (BUILDINGS[e.type].size - 1) / 2;
    return { x: e.x + half, y: e.y + half };
  }
  const p = e.kind === 'unit' && ui?.prev?.get(e.id);
  if (!p) return e;
  const a = ui.alpha ?? 1;
  return { x: p.x + (e.x - p.x) * a, y: p.y + (e.y - p.y) * a };
}
const treeSize = (e) => 0.86 + (hash(e.x, e.y, 3) % 100) / 330;

// ---- picking -----------------------------------------------------------
const box = (l, t, r, b) => [[l, t], [r, t], [r, b], [l, b]];
const SHAPES = {
  villager: box(-11, -40, 12, 6),
  hero: box(-19, -64, 20, 7),
  tree: [[-9, 7], [-8, -28], [-24, -40], [-16, -72], [0, -88], [16, -72], [24, -40], [8, -28], [9, 7]],
  berries: box(-27, -27, 27, 13),
  deer: box(-19, -46, 28, 5),
  mine: [[-34, 10], [-30, -22], [-8, -42], [14, -48], [32, -22], [34, 10], [4, 19]],
};
function within(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
function hits(e, dx, dy, zoom) { // dx, dy: pixels at zoom 1 from the entity's base point
  if (e.kind === 'building') {
    const half = BUILDINGS[e.type].size / 2;
    if (Math.abs(dx) / 32 + Math.abs(dy) / 16 <= half * 2) return true;
    const tall = e.progress >= 1 ? Infinity : 8 + e.progress * buildingHeight(e.type);
    return -dy < tall && within(OUTLINES[e.type], dx, dy);
  }
  if (e.type === 'tree') { const s = treeSize(e); return within(SHAPES.tree, dx / s, dy / s); }
  if (e.kind === 'unit') { // a little forgiving when zoomed out
    const pad = Math.max(0, 5 / zoom - 5);
    const [[l, t], , [r, b]] = SHAPES[e.type];
    return dx >= l - pad && dx <= r + pad && dy >= t - pad && dy <= b + pad;
  }
  return within(SHAPES[e.type], dx, dy);
}
export function pick(state, cam, sx, sy, ui) {
  let best = null, rank = -Infinity;
  for (const e of state.entities.values()) {
    const p = place(e, ui);
    const s = toScreen(cam, p.x, p.y);
    if (!hits(e, (sx - s.x) / cam.zoom, (sy - s.y) / cam.zoom, cam.zoom)) continue;
    const score = p.x + p.y + (e.kind === 'unit' ? 1e6 : e.type === 'farm' ? -1e6 : 0);
    if (score > rank) [best, rank] = [e, score];
  }
  return best;
}

// ---- how each thing looks right now ------------------------------------
const facing = new WeakMap();
const WORK = { tree: 'chop', mine: 'mine', berries: 'pick', deer: 'carve', farm: 'farm' };
function unitLook(e, state, ui, clock) {
  let f = facing.get(e);
  if (!f) facing.set(e, f = { left: hash(e.id, 1) % 2 === 0, back: false });
  const p = ui.prev?.get(e.id);
  let dx = p ? e.x - p.x : 0, dy = p ? e.y - p.y : 0;
  let anim = 'idle';
  if (Math.abs(dx) + Math.abs(dy) > 0.002) anim = 'walk';
  else if (e.order?.targetId != null && !e.path?.length) {
    const target = state.entities.get(e.order.targetId);
    if (target) {
      anim = e.order.type === 'construct' ? 'hammer' : WORK[target.type] ?? 'idle';
      const c = place(target);
      dx = c.x - e.x;
      dy = c.y - e.y;
    }
  }
  const right = dx - dy, down = dx + dy;
  if (Math.abs(right) > 0.02) f.left = right < 0;
  if (Math.abs(right) + Math.abs(down) > 0.02) f.back = down < -0.02;
  if (e.type === 'hero' && anim !== 'walk') anim = 'idle';
  const { frames, ms } = ANIMS[anim];
  const frame = Math.floor(((clock / ms + (hash(e.id, 7) % 100) / 100) % 1) * frames);
  return { anim, frame, left: f.left, view: f.back ? 'back' : 'front' };
}

const ruins = new WeakMap();
function ruinsOf(map) {
  let list = ruins.get(map);
  if (!list) ruins.set(map, list = planRuins(map));
  return list;
}
const stageOf = (e) => (e.progress >= 1 ? STAGES : Math.max(0, Math.min(STAGES - 1, Math.floor(e.progress * STAGES))));
const variantOf = (e) => hash(e.x, e.y, 11) % VARIANTS[e.type];

function still() {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

// ---- small marks -------------------------------------------------------
function ring(ctx, x, y, r, colour, w, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r / 2, 0, 0, 7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 1.8;
  ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
// Corner brackets around a footprint.
function brackets(ctx, x, y, half, colour, w) {
  const c = [iso(-half, -half), iso(half, -half), iso(half, half), iso(-half, half)];
  for (const [col, lw] of [[INK, w + 2], [colour, w]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    for (let i = 0; i < 4; i++) {
      const [px, py] = c[i], [ax, ay] = c[(i + 3) % 4], [bx, by] = c[(i + 1) % 4];
      path(ctx, [[x + px + (ax - px) * 0.28, y + py + (ay - py) * 0.28], [x + px, y + py], [x + px + (bx - px) * 0.28, y + py + (by - py) * 0.28]], false);
      ctx.stroke();
    }
  }
}
const RADIUS = { villager: 14, hero: 24, tree: 18, berries: 29, deer: 21, mine: 36 };
function circle(ctx, e, x, y, colour, w, alpha) {
  if (e.kind === 'building') brackets(ctx, x, y, BUILDINGS[e.type].size / 2 + 0.06, colour, w);
  else ring(ctx, x, y + 1, RADIUS[e.type], colour, w, alpha);
}
function bar(ctx, x, y, w, share, colour) {
  ctx.fillStyle = INK;
  ctx.fillRect(x - w / 2 - 1.2, y - 1.2, w + 2.4, 5.6);
  ctx.fillStyle = '#4a4038';
  ctx.fillRect(x - w / 2, y, w, 3.2);
  ctx.fillStyle = colour;
  ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, share)), 3.2);
}
function wavingFlag(ctx, empire, x, y, w, h, now, pole) {
  const c = EMPIRES[empire].colour;
  limb(ctx, [[x, y + pole], [x, y - 2]], 3.4, INK);
  limb(ctx, [[x, y + pole], [x, y - 2]], 1.5, '#a08a6c');
  const lift = (t) => Math.sin(now / 330 + t * 4.2 + x) * 3.2 * t;
  const top = [], low = [];
  for (let t = 0; t <= 1.001; t += 0.2) {
    top.push([x + w * t, y + lift(t)]);
    low.unshift([x + w * t * (t > 0.9 ? 0.86 : 1), y + h * (1 - t * 0.12) + lift(t)]);
  }
  const pts = [...top, ...low];
  fill(ctx, pts, c);
  ctx.save();
  path(ctx, pts);
  ctx.clip();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = INK;
  ctx.fillRect(x + w * (0.45 + Math.sin(now / 330) * 0.08), y - 6, w * 0.2, h + 12);
  ctx.restore();
  symbol(ctx, empire, x + w * 0.42, y + h * 0.5 + lift(0.42), h * 0.72, markOn(empire));
  path(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}
function put(ctx, s, x, y, k = 1) {
  ctx.drawImage(s.img, x + s.l * k, y + s.t * k, s.w * k, s.h * k);
}
function putFlipped(ctx, s, x, y, left) {
  if (!left) return put(ctx, s, x, y);
  ctx.transform(-1, 0, 0, 1, 2 * x, 0); // its own inverse
  put(ctx, s, x, y);
  ctx.transform(-1, 0, 0, 1, 2 * x, 0);
}
function putShadow(ctx, s, x, y, k = 1) {
  if (s.shadow) ctx.drawImage(s.shadow, x + s.sl * k, y + s.st * k, s.shadow.w * k, s.shadow.h * k);
}
function reddened(s, name) {
  return cached('red ' + name, () => {
    const img = newCanvas(s.img.width, s.img.height);
    const g = img.getContext('2d');
    g.drawImage(s.img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.62;
    g.fillStyle = BLOOD;
    g.fillRect(0, 0, img.width, img.height);
    return { ...s, img };
  });
}

// ---- the picture -------------------------------------------------------
export function draw(ctx, state, cam, ui) {
  beginFrame(7);
  const { zoom, w, h } = cam;
  const now = ui.now ?? 0;
  const calm = still();
  const clock = (state.tick + (ui.alpha ?? 0)) * 50; // people move in game time, so they freeze when paused
  const ratio = ctx.getTransform().a || 1;
  const scale = zoom * ratio;
  const hint = 1 / Math.min(1.5, Math.max(0.6, zoom)); // keeps rings and bars readable at any zoom

  ctx.save();
  ctx.fillStyle = VOID;
  ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = 'round';
  // From here on, one unit is one pixel at zoom 1 with tile (0,0) at the origin.
  const snap = (v) => Math.round(v * ratio) / ratio;
  const ox = snap(w / 2 - (cam.x - cam.y) * 32 * zoom), oy = snap(h / 2 - (cam.x + cam.y) * 16 * zoom);
  ctx.translate(ox, oy);
  ctx.scale(zoom, zoom);
  const view = { l: -ox / zoom, t: -oy / zoom, r: (w - ox) / zoom, b: (h - oy) / zoom };
  drawGround(ctx, state.map, view, scale);

  // Gather what is on screen.
  const list = [], flat = [], tall = [], bars = [];
  const seen = (x, y, side, up, down) => x > view.l - side && x < view.r + side && y > view.t - down && y < view.b + up;
  for (const e of state.entities.values()) {
    const c = place(e, ui);
    const x = (c.x - c.y) * 32, y = (c.x + c.y) * 16;
    if (e.kind === 'building') {
      if (!seen(x, y, 300, 250, 100)) continue;
      const s = buildingSprite(e.type, e.empire, scale, stageOf(e), variantOf(e));
      const item = { e, x, y, s, k: 1, key: c.x + c.y };
      if (e.type === 'farm') flat.push(item);
      else { list.push(item); tall.push(item); }
    } else if (seen(x, y, 90, 100, 40)) {
      if (e.kind === 'unit') {
        const look = unitLook(e, state, ui, clock);
        const s = unitSprite(e.type, e.empire, scale, look.view, look.anim, look.frame, e.type === 'hero' ? 0 : e.id % 3);
        list.push({ e, x, y, s, k: 1, key: c.x + c.y + 0.01, left: look.left });
      } else {
        const n = hash(e.x, e.y, 2);
        let s, k = 1;
        if (e.type === 'tree') { s = treeSprite(n % TREES, scale); k = treeSize(e); }
        else if (e.type === 'berries') s = berrySprite(n % 3, scale);
        else if (e.type === 'mine') s = mineSprite(n % 2, scale);
        else s = deerSprite((Math.floor(now / 4000 + (n % 100) / 25) % 3 ? 1 : 0), scale);
        list.push({ e, x, y, s, k, key: c.x + c.y, left: e.type === 'deer' && n % 2 === 0 });
      }
    }
  }
  for (const r of ruinsOf(state.map)) {
    const x = (r.x - r.y) * 32, y = (r.x + r.y) * 16;
    if (seen(x, y, 90, 100, 40)) list.push({ x, y, s: ruinSprite(r.kind, r.variant, scale), k: 1, key: r.x + r.y });
  }
  list.sort((a, b) => a.key - b.key);

  // On the ground: fields, shadows, rings, order marks.
  for (const i of flat) put(ctx, i.s, i.x, i.y);
  ctx.globalAlpha = 0.42;
  for (const i of list) putShadow(ctx, i.s, i.x, i.y, i.k);
  ctx.globalAlpha = 1;
  for (const i of [...flat, ...list]) {
    if (!i.e) continue;
    const chosen = ui.selected?.has(i.e.id);
    if (chosen) circle(ctx, i.e, i.x, i.y, '#e8382f', 2.6 * hint);
    else if (ui.hover === i.e.id) circle(ctx, i.e, i.x, i.y, BONE, 1.5 * hint, 0.85);
  }
  for (const m of ui.marks ?? []) {
    const t = (now - m.at) / 600;
    if (t < 0 || t >= 1) continue;
    const x = (m.x - m.y) * 32, y = (m.x + m.y) * 16;
    const colour = { move: BONE, gather: '#f0a540', build: '#cfe0ea', rally: EMPIRES[0].colour }[m.type] ?? BONE;
    ring(ctx, x, y, 7 + 19 * (1 - t) ** 2, colour, 2.4 * hint, 1 - t * t);
    ctx.globalAlpha = 1 - t * t;
    for (let a = 0; a < 4; a++) { // four darts closing in
      const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][a];
      const d = 13 + 17 * (1 - t);
      const p = (u, v) => [x + dx * u - dy * v, y + (dy * u + dx * v) / 2];
      const dart = [p(d - 8, 0), p(d + 4, 5), p(d + 4, -5)];
      fill(ctx, dart, colour);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      path(ctx, dart);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Everything that stands, back to front.
  for (const i of list) {
    if (i.k !== 1) put(ctx, i.s, i.x, i.y, i.k);
    else putFlipped(ctx, i.s, i.x, i.y, i.left);
    const e = i.e;
    if (!e) continue;
    if (e.kind === 'building' && e.progress >= 1 && FLAGS[e.type]) {
      const [fx, fy] = FLAGS[e.type];
      wavingFlag(ctx, e.empire, i.x + fx, i.y + fy - 26, 40, 24, calm ? 0 : now, 26);
    }
    if (e.type === 'mine' && !calm) sparkle(ctx, i, now);
  }
  // People behind a building show through faintly, so they are never lost.
  for (const i of list) {
    if (i.e?.kind !== 'unit') continue;
    if (!tall.some((b) => b.key > i.key && hits(b.e, i.x - b.x, i.y - 12 - b.y, zoom))) continue;
    ctx.globalAlpha = 0.45;
    putFlipped(ctx, i.s, i.x, i.y, i.left);
    ctx.globalAlpha = 1;
  }

  if (!calm) for (const i of tall) if (i.e.progress >= 1) smoke(ctx, i, scale, now);

  for (const i of [...flat, ...list]) {
    const e = i.e;
    if (!e || e.kind === 'resource') continue;
    const chosen = ui.selected?.has(e.id);
    const up = e.kind === 'building' ? (e.progress >= 1 || e.type === 'farm' ? buildingHeight(e.type) : 30 + e.progress * buildingHeight(e.type)) + 12 : e.type === 'hero' ? 74 : 47;
    const max = (e.kind === 'building' ? BUILDINGS : UNITS)[e.type].hp;
    const wide = e.kind === 'building' ? BUILDINGS[e.type].size * 24 : 24;
    if (e.kind === 'building' && e.progress < 1) bars.push([i.x, i.y - up, wide, e.progress, '#d8b46a']);
    else if (chosen || e.hp < max - 0.5) {
      const share = e.hp / max;
      bars.push([i.x, i.y - up, wide, share, share > 0.6 ? '#9cb26a' : share > 0.3 ? '#dc9a3c' : '#d8382e']);
    }
    if (chosen && e.rally) {
      const x = (e.rally.x - e.rally.y) * 32, y = (e.rally.x + e.rally.y) * 16;
      ctx.setLineDash([5, 6]);
      ctx.globalAlpha = 0.65;
      limb(ctx, [[i.x, i.y], [x, y]], 1.6 * hint, BONE);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ring(ctx, x, y, 8, BONE, 1.4);
      wavingFlag(ctx, e.empire, x, y - 34, 22, 14, calm ? 0 : now, 34);
    }
  }
  for (const b of bars) bar(ctx, ...b);

  // Planned buildings: orders not yet acted on, and the one under the cursor.
  const preview = (p, bad, alpha) => {
    const half = BUILDINGS[p.building].size / 2;
    const cx = p.x + half - 0.5, cy = p.y + half - 0.5;
    const x = (cx - cy) * 32, y = (cx + cy) * 16;
    const s = buildingSprite(p.building, 0, scale, STAGES, hash(p.x, p.y, 11) % VARIANTS[p.building]);
    ctx.globalAlpha = 0.32;
    const base = [iso(-half, -half), iso(half, -half), iso(half, half), iso(-half, half)].map(([a, b]) => [x + a, y + b]);
    fill(ctx, base, bad ? BLOOD : BONE);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = bad ? '#ff5a4a' : '#fff6df';
    ctx.lineWidth = 2 * hint;
    path(ctx, base);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    put(ctx, bad ? reddened(s, `${p.building}${s.img.width}`) : s, x, y);
    ctx.globalAlpha = 1;
  };
  for (const p of ui.pendingBuilds ?? []) preview(p, false, 0.4);
  if (ui.ghost) preview(ui.ghost, !!ui.ghost.reason, 0.72);

  ctx.textAlign = 'center';
  ctx.font = `700 ${17 * hint}px Georgia, serif`;
  for (const f of ui.floats ?? []) {
    const t = (now - f.at) / 1300;
    if (t < 0 || t >= 1) continue;
    const x = (f.x - f.y) * 32, y = (f.x + f.y) * 16 - 40 - 30 * (1 - (1 - t) ** 2);
    ctx.globalAlpha = Math.min(1, 2.4 * (1 - t));
    ctx.lineWidth = 4 * hint;
    ctx.strokeStyle = INK;
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = '#f7e6bd';
    ctx.fillText(f.text, x, y);
  }
  ctx.restore();

  ctx.save();
  if (!calm) ash(ctx, cam, now);
  const shade = cached('vignette', () => {
    const img = newCanvas(256, 144);
    const g = img.getContext('2d');
    g.scale(256, 144);
    const f = g.createRadialGradient(0.5, 0.48, 0.36, 0.5, 0.5, 0.78);
    f.addColorStop(0, 'rgba(12,9,12,0)');
    f.addColorStop(1, 'rgba(12,9,12,0.5)');
    g.fillStyle = f;
    g.fillRect(0, 0, 1, 1);
    return { img };
  }).img;
  ctx.drawImage(shade, 0, 0, w, h);
  if (ui.dragBox) {
    const { x0, y0, x1, y1 } = ui.dragBox;
    const b = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
    ctx.fillStyle = 'rgba(230,220,195,0.12)';
    ctx.fillRect(...b);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(...b);
    ctx.strokeStyle = BONE;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(...b);
  }
  ctx.restore();
}

function sparkle(ctx, i, now) {
  for (let n = 0; n < 3; n++) {
    const t = (now / 1700 + n / 3 + (i.x % 7) / 7) % 1;
    const size = Math.sin(t * Math.PI) * 6 - 2;
    if (size <= 0) continue;
    const [x, y] = [[-6, -36], [3, -46], [23, -6]][n];
    fill(ctx, [[0, -size], [size * 0.2, -size * 0.2], [size, 0], [size * 0.2, size * 0.2], [0, size], [-size * 0.2, size * 0.2], [-size, 0], [-size * 0.2, -size * 0.2]].map(([a, b]) => [i.x + x + a, i.y + y + b]), '#ffffff');
  }
}

function smoke(ctx, i, scale, now) {
  const at = CHIMNEYS[i.e.type];
  if (!at) return;
  const [dx, dy] = at[variantOf(i.e) % at.length];
  const big = i.e.type === 'keep' ? 1.5 : 1;
  for (let n = 0; n < 6; n++) {
    const t = (now / 5200 + n / 6 + (hash(i.e.id, 3) % 100) / 100) % 1;
    const s = sprite(`puff${n % 3}`, Math.min(1, scale), () => ({
      box: [-16, -14, 16, 14], line: 0, rim: 0, cast: false, seed: n % 3 + 1,
      paint: (g, rng) => {
        for (let k = 0; k < 7; k++) { g.globalAlpha = 0.3; blob(g, (rng() - 0.5) * 15, (rng() - 0.5) * 11, 4 + rng() * 4, 3.5 + rng() * 3, k % 2 ? '#6d686b' : '#c9c3ba'); }
      },
    }));
    const k = (0.35 + t * 1.5) * big;
    ctx.globalAlpha = Math.min(1, t * 8) * (1 - t) * 0.95;
    put(ctx, s, i.x + dx + t * t * 44 + Math.sin(t * 7 + n) * 3, i.y + dy - t * 62 * big, k);
  }
  ctx.globalAlpha = 1;
}

function ash(ctx, cam, now) {
  const wrap = (v, m) => ((v % m) + m) % m;
  const mx = (cam.x - cam.y) * 32 * cam.zoom, my = (cam.x + cam.y) * 16 * cam.zoom;
  const n = Math.min(130, Math.round((cam.w * cam.h) / 16000));
  for (let i = 0; i < n; i++) {
    const a = hash(i, 1), b = hash(i, 2), near = 0.5 + (a % 100) / 100;
    const x = wrap((a % 4096) + now * 0.018 * near - mx * near * 0.8 + Math.sin(now / 1400 + i) * 14, cam.w + 20) - 10;
    const y = wrap((b % 4096) + now * 0.026 * near - my * near * 0.8, cam.h + 20) - 10;
    const ember = i % 23 === 0;
    ctx.globalAlpha = ember ? 0.55 + 0.4 * Math.sin(now / 160 + i) : 0.3 + near * 0.25;
    ctx.fillStyle = ember ? '#ff9a48' : i % 3 ? '#e9e3d6' : '#3b3638';
    const r = near * 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.5, r * (0.5 + 0.5 * Math.abs(Math.sin(now / 700 + i))), now / 1800 + i, 0, 7);
    ctx.fill();
  }
}

// ---- minimap -----------------------------------------------------------
let chart = null;
export function drawMinimap(ctx, state, cam, w, h) {
  const k = ctx.getTransform().a || 1;
  const dot = (g, x, y, r, colour) => {
    const [px, py] = onMinimap(x, y, w, h);
    g.fillStyle = colour;
    g.fillRect(px - r, py - r * 0.8, r * 2, r * 1.6);
  };
  // Land and resources change slowly, so they are repainted once a second.
  if (!chart || chart.map !== state.map || chart.w !== w || chart.h !== h || chart.k !== k || Math.abs(state.tick - chart.tick) >= 20) {
    const img = chart?.map === state.map && chart.w === w && chart.h === h && chart.k === k ? chart.img : newCanvas(w * k, h * k);
    chart = { map: state.map, w, h, k, tick: state.tick, img };
    const g = img.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    g.save();
    path(g, [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]);
    g.clip();
    // the painted ground covers world x -4224..4224 and y -128..4224; the map is -4096..4096 by -16..4080
    g.drawImage(toneOf(state.map).img, (-128 / 8192) * w, (-112 / 4096) * h, (8448 / 8192) * w, (4352 / 4096) * h);
    const r = Math.max(0.7, w / 260);
    for (const p of ruinsOf(state.map)) dot(g, p.x, p.y, r, '#46413c');
    const COLOURS = { tree: '#39402f', berries: '#f0872e', deer: '#e8c48c', mine: '#eef6ff' };
    for (const e of state.entities.values()) if (e.kind === 'resource') dot(g, e.x, e.y, e.type === 'tree' ? r : r * 1.5, COLOURS[e.type]);
    g.restore();
  }
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(chart.img, 0, 0, w, h);
  const r = Math.max(1, w / 150);
  for (const e of state.entities.values()) {
    if (e.kind === 'resource') continue;
    const c = place(e);
    const size = e.kind === 'building' ? r * (e.type === 'keep' ? 3 : 1.7) : e.type === 'hero' ? r * 1.5 : r;
    dot(ctx, c.x, c.y, size + 0.8, INK);
    dot(ctx, c.x, c.y, size, EMPIRES[e.empire].colour);
  }
  const corners = [[0, 0], [cam.w, 0], [cam.w, cam.h], [0, cam.h]].map(([sx, sy]) => { const t = toTile(cam, sx, sy); return onMinimap(t.x, t.y, w, h); });
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  path(ctx, corners);
  ctx.stroke();
  ctx.strokeStyle = '#fff6df';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  path(ctx, [[w / 2, 1], [w - 1, h / 2], [w / 2, h - 1], [1, h / 2]]);
  ctx.stroke();
  ctx.restore();
}

// ---- portraits ---------------------------------------------------------
const FRAMES = { // which part of the sprite fills the portrait: centre x, centre y, half width
  keep: [4, -84, 160], house: [2, -31, 74], farm: [0, -4, 92], tree: [0, -46, 54], berries: [0, -7, 32], deer: [3, -26, 35], mine: [0, -15, 42],
};
export function drawPortrait(ctx, type, empire, w, h) {
  const k = ctx.getTransform().a || 1;
  const { img } = cached(`portrait ${type} ${empire ?? 0} ${w}x${h}@${k}`, () => {
    const img = newCanvas(w * k, h * k);
    const g = img.getContext('2d');
    const rng = makeRng(4);
    g.scale(k, k);
    g.lineJoin = g.lineCap = 'round';
    const people = type in UNITS;
    const tint = people || type in BUILDINGS ? EMPIRES[empire ?? 0].colour : '#a89e8a';
    const f = g.createRadialGradient(w * 0.35, h * 0.3, 0, w / 2, h / 2, Math.max(w, h) * 0.8);
    f.addColorStop(0, mix('#a39a8b', tint, 0.25));
    f.addColorStop(1, dark(mix('#5d564e', tint, 0.15), 0.4));
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    hatch(g, 0, 0, w, h, rng, 5, 0.22, -0.8);
    if (people) {
      const s = Math.max(w, h) / 100;
      g.translate((w - 100 * s) / 2, h - 100 * s);
      g.scale(s, s);
      bust(g, type, empire ?? 0, rng);
      return { img };
    }
    const [cx, cy, half] = FRAMES[type];
    const z = Math.min(w, h) / 2 / half;
    const s = { tree: () => treeSprite(8, 4), berries: () => berrySprite(0, 4), deer: () => deerSprite(0, 4), mine: () => mineSprite(0, 4) }[type]?.() ?? buildingSprite(type, empire ?? 0, 4);
    g.imageSmoothingQuality = 'high';
    g.translate(w / 2, h / 2);
    g.scale(z, z);
    g.translate(-cx, -cy);
    g.globalAlpha = 0.45;
    putShadow(g, s, 0, 0);
    g.globalAlpha = 1;
    put(g, s, 0, 0);
    return { img };
  });
  ctx.drawImage(img, 0, 0, w, h);
}
