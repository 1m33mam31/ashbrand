export const TICKS = 20; // per second
export const MAP_SIZE = 128;
export const MAX_POP = 200;
export const FARM_SLOTS = 6;
export const QUEUE_LIMIT = 5;
export const SEARCH_RANGE = 12; // tiles a villager looks for the next tree or mine

export const START = { food: 300, wood: 300, silver: 100, villagers: 6 };

// rate: gathered per villager per second
export const RESOURCES = {
  tree: { gives: 'wood', amount: 300, rate: 0.75 },
  berries: { gives: 'food', amount: 1000, rate: 0.67 },
  deer: { gives: 'food', amount: 400, rate: 0.84 },
  mine: { gives: 'silver', amount: 2500, rate: 0.6 },
};
export const HERDS = { first: 20 * TICKS, every: 60 * TICKS, biggest: 3, most: 18 }; // new deer in each quarter, while fewer than `most` live there
export const HUNT = { rate: 3 }; // food per second for a hero at a deer
export const FARM = { gives: 'food', rate: 0.55 };
export const SILVERLEAF = { gives: 'silver', rate: 0.5 }; // a field of it never runs out either
export const HERO_AURA = { range: 6, bonus: 0.15 }; // villagers gather faster this close to their hero

// The four races. What is common has the same rules for all; only the names here and the look differ.
// ability: ticks is how long it lasts, wait is until it can be used again.
// turrets: the two a watchtower can become. special: the building only this race has.
// wall: replaces the common wall's numbers. mend: hp per second; thorns: damage to whoever strikes it hand to hand.
const COMMON = {
  hero: 'Hero', villager: 'Villager', swordsman: 'Swordsman', archer: 'Archer', cavalry: 'Cavalry', ram: 'Ram',
  greatblade: 'Greatblade', oathshield: 'Wingshield', bloodrider: 'Stagrider', hollowed: 'Hollowed',
  keep: 'Keep', house: 'House', farm: 'Farm', mage: 'Mage', healer: 'Healer',
  barracks: 'Barracks', market: 'Market', post: 'Trading Post', forge: 'Forge',
  watchtower: 'Watchtower', wall: 'Wall', gate: 'Gate',
  masons: "Mason's Yard", shrine: 'Ember Shrine', grove: 'Elder Grove', ossuary: 'Ossuary',
  skewer: 'Skewer', dragon: 'Dragon Mouth', bell: 'Dirge Bell', sunlance: 'Sunlance',
  thorn: 'Thornspire', hive: 'Hive Tree', pyre: 'Pyre', soulwell: 'Soul Well',
  repeater: 'Repeater', halo: 'Halo Spire', spore: 'Spore Cap', dread: 'Dread Totem',
  spearman: 'Spearman', catapult: 'Catapult', arbalest: 'Arbalest', seraph: 'Seraph', wolf: 'Fen Wolf', wraith: 'Wraith',
  stonekin: 'Stonekin', crowfolk: 'Crowfolk', tuskrider: 'Tuskrider',
  silverleaf: 'Silverleaf Field', works: 'Great Works', lodge: 'Lodge',
};
export const HOUSES = [
  {
    race: 'Humans', name: 'Ashen Company', captain: 'Brannoch Vael', title: 'the Gravedigger', troop: 'greatblade', elite: 'arbalest', ranged: 'archer', style: 'balanced',
    town: { rule: 'streets', name: 'Guild Streets', text: 'Every house you build makes your barracks, market and forge work faster.' },
    ages: ['Ruin', 'Banner', 'Bastion', 'Crown'],
    special: 'masons', turrets: ['skewer', 'dragon', 'repeater'], wall: { cost: { wood: 5 }, hp: 780 },
    names: { ...COMMON, hero: 'Brannoch Vael', wall: 'Stone Wall', healer: 'Field Surgeon', spearman: 'Pikeman', works: 'Guild Foundry' },
    ability: { name: 'Red Hour', text: 'For 10 seconds he strikes twice as fast and twice as hard, hitting everyone around him, friend or foe.', ticks: 10 * TICKS, wait: 75 * TICKS, range: 2 },
  },
  {
    race: 'Angels', name: 'Ember Choir', captain: 'Liora Vesperine', title: 'the Lantern Saint', troop: 'oathshield', elite: 'seraph', ranged: 'mage', style: 'defend',
    town: { rule: 'light', name: 'The Light', text: 'Every building sheds a light that mends your people near it.' },
    ages: ['Embers', 'Vigil', 'Procession', 'Dawn'],
    special: 'shrine', turrets: ['bell', 'sunlance', 'halo'], wall: { cost: { wood: 5 }, hp: 600, mend: 2 },
    names: {
      ...COMMON, hero: 'Liora Vesperine', villager: 'Penitent', swordsman: 'Choir Blade', mage: 'Ember Seer', healer: 'Candle Sister', cavalry: 'Lantern Rider', ram: 'Penance Ram', spearman: 'Vigil Spear', catapult: 'Star Sling', works: 'Reliquary Works',
      keep: 'Broken Cathedral', house: 'Lantern Spire', farm: 'Alms Field', barracks: 'Vigil Hall', market: 'Tithe House', post: 'Pilgrim Post', forge: 'Censer Forge',
      watchtower: 'Lantern Tower', wall: 'Hallowed Wall', gate: 'Hallowed Gate',
    },
    ability: { name: 'Unbroken Vow', text: 'For 10 seconds allies within 6 tiles take 60% less damage.', ticks: 10 * TICKS, wait: 75 * TICKS, range: 6 },
  },
  {
    race: 'Elves', name: 'Red Fen', captain: 'Saelwyn Mistmere', title: 'the Marsh Wolf', troop: 'bloodrider', elite: 'wolf', ranged: 'archer', style: 'raid',
    town: { rule: 'growth', name: 'Living Wood', text: 'Buildings are planted and grow by themselves. They can walk elsewhere for free, as often as you like.' },
    ages: ['Seed', 'Thicket', 'Wildwood', 'Red Moon'],
    special: 'grove', turrets: ['thorn', 'hive', 'spore'], wall: { cost: { wood: 5 }, hp: 600, thorns: 4 },
    names: {
      ...COMMON, hero: 'Saelwyn Mistmere', villager: 'Fenfolk', swordsman: 'Thornblade', archer: 'Marsh Bow', healer: 'Moss Witch', cavalry: 'Elk Rider', ram: 'Rootbreaker', spearman: 'Briar Spear', catapult: 'Seed Hurler', works: 'Heartwood Works',
      keep: 'Elder Hall', house: 'Hollow Trunk', farm: 'Bog Garden', barracks: 'War Lodge', market: 'Barter Stump', post: 'Root Post', forge: 'Moss Forge',
      watchtower: 'Watch Tree', wall: 'Thorn Hedge', gate: 'Hedge Gate',
    },
    ability: { name: 'The Hunt', text: 'For 12 seconds allies within 6 tiles move 50% faster and strike 30% faster.', ticks: 12 * TICKS, wait: 60 * TICKS, range: 6 },
  },
  {
    race: 'Undead', name: 'Hollow Crown', captain: 'Lucen Vire', title: 'the Pale Prince', troop: 'hollowed', elite: 'wraith', ranged: 'mage', style: 'swarm',
    town: { rule: 'graves', name: 'Open Graves', text: 'Every crypt digs up a free Thrall now and then.' },
    ages: ['Grave', 'Procession', 'Court', 'Long Night'],
    special: 'ossuary', turrets: ['pyre', 'soulwell', 'dread'], wall: { cost: { wood: 3 }, hp: 480 },
    names: {
      ...COMMON, hero: 'Lucen Vire', villager: 'Thrall', swordsman: 'Grave Guard', mage: 'Bone Witch', healer: 'Gravewright', cavalry: 'Pale Rider', ram: 'Coffin Ram', spearman: 'Grave Pike', catapult: 'Bone Hurler', works: 'Soul Works',
      keep: 'Pale Court', house: 'Crypt', farm: 'Rot Garden', barracks: 'Muster Tomb', market: 'Grave Market', post: 'Toll Tomb', forge: 'Black Forge',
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
  swordsman: { cost: { food: 75, silver: 25 }, people: 1, hp: 150, speed: 3.5, trainTicks: 14 * TICKS, damage: 15, range: 1.6, reload: 20, strong: ['cavalry', 'ram', 'building', 'spearman'], sight: 9 },
  archer: { cost: { food: 60, wood: 40 }, people: 1, hp: 100, speed: 3.5, trainTicks: 14 * TICKS, damage: 12, range: 6, reload: 24, strong: ['swordsman', 'spearman', 'hero'], sight: 10 },
  cavalry: { cost: { food: 120, silver: 80 }, people: 2, hp: 200, speed: 6, trainTicks: 20 * TICKS, damage: 18, range: 1.6, reload: 20, strong: ['archer', 'villager', 'ram'], sight: 10 },
  // blast: tiles around the target that take half. mends: hp per second given to one hurt friend in range; healers never strike.
  mage: { cost: { food: 50, silver: 50 }, people: 1, hp: 90, speed: 3.3, trainTicks: 15 * TICKS, damage: 10, range: 5.5, reload: 30, blast: 1.2, strong: ['swordsman', 'spearman', 'hero'], counts: 'archer', sight: 10 },
  healer: { cost: { food: 80, silver: 40 }, people: 1, hp: 90, speed: 3.6, trainTicks: 15 * TICKS, damage: 0, range: 5, reload: 20, mends: 9, strong: [], sight: 9 },
  ram: { cost: { wood: 250 }, people: 3, hp: 500, speed: 2.5, trainTicks: 30 * TICKS, damage: 34, range: 1.6, reload: 40, strong: ['building'], sight: 7 },
  greatblade: { cost: { food: 100, silver: 60 }, people: 2, hp: 168, speed: 3.3, trainTicks: 20 * TICKS, damage: 17, range: 1.6, reload: 24, strong: ['cavalry', 'ram', 'building', 'spearman'], counts: 'swordsman', sight: 9 },
  oathshield: { cost: { food: 90, silver: 70 }, people: 2, hp: 212, speed: 3.2, trainTicks: 20 * TICKS, damage: 17, range: 1.6, reload: 20, strong: ['cavalry', 'ram', 'building', 'spearman'], counts: 'swordsman', sight: 9 },
  bloodrider: { cost: { food: 100, silver: 60 }, people: 2, hp: 255, speed: 7, trainTicks: 20 * TICKS, damage: 23, range: 1.6, reload: 20, strong: ['archer', 'villager', 'ram', 'building'], counts: 'cavalry', sight: 11 },
  hollowed: { cost: { food: 50, silver: 30 }, people: 1, hp: 68, speed: 3.5, trainTicks: 10 * TICKS, damage: 10, range: 1.6, reload: 20, strong: ['cavalry', 'ram', 'building', 'spearman'], counts: 'swordsman', sight: 9 },

  spearman: { cost: { food: 60, wood: 30 }, people: 1, hp: 130, speed: 3.6, trainTicks: 11 * TICKS, damage: 13, range: 2, reload: 22, strong: ['cavalry'], extra: 3, sight: 9 }, // extra: used instead of the usual double
  catapult: { cost: { wood: 250, silver: 150 }, people: 4, hp: 260, speed: 2.2, trainTicks: 35 * TICKS, damage: 60, range: 10, minRange: 4, reload: 5 * TICKS, blast: 1.5, shot: 'ball', strong: ['building'], counts: 'ram', sight: 10 },
  arbalest: { cost: { food: 80, silver: 70 }, people: 2, hp: 140, speed: 3.1, trainTicks: 20 * TICKS, damage: 34, range: 7, reload: 44, pierce: true, shot: 'bolt', strong: ['swordsman', 'spearman', 'hero'], counts: 'archer', sight: 10 }, // pierce: ignores armour
  seraph: { cost: { food: 90, silver: 70 }, people: 2, hp: 180, speed: 4.6, trainTicks: 20 * TICKS, damage: 17, range: 2, reload: 20, kindles: { range: 3, hp: 2 }, strong: ['archer', 'villager'], counts: 'swordsman', sight: 10 }, // kindles: each blow mends friends this near
  wolf: { cost: { food: 70 }, people: 1, hp: 100, speed: 6.4, trainTicks: 12 * TICKS, damage: 9, range: 1.6, reload: 16, pack: { range: 3, bonus: 0.06, most: 5 }, strong: ['archer', 'villager', 'ram'], counts: 'cavalry', sight: 11 }, // pack: more damage for each wolf this near
  wraith: { cost: { food: 60, silver: 80 }, people: 2, hp: 160, speed: 3.9, trainTicks: 20 * TICKS, damage: 17, range: 1.6, reload: 20, pierce: true, drains: 0.35, strong: ['cavalry', 'ram', 'spearman'], counts: 'swordsman', sight: 9 }, // drains: part of the damage that comes back as health

  // Allies, trained at a lodge. They need no housing, but only so many come: ALLIES.most.
  stonekin: { cost: { food: 120, wood: 60 }, people: 0, hp: 410, speed: 2.8, trainTicks: 20 * TICKS, damage: 24, range: 1.8, reload: 32, strong: ['building', 'spearman'], counts: 'swordsman', sight: 8 },
  crowfolk: { cost: { food: 80, wood: 60 }, people: 0, hp: 140, speed: 3.9, trainTicks: 16 * TICKS, damage: 17, range: 6, reload: 26, strong: ['swordsman', 'spearman', 'hero'], counts: 'archer', shot: 'arrow', sight: 12 },
  tuskrider: { cost: { food: 140, wood: 40 }, people: 0, hp: 240, speed: 5.6, trainTicks: 20 * TICKS, damage: 20, range: 1.6, reload: 20, strong: ['archer', 'villager', 'ram'], counts: 'cavalry', sight: 10 },
};
// The free villages. A lodge built at one wins its people over: they join up there, and lend `boost` while it stands.
export const TRIBES = [
  { name: 'Stonekin', unit: 'stonekin', boost: { armour: 0.05 } },
  { name: 'Crowfolk', unit: 'crowfolk', boost: { attack: 0.05 } },
  { name: 'Tuskfolk', unit: 'tuskrider', boost: { gather: 0.05 } },
];
export const ALLIES = { most: 8 }; // alive or in training for each lodge
export const FORMATIONS = ['group', 'line', 'wedge', 'spread', 'column', 'square', 'crescent'];
export const SHELTER = { room: { keep: 20, house: 5, watchtower: 5 }, arrows: 0.08 }; // turrets hold as many as a watchtower; more damage for each inside a keep or tower

// buildTicks: time for one villager; no buildTicks means it cannot be built.
// Turrets are made from a finished watchtower: cost and upgradeTicks are for the change.
// range, minRange, blast, spread, heals: tiles. reload: ticks. perSecond, damage: hp.
const turret = { size: 2, hp: 1200, housing: 0, upgradeTicks: 15 * TICKS, sight: 12 };
const special = { size: 3, hp: 1200, housing: 0, cost: { wood: 200, silver: 100 }, buildTicks: 30 * TICKS, sight: 8 };
export const BUILDINGS = {
  keep: { size: 4, hp: 5000, housing: 10, trains: ['villager'], repairCost: { wood: 800 }, sight: 14, damage: 20, range: 9, reload: 20, shot: 'arrow' },
  house: { size: 2, hp: 800, housing: 10, cost: { wood: 100 }, buildTicks: 10 * TICKS, sight: 6 },
  farm: { size: 3, hp: 600, housing: 0, cost: { wood: 200 }, buildTicks: 20 * TICKS, gives: 'food', sight: 5 },
  barracks: { size: 3, hp: 1500, housing: 0, cost: { wood: 200 }, buildTicks: 25 * TICKS, trains: ['swordsman', 'healer', 'cavalry', 'ram'], sight: 8 },
  market: { size: 3, hp: 1200, housing: 0, cost: { wood: 150 }, buildTicks: 20 * TICKS, sight: 7 }, // trades goods; gathering upgrades
  post: { size: 2, hp: 1000, housing: 0, cost: { wood: 200 }, buildTicks: 20 * TICKS, sight: 8 }, // only on a way stone
  forge: { size: 3, hp: 1500, housing: 0, cost: { wood: 200, silver: 100 }, buildTicks: 30 * TICKS, sight: 8 }, // war upgrades,
  watchtower: { size: 2, hp: 1200, housing: 0, cost: { wood: 250 }, buildTicks: 25 * TICKS, sight: 12, damage: 20, range: 8, reload: 30, shot: 'arrow' },
  silverleaf: { size: 3, hp: 600, housing: 0, cost: { wood: 300 }, buildTicks: 25 * TICKS, gives: 'silver', sight: 5 },
  works: { size: 4, hp: 2000, housing: 0, cost: { wood: 500, silver: 300 }, buildTicks: 50 * TICKS, sight: 8 }, // brings in WORKS.goods of what its owner chooses
  lodge: { size: 3, hp: 1200, housing: 0, cost: { wood: 200 }, buildTicks: 25 * TICKS, sight: 9 }, // only at a free village
  wall: { size: 1, hp: 600, housing: 0, cost: { wood: 5 }, buildTicks: 2.5 * TICKS, sight: 3 },
  gate: { size: 1, hp: 900, housing: 0, cost: { wood: 30 }, buildTicks: 5 * TICKS, sight: 4 },

  masons: { ...special, faster: 0.25 },
  shrine: { ...special, heals: 8, perSecond: 3 },
  grove: { ...special, gives: 'wood' }, // solid, so it is worked from around it
  ossuary: { ...special, reach: 12, deaths: 6 },

  skewer: { ...turret, cost: { wood: 150, silver: 50 }, damage: 60, range: 10, reload: 5 * TICKS, shot: 'bolt' },
  dragon: { ...turret, cost: { wood: 200, silver: 250 }, damage: 70, range: 11, minRange: 4, reload: 6 * TICKS, shot: 'ball', blast: 2 },
  bell: { ...turret, cost: { silver: 150 }, range: 8, reload: 3 * TICKS, slow: 0.4 },
  sunlance: { ...turret, cost: { wood: 150, silver: 150 }, range: 9, beam: 'sun', perSecond: 10, fullPerSecond: 35, fullAfter: 5 * TICKS },
  thorn: { ...turret, cost: { wood: 150, silver: 50 }, damage: 20, range: 8, reload: 6 * TICKS, holds: 3, rootTicks: 3 * TICKS },
  hive: { ...turret, cost: { wood: 100, silver: 150 }, range: 9, reload: 4 * TICKS, shot: 'swarm', spread: 1.6, stingTicks: 6 * TICKS, perSecond: 10 },
  pyre: { ...turret, cost: { wood: 100, silver: 100 }, damage: 10, range: 4, reload: 2 * TICKS, fire: { radius: 1.5, ticks: 5 * TICKS, perSecond: 12 } },
  soulwell: { ...turret, cost: { wood: 100, silver: 150 }, range: 8, beam: 'soul', perSecond: 16, heals: 6 },
  repeater: { ...turret, cost: { wood: 150, silver: 150 }, damage: 11, range: 9, reload: 9, shot: 'arrow' },
  halo: { ...turret, cost: { wood: 100, silver: 150 }, damage: 16, range: 8, reload: 24, shot: 'spark', guards: { range: 7, part: 0.2 } }, // friends this near take that much less
  spore: { ...turret, cost: { wood: 150, silver: 100 }, range: 9, reload: 5 * TICKS, shot: 'ball', cloud: { radius: 2, ticks: 4 * TICKS, perSecond: 9, slow: 0.3 } },
  dread: { ...turret, cost: { wood: 100, silver: 150 }, damage: 14, range: 6, reload: 3 * TICKS, weakens: { range: 7, part: 0.2 } }, // strikes all in range at once; enemies this near deal that much less
};
export const TURRETS = HOUSES.flatMap((h) => h.turrets);
export const SPECIALS = HOUSES.map((h) => h.special);
export const MAX_TURRETS = 8;
export const MOVE_WAIT = 10 * TICKS; // a building hit this recently cannot be moved
export const RUBBLE_TICKS = 180 * TICKS;
export const REPAIR_RATE = 12; // hp per second for one villager
export const RECOVER_COST = { silver: 200 };

// What each race's town does by itself. None of it depends on where things stand: the layout is the player's own.
export const STREETS = { bonus: 0.02, most: 8 }; // per finished house, for every barracks, market and forge
export const LIGHT = { keep: 15, house: 10, other: 7, mend: 1.5, housing: 15, cost: { wood: 110 } }; // tiles from the middle; hp per second
export const GROWTH = { alone: 1.8 }; // work of so many villagers, unattended
export const GRAVES = { every: 110 * TICKS, most: 32 }; // no more villagers than `most` this way

// ---- ages, experience, cards, upgrades ----
// `boost` adds to empire.boosts: gather food wood silver (gathering), attack, armour (part of damage taken off), health,
// building (their health), train, build (speed), speed, mend. `gives`: goods, and `units` that arrive at the keep.
export const AGES = [
  null,
  { cost: { food: 500 }, ticks: 30 * TICKS },
  { cost: { food: 900, silver: 500 }, ticks: 40 * TICKS, boost: { attack: 0.1, health: 0.1 } },
  { cost: { food: 1300, silver: 900 }, ticks: 50 * TICKS, boost: { attack: 0.15, health: 0.15, building: 0.2 } },
];
// Age needed, 0 to 3; whatever is not named is open from the start. `turret` is a race's second turret.
export const NEEDS = { cavalry: 1, healer: 1, ram: 1, watchtower: 1, forge: 1, special: 1, troop: 2, turret: 2, silverleaf: 1, lodge: 1, catapult: 2, elite: 2, works: 3 };
export const XP = { perSecond: 0.5, built: 0.1, killed: 0.15, first: 120, more: 90, wait: 20 * TICKS }; // parts of the price; `more` for each card already taken
export const UPGRADES = {
  blades: { name: 'Sharper Blades', at: 'forge', age: 1, cost: { food: 200, silver: 150 }, boost: { attack: 0.12 } },
  plate: { name: 'Thicker Plate', at: 'forge', age: 1, cost: { food: 200, silver: 150 }, boost: { armour: 0.1 } },
  blades2: { name: 'Black Steel', at: 'forge', age: 2, after: 'blades', cost: { food: 400, silver: 350 }, boost: { attack: 0.15 } },
  plate2: { name: 'Black Plate', at: 'forge', age: 2, after: 'plate', cost: { food: 400, silver: 350 }, boost: { armour: 0.12 } },
  axes: { name: 'Better Axes', at: 'market', age: 0, cost: { food: 100, silver: 50 }, boost: { wood: 0.15 } },
  hunting: { name: 'Hunting Dogs', at: 'market', age: 0, cost: { wood: 100, silver: 50 }, boost: { food: 0.12 } },
  picks: { name: 'Deep Shafts', at: 'market', age: 1, cost: { food: 150, wood: 150 }, boost: { silver: 0.15 } },
  carts: { name: 'Ox Carts', at: 'market', age: 2, cost: { food: 300, wood: 300 }, boost: { gather: 0.15 } },
};
export const UPGRADE_TICKS = 25 * TICKS;
export const TRADE = { lot: 100, start: 0.7, step: 0.04, least: 0.25, back: 0.01 }; // sell 100 of one for 70 of another, less each time; recovers `back` every 5 s
export const WORKS = { goods: 4, most: 2 }; // per second; so many for each empire
export const POST = { xp: 1, goods: 1.5 }; // per second, whichever the owner chooses
export const TREASURE = { count: 3, ticks: 4 * TICKS, blood: 25, finds: [{ food: 200 }, { wood: 200 }, { silver: 150 }, { xp: 80 }] }; // per quarter; a hero must stand by it so long, and it takes hp every second
const all = (gives, names) => names.map((name, i) => ({ name, ...gives[i] }));
// Reaching an age, a race takes one of two gifts. CARDS: each can be sent for once.
export const GIFTS = [
  [null, all([{ gives: { units: { swordsman: 4 } } }, { gives: { wood: 400 } }], ['The Old Company', 'Timber Rights']),
    all([{ gives: { units: { greatblade: 3 } } }, { boost: { building: 0.25 } }], ['Oathless Swords', 'Master Masons']),
    all([{ gives: { units: { cavalry: 5 } } }, { boost: { attack: 0.12 } }], ['Iron Riders', 'War Without End'])],
  [null, all([{ gives: { units: { healer: 3 } } }, { gives: { silver: 300 } }], ['Candle Sisters', 'Alms']),
    all([{ gives: { units: { oathshield: 3 } } }, { boost: { armour: 0.1 } }], ['The Winged', 'Blessed Mail']),
    all([{ gives: { units: { mage: 7 } } }, { boost: { mend: 0.5 } }], ['Choir of Fire', 'Second Dawn'])],
  [null, all([{ gives: { units: { archer: 4 } } }, { boost: { food: 0.15 } }], ['Fen Hunters', 'Good Hunting']),
    all([{ gives: { units: { bloodrider: 3 } } }, { boost: { speed: 0.1 } }], ['Stag Lords', 'Wolf Paths']),
    all([{ gives: { units: { archer: 8 } } }, { boost: { build: 0.5 } }], ['The Whole Wood', 'Spring in Winter'])],
  [null, all([{ gives: { units: { villager: 4 } } }, { gives: { food: 400 } }], ['Fresh Graves', 'Funeral Feast']),
    all([{ gives: { units: { hollowed: 5 } } }, { boost: { train: 0.25 } }], ['The Hollow Guard', 'No Rest']),
    all([{ gives: { units: { mage: 7 } } }, { boost: { health: 0.12 } }], ['Coven of Bone', 'Undying'])],
];
const basics = [
  { id: 'hands', name: 'Helping Hands', age: 0, gives: { units: { villager: 3 } } },
  { id: 'food', name: 'Full Wagons', age: 0, gives: { food: 400 } },
  { id: 'wood', name: 'Felled Timber', age: 0, gives: { wood: 400 } },
  { id: 'silver', name: 'Buried Silver', age: 1, gives: { silver: 400 } },
  { id: 'rams', name: 'Siege Train', age: 2, gives: { units: { ram: 2 } } },
];
export const CARDS = [
  [...basics, { id: 'a', name: 'Levy', age: 1, gives: { units: { swordsman: 6 } } }, { id: 'b', name: 'Drilled Ranks', age: 1, boost: { train: 0.2 } }, { id: 'c', name: 'The Black Banner', age: 2, boost: { attack: 0.1, health: 0.05 } }],
  [...basics, { id: 'a', name: 'Lantern Riders', age: 1, gives: { units: { cavalry: 3 } } }, { id: 'b', name: 'Warm Hearths', age: 1, boost: { mend: 0.4 } }, { id: 'c', name: 'Vow of Iron', age: 2, boost: { armour: 0.1, building: 0.1 } }],
  [...basics, { id: 'a', name: 'Elk Herd', age: 1, gives: { units: { cavalry: 3 } } }, { id: 'b', name: 'Deep Roots', age: 1, boost: { wood: 0.2 } }, { id: 'c', name: 'Blood Moon', age: 2, boost: { speed: 0.08, attack: 0.08 } }],
  [...basics, { id: 'a', name: 'Mass Grave', age: 1, gives: { units: { swordsman: 6 } } }, { id: 'b', name: 'Tireless Thralls', age: 1, boost: { gather: 0.1 } }, { id: 'c', name: 'Cold Crown', age: 2, boost: { armour: 0.06, attack: 0.08 } }],
];
export const boostOf = (owner, what) => owner.boosts?.[what] ?? 0;
// The age this house needs for a unit or building.
export function ageFor(type, house) {
  const { troop, elite, special: own, turrets } = HOUSES[house];
  return NEEDS[type === troop ? 'troop' : type === elite ? 'elite' : type === own ? 'special' : turrets.indexOf(type) > 0 ? 'turret' : type] ?? 0;
}

// A building's numbers for one house: walls differ, and the angels' houses. Use this for hp, cost and housing.
export const buildingOf = (type, house = 0) => (type === 'wall' ? { ...BUILDINGS.wall, ...HOUSES[house].wall }
  : type === 'house' && HOUSES[house].town.rule === 'light' ? { ...BUILDINGS.house, cost: LIGHT.cost, housing: LIGHT.housing } : BUILDINGS[type]);

// What a building of this type trains for this house: every soldier comes from the barracks, allies from a lodge (`tribe` is building.tribe).
export function trainsAt(type, house, tribe) {
  if (type === 'lodge') return TRIBES[tribe] ? [TRIBES[tribe].unit] : [];
  if (type !== 'barracks') return BUILDINGS[type].trains ?? [];
  const { ranged, troop, elite } = HOUSES[house];
  return ['swordsman', 'spearman', ranged, 'cavalry', 'healer', troop, elite, 'ram', 'catapult'];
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
