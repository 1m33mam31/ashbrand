import { BUILDINGS, HERO_AURA, HOUSES, UNITS, buildingOf } from '../sim/data.js';
import { isInspired } from '../sim/economy.js';
import { makeRng } from '../sim/map.js';
import { canSee } from '../sim/sight.js';
import { BLOOD, BONE, EMPIRES, INK, beginFrame, blob, cached, dark, fill, hash, hatch, iso, limb, markOn, mix, newCanvas, path, symbol } from './art.js';
import { buildingHeight, buildingOutline, drawBuilding, isField, spriteOf, villageLife } from './art-buildings.js';
import { bodyMark, drawAura, drawBeam, drawEvent, drawFire, drawImpact, drawShot, drawToll, groundMark, puff, standing } from './art-effects.js';
import { drawFog, drawGround, drawTone } from './art-ground.js';
import { drawNight, drawStain, nightAt, remainsOf, remember, tremble, trembling } from './art-mood.js';
import { TREES, TREE_SIZES, berrySprite, deerSprite, mineSprite, planRuins, ruinSprite, treeSprite } from './art-nature.js';
import { paintCaptain } from './art-portraits.js';
import { sightVeil } from './art-sight.js';
import { poolSprite, stoneSprite, streetSprite, treasureSprite, villageSprite, yardSprite } from './art-trade.js';
import { ANIMS, STRIDE, bust, unitSprite } from './art-units.js';

export { EMPIRES };

const ME = 0;
// A house is a race: it decides colour, symbol and every shape. Tests and old fixtures may leave it out.
const houseOf = (state, empire) => state.empires?.[empire]?.house ?? empire ?? 0;
const visible = (state, e, ui) => ui?.reveal || !state.sight || canSee(state, ME, e);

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
const treeSize = (e) => hash(e.x, e.y, 3) % TREE_SIZES.length;

// ---- picking -----------------------------------------------------------
const box = (l, t, r, b) => [[l, t], [r, t], [r, b], [l, b]];
const SHAPES = {
  villager: box(-11, -40, 12, 6),
  hero: box(-21, -72, 22, 7),
  foot: box(-13, -50, 14, 6),
  cavalry: box(-25, -74, 36, 6),
  bloodrider: box(-25, -82, 38, 6),
  ram: box(-36, -72, 38, 24),
  catapult: box(-46, -78, 42, 24),
  seraph: box(-22, -72, 24, 4),
  wolf: box(-34, -50, 40, 6),
  wraith: box(-18, -70, 24, 4),
  stonekin: box(-32, -62, 32, 6),
  tuskrider: box(-38, -82, 42, 6),
  tree: [[-9, 7], [-8, -28], [-24, -40], [-16, -72], [0, -88], [16, -72], [24, -40], [8, -28], [9, 7]],
  berries: box(-27, -27, 27, 13),
  deer: box(-19, -46, 28, 5),
  stone: box(-13, -66, 13, 6),
  treasure: box(-30, -34, 32, 15),
  village: [[-86, 8], [-84, -34], [-46, -52], [-26, -92], [22, -92], [44, -56], [86, -44], [90, 6], [0, 48]],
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
const shapeOf = (type) => SHAPES[type] ?? SHAPES.foot;
const wallish = (e) => e.type === 'wall' || e.type === 'gate';
function hits(e, dx, dy, zoom, house = 0) { // dx, dy: pixels at zoom 1 from the entity's base point
  if (e.kind === 'building') {
    const half = BUILDINGS[e.type].size / 2;
    if (Math.abs(dx) / 32 + Math.abs(dy) / 16 <= half * 2) return true;
    const high = buildingHeight(e.type, house);
    return -dy < (e.progress >= 1 ? high : Math.min(high, 8 + e.progress * high)) && within(buildingOutline(e.type, house), dx, dy);
  }
  if (e.type === 'tree') { const s = TREE_SIZES[treeSize(e)]; return within(SHAPES.tree, dx / s, dy / s); }
  if (e.kind === 'unit') { // a little forgiving when zoomed out
    const pad = Math.max(0, 5 / zoom - 5);
    const [[l, t], , [r, b]] = shapeOf(e.type);
    return dx >= l - pad && dx <= r + pad && dy >= t - pad && dy <= b + pad;
  }
  return within(SHAPES[e.type], dx, dy);
}
export function pick(state, cam, sx, sy, ui, { skipUnits = false } = {}) {
  let best = null, rank = -Infinity;
  for (const e of state.entities.values()) {
    if (skipUnits && e.kind === 'unit') continue;
    if (!visible(state, e, ui)) continue;
    const p = place(e, ui);
    const s = toScreen(cam, p.x, p.y);
    if (!hits(e, (sx - s.x) / cam.zoom, (sy - s.y) / cam.zoom, cam.zoom, houseOf(state, e.empire))) continue;
    const score = p.x + p.y + (e.kind === 'unit' ? 1e6 : isField(e.type) ? -1e6 : 0);
    if (score > rank) [best, rank] = [e, score];
  }
  for (const [kind, marks] of marksOf(state)) for (const m of marks ?? []) {
    const c = middle(kind, m), s = toScreen(cam, c.x, c.y), dx = (sx - s.x) / cam.zoom, dy = (sy - s.y) / cam.zoom;
    const isOver = kind === 'stone' ? Math.abs(dx) / 32 + Math.abs(dy) / 16 <= 2 || within(SHAPES.stone, dx, dy)
      : kind === 'village' ? Math.abs(dx) / 32 + Math.abs(dy) / 16 <= 3 || within(SHAPES.village, dx, dy) : within(SHAPES.treasure, dx, dy);
    if (!isOver || c.x + c.y <= rank || !seenTile(state, ui, m) || isTaken(state, kind, m)) continue;
    [best, rank] = [{ kind, ...m }, c.x + c.y];
  }
  if (best?.kind === 'village') { // one's own fallen lodge comes first: it can be raised again
    const old = state.rubble?.find((r) => r.type === 'lodge' && r.empire === ME && r.x === best.x && r.y === best.y);
    if (old) return { kind: 'rubble', ...old };
  }
  if (best && !isField(best.type)) return best;
  const t = toTile(cam, sx, sy);
  for (const r of state.rubble ?? []) {
    const { size } = BUILDINGS[r.type];
    if (t.x >= r.x - 0.5 && t.y >= r.y - 0.5 && t.x < r.x + size - 0.5 && t.y < r.y + size - 0.5 && seenTile(state, ui, r)) return { kind: 'rubble', ...r };
  }
  return best;
}
// Way stones cover two tiles by two and villages three by three, like what may be built on them; a treasure lies on one.
const marksOf = (state) => [['stone', state.stones], ['village', state.villages], ['treasure', state.treasures]];
const middle = (kind, m) => { const half = kind === 'stone' ? 0.5 : kind === 'village' ? 1 : 0; return { x: m.x + half, y: m.y + half }; };
const TAKES = { stone: 'post', village: 'lodge' };
const isTaken = (state, kind, m) => { if (TAKES[kind]) for (const e of state.entities.values()) if (e.type === TAKES[kind] && e.x === m.x && e.y === m.y) return true; return false; };
const seenTile = (state, ui, { x, y }, least = 1) => ui?.reveal || !state.sight || state.sight[ME][Math.round(y) * state.map.size + Math.round(x)] >= least;

// ---- how each thing looks right now ------------------------------------
const facing = new WeakMap();
const WORK = { tree: 'chop', mine: 'mine', berries: 'pick', deer: 'carve', farm: 'farm', silverleaf: 'farm', grove: 'chop' };
const isOn = (state, until) => until > state.tick;
function unitLook(e, x, y, state, ui, clock) {
  let f = facing.get(e);
  if (!f) facing.set(e, f = { left: hash(e.id, 1) % 2 === 0, back: false, x, y, walked: 0 });
  f.walked += Math.hypot(x - f.x, y - f.y);
  f.x = x;
  f.y = y;
  const p = ui.prev?.get(e.id);
  let dx = p ? e.x - p.x : 0, dy = p ? e.y - p.y : 0;
  let anim = 'idle';
  const since = state.tick + (ui.alpha ?? 0) - (e.hitAt ?? -1e9);
  const { reload = 20 } = UNITS[e.type];
  const pace = reload / (isOn(state, e.buffs?.hunt) ? 1.3 : 1) / (isOn(state, e.buffs?.redHour) ? 2 : 1);
  if (e.down) anim = 'down';
  else if (Math.abs(dx) + Math.abs(dy) > 0.002) anim = 'walk';
  else if (since < pace * 1.15 && e.type !== 'villager') {
    anim = e.type === 'healer' ? 'mend' : 'strike';
    if (e.facing) ({ x: dx, y: dy } = e.facing);
  } else if (e.order?.targetId != null && !e.path?.length) {
    const target = state.entities.get(e.order.targetId);
    if (target) {
      if (e.type === 'villager') anim = ['construct', 'repair', 'attack'].includes(e.order.type) ? 'hammer' : WORK[target.type] ?? 'idle';
      const c = place(target);
      dx = c.x - e.x;
      dy = c.y - e.y;
      if (e.type === 'hero' && e.order.type === 'gather') anim = 'strike'; // hunting, one blow after another
    }
  } else if (since < 60 && e.facing) ({ x: dx, y: dy } = e.facing);
  const right = dx - dy, down = dx + dy;
  if (Math.abs(right) > 0.02) f.left = right < 0;
  if (Math.abs(right) + Math.abs(down) > 0.02) f.back = down < -0.02;
  const { frames, ms } = ANIMS[anim];
  let turn = clock / (ms ?? 1) + (hash(e.id, 7) % 100) / 100;
  if (anim === 'walk') turn = f.walked / (STRIDE[e.type] ?? 42) + (hash(e.id, 7) % 100) / 100;
  if (anim === 'strike') turn = since < pace * 1.15 ? Math.min(0.999, Math.max(0, since / pace)) : ((state.tick + (ui.alpha ?? 0)) / pace) % 1;
  f.view = f.back && anim !== 'down' ? 'back' : 'front';
  return { anim, frame: Math.floor((turn % 1) * frames), left: f.left, view: f.view };
}

const ruins = new WeakMap();
function ruinsOf(map) {
  let list = ruins.get(map);
  if (!list) ruins.set(map, list = planRuins(map));
  return list;
}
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
const RADIUS = { villager: 14, hero: 26, foot: 16, cavalry: 27, bloodrider: 27, ram: 38, catapult: 38, stonekin: 25, seraph: 20, wolf: 24, wraith: 18, tuskrider: 30, tree: 18, berries: 29, deer: 21, mine: 36 };
function circle(ctx, e, x, y, colour, w, alpha) {
  if (e.kind === 'building') brackets(ctx, x, y, BUILDINGS[e.type].size / 2 + 0.06, colour, w);
  else ring(ctx, x, y + 1, RADIUS[e.type] ?? RADIUS.foot, colour, w, alpha);
}
function bar(ctx, x, y, w, share, colour) {
  const h = w < 30 ? 2.4 : 3.4;
  ctx.fillStyle = INK;
  ctx.fillRect(x - w / 2 - 1.1, y - 1.1, w + 2.2, h + 2.2);
  ctx.fillStyle = colour;
  ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, share)), h);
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
function putShadow(ctx, s, x, y, left) {
  if (s?.shadow) ctx.drawImage(s.shadow, x + s.sl, y + s.st, s.shadow.w, s.shadow.h);
}

// ---- buildings, drawn by art-buildings.js ---------------------------------
const NEXT = [[1, 0], [0, 1], [-1, 0], [0, -1]];
let walls = { state: null, tick: -1, at: new Map() }; // where walls stand, so neighbours can join up
function neighboursOf(state, e) {
  if (walls.state !== state || walls.tick !== state.tick) {
    walls = { state, tick: state.tick, at: new Map() };
    for (const b of state.entities.values()) if (b.kind === 'building' && wallish(b)) walls.at.set(b.y * 128 + b.x, b.empire);
  }
  return NEXT.reduce((bits, [dx, dy], i) => bits | (walls.at.get((e.y + dy) * 128 + e.x + dx) === e.empire ? 1 << i : 0), 0);
}
function paintBuilding(ctx, b, house, x, y, options) {
  ctx.save();
  ctx.translate(x, y);
  drawBuilding(ctx, b, house, options);
  ctx.restore();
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
  const tick = state.tick + (ui.alpha ?? 0);
  const mineHouse = houseOf(state, ME);
  const veiled = !ui.reveal && state.sight ? state.sight[ME] : null;
  latest = ui;

  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  // From here on, one unit is one pixel at zoom 1 with tile (0,0) at the origin.
  const snap = (v) => Math.round(v * ratio) / ratio;
  const ox = snap(w / 2 - (cam.x - cam.y) * 32 * zoom), oy = snap(h / 2 - (cam.x + cam.y) * 16 * zoom + (calm ? 0 : trembling(now)));
  ctx.translate(ox, oy);
  ctx.scale(zoom, zoom);
  const view = { l: -ox / zoom, t: -oy / zoom, r: (w - ox) / zoom, b: (h - oy) / zoom };
  drawGround(ctx, state.map, view, scale, veiled, zoom);

  // Gather what is on screen.
  const list = [], flat = [], tall = [], bars = [], people = [];
  const mended = new Set();
  for (const e of state.entities.values()) if (e.order?.type === 'repair' && !e.path?.length) mended.add(e.order.targetId);
  const onScreen = (p) => seen((p.x - p.y) * 32, (p.x + p.y) * 16, 0, 0, 0);
  const seen = (x, y, side, up, down) => x > view.l - side && x < view.r + side && y > view.t - down && y < view.b + up;
  for (const e of state.entities.values()) {
    const c = place(e, ui);
    const x = (c.x - c.y) * 32, y = (c.x + c.y) * 16;
    if (e.kind === 'building') {
      if (!seen(x, y, 300, 250, 100) || !visible(state, e, ui)) continue;
      const item = { e, x, y, key: c.x + c.y, house: houseOf(state, e.empire), high: buildingHeight(e.type, houseOf(state, e.empire)) };
      item.options = { now: calm ? 0 : now, tick, hurt: Math.max(0, 1 - e.hp / hpOf(e, item.house)), neighbours: wallish(e) ? neighboursOf(state, e) : 0, still: calm, mending: mended.has(e.id), age: state.empires?.[e.empire]?.age ?? 0 };
      if (isField(e.type)) flat.push(item);
      else { list.push(item); tall.push(item); }
    } else if (seen(x, y, 90, 100, 40)) {
      if (e.kind === 'unit') {
        if (!visible(state, e, ui)) continue;
        const house = houseOf(state, e.empire);
        const look = unitLook(e, x, y, state, ui, clock);
        const s = unitSprite(e.type, house, scale, look.view, look.anim, look.frame, e.type === 'villager' ? e.id % 3 : e.risen ? 1 : 0);
        const item = { e, house, x: Math.round(x * scale) / scale, y: Math.round(y * scale) / scale, s, key: c.x + c.y + 0.01, left: look.left, walks: look.anim === 'walk' };
        list.push(item);
        people.push(item);
      } else {
        if (!visible(state, e, ui)) continue;
        const n = hash(e.x, e.y, 2);
        let s;
        if (e.type === 'tree') s = treeSprite(n % TREES, scale, treeSize(e));
        else if (e.type === 'berries') s = berrySprite(n % 3, scale);
        else if (e.type === 'mine') s = mineSprite(n % 2, scale);
        else s = deerSprite((Math.floor(now / 4000 + (n % 100) / 25) % 3 ? 1 : 0), scale);
        list.push({ e, x, y, s, key: c.x + c.y, left: e.type === 'deer' && n % 2 === 0 });
      }
    }
  }
  for (const r of ruinsOf(state.map)) {
    const x = (r.x - r.y) * 32, y = (r.x + r.y) * 16;
    if (seen(x, y, 90, 100, 40) && seenTile(state, ui, r)) list.push({ x, y, s: ruinSprite(r.kind, r.variant, scale), key: r.x + r.y });
  }
  for (const [kind, marks] of marksOf(state)) for (const m of marks ?? []) {
    const c = middle(kind, m), x = (c.x - c.y) * 32, y = (c.x + c.y) * 16;
    if (!seen(x, y, 130, 120, 70) || !seenTile(state, ui, m) || isTaken(state, kind, m)) continue;
    list.push({ mark: m, kind, x, y, key: c.x + c.y, s: kind === 'stone' ? stoneSprite(scale) : kind === 'village' ? villageSprite(m.tribe ?? 0, scale) : treasureSprite(Object.keys(m.gives ?? {})[0] ?? 'silver', m.opening > 0 ? 1 : 0, scale) });
  }
  list.sort((a, b) => a.key - b.key);

  // On the ground: worn earth, fields, shadows, rings, order marks.
  for (const i of tall) if (!wallish(i.e)) put(ctx, yardSprite(BUILDINGS[i.e.type].size, scale, i.house, i.e.type, hash(i.e.x, i.e.y, 4) % 3), i.x, i.y);
  streets(ctx, tall, scale);
  ctx.imageSmoothingEnabled = false; // far cheaper to draw, and a gradient this soft shows no steps
  for (const i of tall) if (i.house === 1 && !wallish(i.e) && !(i.e.progress < 1)) put(ctx, poolSprite(), i.x, i.y, { keep: 2.6, house: 1.8 }[i.e.type] ?? 1.3);
  ctx.imageSmoothingEnabled = true;
  for (const i of tall) if (auraOf(i.e.type) && !(i.e.progress < 1)) drawAura(ctx, i.e.type, i.x, i.y, (auraOf(i.e.type) + 1) * 45.25, calm ? 0 : now);
  for (const i of flat) paintBuilding(ctx, i.e, i.house, i.x, i.y, i.options);
  const dying = corpses(state, ui, now);
  for (const r of remainsOf(state)) {
    const x = (r.x - r.y) * 32, y = (r.x + r.y) * 16;
    if (!seen(x, y, 60, 60, 40) || !seenTile(state, ui, r)) continue;
    drawStain(ctx, r, x, y, scale);
    if (r.type && r.body > 0 && now - r.at >= 1100) fallen(ctx, { ...r, x, y, t: 1, fade: r.body }, scale, calm);
  }
  for (const r of state.rubble ?? []) {
    const half = (BUILDINGS[r.type].size - 1) / 2;
    const x = (r.x - r.y) * 32, y = (r.x + r.y + half * 2) * 16;
    if (!seen(x, y, 150, 100, 60) || !seenTile(state, ui, r)) continue;
    const over = ui.hover === r.id;
    paintBuilding(ctx, { ...r, kind: 'rubble' }, houseOf(state, r.empire), x, y, { now, still: calm });
    if (r.empire === ME) rebuildHint(ctx, r, x, y, over, ui.selected?.has(r.id), hint, calm ? 0 : now);
  }
  for (const f of state.fires ?? []) if (seenTile(state, ui, f, 2)) drawFire(ctx, f, tick, houseOf(state, f.empire), calm ? 0 : now, scale);
  ctx.globalAlpha = 0.42;
  for (const i of list) {
    ctx.imageSmoothingEnabled = !(people.length > 300 && i.e?.kind === 'unit'); // coarser in a great crowd, where drawing them soft costs a fifth of the frame
    putShadow(ctx, i.s ?? spriteOf(i.e, i.house, scale, i.options), i.x, i.y);
  }
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = true;
  for (const i of people) {
    const { e } = i;
    if (e.type === 'ram' && !calm && tick - (e.hitAt ?? -99) < 3 && onScreen(e)) tremble(now, 2);
    if (RIDERS.has(e.type) && i.walks && !calm && people.length < 250) dust(ctx, i, clock, scale);
    if (e.empire !== ME) standing(ctx, i.house, i.x, i.y + 1, RADIUS[e.type] ?? RADIUS.foot, scale);
    if (e.buffs) for (const name of ['slowed', 'hunt', 'vow', 'redHour']) if (isOn(state, e.buffs[name])) groundMark(ctx, name, i.x, i.y + 1, (RADIUS[e.type] ?? RADIUS.foot) * 1.3, now, scale, calm);
  }
  for (const i of tall) if (i.e.type === 'bell' && tick - i.e.hitAt < 30) drawToll(ctx, i.x, i.y, (tick - i.e.hitAt) / 30, (BUILDINGS.bell.range + 1) * 45.25, calm);
  for (const i of tall) if (i.e.type === 'dread' && tick - i.e.hitAt < 30) drawToll(ctx, i.x, i.y, (tick - i.e.hitAt) / 30, (BUILDINGS.dread.range + 1) * 45.25, calm, ['#e3c4ff', '#8f55d8']);
  for (const i of tall) if (ui.ranges?.has(i.e.id) && BUILDINGS[i.e.type].range) reach(ctx, i, hint);
  for (const i of [...flat, ...list]) {
    if (i.mark) {
      const chosen = ui.selected?.has(i.mark.id);
      if (!chosen && ui.hover !== i.mark.id) continue;
      if (i.kind !== 'treasure') brackets(ctx, i.x, i.y, i.kind === 'stone' ? 1.06 : 1.56, chosen ? '#e8382f' : BONE, 2 * hint);
      else ring(ctx, i.x, i.y + 1, 26, chosen ? '#e8382f' : BONE, 2 * hint);
    }
    if (!i.e) continue;
    const chosen = ui.selected?.has(i.e.id);
    if (chosen && i.e.type === 'hero') { // how far their presence reaches
      ctx.setLineDash([22, 9, 5, 9]);
      ring(ctx, i.x, i.y, HERO_AURA.range * 45.25, BONE, 1.3 * hint, 0.45);
      ctx.setLineDash([]);
    }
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
  let next = 0;
  for (const i of list) {
    while (next < dying.length && dying[next].key <= i.key) fallen(ctx, dying[next++], scale, calm);
    const e = i.e;
    if (i.options) { paintBuilding(ctx, e, i.house, i.x, i.y, i.options); continue; }
    ctx.imageSmoothingEnabled = !(e?.kind === 'unit' && Math.abs(i.s.img.width - i.s.w * scale) < 0.01); // drawn at its own size on whole pixels, blending changes nothing and costs a crowd dear
    putFlipped(ctx, i.s, i.x, i.y, i.left);
    ctx.imageSmoothingEnabled = true;
    if (i.kind === 'village') { ctx.save(); ctx.translate(i.x, i.y); villageLife(ctx, i.mark.id ?? 0, scale, now, calm); ctx.restore(); }
    if (!e) continue;
    if (e.kind === 'unit') {
      if (tick - (e.hurtAt ?? -99) < 3) { // a blink of light where it hurts
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.32;
        putFlipped(ctx, i.s, i.x, i.y, i.left);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      if (e.buffs) bodyMark(ctx, e.buffs, (until) => isOn(state, until), i.x, i.y, tallness(e.type), e.id, now, scale, calm);
      if (e.type === 'villager' && isInspired(state, e)) glint(ctx, i, now, calm);
      if (e.down) callForHelp(ctx, i, e.empire === ME, hint, calm ? 300 : now);
    }
    if (e.type === 'mine' && !calm) sparkle(ctx, i, now);
  }
  while (next < dying.length) fallen(ctx, dying[next++], scale, calm);
  // People behind a building show through faintly, so they are never lost.
  for (const i of list) {
    if (i.e?.kind !== 'unit') continue;
    if (!tall.some((b) => b.key > i.key && Math.abs(i.x - b.x) < 160 && b.y - i.y < 260 && hits(b.e, i.x - b.x, i.y - 12 - b.y, zoom, b.house))) continue;
    ctx.globalAlpha = 0.45;
    putFlipped(ctx, i.s, i.x, i.y, i.left);
    ctx.globalAlpha = 1;
  }

  // Beams, everything in flight, and what the last moment left behind.
  for (const b of state.beams ?? []) {
    const from = state.entities.get(b.from), to = state.entities.get(b.to);
    if (!from || !to || !visible(state, to, ui)) continue;
    const [a, c] = [place(from), place(to, ui)];
    const p = [(a.x - a.y) * 32, (a.x + a.y) * 16 - (from.kind === 'unit' ? 32 : buildingHeight(from.type, houseOf(state, from.empire)) * 0.8)], q = [(c.x - c.y) * 32, (c.x + c.y) * 16 - (to.kind === 'unit' ? tallness(to.type) * 0.45 : 24)];
    drawBeam(ctx, b.type, p, q, Math.min(1, (tick - (from.held?.since ?? tick)) / (BUILDINGS[from.type]?.fullAfter ?? 100)), now, calm, houseOf(state, b.empire));
  }
  for (const s of state.shots ?? []) if (seenTile(state, ui, s.from, 2) || seenTile(state, ui, s.to, 2)) drawShot(ctx, s, tick, houseOf(state, s.empire), muzzle(state, s), scale);
  for (const hit of landed(state, ui, now, onScreen)) drawImpact(ctx, hit, (now - hit.at) / 700, scale);
  for (const e of ui.effects ?? []) {
    const t = (now - e.at) / 1500;
    const x = (e.x - e.y) * 32, y = (e.x + e.y) * 16;
    if (t < 0 || t >= 1 || !seen(x, y, 420, 300, 300) || !(e.empire === ME || seenTile(state, ui, e, 2))) continue;
    if (e.type === 'razed' && t < 0.05 && onScreen(e)) tremble(now, 6);
    const house = houseOf(state, e.type === 'converted' ? state.entities.get(e.id)?.empire ?? e.empire : e.empire);
    const target = e.type === 'hit' && state.entities.get(e.id);
    drawEvent(ctx, e, t, { house, still: calm, scale, range: HOUSES[house].ability.range || 6, tall: target?.kind === 'building' ? buildingHeight(target.type, house) : 0 });
  }

  drawNight(ctx, view, cam, nightAt(tick), nightAt(tick) > 0 ? lightsOf(state, ui, tall, list, calm ? 0 : now) : []);

  for (const i of [...flat, ...list]) {
    const e = i.e;
    if (i.mark?.opening > 0) bars.push([i.x, i.y - 44, 34, i.mark.opening, '#ffd27a']);
    if (!e || e.kind === 'resource') continue;
    const chosen = ui.selected?.has(e.id);
    const isHouse = e.kind === 'building';
    const up = isHouse ? (e.progress >= 1 || isField(e.type) ? i.high : 30 + e.progress * i.high) + 12 : tallness(e.type) + 8;
    const wide = isHouse ? Math.max(30, BUILDINGS[e.type].size * 24) : e.type === 'hero' ? 38 : 19;
    if (isHouse && e.progress < 1) bars.push([i.x, i.y - up, wide, e.progress, '#d8b46a']);
    else if (e.upgrade) bars.push([i.x, i.y - up, wide, 1 - e.upgrade.ticksLeft / BUILDINGS[e.upgrade.to].upgradeTicks, '#d8b46a']);
    else if (!e.down && (chosen || (isHouse ? i.options.hurt * hpOf(e, i.house) > 0.5 : e.hp < UNITS[e.type].hp - 0.5))) {
      const share = isHouse ? 1 - i.options.hurt : e.hp / UNITS[e.type].hp;
      bars.push([i.x, i.y - up, wide, share, e.empire !== ME ? '#e0412f' : share > 0.6 ? '#9cb26a' : share > 0.3 ? '#dc9a3c' : '#f07a28']);
    }
    if (e.inside?.length) sheltered(ctx, i.x - (e.empire === ME ? 6 : 0) * hint, i.y - up - 13 * hint, e.empire === ME ? e.inside.length : 0, hint);
    if (chosen && e.rally) {
      const x = (e.rally.x - e.rally.y) * 32, y = (e.rally.x + e.rally.y) * 16;
      ctx.setLineDash([5, 6]);
      ctx.globalAlpha = 0.65;
      limb(ctx, [[i.x, i.y], [x, y]], 1.6 * hint, BONE);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ring(ctx, x, y, 8, BONE, 1.4);
      wavingFlag(ctx, houseOf(state, e.empire), x, y - 34, 22, 14, calm ? 0 : now, 34);
    }
  }
  for (const b of bars) bar(ctx, ...b);

  // Planned buildings: orders not yet acted on, and the one under the cursor.
  const preview = (p, bad, alpha) => {
    const half = BUILDINGS[p.building].size / 2;
    const cx = p.x + half - 0.5, cy = p.y + half - 0.5;
    const x = (cx - cy) * 32, y = (cx + cy) * 16;
    ctx.globalAlpha = 0.32;
    const base = [iso(-half, -half), iso(half, -half), iso(half, half), iso(-half, half)].map(([a, b]) => [x + a, y + b]);
    fill(ctx, base, bad ? BLOOD : BONE);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = bad ? '#ff5a4a' : '#fff6df';
    ctx.lineWidth = 2 * hint;
    path(ctx, base);
    ctx.stroke();
    const { s, w, h, up } = ghostOf(p.building, mineHouse, scale, bad, p.neighbours ?? 0, state.villages?.find((v) => v.x === p.x && v.y === p.y)?.tribe);
    ctx.globalAlpha = alpha;
    ctx.drawImage(s, x - w / 2, y - up, w, h);
    ctx.globalAlpha = 1;
  };
  for (const p of ui.pendingBuilds ?? []) if (p.building) preview(p, false, 0.4);
  for (const p of ui.wallLine ?? []) preview({ ...p, building: 'wall', neighbours: NEXT.reduce((bits, [dx, dy], i) => bits | (ui.wallLine.some((q) => q.x === p.x + dx && q.y === p.y + dy) ? 1 << i : 0), 0) }, !p.ok, 0.72);
  if (ui.ghost && !ui.wallLine) {
    const old = state.entities.get(ui.ghost.moving);
    if (old && ui.ghost.x > 0) leaving(ctx, old, ui.ghost, hint, calm ? 0 : now);
    preview(ui.ghost, !!ui.ghost.reason, 0.72);
  }

  ctx.textAlign = 'center';
  ctx.font = `600 ${15 * hint}px Grenze, Georgia, serif`;
  for (const f of ui.floats ?? []) {
    const t = (now - f.at) / 1300;
    if (t < 0 || t >= 1) continue;
    const x = (f.x - f.y) * 32, y = (f.x + f.y) * 16 - 40 - 30 * (1 - (1 - t) ** 2);
    ctx.globalAlpha = Math.min(1, 2.4 * (1 - t));
    ctx.lineWidth = 4 * hint;
    ctx.strokeStyle = INK;
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = GAIN[f.text.split(' ').pop()] ?? '#f7e6bd';
    ctx.fillText(f.text, x, y);
  }
  ctx.restore();

  ctx.save();
  if (!calm) ash(ctx, cam, now);
  veil(ctx, state.map, cam, view, calm ? 0 : now, veiled, now);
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

const hpOf = (e, house) => (e.kind === 'unit' ? UNITS[e.type] : buildingOf(e.type, house)).hp;
const TALL = { hero: 76, villager: 39, cavalry: 74, bloodrider: 82, ram: 62, mage: 60, healer: 56, spearman: 56, catapult: 80, arbalest: 54, seraph: 84, wolf: 52, wraith: 72, stonekin: 64, crowfolk: 56, tuskrider: 82 };
const tallness = (type) => TALL[type] ?? 50;
let latest = null; // the interface's state at the last drawing, for the minimap's pings

// How high above the ground a shot leaves: from a tower's top or an archer's hands.
const heights = new WeakMap(); // shot -> pixels
function muzzle(state, s) {
  if (!heights.has(s)) {
    const { x, y } = s.from;
    let high = s.unit === 'catapult' ? 70 : s.type === 'spark' ? 46 : 26;
    for (const b of state.entities.values()) {
      if (b.kind !== 'building' || !BUILDINGS[b.type].range) continue;
      const half = (BUILDINGS[b.type].size - 1) / 2;
      if (Math.abs(b.x + half - x) < 0.1 && Math.abs(b.y + half - y) < 0.1) { high = buildingHeight(b.type, houseOf(state, b.empire)) * 0.78; break; }
    }
    heights.set(s, high);
  }
  return heights.get(s);
}

// Shots that were in the air at the last drawing and are gone now have struck something.
let flying = new Map(), struck = [], flyingIn = null;
function landed(state, ui, now, seen) {
  if (flyingIn !== state) { flyingIn = state; flying = new Map(); struck = []; }
  const current = new Map((state.shots ?? []).map((s) => [s.id, s]));
  for (const [id, s] of flying) if (!current.has(id) && s.type !== 'bolt' && seenTile(state, ui, s.to, 2)) {
    struck.push({ id, type: s.type, unit: s.unit, house: houseOf(state, s.empire), x: s.to.x, y: s.to.y, at: now });
    if (s.type !== 'ball' || s.unit === 'spore') continue;
    remember(state, s, { x: s.to.x, y: s.to.y, scorch: s.unit === 'catapult' ? 0.8 : 1.1, seed: id });
    if (seen(s.to)) tremble(now, 4);
  }
  flying = current;
  return struck = struck.filter((h) => now - h.at < 700 && now >= h.at).slice(-60);
}

// Horses and their like throw up dust behind them.
const RIDERS = new Set(['cavalry', 'bloodrider', 'tuskrider', 'wolf']);
function dust(ctx, i, clock, scale) {
  for (let k = 0; k < 2; k++) {
    const t = (clock / 620 + k / 2 + (hash(i.e.id, 13) % 100) / 100) % 1;
    ctx.globalAlpha = 0.42 * (1 - t);
    put(ctx, puff((i.e.id + k) % 3, 'dust', scale), i.x + (i.left ? 1 : -1) * (12 + t * 26), i.y - 2 - t * 9, 0.4 + t * 0.7);
  }
  ctx.globalAlpha = 1;
}

// What burns or shines at night: every finished building, everybody a little, heroes, free villages, fires and shots of flame.
function lightsOf(state, ui, tall, list, now) {
  const lights = [];
  const flicker = (n) => (now ? 1 + Math.sin(now / 170 + n * 1.7) * 0.025 + Math.sin(now / 71 + n) * 0.015 : 1);
  const add = (x, y, r, house, n = 0) => lights.push({ x, y, r: r * flicker(n), house });
  for (const i of tall) {
    if (wallish(i.e)) continue;
    const built = i.e.progress < 1 ? 0 : { keep: 330, house: 150 }[i.e.type] ?? 120 + BUILDINGS[i.e.type].size * 34;
    if (built) add(i.x, i.y - 14, built, i.house, i.e.id);
    if (i.options.hurt > 0.5) add(i.x, i.y - i.high * 0.3, 190, 0, i.e.id + 5);
  }
  for (const i of list) {
    if (i.e?.type === 'hero') add(i.x, i.y - 20, 130, i.house, i.e.id);
    else if (i.e?.kind === 'unit') lights.push({ x: i.x, y: i.y - 18, r: 58, house: 4 });
    else if (i.kind === 'village') add(i.x, i.y, 210, 0, i.mark.id);
  }
  const ground = (p, r, house, n, up = 0) => { if (seenTile(state, ui, p, 2)) add((p.x - p.y) * 32, (p.x + p.y) * 16 - up, r, house, n); };
  for (const f of state.fires ?? []) if (!f.cloud) ground(f, f.radius * 90, houseOf(state, f.empire) === 3 ? 3 : 0, f.until);
  for (const h of struck) if (h.type === 'ball' || h.type === 'spark') ground(h, 120, h.house, h.id);
  return lights;
}

// The dead keep the pose they were last seen in while they fall. They lie there for a while, see art-mood.js.
const lying = new WeakMap(); // event -> how they looked
function corpses(state, ui, now) {
  const out = [];
  for (const e of ui.effects ?? []) {
    if (e.type !== 'death' || !e.unit || now - e.at >= 1100 || !(e.empire === ME || seenTile(state, ui, e, 2))) continue;
    if (!lying.has(e)) {
      lying.set(e, { left: hash(e.id, 1) % 2 === 0, house: houseOf(state, e.empire) });
      remember(state, e, { ...lying.get(e), type: e.unit, x: e.x, y: e.y, seed: e.id, at: e.at });
    }
    out.push({ ...lying.get(e), type: e.unit, x: (e.x - e.y) * 32, y: (e.x + e.y) * 16, t: Math.max(0, (now - e.at) / 1100), key: e.x + e.y });
  }
  return out.sort((a, b) => a.key - b.key);
}
// Once down, the dead lose their colour, so nobody takes them for living soldiers.
const ashen = (type, house, img) => cached(`ashen ${type} ${house} ${img.width}`, () => {
  const grey = newCanvas(img.width, img.height), g = grey.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(46,38,36,0.62)';
  g.fillRect(0, 0, grey.width, grey.height);
  return { img: grey };
}).img;
function fallen(ctx, d, scale, calm) {
  const alive = unitSprite(d.type, d.house, scale, 'front', 'idle', 0);
  const s = d.fade === undefined ? alive : { ...alive, img: ashen(d.type, d.house, alive.img) };
  const over = calm ? 1 : Math.min(1, d.t * 2.6) ** 2;
  ctx.save();
  ctx.globalAlpha = d.fade ?? 1;
  ctx.translate(d.x, d.y);
  ctx.scale(d.left ? -1 : 1, 1);
  if (d.type === 'ram' || d.type === 'catapult') { ctx.rotate(over * 0.12); ctx.scale(1, 1 - over * 0.45); } else ctx.rotate(-over * 1.45);
  put(ctx, s, 0, 0);
  ctx.restore();
}

// Pavement joins human houses and workplaces that happen to stand close. Looks only.
const STREET = 3; // tiles between them
const WORKPLACES = ['barracks', 'market', 'forge'];
function streets(ctx, tall, scale) {
  const done = tall.filter((i) => i.house === 0 && !(i.e.progress < 1));
  for (const a of done) if (a.e.type === 'house') for (const b of done) {
    if (!WORKPLACES.includes(b.e.type) || a.e.empire !== b.e.empire) continue;
    const gap = (p, q) => Math.max(0, q.x - p.x - BUILDINGS[p.type].size, p.x - q.x - BUILDINGS[q.type].size);
    if (Math.max(gap(a.e, b.e), gap({ x: a.e.y, type: a.e.type }, { x: b.e.y, type: b.e.type })) > STREET) continue;
    const n = Math.ceil(Math.hypot(b.x - a.x, (b.y - a.y) * 2) / 36);
    for (let k = 0; k <= n; k++) { const j = hash(a.e.id, b.e.id, k); put(ctx, streetSprite(j % 3, scale), a.x + ((b.x - a.x) * k) / n + (j >> 4) % 5 - 2, a.y + ((b.y - a.y) * k) / n + (j >> 7) % 3 - 1); }
  }
}

// People inside: a lit window with a head in it, and for one's own how many.
function sheltered(ctx, x, y, n, hint) {
  const k = hint, w = n ? 9 + 7.5 * String(n).length : 0;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 7 * k, y - 7 * k, (14 + w) * k, 15 * k);
  ctx.fillStyle = '#ffc552';
  ctx.fillRect(x - 5.4 * k, y - 5.4 * k, 10.8 * k, 11.8 * k);
  blob(ctx, x, y - 1.2 * k, 2.6 * k, 2.8 * k, INK);
  fill(ctx, [[-4.4, 6.4], [-3.4, 2.2], [3.4, 2.2], [4.4, 6.4]].map(([a, b]) => [x + a * k, y + b * k]), INK);
  if (!n) return;
  ctx.textAlign = 'left';
  ctx.font = `600 ${14 * k}px Grenze, Georgia, serif`;
  ctx.fillStyle = '#ffe6ad';
  ctx.fillText(n, x + 8.5 * k, y + 5.2 * k);
}
const auraOf = (type) => (BUILDINGS[type]?.guards ?? BUILDINGS[type]?.weakens)?.range;
function reach(ctx, i, hint) {
  const { range, minRange } = BUILDINGS[i.e.type];
  const size = BUILDINGS[i.e.type].size / 2;
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = BONE;
  ctx.beginPath();
  ctx.ellipse(i.x, i.y, (range + size) * 45.25, (range + size) * 22.6, 0, 0, 7);
  if (minRange) ctx.ellipse(i.x, i.y, (minRange + size) * 45.25, (minRange + size) * 22.6, 0, 0, 7, true);
  ctx.fill('evenodd');
  ctx.setLineDash([16, 8]);
  ring(ctx, i.x, i.y, (range + size) * 45.25, mix(EMPIRES[i.house].colour, '#ffffff', 0.35), 2 * hint, 0.9);
  if (minRange) ring(ctx, i.x, i.y, (minRange + size) * 45.25, '#ff7a5a', 1.6 * hint, 0.9);
  const aura = auraOf(i.e.type); // where it guards or unnerves, beside where it strikes
  if (aura) { ctx.setLineDash([3, 9]); ring(ctx, i.x, i.y, (aura + size) * 45.25, i.e.type === 'halo' ? '#ffdc8c' : '#c79af0', 2.4 * hint, 0.9); }
  ctx.setLineDash([]);
}

// A fallen hero can be helped up: a beating mark says so from across the field.
function callForHelp(ctx, i, own, hint, now) {
  const beat = (now / 1300) % 1;
  ring(ctx, i.x, i.y + 2, 22 + beat * 26, own ? '#ffd27a' : '#b9b2a6', 2.4 * hint, 1 - beat);
  const y = i.y - 66 - Math.sin(now / 300) * 2, k = 1.15 * hint;
  const cross = [[-3, -11], [3, -11], [3, -3], [11, -3], [11, 3], [3, 3], [3, 11], [-3, 11], [-3, 3], [-11, 3], [-11, -3], [-3, -3]].map(([a, b]) => [i.x + a * k, y + b * k]);
  path(ctx, cross);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  fill(ctx, cross, own ? '#ffd27a' : '#b9b2a6');
}

// A small hammer hangs over ruins their owner can raise again.
function rebuildHint(ctx, r, x, y, over, chosen, hint, now) {
  const half = BUILDINGS[r.type].size / 2;
  if (over || chosen) brackets(ctx, x, y, half + 0.06, chosen ? '#e8382f' : BONE, 2 * hint);
  const k = hint * (over || chosen ? 1.35 : 1), top = y - 30 - half * 14 + Math.sin(now / 500 + r.id) * 2;
  ctx.globalAlpha = over || chosen ? 1 : 0.82;
  ctx.beginPath();
  ctx.arc(x, top, 13 * k, 0, 7);
  ctx.fillStyle = '#2a2320';
  ctx.fill();
  ctx.strokeStyle = '#d8b46a';
  ctx.lineWidth = 2 * k;
  ctx.stroke();
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(0.6);
  ctx.scale(k, k);
  limb(ctx, [[0, 8], [0, -4]], 3, '#a98256');
  fill(ctx, [[-6, -8], [6, -8], [6, -2.4], [-6, -2.4]], '#dfe3e2');
  ctx.restore();
  ctx.globalAlpha = 1;
}

// While a building is being moved, its old place stays marked and a line leads to the new one.
function leaving(ctx, old, ghost, hint, now) {
  const half = BUILDINGS[old.type].size / 2;
  const a = place(old), from = iso(a.x, a.y), to = iso(ghost.x + half - 0.5, ghost.y + half - 0.5);
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -now / 45;
  brackets(ctx, ...from, half + 0.1, '#ffd27a', 2.4 * hint);
  limb(ctx, [from, to], 5 * hint, INK);
  limb(ctx, [from, to], 2.4 * hint, '#ffd27a');
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}

// The outline of something not built yet, painted once per look.
function ghostOf(type, house, scale, bad, neighbours, tribe = 0) {
  const { size } = BUILDINGS[type];
  const up = buildingHeight(type, house) + 40, w = size * 64 + 60, h = up + size * 16 + 30;
  const k = Math.min(2, Math.max(0.5, scale));
  const { img } = cached(`ghost ${type}${tribe} ${house} ${bad} ${neighbours} ${k}`, () => {
    const img = newCanvas(w * k, h * k);
    const g = img.getContext('2d');
    g.setTransform(k, 0, 0, k, (w / 2) * k, up * k);
    g.lineJoin = g.lineCap = 'round';
    drawBuilding(g, { type, tribe, id: 0, x: 0, y: 0, progress: 1, hp: 1, hitAt: -1e9, hurtAt: -1e9, aim: { x: 0, y: 1 }, queue: [] }, house, { now: 0, tick: 0, hurt: 0, neighbours, still: true });
    if (bad) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = 0.62;
      g.fillStyle = BLOOD;
      g.fillRect(0, 0, img.width, img.height);
    }
    return { img };
  });
  return { s: img, w, h, up };
}

// Fog and vignette are both soft, so they are mixed on a small canvas and laid over the picture in one go.
const VEIL = 8, BLOCK = 128;
let mist = null;
function veil(ctx, map, cam, view, now, sight, clock) {
  const { w, h } = cam;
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
  const mw = Math.ceil(w / VEIL), mh = Math.ceil(h / VEIL);
  if (mist?.width !== mw || mist.height !== mh) mist = newCanvas(mw, mh);
  const g = mist.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, mw, mh);
  const k = cam.zoom / VEIL;
  g.setTransform(k, 0, 0, k, -view.l * k, -view.t * k);
  drawFog(g, map, view, now);
  if (sight) {
    g.save();
    g.transform(32, 16, -32, 16, 0, -16);
    g.drawImage(sightVeil(sight, map.size, clock), 0, 0);
    g.beginPath(); // nothing is ever seen beyond the edge of the land
    g.rect(-999, -999, 3000, 3000);
    g.rect(0.5, 0.5, map.size - 1, map.size - 1);
    g.fillStyle = '#0f0d0f';
    g.fill('evenodd');
    g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(shade, 0, 0, w / VEIL, h / VEIL);
  // Laying it over the picture is dear, so stretches of clear sky are left out.
  const { data } = g.getImageData(0, 0, mw, mh);
  const n = BLOCK / VEIL;
  ctx.save();
  ctx.beginPath();
  for (let y = 0; y < mh; y += n) for (let x = 0, from = -1; ; x += n) {
    let thick = false;
    if (x < mw) for (let v = y; v < Math.min(mh, y + n) && !thick; v += 2) for (let u = x; u < Math.min(mw, x + n); u += 2) if (data[(v * mw + u) * 4 + 3] > 5) { thick = true; break; }
    if (thick && from < 0) from = x;
    if (!thick && from >= 0) { ctx.rect(from * VEIL, y * VEIL, (x - from) * VEIL, BLOCK); from = -1; }
    if (x >= mw) break;
  }
  ctx.clip();
  ctx.globalAlpha = 1; // the drifting ash leaves its own
  ctx.drawImage(mist, 0, 0, mw * VEIL, mh * VEIL);
  ctx.restore();
}

const GAIN = { food: '#f5cf5e', wood: '#e0a86c', silver: '#dcebf5' };

function star(ctx, x, y, size, colour) {
  const s = size * 0.2;
  fill(ctx, [[0, -size], [s, -s], [size, 0], [s, s], [0, size], [-s, s], [-size, 0], [-s, -s]].map(([a, b]) => [x + a, y + b]), colour);
}
// A small ember by the hands of anyone working faster because a hero is near.
function glint(ctx, i, now, calm) {
  const t = calm ? 0.5 : (now / 1500 + (hash(i.e.id, 9) % 100) / 100) % 1;
  if (t > 0.6 && !calm) return;
  const x = i.x + (i.left ? -13 : 13) + (t - 0.3) * 6, y = i.y - 24 - t * 13;
  const size = calm ? 3 : Math.sin((t / 0.6) * Math.PI) * 4.2;
  star(ctx, x, y, size + 1.3, '#5a2410');
  star(ctx, x, y, size, '#ffc168');
}

function sparkle(ctx, i, now) {
  for (let n = 0; n < 3; n++) {
    const t = (now / 1700 + n / 3 + (i.x % 7) / 7) % 1;
    const size = Math.sin(t * Math.PI) * 6 - 2;
    if (size <= 0) continue;
    const [x, y] = [[-6, -36], [3, -46], [23, -6]][n];
star(ctx, i.x + x, i.y + y, size, '#ffffff');
  }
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
    drawTone(g, state.map, w, h);
    const r = Math.max(0.7, w / 260);
    for (const p of ruinsOf(state.map)) dot(g, p.x, p.y, r, '#46413c');
    const COLOURS = { tree: '#39402f', berries: '#f0872e', deer: '#e8c48c', mine: '#eef6ff' };
    for (const e of state.entities.values()) if (e.kind === 'resource') dot(g, e.x, e.y, e.type === 'tree' ? r : r * 1.5, COLOURS[e.type]);
    g.restore();
  }
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(chart.img, 0, 0, w, h);
  const sight = !latest?.reveal && state.sight?.[ME];
  if (sight) {
    ctx.save();
    path(ctx, [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]);
    ctx.clip();
    const n = state.map.size;
    ctx.transform(w / (2 * n), h / (2 * n), -w / (2 * n), h / (2 * n), w / 2, 0);
    ctx.drawImage(sightVeil(sight, n, latest?.now ?? 0), 0, 0);
    ctx.restore();
  }
  const r = Math.max(1, w / 150);
  const diamond = (x, y, s, colour) => {
    const [px, py] = onMinimap(x, y, w, h);
    fill(ctx, [[px, py - s], [px + s * 1.2, py], [px, py + s], [px - s * 1.2, py]], colour);
  };
  for (const m of state.stones ?? []) { // hollow while free; a post fills it in
    if (!seenTile(state, latest, m)) continue;
    const post = [...state.entities.values()].find((e) => e.type === 'post' && e.x === m.x && e.y === m.y && visible(state, e, latest));
    diamond(m.x + 0.5, m.y + 0.5, r * 2.9, INK);
    diamond(m.x + 0.5, m.y + 0.5, r * 2.1, '#fff3c8');
    if (!post) diamond(m.x + 0.5, m.y + 0.5, r * 0.95, INK);
  }
  for (const m of state.villages ?? []) { // a small hut while nobody has won it
    if (!seenTile(state, latest, m) || [...state.entities.values()].some((e) => e.type === 'lodge' && e.x === m.x && e.y === m.y && visible(state, e, latest))) continue;
    const [px, py] = onMinimap(m.x + 1, m.y + 1, w, h);
    for (const [s, c] of [[r * 2.9, INK], [r * 1.9, '#f0a868']]) fill(ctx, [[px - s, py + s * 0.8], [px - s, py - s * 0.1], [px, py - s], [px + s, py - s * 0.1], [px + s, py + s * 0.8]], c);
  }
  for (const m of state.treasures ?? []) if (seenTile(state, latest, m)) {
    diamond(m.x, m.y, r * 1.9, INK);
    diamond(m.x, m.y, r * 1.2, '#ffb52e');
  }
  // Enemies are pointed and edged in black, one's own people square and edged in white.
  for (const own of [false, true]) for (const e of state.entities.values()) {
    if (e.kind === 'resource' || (e.empire === ME) !== own || !visible(state, e, latest)) continue;
    const c = place(e);
    const size = e.kind === 'building' ? r * (e.type === 'keep' ? 3 : wallish(e) ? 0.8 : 1.7) : e.type === 'hero' ? r * 1.6 : r * 0.8;
    const { colour } = EMPIRES[houseOf(state, e.empire)];
    if (own) {
      dot(ctx, c.x, c.y, size + 0.9, e.kind === 'building' && !wallish(e) ? '#fffdf2' : INK);
      dot(ctx, c.x, c.y, size, mix(colour, '#ffffff', 0.3));
    } else {
      diamond(c.x, c.y, size * 1.5 + 1.4, INK);
      diamond(c.x, c.y, size * 1.5, colour);
    }
  }
  for (const e of latest?.effects ?? []) { // under attack: a ring closes in on the place
    if (e.type !== 'attacked' || e.empire !== ME) continue;
    const t = ((latest.now ?? 0) - e.at) / 1500;
    if (t < 0 || t >= 1) continue;
    const [px, py] = onMinimap(e.x, e.y, w, h);
    for (const [c, lw] of [[INK, 4.5], ['#ff5140', 2.4]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(px, py, still() ? 9 : 5 + 26 * (1 - ((t * 2) % 1)), 0, 7);
      ctx.stroke();
    }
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
  farm: [0, -4, 92], silverleaf: [0, -4, 92], village: [0, -20, 96], tree: [0, -46, 54], berries: [0, -7, 32], deer: [3, -26, 35], mine: [0, -15, 42], stone: [0, -24, 46], treasure: [2, -8, 28],
};
// `tribe` matters for a village and a lodge.
export function drawPortrait(ctx, type, empire, w, h, house = empire ?? 0, tribe = 0) {
  const k = ctx.getTransform().a || 1;
  const { img } = cached(`portrait ${type}${tribe} ${house} ${w}x${h}@${k}`, () => {
    const img = newCanvas(w * k, h * k);
    const g = img.getContext('2d');
    const rng = makeRng(4);
    g.scale(k, k);
    g.lineJoin = g.lineCap = 'round';
    const people = type in UNITS;
    const tint = people || type in BUILDINGS ? EMPIRES[house].colour : '#a89e8a';
    const f = g.createRadialGradient(w * 0.35, h * 0.3, 0, w / 2, h / 2, Math.max(w, h) * 0.8);
    f.addColorStop(0, mix('#a39a8b', tint, 0.25));
    f.addColorStop(1, dark(mix('#5d564e', tint, 0.15), 0.4));
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
    hatch(g, 0, 0, w, h, rng, 5, 0.22, -0.8);
    g.globalAlpha = 1;
    if (people) {
      // a hero's picture fills the frame, everyone else keeps their whole head in it
      const isHero = type === 'hero', s = (isHero ? Math.max(w, h) : Math.min(w, h) * 1.08) / 100;
      g.translate((w - 100 * s) / 2, (h - 100 * s) / 2);
      g.scale(s, s);
      bust(g, type, house);
      return { img };
    }
    const tall = type in BUILDINGS ? buildingHeight(type, house) : 0;
    const wide = tall ? BUILDINGS[type].size * 33 : 0;
    const [cx, cy, half] = FRAMES[type] ?? [0, (wide / 2 - tall) / 2, Math.max(wide, (tall + wide / 2) / 2 + 6)];
    const z = Math.min(w, h) / 2 / half;
    g.imageSmoothingQuality = 'high';
    g.translate(w / 2, h / 2);
    g.scale(z, z);
    g.translate(-cx, -cy);
    if (tall) {
      const { s, w: sw, h: sh, up } = ghostOf(type, house, 2, false, 0, tribe);
      g.drawImage(s, -sw / 2, -up, sw, sh);
      return { img };
    }
    const s = { tree: () => treeSprite(8, 4), berries: () => berrySprite(0, 4), deer: () => deerSprite(0, 4), mine: () => mineSprite(0, 4), stone: () => stoneSprite(4), village: () => villageSprite(tribe, 2), treasure: () => treasureSprite('silver', 0, 4) }[type]();
    g.globalAlpha = 0.45;
    putShadow(g, s, 0, 0);
    g.globalAlpha = 1;
    put(g, s, 0, 0);
    return { img };
  });
  ctx.drawImage(img, 0, 0, w, h);
}

// The large picture of a captain for the choice screen.
export function drawCaptain(ctx, house, w, h) {
  const k = ctx.getTransform().a || 1;
  const { img } = cached(`captain ${house} ${w}x${h}@${k}`, () => {
    const img = newCanvas(w * k, h * k);
    const g = img.getContext('2d');
    const s = Math.max(w / 300, h / 380) * k; // fills the space, trimming what does not fit
    g.setTransform(s, 0, 0, s, (w * k - 300 * s) / 2, 0);
    paintCaptain(g, house);
    return { img };
  });
  ctx.drawImage(img, 0, 0, w, h);
}
