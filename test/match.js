// Plays whole matches between four rivals and prints one line for each. Usage: node test/match.js 1 6
import { createWorld, step } from '../src/sim/world.js';
import { think } from '../src/sim/ai.js';
import { HOUSES, TICKS } from '../src/sim/data.js';

const [from = 1, to = from] = process.argv.slice(2).map(Number);
const minute = (tick) => (tick / 60 / TICKS).toFixed(1);
for (let seed = from; seed <= to; seed++) {
  const s = createWorld(seed, seed % 4);
  const log = s.empires.map(() => ({ ages: [], cards: 0, study: 0, posts: 0, treasures: 0, dug: 0, people: [], trained: {}, built: {}, marches: {}, hid: 0, longest: 0, out: '' }));
  const refused = {};
  const inside = new Map(); // since when each villager has been sheltering
  let spent = 0;
  let worst = 0;
  while (s.winner === null && s.tick < 60 * 60 * TICKS) {
    const start = performance.now();
    const commands = s.empires.flatMap((e) => think(s, e.id));
    const took = performance.now() - start;
    spent += took;
    worst = Math.max(worst, took);
    for (const c of commands) {
      const l = log[c.empire];
      if (c.type === 'sendCard') l.cards++;
      if (c.type === 'attackMove' && c.formation) l.marches[c.formation] = (l.marches[c.formation] ?? 0) + 1;
      const made = c.type === 'upgradeTower' ? c.to : c.type === 'build' ? c.building : null;
      if (made) l.built[made] = (l.built[made] ?? 0) + 1;
    }
    for (const { command, reason } of step(s, commands)) {
      const key = `${command.type} ${command.building ?? command.unit ?? ''}: ${reason}`;
      refused[key] = (refused[key] ?? 0) + 1;
    }
    for (const e of s.events) {
      const l = log[e.empire];
      if (e.type === 'age') l.ages.push(minute(s.tick));
      if (e.type === 'studied') l.study++;
      if (e.type === 'treasure') l.treasures++;
      if (e.type === 'dug') l.dug++;
      if (e.type === 'sheltered') l.hid++;
      if (e.type === 'trained') l.trained[e.unit] = (l.trained[e.unit] ?? 0) + 1;
      if (e.type === 'eliminated') l.out = `out ${minute(s.tick)} by ${HOUSES[s.empires[e.by].house].race}`;
    }
    if (s.tick % (240 * TICKS) === 0) for (const e of s.empires) if (e.alive) {
      const mine = [...s.entities.values()].filter((o) => o.empire === e.id);
      const hands = mine.reduce((n, o) => n + (o.type === 'villager' ? 1 : o.inside?.length ?? 0), 0);
      log[e.id].people.push(`${e.popUsed}(${hands})`);
    }
    if (s.tick % 20 === 0) {
      const now = new Set();
      for (const b of s.entities.values()) for (const u of b.inside ?? []) {
        now.add(u.id);
        if (!inside.has(u.id)) inside.set(u.id, s.tick);
        log[b.empire].longest = Math.max(log[b.empire].longest, (s.tick - inside.get(u.id)) / TICKS);
      }
      for (const id of inside.keys()) if (!now.has(id)) inside.delete(id);
    }
    for (const b of s.entities.values()) if (s.tick % 200 === 0 && b.type === 'post' && b.progress >= 1) log[b.empire].posts = Math.max(log[b.empire].posts, [...s.entities.values()].filter((o) => o.type === 'post' && o.empire === b.empire).length);
  }
  console.log(`seed ${seed}: ${s.winner === null ? 'nobody' : HOUSES[s.empires[s.winner].house].race} after ${minute(s.tick)} min, ${(spent / s.tick).toFixed(2)} ms a tick, worst ${worst.toFixed(0)}`);
  s.empires.forEach((e, id) => {
    const { ages, cards, study, posts, treasures, dug, people, trained, built, marches, hid, longest, out } = log[id];
    const list = (counts) => Object.entries(counts).map((t) => t.join(' ')).join(', ');
    console.log(`  ${HOUSES[e.house].race.padEnd(7)} ages ${ages.join(' ')} | cards ${cards} studies ${study} posts ${posts} treasures ${treasures} dug ${dug} | people ${people.join(' ')} | ${list(trained)} | ${out}\n          built ${list(built)} | marches ${list(marches)} | sheltered ${hid}, longest ${longest} s`);
  });
  console.log('  refused', refused);
}
