import { createWorld, step } from './sim/world.js';
import { RESOURCES, FARM, HERO_AURA, TICKS } from './sim/data.js';
import { isInspired } from './sim/economy.js';
import { draw } from './ui/view.js';
import { ticksToRun, TICK_MS } from './ui/loop.js';
import { attachInput, centreOnKeep, centreOf, idleVillagers, ME } from './ui/input.js';
import { renderHud } from './ui/hud.js';

const FLOAT_EACH = 10; // a "+10 wood" rises every time a patch of land has given this much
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
    game.goals = { done: new Set(), finishedAt: null, dismissed: false, silver: 0 };
    given.clear();
    carryMs = 0;
    broken = false;
    centreOnKeep(game);
  },
};
const given = new Map(); // how much each patch of land has given since its last float
let carryMs = 0;
let broken = false;
let sharpest = 2; // canvas pixels per screen pixel, lowered for good on machines that cannot keep up
let pace = 0; // average milliseconds between frames
game.newMap();
window.game = game;

const updateInput = attachInput(canvas, game);
const updateHud = renderHud(document.getElementById('hud'), game);

// Added here so a slow or blocked font host never delays the game.
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@500;700&family=Grenze:wght@400;600&display=swap">');

function fit() {
  const { cam } = game;
  const scale = Math.min(devicePixelRatio || 1, sharpest);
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
    const gain = (rate / TICKS) * (isInspired(state, v) ? 1 + HERO_AURA.bonus : 1);
    if (gives === 'silver') game.goals.silver += gain;
    const patch = `${gives} ${source.x >> 3} ${source.y >> 3}`; // neighbouring trees share one float, so they do not overlap
    const total = (given.get(patch) ?? 0) + gain;
    given.set(patch, total % FLOAT_EACH);
    if (total >= FLOAT_EACH) game.ui.floats.push({ ...centreOf(source), text: `+${FLOAT_EACH} ${gives}`, at: game.ui.now });
  }
}

const GONE = { tree: 'The trees are gone.', berries: 'The berries are gone.', deer: 'The deer are gone.', mine: 'The mine is empty.' };

// News of one tick: what was finished, and who ran out of work without being told to stop.
function tellNews(state, unfinished, busy) {
  const news = unfinished.filter((b) => b.progress >= 1).map((b) => `The ${b.type} is finished.`);
  const left = busy.filter(({ unit }) => !unit.order);
  if (left.length) {
    const gone = left.find(({ job, source }) => job === 'gather' && !state.entities.has(source.id));
    if (gone) news.push(GONE[gone.source.type]);
    const idle = idleVillagers(game).length;
    news.push(idle === 1 ? '1 villager is idle.' : `${idle} villagers are idle.`);
  }
  if (news.length) game.say(news.join(' '), left.length ? 'idle' : 'news');
}

function runTick() {
  const { state, ui } = game;
  const commands = game.pending.splice(0);
  const ordered = new Set(commands.flatMap((c) => c.ids ?? []));
  const unfinished = [];
  const busy = []; // villagers at work who get no new order this tick
  ui.prev.clear();
  for (const e of state.entities.values()) {
    if (e.kind === 'unit') {
      ui.prev.set(e.id, { x: e.x, y: e.y });
      const source = e.empire === ME && !ordered.has(e.id) && state.entities.get(e.order?.targetId);
      if (source) busy.push({ unit: e, job: e.order.type, source });
    } else if (e.empire === ME && e.progress < 1) unfinished.push(e);
  }
  const refused = step(state, commands);
  for (const id of ui.selected) if (!state.entities.has(id)) ui.selected.delete(id);
  tellNews(state, unfinished, busy);
  for (const { reason } of refused) game.say(reason); // last, because a refusal matters more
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
  pace += (Math.min(elapsed, 250) - pace) * 0.02;
  if (pace > 36 && sharpest > 0.75) {
    sharpest = Math.max(0.75, Math.min(sharpest, devicePixelRatio || 1) * 0.75);
    pace = 0;
  }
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
