import { CARDS, GIFTS, TICKS, TRIBES, UPGRADES } from '../sim/data.js';
import { ME, centreOf, centreOn, houseOf, mine, raceOf, rebuild } from './input.js';
import { effectOf, spoken } from './names.js';

const SHOWN = 3;
const LASTS = 8000, OFFER_LASTS = 20000; // an offer to rebuild waits longer
const SAME_WAIT = 30 * TICKS, ANY_WAIT = 8 * TICKS; // between alarms about one attacker and place, and about anything
const PING_MS = 4000;

function nearestOwn(game, spot) {
  const gap = (e) => Math.hypot(centreOf(e).x - spot.x, centreOf(e).y - spot.y);
  return [...game.state.entities.values()].filter(mine).sort((a, b) => gap(a) - gap(b))[0];
}

// Turns the events of each tick into news, pings on the minimap and a place to jump to.
export function warNews(root, game) {
  const list = root.querySelector('#alerts');
  const pings = [];
  let last = null; // where J goes
  let raised = new Map(); // what was raised, and on which tick
  let entries = [];

  function drop(li) {
    li.remove();
    entries = entries.filter((e) => e.li !== li);
  }
  function raise({ text, at, offer, label = 'Rebuild it', tone = 'alarm' }) {
    const li = document.createElement('li');
    li.className = tone;
    li.append(Object.assign(document.createElement('span'), { textContent: text }));
    const button = (label, run) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', innerHTML: label });
      b.addEventListener('click', run);
      li.append(b);
    };
    if (offer) button(label, () => { offer(); drop(li); });
    if (at) {
      last = { x: at.x, y: at.y };
      pings.push({ ...last, at: game.ui.now });
      button('Go <kbd>J</kbd>', () => centreOn(game, at));
    }
    entries.push({ li, until: game.ui.now + (offer ? OFFER_LASTS : LASTS) });
    list.append(li);
    if (entries.length > SHOWN) drop(entries[0].li);
  }

  game.jump = () => (last ? centreOn(game, last) : game.say('No alarm has been raised', 'news'));

  const who = (empire) => (game.state.empires[empire] ? houseOf(game, empire).name : 'An enemy');
  function attacked(e) {
    const victim = game.state.entities.get(e.id);
    const target = mine(victim) ? victim : nearestOwn(game, e);
    if (!target) return;
    const { type } = target;
    if (['attack', 'attackMove'].includes(target.order?.type)) return; // you sent them, so it is no surprise
    const by = e.by ?? game.state.events.find((h) => h.type === 'hit' && h.id === e.id)?.by;
    const { tick } = game.state;
    const key = `${by} ${type} ${e.x >> 4} ${e.y >> 4}`;
    if (tick < (raised.get(key) ?? -Infinity) + SAME_WAIT || tick < (raised.get('any') ?? -Infinity) + ANY_WAIT) return;
    raised.set(key, tick).set('any', tick);
    const isSoldier = target.kind === 'unit' && type !== 'villager';
    const what = type === 'hero' ? houseOf(game).captain : `your ${isSoldier ? 'soldiers' : spoken(type, raceOf(game), type === 'keep' ? 1 : 2)}`;
    raise({ text: `${who(by)} is attacking ${what}`, at: e });
  }

  const HEAR = {
    attacked: (e) => e.empire === ME && attacked(e),
    down: (e) => e.empire === ME && raise({ text: `${houseOf(game).captain} has fallen`, at: e }),
    recovered: (e) => e.empire === ME && e.unit === 'hero' && raise({ text: `${houseOf(game).captain} stands again`, tone: 'good' }),
    converted(e) { // `by` is the empire they left
      const name = spoken(e.unit, raceOf(game, e.by));
      if (e.empire === ME) raise({ text: `A ${name} has joined you`, tone: 'good' });
      else if (e.by === ME) raise({ text: `The ${who(e.empire)} has turned one of yours: ${name}`, at: e });
    },
    razed(e) {
      if (e.empire !== ME || !game.state.empires[ME].alive) return;
      const heap = game.state.rubble.findLast((r) => r.empire === ME && Math.hypot(r.x - e.x, r.y - e.y) < 4);
      if (!heap || heap.type === 'wall') return;
      const name = spoken(heap.type, raceOf(game));
      raise({ text: `You lost your ${name}`, at: centreOf({ ...heap, kind: 'rubble' }), offer: () => rebuild(game, heap) });
    },
    age(e) {
      const house = houseOf(game, e.empire);
      raise({ text: `${e.empire === ME ? 'You have' : `The ${house.name} has`} reached the ${house.ages[e.age]} age`, tone: e.empire === ME ? 'good' : 'news' });
    },
    cardReady: (e) => e.empire === ME && raise({ text: 'You can send a card', tone: 'good', offer: () => { game.ui.cardsOpen = true; }, label: 'Cards <kbd>D</kbd>' }),
    arrived(e) {
      const card = [...CARDS[raceOf(game)], ...GIFTS[raceOf(game)].flat()].find((c) => c?.name === e.name);
      if (e.empire === ME && card) raise({ text: `${card.name}: ${effectOf(card, raceOf(game))}`, tone: 'good' });
    },
    studied: (e) => e.empire === ME && raise({ text: `${UPGRADES[e.upgrade].name}: ${effectOf(UPGRADES[e.upgrade])}`, tone: 'good' }),
    allied(e) {
      const { name, boost } = TRIBES[e.tribe];
      if (e.empire === ME) raise({ text: `The ${name} are with you: ${effectOf({ boost })}`, tone: 'good' });
      else raise({ text: `The ${name} have joined the ${who(e.empire)}`, tone: 'news' });
    },
    treasure: (e) => e.empire === ME && raise({ text: `Treasure opened: ${effectOf(e)}`, tone: 'good' }),
    eliminated: (e) => e.empire !== ME && raise({ text: `${who(e.empire)} is no more${e.by === ME ? ', and by your hand' : ''}`, tone: 'good' }),
  };

  return {
    raise,
    reset() {
      last = null;
      raised = new Map();
      pings.length = 0;
      for (const { li } of [...entries]) drop(li);
    },
    hear(events) {
      for (const e of events) HEAR[e.type]?.(e);
    },
    update() {
      for (const { li, until } of [...entries]) if (game.ui.now > until) drop(li);
    },
    // Rings on the minimap, over whatever is drawn there.
    drawPings(ctx, w, h) {
      const { size } = game.state.map;
      while (pings.length && game.ui.now - pings[0].at > PING_MS) pings.shift();
      for (const p of pings) {
        const x = ((p.x - p.y) / size + 1) * w / 2, y = ((p.x + p.y + 1) / (2 * size)) * h;
        const t = ((game.ui.now - p.at) % 1000) / 1000;
        ctx.strokeStyle = `rgba(255, 90, 66, ${1 - t * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 3 + t * 13, 0, 7);
        ctx.stroke();
      }
    },
  };
}
