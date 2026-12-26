import { HOUSES } from '../sim/data.js';
import { warmPortraits } from './art-portraits.js';
import { symbol } from './art.js';
import { TIPS, WALLS, nameOf } from './names.js';
import { EMPIRES, drawCaptain, drawPortrait } from './view.js';

const LAST_KEY = 'ashbrand.race';
const WHO = [
  'A hulking mercenary who dug the graves of his own company and still wears its colours.',
  'A fallen angel who swore never to step back, and lights the lost home with her lantern.',
  'Raider queen of the drowned woods, with a wolf’s skull on her shoulder and marsh-light on her blades.',
  'An heir who still charms his court after death, smiling behind half a porcelain mask.',
];
const PICTURE = { w: 290, h: 366 };

// The host may forbid storage; the first race is then offered every time.
function lastChoice() {
  try { return Math.min(3, Math.max(0, Number(localStorage.getItem(LAST_KEY)) || 0)); } catch { return 0; }
}
function remember(house) {
  try { localStorage.setItem(LAST_KEY, house); } catch { /* not allowed here */ }
}

export function drawSigil(ctx, house, size, colour = EMPIRES[house].colour) {
  symbol(ctx, house, size / 2, size / 2, size * 0.9, colour);
}

export function sharpContext(canvas, w, h) {
  const scale = Math.min(devicePixelRatio || 1, 2);
  Object.assign(canvas, { width: w * scale, height: h * scale });
  Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` });
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  return ctx;
}

export const paintType = (canvas, type, empire, house, w, h, tribe) => drawPortrait(sharpContext(canvas, w, h), type, empire, w, h, house, tribe);

// Fills the choice screen and returns open(), which offers the four races.
export function raceChoice(game) {
  warmPortraits();
  const dialog = document.getElementById('races');
  const $ = (q) => dialog.querySelector(q);
  const cards = $('.cards');
  cards.innerHTML = HOUSES.map((h, i) => `<label class="race" style="--colour: ${EMPIRES[i].colour}">
      <input type="radio" name="race" value="${i}">
      <canvas class="picture" aria-hidden="true"></canvas>
      <span class="plate"><strong>${h.race}</strong><span class="empire"><canvas class="sigil" aria-hidden="true"></canvas>${h.name}</span>
      <span>${h.captain}, ${h.title}</span></span>
    </label>`).join('');
  const inputs = [...cards.querySelectorAll('input')];
  const chosen = () => inputs.findIndex((i) => i.checked);

  let painted = false;
  function paint() {
    if (painted) return;
    painted = true;
    [...cards.children].forEach((card, house) => {
      const picture = card.querySelector('.picture');
      Object.assign(picture, { width: PICTURE.w * 2, height: PICTURE.h * 2 }); // sharp on large windows too
      const ctx = picture.getContext('2d');
      ctx.scale(2, 2);
      drawCaptain(ctx, house, PICTURE.w, PICTURE.h);
      drawSigil(sharpContext(card.querySelector('.sigil'), 20, 20), house, 20);
    });
  }

  // Everything only this race has, shown for one race at a time so the cards stay easy to compare.
  function describe() {
    const house = chosen();
    const h = HOUSES[house];
    $('.who').textContent = WHO[house];
    $('.ability').innerHTML = `<b>${h.ability.name}</b> ${h.ability.text}`;
    $('.town').innerHTML = `<b>${h.town.name}</b> ${h.town.text}`;
    const only = [['Troop', h.troop], ['Elite', h.elite], ['Building', h.special], ...h.turrets.map((t) => ['Turret', t]), ['Wall', 'wall']];
    $('.only').innerHTML = only.map(([what, type]) => `<li><canvas aria-hidden="true"></canvas><small>${what}</small><b>${nameOf(type, house)}</b>
      <span>${type === 'wall' ? WALLS[house] : (TIPS[type][2] ?? TIPS[type][0])}</span></li>`).join('');
    [...$('.only').querySelectorAll('canvas')].forEach((c, i) => paintType(c, only[i][1], 0, house, 62, 54));
    $('.primary').textContent = `Lead the ${h.race}`;
  }
  function start() {
    const house = chosen();
    remember(house);
    dialog.close();
    game.started = true;
    game.newMap(undefined, house);
  }
  cards.addEventListener('change', describe);
  cards.addEventListener('dblclick', start);
  // Not a form: a sandboxed frame blocks submitting one, even inside a dialog.
  cards.addEventListener('keydown', (e) => { if (e.key === 'Enter') start(); });
  $('.primary').addEventListener('click', start);
  $('.stay').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', (e) => { if (!game.started) e.preventDefault(); });

  return function open() {
    const { winner, empires } = game.state;
    $('.stay').hidden = !game.started;
    $('.warning').hidden = !game.started || winner !== null || !empires[0].alive;
    dialog.showModal();
    paint();
    const card = inputs[game.started ? empires[0].house : lastChoice()];
    card.checked = true;
    card.focus();
    describe();
  };
}
