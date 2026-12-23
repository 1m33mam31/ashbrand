export const TICKS = 20; // per second
export const MAP_SIZE = 128;
export const MAX_POP = 80;
export const FARM_SLOTS = 6;
export const QUEUE_LIMIT = 5;
export const SEARCH_RANGE = 12; // tiles a villager looks for the next tree or mine

export const START = { food: 300, wood: 300, silver: 100, villagers: 6 };

// rate: gathered per villager per second
export const RESOURCES = {
  tree: { gives: 'wood', amount: 300, rate: 0.5 },
  berries: { gives: 'food', amount: 1000, rate: 0.67 },
  deer: { gives: 'food', amount: 400, rate: 0.84 },
  mine: { gives: 'silver', amount: 2000, rate: 0.6 },
};
export const FARM = { gives: 'food', rate: 0.5 };
export const HERO_AURA = { range: 6, bonus: 0.15 }; // villagers gather faster this close to their hero

// The four races. What is common has the same rules for all; only the names here and the look differ.
// ability: ticks is how long it lasts, wait is until it can be used again.
// turrets: the two a watchtower can become. special: the building only this race has.
// wall: replaces the common wall's numbers. mend: hp per second; thorns: damage to whoever strikes it hand to hand.
const COMMON = {
  hero: 'Hero', villager: 'Villager', swordsman: 'Swordsman', archer: 'Archer', cavalry: 'Cavalry', ram: 'Ram',
  greatblade: 'Greatblade', oathshield: 'Wingshield', bloodrider: 'Stagrider', hollowed: 'Hollowed',
  keep: 'Keep', house: 'House', farm: 'Farm', barracks: 'Barracks', stable: 'Stable', forge: 'Forge',
  watchtower: 'Watchtower', wall: 'Wall', gate: 'Gate',
  masons: "Mason's Yard", shrine: 'Ember Shrine', grove: 'Elder Grove', ossuary: 'Ossuary',
  skewer: 'Skewer', dragon: 'Dragon Mouth', bell: 'Dirge Bell', sunlance: 'Sunlance',
  thorn: 'Thornspire', hive: 'Hive Tree', pyre: 'Pyre', soulwell: 'Soul Well',
};
export const HOUSES = [
  {
    race: 'Humans', name: 'Ashen Company', captain: 'Brannoch Vael', title: 'the Gravedigger', troop: 'greatblade', style: 'balanced',
    special: 'masons', turrets: ['skewer', 'dragon'], wall: { cost: { wood: 5 }, hp: 780 },
    names: { ...COMMON, hero: 'Brannoch Vael', wall: 'Stone Wall' },
    ability: { name: 'Red Hour', text: 'For 10 seconds he strikes twice as fast and twice as hard, hitting everyone around him, friend or foe.', ticks: 10 * TICKS, wait: 75 * TICKS, range: 2 },
  },
  {
    race: 'Angels', name: 'Ember Choir', captain: 'Isolde Marrow', title: 'the Lantern Saint', troop: 'oathshield', style: 'defend',
    special: 'shrine', turrets: ['bell', 'sunlance'], wall: { cost: { wood: 5 }, hp: 600, mend: 2 },
    names: {
      ...COMMON, hero: 'Isolde Marrow', villager: 'Penitent', swordsman: 'Choir Blade', archer: 'Ember Archer', cavalry: 'Lantern Rider', ram: 'Penance Ram',
      keep: 'Broken Cathedral', house: 'Cloister', farm: 'Alms Field', barracks: 'Vigil Hall', stable: 'Rider Hall', forge: 'Censer Forge',
      watchtower: 'Lantern Tower', wall: 'Hallowed Wall', gate: 'Hallowed Gate',
    },
    ability: { name: 'Unbroken Vow', text: 'For 10 seconds allies within 6 tiles take 60% less damage.', ticks: 10 * TICKS, wait: 75 * TICKS, range: 6 },
  },
  {
    race: 'Elves', name: 'Red Fen', captain: 'Maren Sedge', title: 'the Marsh Wolf', troop: 'bloodrider', style: 'raid',
    special: 'grove', turrets: ['thorn', 'hive'], wall: { cost: { wood: 5 }, hp: 600, thorns: 4 },
    names: {
      ...COMMON, hero: 'Maren Sedge', villager: 'Fenfolk', swordsman: 'Thornblade', archer: 'Marsh Bow', cavalry: 'Elk Rider', ram: 'Rootbreaker',
      keep: 'Elder Hall', house: 'Hollow Trunk', farm: 'Bog Garden', barracks: 'War Lodge', stable: 'Stag Pen', forge: 'Moss Forge',
      watchtower: 'Watch Tree', wall: 'Thorn Hedge', gate: 'Hedge Gate',
    },
    ability: { name: 'The Hunt', text: 'For 12 seconds allies within 6 tiles move 50% faster and strike 30% faster.', ticks: 12 * TICKS, wait: 60 * TICKS, range: 6 },
  },
  {
    race: 'Undead', name: 'Hollow Crown', captain: 'Lucen Vire', title: 'the Pale Prince', troop: 'hollowed', style: 'swarm',
    special: 'ossuary', turrets: ['pyre', 'soulwell'], wall: { cost: { wood: 3 }, hp: 480 },
    names: {
      ...COMMON, hero: 'Lucen Vire', villager: 'Thrall', swordsman: 'Grave Guard', archer: 'Bone Archer', cavalry: 'Pale Rider', ram: 'Coffin Ram',
      keep: 'Pale Court', house: 'Crypt', farm: 'Rot Garden', barracks: 'Muster Tomb', stable: 'Bone Stable', forge: 'Black Forge',
      watchtower: 'Witch Tower', wall: 'Bone Wall', gate: 'Bone Gate',
    },
    ability: { name: 'Golden Tongue', text: 'Up to three nearby enemy soldiers join your side for good, if you have room for them.', ticks: 0, wait: 90 * TICKS, range: 6 },
  },
];

// speed: tiles per second. range: tiles; 2 or less is hand to hand. reload: ticks between strikes.
// strong: deals double damage to these. counts: what a unique troop counts as in matchups. sight: tiles.
export const UNITS = {
  villager: { cost: { food: 100 }, people: 1, hp: 150, speed: 4, trainTicks: 12 * TICKS, damage: 5, range: 1.6, reload: 30, strong: [], sight: 8 },
  hero: { people: 0, hp: 600, speed: 4.5, damage: 30, range: 2, reload: 20, strong: [], sight: 11 },
  swordsman: { cost: { food: 75, silver: 25 }, people: 1, hp: 150, speed: 3.5, trainTicks: 14 * TICKS, damage: 15, range: 1.6, reload: 20, strong: ['cavalry', 'ram', 'building'], sight: 9 },
  archer: { cost: { food: 60, wood: 40 }, people: 1, hp: 100, speed: 3.5, trainTicks: 14 * TICKS, damage: 12, range: 6, reload: 24, strong: ['swordsman', 'hero'], sight: 10 },
  cavalry: { cost: { food: 120, silver: 80 }, people: 2, hp: 200, speed: 6, trainTicks: 20 * TICKS, damage: 18, range: 1.6, reload: 20, strong: ['archer', 'villager', 'ram'], sight: 10 },
  ram: { cost: { wood: 200, silver: 100 }, people: 3, hp: 400, speed: 2.2, trainTicks: 30 * TICKS, damage: 25, range: 1.6, reload: 40, strong: ['building'], sight: 7 },
  greatblade: { cost: { food: 100, silver: 60 }, people: 2, hp: 200, speed: 3.3, trainTicks: 20 * TICKS, damage: 20, range: 1.6, reload: 24, strong: ['cavalry', 'ram', 'building'], counts: 'swordsman', sight: 9 },
  oathshield: { cost: { food: 90, silver: 60 }, people: 2, hp: 240, speed: 3.2, trainTicks: 20 * TICKS, damage: 20, range: 1.6, reload: 20, strong: ['cavalry', 'ram', 'building'], counts: 'swordsman', sight: 9 },
  bloodrider: { cost: { food: 120, silver: 80 }, people: 2, hp: 190, speed: 7, trainTicks: 20 * TICKS, damage: 18, range: 1.6, reload: 20, strong: ['archer', 'villager', 'ram'], counts: 'cavalry', sight: 11 },
  hollowed: { cost: { food: 80, silver: 50 }, people: 1, hp: 130, speed: 3.5, trainTicks: 15 * TICKS, damage: 17, range: 1.6, reload: 20, strong: ['cavalry', 'ram', 'building'], counts: 'swordsman', sight: 9 },
};

// buildTicks: time for one villager; no buildTicks means it cannot be built.
// Turrets are made from a finished watchtower: cost and upgradeTicks are for the change.
// range, minRange, blast, spread, heals: tiles. reload: ticks. perSecond, damage: hp.
const turret = { size: 2, hp: 1200, housing: 0, upgradeTicks: 15 * TICKS, sight: 12 };
const special = { size: 3, hp: 1200, housing: 0, cost: { wood: 200, silver: 100 }, buildTicks: 30 * TICKS, sight: 8 };
export const BUILDINGS = {
  keep: { size: 4, hp: 5000, housing: 10, trains: ['villager'], repairCost: { wood: 800 }, sight: 14, damage: 20, range: 9, reload: 20, shot: 'arrow' },
  house: { size: 2, hp: 800, housing: 10, cost: { wood: 100 }, buildTicks: 10 * TICKS, sight: 6 },
  farm: { size: 3, hp: 600, housing: 0, cost: { wood: 200 }, buildTicks: 20 * TICKS, gives: 'food', sight: 5 },
  barracks: { size: 3, hp: 1500, housing: 0, cost: { wood: 200 }, buildTicks: 25 * TICKS, trains: ['swordsman', 'archer'], sight: 8 },
  stable: { size: 3, hp: 1500, housing: 0, cost: { wood: 200 }, buildTicks: 25 * TICKS, trains: ['cavalry'], sight: 8 },
  forge: { size: 3, hp: 1500, housing: 0, cost: { wood: 200, silver: 100 }, buildTicks: 30 * TICKS, trains: ['ram'], sight: 8 },
  watchtower: { size: 2, hp: 1200, housing: 0, cost: { wood: 250 }, buildTicks: 25 * TICKS, sight: 12, damage: 20, range: 8, reload: 30, shot: 'arrow' },
  wall: { size: 1, hp: 600, housing: 0, cost: { wood: 5 }, buildTicks: 2.5 * TICKS, sight: 3 },
  gate: { size: 1, hp: 900, housing: 0, cost: { wood: 30 }, buildTicks: 5 * TICKS, sight: 4 },

  masons: { ...special, faster: 0.25 },
  shrine: { ...special, heals: 8, perSecond: 3 },
  grove: { ...special, gives: 'wood' }, // solid, so it is worked from around it
  ossuary: { ...special, reach: 12, deaths: 6 },

  skewer: { ...turret, cost: { wood: 150, silver: 50 }, damage: 60, range: 10, reload: 5 * TICKS, shot: 'bolt' },
  dragon: { ...turret, cost: { wood: 200, silver: 250 }, damage: 70, range: 11, minRange: 4, reload: 6 * TICKS, shot: 'ball', blast: 2 },
  bell: { ...turret, cost: { silver: 150 }, range: 8, reload: 3 * TICKS, slow: 0.4 },
  sunlance: { ...turret, cost: { wood: 150, silver: 150 }, range: 9, beam: 'sun', perSecond: 10, fullPerSecond: 60, fullAfter: 5 * TICKS },
  thorn: { ...turret, cost: { wood: 150, silver: 50 }, damage: 10, range: 8, reload: 8 * TICKS, holds: 3, rootTicks: 3 * TICKS },
  hive: { ...turret, cost: { wood: 100, silver: 150 }, range: 9, reload: 4 * TICKS, shot: 'swarm', spread: 1.6, stingTicks: 6 * TICKS, perSecond: 8 },
  pyre: { ...turret, cost: { wood: 100, silver: 100 }, damage: 10, range: 4, reload: 2 * TICKS, fire: { radius: 1.5, ticks: 5 * TICKS, perSecond: 12 } },
  soulwell: { ...turret, cost: { wood: 100, silver: 150 }, range: 8, beam: 'soul', perSecond: 16, heals: 6 },
};
export const TURRETS = HOUSES.flatMap((h) => h.turrets);
export const SPECIALS = HOUSES.map((h) => h.special);
export const MAX_TURRETS = 8;
export const MOVE_WAIT = 10 * TICKS; // a building hit this recently cannot be moved
export const RUBBLE_TICKS = 180 * TICKS;
export const REPAIR_RATE = 12; // hp per second for one villager
export const RECOVER_COST = { silver: 200 };

// A building's numbers for one house: only the wall differs. Use this for hp and cost.
export const buildingOf = (type, house = 0) => (type === 'wall' ? { ...BUILDINGS.wall, ...HOUSES[house].wall } : BUILDINGS[type]);

// What a building of this type trains for this house, its unique troop included.
export function trainsAt(type, house) {
  const trains = BUILDINGS[type].trains ?? [];
  const { troop } = HOUSES[house];
  return type === (troop === 'bloodrider' ? 'stable' : 'barracks') ? [...trains, troop] : trains;
}

// The whole price of a building; a turret includes the watchtower it was made from.
export function priceOf(type, house = 0) {
  const { cost, repairCost } = buildingOf(type, house);
  if (!TURRETS.includes(type)) return cost ?? repairCost;
  const price = { ...BUILDINGS.watchtower.cost };
  for (const [what, amount] of Object.entries(cost)) price[what] = (price[what] ?? 0) + amount;
  return price;
}
export const buildTicksOf = (type) => (TURRETS.includes(type) ? BUILDINGS.watchtower : BUILDINGS[type]).buildTicks;
