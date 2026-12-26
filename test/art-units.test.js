import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUSES, UNITS } from '../src/sim/data.js';

// A context that accepts anything, counts what is drawn and remembers whether numbers were sound.
let bad = 0, drawn = 0;
function stub() {
  const own = {
    globalAlpha: 1, lineWidth: 1, filter: 'none',
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(own, {
    get: (t, k) => t[k] ?? ((...a) => { if (k === 'fill' || k === 'stroke') drawn++; if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad++; }),
    set: (t, k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) bad++; t[k] = v; return true; },
  });
}
globalThis.document = { createElement: () => { const g = stub(); return { width: 1, height: 1, getContext: () => g }; } };
const { ANIMS, STRIDE, bust, unitSprite } = await import('../src/ui/art-units.js');

test('every unit draws something for each race that has it, in every pose and view', () => {
  for (const type of Object.keys(UNITS)) for (const house of [0, 1, 2, 3]) {
    const owner = HOUSES.findIndex((h) => h.troop === type || h.elite === type);
    if (owner >= 0 && owner !== house) continue;
    assert.ok(STRIDE[type], `${type} has no stride`);
    const anims = type === 'villager' ? Object.keys(ANIMS) : ['idle', 'walk', 'strike', 'mend', 'down'];
    for (const view of ['front', 'back']) for (const anim of anims) for (let frame = 0; frame < ANIMS[anim].frames; frame++) {
      bad = drawn = 0;
      unitSprite(type, house, 1, view, anim, frame);
      assert.ok(drawn > 20, `${type} of race ${house} drew nothing: ${view} ${anim} ${frame}`);
      assert.equal(bad, 0, `${type} of race ${house} used a number that is not finite: ${view} ${anim} ${frame}`);
    }
    if (type === 'hero') continue; // that portrait needs a browser's Path2D
    bust(stub(), type, house);
    assert.equal(bad, 0, `${type} of race ${house}: portrait`);
  }
});
