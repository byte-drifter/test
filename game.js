import { CARS, ENGINES, PARTS, MAX_PART, LEVELS, HATS, PAINTS, WHEELS, goalFor, partCost, coinValue, makeTrack, statsFor, makeCar, step, stunts, makeStunts } from './shared.js';
import { scenery, ground, weatherFx, coin as drawCoin, fuelCan, drawCar, drawWheel, drawEngine, hat as drawHat } from './art.js';
import { f4t, embedded } from './free4talk.js';
import { room, hooks, host, hostId, people, eligible, announce, colorOf, configure, startRace, endRace, report, PRIZES, MAX_RACERS, DURATIONS } from './race.js';

const $ = (s) => document.querySelector(s);
const cv = $('#cv'), ctx = cv.getContext('2d'), menu = $('#menu');

// Progress stays on this device. No names or accounts.
const KEY = 'ridge-rush-save';
const fresh = { coins: 0, unlocked: 0, record: {}, car: 'buggy', engine: 'stock', cars: ['buggy'], engines: ['stock'], parts: {},
  hat: 'none', paint: 'plain', hats: ['none'], paints: ['plain'], wheel: 'stock', wheels: ['stock'] };
let me = fresh;
try { me = { ...fresh, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* storage blocked or empty */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* storage blocked */ } };

let game = null, view = '';
const input = { gas: false, brake: false };

const SHOP = { car: CARS, engine: ENGINES, hat: HATS, paint: PAINTS, wheel: WHEELS };
// Everything that changes how a car looks.
const myLook = () => ({ hat: me.hat, paint: me.paint, wheels: me.wheel, engine: me.engine, parts: me.parts[me.car] || {} });
const myStats = () => statsFor(me.car, me.engine, me.parts[me.car], me.wheel);
function shop(kind, id) {
  if (kind === 'part') {
    const parts = (me.parts[me.car] ||= {});
    const lvl = parts[id] || 0;
    if (lvl >= MAX_PART || me.coins < partCost(id, lvl)) return;
    me.coins -= partCost(id, lvl);
    parts[id] = lvl + 1;
  } else {
    const item = SHOP[kind].find((i) => i.id === id);
    const owned = me[kind + 's'];
    if (!owned.includes(id)) {
      if (me.coins < item.price) return;
      me.coins -= item.price;
      owned.push(id);
    }
    me[kind] = id;
  }
  save();
}

// ---------- helpers ----------
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(Boolean));
  return n;
}
const btn = (label, onclick, cls = '', disabled = false) => el('button', { textContent: label, onclick, className: cls, disabled });
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2200);
}

// ---------- menus ----------
function screen(name, title, back, ...kids) {
  const changed = view !== name;
  view = name;
  if (changed) announce();
  $('#hud').hidden = true; menu.hidden = false;
  menu.className = name;
  menu.replaceChildren(el('div', { className: 'wrap' },
    el('div', { className: 'top' }, back ? btn('← Back', back) : el('span'), el('b', { textContent: `🪙 ${me.coins}` })),
    el('h1', { textContent: title }), ...kids));
}

// The player's own car in its current costume, on a little hill.
function showcase() {
  const c = el('canvas', { className: 'showcase', width: 640, height: 260 });
  const g = c.getContext('2d'), stats = myStats(), S = 205 / (stats.wheel + 2.25);
  g.fillStyle = '#4ea83a'; g.beginPath(); g.ellipse(320, 310, 420, 105, 0, 0, 7); g.fill();
  drawCar(g, { x: 320, y: 230 - (0.45 + stats.wheel) * S, a: 0, stats, look: myLook() }, S);
  return c;
}

function home() {
  screen('home', 'RIDGE RUSH', null, showcase(), el('div', { className: 'big' },
    btn('▶ Play', levels, 'green'),
    btn('🏁 Race the room', lobby, 'gold'),
    btn('🔧 Garage', garage)));
}

function levels() {
  screen('levels', 'ROADS', home, el('p', { textContent: 'Every road is endless. Drive the target distance to unlock the next one.' }),
    el('div', { className: 'grid' }, ...LEVELS.map((l, i) => {
      const locked = i > me.unlocked;
      return el('div', { className: 'card' },
        el('b', { textContent: `${i + 1}. ${l.name}` }),
        el('span', { textContent: `Best ${me.record[i] || 0} m · target ${goalFor(i)} m` }),
        btn(locked ? '🔒 Locked' : 'Drive', () => startSolo(i), 'green', locked));
    })));
}

// Small picture for a garage card. `paint` draws around (0, 0).
function picture(paint) {
  const c = el('canvas', { className: 'thumb', width: 260, height: 160 });
  const g = c.getContext('2d');
  g.translate(130, 80);
  paint(g);
  return c;
}
const carPicture = (carId, look) => {
  const stats = statsFor(carId), S = 150 / (stats.base + 1.7);
  return picture((g) => drawCar(g, { x: 0, y: 75 - (0.5 + stats.wheel) * S, a: 0, stats, look }, S));
};
const PICTURES = {
  car: (it) => carPicture(it.id, myLook()),
  paint: (it) => carPicture(me.car, { ...myLook(), paint: it.id }),
  wheel: (it) => picture((g) => drawWheel(g, it.id, 56, 0.3, me.parts[me.car]?.tires || 0)),
  engine: (it) => picture((g) => { g.translate(0, 55); drawEngine(g, it.id, 145); }),
  hat: (it) => picture((g) => {
    g.translate(0, 35); g.fillStyle = '#ffd7a8'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(14, -3, 5, 0, 7); g.fill();
    drawHat(g, it.id, 0, 0, 34);
  }),
  motor: () => picture((g) => { g.translate(0, 55); drawEngine(g, me.engine, 135, 8); }),
  susp: () => picture((g) => {
    g.strokeStyle = '#ef4444'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -65);
    for (let k = 1; k <= 8; k++) g.lineTo(k % 2 ? 36 : -36, -65 + k * 14.5);
    g.lineTo(0, 66); g.stroke();
  }),
  tires: () => picture((g) => drawWheel(g, 'offroad', 56, 0, 8)),
  tank: () => picture((g) => fuelCan(g, 0, -55, 120, 0)),
};

function garage() {
  const parts = me.parts[me.car] || {};
  const buy = (kind, id) => { shop(kind, id); garage(); };
  const item = (kind, it, owned, info) => {
    const has = owned.includes(it.id), on = me[kind] === it.id;
    return el('div', { className: 'card' + (on ? ' on' : '') },
      PICTURES[kind](it),
      el('b', { textContent: it.name }), el('span', { textContent: info }),
      btn(on ? 'Equipped' : has ? 'Equip' : `Buy 🪙${it.price}`, () => buy(kind, it.id),
        has ? '' : 'gold', on || (!has && me.coins < it.price)));
  };
  screen('garage', 'GARAGE', home, showcase(),
    el('h2', { textContent: `Upgrades for ${CARS.find((c) => c.id === me.car).name}` }),
    el('div', { className: 'grid' }, ...Object.entries(PARTS).map(([id, p]) => {
      const lvl = parts[id] || 0, max = lvl >= MAX_PART;
      return el('div', { className: 'card' },
        PICTURES[id](),
        el('b', { textContent: p.name }), el('span', { textContent: '■'.repeat(lvl) + '□'.repeat(MAX_PART - lvl) }),
        btn(max ? 'MAX' : `🪙${partCost(id, lvl)}`, () => buy('part', id), 'gold', max || me.coins < partCost(id, lvl)));
    })),
    el('h2', { textContent: 'Wheels' }),
    el('div', { className: 'grid' }, ...WHEELS.map((w) => item('wheel', w, me.wheels, `Grip x${w.grip.toFixed(2)}`))),
    el('h2', { textContent: 'Driver costumes' }),
    el('div', { className: 'grid' }, ...HATS.map((h) => item('hat', h, me.hats, 'Worn by your driver'))),
    el('h2', { textContent: 'Paint jobs' }),
    el('div', { className: 'grid' }, ...PAINTS.map((p) => item('paint', p, me.paints, 'Seen by the whole room'))),
    el('h2', { textContent: 'Cars' }),
    el('div', { className: 'grid' }, ...CARS.map((c) => item('car', c, me.cars, `Power ${c.power} · Top ${c.speed} · Tank ${c.tank}`))),
    el('h2', { textContent: 'Engines' }),
    el('div', { className: 'grid' }, ...ENGINES.map((e) => item('engine', e, me.engines, `Power x${e.power} · Speed x${e.speed} · Fuel use x${e.burn}`))),
    el('h2', { textContent: 'Start over' }),
    btn('Reset progress', (e) => {
      if (e.target.dataset.sure) { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } location.reload(); }
      e.target.dataset.sure = '1'; e.target.textContent = 'Tap again to erase everything';
    }));
}

// ---------- multiplayer ----------
const driver = (id, extra = '') => el('div', { className: 'driver' },
  f4t.profile('avatar', id, { width: '32px', height: '32px' }),
  f4t.profile('name', id, { color: '#ffffff', fontSize: '14px', fontWeight: 'bold' }),
  el('span', { textContent: extra }));

const STATE_TEXT = { lobby: 'in lobby', menu: 'in menus', solo: 'playing a level', race: 'racing' };
let drawn = '';

function lobby() {
  if (!embedded || !f4t.ready) return toast('Open inside Free4Talk to race');
  const isHost = host(), all = people();
  const stateOf = (id) => (id === f4t.me.id ? 'lobby' : room.peers.get(id) || 'menu');
  const count = eligible().length;
  // Only rebuild when something changed, so profile frames and buttons stay put.
  const signature = JSON.stringify([isHost, hostId(), all.map((id) => [id, stateOf(id), room.wins.get(id)]), room.level, room.fair, room.duration, !!room.race, me.coins]);
  if (view === 'lobby' && signature === drawn) return;
  drawn = signature;
  const select = el('select', { disabled: !isHost || !!room.race, onchange: (e) => configure({ level: +e.target.value }) },
    ...LEVELS.map((l, i) => el('option', { value: i, textContent: `${i + 1}. ${l.name}` })));
  select.value = room.level;
  const start = room.race
    ? [el('p', { textContent: 'Race in progress…' }), isHost ? btn('End race now', endRace, 'gold') : null]
    : isHost
      ? [btn('START RACE', startRace, 'green', count < 2),
        count < 2 ? el('p', { textContent: all.length < 2 ? 'Waiting for another player to open Ridge Rush.' : 'The others are mid-level. Start unlocks when they finish.' }) : null]
      : [el('p', { textContent: 'Waiting for the host to start…' })];
  screen('lobby', 'RACE LOBBY', home,
    el('h2', { textContent: `Players (${all.length}) · max ${MAX_RACERS} per race` }),
    ...all.map((id) => driver(id, [id === hostId() && '👑 host', id === f4t.me.id && '(you)', STATE_TEXT[stateOf(id)], room.wins.get(id) && `🏆${room.wins.get(id)}`].filter(Boolean).join(' · '))),
    el('div', { className: 'big' }, select,
      btn(`Race time: ${room.duration}s · farthest wins`, () => configure({ duration: DURATIONS[(DURATIONS.indexOf(room.duration) + 1) % DURATIONS.length] }), '', !isHost || !!room.race),
      btn(room.fair ? 'Cars: same for everyone' : 'Cars: own garage', () => configure({ fair: !room.fair }), '', !isHost || !!room.race),
      ...start.filter(Boolean)));
}

const lobbyRefresh = () => { if (view === 'lobby') lobby(); };
hooks.change = lobbyRefresh;
hooks.state = () => (game ? (game.race ? 'race' : 'solo') : view === 'lobby' ? 'lobby' : 'menu');
hooks.go = (race) => {
  startGame(race.level, { race: true, fair: race.fair, duration: race.duration, delay: 3 });
  $('#racers').replaceChildren(...race.racers.map((id) => {
    const row = driver(id);
    row.style.borderColor = colorOf(id);
    row.dataset.id = id;
    return row;
  }));
};
hooks.pos = (id, m) => { if (game?.race && [m.x, m.y, m.a].every(Number.isFinite)) game.others.set(id, m); };
hooks.results = (results, starters) => {
  const place = results.findIndex((r) => r.id === f4t.me.id);
  // Stunt coins earned on the way count too.
  const prize = (place >= 0 && starters >= 2 ? PRIZES[place] || 10 : 0) + (game?.race ? game.bonus : 0);
  me.coins += prize; save();
  if (view !== 'game' || !game?.race) return lobbyRefresh(); // already left this race
  game = null;
  screen('results', 'RESULTS', null,
    ...(results.length ? results.map((r, i) => driver(r.id, `#${i + 1} · ${r.metres} m`)) : [el('p', { textContent: 'No distances recorded.' })]),
    el('h2', { textContent: `You won 🪙${prize}` }),
    el('div', { className: 'big' }, btn('Back to lobby', lobby, 'green'), btn('Menu', home)));
};

// ---------- driving ----------
function startSolo(level) {
  startGame(level, {});
}

function startGame(level, opts) {
  const track = makeTrack(level);
  // "Same for everyone" equalises performance; costume, paint and wheel style stay yours.
  const even = opts.race && opts.fair, fairParts = { motor: 3, susp: 3, tires: 3, tank: 3 };
  const stats = even ? statsFor('jeep', 'turbo', fairParts) : myStats();
  const look = even ? { ...myLook(), engine: 'turbo', parts: fairParts } : myLook();
  view = 'game';
  $('#racers').replaceChildren();
  game = { ...opts, level, track, look, record: me.record[level] || 0, car: makeCar(stats, track), taken: new Set(), cans: new Set(), others: new Map(),
    coins: 0, bonus: 0, far: 4, time: 0, clock: 0, st: makeStunts(), pops: [], fx: [], delay: opts.delay || 0, idle: 0, down: 0, sent: 0, over: false };
  input.gas = input.brake = false;
  menu.hidden = true; $('#hud').hidden = false; $('#banner').textContent = track.name;
  announce();
}

function burst(g, x, y, n, color) {
  for (let i = 0; i < n; i++) g.fx.push({ x, y, vx: (Math.random() - 0.5) * 9, vy: Math.random() * 7, age: 0, size: 0.12,
    color: color || ['#ff5d5d', '#ffd23f', '#4ade80', '#60a5fa', '#c084fc'][i % 5] });
}

function update(dt) {
  const g = game, c = g.car;
  if (g.delay > 0) {
    g.delay -= dt;
    $('#banner').textContent = g.delay > 0 ? Math.ceil(g.delay) : 'GO!';
    return;
  }
  if (f4t.minimized && !g.race) return;
  g.clock += dt;
  for (const p of g.fx) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 9 * dt; }
  g.fx = g.fx.filter((p) => p.age < 0.8);
  for (const p of g.pops) p.age += dt;
  g.pops = g.pops.filter((p) => p.age < 1.8);
  if (g.over) return;
  g.time += dt;
  g.track.extend(c.x);
  step(c, g.track, input, dt);
  g.far = Math.max(g.far, c.x);
  const stunt = stunts(g.st, c, dt);
  if (stunt) {
    const gain = stunt.coins;
    g.bonus += gain;
    g.pops.push({ text: stunt.text, sub: `+${gain}`, age: 0 });
    if (stunt.flips) burst(g, c.x, c.y + 1, 30);
  }
  if (c.grounded && input.gas && Math.abs(c.vx) > 2 && Math.random() < 0.5)
    g.fx.push({ x: c.x - c.s.base / 2, y: g.track.height(c.x - c.s.base / 2), vx: -c.vx * 0.2 - 1, vy: 1 + Math.random() * 2, age: 0, color: g.track.dirt, size: 0.16 });
  if (g.far > 15) $('#banner').textContent = '';
  if (!g.race && g.level === me.unlocked && g.far >= goalFor(g.level) && me.unlocked < LEVELS.length - 1) {
    me.unlocked++; save();
    g.pops.push({ text: 'NEW ROAD!', sub: LEVELS[me.unlocked].name, age: 0 });
  }

  g.track.coins.forEach((coin, i) => {
    if (!g.taken.has(i) && Math.abs(coin.x - c.x) < 1.6 && Math.abs(g.track.height(coin.x) + 1.2 - c.y) < 2.5) { g.taken.add(i); g.coins++; burst(g, coin.x, g.track.height(coin.x) + 1.2, 4, '#ffe680'); }
  });
  g.track.fuel.forEach((f, i) => {
    if (!g.cans.has(i) && c.x >= f.x - 1) { g.cans.add(i); c.fuel = c.s.tank; }
  });

  if (g.race) {
    // In a race a crash or empty tank costs time instead of ending the run.
    g.idle = c.fuel <= 0 && Math.abs(c.vx) < 0.5 ? g.idle + dt : 0;
    g.down = c.crashed ? g.down + dt : 0;
    if (g.down > 1.5 || g.idle > 3) {
      g.st = makeStunts();
      g.car = Object.assign(makeCar(c.s, g.track, Math.max(4, c.x - (g.idle > 3 ? 0 : 3))), { fuel: Math.max(c.fuel, c.s.tank * 0.4) });
      g.down = g.idle = 0;
    }
    if ((g.sent += dt) > 0.1) {
      g.sent = 0;
      f4t.send(room.race?.racers || [], { type: 'POS', x: c.x, y: c.y, a: c.a, car: c.s.id, ...g.look }, 'UDP');
    }
    // Wall-clock time, so a throttled background tab gains nothing.
    if ((performance.now() - room.race.at) / 1000 - 3 >= g.duration) { g.over = true; $('#banner').textContent = "TIME'S UP!"; report(g.far); }
  } else {
    g.idle = c.fuel <= 0 && Math.abs(c.vx) < 0.5 ? g.idle + dt : 0;
    if (c.crashed) endSolo('CRASHED!');
    else if (g.idle > 1.5) endSolo('OUT OF FUEL!');
  }
}

function endSolo(text) {
  const g = game, metres = Math.floor(g.far), newBest = metres > g.record;
  g.over = true;
  $('#banner').textContent = text;
  // One-off bonus for every 250 m of road reached for the first time.
  const milestones = Math.max(0, Math.floor(metres / 250) - Math.floor(g.record / 250));
  const earned = g.coins * coinValue(g.level) + g.bonus + Math.floor(metres / 50) + milestones * 40 * (g.level + 1);
  me.coins += earned;
  me.record[g.level] = Math.max(g.record, metres);
  save();
  setTimeout(() => {
    if (game !== g) return; // a room race started meanwhile
    game = null;
    screen('over', text, null,
      el('h2', { textContent: `Distance ${metres} m${newBest ? ' · NEW BEST!' : ` · best ${g.record} m`}` }),
      el('h2', { textContent: `Stunts +🪙${g.bonus} · total +🪙${earned}` }),
      el('div', { className: 'big' },
        g.level < me.unlocked ? btn('Next road', () => startSolo(g.level + 1), 'green') : null,
        btn('Retry', () => startSolo(g.level), 'gold'), btn('Garage', garage), btn('Menu', home)));
  }, 1200);
}

$('#quit').onclick = () => {
  const g = game;
  if (!g) return;
  if (g.race) { if (!g.over) report(null); game = null; home(); }
  else if (!g.over) endSolo('RUN ENDED');
};

// ---------- drawing ----------
const resize = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; };
addEventListener('resize', resize); resize();

function draw() {
  const g = game, c = g.car, t = g.track, W = cv.width, H = cv.height;
  const S = Math.min(W / 18, H / 12);
  const camX = c.x - (W * 0.32) / S, camY = c.y;
  const sx = (x) => (x - camX) * S, sy = (y) => H * 0.55 - (y - camY) * S;
  const vw = { W, H, S, camX, sx, sy };
  scenery(ctx, t, vw, g.clock);
  ground(ctx, t, vw);
  if (!g.race && g.record > 30) { // your best so far: a small marker, not an end
    const px = sx(g.record), py = sy(t.height(g.record));
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(px - 0.04 * S, py - 1.4 * S, 0.08 * S, 1.4 * S);
    ctx.textAlign = 'center'; ctx.font = `bold ${0.45 * S}px monospace`; ctx.fillText('BEST', px, py - 1.55 * S);
  }
  t.coins.forEach((coin, i) => {
    if (!g.taken.has(i) && sx(coin.x) > -S && sx(coin.x) < W + S) drawCoin(ctx, sx(coin.x), sy(t.height(coin.x) + 1.2), S, g.clock);
  });
  t.fuel.forEach((f, i) => { if (!g.cans.has(i) && sx(f.x) < W + S) fuelCan(ctx, sx(f.x), sy(t.height(f.x) + 1.5), S, g.clock); });

  ctx.globalAlpha = 0.6;
  for (const [id, o] of g.others) {
    const stats = CARS.find((v) => v.id === o.car) || CARS[0];
    drawCar(ctx, { x: sx(o.x), y: sy(o.y), a: o.a, stats, spin: o.x / stats.wheel, look: o }, S);
    ctx.fillStyle = colorOf(id); ctx.beginPath(); ctx.arc(sx(o.x), sy(o.y + 2.3), 0.22 * S, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawCar(ctx, { x: sx(c.x), y: sy(c.y), a: c.a, stats: c.s, comp: c.comp, spin: c.spin, look: g.look }, S);
  if (g.race) { ctx.fillStyle = colorOf(f4t.me.id); ctx.beginPath(); ctx.arc(sx(c.x), sy(c.y + 2.3), 0.22 * S, 0, 7); ctx.fill(); }
  for (const p of g.fx) {
    ctx.globalAlpha = 1 - p.age / 0.8; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), p.size * S, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  weatherFx(ctx, t, vw, g.clock);
  g.pops.forEach((p, i) => {
    ctx.globalAlpha = Math.min(1, (1.8 - p.age) * 2); ctx.textAlign = 'center';
    ctx.font = `bold ${0.85 * S}px monospace`; ctx.lineWidth = 0.14 * S; ctx.strokeStyle = '#1a1a2e';
    const y = H * 0.3 + i * 1.5 * S - p.age * S;
    for (const [text, dy, color] of [[p.text, 0, '#ffd23f'], [p.sub, 0.85 * S, '#fff']]) { ctx.strokeText(text, W / 2, y + dy); ctx.fillStyle = color; ctx.fillText(text, W / 2, y + dy); }
  });
  ctx.globalAlpha = 1;

  $('#coins').textContent = `🪙 ${g.coins * (g.race ? 0 : coinValue(g.level)) + g.bonus}`;
  const left = g.race ? Math.max(0, Math.ceil(g.duration - Math.max(0, (performance.now() - (room.race?.at || 0)) / 1000 - 3))) : 0;
  $('#dist').textContent = g.race ? `${Math.floor(g.far)}m · ⏱${left}s` : `${Math.floor(g.far)}m`;
  const f = $('#fuel'), pct = (c.fuel / c.s.tank) * 100;
  f.style.width = pct + '%'; f.style.background = pct < 25 ? '#e0392f' : '#3aa655';
}

// ---------- input and loop ----------
for (const [id, key] of [['#gas', 'gas'], ['#brake', 'brake']]) {
  const b = $(id);
  const set = (v) => (e) => { e.preventDefault(); input[key] = v; b.classList.toggle('down', v); };
  b.addEventListener('pointerdown', set(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
const KEYS = { ArrowRight: 'gas', KeyD: 'gas', ArrowLeft: 'brake', KeyA: 'brake' };
addEventListener('keydown', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = true; });
addEventListener('keyup', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = false; });
addEventListener('blur', () => {
  input.gas = input.brake = false;
  document.querySelectorAll('.pedal').forEach((b) => b.classList.remove('down'));
});

let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  while (acc >= 1 / 60) { if (game) update(1 / 60); acc -= 1 / 60; }
  if (game) draw();
  requestAnimationFrame(frame);
}

f4t.connect();
home();
requestAnimationFrame(frame);
