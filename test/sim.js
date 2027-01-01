// A simple bot drives every endless road and reports how far each car gets.
import { CARS, LEVELS, goalFor, makeTrack, statsFor, makeCar, step } from '../shared.js';

function drive(level, stats, limit = 3000) {
  const t = makeTrack(level);
  let c = makeCar(stats, t), far = 0, still = 0, crashes = 0;
  const cans = new Set();
  for (let time = 0; time < 600 && far < limit; time += 1 / 60) {
    const slope = Math.atan((t.height(c.x + 1) - t.height(c.x - 1)) / 2);
    const tilt = Math.atan2(Math.sin(c.a - slope), Math.cos(c.a - slope));
    const lean = tilt + c.w * 0.35;
    const input = c.grounded ? { gas: lean < 0.35, brake: false } : { gas: lean < -0.1, brake: lean > 0.15 };
    t.extend(c.x);
    step(c, t, input, 1 / 60);
    t.fuel.forEach((f, i) => { if (!cans.has(i) && c.x >= f.x - 1) { cans.add(i); c.fuel = stats.tank; } });
    if (!Number.isFinite(c.x + c.y + c.a)) throw new Error('physics broke');
    far = Math.max(far, c.x);
    still = Math.abs(c.vx) < 0.3 ? still + 1 / 60 : 0;
    if (c.crashed) { // the bot is clumsy: allow a few retries, as a player would get
      if (++crashes > 8) break;
      c = Object.assign(makeCar(stats, t, Math.max(4, c.x - 12)), { fuel: c.fuel });
    } else if (still > 5) break;
  }
  return Math.floor(far);
}

const full = { motor: 8, susp: 8, tires: 8, tank: 8 };
const mid = { motor: 4, susp: 4, tires: 4, tank: 4 };
const builds = [['starter', statsFor('buggy')], ...CARS.slice(1).map((c) => [c.id, statsFor(c.id)]), ...CARS.map((c) => [c.id + '+', statsFor(c.id, 'turbo', mid)]),
  ['maxed', statsFor('rally', 'ev', full, 'gold')]];
let failed = 0;
for (let i = 0; i < LEVELS.length; i++) {
  const results = builds.map(([n, s]) => [n, drive(i, s)]);
  // every road's unlock target must be reachable with some car
  if (!results.some(([, d]) => d >= goalFor(i))) failed++;
  console.log(`${String(i + 1).padStart(2)} ${LEVELS[i].name.padEnd(14)} goal ${goalFor(i)} |`, results.map(([n, d]) => `${n}:${d}`).join(' '));
}
console.log(failed ? `${failed} road(s) cannot reach their target` : 'All unlock targets reachable');
process.exit(failed ? 1 : 0);
