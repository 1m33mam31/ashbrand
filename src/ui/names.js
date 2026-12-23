import { GRAVES, HOUSES, STREETS, TICKS, buildingOf } from '../sim/data.js';

// One, and several. A race's own names for common things come from HOUSES.
export const NAMES = {
  villager: ['Villager', 'Villagers'], hero: ['Hero', 'Heroes'],
  swordsman: ['Swordsman', 'Swordsmen'], archer: ['Archer', 'Archers'], mage: ['Mage', 'Mages'], healer: ['Healer', 'Healers'], cavalry: ['Rider', 'Riders'], ram: ['Ram', 'Rams'],
  greatblade: ['Greatblade', 'Greatblades'], oathshield: ['Wingshield', 'Wingshields'],
  bloodrider: ['Stagrider', 'Stagriders'], hollowed: ['Hollowed', 'Hollowed'],
  keep: ['Keep', 'Keeps'], house: ['House', 'Houses'], farm: ['Farm', 'Farms'],
  barracks: ['Barracks', 'Barracks'], market: ['Market', 'Markets'], post: ['Trading Post', 'Trading Posts'], forge: ['Forge', 'Forges'],
  masons: ["Mason's Yard", "Mason's Yards"], shrine: ['Ember Shrine', 'Ember Shrines'],
  grove: ['Elder Grove', 'Elder Groves'], ossuary: ['Ossuary', 'Ossuaries'],
  watchtower: ['Watchtower', 'Watchtowers'], skewer: ['Skewer', 'Skewers'], dragon: ['Dragon Mouth', 'Dragon Mouths'],
  bell: ['Dirge Bell', 'Dirge Bells'], sunlance: ['Sunlance', 'Sunlances'],
  thorn: ['Thornspire', 'Thornspires'], hive: ['Hive Tree', 'Hive Trees'],
  pyre: ['Pyre', 'Pyres'], soulwell: ['Soul Well', 'Soul Wells'],
  wall: ['Wall', 'Walls'], gate: ['Gate', 'Gates'],
  tree: ['Dead wood', 'Dead wood'], berries: ['Bramble berries', 'Bramble berries'], deer: ['Deer', 'Deer'], mine: ['Silver vein', 'Silver veins'],
  stone: ['Way stone', 'Way stones'], treasure: ['Treasure', 'Treasures'],
  attackMove: ['Attack'], stop: ['Stop'], hold: ['Hold'], rally: ['Rally'],
  move: ['Move'], repair: ['Repair'], demolish: ['Demolish'], cancelStudy: ['Cancel'], rebuild: ['Rebuild'],
};
// Names given by a race have no plural, so several of a kind keep the common word.
export const nameOf = (type, house, count = 1) => (count === 1 && HOUSES[house]?.names?.[type]) || NAMES[type][count === 1 ? 0 : 1];
// The same inside a sentence. Only heroes go by a real name.
export const spoken = (type, house, count = 1) => (type === 'hero' ? nameOf(type, house) : nameOf(type, house, count).toLowerCase());

// What each thing does, what beats it, and for what only one race has, the short version.
export const TIPS = {
  villager: ['Gathers, builds and repairs.', 'Everything beats them. Keep them behind walls.'],
  swordsman: ['Strong against cavalry, rams and buildings.', 'Weak against archers.'],
  archer: ['Shoots from afar. Strong against swordsmen.', 'Weak against cavalry.'],
  mage: ['Burns everyone around the target. Strong against swordsmen.', 'Weak against cavalry.'],
  healer: ['Heals hurt soldiers nearby by itself. Never fights.', 'Everything beats them. Keep them behind your soldiers.'],
  cavalry: ['Fast cavalry. Strong against archers, villagers and rams.', 'Weak against swordsmen.'],
  ram: ['Breaks walls, turrets and keeps.', 'Slow. Weak against swordsmen and cavalry, so guard it.'],
  greatblade: ['Each swing hits up to three enemies. Counts as a swordsman.', 'Weak against archers.', 'Hits three enemies a swing'],
  oathshield: ['Halves arrow damage to itself and those beside it. Counts as a swordsman.', 'Slow on its feet.', 'Halves arrow damage nearby'],
  bloodrider: ['Heals with every kill. Counts as cavalry.', 'Weak against swordsmen.', 'Fast, and heals with every kill'],
  hollowed: ['Rises once more, at half health, after dying. Counts as a swordsman.', 'Weak against archers.', 'Rises once after dying'],
  farm: ['Food that never runs out, for up to 6 villagers.'],
  barracks: ['Trains all your soldiers, healers and rams.', 'Rams bring it down.'],
  market: ['Trades one good for another, and teaches your villagers to gather faster.', 'Rams bring it down.'],
  post: ['Brings in experience, food, wood or silver by itself. It needs a way stone: look for them by the roads.', 'Far from home, so guard it.'],
  forge: ['Makes the weapons and armour of all your soldiers better.', 'Rams bring it down.'],
  masons: ['Your buildings go up 25% faster and repairs are free. One at a time.', 'Rams bring it down.', 'Faster building, free repairs'],
  shrine: ['Slowly heals your people within 8 tiles. One at a time.', 'Rams bring it down.', 'Heals your people nearby'],
  grove: ['Six villagers can gather wood here for ever. One at a time.', 'Rams bring it down.', 'Wood that never runs out'],
  ossuary: ['Every sixth soldier to die within 12 tiles rises as a Hollowed for you. One at a time.', 'Rams bring it down.', 'Turns the fallen into soldiers'],
  watchtower: ['Shoots enemies nearby. Select it once built to turn it into a special turret.', 'Rams bring it down.'],
  wall: ['Keeps enemies out. Drag to lay a line.', 'Rams and swordsmen break it.'],
  gate: ['A door in your wall. It opens for your people only.', 'Rams and swordsmen break it.'],
  skewer: ['Its great bolt passes through everyone in a line.', 'Slow to reload. Rams shrug it off.', 'Bolt pierces a whole line'],
  dragon: ['An iron cannon with a wide blast.', 'Cannot hit enemies close to it. Rams shrug it off.', 'Cannon with a wide blast'],
  bell: ['Tolls to slow nearby enemies by 40%.', 'Does no damage, so put other towers beside it.', 'Slows enemies by 40%'],
  sunlance: ['A burning beam that grows stronger the longer it holds one target.', 'Poor against crowds.', 'Beam that grows stronger'],
  thorn: ['Roots burst up and hold up to three enemies still for 3 seconds.', 'Does little damage.', 'Roots three enemies in place'],
  hive: ['A swarm that stings over time and spreads to those beside the target.', 'Slow to kill, and useless against rams and buildings.', 'Stinging swarm that spreads'],
  pyre: ['Sprays witch-fire and leaves the ground burning for 5 seconds.', 'Very short reach, so archers beat it.', 'Leaves the ground burning'],
  soulwell: ['Drains life from an enemy and gives it to your hurt soldiers nearby.', 'Holds one target at a time.', 'Drains enemies to heal yours'],
  attackMove: ['Click a place to march there, fighting whoever is in the way. Ctrl and right-click does the same.'],
  stop: ['Stop at once.'],
  hold: ['Stand still and fight only what comes within reach.'],
  rally: ['Click a place where new people should go. Right-click does the same.'],
  move: ['Then click a new place. It goes up again there in half the time, and keeps its damage.'],
  repair: ['The nearest villager mends it, unless you have selected others. Paid as the work goes on.'],
  demolish: ['Pulls it down for good. Nothing is paid back. Asks for a second click.'],
  rebuild: ['Puts it up again on the same spot for half the price.'],
};
const HOUSE_RULES = {
  streets: `Each one makes your barracks, markets and forges ${Math.round(STREETS.bonus * 100)}% faster, up to ${STREETS.most} houses.`,
  light: 'Like all your buildings, its light mends your people nearby.',
  growth: 'It grows by itself once planted.',
  graves: `Digs up a free Thrall every ${GRAVES.every / TICKS} seconds.`,
};
export const houseTip = (house) => [`Room for ${buildingOf('house', house).housing} more people. ${HOUSE_RULES[HOUSES[house].town.rule]}`];

const BOOSTS = {
  gather: 'faster gathering', food: 'more food gathered', wood: 'more wood gathered', silver: 'more silver gathered', attack: 'more damage dealt',
  armour: 'less damage taken', health: 'more health', building: 'stronger buildings', train: 'faster training', build: 'faster building',
  speed: 'faster walking', mend: 'faster healing',
};
// What a gift, card or upgrade gives, in words.
export function effectOf({ gives = {}, boost = {} }, house) {
  const { units = {}, ...goods } = gives;
  return [
    ...Object.entries(units).map(([type, n]) => `${n} ${nameOf(type, house, n)}`),
    ...Object.entries(goods).map(([what, n]) => `${n} ${what === 'xp' ? 'experience' : what}`),
    ...Object.entries(boost).map(([what, n]) => `${Math.round(n * 100)}% ${BOOSTS[what]}`),
  ].join(', ');
}
export const WALLS = ['30% tougher than others', 'Slowly mends itself', 'Hurts whoever strikes it', 'Cheap, but weaker'];

export const clock = (ticks) => {
  const s = Math.floor(ticks / TICKS);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
