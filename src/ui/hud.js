import {
  AGES, BUILDINGS, CARDS, FARM_SLOTS, GRAVES, HERO_AURA, HOUSES, MAX_POP, POST, RECOVER_COST, RESOURCES, SHELTER, TICKS, TRIBES, UNITS, WORKS, UPGRADES, UPGRADE_TICKS,
} from '../sim/data.js';
import { roomIn, streetBonus } from '../sim/economy.js';
import { xpNeeded } from '../sim/progress.js';
import { drawCaptain, drawMinimap, minimapToTile } from './view.js';
import {
  ALARM, ME, ICONS, WORKED, isPhone, isTouch, actionsFor, cancelTrain, centreOn, costOf, finishAim, giveOrder, hero, houseOf, idleSoldiers, idleVillagers, isOnAtFirst, isSure, isTrainer,
  callBack, maxHp, mine, nextIdle, myKeep, opensAt, order, raceOf, recoverHero, refugees, remember, refusal, ringAlarm, select, selectArmy, selection, soldiers, toggleAuto, togglePause, useAbility, villagers,
} from './input.js';
import { warNews } from './alerts.js';
import { NAMES, TIPS, WALLS, clock, effectOf, houseTip, nameOf, spoken } from './names.js';
import { drawSigil, paintType, raceChoice, sharpContext } from './races.js';

const BEST_KEY = 'ashbrand.conquest.';
const GOALS_SHOWN = 3, DONE_MS = 2500;
const KEYS = { delete: 'Del' };

const working = (game, v) => {
  const target = v.order?.type === 'gather' && game.state.entities.get(v.order.targetId);
  if (!target) return null;
  return target.kind === 'resource' ? RESOURCES[target.type].gives : WORKED[target.type];
};
const built = (game, types) => [...game.state.entities.values()]
  .filter((e) => e.empire === ME && types.includes(e.type) && e.progress >= 1).length;

const GOALS = [
  { text: () => (isTouch ? 'Drag to look around, and pinch to zoom' : 'Hold the right mouse button and drag to look around'), now: (g) => g.goals.looked, of: 1 },
  { text: () => 'Click your hero, then right-click a deer to hunt it', now: (g) => +(hero(g)?.order?.type === 'gather'), of: 1 },
  { text: () => 'Send villagers to chop wood', now: (g) => +villagers(g).some((v) => working(g, v) === 'wood'), of: 1 },
  { text: (h) => `Build a ${h.names.house.toLowerCase()} for more people`, now: (g) => built(g, ['house']), of: 1 },
  { text: () => 'Train until you have 10 people', now: (g) => g.state.empires[ME].popUsed, of: 10 },
  { text: () => 'Send your first card, when the Cards button glows', now: (g) => (g.state.empires[ME].cards ?? []).length, of: 1 },
  { text: (h) => `Reach the ${h.ages[1]} age: save ${AGES[1].cost.food} food, click your keep and pick a gift. Rivals do it at about 5:30`, now: (g) => g.state.empires[ME].age ?? 0, of: 1 },
  { text: (h) => `Build a ${h.names.barracks.toLowerCase()}, where all soldiers train`, now: (g) => built(g, ['barracks']), of: 1 },
  { text: () => 'Have 15 soldiers by 10:00. Rivals start to march soon after', now: (g) => soldiers(g).filter((e) => e.type !== 'hero').length, of: 15 },
  { text: (h) => `Reach the ${h.ages[2]} age: ${AGES[2].cost.food} food and ${AGES[2].cost.silver} silver, at your keep`, now: (g) => +(g.state.empires[ME].age >= 2), of: 1 },
  { text: (h) => `Build a ${h.names.post.toLowerCase()} on a way stone, a carved stone by the roads. It pays you for as long as it stands`, now: (g) => built(g, ['post']), of: 1 },
  { text: (h) => `Build a watchtower and turn it into a ${h.turrets.map((t) => NAMES[t][0]).join(' or ')}`, now: (g) => built(g, houseOf(g).turrets), of: 1 },
  { text: (h) => `Use ${h.ability.name}, your hero’s ability`, now: (g) => g.goals.ability, of: 1 },
  { text: (h) => `Win over a free village: build a ${h.names.lodge.toLowerCase()} there`, now: (g) => built(g, ['lodge']), of: 1 },
  { text: () => 'Destroy a rival keep', now: (g) => g.goals.keeps, of: 1 },
];

// The host may forbid storage; the best time then lasts only as long as the page.
const best = {};
function saveBest(house, ticks) {
  const key = BEST_KEY + house;
  try { best[house] = Math.min(best[house] ?? Infinity, Number(localStorage.getItem(key)) || Infinity); } catch { /* not allowed here */ }
  best[house] = Math.min(best[house] ?? Infinity, ticks);
  try { localStorage.setItem(key, best[house]); } catch { /* not allowed here */ }
  return best[house];
}

const CARD_ICONS = {
  food: 'food', wood: 'wood', silver: 'silver', attack: 'sword', armour: 'hold', health: 'hold', building: 'hold', train: 'people', gather: 'people', build: 'build', speed: 'move', mend: 'xp',
};

const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
// The same words for fingers.
const words = (text) => (!isTouch || !/click/i.test(text) ? String(text) : text.replace(/ (Ctrl and r|R)ight-click does the same\./, '')
  .replace('or drag a box', 'or hold and drag a box').replace(/right-click|click/gi, (m) => (m[0] < 'a' ? 'Tap' : 'tap')));
const setText = (el, text) => { text = words(text); if (el.textContent !== text) el.textContent = text; };
const setHtml = (el, html) => {
  html = words(html);
  if (el.shown !== html) el.innerHTML = el.shown = html;
};
const priceHtml = (cost) => Object.entries(cost).filter(([, n]) => n > 0)
  .map(([name, n]) => `<span>${icon(name)}${n}<span class="sr"> ${name}</span></span>`).join('');
const share = (game, e) => Math.max(0, Math.min(1, e.hp / maxHp(game, e)));

const DOING = {
  construct: ['Going to build', 'Building'], repair: ['Going to repair', 'Repairing'], attack: ['Closing in', 'Fighting'],
  attackMove: ['Marching to fight', 'Marching to fight'], hold: ['Holding this ground', 'Holding this ground'], move: ['Walking', 'Walking'], shelter: ['Running for shelter', 'Running for shelter'],
};

function describe(game, e) {
  if (e.kind === 'resource') return `${Math.ceil(e.amount)} ${RESOURCES[e.type].gives} left`;
  if (e.kind === 'stone') return `Build a ${nameOf('post', raceOf(game)).toLowerCase()} here. It brings in food, wood, silver or experience for as long as it stands.`;
  if (e.kind === 'village') return `Build a lodge and the ${TRIBES[e.tribe].name} fight for you. All your people get ${effectOf(TRIBES[e.tribe])}.`;
  if (e.kind === 'treasure') return `Holds ${effectOf(e)}. Stand your hero beside it to open it. That costs them some health.`;
  if (e.empire !== ME) return `Belongs to the ${houseOf(game, e.empire).name}`;
  if (e.kind === 'rubble') return `Can be rebuilt for ${clock(e.until - game.state.tick)} more`;
  if (e.kind === 'unit') {
    if (e.type === 'hero' && e.order?.type === 'gather') return e.path.length ? 'Off to hunt' : 'Hunting for food';
    if (e.type === 'hero') return e.down ? 'Fallen. Send someone to their side.' : `Villagers near your hero work ${Math.round(HERO_AURA.bonus * 100)}% faster`;
    const gives = working(game, e);
    if (gives) return `${e.path.length ? 'Going to gather' : 'Gathering'} ${gives}`;
    if (e.order) return (DOING[e.order.type] ?? DOING.move)[e.path.length ? 0 : 1];
    return e.type === 'villager' ? 'Idle. Right-click something to gather.' : 'Waiting for orders';
  }
  const { age = 0, aging } = game.state.empires[ME];
  const { rule } = houseOf(game).town;
  if (e.progress < 1) return `${Math.floor(e.progress * 100)}% ${rule === 'growth' && !['wall', 'gate'].includes(e.type) ? 'grown. It needs no one.' : 'built'}`;
  if (e.upgrade) return `Becoming a ${spoken(e.upgrade.to, raceOf(game))}`;
  if (e.inside?.length) {
    const more = e.type === 'house' ? '' : `, ${Math.round(SHELTER.arrows * e.inside.length * 100)}% more damage`;
    return `${e.inside.length} of ${roomIn(e)} sheltering here${more}`;
  }
  if (WORKED[e.type]) {
    const hands = villagers(game).filter((v) => v.order?.targetId === e.id).length;
    return `${hands} of ${FARM_SLOTS} villagers working here`;
  }
  const { popUsed, popCap } = game.state.empires[ME];
  if (e.queue.length && popUsed >= popCap) return popCap < MAX_POP ? 'No room. Build a house first.' : 'Your town is full';
  if (e.type === 'keep' && aging) return `Reaching the ${houseOf(game).ages[age + 1]} age, ${seconds(aging.ticksLeft)} left`;
  if (e.study) return `Studying ${UPGRADES[e.study.id].name}, ${seconds(e.study.ticksLeft)} left`;
  if (e.type === 'post') return `Brings in ${Math.round((e.gives === 'xp' ? POST.xp : POST.goods) * 60)} ${e.gives === 'xp' ? 'experience' : e.gives} a minute`;
  if (e.type === 'works') return `Makes ${Math.round(WORKS.goods * 60)} ${e.gives} a minute`;
  if (e.type === 'lodge') return `The ${TRIBES[e.tribe].name} give you ${effectOf(TRIBES[e.tribe])}`;
  if (e.type === 'house' && rule === 'graves') return `Digs up a free Thrall in ${seconds(GRAVES.every - (e.dig ?? 0))}`;
  if (rule === 'streets' && ['barracks', 'market', 'forge'].includes(e.type)) {
    const faster = Math.round(streetBonus(game.state, e) * 100);
    if (faster) return `Works ${faster}% faster, thanks to your houses`;
  }
  if (e.type === 'house') return houseTip(raceOf(game))[0];
  if (isTrainer(game, e)) return e.rally ? 'New people go to the rally point' : isTouch ? 'Tap the land to choose where new people go' : 'Right-click the land to set a rally point';
  if (e.type === 'watchtower') return 'Turn it into one of your special turrets';
  return e.type === 'wall' ? `${WALLS[raceOf(game)]}.` : TIPS[e.type][0];
}

const seconds = (ticks) => `${Math.ceil(ticks / TICKS)} s`;

export function renderHud(root, game) {
  const $ = (q) => root.querySelector(q);
  const $$ = (q) => [...root.querySelectorAll(q)];
  const startDialog = document.getElementById('start');
  const chooseRace = raceChoice(game);
  const portraitOf = (canvas, type, empire, w, h, tribe) => paintType(canvas, type, empire, raceOf(game, empire), w, h, tribe);

  for (const el of $$('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  // Mouse clicks must not focus a button, or Space would press it again. Tab still focuses them.
  root.addEventListener('mousedown', (e) => { if (e.target.closest('button, summary')) e.preventDefault(); });
  // That also stops the click from giving a framed page the keyboard, so take it here.
  root.addEventListener('pointerdown', () => window.focus());

  // ---- buttons ----
  $('#idle').addEventListener('click', () => nextIdle(game));
  $('#idle-soldiers').addEventListener('click', () => nextIdle(game, 'soldier'));
  $('#army').addEventListener('click', () => selectArmy(game));
  $('#alarm').addEventListener('click', () => ringAlarm(game));
  $('#call-back').addEventListener('click', () => callBack(game));
  document.addEventListener('click', (e) => { if (e.target.closest('button')) game.sound?.click(); }, true);
  // Phones hang everything from the real heights of the top bar and the bottom row.
  for (const [name, part] of [['--bar', '.bar'], ['--foot', 'footer']]) {
    new ResizeObserver(([{ target }]) => root.style.setProperty(name, `${target.offsetHeight}px`)).observe($(part));
  }
  let isBuilding = false; // a phone shows the build buttons only when asked
  const isBusy = () => Boolean(game.ui.ghost || game.ui.aim);
  $('#cancel').addEventListener('click', () => {
    if (isBusy() || game.ui.selected.size) game.cancel();
    else isBuilding = !isBuilding;
  });
  const page = document.documentElement;
  const fill = () => { if (document.fullscreenEnabled && !document.fullscreenElement) page.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); };
  $('#fill').hidden = !document.fullscreenEnabled;
  $('#fill').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else fill(); });
  if (isPhone) document.querySelector('#races .primary').addEventListener('click', fill);
  $('#menu').addEventListener('click', () => $('#menu').setAttribute('aria-expanded', root.classList.toggle('menu-open')));
  // The large map closes when the land beside it is tapped.
  root.addEventListener('click', (e) => { if (e.target === root) root.classList.remove('map-open'); });
  $('#pause').addEventListener('click', () => togglePause(game));
  $('#cancel-train').addEventListener('click', () => cancelTrain(game));
  $('#controls').addEventListener('click', () => startDialog.showModal());
  $('#keep-watching').addEventListener('click', () => { game.goals.dismissed = game.state.winner ?? 'lost'; });
  $('#recover').addEventListener('click', () => recoverHero(game));
  $('#recover span').innerHTML = priceHtml(RECOVER_COST);
  for (const b of $$('.new-land')) b.addEventListener('click', chooseRace);
  for (const [id, set] of [['sound', 'setOn'], ['music', 'setMusic']]) {
    const box = startDialog.querySelector(`#${id}`);
    box.checked = isOnAtFirst(id);
    game.sound?.[set](box.checked);
    box.addEventListener('change', () => {
      game.sound?.[set](box.checked);
      remember(id, box.checked);
    });
  }
  startDialog.querySelector('button').addEventListener('click', () => startDialog.close());
  startDialog.addEventListener('close', () => {
    setText(startDialog.querySelector('button'), 'Back to the land');
    if (!game.started) chooseRace();
  });
  startDialog.showModal();

  // ---- the four empires ----
  const empireRows = HOUSES.map((_, i) => {
    $('#empires').insertAdjacentHTML('beforeend', '<li><button type="button"><canvas></canvas><span></span><small></small></button></li>');
    const li = $('#empires').lastElementChild;
    li.firstElementChild.addEventListener('click', () => centreOn(game, game.state.map.starts[i]));
    return li;
  });
  function updateEmpires() {
    empireRows.forEach((li, i) => {
      const { alive, house } = game.state.empires[i];
      if (li.dataset.house !== String(house)) {
        li.dataset.house = house;
        drawSigil(sharpContext(li.querySelector('canvas'), 18, 18), house, 18);
        setText(li.querySelector('span'), HOUSES[house].name);
        li.firstElementChild.title = `Look at where the ${HOUSES[house].name} began`;
      }
      li.classList.toggle('out', !alive);
      setText(li.querySelector('small'), alive ? (i === ME ? 'you' : '') : 'fallen');
    });
  }

  // ---- the age, experience and cards ----
  const goToKeep = () => {
    const keep = myKeep(game);
    if (keep) { select(game, [keep.id]); centreOn(game, keep); }
  };
  for (const id of ['#age-name', '#next-age']) $(id).addEventListener('click', goToKeep);
  $('#open-cards').addEventListener('click', () => { game.ui.cardsOpen = !game.ui.cardsOpen; });
  $('#cards .close').addEventListener('click', () => { game.ui.cardsOpen = false; });
  const cardList = $('#cards ul');
  cardList.addEventListener('click', (e) => {
    const id = e.target.closest('button')?.dataset.card;
    if (!id) return;
    const orders = { type: 'sendCard', id };
    const reason = cardState(id).reason;
    if (reason) return game.say(reason);
    order(game, orders);
    if (game.state.empires[ME].cardsReady - game.pending.filter((c) => c.type === 'sendCard').length < 1) game.ui.cardsOpen = false;
  });
  function cardState(id) {
    const { age = 0, cards = [], cardsReady = 0, arriving = [] } = game.state.empires[ME];
    const card = CARDS[raceOf(game)].find((c) => c.id === id);
    const sent = game.pending.filter((c) => c.type === 'sendCard');
    const coming = arriving.find((c) => c.id === id);
    if (coming) return { note: coming.ticksLeft > 0 ? `Arrives in ${seconds(coming.ticksLeft)}` : 'Waits for room', tone: 'used', reason: 'That card is already on its way' };
    if (cards.includes(id) || sent.some((c) => c.id === id)) return { note: 'Sent', tone: 'used', reason: 'Each card can be sent once' };
    if (card.age > age) return { note: `${houseOf(game).ages[card.age]} age`, tone: 'locked', reason: `You need the ${houseOf(game).ages[card.age]} age` };
    if (cardsReady - sent.length < 1) return { note: '', tone: 'wait', reason: 'You need more experience first' };
    return { note: 'Send', tone: 'open', reason: refusal(game, { type: 'sendCard', id }) };
  }
  let cardsOf = null;
  // How far you are towards an age, 0 to 1: first its price, then the wait.
  function stepOf(next) {
    const { age = 0, aging, ...own } = game.state.empires[ME];
    if (next !== age + 1) return next <= age ? 1 : 0;
    const { cost, ticks } = AGES[next];
    if (aging) return 1 - aging.ticksLeft / ticks;
    const sum = (of) => Object.entries(cost).reduce((n, [what, price]) => n + of(what, price), 0);
    return sum((what, price) => Math.min(price, own[what])) / sum((what, price) => price);
  }
  // The ages on the page of controls.
  function updateAgesPage() {
    if (!startDialog.open) return;
    const { age = 0, aging } = game.state.empires[ME];
    const race = raceOf(game);
    const list = startDialog.querySelector('.ages ol');
    setHtml(list, AGES.map((step, i) => {
      const name = `Age ${i + 1}${game.started ? `: ${houseOf(game).ages[i]}` : ''}`; // the race is not chosen before that
      const note = i === age ? 'You are here' : i < age ? 'Done' : i === age + 1 && aging ? `${seconds(aging.ticksLeft)} left` : priceHtml(step.cost);
      const opens = i && game.started ? opensAt(race, i).map((type) => nameOf(type, race)).join(', ') : ['', 'Riders, healers, rams, towers and allies', 'Elite soldiers, catapults and more turrets', 'The great works'][i];
      const brings = !i ? 'Where everyone starts' : [opens, step.boost && `Everyone: ${effectOf(step, race)}`].filter(Boolean).join('. ');
      return `<li class="${i === age ? 'here' : ''}"><b>${name}</b><small>${note}</small>${i ? '<div class="meter"><i></i></div>' : ''}<p>${brings}</p></li>`;
    }).join(''));
    list.querySelectorAll('.meter i').forEach((bar, i) => { bar.style.transform = `scaleX(${stepOf(i + 1).toFixed(3)})`; });
  }
  function updateAge() {
    updateAgesPage();
    const { age = 0, aging, xp = 0, cardsReady = 0, alive } = game.state.empires[ME];
    const { ages, name } = houseOf(game);
    $('#age').hidden = !alive;
    setText($('#age-name b'), `${ages[age]} age`);
    setText($('#age-name small'), aging ? `${ages[age + 1]} in ${seconds(aging.ticksLeft)}` : `${age + 1} of 4`);
    // What the next age still needs, until it is paid for.
    const price = Object.entries(AGES[age + 1]?.cost ?? {});
    const has = (what) => Math.floor(game.state.empires[ME][what]);
    const isReady = price.every(([what, n]) => has(what) >= n);
    $('#next-age').hidden = Boolean(aging) || !price.length;
    $('#next-age').classList.toggle('ready', isReady);
    if (alive && price.length && !aging && isReady && game.goals.toldAge !== age + 1) { // once for each age
      game.goals.toldAge = age + 1;
      game.news.raise({ text: `You can reach the ${ages[age + 1]} age. Choose a gift at your keep`, tone: 'good', offer: goToKeep, label: 'Choose' });
    }
    if (price.length) setHtml($('#next-age'), isReady ? `${ages[age + 1]} age is ready: click here` : `Next age ${price.map(([what, n]) => `<span class="${has(what) >= n ? 'met' : ''}">${icon(what)}${Math.min(n, has(what))}/${n}<span class="sr"> ${what}</span></span>`).join('')}`);
    const paid = age + 1 < AGES.length ? stepOf(age + 1) : 1;
    $('#age .next i').style.transform = `scaleX(${paid.toFixed(3)})`;
    const need = xpNeeded(game.state.empires[ME]);
    const all = need === Infinity;
    $('#age .xp i').style.transform = `scaleX(${all ? 1 : Math.min(1, xp / need).toFixed(3)})`;
    $('#age .xp').title = all ? 'You have earned every card' : `${Math.floor(xp)} of ${need} experience for the next card. Earn it by building, fighting and with time.`;
    $('#open-cards').classList.toggle('ready', cardsReady > 0);
    setText($('#open-cards b'), cardsReady || '');
    $('#open-cards').setAttribute('aria-expanded', Boolean(game.ui.cardsOpen));
    const panel = $('#cards');
    panel.hidden = !game.ui.cardsOpen || !alive;
    if (panel.hidden) return;
    const deck = CARDS[raceOf(game)];
    if (cardsOf !== deck) {
      cardsOf = deck;
      setText(panel.querySelector('h2'), `Cards of the ${name}`);
      cardList.innerHTML = deck.map((c) => {
        const [unit] = Object.keys(c.gives?.units ?? {});
        return `<li><button type="button" data-card="${c.id}">${unit ? '<canvas></canvas>' : `<i>${icon(CARD_ICONS[Object.keys(c.gives ?? c.boost)[0]] ?? 'xp')}</i>`}
          <span class="label">${c.name}</span><span class="does">${effectOf(c, raceOf(game))}</span><em></em></button></li>`;
      }).join('');
      deck.forEach((c, i) => { const [unit] = Object.keys(c.gives?.units ?? {}); if (unit) portraitOf(cardList.children[i].querySelector('canvas'), unit, ME, 52, 48); });
    }
    setText(panel.querySelector('p'), cardsReady ? `You can send ${cardsReady === 1 ? 'one card' : `${cardsReady} cards`} now. What it brings comes to your keep. Each can be sent once.`
      : all ? 'You have sent for everything.' : `Next card in ${Math.ceil(need - xp)} experience. You earn it by building, fighting and with time.`);
    deck.forEach((c, i) => {
      const { note, tone, reason } = cardState(c.id);
      const button = cardList.children[i].firstElementChild;
      button.className = tone;
      button.setAttribute('aria-disabled', Boolean(reason));
      setText(button.querySelector('em'), note);
    });
  }

  // ---- minimap ----
  const MAP_W = 248, MAP_H = 124;
  const minimap = $('#minimap');
  const mapCtx = sharpContext(minimap, MAP_W, MAP_H);
  const tileAt = (e) => {
    const box = minimap.getBoundingClientRect();
    return minimapToTile(e.clientX - box.left, e.clientY - box.top, box.width, box.height);
  };
  let opens = false;
  minimap.addEventListener('click', () => { if (opens) root.classList.add('map-open'); });
  minimap.addEventListener('pointerdown', (e) => {
    opens = isPhone && !root.classList.contains('map-open'); // too small to hit a place on
    if (opens) return minimap.releasePointerCapture(e.pointerId);
    if (e.button === 2 || (e.button === 0 && game.ui.aim)) {
      if (game.ui.aim) finishAim(game, null, tileAt(e));
      else giveOrder(game, null, tileAt(e), e.ctrlKey);
      game.ui.aim = null;
      root.classList.remove('map-open');
      return;
    }
    if (e.button !== 0) return;
    minimap.setPointerCapture(e.pointerId);
    centreOn(game, tileAt(e));
  });
  minimap.addEventListener('pointermove', (e) => {
    if (minimap.hasPointerCapture(e.pointerId)) centreOn(game, tileAt(e));
  });
  minimap.addEventListener('pointerup', (e) => { if (minimap.hasPointerCapture(e.pointerId)) root.classList.remove('map-open'); });

  // ---- messages ----
  const message = $('#message');
  let messageTimer;
  game.say = (text, tone = 'refusal') => {
    message.className = tone;
    message.textContent = '';
    // Emptied first, so a repeated reason is read out and animated again.
    requestAnimationFrame(() => { message.textContent = words(text); });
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
  game.news = warNews(root, game);

  // ---- war orders ----
  const goalList = $('#goals ol');
  let goalsOf = null;
  function updateGoals() {
    const { goals } = game;
    if (goalsOf !== goals) {
      goalsOf = goals;
      $('#goals').open = !isPhone;
      goalList.innerHTML = GOALS.map((g) => `<li><span>${words(g.text(houseOf(game)))}</span> <small></small></li>`).join('');
    }
    let open = 0;
    GOALS.forEach((goal, i) => {
      const li = goalList.children[i];
      const count = goal.now(game);
      if (!goals.done.has(i) && count >= goal.of) goals.done.set(i, game.ui.now);
      const done = goals.done.has(i);
      li.classList.toggle('done', done);
      li.hidden = done ? game.ui.now - goals.done.get(i) > DONE_MS : ++open > GOALS_SHOWN;
      setText(li.lastElementChild, done ? 'done' : goal.of > 1 ? `${Math.min(count, goal.of)}/${goal.of}` : '');
    });
    setText($('#goals summary small'), `${goals.done.size} of ${GOALS.length}`);
    $('#goals').hidden = goals.endedAt !== null || (!open && [...goalList.children].every((li) => li.hidden));
  }

  // ---- the end ----
  let endShown = null;
  function updateEnding() {
    const { state, goals } = game;
    const { alive, kills, lost, house } = state.empires[ME];
    const end = state.winner ?? (alive ? null : 'lost');
    // Someone who watches on after losing need not be told again who won.
    $('#ending').hidden = end === null || goals.dismissed !== null;
    if (end === null) endShown = null;
    if (end === null || (endShown?.goals === goals && endShown.end === end)) return;
    const first = endShown?.goals !== goals;
    endShown = { goals, end };
    game.ui.reveal = true;
    const won = end === ME;
    if (goals.dismissed !== null) {
      if (end !== 'lost') game.news.raise({ text: `The ${houseOf(game, end).name} rules the ash`, tone: 'good' });
      return;
    }
    if (first) goals.endedAt = state.tick;
    $('#ending').classList.toggle('won', won);
    setText($('#ending h2'), won ? 'The land is yours' : 'Your keep has fallen');
    const { captain, name, race } = houseOf(game);
    setText($('#ending .story'), won ? `Three keeps lie in the ash and ${captain} stands over them. The ${name} rules alone.`
      : `The ${name} is scattered, and ${captain} walks into the ash without an army.`);
    setText($('#ending .time'), clock(goals.endedAt));
    setText($('#ending .kills'), kills);
    setText($('#ending .lost'), lost);
    const record = won ? saveBest(house, goals.endedAt) : null;
    setText($('#ending .best'), !won ? '' : record === goals.endedAt ? `Your fastest conquest with the ${race}.` : `Your fastest with the ${race} is ${clock(record)}.`);
    setText($('#keep-watching'), won ? 'Stay a while' : 'Keep watching');
    drawCaptain(sharpContext($('#ending canvas'), 190, 240), house, 190, 240);
  }

  // ---- the hero, always in reach ----
  const heroBox = $('#hero');
  const face = heroBox.querySelector('.face');
  const ability = heroBox.querySelector('.ability');
  let faceOf = null;
  let faceClick = -Infinity;
  face.addEventListener('click', () => {
    const h = hero(game);
    if (!h) return;
    select(game, [h.id]);
    if (game.ui.now - faceClick < 400) centreOn(game, h);
    faceClick = game.ui.now;
  });
  ability.addEventListener('click', () => useAbility(game));
  $('#auto').addEventListener('click', () => toggleAuto(game));
  function updateHero() {
    const h = hero(game);
    heroBox.hidden = !h;
    if (!h) return;
    const house = houseOf(game);
    if (faceOf !== house) {
      faceOf = house;
      portraitOf(face.querySelector('canvas'), 'hero', ME, 78, 84);
      setText(ability.querySelector('b'), house.ability.name);
      ability.dataset.tip = 'ability';
      face.title = `${house.captain}, ${house.title}. Click to select, double-click to go there.`;
    }
    $('#auto').setAttribute('aria-checked', game.autoAbility);
    setText($('#auto small'), game.autoAbility ? 'on' : 'off');
    const { tick } = game.state;
    const wait = Math.max(0, h.abilityAt - tick);
    const { ticks } = house.ability;
    const active = !h.down && ticks > 0 && wait > house.ability.wait - ticks;
    heroBox.classList.toggle('down', Boolean(h.down));
    face.classList.toggle('chosen', game.ui.selected.has(h.id));
    face.querySelector('i').style.transform = `scaleX(${share(game, h).toFixed(3)})`;
    setText(face.querySelector('.sr'), `Select ${house.captain}, ${Math.ceil(h.hp)} health`);
    ability.classList.toggle('ready', !h.down && !wait);
    ability.classList.toggle('active', active);
    ability.setAttribute('aria-disabled', Boolean(h.down || wait));
    ability.style.setProperty('--left', (wait / house.ability.wait).toFixed(3));
    setText(ability.querySelector('small'), h.down ? 'fallen' : active ? 'active' : wait ? `${Math.ceil(wait / TICKS)} s` : 'ready');
    heroBox.querySelector('.fallen').hidden = !h.down;
    if (h.down) $('#recover').setAttribute('aria-disabled', Boolean(refusal(game, { type: 'recoverHero' })));
  }

  // ---- selection card ----
  const portrait = $('#portrait');
  const facts = $('.facts');
  const work = facts.querySelector('.work');
  const health = $('.health');
  const queue = facts.querySelector('.queue');
  const kinds = facts.querySelector('.kinds');
  let shownPortrait = null;
  let shownKinds = null;

  function showPortrait(type, empire, tribe) {
    const key = `${type} ${raceOf(game, empire)} ${tribe}`;
    if (key === shownPortrait) return;
    shownPortrait = key;
    portraitOf(portrait, type, empire, 88, 88, tribe);
  }
  function showMeter(meter, part) {
    meter.hidden = part === null;
    if (part === null) return;
    meter.firstElementChild.style.transform = `scaleX(${part.toFixed(3)})`;
    if (meter === health) meter.classList.toggle('poor', part < 0.35);
  }

  function updateCard(chosen) {
    const [first] = chosen;
    const single = chosen.length === 1 ? first : null;
    const owner = first?.empire ?? ME;
    const { aging } = game.state.empires[ME];
    $('.card').classList.toggle('many', chosen.length > 1);
    showPortrait(first?.kind === 'village' ? TRIBES[first.tribe].unit : first?.type ?? 'keep', owner, first?.tribe);
    portrait.classList.toggle('faded', !first);
    showMeter(health, single?.hp === undefined ? null : share(game, single));
    health.title = single?.hp === undefined ? '' : `${Math.ceil(single.hp)} of ${maxHp(game, single)} health`;

    const name = single?.type === 'hero' ? houseOf(game, owner).captain
      : single?.kind === 'village' ? `${TRIBES[single.tribe].name} village`
        : single?.kind === 'rubble' ? `Ruined ${spoken(single.type, raceOf(game, owner))}` : single && nameOf(single.type, raceOf(game, owner));
    setText(facts.querySelector('h2'), name || (first ? `${chosen.length} selected` : houseOf(game).name));
    setText(facts.querySelector('p'), single ? describe(game, single) : first ? '' : 'Click someone, or drag a box around several.');

    const trainer = mine(single) && single.queue ? single : null;
    const next = trainer?.queue[0];
    queue.hidden = !next;
    if (next) {
      const pips = queue.firstElementChild;
      const line = trainer.queue.map((q) => q.unit).join();
      if (pips.dataset.line !== line) {
        pips.dataset.line = line;
        pips.innerHTML = trainer.queue.map((q) => `<li title="${nameOf(q.unit, raceOf(game))}"><canvas></canvas></li>`).join('');
        trainer.queue.forEach((q, i) => portraitOf(pips.children[i].firstElementChild, q.unit, ME, 24, 24));
      }
    }
    showMeter(work, single?.progress < 1 ? single.progress
      : mine(single) && single.upgrade ? 1 - single.upgrade.ticksLeft / BUILDINGS[single.upgrade.to].upgradeTicks
        : next ? 1 - next.ticksLeft / UNITS[next.unit].trainTicks
          : mine(single) && single.study ? 1 - single.study.ticksLeft / UPGRADE_TICKS
            : mine(single) && single.type === 'keep' && aging ? 1 - aging.ticksLeft / AGES[game.state.empires[ME].age + 1].ticks : null);

    const groups = {};
    if (!single) for (const e of chosen) (groups[e.type] ??= []).push(e);
    const types = Object.keys(groups);
    const key = types.join();
    const refocus = key !== shownKinds && kinds.contains(document.activeElement);
    if (key !== shownKinds) {
      shownKinds = key;
      kinds.hidden = !types.length;
      kinds.innerHTML = types.map((type) => `<button type="button" data-kind="${type}"><canvas></canvas><b></b><span class="life"><i></i></span></button>`).join('');
      types.forEach((type, i) => portraitOf(kinds.children[i].firstElementChild, type, ME, 32, 34));
    }
    types.forEach((type, i) => {
      const button = kinds.children[i];
      const members = groups[type];
      setText(button.querySelector('b'), members.length);
      button.title = `${members.length} ${nameOf(type, raceOf(game), members.length)}. Click to select only these.`;
      button.setAttribute('aria-label', button.title);
      button.querySelector('i').style.transform = `scaleX(${(members.reduce((sum, e) => sum + share(game, e), 0) / members.length).toFixed(3)})`;
    });
    if (refocus) (kinds.querySelector('button') ?? actions.querySelector('button'))?.focus();
  }
  kinds.addEventListener('click', (e) => {
    const type = e.target.closest('button')?.dataset.kind;
    if (type) select(game, selection(game).filter((u) => u.type === type).map((u) => u.id));
  });

  // ---- actions ----
  const actions = $('.actions');
  // A computer has to show everything at once, so long groups take two rows and what goes with them three. Phones swipe one row.
  function layoutOf(groups, name) {
    if (groups[name][0].trade) return 'trade';
    if (isPhone) return '';
    const menu = 'Town' in groups;
    if ((menu && name !== 'Orders') || groups[name].length > 7) return 'dense';
    return (menu && name === 'Orders') || ('Turn it into' in groups && name === 'Building') ? 'stack' : '';
  }
  let items = new Map(); // what the shown buttons do now
  let shownActions = null;
  let shownGroups = null;
  function updateActions() {
    actions.hidden = !game.state.empires[ME].alive;
    const groups = actionsFor(game);
    items = new Map(Object.values(groups).flat().map((item) => [item.id, item]));
    const key = raceOf(game) + JSON.stringify(Object.entries(groups).map(([name, list]) => [name, list.map((i) => i.id + (i.picture ?? '') + (i.tribe ?? '') + (i.does ?? ''))]));
    if (key !== shownActions) {
      const focused = document.activeElement?.closest?.('[data-act]')?.dataset.act;
      shownActions = key;
      hideTip();
      const face = (i) => (i.trade ? `<span class="label">${icon(i.trade.sell)}<span>›</span><b class="gain"></b>${icon(i.trade.buy)}</span>`
        : `${i.picture ? '<canvas></canvas>' : `<i>${icon(i.icon)}</i>`}<span class="label"></span>${i.rich ? `<span class="does">${i.does ?? TIPS[i.id][2]}</span>` : ''}<em></em>`);
      actions.innerHTML = Object.entries(groups).map(([name, list]) => `<div role="group" aria-label="${name}" class="${layoutOf(groups, name)}"><h3>${name}</h3>${list.map((i) => `
        <button type="button" data-act="${i.id}" data-tip="${i.id}" class="${i.rich ? 'rich' : ''}">${face(i)}${
  i.key ? `<kbd>${KEYS[i.key] ?? i.key.toUpperCase()}</kbd>` : ''}<b class="count"></b></button>`).join('')}</div>`).join('');
      for (const [id, item] of items) if (item.picture) portraitOf(actions.querySelector(`[data-act=${id}] canvas`), item.picture, ME, item.rich ? 66 : 48, item.rich ? 66 : 36, item.tribe);
      if (shownGroups !== (shownGroups = Object.keys(groups).join())) actions.scrollLeft = 0;
      if (focused) actions.querySelector(`[data-act=${focused}]`)?.focus();
    }
    for (const [id, item] of items) {
      const button = actions.querySelector(`[data-act=${id}]`);
      button.setAttribute('aria-disabled', Boolean(item.reason));
      button.classList.toggle('active', Boolean(item.active));
      if (item.trade) {
        setText(button.querySelector('.gain'), item.trade.gain);
        button.setAttribute('aria-label', item.label);
        continue;
      }
      setText(button.querySelector('.label'), id === 'demolish' && item.active ? 'Sure?' : item.label ?? nameOf(id, raceOf(game)));
      button.classList.toggle('locked', Boolean(item.locked));
      setHtml(button.querySelector('em'), item.locked ? `${item.locked} age` : item.cost ? priceHtml(item.cost) : '');
      // V works without the keep selected, so its button always shows how training goes.
      const queued = item.trainer?.queue.filter((q) => q.unit === id) ?? [];
      const planned = game.pending.filter((c) => c.type === 'train' && c.unit === id && c.buildingId === item.trainer?.id).length;
      setText(button.querySelector('.count'), queued.length + planned || '');
      const first = item.trainer?.queue[0];
      button.style.setProperty('--trained', first?.unit === id ? (1 - first.ticksLeft / UNITS[id].trainTicks).toFixed(3) : 0);
    }
  }
  actions.addEventListener('click', (e) => items.get(e.target.closest('button')?.dataset.act)?.run());

  // ---- what a button does, shown while the pointer or the focus is on it ----
  const tip = $('#tip');
  let tipFor = null;
  function hideTip() {
    tipFor = null;
    tip.hidden = true;
  }
  function updateTip() {
    if (!tipFor?.isConnected) return hideTip();
    const id = tipFor.dataset.tip;
    const house = houseOf(game);
    const item = items.get(id);
    const [does, beaten] = id === 'ability' ? [`${house.ability.text} Ready again after ${house.ability.wait / TICKS} seconds.`]
      : id === 'auto' ? [TIPS.auto[0], raceOf(game) === 0 ? `${house.ability.name} also hurts friends beside him.` : '']
      : item?.tip ?? (id === 'house' ? houseTip(raceOf(game)) : id === 'wall' ? [`${TIPS.wall[0]} ${WALLS[raceOf(game)]}.`, TIPS.wall[1]] : TIPS[id]);
    setHtml(tip, `<b>${id === 'ability' ? house.ability.name : item?.label ?? nameOf(id, raceOf(game))}</b><p>${does}</p>${item?.cost && !item.rich ? `<p class="price">${priceHtml(item.cost)}</p>` : ''}${beaten ? `<p class="beaten">${beaten}</p>` : ''}${
      item?.reason ? `<p class="reason">${item.reason}</p>` : ''}`);
    tip.hidden = false;
    const box = tipFor.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, box.left + box.width / 2 - tip.offsetWidth / 2))}px`;
    const panel = tipFor.closest('.actions, #hero') ?? tipFor;
    tip.style.top = `${panel.getBoundingClientRect().top - tip.offsetHeight - 8}px`;
  }
  root.addEventListener('pointerover', (e) => { tipFor = e.target.closest?.('[data-tip]') ?? null; });
  root.addEventListener('pointerleave', hideTip);
  root.addEventListener('focusin', (e) => { tipFor = e.target.closest('[data-tip]'); });
  root.addEventListener('focusout', hideTip);
  // A finger that rests on a button only wants to read about it.
  let restedAt = 0;
  root.addEventListener('pointerdown', (e) => { restedAt = e.pointerType === 'touch' && e.target.closest('[data-tip]') ? e.timeStamp : 0; });
  root.addEventListener('click', (e) => {
    if (restedAt && e.timeStamp - restedAt > 500) e.stopPropagation();
    restedAt = 0;
  }, true);

  // ---- price or refusal beside the pointer while placing ----
  const hint = $('#hint');
  function updateHint() {
    const { ghost, wallLine, aim, pointer } = game.ui;
    let html = '';
    if (pointer?.inside && pointer.onMap) {
      if (wallLine) {
        const good = wallLine.filter((t) => t.ok).length;
        const orders = { type: 'buildWall', ids: villagers(game).slice(0, 1).map((v) => v.id), tiles: wallLine.filter((t) => t.ok) };
        const reason = good ? refusal(game, orders) : 'No wall can stand there';
        html = `${good} ${good === 1 ? 'tile' : 'tiles'} ${priceHtml(costOf(game, orders))}${reason ? `<b>${reason}</b>` : ''}`;
      } else if (ghost) {
        const price = ghost.moving ? costOf(game, { type: 'relocate', buildingId: ghost.moving }) : costOf(game, { type: 'build', building: ghost.building });
        html = `${ghost.moving ? 'Move here' : ''} ${priceHtml(price)}${ghost.reason ? `<b>${ghost.reason}</b>` : ''}`;
      } else if (aim) html = { rally: 'Send new people here', shelter: 'Hide in a keep, house or tower' }[aim] ?? 'Attack towards here';
    }
    hint.hidden = !html;
    if (!html) return;
    setHtml(hint, html);
    hint.style.left = `${Math.min(innerWidth - hint.offsetWidth - 8, pointer.x + 26)}px`;
    hint.style.top = `${pointer.y + 26}px`;
  }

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
        const warn = empire.alive && left <= 2 && empire.popCap < MAX_POP;
        li.classList.toggle('warn', warn);
        setText(li.querySelector('small'), warn ? 'build houses' : '');
      } else {
        setText(li.querySelector('b'), Math.floor(empire[name] + 1e-6));
        setText(li.querySelector('small'), `${hands[name]} at work`);
      }
    }
    const count = (id, n) => {
      setText($(`${id} b`), n);
      return n > 0;
    };
    $('#idle').classList.toggle('waiting', count('#idle', idleVillagers(game).length));
    count('#idle-soldiers', idleSoldiers(game).length);
    count('#army', soldiers(game).length);
    const sure = isSure(game, ALARM);
    $('#refuge').hidden = !empire.alive;
    $('#alarm').classList.toggle('sure', sure);
    setText($('#alarm span'), sure ? 'Sure?' : 'Alarm');
    const hiding = refugees(game);
    $('#call-back').hidden = !hiding;
    setText($('#call-back span'), `Return ${hiding}`);
    setText($('#clock'), clock(game.state.tick));
    setText($('#pause span'), game.paused && game.started ? 'Resume' : 'Pause');
    $('#paused').hidden = !game.paused || !game.started;
  }

  let mapDrawnAt = -Infinity;
  let slowAt = -Infinity;
  let slowKey = null;
  return function update() {
    const { selected } = game.ui;
    $('#cancel').hidden = !isTouch || !(isPhone || isBusy() || selected.size);
    setText($('#cancel'), isBusy() ? 'Cancel' : selected.size ? 'Deselect' : isBuilding ? 'Close' : 'Build');
    root.classList.toggle('bare', !selected.size);
    root.classList.toggle('busy', isBusy());
    root.classList.toggle('shut', isBusy() || (!selected.size && !isBuilding));
    updateTip();
    updateHint();
    const { ui } = game;
    const chosen = selection(game);
    // Asking the rules about every button is slow work, so without a change ten times a second is enough.
    const key = `${[...ui.selected].join()} ${ui.ghost?.building} ${ui.ghost?.moving} ${ui.aim} ${ui.cardsOpen} ${game.pending.length} ${chosen.length === 1 && isSure(game, chosen[0])} ${isSure(game, ALARM)} ${game.formation}`;
    if (key !== slowKey || ui.now - slowAt > 100) {
      slowKey = key;
      slowAt = ui.now;
      updateBar();
      updateEmpires();
      updateAge();
      updateGoals();
      updateHero();
      updateCard(chosen);
      updateActions();
      updateEnding();
      game.news.update();
    }
    if (ui.now - mapDrawnAt > 60) {
      mapDrawnAt = ui.now;
      mapCtx.clearRect(0, 0, MAP_W, MAP_H);
      drawMinimap(mapCtx, game.state, game.cam, MAP_W, MAP_H, ui);
      game.news.drawPings(mapCtx, MAP_W, MAP_H);
    }
  };
}
