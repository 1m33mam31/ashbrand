import { UNITS, BUILDINGS, RESOURCES, MAP_SIZE, MAX_POP, QUEUE_LIMIT } from '../sim/data.js';
import { canPlace } from '../sim/economy.js';
import { toScreen, toTile, pick } from './view.js';

export const ME = 0;
const ZOOM_MIN = 0.5, ZOOM_MAX = 2;
const SCROLL = 1000; // screen pixels a second
const EDGE = 5; // pixels from the window edge that scroll the view
const DOUBLE_MS = 350;

// Drawn in a 24 by 24 box. Used by the top bar, the buttons and the pointer.
export const ICONS = {
  food: '<path d="M12 23V8" stroke="#6d5425" stroke-width="2"/><path d="M12 1c3 3 3 6 0 9-3-3-3-6 0-9zM12 13c1-4 4-5 7-5 0 4-3 6-7 6.500zM12 13c-1-4-4-5-7-5 0 4 3 6 7 6.500zM12 20c1-4 4-5 7-5 0 4-3 6-7 6.500zM12 20c-1-4-4-5-7-5 0 4 3 6 7 6.500z" fill="#d9ab4c" stroke="#5d431a"/>',
  wood: '<path d="M3 12 15 4l6 3-1 7-12 8-5-3z" fill="#7d5836" stroke="#2f1f12" stroke-width="1.300"/><path d="m8 15 12-8" stroke="#4b321d"/><ellipse cx="5.800" cy="16.500" rx="3.300" ry="4.500" transform="rotate(-24 5.800 16.500)" fill="#c69c69" stroke="#2f1f12" stroke-width="1.300"/><ellipse cx="5.800" cy="16.500" rx="1.300" ry="2" transform="rotate(-24 5.800 16.500)" fill="none" stroke="#7d5836"/>',
  silver: '<circle cx="14.500" cy="9.500" r="7" fill="#7f8b95" stroke="#23282d" stroke-width="1.300"/><circle cx="9.500" cy="14.500" r="7.500" fill="#cfd8de" stroke="#23282d" stroke-width="1.300"/><path d="M9.500 10v9M6 13h7" stroke="#59646e" stroke-width="1.800"/>',
  people: '<path d="M12 2c4 0 6 3 6 7 0 3 3 6 4 13H2c1-7 4-10 4-13 0-4 2-7 6-7z" fill="#a9a094" stroke="#23201d" stroke-width="1.300"/><path d="M12 6c2 0 3.500 2 3.500 4S14 15 12 15s-3.500-3-3.500-5S10 6 12 6z" fill="#2a2522"/>',
  build: '<path d="m4 21 9-11" stroke="#8a6238" stroke-width="3.500" stroke-linecap="round"/><path d="m8 5 6-3 8 7-3 4-3-2-2 1-5-4z" fill="#aab0b4" stroke="#22262a" stroke-width="1.300"/>',
  move: '<path d="M12 3v14M5 11l7 8 7-8" fill="none" stroke="#1c1815" stroke-width="6"/><path d="M12 3v14M5 11l7 8 7-8" fill="none" stroke="#e4dac3" stroke-width="3"/>',
  rally: '<path d="M6 23V2" stroke="#1c1815" stroke-width="4"/><path d="M6 22V2" stroke="#c9b58a" stroke-width="2"/><path d="M7 3h14l-4 5 4 5H7z" fill="#a32020" stroke="#1c1815"/>',
  no: '<path d="m5 5 14 14M19 5 5 19" stroke="#1c1815" stroke-width="7"/><path d="m5 5 14 14M19 5 5 19" stroke="#c22a2a" stroke-width="4"/>',
};
const cursor = (icon) => {
  const badge = icon ? `<svg x="13" y="13" width="19" height="19" viewBox="0 0 24 24">${ICONS[icon]}</svg>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M2 2v19l5-4 3 7 4-2-3-7h6z" fill="#d8d2c4" stroke="#171412" stroke-width="1.600" stroke-linejoin="round"/>${badge}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, default`;
};
export const CURSORS = Object.fromEntries(['', ...Object.keys(ICONS)].map((k) => [k, cursor(k)]));

// ---- questions about the state ----

const mine = (e) => e && e.empire === ME;
const all = (game, test) => [...game.state.entities.values()].filter(test);
export const selection = (game) => [...game.ui.selected].map((id) => game.state.entities.get(id)).filter(Boolean);
export const villagers = (game) => all(game, (e) => mine(e) && e.type === 'villager');
export const idleVillagers = (game) => villagers(game).filter((v) => !v.order);
export const myKeep = (game) => all(game, (e) => mine(e) && e.type === 'keep')[0];

// Where something stands on the ground, in tiles.
export function centreOf(e) {
  const half = e.kind === 'building' ? (BUILDINGS[e.type].size - 1) / 2 : 0;
  return { x: e.x + half, y: e.y + half };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// What a pending order will cost. Orders given while paused count before they run.
function costOf(command) {
  if (command.type === 'build') return BUILDINGS[command.building].cost;
  if (command.type === 'train') return UNITS[command.unit].cost;
  if (command.type === 'cancelTrain') return { food: -UNITS.villager.cost.food }; // the refund
  return {};
}

// Why this cannot be bought now, or null.
export function whyNot(game, type) {
  const empire = game.state.empires[ME];
  const cost = (BUILDINGS[type] ?? UNITS[type]).cost;
  for (const [name, amount] of Object.entries(cost)) {
    const promised = game.pending.reduce((sum, c) => sum + (costOf(c)[name] ?? 0), 0);
    if (empire[name] - promised + 1e-6 < amount) return `Not enough ${name}`;
  }
  if (!UNITS[type]) return null;
  const keep = myKeep(game);
  if (!keep) return 'You have no keep';
  const waiting = keep.queue.length + game.pending.filter((c) => c.type === 'train').length
    - game.pending.filter((c) => c.type === 'cancelTrain').length;
  if (waiting >= QUEUE_LIMIT) return 'The queue is full';
  if (game.state.empires[ME].popUsed + waiting >= MAX_POP) return `Your town is full (${MAX_POP} people)`;
  return null;
}

// ---- actions shared by keys and buttons ----

export function order(game, command) {
  game.pending.push({ ...command, empire: ME });
}

function mark(game, type, at) {
  game.ui.marks.push({ ...at, type, at: game.ui.now });
}

export function centreOn(game, { x, y }) {
  game.cam.x = Math.max(0, Math.min(MAP_SIZE - 1, x));
  game.cam.y = Math.max(0, Math.min(MAP_SIZE - 1, y));
}

export function select(game, ids) {
  game.ui.selected = new Set(ids);
}

export function togglePause(game) {
  game.paused = !game.paused;
}

export function train(game) {
  const reason = whyNot(game, 'villager');
  if (reason) return game.say(reason);
  order(game, { type: 'train', buildingId: myKeep(game).id, unit: 'villager' });
}

export function cancelTrain(game) {
  const keep = myKeep(game);
  if (keep) order(game, { type: 'cancelTrain', buildingId: keep.id });
}

export function startPlacing(game, building) {
  const reason = whyNot(game, building) ?? (villagers(game).length ? null : 'You have no villagers');
  if (reason) return game.say(reason);
  game.ui.ghost = { building, x: -99, y: -99, reason: null };
}

export function stop(game) {
  const ids = selection(game).filter((e) => mine(e) && e.kind === 'unit').map((e) => e.id);
  if (ids.length) order(game, { type: 'stop', ids });
}

export function centreOnKeep(game) {
  const keep = myKeep(game);
  if (keep) centreOn(game, centreOf(keep));
}

export function nextIdle(game) {
  const idle = idleVillagers(game).sort((a, b) => a.id - b.id);
  if (!idle.length) return game.say('Every villager is working', 'news');
  const next = idle.find((v) => v.id > game.lastIdle) ?? idle[0];
  game.lastIdle = next.id;
  select(game, [next.id]);
  centreOn(game, next);
}

// Whoever is selected builds; otherwise the nearest villager, idle ones first.
function builders(game, spot) {
  const chosen = selection(game).filter((e) => mine(e) && e.type === 'villager');
  if (chosen.length) return chosen.map((v) => v.id);
  const waiting = new Set(game.pending.flatMap((c) => c.ids ?? [])); // already given an order while paused
  const idle = idleVillagers(game).filter((v) => !waiting.has(v.id));
  const nearest = (idle.length ? idle : villagers(game)).sort((a, b) => distance(a, spot) - distance(b, spot))[0];
  return nearest ? [nearest.id] : [];
}

function place(game, keepPlacing) {
  const { ghost } = game.ui;
  const reason = ghost.reason ?? whyNot(game, ghost.building);
  if (reason) return game.say(reason);
  const spot = centreOf({ ...ghost, kind: 'building', type: ghost.building });
  order(game, { type: 'build', ids: builders(game, spot), building: ghost.building, x: ghost.x, y: ghost.y });
  mark(game, 'build', spot);
  if (!keepPlacing) game.ui.ghost = null;
}

// What a right-click on this spot would do: { icon, mark, at, commands }, or null.
export function rightClick(game, target, tile) {
  const chosen = selection(game).filter(mine);
  const units = chosen.filter((e) => e.kind === 'unit');
  const workers = units.filter((e) => e.type === 'villager').map((e) => e.id);
  const others = units.filter((e) => e.type !== 'villager').map((e) => e.id);
  const at = target ? centreOf(target) : tile;
  const spot = { x: Math.round(at.x), y: Math.round(at.y) };
  const gives = target?.kind === 'resource' ? RESOURCES[target.type].gives
    : mine(target) && target.type === 'farm' && target.progress >= 1 ? 'food' : null;
  const unfinished = mine(target) && target.kind === 'building' && target.progress < 1;

  if (workers.length && (gives || unfinished)) {
    const commands = [{ type: gives ? 'gather' : 'construct', ids: workers, targetId: target.id }];
    if (others.length) commands.push({ type: 'move', ids: others, ...spot });
    return { icon: gives ?? 'build', mark: gives ? 'gather' : 'build', at, commands };
  }
  if (units.length) {
    return { icon: 'move', mark: 'move', at, commands: [{ type: 'move', ids: units.map((e) => e.id), ...spot }] };
  }
  const keep = chosen.find((e) => e.type === 'keep');
  if (!keep) return null;
  const rally = { type: 'rally', buildingId: keep.id, ...spot };
  if (gives || unfinished) rally.targetId = target.id;
  return { icon: 'rally', mark: 'rally', at, commands: [rally] };
}

export function giveOrder(game, target, tile) {
  const action = rightClick(game, target, tile);
  if (!action) return;
  for (const command of action.commands) order(game, command);
  mark(game, action.mark, action.at);
}

// ---- mouse and keyboard ----

const inDialog = () => document.querySelector('dialog[open]') !== null;

// Returns update(seconds), called once a frame for everything that depends on held keys and the pointer.
export function attachInput(canvas, game) {
  const { cam } = game;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, inside: false, onMap: false, held: false };
  const keys = new Set();
  const speed = { x: 0, y: 0 };
  let press = null; // where the left button went down on the map
  let lastClick = { id: null, at: 0 };
  let lastGroup = { key: null, at: 0 };
  let zoomTo = cam.zoom;

  const pickAt = (x, y) => pick(game.state, cam, x, y, game.ui);
  // Orders go to the ground, resource or building, so a farm full of workers can still be clicked.
  const targetAt = (x, y) => pick(game.state, cam, x, y, game.ui, { skipUnits: true });

  // The part of the screen a unit's body fills, near enough for boxes.
  const bodyOf = (unit) => {
    const from = game.ui.prev.get(unit.id) ?? unit;
    const a = game.ui.alpha;
    const p = toScreen(cam, from.x + (unit.x - from.x) * a, from.y + (unit.y - from.y) * a);
    return { x0: p.x - 9 * cam.zoom, x1: p.x + 9 * cam.zoom, y0: p.y - 38 * cam.zoom, y1: p.y };
  };
  const unitsIn = (box, type) => all(game, (e) => mine(e) && e.kind === 'unit' && (!type || e.type === type)).filter((e) => {
    const b = bodyOf(e);
    return b.x1 >= Math.min(box.x0, box.x1) && b.x0 <= Math.max(box.x0, box.x1)
      && b.y1 >= Math.min(box.y0, box.y1) && b.y0 <= Math.max(box.y0, box.y1);
  }).map((e) => e.id);

  // Shift adds units to a selection of our own units; anything else replaces it.
  const addable = () => selection(game).every((e) => mine(e) && e.kind === 'unit');

  function click(x, y, shift) {
    const hit = pickAt(x, y);
    const double = hit && hit.id === lastClick.id && game.ui.now - lastClick.at < DOUBLE_MS;
    lastClick = { id: double ? null : hit?.id ?? null, at: game.ui.now };
    if (double && mine(hit) && hit.kind === 'unit') {
      const same = unitsIn({ x0: 0, y0: 0, x1: cam.w, y1: cam.h }, hit.type);
      select(game, shift && addable() ? [...game.ui.selected, ...same] : same);
    } else if (shift && addable()) {
      if (!hit || !mine(hit) || hit.kind !== 'unit') return;
      if (!game.ui.selected.delete(hit.id)) game.ui.selected.add(hit.id);
    } else {
      select(game, hit ? [hit.id] : []);
    }
  }

  function group(key, save) {
    if (save) {
      const ids = selection(game).filter(mine).map((e) => e.id);
      if (!ids.length) return;
      game.groups.set(key, ids);
      return game.say(`Group ${key} saved`, 'news');
    }
    const ids = (game.groups.get(key) ?? []).filter((id) => mine(game.state.entities.get(id)));
    if (!ids.length) return;
    select(game, ids);
    if (lastGroup.key === key && game.ui.now - lastGroup.at < DOUBLE_MS) {
      const spots = selection(game).map(centreOf);
      centreOn(game, {
        x: spots.reduce((s, p) => s + p.x, 0) / spots.length,
        y: spots.reduce((s, p) => s + p.y, 0) / spots.length,
      });
    }
    lastGroup = { key, at: game.ui.now };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (inDialog()) return;
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey); // Ctrl+click is a Mac's right-click
    if (right) {
      if (game.ui.ghost) game.ui.ghost = null;
      else giveOrder(game, targetAt(e.clientX, e.clientY), toTile(cam, e.clientX, e.clientY));
    } else if (e.button === 0) {
      if (game.ui.ghost) {
        aimGhost(e.clientX, e.clientY);
        place(game, e.shiftKey);
      } else {
        press = { x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
      }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!press) return;
    if (game.ui.dragBox || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) {
      game.ui.dragBox = { x0: press.x, y0: press.y, x1: e.clientX, y1: e.clientY };
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!press) return; // any button: only the last one released sends this event
    const box = game.ui.dragBox;
    press = null;
    game.ui.dragBox = null;
    if (!box) return click(e.clientX, e.clientY, e.shiftKey);
    const ids = unitsIn(box);
    select(game, e.shiftKey && addable() ? [...game.ui.selected, ...ids] : ids);
  });
  canvas.addEventListener('pointercancel', () => {
    press = null;
    game.ui.dragBox = null;
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (inDialog()) return;
    const pixels = e.deltaY * (e.deltaMode ? 33 : 1);
    zoomTo = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomTo * Math.exp(-Math.max(-120, Math.min(120, pixels)) * 0.0018)));
  }, { passive: false });

  window.addEventListener('pointermove', (e) => {
    Object.assign(pointer, { x: e.clientX, y: e.clientY, inside: true, onMap: e.target === canvas, held: e.buttons !== 0 });
  });
  window.addEventListener('pointerup', () => { pointer.held = false; });
  document.documentElement.addEventListener('pointerleave', () => { pointer.inside = false; });
  window.addEventListener('blur', () => {
    keys.clear();
    pointer.inside = false;
  });

  const hotkeys = {
    h: () => startPlacing(game, 'house'),
    f: () => startPlacing(game, 'farm'),
    v: () => train(game),
    x: () => stop(game),
    '.': () => nextIdle(game),
    k: () => centreOnKeep(game),
    ' ': () => togglePause(game),
    escape: () => {
      if (game.ui.ghost) game.ui.ghost = null;
      else select(game, []);
    },
  };
  window.addEventListener('keydown', (e) => {
    if (inDialog()) return;
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (e.metaKey || e.altKey || (e.ctrlKey && !digit)) return;
    if (digit) {
      e.preventDefault();
      return group(digit, e.shiftKey || e.ctrlKey);
    }
    // A button reached with Tab keeps Space for itself.
    if (e.key === ' ' && e.target.closest?.('button, summary')) return;
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      keys.add(e.key);
      return;
    }
    const act = hotkeys[e.key.toLowerCase()];
    if (!act) return;
    e.preventDefault();
    if (!e.repeat) act();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key));

  function aimGhost(sx, sy) {
    const { ghost } = game.ui;
    const { size } = BUILDINGS[ghost.building];
    const t = toTile(cam, sx, sy);
    ghost.x = Math.round(t.x - (size - 1) / 2);
    ghost.y = Math.round(t.y - (size - 1) / 2);
    const planned = game.pending.some((c) => {
      if (c.type !== 'build') return false;
      const other = BUILDINGS[c.building].size;
      return ghost.x < c.x + other && c.x < ghost.x + size && ghost.y < c.y + other && c.y < ghost.y + size;
    });
    ghost.reason = planned ? 'You already plan to build there' : canPlace(game.state, ME, ghost.building, ghost.x, ghost.y);
  }

  function scroll(seconds) {
    const edge = pointer.inside && !pointer.held;
    const want = (less, more, low, high) => (keys.has(more) || high ? 1 : 0) - (keys.has(less) || low ? 1 : 0);
    const goal = {
      x: want('ArrowLeft', 'ArrowRight', edge && pointer.x < EDGE, edge && pointer.x >= cam.w - EDGE),
      y: want('ArrowUp', 'ArrowDown', edge && pointer.y < EDGE, edge && pointer.y >= cam.h - EDGE),
    };
    const ease = still.matches ? 1 : 1 - Math.exp(-seconds * 14);
    for (const axis of ['x', 'y']) {
      speed[axis] += (goal[axis] - speed[axis]) * ease;
      if (Math.abs(speed[axis]) < 0.01) speed[axis] = 0;
    }
    if (!speed.x && !speed.y) return;
    const across = (speed.x * SCROLL * seconds) / (32 * cam.zoom);
    const down = (speed.y * SCROLL * seconds) / (16 * cam.zoom);
    centreOn(game, { x: cam.x + (down + across) / 2, y: cam.y + (down - across) / 2 });
  }

  // Keeps the ground under the pointer still while zooming.
  function zoom(seconds) {
    if (cam.zoom === zoomTo) return;
    const before = toTile(cam, pointer.x, pointer.y);
    const next = cam.zoom + (zoomTo - cam.zoom) * (still.matches ? 1 : 1 - Math.exp(-seconds * 16));
    cam.zoom = Math.abs(next - zoomTo) < 0.002 ? zoomTo : next;
    const after = toTile(cam, pointer.x, pointer.y);
    centreOn(game, { x: cam.x + before.x - after.x, y: cam.y + before.y - after.y });
  }

  return function update(seconds) {
    if (inDialog()) {
      keys.clear();
      game.ui.hover = null;
      return;
    }
    scroll(seconds);
    zoom(seconds);
    const { ui } = game;
    const onMap = pointer.inside && pointer.onMap && !ui.dragBox;
    let icon = '';
    ui.hover = null;
    if (ui.ghost) {
      if (onMap) aimGhost(pointer.x, pointer.y);
      icon = ui.ghost.reason ? 'no' : 'build';
    } else if (onMap) {
      ui.hover = pickAt(pointer.x, pointer.y)?.id ?? null;
      icon = rightClick(game, targetAt(pointer.x, pointer.y), toTile(cam, pointer.x, pointer.y))?.icon ?? '';
    }
    if (canvas.dataset.cursor !== icon) {
      canvas.dataset.cursor = icon;
      canvas.style.cursor = CURSORS[icon];
    }
  };
}
