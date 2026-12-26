import {
  AGES, BUILDINGS, FARM_SLOTS, FORMATIONS, GIFTS, HOUSES, MAP_SIZE, MAX_POP, QUEUE_LIMIT, RECOVER_COST, RESOURCES, TRADE, UNITS, UPGRADES,
  ageFor, buildingOf, priceOf, trainsAt,
} from '../sim/data.js';
import { canPlace, maxHp as mostHp, roomIn } from '../sim/economy.js';
import { canSee } from '../sim/sight.js';
import { whyNot } from '../sim/world.js';
import { effectOf, nameOf } from './names.js';
import { toScreen, toTile, pick } from './view.js';

export const ME = 0;
const SCROLL = 1000; // screen pixels a second
const EDGE = 5; // pixels from the window edge that scroll the view
const DOUBLE_MS = 350;
const DRAG = 10; // pixels a pressed button may slip and still be a click
const HOLD_MS = 350; // a finger resting this long starts a box
const NEAR = [[0, 0], [0, 12], [0, -12], [12, 0], [-12, 0]]; // a fingertip is wide, so its surroundings count too
// Whether fingers are the main way to point here. It changes words and layout; both ways always work.
export const isTouch = Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches);
export const isPhone = Boolean(globalThis.matchMedia?.('(pointer: coarse) and (max-height: 500px), (pointer: coarse) and (max-width: 600px)').matches); // as in style.css
const ZOOM_MIN = isPhone ? 0.3 : 0.5, ZOOM_MAX = 2;

// Drawn in a 24 by 24 box. Used by the top bar, the buttons and the pointer.
export const ICONS = {
  food: '<path d="M12 23V8" stroke="#6d5425" stroke-width="2"/><path d="M12 1c3 3 3 6 0 9-3-3-3-6 0-9zM12 13c1-4 4-5 7-5 0 4-3 6-7 6.500zM12 13c-1-4-4-5-7-5 0 4 3 6 7 6.500zM12 20c1-4 4-5 7-5 0 4-3 6-7 6.500zM12 20c-1-4-4-5-7-5 0 4 3 6 7 6.500z" fill="#d9ab4c" stroke="#5d431a"/>',
  wood: '<path d="M3 12 15 4l6 3-1 7-12 8-5-3z" fill="#7d5836" stroke="#2f1f12" stroke-width="1.300"/><path d="m8 15 12-8" stroke="#4b321d"/><ellipse cx="5.800" cy="16.500" rx="3.300" ry="4.500" transform="rotate(-24 5.800 16.500)" fill="#c69c69" stroke="#2f1f12" stroke-width="1.300"/><ellipse cx="5.800" cy="16.500" rx="1.300" ry="2" transform="rotate(-24 5.800 16.500)" fill="none" stroke="#7d5836"/>',
  silver: '<circle cx="14.500" cy="9.500" r="7" fill="#7f8b95" stroke="#23282d" stroke-width="1.300"/><circle cx="9.500" cy="14.500" r="7.500" fill="#cfd8de" stroke="#23282d" stroke-width="1.300"/><path d="M9.500 10v9M6 13h7" stroke="#59646e" stroke-width="1.800"/>',
  people: '<path d="M12 2c4 0 6 3 6 7 0 3 3 6 4 13H2c1-7 4-10 4-13 0-4 2-7 6-7z" fill="#a9a094" stroke="#23201d" stroke-width="1.300"/><path d="M12 6c2 0 3.500 2 3.500 4S14 15 12 15s-3.500-3-3.500-5S10 6 12 6z" fill="#2a2522"/>',
  build: '<path d="m4 21 9-11" stroke="#8a6238" stroke-width="3.500" stroke-linecap="round"/><path d="m8 5 6-3 8 7-3 4-3-2-2 1-5-4z" fill="#aab0b4" stroke="#22262a" stroke-width="1.300"/>',
  move: '<path d="M12 3v14M5 11l7 8 7-8" fill="none" stroke="#1c1815" stroke-width="6"/><path d="M12 3v14M5 11l7 8 7-8" fill="none" stroke="#e4dac3" stroke-width="3"/>',
  rally: '<path d="M6 23V2" stroke="#1c1815" stroke-width="4"/><path d="M6 22V2" stroke="#c9b58a" stroke-width="2"/><path d="M7 3h14l-4 5 4 5H7z" fill="#a32020" stroke="#1c1815"/>',
  sword: '<path d="M20 2 9 13l2.500 2.500L22 5z" fill="#d5dade" stroke="#1c1815" stroke-width="1.300"/><path d="m5 11 8 8M8 16l-5 5" stroke="#1c1815" stroke-width="5" stroke-linecap="round"/><path d="m5 11 8 8M8 16l-5 5" stroke="#b03028" stroke-width="2.500" stroke-linecap="round"/>',
  charge: '<path d="M3 21 14 10M10 6l8 8" stroke="#1c1815" stroke-width="5"/><path d="M3 21 14 10M10 6l8 8" stroke="#8a6238" stroke-width="2.500"/><path d="M13 3h8v8z" fill="#d5dade" stroke="#1c1815" stroke-width="1.300"/>',
  hold: '<path d="M4 3h16v9c0 5-4 8-8 10-4-2-8-5-8-10z" fill="#6d7780" stroke="#1c1815" stroke-width="1.500"/><path d="M12 5v14M7 10h10" stroke="#d8d2c4" stroke-width="2"/>',
  move2: '<path d="M4 11 10 6l6 5v7H4z" fill="#b59a6a" stroke="#1c1815" stroke-width="1.400"/><path d="M14 20h8m-3-3 3 3-3 3" fill="none" stroke="#1c1815" stroke-width="5"/><path d="M14 20h8m-3-3 3 3-3 3" fill="none" stroke="#e4dac3" stroke-width="2.200"/>',
  demolish: '<path d="M3 21h18l-3-6-3 2-2-6-4 4-2-3z" fill="#8b8375" stroke="#1c1815" stroke-width="1.400"/><path d="m13 1-3 5 4 1-3 5" fill="none" stroke="#e0523f" stroke-width="2.200"/>',
  xp: '<path d="m12 1 3 7.500 8 .5-6 5 2 8-7-4.500L5 22l2-8-6-5 8-.5z" fill="#d8b46a" stroke="#3a2a10" stroke-width="1.300"/>',
  chest: '<path d="M3 11c0-5 3-7 9-7s9 2 9 7v9H3z" fill="#7d5836" stroke="#1c1815" stroke-width="1.400"/><path d="M3 12h18M7 5v15M17 5v15" stroke="#c9b58a" stroke-width="1.600"/><path d="M10 10h4v5h-4z" fill="#d8b46a" stroke="#1c1815"/>',
  shelter: '<path d="M3 11 12 3l9 8v11H3z" fill="#b59a6a" stroke="#1c1815" stroke-width="1.400"/><path d="M8 22v-9h8v9z" fill="#1c1815"/><path d="M12 9v9m-3.500-3.500L12 18l3.500-3.500" fill="none" stroke="#e4dac3" stroke-width="2"/>',
  leave: '<path d="M3 11 12 3l9 8v11H3z" fill="#b59a6a" stroke="#1c1815" stroke-width="1.400"/><path d="M8 22v-9h8v9z" fill="#1c1815"/><path d="M12 21v-9m-3.500 3.500L12 12l3.500 3.500" fill="none" stroke="#e4dac3" stroke-width="2"/>',
  bell: '<path d="M12 2c5 0 6 4 6 8 0 5 1 6 3 8H3c2-2 3-3 3-8 0-4 1-8 6-8z" fill="#c8a55a" stroke="#1c1815" stroke-width="1.400"/><path d="M9.500 19a2.500 2.500 0 0 0 5 0z" fill="#7d5836" stroke="#1c1815"/>',
  group: '<g fill="#d5cbb4" stroke="#1c1815"><circle cx="8" cy="7" r="2.700"/><circle cx="16" cy="6" r="2.700"/><circle cx="5" cy="14" r="2.700"/><circle cx="12.500" cy="12.500" r="2.700"/><circle cx="19" cy="14" r="2.700"/><circle cx="10" cy="19" r="2.700"/></g>',
  line: '<g fill="#d5cbb4" stroke="#1c1815"><circle cx="4" cy="8" r="2.700"/><circle cx="12" cy="8" r="2.700"/><circle cx="20" cy="8" r="2.700"/><circle cx="4" cy="16" r="2.700"/><circle cx="12" cy="16" r="2.700"/><circle cx="20" cy="16" r="2.700"/></g>',
  wedge: '<g fill="#d5cbb4" stroke="#1c1815"><circle cx="12" cy="4.500" r="2.700"/><circle cx="8" cy="11.500" r="2.700"/><circle cx="16" cy="11.500" r="2.700"/><circle cx="4" cy="18.500" r="2.700"/><circle cx="12" cy="18.500" r="2.700"/><circle cx="20" cy="18.500" r="2.700"/></g>',
  spread: '<g fill="#d5cbb4" stroke="#1c1815"><circle cx="3.500" cy="4" r="2.300"/><circle cx="20.500" cy="4" r="2.300"/><circle cx="12" cy="12" r="2.300"/><circle cx="3.500" cy="20" r="2.300"/><circle cx="20.500" cy="20" r="2.300"/></g>',
  column: '<g fill="#d5cbb4" stroke="#1c1815"><circle cx="7" cy="4" r="2.3"/><circle cx="12" cy="4" r="2.3"/><circle cx="17" cy="4" r="2.3"/><circle cx="7" cy="9.5" r="2.3"/><circle cx="12" cy="9.5" r="2.3"/><circle cx="17" cy="9.5" r="2.3"/><circle cx="7" cy="15" r="2.3"/><circle cx="12" cy="15" r="2.3"/><circle cx="17" cy="15" r="2.3"/><circle cx="7" cy="20.5" r="2.3"/><circle cx="12" cy="20.5" r="2.3"/><circle cx="17" cy="20.5" r="2.3"/></g>',
  square: '<g fill="#d5cbb4" stroke="#1c1815"><circle cx="4" cy="4" r="2.7"/><circle cx="12" cy="4" r="2.7"/><circle cx="20" cy="4" r="2.7"/><circle cx="4" cy="12" r="2.7"/><circle cx="20" cy="12" r="2.7"/><circle cx="4" cy="20" r="2.7"/><circle cx="12" cy="20" r="2.7"/><circle cx="20" cy="20" r="2.7"/><circle cx="12" cy="12" r="2.7"/></g>',
  crescent: '<g fill="#d5cbb4" stroke="#1c1815"><circle cx="3" cy="6" r="2.5"/><circle cx="5" cy="12.5" r="2.5"/><circle cx="9" cy="17" r="2.5"/><circle cx="15" cy="17" r="2.5"/><circle cx="19" cy="12.5" r="2.5"/><circle cx="21" cy="6" r="2.5"/><circle cx="12" cy="11" r="2.5"/></g>',
  no: '<path d="m5 5 14 14M19 5 5 19" stroke="#1c1815" stroke-width="7"/><path d="m5 5 14 14M19 5 5 19" stroke="#c22a2a" stroke-width="4"/>',
};
const cursor = (icon) => {
  const badge = icon ? `<svg x="13" y="13" width="19" height="19" viewBox="0 0 24 24">${ICONS[icon]}</svg>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M2 2v19l5-4 3 7 4-2-3-7h6z" fill="#d8d2c4" stroke="#171412" stroke-width="1.600" stroke-linejoin="round"/>${badge}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, default`;
};
export const CURSORS = { ...Object.fromEntries(['', ...Object.keys(ICONS)].map((k) => [k, cursor(k)])), grab: 'grabbing' };

// ---- questions about the state ----

export const mine = (e) => e && e.empire === ME;
export const isFoe = (e) => e?.empire > ME;
// An entity, or a heap of rubble, a way stone, a free village or a treasure, which can be selected too.
export function thing(game, id) {
  const { entities, rubble, stones = [], villages = [], treasures = [] } = game.state;
  const as = (kind, list) => { const it = list.find((e) => e.id === id); return it && { type: kind, ...it, kind }; };
  return entities.get(id) ?? as('rubble', rubble) ?? as('stone', stones) ?? as('village', villages) ?? as('treasure', treasures);
}
const all = (game, test) => [...game.state.entities.values()].filter(test);
export const selection = (game) => [...game.ui.selected].map((id) => thing(game, id)).filter(Boolean);
export const villagers = (game) => all(game, (e) => mine(e) && e.type === 'villager');
export const idleVillagers = (game) => villagers(game).filter((v) => !v.order);
export const myKeep = (game) => all(game, (e) => mine(e) && e.type === 'keep')[0];

// Where something stands on the ground, in tiles.
export function centreOf(e) {
  const half = e.kind === 'building' || e.kind === 'rubble' ? (BUILDINGS[e.type].size - 1) / 2 : e.kind === 'stone' ? 0.5 : e.kind === 'village' ? 1 : 0;
  return { x: e.x + half, y: e.y + half };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const part = (cost, share) => Object.fromEntries(Object.entries(cost).map(([what, n]) => [what, Math.ceil(n * share)]));
const movePrice = (type, house) => (HOUSES[house].town.rule === 'growth' ? {} : part(priceOf(type, house), 1 / 4));
const repairPrice = (game, b) => (all(game, (e) => mine(e) && e.type === 'masons' && e.progress >= 1).length ? {} // free
  : part(priceOf(b.type, raceOf(game)), (1 - b.hp / maxHp(game, b)) / 2));
const rebuildPrice = (type, house) => part(priceOf(type, house), 1 / 2);
export const raceOf = (game, empire = ME) => game.state.empires[empire].house;
export const houseOf = (game, empire = ME) => HOUSES[raceOf(game, empire)];
const costHere = (game, type) => buildingOf(type, raceOf(game)).cost;
export const maxHp = (game, e) => mostHp(game.state, e);
export const hero = (game) => all(game, (e) => mine(e) && e.type === 'hero')[0];
export const soldiers = (game) => all(game, (e) => mine(e) && e.kind === 'unit' && e.type !== 'villager' && !e.down);
export const idleSoldiers = (game) => soldiers(game).filter((e) => !e.order && e.type !== 'hero');
const BASE = 25; // tiles around a keep
const CLOSE = 12; // tiles within which soldiers answer an attack by themselves
// When the base is attacked, whoever stands about elsewhere comes to fight. Those with orders, on hold or in a fight stay, and so do machines.
export function defendBase(game, spot) {
  const near = (e, tiles) => Math.hypot(centreOf(e).x - spot.x, centreOf(e).y - spot.y) <= tiles;
  const victim = game.state.entities.get(spot.id);
  const isTown = victim?.kind === 'building' && !['post', 'lodge'].includes(victim.type);
  if (!isTown && !all(game, (e) => mine(e) && e.type === 'keep').some((k) => near(k, BASE))) return;
  const ids = soldiers(game).filter((e) => !e.order && !e.foe && !['ram', 'catapult'].includes(e.type) && !near(e, CLOSE)).map((e) => e.id);
  if (!ids.length) return;
  order(game, { type: 'attackMove', ids, x: Math.round(spot.x), y: Math.round(spot.y), formation: game.formation });
  game.say(`${ids.length === 1 ? 'One of your soldiers comes' : `${ids.length} soldiers come`} back to defend your base`, 'news');
}
const REACH = 30; // tiles a villager without work looks for some
const HELPERS = 2; // who join one site or repair by themselves
// Gives villagers whose work ran out the next thing to do: unfinished buildings, then ruins, then repairs, then goods, the same as
// before if there are any. `lost` holds what each brought in and how often this was tried, as the first choice may be out of reach.
export function findWork(game, lost) {
  const { state } = game;
  const foes = all(game, (e) => isFoe(e) && e.kind === 'unit' && e.type !== 'villager' && canSee(state, ME, e));
  const isSafe = (e) => !foes.some((f) => distance(f, centreOf(e)) < 10);
  const mineHere = all(game, (e) => mine(e) && e.kind === 'building' && isSafe(e));
  const ruins = state.rubble.filter((r) => r.empire === ME && isSafe(r));
  const goods = all(game, (e) => e.kind === 'resource' && state.sight[ME][e.y * state.map.size + e.x] > 0 && isSafe(e));
  const hands = new Map();
  for (const v of villagers(game)) if (v.order?.targetId) hands.set(v.order.targetId, (hands.get(v.order.targetId) ?? 0) + 1);
  const isTaken = (e, most) => (hands.get(e.id) ?? 0) >= most;
  const stock = { ...state.empires[ME] };
  const plants = houseOf(game).town.rule === 'growth'; // their buildings need no hands
  for (const [id, job] of lost) {
    const u = state.entities.get(id);
    const near = (list) => list.map((e) => [distance(centreOf(e), u), e]).filter(([d]) => d <= REACH).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
    const about = near(mineHere);
    const wants = [];
    const add = (list, type, name = 'targetId') => { for (const e of list) wants.push({ type, ids: [id], [name]: e.id }); };
    if (!plants) {
      add(about.filter((b) => b.progress < 1 && !isTaken(b, HELPERS)), 'construct');
      add(near(ruins).filter((r) => !isTaken(r, 1)), 'rebuild', 'rubbleId');
    }
    add(about.filter((b) => isDamaged(game, b) && !isTaken(b, HELPERS)), 'repair');
    const found = near(goods);
    for (const what of ['food', 'wood', 'silver'].sort((a, b) => (b === job.gives) - (a === job.gives) || stock[a] - stock[b]))
      add([...found.filter((r) => RESOURCES[r.type].gives === what).slice(0, 2), ...about.filter((b) => WORKED[b.type] === what && b.progress >= 1 && !isTaken(b, FARM_SLOTS)).slice(0, 1)], 'gather');
    const able = wants.filter((c) => !refusal(game, c));
    if (!able.length) continue;
    const command = able[job.tries++ % able.length];
    order(game, { ...command, unasked: true });
    const at = command.targetId ?? command.rubbleId;
    hands.set(at, (hands.get(at) ?? 0) + 1);
    const it = state.entities.get(at);
    if (command.type === 'gather') stock[RESOURCES[it.type]?.gives ?? WORKED[it.type]] += 100; // so that a crowd spreads out
  }
}
// What villagers bring in from a building they work at.
export const WORKED = { farm: 'food', silverleaf: 'silver', grove: 'wood' };
export const isTrainer = (game, b) => b?.kind === 'building' && trainsAt(b.type, raceOf(game), b.tribe).length > 0;
// How many are in shelter, and with those still on their way.
const insideCount = (game) => all(game, (e) => mine(e) && e.inside?.length).reduce((n, b) => n + b.inside.length, 0);
export const refugees = (game) => insideCount(game) + villagers(game).filter((v) => v.order?.type === 'shelter').length;
const nobodyLeft = (game) => (insideCount(game) ? 'Every villager is in shelter' : 'You have no villagers');
const isDamaged = (game, b) => b.kind === 'building' && b.progress >= 1 && b.hp < maxHp(game, b);

// What a pending order will cost. Orders given while paused count before they run.
export function costOf(game, c) {
  const it = thing(game, c.buildingId ?? c.rubbleId);
  switch (c.type) {
    case 'build': return costHere(game, c.building);
    case 'train': return UNITS[c.unit].cost;
    case 'buildWall': return part(costHere(game, 'wall'), c.tiles.length);
    case 'upgradeTower': return BUILDINGS[c.to].cost;
    case 'relocate': return it ? movePrice(it.type, raceOf(game)) : {};
    case 'rebuild': return it ? rebuildPrice(it.type, raceOf(game)) : {};
    case 'recoverHero': return RECOVER_COST;
    case 'advance': return AGES[game.state.empires[ME].age + 1]?.cost ?? {};
    case 'study': return UPGRADES[c.id].cost;
    case 'trade': return { [c.sell]: TRADE.lot };
    case 'cancelTrain': return it?.queue.length ? part(UNITS[it.queue.at(-1).unit].cost, -1) : {}; // the refund
    default: return {};
  }
}

// Why the rules would refuse this order now, or null. Orders still waiting count as paid for.
export function refusal(game, command) {
  const { state, pending } = game;
  if (!pending.length) return whyNot(state, ME, command);
  const purse = { ...state.empires[ME] };
  for (const c of pending) for (const [name, amount] of Object.entries(costOf(game, c))) purse[name] -= amount;
  return whyNot({ ...state, empires: state.empires.with(ME, purse) }, ME, command);
}

function trainRefusal(game, building, unit) {
  const planned = (type) => game.pending.filter((c) => c.type === type && c.buildingId === building.id).length;
  const waiting = building.queue.length + planned('train') - planned('cancelTrain');
  if (waiting >= QUEUE_LIMIT) return 'The queue is full';
  const coming = game.pending.reduce((n, c) => n + (c.type === 'train' ? UNITS[c.unit].people : 0), 0);
  if (game.state.empires[ME].popUsed + coming + UNITS[unit].people > MAX_POP) return `Your town is full (${MAX_POP} people)`;
  return refusal(game, { type: 'train', buildingId: building.id, unit });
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
  game.sound?.speak([...game.ui.selected].map((id) => game.state.entities.get(id)));
}

export function togglePause(game) {
  game.paused = !game.paused;
}

function train(game, building, unit) {
  const reason = building ? trainRefusal(game, building, unit) : 'You have no keep';
  if (reason) return game.say(reason);
  order(game, { type: 'train', buildingId: building.id, unit });
}

export function cancelTrain(game) {
  const [building] = selection(game);
  if (mine(building) && building.queue) order(game, { type: 'cancelTrain', buildingId: building.id });
}

// Two buildings only stand on a place the land offers.
const SITES = { post: 'stones', lodge: 'villages' };
const freeSites = (game, type) => (game.state[SITES[type]] ?? []).filter((s) => !all(game, (e) => e.type === type && e.x === s.x && e.y === s.y).length);

export function startPlacing(game, building) {
  const reason = buildRefusal(game, building) ?? (villagers(game).length ? null : nobodyLeft(game));
  if (reason) return game.say(reason);
  game.ui.aim = null;
  game.ui.ghost = { building, x: -99, y: -99, reason: null };
  if (isTouch) game.say(building === 'wall' ? 'Drag on the land to lay a line' : building === 'post' ? 'Tap a way stone' : building === 'lodge' ? 'Tap a free village' : 'Tap the land, or drag to find the right place', 'news');
}

// A moved building keeps its id, so it stays selected. Its reach and queue are the rules' business.
function startMoving(game, building) {
  const reason = moveRefusal(game, building);
  if (reason) return game.say(reason);
  game.ui.aim = null;
  game.ui.ghost = { building: building.type, x: -99, y: -99, reason: null, moving: building.id };
  if (isTouch) game.say('Tap the new place', 'news');
}
const moveRefusal = (game, b) => refusal(game, { type: 'relocate', buildingId: b.id });

const ownUnits = (game) => selection(game).filter((e) => mine(e) && e.kind === 'unit');
const fightersIn = (units) => units.filter((e) => e.type !== 'villager');
export function command(game, type) {
  const ids = ownUnits(game).map((e) => e.id);
  if (ids.length) order(game, { type, ids });
}

// The next click on the land carries this out: 'attackMove', 'rally' or 'shelter'.
function startAim(game, aim) {
  game.ui.ghost = null;
  game.ui.aim = aim;
}

export function finishAim(game, target, tile) {
  const { aim } = game.ui;
  if (aim === 'shelter') sendToShelter(game, mine(target) && target.kind === 'building' && roomIn(target) ? target : null);
  else giveOrder(game, target, tile, aim === 'attackMove');
}

// ---- shelter ----

// Without a building everyone goes to the nearest one with room.
function sendToShelter(game, building) {
  const ids = ownUnits(game).filter((e) => e.type === 'villager').map((e) => e.id);
  if (ids.length) attempt(game, { type: 'shelter', ids, ...(building && { buildingId: building.id }) }, building && centreOf(building));
}
function aimShelter(game) {
  if (game.ui.aim !== 'shelter') return startAim(game, 'shelter');
  game.ui.aim = null; // a second press means the nearest
  sendToShelter(game, null);
}
// It stops all work, so it takes a second press.
export const ALARM = { id: 'alarm' };
export function ringAlarm(game) {
  if (!villagers(game).length) return game.say(nobodyLeft(game));
  if (!isSure(game, ALARM)) {
    game.ui.sure = { ...ALARM, at: game.ui.now };
    return;
  }
  game.ui.sure = null;
  attempt(game, { type: 'shelter' });
}
export const callBack = (game, building) => attempt(game, { type: 'leave', ...(building && { buildingId: building.id }) });

// Repairs and rebuilding go to whoever is nearest unless villagers are selected.
const atWork = (game, type, target, key) => ({ type, ids: builders(game, centreOf(target)), [key]: target.id });
function attempt(game, orders, spot) {
  const reason = refusal(game, orders);
  if (reason) return game.say(reason);
  order(game, orders);
  if (spot) mark(game, 'build', spot);
}
export function rebuild(game, rubble) {
  const heap = thing(game, rubble.id);
  if (!heap) return game.say('The rubble is gone');
  attempt(game, atWork(game, 'rebuild', heap, 'rubbleId'), centreOf(heap));
}

const SURE_MS = 3000;
export const isSure = (game, b) => game.ui.sure?.id === b.id && game.ui.now - game.ui.sure.at < SURE_MS;
function demolish(game, b) {
  if (!isSure(game, b)) {
    const reason = refusal(game, { type: 'demolish', buildingId: b.id });
    if (reason) return game.say(reason);
    game.ui.sure = { id: b.id, at: game.ui.now };
    return;
  }
  game.ui.sure = null;
  order(game, { type: 'demolish', buildingId: b.id });
}

export function useAbility(game) {
  const reason = refusal(game, { type: 'ability' });
  if (reason) game.say(reason);
  else if (!game.pending.some((c) => c.type === 'ability')) order(game, { type: 'ability' });
}
// Switches are on until someone turns them off. Storage may be forbidden; they then last as long as the page.
export function isOnAtFirst(key) {
  try { return localStorage.getItem(`ashbrand.${key}`) !== 'off'; } catch { return true; }
}
export function remember(key, on) {
  try { localStorage.setItem(`ashbrand.${key}`, on ? 'on' : 'off'); } catch { /* not allowed here */ }
}
// Tells the rules whether the hero uses the ability alone. Every match starts without knowing.
export function sendAuto(game) {
  const orders = { type: 'autoAbility', on: game.autoAbility };
  if (!refusal(game, orders)) order(game, orders);
}
export function toggleAuto(game) {
  game.autoAbility = !game.autoAbility;
  remember('auto', game.autoAbility);
  sendAuto(game);
}
export const recoverHero = (game) => attempt(game, { type: 'recoverHero' });

export function selectArmy(game) {
  const ids = soldiers(game).map((e) => e.id);
  if (!ids.length) return game.say('You have no soldiers');
  select(game, ids);
}

// ---- what can be done now, as buttons and keys ----

export const BUILD_MENU = { Town: ['house', 'farm', 'silverleaf', 'market', 'post', 'works'], Army: ['barracks', 'forge', 'lodge'], Defence: ['watchtower', 'wall', 'gate'] };
const BUILD_KEYS = { house: 'h', farm: 'f', silverleaf: 'i', market: 't', post: 'p', works: 'z', barracks: 'b', forge: 'o', lodge: 'e', watchtower: 'w', wall: 'l', gate: 'n', special: 'y' };
const SLOT_KEYS = ['z', 'x', 'c', 'e', 'i', 't'];
const TROOP_KEYS = { villager: 'v', swordsman: 'z', spearman: 's', archer: 'x', mage: 'x', cavalry: 'c', healer: 'e', ram: 't', catapult: 'g' };
const troopKey = (unit, house) => TROOP_KEYS[unit] ?? (unit === HOUSES[house].troop ? 'i' : unit === HOUSES[house].elite ? 'a' : 'z');
const FORMATION_KEYS = { line: 'c', wedge: 'e', spread: 'r', column: 'z', square: 'i', crescent: 'm' }; // X stops, as it always did

// The rules allow one of each race's own building; a planned one counts too.
const buildRefusal = (game, type) => (type === houseOf(game).special && game.pending.some((c) => c.building === type)
  ? 'You can only have one of those' : refusal(game, { type: 'build', building: type }));
const ageOf = (game) => game.state.empires[ME].age ?? 0;
// The name of the age something still waits for, or null.
const lockedBy = (game, age) => (age > ageOf(game) ? houseOf(game).ages[age] : null);
const buildItem = (game, type) => ({
  locked: lockedBy(game, ageFor(type, raceOf(game))),
  id: type, key: BUILD_KEYS[type] ?? BUILD_KEYS.special, picture: type, cost: costHere(game, type), active: game.ui.ghost?.building === type && !game.ui.ghost.moving,
  reason: buildRefusal(game, type), run: () => startPlacing(game, type),
});
const trainItem = (game, building, unit, key) => ({
  locked: lockedBy(game, ageFor(unit, raceOf(game))),
  id: unit, key, picture: unit, cost: UNITS[unit].cost, trainer: building,
  reason: building ? trainRefusal(game, building, unit) : 'You have no keep', run: () => train(game, building, unit),
});
const orderItems = (game, ids) => ids.map((id) => ({
  attackMove: { id, key: 'a', icon: 'charge', active: game.ui.aim === 'attackMove', run: () => startAim(game, 'attackMove') },
  stop: { id, key: 's', icon: 'no', run: () => command(game, 'stop') },
  hold: { id, key: 'g', icon: 'hold', run: () => command(game, 'hold') },
  shelter: { id, key: 'c', icon: 'shelter', active: game.ui.aim === 'shelter', reason: refusal(game, { type: 'shelter' }), run: () => aimShelter(game) },
})[id]);

const formationItems = (game) => FORMATIONS.map((id) => ({
  id, key: FORMATION_KEYS[id], icon: id, active: game.formation === id, run: () => { game.formation = game.formation === id ? 'group' : id; }, // the same one again: a loose group
}));

// Reaching the next age, with one of its two gifts.
function advanceItems(game) {
  const next = ageOf(game) + 1;
  return (GIFTS[raceOf(game)][next] ?? []).map((gift, i) => {
    const orders = { type: 'advance', gift: i };
    const planned = game.pending.some((c) => c.type === 'advance');
    const [unit] = Object.keys(gift.gives?.units ?? {});
    return {
      id: `gift${i}`, key: SLOT_KEYS[i], rich: true, label: gift.name, does: effectOf(gift, raceOf(game)), cost: AGES[next].cost,
      ...(unit ? { picture: unit } : { icon: Object.keys(gift.gives ?? {})[0] ?? 'xp' }), tip: [newAgeText(game, next)],
      reason: planned ? 'You are already on your way to the next age' : refusal(game, orders), run: () => attempt(game, orders),
    };
  });
}
export function opensAt(house, age) {
  const { special, turrets } = HOUSES[house];
  return ['forge', 'watchtower', 'silverleaf', 'lodge', 'works', special, ...turrets.slice(1), ...trainsAt('barracks', house)].filter((type) => ageFor(type, house) === age);
}
// What an age brings besides its gift.
function newAgeText(game, age) {
  const house = raceOf(game);
  const opens = opensAt(house, age);
  const boost = AGES[age].boost ? ` Everyone: ${effectOf(AGES[age], house)}.` : '';
  return `You get this gift${opens.length ? `, and can use: ${opens.map((type) => nameOf(type, house)).join(', ')}` : ''}.${boost} Takes ${AGES[age].ticks / 20} seconds.`;
}

const STUDY_ICONS = { blades: 'sword', plate: 'hold', blades2: 'sword', plate2: 'hold', axes: 'wood', hunting: 'food', picks: 'silver', carts: 'people' };
function studyItems(game, b) {
  const done = game.state.empires[ME].upgrades ?? [];
  const items = Object.entries(UPGRADES).filter(([id, u]) => u.at === b.type && !done.includes(id)).map(([id, u], i) => {
    const orders = { type: 'study', buildingId: b.id, id };
    const planned = game.pending.some((c) => c.type === 'study' && (c.id === id || c.buildingId === b.id));
    return {
      id, key: SLOT_KEYS[i], icon: STUDY_ICONS[id], label: u.name, cost: u.cost, locked: lockedBy(game, u.age), active: b.study?.id === id,
      tip: [`${effectOf(u, raceOf(game))}, for good.`], reason: planned ? 'It is already being studied' : refusal(game, orders), run: () => attempt(game, orders),
    };
  });
  if (b.study) items.push({ id: 'cancelStudy', key: 'x', icon: 'no', tip: ['Stops the work and pays you back.'], run: () => order(game, { type: 'cancelStudy', buildingId: b.id }) });
  return items;
}

const GOODS = ['food', 'wood', 'silver'];
const tradeItems = (game, b) => GOODS.flatMap((sell) => GOODS.filter((buy) => buy !== sell).map((buy) => {
  const orders = { type: 'trade', buildingId: b.id, sell, buy };
  const gain = Math.round(TRADE.lot * game.state.empires[ME].rates[sell]);
  return {
    id: `trade-${sell}-${buy}`, trade: { sell, buy, gain }, label: `Sell ${TRADE.lot} ${sell} for ${gain} ${buy}`,
    tip: [`You give ${TRADE.lot} ${sell} and get ${gain} ${buy}.`, 'Each sale lowers the price. It slowly recovers.'],
    reason: refusal(game, orders), run: () => { const why = refusal(game, orders); if (why) game.say(why); else order(game, orders); },
  };
}));


const giveItems = (game, b, goods) => goods.map((gives, i) => ({
  id: `give-${gives}`, key: SLOT_KEYS[i], icon: gives, label: gives === 'xp' ? 'Experience' : gives[0].toUpperCase() + gives.slice(1), active: b.gives === gives,
  tip: [gives === 'xp' ? 'Earns experience, which gives you cards.' : `Brings in ${gives} by itself.`],
  run: () => order(game, { type: 'postGives', buildingId: b.id, gives }),
}));

function buildingItems(game, b) {
  const items = [];
  if (b.inside?.length) items.push({ id: 'leave', key: 'e', icon: 'leave', run: () => callBack(game, b) });
  if (b.type !== 'keep' && b.type !== 'lodge') items.push({
    id: 'move', key: 'm', icon: 'move2', cost: movePrice(b.type, raceOf(game)), active: game.ui.ghost?.moving === b.id,
    reason: moveRefusal(game, b), run: () => startMoving(game, b),
  });
  if (b.progress >= 1) {
    const job = { type: 'repair', ids: [villagers(game)[0]?.id], buildingId: b.id };
    items.push({
      id: 'repair', key: 'r', icon: 'build', cost: isDamaged(game, b) ? repairPrice(game, b) : null,
      reason: !isDamaged(game, b) ? 'It is not damaged' : villagers(game).length ? refusal(game, job) : nobodyLeft(game),
      run: () => (isDamaged(game, b) ? attempt(game, atWork(game, 'repair', b, 'buildingId'), centreOf(b)) : game.say('It is not damaged')),
    });
  }
  if (b.type !== 'keep') items.push({ id: 'demolish', key: 'delete', icon: 'demolish', active: isSure(game, b), run: () => demolish(game, b) });
  return items;
}

// Groups of { id, key, icon or picture, cost, reason, active, run }. Buttons and keys both come from here.
export function actionsFor(game) {
  const chosen = selection(game);
  const [one] = chosen;
  if (one?.kind === 'rubble' && mine(one)) {
    return { Rubble: [{
      id: 'rebuild', key: 'r', picture: one.type, cost: rebuildPrice(one.type, raceOf(game)),
      reason: refusal(game, atWork(game, 'rebuild', one, 'rubbleId')), run: () => rebuild(game, one),
    }] };
  }
  if (one?.kind === 'stone') return { 'Way stone': [buildHere(game, 'post', one)] };
  if (one?.kind === 'village') return { 'Free village': [buildHere(game, 'lodge', one)] };
  if (one?.kind === 'building' && mine(one)) {
    const groups = {};
    const trains = one.progress >= 1 ? trainsAt(one.type, raceOf(game), one.tribe) : [];
    if (trains.length) {
      groups.Train = trains.map((unit) => trainItem(game, one, unit, troopKey(unit, raceOf(game))));
      groups.Train.push({ id: 'rally', key: 'p', icon: 'rally', active: game.ui.aim === 'rally', run: () => startAim(game, 'rally') });
    }
    const next = one.type === 'keep' && !game.state.empires[ME].aging && houseOf(game).ages[ageOf(game) + 1];
    if (next) groups[`Reach the ${next} age and take one gift`] = advanceItems(game);
    if (one.progress >= 1 && ['forge', 'market'].includes(one.type)) {
      const studies = studyItems(game, one);
      if (studies.length) groups.Upgrades = studies;
      if (one.type === 'market') groups[`Sell ${TRADE.lot} of one for`] = tradeItems(game, one);
    }
    if (one.type === 'post' && one.progress >= 1) groups['What it brings you'] = giveItems(game, one, ['xp', ...GOODS]);
    if (one.type === 'works' && one.progress >= 1) groups['What it makes'] = giveItems(game, one, GOODS);
    if (one.type === 'watchtower' && one.progress >= 1 && !one.upgrade) {
      groups['Turn it into'] = houseOf(game).turrets.map((to, i) => {
        const orders = { type: 'upgradeTower', buildingId: one.id, to };
        return { id: to, key: SLOT_KEYS[i], picture: to, rich: true, locked: lockedBy(game, ageFor(to, raceOf(game))), cost: BUILDINGS[to].cost, reason: refusal(game, orders), run: () => attempt(game, orders) };
      });
    }
    groups[one.type === 'keep' ? 'Keep' : 'Building'] = buildingItems(game, one);
    return groups;
  }
  const units = chosen.filter((e) => mine(e) && e.kind === 'unit');
  if (units.length && !units.some((e) => e.type === 'villager')) return { Orders: orderItems(game, ['attackMove', 'stop', 'hold']), Formation: formationItems(game) };
  const groups = Object.fromEntries(Object.entries(BUILD_MENU).map(([name, types]) => [name, types.map((type) => buildItem(game, type))]));
  groups.Army.push(buildItem(game, houseOf(game).special));
  const orders = units.length && { Orders: orderItems(game, ['stop', 'shelter']) };
  if (units.length) return isPhone ? { ...orders, ...groups } : { ...groups, ...orders }; // a phone shows only the first few at once
  groups.Town.push(trainItem(game, myKeep(game), 'villager', 'v'));
  return groups;
}

// A building on the place that is selected, without aiming.
const buildHere = (game, type, { x, y, tribe }) => ({
  ...buildItem(game, type), active: false, tribe,
  run() {
    startPlacing(game, type);
    if (!game.ui.ghost) return;
    Object.assign(game.ui.ghost, { x, y });
    place(game, false);
    game.ui.ghost = null;
  },
});

export function centreOnKeep(game) {
  const keep = myKeep(game);
  if (keep) centreOn(game, centreOf(keep));
}

export function nextIdle(game, who = 'villager') {
  const idle = (who === 'villager' ? idleVillagers : idleSoldiers)(game).sort((a, b) => a.id - b.id);
  if (!idle.length) return game.say(who === 'villager' ? 'Every villager is working' : 'No soldier is standing idle', 'news');
  const next = idle.find((v) => v.id > game.lastIdle) ?? idle[0];
  game.lastIdle = next.id;
  select(game, [next.id]);
  centreOn(game, next);
}

// Whoever is selected builds; otherwise the nearest villager, idle ones first.
function builders(game, spot) {
  const chosen = ownUnits(game).filter((e) => e.type === 'villager');
  if (chosen.length) return chosen.map((v) => v.id);
  const waiting = new Set(game.pending.flatMap((c) => c.ids ?? [])); // already given an order while paused
  const idle = idleVillagers(game).filter((v) => !waiting.has(v.id));
  const nearest = (idle.length ? idle : villagers(game)).sort((a, b) => distance(a, spot) - distance(b, spot))[0];
  return nearest ? [nearest.id] : [];
}

function place(game, keepPlacing) {
  const { ghost } = game.ui;
  const spot = centreOf({ ...ghost, kind: 'building', type: ghost.building });
  const { x, y } = ghost;
  const chosen = ownUnits(game).filter((e) => e.type === 'villager').map((e) => e.id);
  const orders = ghost.moving
    ? { type: 'relocate', ids: chosen, buildingId: ghost.moving, x, y }
    : { type: 'build', ids: builders(game, spot), building: ghost.building, x, y };
  const reason = ghost.reason ?? refusal(game, orders);
  if (reason) return game.say(reason);
  order(game, orders);
  mark(game, 'build', spot);
  if (!keepPlacing || ghost.moving) game.ui.ghost = null;
}

// A line of tiles joined side to side, so nothing slips through a corner and the wall looks whole.
export function wallTiles(from, to) {
  const tiles = [{ x: from.x, y: from.y }];
  let { x, y } = from;
  const wide = Math.abs(to.x - x), high = Math.abs(to.y - y);
  for (let done = { x: 0, y: 0 }; done.x < wide || done.y < high;) {
    if (done.y >= high || (done.x < wide && (done.x + 0.5) * high <= (done.y + 0.5) * wide)) {
      x += Math.sign(to.x - x);
      done.x++;
    } else {
      y += Math.sign(to.y - y);
      done.y++;
    }
    tiles.push({ x, y });
  }
  return tiles;
}

function layWall(game, keepPlacing) {
  const tiles = game.ui.wallLine.filter((t) => t.ok).map(({ x, y }) => ({ x, y }));
  game.ui.wallLine = null;
  if (!tiles.length) return game.say('No wall can stand there');
  const middle = tiles[tiles.length >> 1];
  const orders = { type: 'buildWall', ids: builders(game, tiles[0]), tiles };
  const reason = refusal(game, orders);
  if (reason) return game.say(reason);
  order(game, orders);
  mark(game, 'build', middle);
  if (!keepPlacing) game.ui.ghost = null;
}

// What a right-click on this spot would do: { icon, mark, at, commands }, or null.
export function rightClick(game, target, tile, attackMove = false) {
  const chosen = selection(game).filter(mine);
  const units = chosen.filter((e) => e.kind === 'unit');
  const ids = units.map((e) => e.id);
  const workers = units.filter((e) => e.type === 'villager').map((e) => e.id);
  const others = fightersIn(units).map((e) => e.id);
  if (target?.type === 'deer') { // the hero hunts too
    const hunter = units.find((e) => e.type === 'hero');
    if (hunter) workers.push(...others.splice(others.indexOf(hunter.id), 1));
  }
  const at = target ? centreOf(target) : tile;
  const spot = { x: Math.round(at.x), y: Math.round(at.y) };
  if (attackMove && ids.length && !(target?.type === 'deer' && workers.length)) return { icon: 'sword', mark: 'attack', at: tile, commands: [{ type: 'attackMove', ids, x: Math.round(tile.x), y: Math.round(tile.y) }] };
  if (units.length && isFoe(target) && target.kind !== 'rubble' && !target.down) {
    // Rams cannot hit people and healers hit no one, so among others they just come along.
    const able = units.filter((e) => e.type !== 'healer' && (target.kind === 'building' || e.type !== 'ram'));
    const strike = (able.length ? able : units).map((e) => e.id);
    const commands = [{ type: 'attack', ids: strike, targetId: target.id }];
    if (strike.length < ids.length) commands.push({ type: 'move', ids: ids.filter((id) => !strike.includes(id)), ...spot });
    return { icon: 'sword', mark: 'attack', at, commands };
  }

  const gives = target?.kind === 'resource' ? RESOURCES[target.type].gives
    : mine(target) && target.progress >= 1 ? WORKED[target.type] : null;
  const unfinished = mine(target) && target.kind === 'building' && target.progress < 1;
  const job = !mine(target) && target?.kind !== 'resource' ? null
    : unfinished ? { type: 'construct', targetId: target.id }
      : target.kind === 'rubble' ? { type: 'rebuild', rubbleId: target.id }
        : isDamaged(game, target) ? { type: 'repair', buildingId: target.id }
          : gives ? { type: 'gather', targetId: target.id } : null;
  if (workers.length && job) {
    const commands = [{ ...job, ids: workers }];
    if (others.length) commands.push({ type: 'move', ids: others, ...spot });
    const gathers = job.type === 'gather';
    return { icon: gathers ? gives : 'build', mark: gathers ? 'gather' : 'build', at, commands };
  }
  if (target?.kind === 'treasure' && units.some((e) => e.type === 'hero')) return { icon: 'chest', mark: 'move', at, commands: [{ type: 'move', ids, ...spot }] };
  if (units.length) return { icon: 'move', mark: 'move', at, commands: [{ type: 'move', ids, ...spot }] };
  const [trainer] = chosen;
  if (!isTrainer(game, trainer)) return null;
  const rally = { type: 'rally', buildingId: trainer.id, ...spot };
  if (gives || unfinished) rally.targetId = target.id;
  return { icon: 'rally', mark: 'rally', at, commands: [rally] };
}

export function giveOrder(game, target, tile, attackMove = false) {
  const action = rightClick(game, target, tile, attackMove);
  if (!action) return;
  // Soldiers keep the chosen formation; villagers walk as they like.
  const marches = (c) => ['move', 'attackMove'].includes(c.type) && c.ids.some((id) => game.state.entities.get(id)?.type !== 'villager');
  for (const c of action.commands) order(game, marches(c) ? { ...c, formation: game.formation } : c);
  game.sound?.speak(action.commands.flatMap((c) => c.ids ?? []).map((id) => game.state.entities.get(id)), true);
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
  let pan = null; // the right or middle button held on the map: { x, y, button, mask, attack, moved, last }
  let press = null; // where the left button went down on the map
  let wallFrom = null; // the tile a wall is being dragged from
  let lastClick = { id: null, at: 0 };
  let lastGroup = { key: null, at: 0 };
  let zoomTo = cam.zoom;

  const pickAt = (x, y) => pick(game.state, cam, x, y, game.ui);
  // Orders go to the ground, resource or building, so a farm full of workers can still be clicked.
  // Enemies are the exception: a soldier in front of a house is what you meant to hit.
  const targetAt = (x, y) => {
    const front = pickAt(x, y);
    return isFoe(front) ? front : pick(game.state, cam, x, y, game.ui, { skipUnits: true });
  };
  const tileAt = (x, y) => toTile(cam, x, y);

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
    choose(pickAt(x, y), shift);
  }
  function choose(hit, shift) {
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

  // ---- fingers: tap to choose or order, drag to look around, hold and drag for a box, two to zoom ----
  const fingers = new Map(); // where each one is
  let touch = null; // what they are doing: 'tap', 'pan', 'box', 'place', 'wall' or 'pinch'
  let holding = 0;
  let lastTap = { x: 0, y: 0 };
  let flick = { x: 0, y: 0, at: 0 }; // how fast the finger pulls the map, in tiles a second
  let glide = null; // the same, after it let go
  window.addEventListener('pointerdown', () => { glide = null; }, true);
  const isFinger = (e) => e.pointerType === 'touch';

  function tap(x, y) {
    const { ui } = game;
    // The second tap of a double tap means the same one, even if they have walked on.
    const again = ui.now - lastClick.at < DOUBLE_MS && Math.hypot(x - lastTap.x, y - lastTap.y) < 30 && game.state.entities.get(lastClick.id);
    const hit = again && mine(again) && again.kind === 'unit' ? again : pickAt(x, y);
    lastTap = { x, y };
    const units = ownUnits(game);
    const [first] = selection(game);
    const trainer = mine(first) && isTrainer(game, first);
    const own = mine(hit) && hit.kind === 'unit' && !hit.down;
    const [dx, dy] = own ? NEAR[0] : NEAR.find(([a, b]) => { const e = pickAt(x + a, y + b); return e && (!(units.length || trainer) || !mine(e)); }) ?? NEAR[0];
    [x, y] = [x + dx, y + dy];
    if (ui.aim) {
      finishAim(game, targetAt(x, y), tileAt(x, y));
      ui.aim = null;
      return;
    }
    const target = targetAt(x, y);
    // One's own buildings are chosen, unless there is work to do on them.
    const isPlain = mine(target) && target.kind === 'building' && rightClick(game, target, tileAt(x, y))?.mark === 'move';
    if (own) choose(hit, false);
    else if (target?.kind === 'village' && !fightersIn(units).length) choose(target, false); // offers the lodge
    else if (trainer && (!target || target.kind === 'resource')) { // where new people go
      giveOrder(game, target, tileAt(x, y));
      game.say('New people will go there', 'news');
    }
    else if (!units.length || isPlain) click(x, y, false);
    else giveOrder(game, target, tileAt(x, y));
  }
  function letFingersGo() {
    clearTimeout(holding);
    touch = pan = wallFrom = null;
    game.ui.dragBox = game.ui.wallLine = null;
  }
  const pinchOf = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!isFinger(e) || inDialog()) return;
    const at = { x: e.clientX, y: e.clientY };
    const { ui } = game;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, at);
    Object.assign(pointer, at, { inside: fingers.size === 1, onMap: true, held: true, atEdge: false });
    if (fingers.size > 1) {
      letFingersGo();
      touch = 'pinch';
      return;
    }
    if (ui.ghost) {
      aimGhost(at.x, at.y);
      touch = ui.ghost.building === 'wall' && !ui.ghost.moving ? 'wall' : 'place';
      if (touch === 'wall') { wallFrom = { x: ui.ghost.x, y: ui.ghost.y }; aimWall(); }
      return;
    }
    touch = 'tap';
    pan = { ...at, moved: false, last: at };
    holding = setTimeout(() => {
      if (touch !== 'tap' || ui.aim) return;
      touch = 'box';
      pan = null;
      ui.dragBox = { x0: at.x - 12, y0: at.y - 12, x1: at.x + 12, y1: at.y + 12 };
      navigator.vibrate?.(15);
    }, HOLD_MS);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const at = { x: e.clientX, y: e.clientY };
    if (touch === 'pinch' && fingers.size === 2) {
      const from = pinchOf();
      const ground = toTile(cam, from.x, from.y);
      fingers.set(e.pointerId, at);
      const to = pinchOf();
      cam.zoom = zoomTo = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.zoom * to.gap / from.gap));
      const now = toTile(cam, to.x, to.y);
      return centreOn(game, { x: cam.x + ground.x - now.x, y: cam.y + ground.y - now.y });
    }
    fingers.set(e.pointerId, at);
    if (pan) {
      const { x, y } = cam;
      pull(at.x, at.y);
      if (pan.moved) {
        const seconds = Math.max(0.008, (e.timeStamp - (touch === 'pan' ? flick.at : e.timeStamp - 50)) / 1000);
        const speed = { x: (cam.x - x) / seconds, y: (cam.y - y) / seconds };
        flick = { x: touch === 'pan' ? (flick.x + speed.x) / 2 : speed.x, y: touch === 'pan' ? (flick.y + speed.y) / 2 : speed.y, at: e.timeStamp };
        touch = 'pan';
      }
    } else if (touch === 'box') Object.assign(game.ui.dragBox, { x1: at.x, y1: at.y });
    else if (game.ui.ghost && (touch === 'place' || touch === 'wall')) {
      aimGhost(at.x, at.y);
      if (touch === 'wall') aimWall();
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!fingers.delete(e.pointerId)) return;
    pointer.inside = false; // a lifted finger points at nothing
    if (touch === 'pinch') { // the finger left behind does nothing more
      if (!fingers.size) touch = null;
      return;
    }
    const was = touch, box = game.ui.dragBox, line = game.ui.wallLine;
    letFingersGo();
    if (was === 'tap') tap(e.clientX, e.clientY);
    else if (was === 'pan' && !still.matches && e.timeStamp - flick.at < 60) glide = { x: flick.x, y: flick.y };
    else if (was === 'box') select(game, unitsIn(box));
    else if (was === 'place' && game.ui.ghost) place(game, false);
    else if (was === 'wall' && line) {
      game.ui.wallLine = line;
      layWall(game, false);
    }
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (!fingers.delete(e.pointerId)) return;
    pointer.inside = false;
    letFingersGo();
  });
  // Lets go of a building, an aim or the selection: what Escape does.
  game.cancel = () => { if (!cancelAim()) select(game, []); };

  // ---- the mouse ----
  canvas.addEventListener('pointerdown', (e) => {
    if (isFinger(e) || inDialog()) return;
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey); // Ctrl+click is a Mac's right-click
    if (right || e.button === 1) { // an order waits for the release, because it may become a drag
      pan = { x: e.clientX, y: e.clientY, right, mask: [1, 4, 2][e.button], attack: e.button === 2 && e.ctrlKey, moved: false, last: { x: e.clientX, y: e.clientY } };
      canvas.setPointerCapture(e.pointerId);
    } else if (e.button === 0) {
      if (game.ui.aim) {
        finishAim(game, targetAt(e.clientX, e.clientY), tileAt(e.clientX, e.clientY));
        if (!e.shiftKey) game.ui.aim = null;
      } else if (game.ui.ghost?.building === 'wall' && !game.ui.ghost.moving) {
        aimGhost(e.clientX, e.clientY);
        wallFrom = { x: game.ui.ghost.x, y: game.ui.ghost.y };
        canvas.setPointerCapture(e.pointerId);
        aimWall();
      } else if (game.ui.ghost) {
        aimGhost(e.clientX, e.clientY);
        place(game, e.shiftKey);
      } else {
        press = { x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
      }
    }
  });
  // Pulls the ground along with the pointer.
  function pull(x, y) {
    if (!pan.moved && Math.hypot(x - pan.x, y - pan.y) < DRAG) return;
    pan.moved = true;
    game.goals.looked = 1;
    const from = tileAt(pan.last.x, pan.last.y), to = tileAt(x, y);
    centreOn(game, { x: cam.x + from.x - to.x, y: cam.y + from.y - to.y });
    pan.last = { x, y };
  }
  function letGo(e) {
    pull(e.clientX, e.clientY);
    const { x, y, right, moved, attack } = pan;
    pan = null;
    if (moved || !right || inDialog() || cancelAim()) return;
    giveOrder(game, targetAt(x, y), tileAt(x, y), attack && fightersIn(ownUnits(game)).length > 0);
  }
  canvas.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // no autoscroll
  canvas.addEventListener('lostpointercapture', (e) => { if (!isFinger(e)) pan = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (isFinger(e)) return;
    if (pan) {
      if (!e.buttons) pan = null; // released where nobody could tell us
      else if (e.buttons & pan.mask) pull(e.clientX, e.clientY);
      else letGo(e); // another button is still down
      return;
    }
    if (wallFrom && game.ui.ghost) {
      aimGhost(e.clientX, e.clientY);
      aimWall();
    }
    if (!press) return;
    if (game.ui.dragBox || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) {
      game.ui.dragBox = { x0: press.x, y0: press.y, x1: e.clientX, y1: e.clientY };
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (isFinger(e)) return;
    if (pan) return letGo(e);
    if (wallFrom) {
      wallFrom = null;
      if (game.ui.wallLine) layWall(game, e.shiftKey);
      return;
    }
    if (!press) return; // any button: only the last one released sends this event
    const box = game.ui.dragBox;
    press = null;
    game.ui.dragBox = null;
    if (!box) return click(e.clientX, e.clientY, e.shiftKey);
    const ids = unitsIn(box);
    select(game, e.shiftKey && addable() ? [...game.ui.selected, ...ids] : ids);
  });
  canvas.addEventListener('pointercancel', () => {
    pan = null;
    press = null;
    wallFrom = null;
    game.ui.dragBox = null;
    game.ui.wallLine = null;
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (inDialog()) return;
    const pixels = e.deltaY * (e.deltaMode ? 33 : 1);
    zoomTo = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomTo * Math.exp(-Math.max(-120, Math.min(120, pixels)) * 0.0018)));
  }, { passive: false });

  window.addEventListener('pointermove', (e) => {
    Object.assign(pointer, {
      x: e.clientX, y: e.clientY, onMap: e.target === canvas, held: e.buttons !== 0,
      inside: fingers.size < 2 && (!isFinger(e) || fingers.has(e.pointerId)) && e.clientX >= 0 && e.clientY >= 0 && e.clientX < innerWidth && e.clientY < innerHeight, // a drag goes on outside
      // The top bar fills that whole edge, so its outermost pixels, where no button is, count as the edge too.
      atEdge: e.target === canvas || Boolean(e.target.classList?.contains('bar')),
    });
  });
  window.addEventListener('pointerup', (e) => {
    pointer.held = false;
    if (isFinger(e)) pointer.inside = false;
  });
  document.documentElement.addEventListener('pointerleave', () => { pointer.inside = false; });
  window.addEventListener('blur', () => {
    keys.clear();
    pan = null;
    pointer.inside = false;
  });

  // Lets go of whatever the pointer is carrying. Says whether there was anything.
  function cancelAim() {
    const { ui } = game;
    const had = Boolean(ui.ghost || ui.aim);
    ui.ghost = ui.aim = ui.wallLine = wallFrom = null;
    return had;
  }

  // Keys that work whatever is selected. What the shown buttons do comes first.
  const hotkeys = {
    ...Object.fromEntries(Object.entries(BUILD_KEYS).map(([type, key]) => [key, () => startPlacing(game, type === 'special' ? houseOf(game).special : type)])),
    v: () => train(game, myKeep(game), 'villager'),
    q: () => useAbility(game),
    x: () => command(game, 'stop'),
    s: () => command(game, 'stop'),
    g: () => command(game, 'hold'),
    a: () => fightersIn(ownUnits(game)).length && startAim(game, 'attackMove'),
    u: () => selectArmy(game),
    j: () => game.jump(),
    '.': () => nextIdle(game),
    ',': () => nextIdle(game, 'soldier'),
    k: () => centreOnKeep(game),
    ' ': () => togglePause(game),
    d: () => { game.ui.cardsOpen = !game.ui.cardsOpen; },
    escape: () => { if (game.ui.cardsOpen) game.ui.cardsOpen = false; else game.cancel(); },
  };
  window.addEventListener('keydown', (e) => {
    if (inDialog()) return;
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (e.code === 'Digit0' && !e.metaKey && !e.altKey && !e.ctrlKey) {
      e.preventDefault();
      if (!e.repeat) (e.shiftKey ? callBack : ringAlarm)(game);
      return;
    }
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
    const key = e.key === 'Backspace' ? 'delete' : e.key.toLowerCase();
    const act = Object.values(actionsFor(game)).flat().find((item) => item.key === key)?.run ?? hotkeys[key];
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
    if (SITES[ghost.building]) { // jumps onto a stone or village close by
      const near = freeSites(game, ghost.building).find((s) => distance(s, ghost) < 3);
      if (near) Object.assign(ghost, { x: near.x, y: near.y });
    }
    const planned = game.pending.some((c) => {
      if (c.type !== 'build') return false;
      const other = BUILDINGS[c.building].size;
      return ghost.x < c.x + other && c.x < ghost.x + size && ghost.y < c.y + other && c.y < ghost.y + size;
    });
    ghost.reason = planned ? 'You already plan to build there' : canPlace(game.state, ME, ghost.building, ghost.x, ghost.y, ghost.moving);
  }

  function aimWall() {
    const { ghost } = game.ui;
    game.ui.wallLine = wallTiles(wallFrom, ghost).map((t) => ({ ...t, ok: canPlace(game.state, ME, 'wall', t.x, t.y) === null }));
  }

  function scroll(seconds) {
    const edge = pointer.inside && pointer.atEdge && !pointer.held && document.hasFocus();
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
    if (glide) { // the map slides on after a quick swipe
      centreOn(game, { x: cam.x + glide.x * seconds, y: cam.y + glide.y * seconds });
      const left = Math.exp(-seconds * 3.5);
      glide = Math.hypot(glide.x, glide.y) * left < 0.5 ? null : { x: glide.x * left, y: glide.y * left };
    }
    const { ui } = game;
    const onMap = pointer.inside && pointer.onMap && !ui.dragBox && !pan?.moved;
    let icon = '';
    ui.hover = null;
    if (ui.ghost) {
      if (onMap) aimGhost(pointer.x, pointer.y);
      icon = ui.ghost.reason ? 'no' : 'build';
    } else if (onMap) {
      ui.hover = pickAt(pointer.x, pointer.y)?.id ?? null;
      icon = ui.aim === 'attackMove' ? 'sword' : ui.aim === 'shelter' ? 'shelter' : rightClick(game, targetAt(pointer.x, pointer.y), tileAt(pointer.x, pointer.y))?.icon ?? '';
    }
    if (pan?.moved) icon = 'grab';
    ui.pointer = pointer;
    if (canvas.dataset.cursor !== icon) {
      canvas.dataset.cursor = icon;
      canvas.style.cursor = CURSORS[icon];
    }
  };
}
