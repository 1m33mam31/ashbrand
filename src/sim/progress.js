// What makes an empire more than its people: ages, experience and cards, upgrades, trade, way stones, treasures,
// and the four ways to build a town.
import {
  AGES, BUILDINGS, CARDS, GIFTS, GRAVES, HERDS, HOUSES, LIGHT, POST, RESOURCES, STREETS, TICKS, TRADE, TREASURE, UNITS, UPGRADES, UPGRADE_TICKS, WORKS, XP,
  boostOf, priceOf,
} from './data.js';
import { emerge, maxHp, pay, refund, shortOf } from './economy.js';
import { makeRng } from './map.js';
import { sizeOf } from './path.js';

const GOODS = ['food', 'wood', 'silver'];
const CALM = 5 * TICKS; // out of combat this long after the last blow given or taken
const RECOVER_EVERY = 5 * TICKS; // market rates
const DUST = 1e-9;

export const ruleOf = (state, empire) => HOUSES[state.empires[empire].house].town.rule;
const isDone = (b) => b.progress >= 1;
const middleOf = (e) => ({ x: e.x + (sizeOf(e) - 1) / 2, y: e.y + (sizeOf(e) - 1) / 2 });
const distance = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
const sum = (cost) => Object.values(cost).reduce((a, b) => a + b, 0);
const isKnown = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);
function buildingsOf(state, empire, type) {
  const found = [];
  for (const b of state.entities.values()) if (b.kind === 'building' && b.empire === empire && (!type || b.type === type)) found.push(b);
  return found;
}
const keepOf = (state, empire) => buildingsOf(state, empire, 'keep')[0];
function tell(state, type, at, empire, rest) {
  state.events.push({ type, ...(at.kind ? middleOf(at) : { x: at.x, y: at.y }), id: at.id, empire, ...rest });
}

// ---- how each race builds ----

// Humans: how much faster a workplace trains or studies, for every house they have.
export function streetBonus(state, b, among = state.entities.values()) {
  if (!['barracks', 'market', 'forge'].includes(b.type) || ruleOf(state, b.empire) !== 'streets') return 0;
  let houses = 0;
  for (const h of among) if (h.type === 'house' && h.empire === b.empire && isDone(h)) houses++;
  return Math.min(houses, STREETS.most) * STREETS.bonus;
}

// Angels: circles in which their people mend.
export function lightsOf(state, empire) {
  if (ruleOf(state, empire) !== 'light') return [];
  return buildingsOf(state, empire).filter((b) => isDone(b) && b.type !== 'wall' && b.type !== 'gate')
    .map((b) => ({ ...middleOf(b), r: LIGHT[b.type] ?? LIGHT.other }));
}

// Why a way stone, a village or a treasure forbids this place, or null.
export function groundRefusal(state, type, x, y) {
  const { size } = BUILDINGS[type];
  const covers = (at, wide) => at.x < x + size && at.y < y + size && at.x + wide > x && at.y + wide > y;
  if (type === 'post') {
    if (!state.stones.some((s) => s.x === x && s.y === y)) return 'That can only stand on a way stone';
  } else if (state.stones.some((s) => covers(s, BUILDINGS.post.size))) return 'Keep the way stone clear';
  if (type === 'lodge') {
    if (!state.villages.some((v) => v.x === x && v.y === y)) return 'That can only stand at a village';
  } else if (state.villages.some((v) => covers(v, BUILDINGS.lodge.size))) return 'Keep the village clear';
  return state.treasures.some((t) => covers(t, 1)) ? 'Open the treasure there first' : null;
}

// ---- gifts, boosts and experience ----

export const needsAge = (owner, age) => (owner.age >= age ? null : `You need the ${HOUSES[owner.house].ages[age]} age`);

export function addBoost(state, empire, boost) {
  const owner = state.empires[empire];
  const mine = [...state.entities.values()].filter((e) => e.empire === empire).flatMap((e) => [e, ...(e.inside ?? [])]);
  const before = mine.map((e) => maxHp(state, e));
  for (const [what, amount] of Object.entries(boost)) owner.boosts[what] = Math.round((boostOf(owner, what) + amount) * 1e6) / 1e6; // a lodge's can be taken away again
  mine.forEach((e, i) => { e.hp *= maxHp(state, e) / before[i]; }); // the wounded stay as wounded as they were
}

function takeIn(state, empire, goods) {
  for (const [what, amount] of Object.entries(goods)) {
    if (what === 'xp') earn(state, empire, amount);
    else if (GOODS.includes(what)) state.empires[empire][what] += amount;
  }
}

// Something on its way to the keep: a card's or an age's gift.
const parcel = ({ id, name, gives, boost }, ticksLeft) => ({ id, name, ticksLeft, gives, boost, units: { ...gives?.units } });

function deliver(state, keep, p) {
  const owner = state.empires[keep.empire];
  if (p.ticksLeft > 0 && --p.ticksLeft > 0) return true;
  if (p.boost) addBoost(state, keep.empire, p.boost);
  if (p.gives) takeIn(state, keep.empire, p.gives);
  p.boost = p.gives = null; // only once; the units may have to wait for room
  const [type] = Object.keys(p.units);
  if (type) {
    if (owner.popUsed + UNITS[type].people > owner.popCap || !emerge(state, keep, type, type === 'villager' ? keep.rally : null)) return true;
    if (--p.units[type] <= 0) delete p.units[type];
    if (Object.keys(p.units).length) return true;
  }
  tell(state, 'arrived', keep, keep.empire, { card: p.id, name: p.name });
  return false;
}

// Experience for the next card. Infinity when every card is taken.
export function xpNeeded(owner) {
  const taken = owner.cards.length + owner.cardsReady;
  return taken < CARDS[owner.house].length ? XP.first + XP.more * taken : Infinity;
}
export function earn(state, empire, amount) {
  const owner = state.empires[empire];
  if (!owner.alive || xpNeeded(owner) === Infinity) return;
  owner.xp += amount;
  while (owner.xp >= xpNeeded(owner)) {
    owner.xp -= xpNeeded(owner);
    owner.cardsReady++;
    tell(state, 'cardReady', keepOf(state, empire) ?? { x: 0, y: 0 }, empire);
  }
  if (xpNeeded(owner) === Infinity) owner.xp = 0;
}
export const earnForBuilding = (state, b) => earn(state, b.empire, sum(priceOf(b.type, state.empires[b.empire].house)) * XP.built);

// The fighting reports who fell to whom; experience for it is counted here.
function earnForKills(state) {
  for (const e of [...state.events]) {
    if ((e.type !== 'death' && e.type !== 'razed') || e.by === undefined || e.by === e.empire) continue;
    const price = e.type === 'death' ? UNITS[e.unit].cost : priceOf(e.unit, state.empires[e.empire].house);
    if (price) earn(state, e.by, sum(price) * XP.killed);
  }
}

// ---- orders ----
// As in economy.js: the refusals change nothing, and with `asking` what is not chosen yet is forgiven.

export function advanceRefusal(state, empire, who, { gift }, asking) {
  const owner = state.empires[empire];
  if (!(asking && gift === undefined) && gift !== 0 && gift !== 1) return 'Choose one of the two gifts';
  if (owner.age >= AGES.length - 1) return 'You have reached the last age';
  if (owner.aging) return 'Your people are already on their way to the next age';
  return shortOf(owner, AGES[owner.age + 1].cost);
}
export function advance(state, empire, who, { gift }) {
  const owner = state.empires[empire];
  const { cost, ticks } = AGES[owner.age + 1];
  pay(owner, cost);
  owner.aging = { ticksLeft: ticks, gift };
}

export function cardRefusal(state, empire, who, { id }, asking) {
  const owner = state.empires[empire];
  if (!(asking && id === undefined)) {
    const card = CARDS[owner.house].find((c) => c.id === id);
    if (!card) return 'There is no such card';
    if (owner.cards.includes(id)) return 'You have already sent for that';
    const early = needsAge(owner, card.age);
    if (early) return early;
  }
  return owner.cardsReady > 0 ? null : 'You need more experience for a card';
}
export function sendCard(state, empire, who, { id }) {
  const owner = state.empires[empire];
  owner.cardsReady--;
  owner.cards.push(id);
  owner.arriving.push(parcel(CARDS[owner.house].find((c) => c.id === id), XP.wait));
}

export function studyRefusal(state, empire, b, { id }) {
  if (!isKnown(UPGRADES, id) || UPGRADES[id].at !== b.type) return 'That cannot be studied here';
  const { age, after, cost } = UPGRADES[id];
  const owner = state.empires[empire];
  if (owner.upgrades.includes(id)) return 'You already know that';
  if (!isDone(b)) return 'That building is not finished yet';
  const early = needsAge(owner, age);
  if (early) return early;
  if (after && !owner.upgrades.includes(after)) return `Study ${UPGRADES[after].name} first`;
  if (b.study) return 'Something is already being studied here';
  if (buildingsOf(state, empire, b.type).some((other) => other.study?.id === id)) return 'That is already being studied';
  return shortOf(owner, cost);
}
export function study(state, empire, b, { id }) {
  pay(state.empires[empire], UPGRADES[id].cost);
  b.study = { id, ticksLeft: UPGRADE_TICKS };
}
export function cancelStudy(state, empire, b) {
  if (b.study) refund(state.empires[empire], UPGRADES[b.study.id].cost);
  if (b.study) b.study = null;
}

export function tradeRefusal(state, empire, who, { sell, buy }, asking) {
  const owner = state.empires[empire];
  const isOpen = asking && (sell === undefined || buy === undefined);
  if (!isOpen && (!GOODS.includes(sell) || !GOODS.includes(buy))) return 'Choose what to sell and what to buy';
  if (!isOpen && sell === buy) return 'Choose two different goods';
  if (!buildingsOf(state, empire, 'market').some(isDone)) return `You need a finished ${HOUSES[owner.house].names.market}`;
  return GOODS.includes(sell) ? shortOf(owner, { [sell]: TRADE.lot }) : null;
}
export function trade(state, empire, who, { sell, buy }) {
  const owner = state.empires[empire];
  pay(owner, { [sell]: TRADE.lot });
  owner[buy] += Math.round(TRADE.lot * owner.rates[sell]);
  owner.rates[sell] = Math.max(TRADE.least, owner.rates[sell] - TRADE.step);
}

export function postRefusal(state, empire, b, { gives }, asking) {
  if (b.type !== 'post' && b.type !== 'works') return 'Only a trading post can do that';
  if ((asking && gives === undefined) || GOODS.includes(gives) || (gives === 'xp' && b.type === 'post')) return null;
  return b.type === 'post' ? 'A trading post cannot give that' : 'That cannot be made here';
}
export function postGives(state, empire, b, { gives }) { b.gives = gives; }

// ---- one tick ----

export function updateProgress(state, units, buildings) {
  const isSecond = state.tick % TICKS === 0;
  earnForKills(state);
  for (const owner of state.empires) {
    if (!owner.alive) {
      owner.aging = null;
      owner.arriving = [];
      continue;
    }
    if (isSecond) earn(state, owner.id, XP.perSecond);
    if (state.tick % RECOVER_EVERY === 0) for (const what of GOODS) owner.rates[what] = Math.min(TRADE.start, owner.rates[what] + TRADE.back);
    if (!owner.aging && !owner.arriving.length) continue;
    const keep = buildings.find((b) => b.type === 'keep' && b.empire === owner.id);
    if (!keep) continue;
    if (owner.aging && --owner.aging.ticksLeft <= 0) comeOfAge(state, owner, keep);
    owner.arriving = owner.arriving.filter((p) => deliver(state, keep, p));
  }
  for (const b of buildings) {
    if (!isDone(b)) continue;
    if (b.study) updateStudy(state, b, buildings);
    if (b.type === 'post' && isSecond) takeIn(state, b.empire, { [b.gives]: b.gives === 'xp' ? POST.xp : POST.goods });
    if (b.type === 'works' && isSecond) takeIn(state, b.empire, { [b.gives]: WORKS.goods });
    if (b.type === 'house' && ruleOf(state, b.empire) === 'graves') dig(state, b, units, buildings);
  }
  if (isSecond) mendInLight(state, units);
  updateTreasures(state, units);
  if (state.tick >= state.herdsAt) roam(state, buildings);
}

function comeOfAge(state, owner, keep) {
  const gift = GIFTS[owner.house][owner.age + 1][owner.aging.gift];
  owner.age++;
  const { boost } = AGES[owner.age];
  if (boost) addBoost(state, owner.id, boost);
  owner.arriving.push(parcel({ id: `age${owner.age}`, ...gift }, 0));
  owner.aging = null;
  tell(state, 'age', keep, owner.id, { age: owner.age });
}

function updateStudy(state, b, buildings) {
  b.study.ticksLeft -= 1 + streetBonus(state, b, buildings);
  if (b.study.ticksLeft > DUST) return;
  const { id } = b.study;
  b.study = null;
  state.empires[b.empire].upgrades.push(id);
  addBoost(state, b.empire, UPGRADES[id].boost);
  tell(state, 'studied', b, b.empire, { upgrade: id });
}

function dig(state, b, units, buildings) {
  b.dig = Math.min(GRAVES.every, (b.dig ?? 0) + 1);
  const owner = state.empires[b.empire];
  if (b.dig < GRAVES.every || owner.popUsed + UNITS.villager.people > owner.popCap) return;
  const mine = (e) => e.empire === b.empire;
  if (units.filter((u) => u.type === 'villager' && mine(u)).length + buildings.filter(mine).reduce((n, { inside }) => n + (inside?.length ?? 0), 0) >= GRAVES.most) return;
  const keep = buildings.find((k) => k.type === 'keep' && k.empire === b.empire);
  const unit = emerge(state, b, 'villager', keep?.rally);
  if (!unit) return;
  b.dig = 0;
  tell(state, 'dug', unit, b.empire, { unit: 'villager', by: b.id });
}

function mendInLight(state, units) {
  for (const owner of state.empires) {
    const lights = owner.alive ? lightsOf(state, owner.id) : [];
    if (!lights.length) continue;
    const mends = LIGHT.mend * (1 + boostOf(owner, 'mend'));
    for (const u of units) {
      if (u.empire !== owner.id || u.down || u.hp <= 0 || state.tick - Math.max(u.hurtAt, u.hitAt) < CALM) continue;
      const most = maxHp(state, u);
      if (u.hp < most && lights.some((l) => distance(l, u) <= l.r)) u.hp = Math.min(most, u.hp + mends);
    }
  }
}

// New deer wander in at random places nobody is looking at: as many in every quarter of the map, so it stays fair.
function roam(state, buildings) {
  state.herdsAt = state.tick + HERDS.every;
  const rng = makeRng(Math.imul(state.seed + 1, 7919) + state.tick);
  const { size } = state.map;
  const half = size / 2;
  const count = 1 + Math.floor(rng() * HERDS.biggest);
  const deer = [...state.entities.values()].filter((e) => e.type === 'deer');
  const taken = [...state.stones, ...state.treasures, ...state.villages.map((v) => ({ x: v.x + 1, y: v.y + 1 }))];
  const isFree = (x, y) => {
    for (let ty = y - 2; ty <= y + 2; ty++) for (let tx = x - 2; tx <= x + 2; tx++) if (state.blocked[ty * size + tx]) return false;
    return state.empires.every((e) => !e.alive || state.sight[e.id][y * size + x] !== 2)
      && !buildings.some((b) => distance(middleOf(b), { x, y }) < 7) && !taken.some((t) => distance(t, { x, y }) < 4);
  };
  for (const [left, top] of [[0, 0], [half, 0], [0, half], [half, half]]) {
    if (deer.filter((d) => d.x >= left && d.x < left + half && d.y >= top && d.y < top + half).length + count > HERDS.most) continue;
    for (let tries = 0; tries < 40; tries++) {
      const x = left + 3 + Math.floor(rng() * (half - 6));
      const y = top + 3 + Math.floor(rng() * (half - 6));
      if (!isFree(x, y)) continue;
      // Side by side in the middle of open ground, so they never close a path.
      for (const [dx, dy] of [[0, 0], [1, 1], [-1, 1]].slice(0, count)) {
        const id = state.nextId++;
        state.entities.set(id, { id, kind: 'resource', type: 'deer', x: x + dx, y: y + dy, amount: RESOURCES.deer.amount });
        state.blocked[(y + dy) * size + x + dx] = 1;
      }
      break;
    }
  }
}

function updateTreasures(state, units) {
  if (!state.treasures.length) return;
  const heroes = units.filter((u) => u.type === 'hero' && !u.down);
  state.treasures = state.treasures.filter((t) => {
    const near = heroes.filter((h) => distance(h, t) <= 1.5);
    // Rivals standing over it keep each other from opening it.
    const hero = near.find((h) => !h.path.length);
    if (!hero || near.some((h) => h.empire !== hero.empire)) {
      t.opening = 0;
      return true;
    }
    if (hero.hp > 1) hero.hp = Math.max(1, hero.hp - TREASURE.blood / TICKS);
    t.opening += 1 / TREASURE.ticks;
    if (t.opening < 1 - DUST) return true;
    takeIn(state, hero.empire, t.gives);
    tell(state, 'treasure', t, hero.empire, { gives: t.gives });
    return false;
  });
}
