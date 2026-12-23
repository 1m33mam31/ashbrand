import { BUILDINGS, FARM_SLOTS, HOUSES, MAX_POP, MAX_TURRETS, RESOURCES, TICKS, TURRETS, UNITS, priceOf, trainsAt } from './data.js';
import { canSee } from './sight.js';

const EVERY = 10; // ticks between two rounds of real thinking
const MINUTE = 60 * TICKS;
const PEACE = 4.5 * MINUTE; // nobody marches on anyone before this
const LAST = 28; // minutes; from here on towns are no longer built up or mended, so that wars end
const CALM = 12 * MINUTE; // until then an empire is attacked by one rival at a time
const HAND_LIMIT = { tree: 2, berries: 6, deer: 5, mine: 9 }; // gatherers sent to one resource
const GOODS = ['food', 'wood', 'silver'];

// Rough worth in a fight, a swordsman being 1.
const POWER = {
  villager: 0.1, hero: 4, swordsman: 1, archer: 1, cavalry: 1.6, ram: 0.2, greatblade: 2, oathshield: 1.9, bloodrider: 1.7, hollowed: 1.4,
  keep: 4, watchtower: 2.5, skewer: 3.5, dragon: 5, bell: 1, sunlance: 4, thorn: 2.5, hive: 3, pyre: 3, soulwell: 3,
};
const COUNTER = { swordsman: 'archer', archer: 'cavalry', cavalry: 'swordsman' };

// One style per race. gather: share of villagers on food, wood, silver once the town stands. Times are in minutes.
// first: earliest full attack, with `army` people, `grow` more for each one after. towers: when each is due.
const STYLES = {
  balanced: {
    villagers: 32, gather: [0.47, 0.26, 0.27], mix: { swordsman: 2, archer: 3, cavalry: 1, greatblade: 3 },
    barracks: [1.6, 8], stable: 6, forge: 7.5, special: 4, first: 7.5, army: 18, grow: 6, rest: 1.6, rams: 4, towers: [6, 9.5, 14, 19],
  },
  defend: {
    villagers: 32, gather: [0.43, 0.32, 0.25], mix: { swordsman: 1, archer: 3, cavalry: 0.5, oathshield: 4 },
    barracks: [1.7, 9], stable: 11, forge: 8.5, special: 6.2, first: 9, army: 18, grow: 6, rest: 2, rams: 4, walls: 5.5,
    towers: [3.5, 5, 7, 9, 11.5, 14, 17, 20],
  },
  raid: {
    villagers: 30, gather: [0.5, 0.2, 0.3], mix: { swordsman: 2, archer: 2, cavalry: 0.3, bloodrider: 5 },
    barracks: [1.8, 11], stable: 2.6, forge: 8, special: 5.5, first: 9, army: 16, grow: 6, rest: 1.5, rams: 4, raids: 1.5,
    towers: [6.5, 10, 14, 18],
  },
  swarm: {
    villagers: 36, gather: [0.5, 0.24, 0.26], mix: { swordsman: 1, archer: 2, cavalry: 0.5, hollowed: 5 },
    barracks: [1.7, 6.5, 11], stable: 12, forge: 9, special: 7.5, first: 10.5, army: 30, grow: 5, rest: 2, rams: 5,
    towers: [5.5, 8, 12, 16],
  },
};

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (b) => { const half = (BUILDINGS[b.type].size - 1) / 2; return { x: b.x + half, y: b.y + half }; };
const placeOf = (e) => (e.kind === 'building' ? middle(e) : e);
const classOf = (type) => UNITS[type].counts ?? type;
const people = (units) => units.reduce((sum, u) => sum + UNITS[u.type].people, 0);
const powerOf = (list) => list.reduce((sum, e) => sum + (POWER[e.type] ?? 0) * (0.4 + 0.6 * e.hp / (UNITS[e.type] ?? BUILDINGS[e.type]).hp), 0);
const centreOf = (units) => ({ x: units.reduce((n, u) => n + u.x, 0) / units.length, y: units.reduce((n, u) => n + u.y, 0) / units.length });
const idsOf = (units) => units.map((u) => u.id);
const isFighting = (u) => u.order?.type === 'attack' || u.order?.type === 'attackMove';
const isBuilding = (u) => u.order?.type === 'construct' || u.order?.type === 'repair';
const isTower = (b) => b.type === 'keep' || b.type === 'watchtower' || TURRETS.includes(b.type);
const isWall = (b) => b.type === 'wall' || b.type === 'gate';
const warriors = (units) => units.filter((u) => u.type !== 'villager');

function nearest(list, to) {
  let best = null;
  let least = Infinity;
  for (const e of list) {
    const d = gap(placeOf(e), to);
    if (d < least) [best, least] = [e, d];
  }
  return best;
}

// The commands one computer-led empire gives now. It knows only what it can see and where the four starts are.
export function think(state, empire) {
  const me = state.empires[empire];
  if (!me?.alive || state.winner !== null) return [];
  const mem = state.ai[empire];
  // Rivals take turns, so their thinking never lands on one tick.
  if (state.tick < (mem.next ?? empire)) return [];
  mem.next = state.tick + EVERY;
  mem.turn = (mem.turn ?? -1) + 1;
  if (!mem.turn) Object.assign(mem, { bad: {}, sent: {}, at: {}, danger: [], seen: {}, sources: null, front: null, war: null, waves: 0, nextWar: 0, keeps: {} });

  const v = look(state, me, mem);
  if (!v.keep) return [];
  defend(v);
  if (mem.turn % 2) war(v);
  leadHero(v);
  spend(v);
  work(v);
  return v.out;
}

function look(state, me, mem) {
  const { tick } = state;
  const { size, starts } = state.map;
  const home = starts[me.id];
  const race = HOUSES[me.house];
  const v = {
    state, me, mem, tick, home, size, race, style: STYLES[race.style], out: [], busy: new Set(),
    stock: { food: me.food, wood: me.wood, silver: me.silver },
    front: { x: Math.sign(size / 2 - home.x), y: Math.sign(size / 2 - home.y) },
    villagers: [], soldiers: [], buildings: [], foes: [], foeBuildings: [], hero: null, keep: null,
  };
  for (const e of state.entities.values()) {
    if (e.kind === 'resource') continue;
    if (e.empire === me.id) {
      if (e.kind === 'building') v.buildings.push(e);
      else if (e.type === 'villager') v.villagers.push(e);
      else if (e.type === 'hero') v.hero = e;
      else v.soldiers.push(e);
      if (e.type === 'keep') v.keep = e;
    } else if (!e.down && canSee(state, me.id, e)) (e.kind === 'unit' ? v.foes : v.foeBuildings).push(e);
  }
  v.has = (type) => v.buildings.filter((b) => b.type === type).length;
  // Soldiers wait on the side facing the enemy; beside their healing shrine, if there is one.
  const shrine = v.buildings.find((b) => b.type === 'shrine' && b.progress >= 1);
  v.rally = shrine ? { x: middle(shrine).x + v.front.x * 3, y: middle(shrine).y + v.front.y * 3 } : { x: home.x + v.front.x * 8, y: home.y + v.front.y * 8 };

  // What each enemy was last seen fielding; this is what counters and targets go by.
  const now = {};
  for (const u of v.foes) if (u.type !== 'villager') (now[u.empire] ??= []).push(u);
  for (const [id, units] of Object.entries(now)) {
    const old = mem.seen[id];
    const power = powerOf(units);
    if (old && power < old.power && tick - old.tick < 90 * TICKS) continue;
    const kinds = {};
    for (const u of units) kinds[classOf(u.type)] = (kinds[classOf(u.type)] ?? 0) + 1;
    mem.seen[id] = { power, kinds, tick };
  }

  mem.danger = mem.danger.filter((d) => d.until > tick);
  for (const u of [...v.villagers, ...v.soldiers]) {
    const old = mem.at[u.id];
    if (!old || Math.abs(old.x - u.x) + Math.abs(old.y - u.y) > 0.3 || !u.path.length) mem.at[u.id] = { x: u.x, y: u.y, tick };
    else if (tick - old.tick > 8 * TICKS) {
      say(v, 'stop', { ids: [u.id] }); // no headway: think again next round
      old.tick = tick;
    }
  }
  // How battered each rival's keep was when last attacked; they mend it meanwhile.
  if (mem.turn % 60 === 0) for (const id of Object.keys(mem.keeps)) mem.keeps[id] = Math.min(1, mem.keeps[id] + 0.1);
  if (mem.turn % 60 === 0) for (const id of Object.keys(mem.at)) if (!state.entities.has(+id)) { delete mem.at[id]; delete mem.sent[id]; }
  if (mem.turn % 120 === 0) for (const [key, until] of Object.entries(mem.bad)) if (until < tick) delete mem.bad[key];
  return v;
}

function say(v, type, rest) {
  v.out.push({ type, empire: v.me.id, ...rest });
}

function sendAll(v, units, at, type = 'attackMove') {
  if (units.length) say(v, type, { ids: idsOf(units), x: Math.round(at.x), y: Math.round(at.y) });
}

const canPay = (v, cost) => Object.entries(cost).every(([what, amount]) => v.stock[what] >= amount);
// Sets the price aside either way, so that something less urgent cannot eat up the savings.
function claim(v, cost) {
  const ok = canPay(v, cost);
  for (const [what, amount] of Object.entries(cost)) v.stock[what] -= amount;
  return ok;
}

// ---------- town ----------

function spend(v) {
  const { me, mem, tick, style, race, buildings, keep } = v;
  const minute = tick / MINUTE;
  const queued = buildings.reduce((sum, b) => sum + b.queue.reduce((n, q) => n + UNITS[q.unit].people, 0), 0);
  const finished = buildings.filter((b) => b.progress >= 1);
  const sites = buildings.filter((b) => b.progress < 1);
  const count = (type) => sites.filter((b) => b.type === type).length;
  const due = (list) => list.filter((m) => minute >= m).length;

  const manned = new Set(v.villagers.filter((u) => u.order?.type === 'construct').map((u) => u.order.targetId));
  for (const site of sites) {
    if (manned.has(site.id) || mem.bad[`s${site.id}`] > tick || isHot(v, middle(site))) continue;
    mem.bad[`s${site.id}`] = tick + 5 * TICKS;
    const ids = hands(v, middle(site), 2);
    if (ids.length) say(v, 'construct', { ids, targetId: site.id });
    break;
  }

  // Houses go up before the room runs out: the more is being trained, the earlier.
  const cap = me.popCap + count('house') * BUILDINGS.house.housing;
  const makers = finished.filter((b) => trainsAt(b.type, me.house).length).length;
  if (cap < MAX_POP && cap - me.popUsed - queued < 3 + makers * 3 && count('house') < 2) raise(v, 'house', 2);

  if (v.hero?.down) reviveHero(v);

  if (v.soldiers.length < 2) recruit(v, finished, queued); // somebody has to keep watch
  // Late on, fallen villagers are not all replaced: the room is worth more as soldiers.
  const isRich = me.food > 900 && me.wood > 900;
  const wanted = Math.min(minute > 18 && isRich ? 22 : style.villagers, Math.floor(8 + minute * 4.5));
  if (me.popUsed + queued < MAX_POP && v.villagers.length + keep.queue.length < wanted && keep.queue.length < 2 && claim(v, UNITS.villager.cost))
    say(v, 'train', { buildingId: keep.id, unit: 'villager' });

  if (!v.has('barracks') && due(style.barracks)) raise(v, 'barracks', 4);
  if (v.threat && !v.threat.weak) recruit(v, finished, queued);

  // One farm at a time, once nature's food no longer feeds enough hands.
  const farms = v.has('farm');
  if (minute > 2.5 && !count('farm') && farms < 6 && farms * FARM_SLOTS + naturalFood(v) < v.villagers.length * style.gather[0] + 1) raise(v, 'farm', 3);

  if (style.raids && !v.has('stable') && minute >= style.stable) raise(v, 'stable', 4);
  repair(v);
  rebuild(v);
  if (race.special && !v.has(race.special) && minute >= style.special) raise(v, race.special, 4);

  const plain = buildings.filter((b) => b.type === 'watchtower');
  const turrets = buildings.filter((b) => TURRETS.includes(b.type)).length;
  // In the last part of a match everything goes into the army.
  if (minute < LAST && (v.soldiers.length >= 4 || style.walls)) {
    if (plain.length + turrets < due(style.towers)) raise(v, 'watchtower', 3);
    const ready = plain.find((b) => !b.upgrade && b.progress >= 1);
    if (ready && race.turrets && turrets < MAX_TURRETS && minute > 5) {
      const to = race.turrets[turrets % race.turrets.length];
      if (claim(v, BUILDINGS[to].cost)) say(v, 'upgradeTower', { buildingId: ready.id, to });
    }
  }
  if (style.walls && minute >= style.walls) wallOff(v, minute);
  if (!v.has('forge') && minute >= style.forge) raise(v, 'forge', 3);
  recruit(v, finished, queued);

  if (v.has('barracks') < due(style.barracks) + (isRich ? 2 : 0)) raise(v, 'barracks', 3);
  if (!v.has('stable') && minute >= style.stable) raise(v, 'stable', 3);

  for (const b of finished) {
    if (b === keep || !BUILDINGS[b.type].trains || (b.rally && gap(b.rally, v.rally) < 2)) continue;
    say(v, 'rally', { buildingId: b.id, x: Math.round(v.rally.x), y: Math.round(v.rally.y) });
  }
}

function kindsSeen({ state, mem }) {
  const sum = {};
  for (const [id, { kinds }] of Object.entries(mem.seen))
    if (state.empires[id].alive) for (const [kind, n] of Object.entries(kinds)) sum[kind] = (sum[kind] ?? 0) + n;
  return sum;
}

function recruit(v, finished, queued) {
  const { me, mem, style, race, soldiers, tick } = v;
  const have = {};
  for (const u of soldiers) have[u.type] = (have[u.type] ?? 0) + 1;
  for (const b of finished) for (const q of b.queue) have[q.unit] = (have[q.unit] ?? 0) + 1;
  const seen = kindsSeen(v);
  const total = Object.values(seen).reduce((a, b) => a + b, 0) || 1;
  // Room is kept for villagers still to come, so that the army cannot starve the town.
  let free = MAX_POP - (v.out.some((c) => c.unit === 'villager') ? 1 : 0) - me.popUsed - queued - (tick > 18 * MINUTE ? 0 : Math.max(0, style.villagers - v.villagers.length) * (tick > 8 * MINUTE ? 1 : 0.5));
  const rams = style.rams + (tick > 22 * MINUTE ? 4 : tick > 16 * MINUTE ? 2 : 0);
  // Late on, wood is kept for rams, as a war cannot be won without them.
  const saving = tick > 12 * MINUTE && v.has('forge') && (have.ram ?? 0) < Math.min(rams, 4) && me.wood < 350;
  // Only rams bring a keep down, so the forge chooses first.
  for (const b of [...finished].sort((a, c) => (c.type === 'forge') - (a.type === 'forge'))) {
    const options = trainsAt(b.type, me.house).filter((t) => t !== 'villager' && UNITS[t].people <= free);
    if (!options.length || v.told?.has(b.id) || b.queue.length >= (tick > 9 * MINUTE ? 2 : 1)) continue;
    let unit = null;
    if (b.type === 'forge') {
      if ((have.ram ?? 0) < rams && soldiers.length >= 6) unit = 'ram';
    } else {
      let top = 0;
      for (const t of options) {
        if (saving && UNITS[t].cost.wood) continue;
        const prey = Object.keys(COUNTER).find((k) => COUNTER[k] === classOf(t));
        const worth = ((style.mix[t] ?? 0) + 3 * (seen[prey] ?? 0) / total) / (1 + (have[t] ?? 0));
        // Worth saving up for its own troop, but not when no more silver is coming in.
        if (worth > top && (canPay(v, UNITS[t].cost) || (t === race.troop && v.mem.mining))) [unit, top] = [t, worth];
      }
    }
    if (!unit || !claim(v, UNITS[unit].cost)) continue;
    (v.told ??= new Set()).add(b.id);
    say(v, 'train', { buildingId: b.id, unit });
    have[unit] = (have[unit] ?? 0) + 1;
    free -= UNITS[unit].people;
  }
}

// Whether enemies were near this place lately.
const isHot = (v, at, range = 11) => v.mem.danger.some((d) => gap(d, at) < range);

// Villagers who can be spared, nearest first.
function hands(v, at, count) {
  const free = v.villagers.filter((u) => !v.busy.has(u.id) && !isBuilding(u));
  const chosen = free.sort((a, b) => gap(a, at) - gap(b, at)).slice(0, count);
  for (const u of chosen) v.busy.add(u.id);
  return idsOf(chosen);
}

function raise(v, building, count) {
  const { cost } = BUILDINGS[building];
  if (!canPay(v, cost)) {
    claim(v, cost);
    return;
  }
  if (v.mem.bad[building] > v.tick) return;
  const spot = findSpot(v, building);
  if (!spot) v.mem.bad[building] = v.tick + 20 * TICKS; // looking takes long, and little changes
  const ids = spot ? hands(v, spot, count) : [];
  if (!ids.length) return;
  claim(v, cost);
  v.mem.bad[`${spot.x},${spot.y}`] = v.tick + MINUTE; // if it is refused, the next try goes elsewhere
  say(v, 'build', { ids, building, ...spot });
}

// Where a building is wanted. Soldiers' buildings and towers face the enemy; houses, farms and groves hide behind the keep.
function idealPlace({ home, front, mem }, building) {
  const ahead = (n) => ({ x: home.x + front.x * n, y: home.y + front.y * n });
  if (building === 'ossuary' && mem.front) return mem.front; // the dead must fall close to it
  if (building === 'watchtower' || building === 'ossuary') return ahead(11);
  return ahead(['barracks', 'stable', 'forge', 'shrine'].includes(building) ? 7 : -7);
}

// A free place with open ground all round, so that a town never closes its own streets.
function findSpot(v, building) {
  const { state, home, size, mem, tick, rally } = v;
  const wide = BUILDINGS[building].size;
  const sight = state.sight[v.me.id];
  const crops = v.buildings.filter((b) => b.type === 'farm' || b.type === 'grove');
  const towers = building === 'watchtower' ? v.buildings.filter((b) => b.type !== 'keep' && isTower(b)) : [];
  const want = idealPlace(v, building);
  let best = null;
  let least = Infinity;
  for (let y = Math.max(1, home.y - 17); y <= Math.min(size - wide - 1, home.y + 17); y++) {
    for (let x = Math.max(1, home.x - 17); x <= Math.min(size - wide - 1, home.x + 17); x++) {
      const cx = x + (wide - 1) / 2;
      const cy = y + (wide - 1) / 2;
      if (Math.max(Math.abs(cx - home.x + 0.5), Math.abs(cy - home.y + 0.5)) < 5 + wide / 2) continue;
      let score = Math.hypot(cx - want.x, cy - want.y);
      if (Math.abs(cx - rally.x) < 3 && Math.abs(cy - rally.y) < 3) score += 20;
      for (const t of towers) score += Math.max(0, 9 - Math.hypot(t.x - x, t.y - y)) * 2;
      if (score >= least || mem.bad[`${x},${y}`] > tick) continue;
      if (crops.some((f) => x <= f.x + 3 && y <= f.y + 3 && x + wide >= f.x && y + wide >= f.y)) continue;
      let open = true;
      for (let ty = y - 1; open && ty <= y + wide; ty++)
        for (let tx = x - 1; tx <= x + wide; tx++)
          if (state.blocked[ty * size + tx] || !sight[ty * size + tx]) { open = false; break; }
      if (open) [best, least] = [{ x, y }, score];
    }
  }
  return best;
}

function repair(v) {
  const { mem, tick, buildings, villagers } = v;
  if (tick > LAST * MINUTE || mem.turn % 4 || villagers.length < 6 || v.stock.wood < 60) return;
  if (villagers.filter((u) => u.order?.type === 'repair').length > 3) return;
  const health = (b) => b.hp / BUILDINGS[b.type].hp;
  const [worst] = buildings
    .filter((b) => b.progress >= 1 && !isWall(b) && health(b) < 0.75 && !(mem.bad[`r${b.id}`] > tick) && !isHot(v, middle(b)))
    .sort((a, b) => health(a) - health(b));
  if (!worst) return;
  mem.bad[`r${worst.id}`] = tick + 15 * TICKS;
  const ids = hands(v, middle(worst), 3);
  if (ids.length) say(v, 'repair', { ids, buildingId: worst.id });
}

function rebuild(v) {
  const { state, mem, tick, me } = v;
  if (tick > LAST * MINUTE || mem.turn % 4 !== 2 || v.threat) return;
  for (const r of state.rubble) {
    if (r.empire !== me.id || mem.bad[`u${r.id}`] > tick || isWall(r) || isHot(v, r, 16)) continue;
    const half = Object.fromEntries(Object.entries(priceOf(r.type)).map(([what, amount]) => [what, Math.ceil(amount / 2)]));
    if (!canPay(v, half)) continue;
    mem.bad[`u${r.id}`] = tick + 30 * TICKS;
    const ids = hands(v, middle(r), 3);
    if (!ids.length) return;
    claim(v, half);
    say(v, 'rebuild', { ids, rubbleId: r.id });
    return;
  }
}

// A wall across the corner that faces the centre, with a gate on the old road. It turns raids aside, not armies.
function wallOff(v, minute) {
  const { mem, home, front, state, size, race } = v;
  if (v.threat || mem.walled > minute || !canPay(v, { wood: 180 })) return;
  mem.walled = minute + 4; // gaps are filled again now and then
  const far = 15;
  const at = (a, b) => ({ x: home.x + front.x * a, y: home.y + front.y * b });
  const tiles = [];
  for (let i = 3; i < far; i++) tiles.push(at(far, i), at(i, far));
  const open = tiles.filter((t) => !state.blocked[t.y * size + t.x]);
  const gate = at(far, far);
  const ids = hands(v, gate, 4);
  if (!ids.length) return;
  claim(v, { wood: BUILDINGS.gate.cost.wood + open.length * (race.wall?.cost?.wood ?? BUILDINGS.wall.cost.wood) });
  if (!state.blocked[gate.y * size + gate.x]) say(v, 'build', { ids, building: 'gate', ...gate });
  if (open.length) say(v, 'buildWall', { ids, tiles: open });
}

// ---------- gathering ----------

const goodOf = (target) => (target.type === 'farm' ? 'food' : target.type === 'grove' ? 'wood' : RESOURCES[target.type]?.gives);

function sources(v) {
  const { state, mem, me, home, tick } = v;
  if (mem.sources && tick < mem.sources.until) return mem.sources;
  const found = { food: [], wood: [], silver: [] };
  for (const r of state.entities.values()) {
    if (r.kind !== 'resource') continue;
    const d = gap(r, home);
    if (d < (r.type === 'mine' ? 80 : 50) && canSee(state, me.id, r)) found[RESOURCES[r.type].gives].push([d, r.id]);
  }
  const left = found.silver.reduce((sum, [, id]) => sum + state.entities.get(id).amount, 0);
  for (const what of GOODS) found[what] = found[what].sort((a, b) => a[0] - b[0]).slice(0, 40).map((x) => x[1]);
  return (mem.sources = { ...found, left, until: tick + 10 * TICKS });
}

function naturalFood(v) {
  let slots = 0;
  for (const id of sources(v).food) {
    const r = v.state.entities.get(id);
    if (r && r.amount > 100 && gap(r, v.home) < 26) slots += HAND_LIMIT[r.type];
  }
  return slots;
}

// The best place for this villager to gather something, or null.
function sourceFor(v, u, what, load) {
  const { state, mem, home, tick } = v;
  let best = null;
  let least = Infinity;
  const weigh = (target, at, limit, extra) => {
    if ((load.get(target.id) ?? 0) >= limit || mem.bad[`g${target.id}`] > tick || isHot(v, at)) return;
    const score = gap(u, at) * 0.5 + gap(home, at) + extra;
    if (score < least) [best, least] = [target, score];
  };
  // Farms come after nature's food; the grove comes before any tree.
  for (const b of v.buildings) if ((b.type === 'farm' || b.type === 'grove') && b.progress >= 1 && goodOf(b) === what) weigh(b, middle(b), FARM_SLOTS, what === 'food' ? 12 : -12);
  for (const id of sources(v)[what]) {
    const r = state.entities.get(id);
    if (r) weigh(r, r, HAND_LIMIT[r.type], 0);
  }
  return best;
}

function work(v) {
  const { state, mem, tick, villagers, style, me, home, front } = v;
  const load = new Map();
  const doing = { food: [], wood: [], silver: [] };
  const free = [];
  for (const u of villagers) {
    if (v.busy.has(u.id) || isBuilding(u)) continue;
    const target = state.entities.get(u.order?.targetId);
    const last = mem.sent[u.id];
    const threatened = v.raiders.length > 0 && !(last?.flee > tick) && v.raiders.some((f) => gap(f, u) < 7);
    if (u.order?.type === 'gather' && target && !threatened) {
      load.set(target.id, (load.get(target.id) ?? 0) + 1);
      doing[goodOf(target)].push(u);
    } else if (threatened || u.order?.type !== 'move') {
      if (!u.order && last && tick - last.tick <= EVERY + 2) mem.bad[`g${last.to}`] = tick + MINUTE; // refused: no way there
      free.push([u, threatened]);
    }
  }

  mem.mining = doing.silver.length > 0;
  const plan = !v.has('barracks') ? [0.64, 0.36, 0] : tick < 4 * MINUTE ? [0.52, 0.28, 0.2] : style.gather;
  const pull = plan.map((share, i) => share * Math.min(1.5, Math.max(0.2, 1.5 - me[GOODS[i]] / 300)));
  const sum = pull.reduce((a, b) => a + b, 0);
  const crowd = free.length + GOODS.reduce((n, g) => n + doing[g].length, 0);
  const lack = Object.fromEntries(GOODS.map((g, i) => [g, crowd * pull[i] / sum - doing[g].length]));
  const byLack = () => [...GOODS].sort((a, b) => lack[b] - lack[a]);

  const orders = new Map();
  const assign = (u, good) => {
    const target = sourceFor(v, u, good, load);
    if (!target) return false;
    load.set(target.id, (load.get(target.id) ?? 0) + 1);
    if (!orders.has(target.id)) orders.set(target.id, []);
    orders.get(target.id).push(u.id);
    mem.sent[u.id] = { to: target.id, tick, flee: mem.sent[u.id]?.flee };
    lack[good]--;
    return true;
  };
  const shelter = [];
  for (const [u, threatened] of free) {
    if (byLack().some((good) => assign(u, good))) {
      if (threatened) mem.sent[u.id].flee = tick + 6 * TICKS;
    } else if (threatened) {
      shelter.push(u);
      mem.sent[u.id] = { to: 0, tick, flee: tick + 6 * TICKS };
    }
  }
  sendAll(v, shelter, { x: home.x - front.x * 4, y: home.y - front.y * 4 }, 'move');

  if (!free.length && mem.turn % 8 === 0) {
    const least = byLack()[2];
    const from = lack[least] <= -1.5 && nearest(doing[least], home);
    if (from) byLack().some((good) => lack[good] >= 1 && assign(from, good));
  }
  for (const [targetId, ids] of orders) say(v, 'gather', { ids, targetId });
}

// ---------- war ----------

// Finds enemies near the town and sends everyone who is home against them, or back under the keep's arrows.
function defend(v) {
  const { mem, tick, buildings, home, front, soldiers, hero } = v;
  const away = new Set([...(mem.war?.ids ?? []), mem.scout?.id]);
  v.atHome = soldiers.filter((u) => !away.has(u.id));
  v.raiders = warriors(v.foes).filter((f) => gap(f, home) < 40
    && (buildings.some((b) => !isWall(b) && gap(middle(b), f) < 13) || v.villagers.some((u) => gap(u, f) < 8)));
  if (!v.raiders.length) {
    v.threat = null;
    // An assault has just been broken: strike back while they are weak.
    if (mem.assault && tick - mem.assault.tick > 4 * TICKS) {
      const { power, id } = mem.assault;
      if (power > 9 && powerOf(v.atHome) > 9) mem.strike = { id, until: tick + 90 * TICKS };
      mem.assault = null;
    }
    // Stragglers walk back once it is quiet.
    if (mem.turn % 10 === 0) sendAll(v, v.atHome.filter((u) => !u.order && gap(u, v.rally) > 9), v.rally);
    return;
  }
  const at = nearest(v.raiders, home);
  for (const f of v.raiders) {
    const known = mem.danger.find((d) => gap(d, f) < 4);
    if (known) known.until = tick + 12 * TICKS;
    else if (mem.danger.length < 12) mem.danger.push({ x: Math.round(f.x), y: Math.round(f.y), until: tick + 12 * TICKS });
  }
  // Where fights around the town tend to happen.
  mem.front = mem.front ? { x: mem.front.x * 0.98 + at.x * 0.02, y: mem.front.y * 0.98 + at.y * 0.02 } : { x: at.x, y: at.y };
  const theirs = powerOf(v.raiders);
  const ours = powerOf(v.atHome) + (hero && !hero.down && gap(hero, home) < 40 ? powerOf([hero]) : 0);
  mem.assault = { id: at.empire, power: Math.max(theirs, mem.assault?.power ?? 0), tick };
  v.threat = { x: at.x, y: at.y, power: theirs, weak: theirs < 1.5 };
  // Too strong to meet in the open: stand where shrine, keep and towers can help.
  const guns = buildings.filter((b) => isTower(b) && b.progress >= 1 && gap(middle(b), at) < 11).length;
  const shrine = buildings.find((b) => b.type === 'shrine' && b.progress >= 1);
  v.outmatched = theirs > (ours + guns * 2.5) * 1.3;
  const refuge = shrine ? v.rally : { x: home.x + front.x * 5, y: home.y + front.y * 5 };
  const where = v.outmatched && gap(at, home) > 7 ? refuge : at;
  const moved = !mem.stand || gap(mem.stand, where) > 6 || tick - mem.stand.tick > 6 * TICKS;
  sendAll(v, v.atHome.filter((u) => u.type !== 'ram' && (moved ? u.order?.type !== 'attack' : !isFighting(u)) && gap(u, where) > 3), where);
  // Rams at the keep are the worst danger, and blades are what stops them.
  const rams = v.raiders.filter((f) => f.type === 'ram' && gap(f, home) < 14);
  if (rams.length) for (const u of v.atHome)
    if (UNITS[u.type].strong.includes('ram') && v.state.entities.get(u.order?.targetId)?.type !== 'ram') say(v, 'attack', { ids: [u.id], targetId: nearest(rams, u).id });
  if (moved) mem.stand = { x: where.x, y: where.y, tick };
  // The army abroad turns round only for something the town cannot handle, and not from the middle of a fight.
  if (mem.war?.phase === 'march' && theirs > ours * 1.3 + 2) goHome(v);
}

function goHome(v) {
  const { mem, tick, state } = v;
  mem.war.phase = 'home';
  mem.war.since = tick;
  sendAll(v, mem.war.ids.map((id) => state.entities.get(id)).filter(Boolean), v.rally, 'move');
}

// Lowest score is attacked first: weak, close, and whoever struck last.
function chooseTarget(v) {
  const { state, me, mem, tick, home } = v;
  let best = null;
  let least = Infinity;
  for (const foe of state.empires) {
    if (foe.id === me.id || !foe.alive) continue;
    // Not knowledge but fairness: nobody is ganged up on early.
    if (tick < CALM && state.ai.some((other, id) => id !== me.id && other.war?.target === foe.id)) continue;
    const seen = mem.seen[foe.id];
    const forts = v.foeBuildings.filter((b) => b.empire === foe.id && isTower(b)).length;
    const power = seen ? seen.power : 4 + tick / MINUTE;
    const score = power + forts * 2 + gap(home, state.map.starts[foe.id]) / 12 + (mem.last === foe.id ? -3 : 0) - 14 * (1 - (mem.keeps[foe.id] ?? 1)) + (mem.grudge === foe.id ? -4 : 0);
    if (score < least) [best, least] = [foe.id, score];
  }
  return best;
}

function war(v) {
  const { state, mem, tick, style, atHome, me, home, size } = v;
  const minute = tick / MINUTE;
  scout(v);
  if (v.raiders.length) mem.grudge = v.raiders[0].empire;
  if (mem.war) {
    campaign(v);
    return;
  }
  const strike = mem.strike?.until > tick && state.empires[mem.strike.id].alive ? mem.strike : null;
  if (tick < PEACE || (tick < mem.nextWar && !strike) || v.threat) return;

  const riders = atHome.filter((u) => classOf(u.type) === 'cavalry');
  // A keep that is half down already is finished off with whatever there is.
  const wanted = Object.entries(mem.keeps).some(([id, hp]) => hp < 0.6 && state.empires[id].alive) ? 18 : Math.min(40, style.army + style.grow * mem.waves);
  const isFull = me.popUsed > MAX_POP - 6;
  let army = null;
  let kind = 'attack';
  if (minute >= style.first && (people(atHome) >= (strike ? 14 : wanted) || (isFull && people(atHome) >= 24))) army = atHome;
  else if (style.raids && riders.length >= 3 && minute < 12) {
    kind = 'raid';
    army = riders.slice(0, Math.max(3, Math.floor(minute) - 2));
  }
  if (!army) return;
  const isFree = strike && (tick >= CALM || !state.ai.some((other, id) => id !== me.id && other.war?.target === strike.id));
  const target = isFree ? strike.id : chooseTarget(v);
  if (target === null) return;
  const known = mem.seen[target];
  if (kind === 'attack') {
    // Later on, there is no point in going without rams; but nobody waits for them for ever.
    if (!strike && minute > 12 && army.filter((u) => u.type === 'ram').length < 2 && tick < mem.nextWar + 3 * MINUTE) return;
    if (!isFull && !strike && known && tick - known.tick < 3 * MINUTE && known.power > powerOf(army) * 1.1) return;
    mem.waves++;
    mem.strike = null;
    mem.last = target;
  } else mem.raids = (mem.raids ?? 0) + 1;
  // Armies come up the road and form up outside; raiders slip round to one side, the other one each time.
  const to = state.map.starts[target];
  const back = (kind === 'raid' ? 17 : 23) / gap(home, to);
  const turn = kind === 'raid' ? (mem.raids % 2 ? 0.7 : -0.7) : 0;
  const dx = (home.x - to.x) * back;
  const dy = (home.y - to.y) * back;
  const clamp = (n) => Math.min(size - 4, Math.max(3, Math.round(n)));
  const meet = { x: clamp(to.x + dx * Math.cos(turn) - dy * Math.sin(turn)), y: clamp(to.y + dx * Math.sin(turn) + dy * Math.cos(turn)) };
  mem.war = { kind, target, ids: idsOf(army), phase: 'march', since: tick, meet };
  sendAll(v, army, meet);
}

function campaign(v) {
  const { state, mem, tick, style } = v;
  const w = mem.war;
  const army = w.ids.map((id) => state.entities.get(id)).filter((u) => u?.empire === v.me.id);
  w.ids = idsOf(army);
  const end = (rest) => {
    mem.war = null;
    mem.nextWar = tick + rest * MINUTE;
  };
  if (!army.length) return end(style.rest);
  const age = tick - w.since;
  const idle = army.filter((u) => !u.order);

  if (w.phase === 'home') {
    const late = army.filter((u) => gap(u, v.rally) >= 12);
    if (late.length <= army.length * 0.2 || age > 70 * TICKS) return end(w.beaten ? 0.2 : w.kind === 'raid' ? style.raids : mem.keeps[w.target] < 0.6 ? 0.2 : style.rest * (tick > 18 * MINUTE ? 0.4 : 1));
    sendAll(v, late.filter((u) => !u.order), v.rally, 'move');
    return;
  }
  if (!state.empires[w.target].alive) {
    w.beaten = true;
    return goHome(v);
  }

  const at = centreOf(army);
  const goal = state.map.starts[w.target];
  const foes = v.foes.filter((f) => gap(f, at) < 15);
  const forts = v.foeBuildings.filter((b) => isTower(b) && b.progress >= 1 && gap(middle(b), at) < 11);
  const ours = powerOf(v.hero && !v.hero.down && gap(v.hero, at) < 12 ? [...army, v.hero] : army);
  const theirs = powerOf(foes) + powerOf(forts) * 0.7;
  const nerve = w.kind === 'raid' ? 0.8 : tick > 25 * MINUTE ? 1.8 : 1.4;
  const keep = v.foeBuildings.find((b) => b.type === 'keep' && b.empire === w.target);
  if (keep && w.phase === 'fight' && w.kind === 'attack') mem.keeps[w.target] = keep.hp / BUILDINGS.keep.hp;
  // Nobody turns back from a keep that is about to fall.
  const isClose = w.phase === 'fight' && keep?.hp < BUILDINGS.keep.hp * 0.4 && army.some((u) => gap(u, goal) < 9);
  // Rams shrug off arrows, so once enough of them are there the assault is seen through.
  const rams = army.filter((u) => u.type === 'ram').length;
  const isSiege = w.phase === 'fight' && rams >= (w.siege ? 2 : 3);
  w.siege = isSiege;
  if (!isClose && !isSiege && theirs > ours * nerve && (foes.length || w.kind === 'raid')) return goHome(v);

  if (w.phase === 'march') {
    const there = army.filter((u) => gap(u, w.meet) < 9).length;
    if (there) w.arrived ??= tick;
    // Met on the way: no use standing about waiting for the rest.
    const isMet = there >= army.length * 0.4 && warriors(foes).length >= 4;
    if (isMet || there >= army.length * 0.8 || tick - w.arrived > 45 * TICKS) {
      w.phase = 'fight';
      w.since = tick;
    } else if (age > 110 * TICKS) goHome(v);
    else sendAll(v, idle.filter((u) => gap(u, w.meet) >= 6), w.meet);
    return;
  }
  if (age > (w.kind === 'raid' ? 55 * TICKS : 4 * MINUTE)) return goHome(v);
  (w.kind === 'raid' ? harry : storm)(v, w, army, foes, at, goal);
}

// Raiders cut down villagers and ride on round the town, out of the keep's reach.
function harry(v, w, army, foes, at, goal) {
  const prey = v.foes.filter((f) => f.type === 'villager' && f.empire === w.target && gap(f, at) < 22);
  if (prey.length) {
    for (const u of army)
      if (v.state.entities.get(u.order?.targetId)?.type !== 'villager') say(v, 'attack', { ids: [u.id], targetId: nearest(prey, u).id });
    return;
  }
  if (army.some((u) => u.order)) return;
  w.turn = (w.turn ?? 0) + 1;
  const angle = Math.atan2(w.meet.y - goal.y, w.meet.x - goal.x) + w.turn * 0.8;
  const clamp = (n) => Math.min(v.size - 3, Math.max(2, n));
  sendAll(v, army, { x: clamp(goal.x + Math.cos(angle) * 14), y: clamp(goal.y + Math.sin(angle) * 14) });
}

// Rams go for the keep while the rest clear defenders and then join in.
// Without rams a keep is out of reach, so an army burns the town around it instead.
function storm(v, w, army, foes, at, goal) {
  const town = v.foeBuildings.filter((b) => b.empire === w.target && !isWall(b));
  const keep = town.find((b) => b.type === 'keep');
  const hasRams = army.some((u) => u.type === 'ram');
  const outskirts = town.filter((b) => b !== keep && gap(middle(b), goal) > 9);
  const armed = warriors(foes);
  const prey = foes.filter((f) => f.type === 'villager' && f.empire === w.target);
  const isWinning = powerOf(army) > powerOf(armed) * 3;
  const groups = new Map();
  const walkers = [];
  for (const u of army) {
    const { order } = u;
    let prize = null;
    if (u.type === 'ram') {
      if (keep && order?.targetId === keep.id) continue;
      prize = keep ?? (order ? null : nearest(town, u));
    } else if ((!order || order.type === 'attackMove') && !armed.some((f) => gap(f, u) < (isWinning ? 4 : 8))) {
      prize = nearest(prey.filter((f) => gap(f, u) < 9), u) ?? (hasRams ? keep : null)
        ?? nearest(town.filter((b) => b !== keep && isTower(b) && gap(middle(b), u) < 9), u) ?? nearest(outskirts, u) ?? keep;
    }
    if (prize) groups.set(prize.id, [...(groups.get(prize.id) ?? []), u.id]);
    else if (!order && gap(u, goal) > 4) walkers.push(u);
  }
  for (const [targetId, ids] of groups) say(v, 'attack', { ids, targetId });
  sendAll(v, walkers, armed.length ? nearest(armed, at) : goal);
}

// One soldier rides round the rivals, staying out of reach of their keeps.
function scout(v) {
  const { state, mem, tick, me, home, size } = v;
  if (tick < 3 * MINUTE) return;
  let s = mem.scout;
  const u = s && state.entities.get(s.id);
  if (u?.empire !== me.id) {
    if (tick < s?.again) return;
    const pick = v.atHome.find((e) => classOf(e.type) === 'cavalry') ?? (v.atHome.length > 3 ? v.atHome.find((e) => e.type !== 'ram') : null);
    if (pick) mem.scout = { id: pick.id, stop: s?.stop ?? 0, again: tick + 2 * MINUTE, tick: 0 };
    return;
  }
  if (u.order && tick - s.tick < 50 * TICKS) return;
  const others = state.empires.filter((e) => e.alive && e.id !== me.id);
  if (!others.length) return;
  const to = state.map.starts[others[Math.floor(s.stop / 2) % others.length].id];
  // Past the corner facing the centre, then along the side facing home.
  const inward = { x: Math.sign(size / 2 - to.x), y: Math.sign(size / 2 - to.y) };
  const spot = s.stop % 2
    ? { x: to.x + inward.x * (home.x === to.x ? 4 : 21), y: to.y + inward.y * (home.x === to.x ? 21 : 4) }
    : { x: to.x + inward.x * 17, y: to.y + inward.y * 17 };
  s.stop++;
  s.tick = tick;
  s.again = tick + 2 * MINUTE;
  sendAll(v, [u], spot, 'move');
}

// ---------- hero ----------

function leadHero(v) {
  const { state, mem, tick, home, size, front, hero: h } = v;
  if (!h || h.down) return;
  const full = UNITS.hero.hp;
  const near = v.foes.filter((f) => gap(f, h) < 9);
  useAbility(v, h, near);

  if (h.hp < full * 0.35 && near.length) {
    const den = { x: home.x - front.x * 4, y: home.y - front.y * 4 };
    if (h.order?.type !== 'move' || gap(h.order, den) > 6) sendAll(v, [h], den, 'move');
    return;
  }
  const { war: w } = mem;
  if (v.threat && gap(h, v.threat) < 45 && (w?.kind !== 'attack' || w.phase === 'home')) {
    const stand = v.outmatched ? mem.stand : v.threat;
    if (!isFighting(h) || (mem.heroAt && gap(mem.heroAt, stand) > 6)) {
      sendAll(v, [h], stand);
      mem.heroAt = { x: stand.x, y: stand.y };
    }
    return;
  }
  const army = w?.kind === 'attack' && w.phase !== 'home' ? w.ids.map((id) => state.entities.get(id)).filter(Boolean) : [];
  if (army.length && h.hp > full * 0.6) {
    if (near.length && isFighting(h)) return;
    const at = centreOf(army);
    if (gap(h, at) > 5) {
      if (h.order && tick - mem.heroTick < 3 * TICKS) return;
      sendAll(v, [h], at);
      mem.heroTick = tick;
    } else if (!h.order && w.phase === 'fight') sendAll(v, [h], state.map.starts[w.target]);
    return;
  }

  // Early on they look over the land around the town, then keep the gatherers' spirits up.
  if (h.order) return;
  mem.tour ??= 0;
  if (mem.tour < 8 && tick < 2.5 * MINUTE) {
    const angle = Math.atan2(front.y, front.x) + mem.tour * 2.4;
    const far = mem.tour % 2 ? 30 : 20;
    const clamp = (n) => Math.min(size - 4, Math.max(3, n));
    mem.tour++;
    sendAll(v, [h], { x: clamp(home.x + Math.cos(angle) * far), y: clamp(home.y + Math.sin(angle) * far) }, 'move');
    return;
  }
  if (mem.turn % 10) return;
  const workers = v.villagers.filter((u) => u.order?.type === 'gather' && gap(u, home) < 26);
  let best = null;
  let most = 0;
  for (const u of workers) {
    const helped = workers.filter((o) => gap(o, u) < 5).length;
    if (helped > most) [best, most] = [u, helped];
  }
  if (best && gap(best, h) > 5) sendAll(v, [h], best, 'move');
}

function useAbility(v, h, near) {
  if ((h.abilityAt ?? 0) > v.tick || !near.length) return;
  const { ability, troop } = v.race;
  const armed = warriors(near);
  const friends = v.soldiers.filter((u) => gap(u, h) < ability.range);
  let now = false;
  if (troop === 'greatblade') {
    // It hits friends too, so only in a crowd of enemies.
    const close = armed.filter((f) => gap(f, h) < 2.5).length;
    now = close >= 2 && close > friends.length;
  } else if (troop === 'oathshield') {
    now = armed.length >= 3 && friends.length >= 3 && [h, ...friends].filter((u) => v.tick - (u.hurtAt ?? -999) < 40).length >= 2;
  } else if (troop === 'bloodrider') now = friends.length >= 2 && armed.length >= 2;
  else {
    const swayed = armed.filter((f) => f.type !== 'hero' && f.type !== 'ram' && gap(f, h) < ability.range);
    now = swayed.length >= 2 && v.me.popCap - v.me.popUsed >= UNITS[swayed[0].type].people;
  }
  if (now) say(v, 'ability', {});
}

// A friend's touch is free; otherwise the keep takes 200 silver.
function reviveHero(v) {
  const { mem, hero: h, tick } = v;
  const helpers = [...v.atHome, ...v.villagers].filter((u) => gap(u, h) < 30 && !v.busy.has(u.id) && !isBuilding(u));
  const friend = v.foes.some((f) => gap(f, h) < 10) ? null : nearest(helpers, h);
  if (friend) {
    if (mem.bad.revive > tick) return;
    mem.bad.revive = tick + 10 * TICKS;
    v.busy.add(friend.id);
    sendAll(v, [friend], h, 'move');
  } else if (tick > 5 * MINUTE && claim(v, { silver: 200 })) say(v, 'recoverHero', {});
}
