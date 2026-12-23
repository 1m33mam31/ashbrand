# Conquest step: how the parts fit together

Binding for parallel work, over the older contracts where they disagree. `src/sim/data.js` already holds every number; its owner may tune numbers, nobody renames keys.

**The player's words, in short:** all soldiers from the barracks; wood 0.5x faster; every race has infantry, ranged (archer or mage), cavalry and a healer; take the features and base building of the 2005 Age of Empires III, but each race must have its own base structure and development; move the map with the mouse; clean, normal-looking angel and elf heroes; every start has enough trees, food and silver; the hero can kill the wandering deer for food at the start. Original names and art only.

## Owners (edit only your files; keep them loading; read-only git; no new dependencies)
| Owner | Files |
|---|---|
| Economy | `src/sim/{data,economy,progress(new),world,map,path,sight}.js`, tests `economy world map moving progress(new)` |
| War | `src/sim/{combat,ai}.js`, tests `combat ai sight`, `test/arena.js` |
| Interface | `index.html`, `src/main.js`, `src/ui/{hud,input,loop,alerts,names,races}.js`, `style.css`, tests `loop browser.mjs` |
| Art | `src/ui/{view,art,art-*}.js` except the next row, tests `view art-buildings` |
| Heroes | `src/ui/art-portraits.js`, `src/ui/art-heroes.js` |

`src/sim` stays deterministic: no `Math.random`, `Date`, DOM. Tests: plain `node --test test/<file>`; run only your own while working. The machine has 4 cores shared by five agents, so keep scripts near a minute and never run more than two processes.

## Gone and changed
- **No `stable`.** Barracks train `trainsAt('barracks', house)`: infantry, ranged, cavalry, healer, unique troop, ram. The forge trains nothing: it holds war upgrades.
- `HOUSES[h].ranged` is `archer` (0, 2) or `mage` (1, 3). New units `mage` and `healer`.
- `NEEDS`/`ageFor(type, house)`: refused with "You need the <age name> age" until `empire.age` is high enough. Refusal order: wrong place or race, then age, then limits, then money.

## State
- Empire adds `age` 0-3, `aging: null | { ticksLeft, gift }`, `boosts: {}`, `upgrades: []`, `xp`, `cards: []` (ids used), `cardsReady` (how many can be sent now), `arriving: [{ id, ticksLeft }]`, `rates: { food, wood, silver }` (market).
- `state.stones: [{ id, x, y }]` way stones, 2x2, open ground: one near each start's road, more towards the centre (8 in all, same for all four quarters). A `post` stands only exactly on a free stone; nothing else may cover one. A post has `gives: 'xp'|'food'|'wood'|'silver'`.
- `state.treasures: [{ id, x, y, gives: {food|wood|silver|xp: n}, opening: 0..1 }]`: any hero within 1.5 tiles and not moving opens it in `TREASURE.ticks`, losing `blood` hp a second (never below 1). Then it is gone.
- Forge and market have `study: null | { id, ticksLeft }`.
- `state.events` adds `age` (`by` none, `age`), `arrived`, `cardReady`, `studied`, `treasure`, `dug`.

## Commands (all through `step`; `whyNot` answers for each)
`advance {gift: 0|1}` at the keep · `sendCard {id}` · `study {buildingId, id}` · `cancelStudy {buildingId}` · `trade {sell, buy}` (one lot, needs a finished market) · `postGives {buildingId, gives}` · `gather` now also takes the hero on **deer only** (`HUNT.rate`, food comes in directly like everyone's); the hero stops when the deer is empty or attacked.

## Each race builds differently
- **Humans, `streets`:** each finished house within `STREETS.range` tiles of a barracks, market or forge makes it train or study `bonus` faster, up to `most` houses. `streetBonus(state, b)` in `economy.js`.
- **Angels, `light`:** everything but the keep, posts, walls and gates must have its middle inside the light of a finished keep or spire (their `house`, 15 people). Units of theirs in the light mend `LIGHT.mend` hp/s out of combat. `inLight(state, empire, x, y)`; `lightsOf(state, empire)` returns `[{x, y, r}]`. They spread as a chain of lit islands.
- **Elves, `growth`:** villagers plant a site and go straight back to work: it grows alone at `GROWTH.alone` villagers' work, `faster` times that with at least `trees` living trees within `range`. Helpers may still be sent. Relocating costs nothing. `treesBy(state, x, y, size)`.
- **Undead, `graves`:** each finished crypt at least `apart` tiles from every other own crypt digs up a free villager every `every` ticks if there is room (`b.dig` counts ticks). `isApart(state, empire, x, y, ignoreId)`.

## Starts
Within 16 tiles of every keep, equal for all: 2 mines, 3 berry bushes, 2 groups of 3 deer (one group seen at once, about 8 tiles from the keep), 3 woods of 16 trees. All four corners reachable. Nothing blocks the first houses.

## Interface
- **Map by mouse:** hold the right (or middle) button and drag to pull the map; a right press moved less than 5 px stays an order, and no order is given after a drag. Moving the pointer to the window edge also scrolls, only while the window has focus and never while over a panel. Arrow keys and WASD stay as they are.
- Keep panel: advance, with the two gifts and their effects. Always visible: age name, experience bar with a glowing card button that opens the race's cards. Forge and market: upgrades, trade buttons with the current rate. Post: what it gives. Locked things are shown greyed with the age they need.
- While placing: angels see the light, elves the ring of trees that would help, undead whether the crypt is far enough, humans which workplaces a house would help. Data: `ui.placeHint: null | { circles: [{x, y, r, ok}], tiles: [] }`, drawn by `view.js`.
- War orders teach the new loop: hunt with the hero, first card, first age, a post. The race card shows the race's `town` name and text.

## Art
- `mage` and `healer` in four race looks and all poses (a healer's working pose is mending; `state.beams` type `mend`, from healer to friend). Mage shots: `state.shots` type `spark`, landing with a small burst.
- `market`, `post`, way stone, treasure in the race styles; the angels' house as a lit spire. Buildings grow a little grander with their owner's age (`b` drawn with `age` in the options). Remove `stable` art.
- Every town should be told apart at a glance: soft pools of light around spires, moss and saplings round elf buildings, dug earth and headstones round crypts, cobbles between human houses within `STREETS.range`.

## Rivals
They use all of this by their race's rule: age up, send cards, study, take posts and treasures, hunt with the hero early, train healers with armies. Targets: age II about 4-6 min, III 10-13, IV 18-24. No attack on the player before 5:30, and the first ones small. A player who does nothing must not lose before 10 minutes. Matches between four rivals end within 45 minutes.
