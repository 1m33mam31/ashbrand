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

// speed: tiles per second
export const UNITS = {
  villager: { cost: { food: 100 }, people: 1, hp: 150, speed: 4, trainTicks: 12 * TICKS },
  hero: { people: 0, hp: 600, speed: 4.5 },
};

// buildTicks: time for one villager; no buildTicks means it cannot be built
export const BUILDINGS = {
  keep: { size: 4, hp: 5000, housing: 10, trains: ['villager'] },
  house: { size: 2, hp: 800, housing: 10, cost: { wood: 100 }, buildTicks: 10 * TICKS },
  farm: { size: 3, hp: 600, housing: 0, cost: { wood: 200 }, buildTicks: 20 * TICKS },
};
