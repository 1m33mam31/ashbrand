import { UNITS, BUILDINGS, RESOURCES, FARM_SLOTS, HERO_AURA, MAX_POP, TICKS } from '../sim/data.js';
import { drawMinimap, minimapToTile, drawPortrait, EMPIRES } from './view.js';
import {
  ME, ICONS, selection, villagers, idleVillagers, myKeep, whyNot, select, centreOn, giveOrder,
  startPlacing, train, cancelTrain, stop, nextIdle, togglePause,
} from './input.js';

const NAMES = {
  villager: ['Villager', 'Villagers'], hero: ['Captain', 'Captains'],
  keep: ['Keep', 'Keeps'], house: ['House', 'Houses'], farm: ['Farm', 'Farms'],
  tree: ['Dead wood'], berries: ['Bramble berries'], deer: ['Deer'], mine: ['Silver vein'],
};
const PEOPLE_GOAL = 30, FARM_GOAL = 3, SILVER_GOAL = 200;
// Best first. A rank is earned by finishing the first orders in under this many seconds.
export const RANKS = [
  { name: 'Lord of Embers', under: 5.75 * 60 },
  { name: 'Hearthwarden', under: 7 * 60 },
  { name: 'Ash Pilgrim', under: Infinity },
];
const BEST_KEY = 'ashbrand.best';

const working = (game, v) => {
  const target = v.order?.type === 'gather' && game.state.entities.get(v.order.targetId);
  if (!target) return null;
  return target.kind === 'resource' ? RESOURCES[target.type].gives : 'food';
};
const built = (game, type) => [...game.state.entities.values()]
  .filter((e) => e.empire === ME && e.type === type && e.progress >= 1).length;
const people = (game) => game.state.empires[ME].popUsed;

const GOALS = [
  { text: 'Send villagers to gather food', now: (g) => +villagers(g).some((v) => working(g, v) === 'food'), of: 1 },
  { text: 'Build a house', now: (g) => built(g, 'house'), of: 1 },
  { text: 'Train until you have 10 people', now: people, of: 10 },
  { text: 'Plough a farm', now: (g) => built(g, 'farm'), of: 1 },
  { text: `Mine ${SILVER_GOAL} silver`, now: (g) => Math.floor(g.goals.silver + 1e-6), of: SILVER_GOAL },
  { text: 'Reach 20 people', now: people, of: 20 },
  { text: `Reach ${PEOPLE_GOAL} people with ${FARM_GOAL} farms`, now: people, of: PEOPLE_GOAL, also: (g) => built(g, 'farm') >= FARM_GOAL },
];

export const clock = (ticks) => {
  const s = Math.floor(ticks / TICKS);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// The host may forbid storage; the best time then lasts only as long as the page.
let best = Infinity;
function saveBest(ticks) {
  try { best = Math.min(best, Number(localStorage.getItem(BEST_KEY)) || Infinity); } catch { /* not allowed here */ }
  best = Math.min(best, ticks);
  try { localStorage.setItem(BEST_KEY, best); } catch { /* not allowed here */ }
  return best;
}

const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const setText = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };

function sharpContext(canvas, w, h) {
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  return ctx;
}

function describe(game, e) {
  if (e.kind === 'resource') return `${Math.ceil(e.amount)} ${RESOURCES[e.type].gives} left`;
  if (e.empire !== ME) return `Belongs to the ${EMPIRES[e.empire].name}`;
  if (e.kind === 'unit') {
    if (e.type === 'hero') return `Villagers near the Captain work ${Math.round(HERO_AURA.bonus * 100)}% faster`;
    const gives = working(game, e);
    if (gives) return `${e.path.length ? 'Going to gather' : 'Gathering'} ${gives}`;
    const { order } = e;
    if (order?.type === 'construct') return e.path.length ? 'Going to build' : 'Building';
    if (order) return 'Walking';
    return 'Idle. Right-click something to gather.';
  }
  if (e.progress < 1) return `${Math.floor(e.progress * 100)}% built`;
  if (e.type === 'farm') {
    const hands = villagers(game).filter((v) => v.order?.targetId === e.id).length;
    return `${hands} of ${FARM_SLOTS} villagers working here`;
  }
  const { popUsed, popCap } = game.state.empires[ME];
  if (e.type === 'keep' && e.queue.length && popUsed >= popCap) return popCap < MAX_POP ? 'No room. Build a house first.' : 'Your town is full';
  if (e.type === 'keep') return e.rally ? 'New villagers go to the rally point' : 'Right-click the land to set a rally point';
  return `Shelters ${BUILDINGS[e.type].housing} people`;
}

export function renderHud(root, game) {
  const $ = (q) => root.querySelector(q);
  const $$ = (q) => [...root.querySelectorAll(q)];
  const startDialog = document.getElementById('start');
  const confirmDialog = document.getElementById('confirm');

  for (const el of $$('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  // Mouse clicks must not focus a button, or Space would press it again. Tab still focuses them.
  root.addEventListener('mousedown', (e) => { if (e.target.closest('button, summary')) e.preventDefault(); });
  // That also stops the click from giving a framed page the keyboard, so take it here.
  root.addEventListener('pointerdown', () => window.focus());

  // ---- buttons ----
  const acts = {
    house: () => startPlacing(game, 'house'),
    farm: () => startPlacing(game, 'farm'),
    villager: () => train(game),
    stop: () => stop(game),
  };
  const actButtons = $$('[data-act]');
  for (const button of actButtons) {
    const type = button.dataset.act;
    button.addEventListener('click', acts[type]);
    const cost = (BUILDINGS[type] ?? UNITS[type])?.cost;
    if (!cost) continue;
    button.querySelector('em').innerHTML = Object.entries(cost)
      .map(([name, n]) => `${icon(name)}${n}<span class="sr"> ${name}</span>`).join(' ');
    drawPortrait(sharpContext(button.querySelector('canvas'), 54, 42), type, ME, 54, 42);
  }
  $('#idle').addEventListener('click', () => nextIdle(game));
  $('#pause').addEventListener('click', () => togglePause(game));
  $('#cancel-train').addEventListener('click', () => cancelTrain(game));
  $('#controls').addEventListener('click', () => startDialog.showModal());
  $('#keep-playing').addEventListener('click', () => {
    game.goals.dismissed = true;
  });
  for (const b of $$('.new-land')) b.addEventListener('click', () => confirmDialog.showModal());
  for (const b of confirmDialog.querySelectorAll('button')) {
    b.addEventListener('click', () => {
      confirmDialog.close();
      if (b.value !== 'yes') return;
      game.newMap();
      $('#goals').open = true;
    });
  }
  startDialog.querySelector('button').addEventListener('click', () => startDialog.close());
  startDialog.addEventListener('close', () => {
    if (!game.started) game.paused = false;
    game.started = true;
    setText(startDialog.querySelector('button'), 'Back to the land');
  });
  startDialog.showModal();

  // ---- minimap ----
  const MAP_W = 248, MAP_H = 124;
  const minimap = $('#minimap');
  const mapCtx = sharpContext(minimap, MAP_W, MAP_H);
  const tileAt = (e) => {
    const box = minimap.getBoundingClientRect();
    return minimapToTile(e.clientX - box.left, e.clientY - box.top, MAP_W, MAP_H);
  };
  minimap.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return giveOrder(game, null, tileAt(e));
    if (e.button !== 0) return;
    minimap.setPointerCapture(e.pointerId);
    centreOn(game, tileAt(e));
  });
  minimap.addEventListener('pointermove', (e) => {
    if (minimap.hasPointerCapture(e.pointerId)) centreOn(game, tileAt(e));
  });

  // ---- messages ----
  const message = $('#message');
  let messageTimer;
  game.say = (text, tone = 'refusal') => {
    message.className = tone;
    message.textContent = '';
    // Emptied first, so a repeated reason is read out and animated again.
    requestAnimationFrame(() => { message.textContent = text; });
    if (tone === 'idle') {
      $('#idle').classList.remove('pulse');
      void $('#idle').offsetWidth; // restarts the pulse
      $('#idle').classList.add('pulse');
    }
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => { message.textContent = ''; }, 3000);
    if (tone !== 'refusal') return;
    for (const li of $$('[data-stock]')) {
      if (text !== `Not enough ${li.dataset.stock}`) continue;
      li.classList.remove('short');
      void li.offsetWidth; // restarts the flash
      li.classList.add('short');
      setTimeout(() => li.classList.remove('short'), 900);
    }
  };

  // ---- first orders ----
  const goalList = $('#goals ol');
  goalList.innerHTML = GOALS.map((g) => `<li><span>${g.text}</span> <small></small></li>`).join('');
  const goalItems = [...goalList.children];

  function updateGoals() {
    const { goals } = game;
    GOALS.forEach((goal, i) => {
      const count = goal.now(game);
      if (!goals.done.has(i) && count >= goal.of && (!goal.also || goal.also(game))) goals.done.add(i);
      const done = goals.done.has(i);
      goalItems[i].classList.toggle('done', done);
      const farms = goal.also ? `, ${Math.min(built(game, 'farm'), FARM_GOAL)}/${FARM_GOAL}` : '';
      setText(goalItems[i].lastElementChild, done ? 'done' : goal.of > 1 ? `${Math.min(count, goal.of)}/${goal.of}${farms}` : '');
    });
    setText($('#goals summary small'), `${goals.done.size} of ${GOALS.length}`);
    if (goals.done.size === GOALS.length && goals.finishedAt === null) {
      goals.finishedAt = game.state.tick;
      $('#goals').open = false;
      const record = saveBest(goals.finishedAt);
      const rank = RANKS.findIndex((r) => goals.finishedAt < r.under * TICKS);
      const better = RANKS[rank - 1];
      setText($('#victory .rank'), RANKS[rank].name);
      setText($('#victory .time'), `Finished in ${clock(goals.finishedAt)}. ${record === goals.finishedAt ? 'Your best time.' : `Your best is ${clock(record)}.`}`);
      setText($('#victory .next'), better ? `Finish under ${clock(better.under * TICKS)} to be named ${better.name}.` : 'No higher name is given in this land.');
    }
    $('#victory').hidden = goals.finishedAt === null || goals.dismissed;
  }

  // ---- selection card ----
  const portrait = $('#portrait');
  const facts = $('.facts');
  const meter = facts.querySelector('.meter');
  const queue = facts.querySelector('.queue');
  const kinds = facts.querySelector('.kinds');
  const trainCount = $('[data-act=villager] .count');
  let shownPortrait = null;
  let shownKinds = null;

  function showPortrait(type, empire) {
    const key = `${type} ${empire}`;
    if (key === shownPortrait) return;
    shownPortrait = key;
    const ctx = sharpContext(portrait, 88, 100);
    if (type) drawPortrait(ctx, type, empire, 88, 100);
  }

  function showMeter(share) {
    meter.hidden = share === null;
    if (share !== null) meter.firstElementChild.style.transform = `scaleX(${share.toFixed(3)})`;
  }

  function updateCard() {
    const chosen = selection(game);
    const [first] = chosen;
    const single = chosen.length === 1 ? first : null;
    showPortrait(first?.type ?? 'keep', first ? first.empire ?? ME : ME);
    portrait.classList.toggle('faded', !first);

    setText(facts.querySelector('h2'), single ? NAMES[single.type][0] : first ? `${chosen.length} selected` : EMPIRES[ME].name);
    setText(facts.querySelector('p'), single ? describe(game, single) : first ? '' : 'Click someone, or drag a box around several.');

    const keep = myKeep(game);
    const planned = game.pending.reduce((n, c) => n + (c.type === 'train') - (c.type === 'cancelTrain'), 0);
    const waiting = keep ? Math.max(0, keep.queue.length + planned) : 0;
    const next = keep?.queue[0];
    const trained = next ? 1 - next.ticksLeft / UNITS[next.unit].trainTicks : 0;
    const keepChosen = single !== null && single === keep;
    queue.hidden = !keepChosen || !waiting;
    const pips = queue.firstElementChild;
    while (pips.children.length < waiting) pips.insertAdjacentHTML('beforeend', `<li>${icon('people')}</li>`);
    while (pips.children.length > waiting) pips.lastElementChild.remove();
    showMeter(single?.progress < 1 ? single.progress : keepChosen && next ? trained : null);
    // V works without the keep selected, so its button always shows how training goes.
    setText(trainCount, waiting || '');
    trainCount.parentElement.style.setProperty('--trained', trained.toFixed(3));

    const counts = {};
    if (!single) for (const e of chosen) counts[e.type] = (counts[e.type] ?? 0) + 1;
    const key = JSON.stringify(counts);
    const refocus = key !== shownKinds && kinds.contains(document.activeElement);
    if (key !== shownKinds) {
      shownKinds = key;
      kinds.hidden = !Object.keys(counts).length;
      kinds.innerHTML = Object.entries(counts)
        .map(([type, n]) => `<button type="button" data-kind="${type}"><b>${n}</b> ${NAMES[type][n > 1 ? 1 : 0]}</button>`).join('');
    }

    const own = chosen.filter((e) => e.empire === ME);
    const units = own.filter((e) => e.kind === 'unit');
    const canBuild = !own.length || units.some((e) => e.type === 'villager');
    const shown = { house: canBuild, farm: canBuild, villager: !units.length, stop: units.length > 0 };
    for (const button of actButtons) {
      const type = button.dataset.act;
      button.hidden = !shown[type];
      const reason = type === 'stop' ? null : whyNot(game, type);
      button.setAttribute('aria-disabled', Boolean(reason));
      button.title = reason ?? '';
      button.classList.toggle('active', game.ui.ghost?.building === type);
    }
    if (refocus) (kinds.querySelector('button') ?? actButtons.find((b) => !b.hidden))?.focus();
  }
  kinds.addEventListener('click', (e) => {
    const type = e.target.closest('button')?.dataset.kind;
    if (type) select(game, selection(game).filter((u) => u.type === type).map((u) => u.id));
  });

  // ---- top bar ----
  function updateBar() {
    const empire = game.state.empires[ME];
    const hands = { food: 0, wood: 0, silver: 0 };
    for (const v of villagers(game)) {
      const gives = working(game, v);
      if (gives) hands[gives] += 1;
    }
    for (const li of $$('[data-stock]')) {
      const name = li.dataset.stock;
      if (name === 'people') {
        const left = empire.popCap - empire.popUsed;
        setText(li.querySelector('b'), `${empire.popUsed}/${empire.popCap}`);
        const warn = left <= 2 && empire.popCap < MAX_POP;
        li.classList.toggle('warn', warn);
        setText(li.querySelector('small'), warn ? 'build houses' : '');
      } else {
        setText(li.querySelector('b'), Math.floor(empire[name] + 1e-6));
        setText(li.querySelector('small'), `${hands[name]} at work`);
      }
    }
    const idle = idleVillagers(game).length;
    setText($('#idle b'), idle);
    $('#idle').classList.toggle('waiting', idle > 0);
    setText($('#clock'), clock(game.state.tick));
    setText($('#pause span'), game.paused && game.started ? 'Resume' : 'Pause');
    $('#paused').hidden = !game.paused || !game.started;
  }

  let mapDrawnAt = -Infinity;
  return function update() {
    updateBar();
    updateGoals();
    updateCard();
    if (game.ui.now - mapDrawnAt > 60) {
      mapDrawnAt = game.ui.now;
      mapCtx.clearRect(0, 0, MAP_W, MAP_H);
      drawMinimap(mapCtx, game.state, game.cam, MAP_W, MAP_H);
    }
  };
}
