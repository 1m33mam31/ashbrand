import { BUILDINGS, UNITS } from './data.js';
import { sizeOf, tileOf } from './path.js';

export const SIGHT_EVERY = 5; // ticks

// Works out what every empire sees: 0 never seen, 1 seen before, 2 in sight.
export function updateSight(state) {
  const { size } = state.map;
  for (const sight of state.sight) for (let i = 0; i < sight.length; i++) if (sight[i] === 2) sight[i] = 1;
  for (const e of state.entities.values()) {
    if (e.kind === 'resource' || e.down) continue;
    const half = (sizeOf(e) - 1) / 2;
    const { x, y } = e.kind === 'unit' ? tileOf(e) : { x: e.x + half, y: e.y + half };
    const range = e.kind === 'unit' ? UNITS[e.type].sight : e.progress < 1 ? 2 : BUILDINGS[e.type].sight + half;
    const sight = state.sight[e.empire];
    for (let ty = Math.max(0, Math.ceil(y - range)); ty <= Math.min(size - 1, y + range); ty++) {
      const wide = Math.sqrt(range * range - (ty - y) ** 2);
      sight.fill(2, ty * size + Math.max(0, Math.ceil(x - wide)), ty * size + Math.min(size - 1, Math.floor(x + wide)) + 1);
    }
  }
  for (const b of state.entities.values())
    if (b.kind === 'building') for (const { id } of state.empires) if (b.empire !== id && inSight(state, id, b)) b.seen |= 1 << id;
}

function inSight(state, empire, entity, least = 2) {
  const { size } = state.map;
  const at = entity.kind === 'unit' ? tileOf(entity) : entity;
  const wide = sizeOf(entity);
  for (let y = at.y; y < at.y + wide; y++)
    for (let x = at.x; x < at.x + wide; x++) if (state.sight[empire][y * size + x] >= least) return true;
  return false;
}

// Units must be in sight now. Buildings and resources are remembered once seen.
export function canSee(state, empire, entity) {
  if (entity.empire === empire) return true;
  if (entity.kind !== 'unit' && entity.kind !== 'building') return inSight(state, empire, entity, 1);
  return Boolean(entity.seen & (1 << empire)) || inSight(state, empire, entity);
}
