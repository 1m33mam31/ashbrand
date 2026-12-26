import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/sim/world.js';
import { BUILDINGS, UNITS } from '../src/sim/data.js';
import { createSound, kinds, wave } from '../src/ui/sound.js';

// An AudioContext that only counts. Its clock moves when the test says so.
class Param { value = 0; orders = 0; }
for (const f of ['setValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime']) Param.prototype[f] = function (v) { assert.ok(Number.isFinite(v)); this.orders++; };
class FakeContext {
  static all = [];
  state = 'suspended'; currentTime = 0; sampleRate = 8000; destination = {}; sources = []; gains = [];
  constructor() { FakeContext.all.push(this); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  node(params) { return { ...Object.fromEntries(params.map((p) => [p, new Param()])), to: [], connect(to) { assert.ok(to); this.to.push(to); }, disconnect() { this.to = []; } }; }
  createGain() { const g = this.node(['gain']); this.gains.push(g); return g; }
  createStereoPanner() { return this.node(['pan']); }
  createBiquadFilter() { return this.node(['frequency', 'Q']); }
  createDynamicsCompressor() { return this.node(['threshold', 'knee', 'ratio', 'attack', 'release']); }
  createConvolver() { return this.node([]); }
  createBuffer(channels, length, rate) { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { duration: length / rate, getChannelData: (c) => data[c] }; }
  timed(node) {
    this.sources.push(Object.assign(node, { start: (at = 0) => { node.from = at; }, stop: (at) => { node.until = at; } }));
    return node;
  }
  createOscillator() { return this.timed(this.node(['frequency', 'detune'])); }
  createBufferSource() { return this.timed(this.node(['playbackRate'])); }
  pass(seconds) {
    this.currentTime += seconds;
    for (const s of this.sources) if ((s.until ?? s.from + (s.buffer?.duration ?? Infinity) / (s.playbackRate?.value || 1)) <= this.currentTime) { s.ended = true; s.onended?.(); }
    this.sources = this.sources.filter((s) => !s.ended);
  }
  get effects() { return this.sources.filter((s) => s.buffer); }
}

function setUp({ pressed = true, music = false } = {}) {
  const page = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, { document: page, AudioContext: FakeContext });
  FakeContext.all.length = 0;
  const state = createWorld(5, 0);
  const keep = [...state.entities.values()].find((e) => e.type === 'keep' && e.empire === 0);
  const game = { state, paused: false, ui: {}, cam: { x: keep.x + 1.5, y: keep.y + 1.5, zoom: 1, w: 1280, h: 720 } };
  const sound = createSound(game);
  sound.setMusic(music);
  if (pressed) page.dispatchEvent(new Event('pointerdown'));
  const ctx = FakeContext.all[0];
  const at = { x: keep.x + 1.5, y: keep.y + 1.5, id: keep.id };
  // Work around the town would mix with what is tested.
  for (const e of [...state.entities.values()]) if (e.kind === 'unit') state.entities.delete(e.id);
  if (ctx) sound.update();
  return { page, state, game, sound, ctx, at };
}
const TYPES = ['hit', 'death', 'razed', 'ability', 'converted', 'down', 'recovered', 'attacked', 'eliminated', 'victory', 'trained', 'age', 'cardReady', 'arrived',
  'studied', 'treasure', 'dug', 'sheltered', 'allied', 'shot', 'something new'];
const EVERYONE = [...Object.keys(UNITS), ...Object.keys(BUILDINGS), undefined];

test('every buffer is clean: no overshoot, no broken numbers, silent at both ends', () => {
  for (const kind of kinds) {
    const data = wave(kind);
    let peak = 0;
    for (const y of data) { if (!(Math.abs(y) <= 1.0001)) assert.fail(`${kind}: ${y}`); peak = Math.max(peak, Math.abs(y)); }
    assert.ok(peak > 0.2, `${kind} is nearly silent`);
    assert.ok(Math.abs(data[0]) < 0.01 && data.subarray(-100).every((y) => Math.abs(y) < 0.01), `${kind} clicks`);
  }
});

test('without audio, or before the first press, nothing happens', () => {
  const { sound, state } = setUp({ pressed: false });
  sound.hear([{ type: 'victory', x: 1, y: 1, empire: 0 }]);
  sound.update();
  sound.click();
  assert.equal(FakeContext.all.length, 0);
  delete globalThis.AudioContext;
  delete globalThis.document;
  const none = createSound({ state });
  none.hear([{ type: 'hit' }]);
  none.update();
  none.click();
  none.setOn(false);
  assert.equal(none.isOn, false);
});

test('every event from anybody is taken without harm', () => {
  const { sound, ctx, at } = setUp({ music: true });
  for (const type of TYPES) for (const unit of EVERYONE) for (const empire of [0, 1]) {
    sound.hear([{ type, unit, empire, by: 1 - empire, ...at }, { type, unit, empire, x: -5, y: 900 }]);
    ctx.pass(0.3);
    sound.update();
  }
  assert.equal(ctx.state, 'running'); // a fault would have closed it
});

test('each kind of event is heard', () => {
  for (const type of ['hit', 'death', 'razed', 'ability', 'attacked', 'eliminated', 'victory', 'trained', 'age', 'treasure', 'sheltered', 'allied', 'shot']) {
    const { sound, ctx, at } = setUp();
    sound.hear([{ type, empire: 0, unit: 'archer', by: 1, ...at }]);
    assert.equal(ctx.effects.length, 1, type);
  }
});

test('a crowd is thinned out and its nodes are cleaned up', () => {
  const { sound, ctx, at, state } = setUp();
  let most = 0;
  for (let i = 0; i < 200; i++) {
    state.tick++;
    sound.hear(Array.from({ length: 300 }, (_, n) => ({ type: ['hit', 'shot', 'death', 'razed'][n % 4], unit: EVERYONE[n % 40], empire: n % 2, by: 1, ...at })));
    sound.update();
    most = Math.max(most, ctx.effects.length);
    ctx.pass(0.05);
  }
  assert.ok(most > 5 && most <= 22, `${most} at once`);
  ctx.pass(10);
  assert.equal(ctx.effects.length, 0);
});

test('only what is near and in sight is heard, and to its side', () => {
  const { sound, ctx, at, state, game } = setUp();
  const loudness = (dx, dy) => {
    ctx.pass(10);
    const { length } = ctx.gains;
    sound.hear([{ type: 'death', empire: 0, unit: 'archer', x: at.x + dx, y: at.y + dy }]);
    return ctx.gains.length > length ? ctx.gains.at(-1).gain.value : 0;
  };
  assert.ok(loudness(0, 0) > loudness(12, -12) * 1.2);
  assert.equal(loudness(40, 0), 0);
  game.cam.zoom = 0.4;
  assert.ok(loudness(0, 0) < 0.36 * 0.8);
  game.cam.zoom = 1;
  state.sight[0].fill(1);
  ctx.pass(10);
  sound.hear([{ type: 'death', empire: 1, unit: 'archer', x: at.x + 6, y: at.y }]);
  assert.equal(ctx.effects.length, 0);
  sound.hear([{ type: 'attacked', empire: 0, x: 1, y: 1 }]); // the horn is heard everywhere
  assert.equal(ctx.effects.length, 1);
});

test('off is silent, hidden is silent, and pause leaves only the music', () => {
  const { sound, ctx, at, page, game } = setUp();
  const fight = () => sound.hear([{ type: 'death', empire: 0, ...at }]);
  sound.setOn(false);
  fight();
  sound.click();
  assert.equal(ctx.effects.length, 0);
  assert.deepEqual([sound.isOn, sound.music], [false, false]);
  sound.setOn(true);
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(ctx.state, 'suspended');
  fight();
  assert.equal(ctx.effects.length, 0);
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(ctx.state, 'running');
  sound.setMusic(true);
  game.paused = true;
  for (let i = 0; i < 400; i++) { sound.update(); ctx.pass(0.1); }
  assert.ok(ctx.sources.length > 3, 'the music has stopped');
  sound.setMusic(false);
  for (let i = 0; i < 60; i++) { sound.update(); ctx.pass(1); }
  assert.equal(ctx.sources.length, 0);
});

test('an hour of music leaves nothing behind', () => {
  const { sound, ctx } = setUp({ music: true });
  let most = 0;
  for (let i = 0; i < 18000; i++) { sound.update(); ctx.pass(0.2); most = Math.max(most, ctx.sources.length); }
  assert.ok(most < 60, `${most} at once`);
});

test('villagers at work are heard, and a real match runs with it', () => {
  const { sound, ctx, state, at } = setUp();
  const tree = [...state.entities.values()].find((e) => e.type === 'tree');
  state.entities.set(9999, { id: 9999, kind: 'unit', type: 'villager', empire: 0, x: at.x, y: at.y + 3, path: [], order: { type: 'gather', targetId: tree.id } });
  state.tick += 5;
  sound.update();
  assert.equal(ctx.effects.length, 1);
  state.entities.delete(9999);
  for (let i = 0; i < 100; i++) { step(state, []); sound.hear(state.events); sound.update(); ctx.pass(0.05); }
  assert.equal(ctx.state, 'running');
});
