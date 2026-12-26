# How the parts fit together (allies step)

Adds to `docs/contract.md`, `contract-war.md` and `contract-conquest.md`, which hold unless changed here. Binding for parallel work. Every number is in `src/sim/data.js` (already written; read its comments first). Only the lead edits `data.js` and this file: ask in your report if a number is wrong.

Aim: the player asked for 200 people, music and sound effects, native allies, formations, sheltering villagers, better income, more watchtower turrets and more kinds of soldiers. Standing wishes: like the 2005 Age of Empires III with a grim mood; everything original; **no rule or hint may push anybody into a town layout or a "best" way**; no race statistically better; it stays hard; computer controls keep working as they do now; it must also play well on phones; it must stay fast with 4 empires of 200 people.

## Who owns what
| Owner | Files |
|---|---|
| Economy | `src/sim/world.js`, `economy.js`, `progress.js`, `map.js`, `sight.js`; tests `world`, `economy`, `progress`, `map`, `sight`, `moving` |
| Combat | `src/sim/combat.js`, `path.js`; tests `combat`, new `test/formation.test.js`; `test/arena.js` |
| Rivals | `src/sim/ai.js`, `test/ai.test.js`, `test/match.js` |
| Unit art | `src/ui/art-soldiers.js`, `art-casters.js`, `art-units.js`, `art-heroes.js`, `art-rig.js`, new `art-allies.js` |
| Building art | `src/ui/art.js`, `art-buildings.js`, `art-towers.js`, `art-races.js`, `art-trade.js`, `art-effects.js`, `art-kit.js`, `view.js`; tests `art-buildings`, `view` |
| Interface | `index.html`, `src/main.js`, `src/ui/hud.js`, `input.js`, `names.js`, `alerts.js`, `races.js`, `style.css`; `test/browser.mjs`, `README.md` |
| Sound | new `src/ui/sound.js`, new `test/sound.test.js` |

Edit `/home/user/ashbrand` directly, only your own files; keep them loading at all times, as others run them. Git read-only (no commit, stash, checkout). No dependencies, no build. `src/sim` has no `Math.random`, `Date` or DOM and stays deterministic. Own named scratch folder under the scratchpad, own server port, stop only your own processes. The machine has 4 cores and 7 helpers: run only the tests you need, one at a time, and split anything over a minute. Do not run the whole-match AI test or the whole browser suite unless you own it. Match the code around you; short comments that say why. If you need something from another owner, write to them with SendMessage or work to this contract meanwhile.

## Units
New: `spearman catapult` (all races), `arbalest seraph wolf wraith` (one race each, `HOUSES[h].elite`), `stonekin crowfolk tuskrider` (allies). All come out of `addUnit` like the others. Large ones for walking: `tuskrider catapult stonekin` join `isLarge`. `extra` replaces the usual double against `strong`; `pierce` ignores armour boosts, the vow and halos; `catapult` shoots buildings and units on the ground they stood on, cannot shoot closer than `minRange`, and never picks targets that are villagers; it counts as `ram` in matchups but, unlike a ram, may hit units. Allies belong to the empire whose lodge they joined: colours of that empire, same look for all races.

## Villages and lodges
- `state.villages: [{ id, tribe, x, y }]`, four of them, 3 by 3 tiles, one in each quarter at the turned place, `tribe` an index into `TRIBES`; all three tribes appear in each match and the seed says where. `map.villages` comes from `generateMap`. Kept clear and handled like way stones (`groundRefusal`).
- A `lodge` can only stand on a village: `build { building:'lodge', x, y }` with exactly its x, y. It gets `tribe` from it. One owner at a time. While it stands finished its empire has the tribe's `boost` (added when finished, taken away when it is lost, demolished or its empire falls; several lodges add up). It cannot be moved.
- It trains `trainsAt('lodge', house, b.tribe)`, at most `ALLIES.most` alive or in training for each lodge; they take no room (`people: 0`). Allies stay when the lodge is lost.
- `train` elsewhere passes `b.tribe` too.

## Income
- `silverleaf`: worked exactly like a farm (`FARM_SLOTS`, walk on it), gives silver at `SILVERLEAF.rate`; the `silver` and `gather` boosts apply.
- `works`: at most `WORKS.most` for each empire, brings in `WORKS.goods` a second of `b.gives` (starts as `food`), changed with `postGives {buildingId, gives}`: food, wood or silver, not experience.

## Shelter
- `shelter { ids?, buildingId? }`: villagers walk to that building, or without `buildingId` each to the nearest with room; without `ids` all villagers go (the alarm). Order `{ type:'shelter', targetId }`; `job` is kept as with construction.
- On arrival the villager leaves `state.entities` and is kept whole in `building.inside` (array of units, `[]` on every building that has room, absent elsewhere). It still counts as people. Room: `SHELTER.room`, all turrets as `watchtower`; `roomIn(b)` in `economy.js` gives it.
- `emerge`-like `leave { buildingId? }`: everyone in that building, or in all of the empire's, comes out beside it with the same ids and goes back to their job.
- A keep or tower with people inside does `1 + SHELTER.arrows * inside.length` times its damage (also `perSecond`).
- When it is razed, demolished or moved they come out alive. When an empire falls they are gone too. A player's selection may hold an id that is not in `entities` for a while.
- Events: `sheltered { x, y, empire, id }`.

## Formations
- `move` and `attackMove` take an optional `formation` from `FORMATIONS` (anything unknown is `group`, which is exactly today's behaviour). `sendTo(state, units, target, type, formation)`, `attackMove(state, units, at, formation)`; Economy passes `command.formation` through in `world.js`.
- `line`: ranks across the way they march, at most 12 wide, hand-to-hand in front, shooters behind them, healers, rams and catapults last. `wedge`: a triangle pointing forward, riders and the toughest at the point. `spread`: everyone two to three tiles apart, against blasts. Each goal is a free reachable tile; where there is no room they close up. A formed group walks at the pace of its slowest until it arrives or fights (`u.pace`, dropped with the next order). No bonus or penalty in fighting.

## Turrets
`HOUSES[h].turrets` has three now. `repeater` is a plain fast shooter. `halo` shoots sparks and guards friends near it; `dread` hits everyone in range at once and weakens enemies near it; guards and weakening of several do not add up. `spore` throws a ball that leaves a cloud where it lands: an entry in `state.fires` with `cloud: true` (green gas, not fire) that hurts and slows enemies of its owner only. `state.shots` types stay as they are.

## Events for sound and effects
Existing events stay. New: `sheltered`; `allied { x, y, empire, tribe }` when a lodge is finished; `shot { x, y, empire, unit }` where `unit` is the unit or turret that shot (unit volleys may be thinned to one for each kind and tick). `hit` says `by` as today.

## Sound
`src/ui/sound.js` exports `createSound(game)` returning `{ update(), click(), isOn, setOn(bool), music, setMusic(bool), speak(units, sent) }`; it does nothing until the first press on the page (browsers demand it) and nothing at all where there is no `AudioContext`. `main.js` calls `update()` once a frame; events are read from the state every new tick through `sound.hear(events)`, which `main.js` calls after each `step`. The interface shows two switches (Sound, Music), remembers them (storage may be forbidden) and puts the sound object on `game.sound`.
Everything is synthesised with Web Audio: no files, no samples, no known tunes.

## Interface
Buttons for all new things on computers and phones: build menu (silverleaf, works, lodge at a village), nine trainees in the barracks without running off a 1280 wide window, formation choice for selected soldiers (remembered in `game.formation`, sent with move and attackMove), Shelter/Return for villagers and an alarm for all, how many are inside, what the works gives. `BUILD_MENU`, `NAMES`, `TIPS` cover all new types. `pick` returns a free village as `{ kind:'village', ...entry }` (Building art owns `pick`).

## Report
End with: what you did, what you tested with results, what you could not check, anything another owner must do. Short.

## Later wishes of the player
### Three more formations
`FORMATIONS` becomes `['group','line','wedge','spread','column','square','crescent']`. As before: no bonus or penalty, free reachable tiles, common pace, close up where there is no room.
- `column`: three abreast (two for a group mostly of large ones), long along the march; hand-to-hand first, shooters, then those who need cover, and a few hand-to-hand as rearguard. For roads and gates.
- `square`: hand-to-hand on all four sides facing outwards, shooters inside them, healers, catapults and rams in the middle.
- `crescent`: a curved front with both horns reaching forward towards the enemy; riders on the horns, foot soldiers along the curve, shooters behind its middle, those who need cover last.
### The hero uses the ability alone
- Rules: `empire.autoAbility` (boolean, starts `false` for every empire, so rivals and matches between computers stay as they are), set by the command `autoAbility { on: boolean }`. While true, the hero uses the ability at once whenever it is ready and there is real fighting with another empire around the hero: `abilityRefusal` is null, the hero is up, and an enemy fighter or shooting building is close (about 7 tiles; for Red Hour, which only helps by the sword, something hostile within about 3) and blows are being struck there. Never for deer, never for a lone villager or an unmanned building far from any fight. Checked cheaply, not every tick for everything.
- Interface: a small "Auto" switch beside the ability button, on by default for the player and remembered; sends `autoAbility` at the start of each match and at each change. Pressing the ability by hand still works. Its tip for the Humans says that Red Hour also hurts friends beside him.
