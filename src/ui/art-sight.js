// What has never been seen is black, what was seen before is dim, and the border between them is soft and moves gently.
import { newCanvas } from './art.js';

const DARK = 255, DIM = 118;
let veil = null;

// Brings the dark up to date and returns it as a small picture, one pixel per tile.
export function sightVeil(sight, size, now) {
  if (veil?.sight !== sight || veil.size !== size) {
    const img = newCanvas(size, size);
    veil = { sight, size, img, g: img.getContext('2d'), now: -1e9, checked: -1e9, goal: new Float32Array(size * size), at: null, pixels: null, moving: true };
    veil.pixels = veil.g.createImageData(size, size);
    for (let i = 0; i < size * size; i++) veil.pixels.data.set([15, 13, 15, 0], i * 4);
  }
  const v = veil;
  if (Math.abs(now - v.checked) > 180) { // sight itself changes only a few times a second
    v.checked = now;
    const { goal } = v;
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const u = x + dx, w = y + dy;
        const s = u < 0 || w < 0 || u >= size || w >= size ? sight[i] : sight[w * size + u];
        sum += s === 2 ? 0 : s === 1 ? DIM : DARK;
      }
      goal[i] = sum / 9;
    }
    v.moving = true;
  }
  if (v.moving) {
    const k = v.at ? Math.min(1, Math.max(0, now - v.now) / 260) : 1;
    v.at ??= Float32Array.from(v.goal);
    v.moving = false;
    for (let i = 0, o = 3; i < v.at.length; i++, o += 4) {
      const gap = v.goal[i] - v.at[i];
      if (Math.abs(gap) > 1) { v.at[i] += gap * k; v.moving = true; } else v.at[i] = v.goal[i];
      v.pixels.data[o] = v.at[i];
    }
    v.g.putImageData(v.pixels, 0, 0);
  }
  v.now = now;
  return v.img;
}
