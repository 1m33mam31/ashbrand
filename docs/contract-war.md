# How the parts fit together (war step)

Adds to `docs/contract.md`, which still holds unless changed here. Design: `docs/superpowers/specs/`. This is binding for parallel work.

Aim: the player said the town is good, but **the enemies don't move**, and wants **four captains to choose from, each with a special ability**. Earlier wishes still stand: it plays like the original 2005 Age of Empires III (town, defences, army, conquest; the captain is a strong unit, not the whole game), a grim Berserk-like mood with entirely original characters and art, cool turrets, unique troops, fun, and good-looking.

## Who owns what
| Owner | Files |
|---|---|
| Rules | `src/sim/*` except `ai.js`; `test/world`, `economy`, `map`, `combat`, `sight` tests |
| Rivals | `src/sim/ai.js`, `test/ai.test.js` |
| Art | `src/ui/view.js`, `src/ui/art*.js`, `test/view.test.js` |
| Interface | `index.html`, `src/main.js`, `src/ui/hud.js`, `input.js`, `loop.js`, `style.css`, `test/loop.test.js`, `test/browser.mjs` |

Edit the repo directly, only your own files; keep them loading at all times. Read-only git only. No dependencies. `src/sim` has no `Math.random`, `Date` or DOM. Use your own named scratchpad folder and your own server port.

## State
- `createWorld(seed, house = 0)`. A **house** is 0 Ashen Company, 1 Iron Vow, 2 Red Fen, 3 Hollow Crown. `empires[0]` is always the player with the chosen house; empires 1 to 3 get the other houses in order. Colour, symbol, captain and unique troop follow `state.empires[i].house`, **never the empire index**.
- Empire adds: `house`, `alive`, `lost` (units), `kills`.
- `HOUSES` in `data.js`: `[{ name, captain, title, troop, style, ability: { name, text, ticks, wait, range } }]`.
- Units: `villager hero swordsman archer cavalry ram greatblade oathshield bloodrider hollowed`. `hero` stays the type for all captains; the house says which one.
- Unit adds: `hitAt` (tick of last strike), `hurtAt`, `facing: {x,y}`, `buffs: { redHour, vow, hunt }` (until-tick or absent), hero `abilityAt` (tick it is next ready) and `down` (collapsed), hollowed `risen`.
- Orders add: `{type:'attack',targetId}`, `{type:'attackMove',x,y}`, `{type:'hold'}`.
- Buildings add: `barracks stable forge watchtower skewer pyre bell dragon wall gate`. Sizes: barracks, stable, forge 3; watchtower and turrets 2; wall and gate 1. A watchtower being changed has `upgrade: { to, ticksLeft }`. Turrets have `hitAt` and `aim: {x,y}`.
- `state.blocked`: 0 open, 1 closed to all, `2 + empire` a gate only that empire passes.
- `state.shots: [{ id, type:'arrow'|'bolt'|'ball', empire, from, to, born, lands }]` (ticks), `state.fires: [{ x, y, radius, until, empire }]`.
- `state.sight[empire]`: `Uint8Array`, 0 never seen, 1 seen before, 2 in sight. `canSee(state, empire, entity)` from `src/sim/sight.js`. Refreshed every 5 ticks.
- `state.events`: emptied at the start of each `step`: `{ type, x, y, id?, empire, by?, unit? }` with type `hit death razed ability converted down recovered attacked eliminated victory trained`. `attacked` is limited to once per 10 s per empire and place.
- `state.winner`: `null` or an empire index. An empire is out when its keep falls: its things are removed, `alive` is false. Last one standing wins.

## New commands
`attack {ids,targetId}` · `attackMove {ids,x,y}` · `hold {ids}` · `ability {}` (the empire's captain) · `buildWall {ids,tiles:[{x,y}]}` (5 wood each, skips tiles that can't be used) · `upgradeTower {buildingId,to}` · `demolish {buildingId}` (never the keep, no refund) · `recoverHero {}` (200 silver, back at the keep). `build`, `train` and `rally` cover the rest. `whyNot(state, empire, command)` in `world.js` returns the refusal reason without acting, for buttons.

### Moving, repairing, rebuilding
- `relocate {ids,buildingId,x,y}`: keeps the entity's `id`; sets the new place, `progress` 0, `moved: true` (half build time, hp ratio kept). `ids` go to build it; empty `ids` means the nearest villagers, idle first. `canPlace(state, empire, type, x, y, ignoreId)` ignores the building being moved, so it can shift by one tile.
- `repair {ids,buildingId}`: order `{type:'repair',targetId}`; paid gradually, stops politely when the stock runs out. Builders and `gather` job memory work as with construction.
- `state.rubble: [{ id, type, empire, x, y, until }]` and `rebuild {ids,rubbleId}`. Placing anything over rubble clears it. Not left by demolishing, moving, or when an empire is eliminated.
- Interface: a selected building has Move (key M, then the placement outline), Repair and Demolish; right-clicking a damaged own building with villagers repairs; clicking own rubble offers Rebuild; `pick` returns rubble as `{ kind:'rubble', ...entry }`. Moving needs no villager selected.
- Rivals repair, and rebuild what they lost when it is safe.

## Costs and unlocks
Costs, people and matchups are in the design's tables. Until ages arrive **everything is unlocked**. Barracks: swordsman, archer, unique troop. Stable: cavalry; for Red Fen the Bloodrider is trained here instead of the barracks. Forge: ram. Its upgrades wait for step 3. Gate 30 wood.

## Rivals
`think(state, empire) -> [commands]` in `ai.js`, called by `main.js` for every living rival before each `step` (it decides for itself how often to do real work) and by tests. It uses only what that empire can see plus the four starting places, pays normal costs, and gives commands only through `step`. Any memory lives in `state.ai[empire]`, plain data, which `createWorld` creates as `{}`.

## Look
- `draw` hides never-seen land, dims seen-before land (buildings and resources remembered, units not shown), and applies the same to the minimap and `pick`. `ui.reveal` true turns fog off.
- `drawPortrait(ctx, type, empire, w, h, house)`; `drawCaptain(ctx, house, w, h)` draws the large picture for the choice screen.
- `ui.wallLine: null | [{x,y,ok}]` previews walls; `ui.ranges: Set<id>` shows a turret's reach.
- Effects come from `state.events`, passed on by `main.js` as `ui.effects: [{...event, at}]` (kept 1500 ms).

## Pace and difficulty
A match lasts 20 to 40 minutes. Rivals visibly gather, build and train from the first minute. No attack reaches the player before 4:30, the first raid is small, and a newcomer who builds a few soldiers or a tower survives it. Rivals fight each other too.

# Four races (overrides anything above that disagrees)

The player asked for **four races to pick from: humans, angels, elves, undead**, each with its own buildings, towers, defences and hero, while villagers keep the same duties and only look different, "so it's really like Age of Empires". See "Four races" in the design for every rule and number.

- A **house is a race**: 0 Humans (Ashen Company), 1 Angels (**Ember Choir**, was Iron Vow), 2 Elves (Red Fen), 3 Undead (Hollow Crown). `HOUSES[i]` adds `race`, `names` (display names of common things in that race, for example `{ keep, house, barracks, villager }`), `turrets: [type, type]`, `special` (unique building type), `wall: { cost, hp, ... }`.
- Everything common has **identical rules and costs** for all races. Only the look and display name change.
- Code types stay `oathshield` and `bloodrider`; they are shown as **Wingshield** and **Stagrider**.
- New turret types: `sunlance thorn hive soulwell`. `skewer dragon` belong to 0, `bell sunlance` to 1, `thorn hive` to 2, `pyre soulwell` to 3. `upgradeTower` refuses another race's turret.
- New building types: `masons shrine grove ossuary`, size 3, one standing or under construction per empire, refused for other races.
- New unit buffs (until-tick): `rooted`, `stung`, `slowed`, `burning`. `state.shots` types add `swarm`. Continuous beams: `state.beams: [{ type:'sun'|'soul', from:id, to:id, empire }]`, rebuilt each tick.
- The player chooses a **race**; the card shows race, hero, ability, troop, building, turrets and wall.
- The word "captain" is replaced by "hero" in what the player reads.

## Art is now two people
| Owner | Files |
|---|---|
| Art: people | `view.js`, `art.js`, `art-units.js`, `art-heroes.js`, `art-effects.js`, `art-ground.js`, `art-nature.js`, view tests. Villagers and soldiers of four races, heroes and portraits, shots, beams, abilities, fog, drawing order |
| Art: buildings | `art-buildings.js`, `art-towers.js`, `test/art-buildings.test.js`. Every building, turret, wall, gate, construction, damage and rubble in four race styles |

Buildings are drawn through one function in `art-buildings.js`: `drawBuilding(ctx, b, house, { now, tick, hurt, neighbours, still })` with the origin at the centre of the footprint on the ground, in the same local pixels as today's sprites, and `buildingHeight(type, house)` for picking and health bars. `neighbours` is a bit mask for walls (1 = x+1, 2 = y+1, 4 = x-1, 8 = y-1). `view.js` calls it, with ground shadows and earth drawn by `view.js`.
