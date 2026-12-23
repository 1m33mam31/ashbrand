# How the parts fit together (town step)

Binding for everyone working in parallel. The plan is `docs/superpowers/plans/2026-12-23-ashbrand-1-town.md`, the design is in `docs/superpowers/specs/`. Where this file adds to the plan, this file wins.

Aim: it must be **fun and good-looking**, in the spirit of the original 2005 Age of Empires III, in a grim Berserk-like world. All art, names and text are original.

## Working together
- Edit only the files you own. If you need something elsewhere, say so in your report.
- Do not run git commands that change anything. The coordinator commits.
- No dependencies, no build step, plain ES modules. Keep code small and readable; comment only the why.
- Temporary files go in your own folder under the scratchpad, never in the repo.

## Coordinates
- A tile's centre is at its whole-number coordinate. A unit's `x,y` are fractions in the same space.
- A building's `x,y` is its top-left tile; it covers `x..x+size-1`, `y..y+size-1`.
- Screen: `sx = ((x-y) - (cam.x-cam.y)) * 32 * zoom + cam.w/2`, `sy = ((x+y) - (cam.x+cam.y)) * 16 * zoom + cam.h/2`.

## State
`createWorld(seed)` returns `{ tick, map, blocked: Uint8Array, empires, entities: Map<id, entity>, nextId }`.
- Empire: `{ id, food, wood, silver, popUsed, popCap }` (stocks may be fractions). Empire 0 is the player.
- Unit: `{ id, kind:'unit', type:'villager'|'hero', empire, x, y, hp, order, path }`
- Building: `{ id, kind:'building', type, empire, x, y, hp, progress, queue:[{unit,ticksLeft}], rally: null|{x,y,targetId?} }`, finished when `progress >= 1`
- Resource: `{ id, kind:'resource', type, x, y, amount }`
- `order`: `null` | `{type:'move',x,y}` | `{type:'gather',targetId}` | `{type:'construct',targetId}`
- `path`: remaining tiles `[{x,y}]`. A villager with a gather or construct order and an empty path is working.
- `entity.empire` is an index into `state.empires`. Keep is centred on the start: its `x,y` is `start.x-2, start.y-2`.

## Commands (all carry `empire`)
`move {ids,x,y}` · `gather {ids,targetId}` · `build {ids,building,x,y}` · `construct {ids,targetId}` (help an unfinished building) · `train {buildingId,unit}` · `cancelTrain {buildingId}` · `rally {buildingId,x,y,targetId?}` · `stop {ids}`

`step(state, commands)` returns `[{command, reason}]`. Reasons are short, plain, player-facing sentences, e.g. "Not enough wood".
`canPlace(state, empire, building, x, y)` returns `null` or a reason; exported from `src/sim/economy.js`. It covers footprint only, not money.

## Interface state, created in `src/main.js`
`game = { state, cam:{x,y,zoom,w,h}, pending:[commands], paused, ui, setZoom?, newMap(seed?) }`
`ui = { selected:Set<id>, hover:id|null, ghost:null|{building,x,y,reason}, dragBox:null|{x0,y0,x1,y1}, marks:[{x,y,type,at}], prev:Map<id,{x,y}>, alpha:0..1, now:ms, floats:[{x,y,text,at}] }`
- `prev` holds unit positions before the last tick; draw at `prev + (current - prev) * alpha`.
- `marks` are order confirmations (`move`, `gather`, `build`, `rally`), `at` is `ui.now` when made; they fade in 600 ms.

## Exports from `src/ui/view.js`
`toScreen(cam,x,y)`, `toTile(cam,sx,sy)` (fractional), `draw(ctx, state, cam, ui)`, `drawMinimap(ctx, state, cam, w, h)`, `minimapToTile(mx,my,w,h)`, `pick(state, cam, sx, sy, ui) -> entity|null` (units first, then front-most; must match what is drawn, including tall buildings and trees), `drawPortrait(ctx, type, empire, w, h)`, `EMPIRES:[{name,colour,symbol}]`.

Empires: 0 Ashen Company (bone, sword), 1 Iron Vow (steel blue, tower), 2 Red Fen (red, fang), 3 Hollow Crown (dull violet, crown). Blood red is otherwise reserved for selection, warnings and the accent.
