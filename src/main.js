import { createWorld, step } from './sim/world.js';
import { think } from './sim/ai.js';
import { canSee } from './sim/sight.js';
import { RESOURCES, FARM, HERO_AURA, HUNT, SILVERLEAF, TICKS, boostOf } from './sim/data.js';
import { isInspired } from './sim/economy.js';
import { draw } from './ui/view.js';
import { ticksToRun, TICK_MS } from './ui/loop.js';
import { attachInput, centreOnKeep, centreOf, defendBase, idleVillagers, isFoe, isOnAtFirst, isPhone, raceOf, sendAuto, selection, thing, ME } from './ui/input.js';
import { spoken } from './ui/names.js';
import { renderHud } from './ui/hud.js';
import { createSound } from './ui/sound.js';

const FLOAT_EACH = 10; // a "+10 wood" rises every time a patch of land has given this much
const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d', { alpha: false });

const game = {
  state: null,
  cam: { x: 0, y: 0, zoom: isPhone ? 0.5 : 1, w: innerWidth, h: innerHeight },
  pending: [],
  paused: true,
  ui: { selected: new Set(), hover: null, ghost: null, dragBox: null, marks: [], pendingBuilds: [], prev: new Map(), alpha: 0, now: performance.now(), floats: [], effects: [], aim: null, wallLine: null, ranges: new Set(), reveal: false, cardsOpen: false },
  groups: new Map(),
  goals: null,
  formation: 'group', // how soldiers walk, from FORMATIONS
  autoAbility: isOnAtFirst('auto'),
  newMap(seed = Math.floor(Math.random() * 2 ** 32), house = game.state?.empires[ME].house ?? 0) {
    game.state = createWorld(seed, house);
    game.pending.length = 0;
    game.paused = !game.started;
    Object.assign(game.ui, { ghost: null, aim: null, wallLine: null, dragBox: null, hover: null, marks: [], floats: [], effects: [], reveal: false, alpha: 0, cardsOpen: false });
    game.ui.selected.clear();
    game.ui.prev.clear();
    game.groups.clear();
    game.goals = { done: new Map(), looked: 0, ability: 0, keeps: 0, endedAt: null, dismissed: null };
    game.news?.reset();
    game.say?.('', 'news');
    given.clear();
    carryMs = 0;
    broken = false;
    centreOnKeep(game);
    sendAuto(game);
  },
};
const given = new Map(); // how much each patch of land has given since its last float
let carryMs = 0;
let broken = false;
let sharpest = 2; // canvas pixels per screen pixel, lowered for good on machines that cannot keep up
let pace = 0; // average milliseconds between frames
game.newMap();
window.game = game;
game.sound = createSound(game);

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
    const { gives, rate } = RESOURCES[source.type] ?? (source.type === 'grove' ? { gives: 'wood', rate: FARM.rate } : source.type === 'silverleaf' ? SILVERLEAF : FARM);
    const own = state.empires[ME];
    const gain = v.type === 'hero' ? HUNT.rate / TICKS
      : (rate / TICKS) * (isInspired(state, v) ? 1 + HERO_AURA.bonus : 1) * (1 + boostOf(own, 'gather') + boostOf(own, gives));
    const patch = `${gives} ${source.x >> 3} ${source.y >> 3}`; // neighbouring trees share one float, so they do not overlap
    const total = (given.get(patch) ?? 0) + gain;
    given.set(patch, total % FLOAT_EACH);
    if (total >= FLOAT_EACH) game.ui.floats.push({ ...centreOf(source), text: `+${FLOAT_EACH} ${gives}`, at: game.ui.now });
  }
}

const GONE = { tree: 'The trees are gone.', berries: 'The berries are gone.', deer: 'The deer are gone.', mine: 'The mine is empty.' };

// News of one tick: what was finished, and who ran out of work without being told to stop.
function tellNews(state, unfinished, busy) {
  const news = unfinished.filter((b) => b.progress >= 1 && b.type !== 'wall').map((b) => `Your ${spoken(b.type, raceOf(game))} is finished.`);
  const left = busy.filter(({ unit }) => !unit.order && state.entities.has(unit.id)); // whoever took shelter is not idle
  if (left.length) {
    const gone = left.find(({ job, source }) => job === 'gather' && !state.entities.has(source.id));
    if (gone) news.push(GONE[gone.source.type]);
    const idle = idleVillagers(game).length;
    if (left.some(({ unit }) => unit.type === 'villager')) news.push(idle === 1 ? '1 villager is idle.' : `${idle} villagers are idle.`);
  }
  if (news.length) game.say(news.join(' '), left.some(({ unit }) => unit.type === 'villager') ? 'idle' : 'news');
}

// What every living rival wants to do. One that breaks stands idle, and the game goes on.
function rivalOrders(state) {
  const orders = [];
  for (const { id, alive } of state.empires) {
    if (id === ME || !alive) continue;
    try {
      for (const c of think(state, id)) orders.push({ ...c, empire: id });
    } catch (error) {
      report(error);
    }
  }
  return orders;
}

// Things leave the selection when they die, change sides or slip out of sight. Losing the last one is always said.
function keepSelection(state, before) {
  const { ui } = game;
  const gone = before.filter((e) => {
    const now = thing(game, e.id);
    return !now || now.empire !== e.empire || (isFoe(now) && now.kind === 'unit' && !ui.reveal && !canSee(state, ME, now));
  });
  for (const { id } of gone) ui.selected.delete(id);
  // Once the last of them is in shelter, the building that holds them is chosen instead.
  const home = gone.length && [...state.entities.values()].find((b) => b.empire === ME && b.inside?.some((u) => gone.some((g) => g.id === u.id)));
  if (home) {
    if (!ui.selected.size) ui.selected.add(home.id);
    return;
  }
  if (!gone.length || ui.selected.size) return;
  const [{ id, type, kind, empire }] = gone;
  const now = thing(game, id);
  const name = spoken(type, state.empires[empire]?.house, gone.length);
  if (kind === 'rubble') return game.say(`The ruined ${name} is gone`, 'news');
  if (kind === 'resource') return; // told as news already
  if (now && now.empire === empire) return game.say(`You lost sight of ${type === 'hero' ? '' : 'the '}${name}`, 'news');
  if (empire !== ME) return game.say(`The enemy ${name} ${now ? 'has changed sides' : 'is dead'}`, 'news');
  const many = gone.length > 1;
  game.say(many ? `All ${gone.length} you had selected are ${now ? 'gone' : 'dead'}` : `Your ${name} ${now ? 'has changed sides' : kind === 'unit' ? 'has died' : 'is gone'}`, 'loss');
}

function hear(state) {
  const { ui, goals } = game;
  for (const e of state.events) {
    ui.effects.push({ ...e, at: ui.now });
    if (e.type === 'ability' && e.empire === ME) goals.ability = 1;
    if (e.type === 'dug' && e.empire === ME) ui.floats.push({ x: e.x, y: e.y, text: '+1 Thrall', at: ui.now });
    if (e.type === 'attacked' && e.empire === ME) defendBase(game, e);
    if (e.type === 'eliminated' && e.by === ME) goals.keeps++;
  }
  game.news.hear(state.events);
  game.sound.hear(state.events);
}

function runTick() {
  const { state, ui } = game;
  const commands = game.pending.splice(0);
  const ordered = new Set(commands.flatMap((c) => c.ids ?? []));
  const unfinished = [];
  const busy = []; // villagers at work, and a hunting hero, who get no new order this tick
  ui.prev.clear();
  for (const e of state.entities.values()) {
    if (e.kind === 'unit') {
      ui.prev.set(e.id, { x: e.x, y: e.y });
      const source = e.empire === ME && (e.type === 'villager' || (e.type === 'hero' && e.order?.type === 'gather')) && !ordered.has(e.id) && state.entities.get(e.order?.targetId);
      if (source) busy.push({ unit: e, job: e.order.type, source });
    } else if (e.empire === ME && e.progress < 1) unfinished.push(e);
  }
  // Copied, because someone who changes sides is the same object with another empire.
  const chosen = selection(game).map(({ id, type, kind, empire }) => ({ id, type, kind, empire }));
  const refused = step(state, [...commands, ...rivalOrders(state)]);
  hear(state);
  tellNews(state, unfinished, busy);
  keepSelection(state, chosen);
  for (const { command, reason } of refused) if (command.empire === ME) game.say(reason); // last, because a refusal matters more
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
  pace += (Math.min(elapsed, 100) - pace) * 0.02; // one long pause says little
  const sharp = Math.min(sharpest, devicePixelRatio || 1);
  // A fine screen has sharpness to spare, so it gives some up below 45 frames a second; below 28 everyone does.
  const least = sharp > 1 && pace <= 36 ? 1 : 0.75;
  if (pace > (sharp > 1 ? 22 : 36) && sharp > least) {
    sharpest = Math.max(least, sharp * 0.75);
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
    ui.effects = ui.effects.filter((e) => now - e.at < 1500);
    ui.ranges = new Set(ui.selected);
    draw(ctx, game.state, game.cam, ui);
  } catch (error) {
    report(error);
  }
  try { // apart, so that a fault in the picture never takes the buttons away
    updateHud();
  } catch (error) {
    report(error);
  }
  try {
    game.sound.update();
  } catch (error) {
    report(error);
  }
  document.getElementById('fault').hidden = !broken;
}
requestAnimationFrame(frame);
