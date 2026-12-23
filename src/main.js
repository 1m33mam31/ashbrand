import { createWorld, step } from './sim/world.js';
import { RESOURCES, FARM, TICKS } from './sim/data.js';
import { draw } from './ui/view.js';
import { ticksToRun, TICK_MS } from './ui/loop.js';
import { attachInput, centreOnKeep, centreOf, ME } from './ui/input.js';
import { renderHud } from './ui/hud.js';

const FLOAT_EACH = 5; // a "+5 wood" rises every time a tree, mine or farm has given this much
const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d', { alpha: false });

const game = {
  state: null,
  cam: { x: 0, y: 0, zoom: 1, w: innerWidth, h: innerHeight },
  pending: [],
  paused: true,
  ui: { selected: new Set(), hover: null, ghost: null, dragBox: null, marks: [], pendingBuilds: [], prev: new Map(), alpha: 0, now: performance.now(), floats: [] },
  groups: new Map(),
  goals: null,
  newMap(seed = Math.floor(Math.random() * 2 ** 32)) {
    game.state = createWorld(seed);
    game.pending.length = 0;
    game.paused = !game.started;
    Object.assign(game.ui, { ghost: null, dragBox: null, hover: null, marks: [], floats: [], alpha: 0 });
    game.ui.selected.clear();
    game.ui.prev.clear();
    game.groups.clear();
    game.goals = { done: new Set(), finishedAt: null, dismissed: false };
    given.clear();
    carryMs = 0;
    broken = false;
    centreOnKeep(game);
  },
};
const given = new Map(); // how much each source has given since its last float
let carryMs = 0;
let broken = false;
game.newMap();
window.game = game;

const updateInput = attachInput(canvas, game);
const updateHud = renderHud(document.getElementById('hud'), game);

// Added here so a slow or blocked font host never delays the game.
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@500;700&family=Grenze:wght@400;600&display=swap">');

function fit() {
  const { cam } = game;
  const scale = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  cam.w = innerWidth;
  cam.h = innerHeight;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

function noteGains(state) {
  for (const v of state.entities.values()) {
    if (v.empire !== ME || v.order?.type !== 'gather' || v.path.length) continue;
    const source = state.entities.get(v.order.targetId);
    if (!source) continue;
    const { gives, rate } = RESOURCES[source.type] ?? FARM;
    const total = (given.get(source.id) ?? 0) + rate / TICKS;
    given.set(source.id, total % FLOAT_EACH);
    if (total >= FLOAT_EACH) game.ui.floats.push({ ...centreOf(source), text: `+${FLOAT_EACH} ${gives}`, at: game.ui.now });
  }
}

function runTick() {
  const { state, ui } = game;
  const unfinished = [];
  ui.prev.clear();
  for (const e of state.entities.values()) {
    if (e.kind === 'unit') ui.prev.set(e.id, { x: e.x, y: e.y });
    else if (e.empire === ME && e.progress < 1) unfinished.push(e);
  }
  for (const { reason } of step(state, game.pending.splice(0))) game.say(reason);
  for (const id of ui.selected) if (!state.entities.has(id)) ui.selected.delete(id);
  for (const b of unfinished) if (b.progress >= 1) game.say(`The ${b.type} is finished`, 'news');
  noteGains(state);
}

const logged = new Set();
function report(error) {
  if (logged.has(error.message)) return;
  logged.add(error.message);
  console.error(error);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.max(0, now - last);
  last = now;
  const { ui } = game;
  ui.now = now;
  try {
    fit();
    updateInput(Math.min(elapsed, 100) / 1000);
    if (!game.paused && !broken && !document.querySelector('dialog[open]')) {
      const run = ticksToRun(elapsed, carryMs);
      carryMs = run.carryMs;
      try {
        for (let i = 0; i < run.ticks; i++) runTick();
      } catch (error) {
        // Half a tick may have run, so the land cannot be trusted any more. Drawing still can.
        broken = true;
        report(error);
      }
      ui.alpha = carryMs / TICK_MS;
    }
    ui.pendingBuilds = game.pending.filter((c) => c.type === 'build');
    ui.marks = ui.marks.filter((m) => now - m.at < 1000);
    ui.floats = ui.floats.filter((f) => now - f.at < 2500);
    draw(ctx, game.state, game.cam, ui);
    updateHud();
  } catch (error) {
    report(error);
  }
  document.getElementById('fault').hidden = !broken;
}
requestAnimationFrame(frame);
