import { TICKS } from '../sim/data.js';

export const TICK_MS = 1000 / TICKS;
const MAX_TICKS = 5;

// Time beyond five ticks is dropped, so coming back to a background tab never fast-forwards.
export function ticksToRun(elapsedMs, carryMs) {
  const total = elapsedMs + carryMs;
  const ticks = Math.floor(total / TICK_MS);
  return ticks >= MAX_TICKS ? { ticks: MAX_TICKS, carryMs: 0 } : { ticks, carryMs: total - ticks * TICK_MS };
}
