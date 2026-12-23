# Ashbrand Step 1: Town Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable town: explore a random map, command villagers, gather, farm, build houses and train more villagers.

**Architecture:** `src/sim/` holds the rules and never touches the browser. It advances by `step(state, commands)` at 20 ticks per second. `src/ui/` draws the state and turns mouse and keyboard input into commands.

**Tech Stack:** Plain JavaScript modules, HTML canvas, Node's built-in test runner. Playwright (already installed) for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-23-ashbrand-design.md`

War, Conquest and Darkness each get their own plan once the step before has been played. Special turrets and unique troops belong to War.

## Global Constraints

- No game engine, no added libraries, no server code.
- Map is 128 by 128 tiles, random but fair.
- Start: keep, six villagers, the hero, 300 food, 300 wood, 100 silver.
- Population: keep gives 10, each house 10, maximum 80. The hero uses 0.
- Villager 100 food. House 100 wood. Farm 200 wood, up to 6 villagers.
- `src/sim/` uses no `Math.random`, `Date` or DOM: the same seed and commands give the same match.
- Every action has a button as well as a hotkey. Space pauses; orders work while paused.
- All names, art and text are original.

## Review Focus

- Clicking somewhere unreachable: units go to the nearest reachable tile and stop. (Task 2)
- A tree or mine runs out while in use: villagers move to the nearest same resource within 12 tiles, otherwise idle. (Task 3)
- Two orders in one tick that together cost too much: the first succeeds, the second is refused, nothing goes negative. (Task 4)
- Placing a building over units, resources or the map edge: refused, nothing charged. (Task 4)
- Returning to a background tab: the game does not fast-forward. (Task 5)

## Files

All under `/home/user/ashbrand/`, a new git repository.

| File | Responsibility |
|---|---|
| `package.json` | `"type": "module"`, `"test": "node --test"` |
| `src/sim/data.js` | Every cost, rate, size and time |
| `src/sim/map.js` | Seeded random numbers and map generation |
| `src/sim/path.js` | Pathfinding |
| `src/sim/world.js` | State, commands, `step` |
| `src/sim/economy.js` | Gathering, building, training |
| `src/ui/view.js` | Camera and drawing |
| `src/ui/input.js` | Selection, orders, hotkeys |
| `src/ui/hud.js` | Resource bar, action buttons, minimap |
| `src/main.js`, `index.html` | Loop and page |
| `test/*.test.js` | One per sim file, plus `browser.mjs` |

---

### Task 1: Fair random map

**Files:** Create `package.json`, `src/sim/data.js`, `src/sim/map.js`, `test/map.test.js`

**Interfaces:**
- Produces: `makeRng(seed: number) -> () => number` in [0,1)
- Produces: `generateMap(seed) -> { size: 128, blocked: Uint8Array, starts: [{x,y} x4], resources: [{type,x,y,amount}] }`; tile index is `y*size+x`; `type` is `'tree'|'berries'|'deer'|'mine'`
- Produces in `data.js`: `TICKS=20`, `RESOURCES`, `UNITS`, `BUILDINGS`

`RESOURCES` (gives, amount, gathered per villager per second): tree wood 300, 0.5; berries food 1000, 0.67; deer food 400, 0.84; mine silver 2000, 0.6; farm food endless, 0.5. Deer stand still in this step.

- [ ] **Step 1: Write failing tests**, each over seeds 1 to 20:
  - `same seed gives the same map`: `deepEqual(generateMap(s), generateMap(s))`
  - `starts are fair`: within 16 tiles, every start has exactly 30 trees, 2 berries, 3 deer and 1 mine
  - `starts are connected`: a flood fill over unblocked tiles from start 0 reaches all starts
  - `starts have room`: no blocked tile or resource within 6 tiles of a start
- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Build one quarter's terrain and resources, then rotate it into the other three. If starts are not connected, clear a straight 3-wide path to the centre.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** `git init`, copy this plan and the spec into `docs/superpowers/`, commit "add fair random map".

### Task 2: World and movement

**Files:** Create `src/sim/path.js`, `src/sim/world.js`, `test/world.test.js`

**Interfaces:**
- Consumes: `generateMap`, `data.js`
- Produces: `findPath(blocked, size, from, to) -> [{x,y}]`; eight directions, no cutting corners, ends at the reachable tile nearest `to`
- Produces: `createWorld(seed) -> state` with `{ tick, map, blocked, empires, entities: Map, nextId }`
- Empire: `{ id, food, wood, silver, popUsed, popCap }`
- Entity: `{ id, kind: 'unit'|'building'|'resource', type, empire, x, y, hp, order }`; `order` is `null` or `{ type, ... }`
- Produces: `step(state, commands) -> [{ command, reason }]` listing refused commands
- Command: `{ type: 'move', empire, ids, x, y }`

`state.blocked` combines terrain, resources and buildings except farms. Villagers move 4 tiles per second, the hero 4.5. Units may overlap while moving; a group is given separate destination tiles.

- [ ] **Step 1: Write failing tests:**
  - `start matches the design`: four empires, each 300/300/100, one keep, six villagers, one hero, `popUsed` 6, `popCap` 10
  - `a unit arrives`: villager ordered 8 tiles across open ground is there after 45 ticks, `order === null`
  - `paths avoid walls`: with a blocked line between, no path tile is blocked
  - `unreachable goes nearest`: target enclosed by blocked tiles; unit stops beside the enclosure with `order === null`
  - `groups spread out`: six villagers ordered to one tile end on six different tiles
  - `cannot command others`: empire 0 moving empire 1's unit is refused and the unit stays still
  - `bad input is refused`: unknown id, NaN and off-map coordinates each return a reason without throwing
- [ ] **Step 2:** Run `npm test`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** with A* and a binary heap.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit "add world and movement".

### Task 3: Gathering

**Files:** Create `src/sim/economy.js`, `test/economy.test.js`; modify `src/sim/world.js`

**Interfaces:**
- Produces: command `{ type: 'gather', empire, ids, targetId }`
- Produces: `updateEconomy(state)`, called once per `step`

Villagers gather from an adjacent tile, or standing on a farm. Income goes straight to the empire, with no carrying back.

- [ ] **Step 1: Write failing tests:**
  - `gathering pays directly`: villager beside a tree for 200 ticks gives +5 wood (tolerance 0.01) and the tree loses 5
  - `empty tree, next tree`: tree with 1 wood left is removed, its tile unblocks, the villager works another tree within 12 tiles
  - `nothing nearby means idle`: no other tree within 12 tiles, `order === null`
  - `never over-collects`: six villagers on a node with 1 left gain exactly 1 in total
  - `only villagers gather`: the hero is refused
- [ ] **Step 2:** Run `npm test`. Expected: new tests FAIL.
- [ ] **Step 3: Implement `updateEconomy`.**
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit "add gathering".

### Task 4: Building and training

**Files:** Modify `src/sim/data.js`, `src/sim/economy.js`, `src/sim/world.js`, `test/economy.test.js`

**Interfaces:**
- Produces: `canPlace(state, empire, building, x, y) -> null | reason`, also used by the interface; `x,y` is the top-left tile
- Produces: commands `{ type: 'build', empire, ids, building, x, y }`, `{ type: 'train', empire, buildingId, unit }`, `{ type: 'cancelTrain', empire, buildingId }`
- Building entities gain `progress` (0 to 1) and `queue: [{ unit, ticksLeft }]`

Sizes: keep 4x4, house 2x2, farm 3x3. One villager builds a house in 10 seconds and a farm in 20; each extra builder adds half a villager's speed. A villager trains in 17 seconds (was 25; playtesting showed the opening dragged); the queue holds 5. Payment is taken when the order is accepted.

- [ ] **Step 1: Write failing tests:**
  - `house raises the limit only when finished`: `popCap` 10 during building, 20 after, 100 wood spent
  - `limit stops at 80`: ten houses give 80
  - `bad placement is free`: on another empire's unit, resource, building, blocked tile or edge, refused with wood unchanged
  - `two orders, money for one`: with 100 wood, two house orders in one tick leave one house and 0 wood
  - `training`: 100 food spent, villager appears beside the keep after 340 ticks, `popUsed` 7
  - `full population waits`: at 10 of 10, a finished villager waits and appears once a house completes
  - `cancel refunds`: `cancelTrain` returns 100 food for the last item
  - `farm holds six`: the seventh villager is refused; the farm still produces after 6000 ticks
  - `farm builders start farming`: up to six get a gather order on completion
- [ ] **Step 2:** Run `npm test`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit "add building and training".

### Task 5: See the world

**Files:** Create `index.html`, `src/main.js`, `src/ui/view.js`, `test/view.test.js`

**Interfaces:**
- Produces: `toScreen(cam, x, y) -> {x,y}`, `toTile(cam, sx, sy) -> {x,y}`; `cam` is `{ x, y, zoom }`, tiles are drawn as 64x32 diamonds
- Produces: `draw(ctx, state, cam, ui)`; `ui` is `{ selected: Set, ghost, dragBox }`
- Produces: `ticksToRun(elapsedMs, carryMs) -> { ticks, carryMs }`, at most 5 ticks

Ash-grey ground, dead trees and ruins, blood red as the only strong colour. Each empire has a banner symbol as well as a colour. Draw only what is on screen, back to front.

- [ ] **Step 1: Write failing tests:**
  - `screen and tile agree`: `toTile(toScreen(p))` is `p` within 0.001 at zoom 0.5, 1 and 2
  - `no fast-forward`: `ticksToRun(60000, 0)` gives 5 ticks and 0 carry
- [ ] **Step 2:** Run `npm test`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Expose `window.game = { state, cam }` for the browser check.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. Serve with `python3 -m http.server`, take a screenshot and check that keep, villagers, hero and resources are easy to tell apart.
- [ ] **Step 5:** Commit "draw the world".

### Task 6: Play it

**Files:** Create `src/ui/input.js`, `src/ui/hud.js`, `test/browser.mjs`; modify `src/main.js`, `index.html`

**Interfaces:**
- Consumes: all commands, `canPlace`, `toTile`, `draw`
- Produces: `attachInput(canvas, game)`, `renderHud(root, game)`; both add to `game.pending`, which the loop passes to `step`

Controls: click or drag selects; right-click moves, gathers or helps build; screen edge, arrow keys and minimap move the view; wheel zooms; Ctrl+1 to 9 saves a group and 1 to 9 recalls it; H house, F farm, V train villager, `.` next idle villager, Escape cancels, Space pauses. Buttons are real `<button>` elements showing cost and hotkey. Refused orders show their reason for 3 seconds in an `aria-live` line. The placement outline is red where `canPlace` refuses. While paused, orders are accepted and run on resume.

- [ ] **Step 1: Write the failing browser check** `test/browser.mjs`. With real mouse and keyboard input it selects a villager, right-clicks a tree and sees wood rise; builds a house and sees the limit reach 20; trains a villager; pauses and sees `tick` stop; and expects no console errors.
- [ ] **Step 2:** Run `node test/browser.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `npm test && node test/browser.mjs`. Expected: PASS. Look at screenshots at 1280x720 and 1920x1080.
- [ ] **Step 5:** Commit "make the town playable", then publish it as a private page and hand over the link to play.
