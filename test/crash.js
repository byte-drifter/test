// Throws every vehicle onto its roof at several speeds and checks the wreck behaves.
import { CARS, LEVELS, statsFor, makeCar, makeTrack, step, throwDriver, stepDriver, breakWheel, stepWheel } from '../shared.js';

let bad = 0, worst = 0, slowest = 0, torn = 0, runs = 0;
for (let level = 0; level < LEVELS.length; level++) for (const car of CARS) for (const speed of [3, 10, 22]) {
  const t = makeTrack(level), c = makeCar(statsFor(car.id), t, 200);
  Object.assign(c, { y: t.height(200) + 3, a: Math.PI * 0.85, vx: speed });
  let d = null, w = null;
  for (let i = 0; i < 360; i++) {
    step(c, t, {}, 1 / 60);
    if (c.crashed && !d) { d = throwDriver(c, t.height(c.x)); if (c.lost >= 0) { w = breakWheel(c); torn++; } }
    if (d) stepDriver(d, t, 1 / 60, c);
    if (w) stepWheel(w, t, 1 / 60);
    if (c.crashed) worst = Math.max(worst, t.height(c.x) - c.y);
    if (![c.x, c.y, c.a, d?.x ?? 0, d?.y ?? 0, w?.x ?? 0].every(Number.isFinite)) bad++;
  }
  runs++;
  if (!d || d.y < t.height(d.x)) bad++;
  slowest = Math.max(slowest, Math.hypot(c.vx, c.vy));
}
console.log(`${runs} crashes, ${torn} lost a wheel, deepest ${worst.toFixed(2)} m, fastest after 6 s ${slowest.toFixed(1)} m/s`);
process.exit(bad ? 1 : 0);
