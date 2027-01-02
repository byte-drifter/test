// Game data, terrain and physics. Imported by the game and the tests.
export const CARS = [
  { id: 'buggy',   name: 'Sand Buggy',   price: 0,     color: '#cc6556', power: 8.0,  speed: 15, grip: 1.15, susp: 62, tank: 100, wheel: 0.50, base: 2.3, air: 4.0 },
  { id: 'bicycle', name: 'Mountain Bike', price: 700,  color: '#37928d', power: 7.6,  speed: 13, grip: 1.25, susp: 60, tank: 130, wheel: 0.55, base: 2.1, air: 5.6, head: [0, 1.25], stab: 2.2 },
  { id: 'scoot',   name: 'Pocket Kart',  price: 1500,   color: '#cda127', power: 8.8,  speed: 17, grip: 1.20, susp: 75, tank: 85,  wheel: 0.40, base: 2.0, air: 5.0 },
  { id: 'motorbike', name: 'Dirt Bike',   price: 3500, color: '#c7674b', power: 9.0,  speed: 21, grip: 1.30, susp: 70, tank: 90,  wheel: 0.52, base: 2.15, air: 5.4, head: [0, 1.25], stab: 2.2 },
  { id: 'pickup',  name: 'Farm Pickup',  price: 5000,  color: '#4b81c5', power: 9.4,  speed: 17, grip: 1.30, susp: 68, tank: 140, wheel: 0.56, base: 2.7, air: 3.4 },
  { id: 'quad',    name: 'Quad Bike',    price: 8000,  color: '#cc952d', power: 9.8,  speed: 18, grip: 1.45, susp: 66, tank: 115, wheel: 0.55, base: 2.2, air: 4.6, head: [0, 1.25], stab: 1.5 },
  { id: 'jeep',    name: 'Trail 4x4',    price: 12000,  color: '#4b955e', power: 10.2, speed: 19, grip: 1.50, susp: 64, tank: 130, wheel: 0.62, base: 2.5, air: 3.8 },
  { id: 'tractor', name: 'Tractor',      price: 18000, color: '#3d7c47', power: 11.2, speed: 15, grip: 1.75, susp: 62, tank: 180, wheel: 0.80, fr: 0.52, base: 2.7, air: 3.0, head: [-0.5, 1.4], stab: 1.3 },
  { id: 'monster', name: 'Big Stomper',  price: 25000,  color: '#87559c', power: 11.0, speed: 20, grip: 1.60, susp: 55, tank: 150, wheel: 0.85, base: 2.9, air: 3.6 },
  { id: 'bus',     name: 'School Bus',   price: 35000, color: '#cea128', power: 11.4, speed: 22, grip: 1.55, susp: 66, tank: 200, wheel: 0.58, base: 3.3, air: 3.0, head: [0.2, 1.6], stab: 1.3 },
  { id: 'rally',   name: 'Apex Rally',   price: 50000, color: '#2f9a9a', power: 12.2, speed: 27, grip: 1.55, susp: 80, tank: 140, wheel: 0.54, base: 2.6, air: 4.4 },
];

export const ENGINES = [
  { id: 'stock', name: 'Stock',        price: 0,     power: 1.00, speed: 1.00, burn: 1.00 },
  { id: 'sport', name: 'Sport I4',     price: 2000,   power: 1.10, speed: 1.08, burn: 1.05 },
  { id: 'turbo', name: 'Turbo',        price: 7000, power: 1.18, speed: 1.18, burn: 1.15 },
  { id: 'v8',    name: 'V8',           price: 18000,  power: 1.32, speed: 1.22, burn: 1.30 },
  { id: 'ev',    name: 'Electric',     price: 35000, power: 1.35, speed: 1.25, burn: 0.80 },
];

export const PARTS = {
  motor: { name: 'Engine tune', base: 300 },
  susp:  { name: 'Suspension',  base: 250 },
  tires: { name: 'Tires',       base: 260 },
  tank:  { name: 'Fuel tank',   base: 200 },
};
export const MAX_PART = 8;
export const partCost = (part, lvl) => Math.round(PARTS[part].base * Math.pow(1.65, lvl));
export const coinValue = (level) => 1 + Math.floor(level / 4);

const L = (name, rough, gravity, sky, ground, dirt) => ({ name, rough, gravity, sky, ground, dirt });
export const LEVELS = [
  L('Green Meadow', 0.25, 10,  '#a9c9dd', '#6f8f4e', '#79573a'),
  L('Rolling Farms', 0.32, 10,  '#b6cedb', '#8a9354', '#80603f'),
  L('Dune Sea', 0.38, 10,  '#e3cdaa', '#cbab72', '#a98555'),
  L('Pine Ridge', 0.45, 10,  '#b3c7cc', '#55704a', '#574333'),
  L('Red Canyon', 0.52, 10,  '#dfbda6', '#a8684a', '#7d4a36'),
  L('Frozen Pass', 0.55, 10,  '#cbd8e2', '#e4ebef', '#8799a8'),
  L('Night City', 0.58, 10,  '#222a42', '#565b63', '#383d45'),
  L('Swamp Run', 0.62, 10,  '#aab39a', '#5d6b40', '#433c2a'),
  L('Volcano Road', 0.68, 10,  '#574040', '#463d3b', '#5a3226'),
  L('Moon Base', 0.70, 4.5, '#0a0d18', '#a6a8ad', '#66686f'),
  L('Mars Flats', 0.72, 6,   '#cf9a7d', '#9c5b42', '#6f3d2c'),
  L('Summit King', 0.78, 10,  '#a8bdd6', '#9aa2a6', '#5c6068'),
];

export const goalFor = (index) => 300 + index * 50;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RAMP_GAP = 130;

// What makes each road feel different underneath the wheels (metres).
const fract = (v) => v - Math.floor(v);
const hump = (x, every, width, high) => { const u = fract(x / every) * every; return u < width ? high * Math.sin((Math.PI * u) / width) ** 2 : 0; };
const SHAPES = [
  (x) => 0.25 * Math.sin(x / 13),                                        // meadow: gentle rolls
  (x) => hump(x, 23, 5, 0.3) + hump(x + 9, 61, 14, 0.9),                 // farms: field banks
  (x) => 1.3 * Math.sin(x / 11) * Math.sin(x / 37),                      // dunes: long smooth sand
  (x) => hump(x, 9.5, 1.6, 0.16) + hump(x, 71, 16, 1.1),                 // pine: roots and knolls
  (x) => 1.5 * Math.tanh(3.5 * Math.sin(x / 21)),                        // canyon: ledges
  (x) => 0.9 * Math.sin(x / 17) + hump(x, 53, 10, 0.5),                  // frozen: snow drifts
  (x) => hump(x, 31, 2.2, 0.28) - hump(x + 12, 97, 6, 0.5),              // city: speed humps and dips
  (x) => 0.09 * Math.sin(x * 1.3) - hump(x, 27, 7, 0.55),                // swamp: ruts and mud holes
  (x) => hump(x, 41, 8, 0.8) - hump(x + 20, 67, 5, 0.6),                 // volcano: lava ridges
  (x) => -hump(x, 29, 11, 1.1) + hump(x + 11, 29, 3, 0.35),              // moon: craters
  (x) => 0.18 * Math.sin(x * 0.9) * Math.sin(x / 7) + hump(x, 47, 12, 0.9), // mars: rocky rises
  (x) => 0.07 * Math.sin(x * 1.1) + 0.5 * Math.abs(Math.sin(x / 19)) - 0.25, // summit: broken stone
];

// ---------- crash physics ----------
const slopeAt = (track, x) => Math.atan((track.height(x + 0.3) - track.height(x - 0.3)) / 0.6);

// The driver is not bolted in: they carry on with the speed their seat had at impact.
export function throwDriver(car, ground) {
  const v = car.free || car, seat = car.s.head || [-0.2, 1.05];
  const ry = Math.sin(car.a) * seat[0] + Math.cos(car.a) * seat[1] * 0.6;
  const rx = Math.cos(car.a) * seat[0] - Math.sin(car.a) * seat[1] * 0.6;
  return {
    x: car.x + rx, y: Math.max(car.y + ry, ground + 0.7),
    vx: Math.max(1.5, v.vx - car.w * ry + 0.8), vy: Math.max(2.8, v.vy + car.w * rx + 2.8),
    a: car.a, w: Math.max(-9, Math.min(9, car.w - 3 - v.vx * 0.25)), time: 0, down: false, rest: 0, hit: 0,
  };
}
// Gravity, air drag, a lossy bounce, and friction against the road.
export function stepDriver(d, track, dt, wreck) {
  d.time += dt; d.hit = 0;
  d.vy -= track.gravity * dt;
  d.vx -= d.vx * 0.06 * dt;
  d.x = Math.max(1, d.x + d.vx * dt); d.y += d.vy * dt; d.a += d.w * dt;
  const ground = track.height(d.x) + 0.24;
  d.down = d.y <= ground + 0.03;
  if (d.y <= ground) {
    const slope = slopeAt(track, d.x);
    d.y = ground;
    if (d.vy < -2.5) { d.hit = -d.vy; d.vy = -d.vy * 0.3; d.vx *= 0.8; d.w *= 0.6; } else d.vy = 0;
    const friction = track.gravity * 0.75 * dt;
    d.vx -= Math.sign(d.vx) * Math.min(Math.abs(d.vx), friction) + Math.sin(slope) * track.gravity * 0.4 * dt;
    if (Math.abs(d.vx) < 0.35 && Math.abs(slope) < 0.6) d.vx = 0;
    // settle flat along the road
    const flat = Math.round((d.a - slope - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2 + slope;
    d.w += ((flat - d.a) * 30 - d.w * 8) * dt;
  }
  // the wreck is solid: it shoves a body lying under it out of the way
  if (wreck && d.down) {
    const gap = d.x - wreck.x, room = wreck.s.base / 2 + 0.9;
    if (Math.abs(gap) < room && Math.abs(wreck.y - d.y) < 1.6) d.x += (gap < 0 ? -1 : 1) * Math.min(room - Math.abs(gap), 3 * dt);
  }
  d.rest = d.down && !d.vx ? d.rest + dt : 0;
}

// A wheel that has broken off: it rolls, bounces, and runs away down slopes.
export function breakWheel(car) {
  const i = car.lost, half = car.s.base / 2, lx = i ? half : -half;
  return {
    x: car.x + Math.cos(car.a) * lx, y: car.y + Math.sin(car.a) * lx, r: i ? car.s.fr || car.s.wheel : car.s.wheel,
    vx: (car.free || car).vx + (i ? 2.5 : -1.5), vy: Math.max(3, car.vy + 4), a: 0, hit: 0,
  };
}
export function stepWheel(w, track, dt) {
  w.vy -= track.gravity * dt; w.hit = 0;
  w.x = Math.max(1, w.x + w.vx * dt); w.y += w.vy * dt;
  const ground = track.height(w.x) + w.r;
  if (w.y <= ground) {
    w.y = ground;
    if (w.vy < -2) { w.hit = -w.vy; w.vy = -w.vy * 0.55; } else w.vy = 0;
    // a rolling disc gets two thirds of the pull of the slope
    w.vx -= (Math.sin(slopeAt(track, w.x)) * track.gravity * (2 / 3) + w.vx * 0.35) * dt;
  }
  w.a -= (w.vx / w.r) * dt;
}

export function makeTrack(index) {
  const lv = LEVELS[index];
  const r = rng(1009 + index * 7919);
  const waves = [[47, 0.45], [23, 0.35], [11, 0.20]].map(([len, share]) => ({
    k: (Math.PI * 2) / (len * (0.85 + r() * 0.3)),
    share, p: r() * Math.PI * 2,
  }));
  // The road never ends. Hills get steeper and much taller the farther you drive;
  // steepness levels off so a well-upgraded car can always keep going.
  const height = (x) => {
    if (x <= 10) return 0;
    const ease = Math.min(1, (x - 10) / 60);
    const steep = Math.min(0.68, lv.rough * (0.7 + x / 2500));
    let y = 0;
    for (const w of waves) y += (steep * w.share / w.k) * Math.sin(w.k * x + w.p);
    y += Math.min(7, x / 220) * Math.sin((x * Math.PI * 2) / 190);
    y += SHAPES[index](x);
    y *= ease;
    // Kickers: a curved run-up and a rounded back side, for air time and flips.
    const u = ((x + 40) % RAMP_GAP) - 100;
    if (x > 150 && u > -18 && u < 6) {
      const h = 2.4 + Math.min(1, x / 2000);
      y += u <= 0 ? h * (u / 18 + 1) ** 2 : h * (0.5 + 0.5 * Math.cos((Math.PI * u) / 6));
    }
    return y;
  };
  const coins = [], fuel = [];
  let coinAt = 25, fuelAt = 110 + index * 8;
  const extend = (x) => {
    for (; coinAt < x + 200; coinAt += 34 + r() * 22)
      for (let i = 0; i < 3; i++) coins.push({ x: coinAt + i * 1.6 });
    for (; fuelAt < x + 300; fuelAt += Math.min(330, 110 + index * 8 + fuelAt / 12)) fuel.push({ x: fuelAt });
  };
  extend(0);
  return { ...lv, index, height, coins, fuel, extend };
}

export const COLORS = [
  { id: 'factory', name: 'Factory', hex: null, price: 0 },
  { id: 'coral',   name: 'Coral Red', hex: '#e16161', price: 250 },
  { id: 'sunny',   name: 'Sunny Gold', hex: '#d7a62b', price: 250 },
  { id: 'sky',     name: 'Sky Blue', hex: '#57b1d9', price: 250 },
  { id: 'mint',    name: 'Mint Pop', hex: '#48b9ab', price: 350 },
  { id: 'lime',    name: 'Lime Zest', hex: '#7eaf33', price: 350 },
  { id: 'violet',  name: 'Berry Pop', hex: '#a063da', price: 450 },
  { id: 'pink',    name: 'Bubblegum', hex: '#dc7bae', price: 450 },
  { id: 'navy',    name: 'Midnight', hex: '#232a36', price: 600 },
  { id: 'snow',    name: 'Pearl White', hex: '#f1f5f9', price: 600 },
];

export const MOD_SLOTS = {
  spoiler: { name: 'Rear Wing',    icon: '🪽' },
  bumper:  { name: 'Front Bumper', icon: '🛡' },
  roof:    { name: 'Roof Gear',    icon: '💡' },
  boost:   { name: 'Exhaust Kit',  icon: '🔥' },
};

export const MODS = {
  spoiler: [
    { id: 'none',   name: 'None',       price: 0,    desc: 'Clean tail',            power: 0,    grip: 0,    air: 0,    speed: 0 },
    { id: 'lip',    name: 'Lip Wing',   price: 600,  desc: 'Subtle grip boost',     power: 0,    grip: 0.03, air: 0.02, speed: 0.01 },
    { id: 'gt',     name: 'GT Wing',    price: 2200, desc: 'Big aero downforce',    power: 0,    grip: 0.06, air: 0.05, speed: 0.02 },
    { id: 'rocket', name: 'Jet Wing',   price: 6500, desc: 'Twin thruster wing',    power: 0.04, grip: 0.07, air: 0.08, speed: 0.04 },
  ],
  bumper: [
    { id: 'none', name: 'Standard',     price: 0,    desc: 'Factory nose',          power: 0,    grip: 0,    air: 0,    speed: 0 },
    { id: 'bull', name: 'Bull Bar',     price: 700,  desc: 'Trail steel guard',     power: 0,    grip: 0.02, air: 0,    speed: 0 },
    { id: 'plow', name: 'Aero Lip',     price: 1900, desc: 'Low racing splitter',   power: 0.01, grip: 0.04, air: 0.02, speed: 0.02 },
    { id: 'ram',  name: 'Spike Ram',    price: 4500, desc: 'Heavy stunt wedge',     power: 0.03, grip: 0.05, air: 0,    speed: 0.01 },
  ],
  roof: [
    { id: 'none',   name: 'Clean Roof', price: 0,    desc: 'Open top view',         power: 0,    grip: 0,    air: 0,    speed: 0 },
    { id: 'scoop',  name: 'Air Scoop',  price: 900,  desc: 'Rally intake hood',     power: 0.02, grip: 0,    air: 0,    speed: 0.02 },
    { id: 'lights', name: 'Light Bar',  price: 1800, desc: 'Bright quad beams',     power: 0,    grip: 0.01, air: 0,    speed: 0.01 },
    { id: 'rack',   name: 'Cargo Rack', price: 3200, desc: 'Spare tire & pack',     power: 0,    grip: 0.03, air: 0,    speed: 0 },
    { id: 'beacon', name: 'Siren Bar',  price: 5500, desc: 'Flashing patrol LEDs',  power: 0.02, grip: 0.02, air: 0.03, speed: 0.02 },
  ],
  boost: [
    { id: 'none',        name: 'Stock Pipe',   price: 0,    desc: 'Single exhaust',       power: 0,    grip: 0,    air: 0,    speed: 0 },
    { id: 'dual',        name: 'Twin Chrome',  price: 1100, desc: 'Angled dual tips',     power: 0.02, grip: 0,    air: 0,    speed: 0.02 },
    { id: 'turbo_stack', name: 'Sky Stacks',   price: 3800, desc: 'Vertical rigs + fire', power: 0.04, grip: 0,    air: 0.02, speed: 0.03 },
    { id: 'nitro',       name: 'Nitro Tanks',  price: 8500, desc: 'Twin NOS bottles',     power: 0.07, grip: 0,    air: 0.04, speed: 0.05 },
  ],
};

export const GIFT_KINDS = [
  { id: 'pouch',  name: 'Coin Pouch', icon: '💰', color: '#f59e0b' },
  { id: 'box',    name: 'Gift Box',   icon: '🎁', color: '#ec4899' },
  { id: 'party',  name: 'Party Pop',  icon: '🎉', color: '#8b5cf6' },
  { id: 'fuel',   name: 'Fuel Treat', icon: '⛽', color: '#ef4444' },
  { id: 'trophy', name: 'Trophy Tip', icon: '🏆', color: '#eab308' },
  { id: 'rocket', name: 'Boost Gift', icon: '🚀', color: '#06b6d4' },
];
export const GIFT_AMOUNTS = [50, 100, 250, 500, 1000];
export const GIFT_NOTES = [
  'Good luck! 🍀',
  'Nice drive! 🔥',
  'Upgrade time! 🔧',
  'GG! Well raced! 🏁',
  'Enjoy the coins! ✨',
  'You got this! 💪',
];

export const RANKS = [
  { name: 'Rookie',       icon: '🌱', xp: 0 },
  { name: 'Trail Scout',  icon: '🧭', xp: 600 },
  { name: 'Hill Climber', icon: '⛰', xp: 1800 },
  { name: 'Stunt Pro',    icon: '🤸', xp: 4000 },
  { name: 'Ridge Ace',    icon: '⚡', xp: 8000 },
  { name: 'Summit Star',  icon: '🌟', xp: 14000 },
  { name: 'Apex Legend',  icon: '👑', xp: 24000 },
];

export function rankInfo(stats, clearedRoads = 0) {
  const s = stats || {};
  const xp = Math.floor(
    (s.totalDist || 0) * 0.6 +
    (s.flips || 0) * 90 +
    clearedRoads * 400 +
    (s.wins || 0) * 500 +
    (s.giftsSent || 0) * 120
  );
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) idx = i;
  const cur = RANKS[idx], next = RANKS[idx + 1] || null;
  const pct = next ? Math.min(100, Math.round(((xp - cur.xp) / (next.xp - cur.xp)) * 100)) : 100;
  return { ...cur, level: idx + 1, xp, next, pct };
}

export const ACHIEVEMENTS = [
  { id: 'first',    icon: '🚗', name: 'First Drive',     desc: 'Finish your first run',      check: (me, st) => (st.runs || 0) >= 1 },
  { id: 'dist500',  icon: '🛣', name: 'Road Runner',     desc: 'Drive 500m in one run',      check: (me, st) => (st.bestRun || 0) >= 500 },
  { id: 'dist1k',   icon: '🏔', name: 'Summit Chaser',   desc: 'Drive 1,000m in one run',    check: (me, st) => (st.bestRun || 0) >= 1000 },
  { id: 'flip1',    icon: '🔄', name: 'Flip Starter',    desc: 'Land your first flip',       check: (me, st) => (st.flips || 0) >= 1 },
  { id: 'flip10',   icon: '🤸', name: 'Acrobat',         desc: 'Land 10 total flips',        check: (me, st) => (st.flips || 0) >= 10 },
  { id: 'air3',     icon: '🦅', name: 'Sky High',        desc: '3.0s+ air time stunt',       check: (me, st) => (st.bestAir || 0) >= 3 },
  { id: 'roads4',   icon: '🗺', name: 'Explorer',        desc: 'Clear 4 different roads',    check: (me) => LEVELS.filter((_, i) => (me.record?.[i] || 0) >= goalFor(i)).length >= 4 },
  { id: 'roads12',  icon: '🏆', name: 'World King',      desc: 'Clear all 12 roads',         check: (me) => LEVELS.filter((_, i) => (me.record?.[i] || 0) >= goalFor(i)).length >= LEVELS.length },
  { id: 'mods',     icon: '🛠', name: 'Custom Builder',  desc: 'Own 3+ attachable mods',     check: (me) => Object.values(me.ownedMods || {}).reduce((n, a) => n + Math.max(0, (a?.length || 1) - 1), 0) >= 3 },
  { id: 'rich',     icon: '💰', name: 'Coin Collector',  desc: 'Earn 10,000 lifetime coins', check: (me, st) => (st.totalCoins || 0) >= 10000 },
  { id: 'gift',     icon: '🎁', name: 'Generous Driver', desc: 'Send a gift in the room',    check: (me, st) => (st.giftsSent || 0) >= 1 },
  { id: 'win',      icon: '🥇', name: 'Room Champion',   desc: 'Win a multiplayer race',     check: (me, st) => (st.wins || 0) >= 1 },
];

export const WHEELS = [
  { id: 'stock', name: 'Standard', price: 0, grip: 1.00 },
  { id: 'offroad', name: 'Off-road', price: 1500, grip: 1.05 },
  { id: 'chrome', name: 'Chrome spokes', price: 3000, grip: 1.03 },
  { id: 'neon', name: 'Neon rims', price: 6000, grip: 1.06 },
  { id: 'spiked', name: 'Spiked', price: 9000, grip: 1.10 },
  { id: 'gold', name: 'Gold rims', price: 20000, grip: 1.12 },
];
export const HATS = [
  { id: 'none', name: 'No hat', price: 0 }, { id: 'cap', name: 'Cap', price: 300 },
  { id: 'helmet', name: 'Racing helmet', price: 800 }, { id: 'cowboy', name: 'Cowboy hat', price: 1500 },
  { id: 'wizard', name: 'Wizard hat', price: 3000 }, { id: 'ninja', name: 'Ninja band', price: 4500 },
  { id: 'crown', name: 'Gold crown', price: 10000 },
];
export const PAINTS = [
  { id: 'plain', name: 'Factory', price: 0 }, { id: 'stripes', name: 'Stripes', price: 500 },
  { id: 'checker', name: 'Checker', price: 1200 }, { id: 'stars', name: 'Stars', price: 2500 },
  { id: 'flames', name: 'Flames', price: 5000 }, { id: 'gold', name: 'Solid gold', price: 20000 },
];

// Watches one car for air time and flips; pays out only after a safe landing.
export function makeStunts() { return { air: 0, spin: 0, last: 0, landed: null, wait: 0 }; }
export function stunts(st, c, dt) {
  if (c.crashed) { Object.assign(st, makeStunts()); return null; }
  if (!c.grounded) {
    if (st.air === 0) st.last = c.a;
    st.air += dt; st.spin += c.a - st.last; st.last = c.a;
    return null;
  }
  if (st.air > 0) {
    const flips = Math.floor((Math.abs(st.spin) + 1.3) / (Math.PI * 2));
    if (st.air > 0.7 || flips) {
      st.landed = { air: st.air, flips: (st.landed?.flips || 0) + flips, back: st.spin > 0 };
      st.wait = 0.35;
    }
    st.air = 0; st.spin = 0;
  }
  if (st.landed && (st.wait -= dt) <= 0) {
    const { air, flips, back } = st.landed;
    st.landed = null;
    const coins = Math.round(air * 4) + flips * (back ? 20 : 25);
    const text = flips ? `${flips > 1 ? flips + 'x ' : ''}${back ? 'BACKFLIP' : 'FRONT FLIP'}!` : `AIR TIME ${air.toFixed(1)}s`;
    return { coins, text, flips };
  }
  return null;
}

export function statsFor(carId, engineId = 'stock', parts = {}, wheelId = 'stock', mods = {}) {
  const c = CARS.find((v) => v.id === carId) || CARS[0];
  const e = ENGINES.find((v) => v.id === engineId) || ENGINES[0];
  const p = { motor: 0, susp: 0, tires: 0, tank: 0, ...parts };
  let mp = 0, mg = 0, ma = 0, ms = 0;
  if (mods && typeof mods === 'object') {
    for (const slot of Object.keys(MODS)) {
      const m = MODS[slot].find((v) => v.id === mods[slot]);
      if (m) { mp += m.power; mg += m.grip; ma += m.air; ms += m.speed; }
    }
  }
  return {
    ...c,
    power: c.power * e.power * (1 + 0.05 * p.motor + mp),
    speed: c.speed * e.speed * (1 + 0.03 * p.motor + ms),
    grip: c.grip * (1 + 0.06 * p.tires + mg) * (WHEELS.find((w) => w.id === wheelId) || WHEELS[0]).grip,
    susp: c.susp * (1 + 0.04 * p.susp),
    damp: 7 + 0.7 * p.susp,
    tank: c.tank * (1 + 0.1 * p.tank),
    air: c.air * (1 + ma),
    burn: 4.2 * e.burn,
  };
}

export function makeCar(stats, track, x = 4) {
  return {
    s: stats, x, y: track.height(x) + stats.wheel + 0.55, vx: 0, vy: 0, a: 0, w: 0,
    fuel: stats.tank, crashed: false, lost: -1, hit: 0, free: null, grounded: false, spin: 0, comp: [0, 0],
  };
}

// local car coords -> world offset
const rot = (c, lx, ly) => [lx * Math.cos(c.a) - ly * Math.sin(c.a), lx * Math.sin(c.a) + ly * Math.cos(c.a)];
export const DROP = 0.45;

export function step(c, track, input, dt) {
  const n = 8, h = dt / n;
  c.hit = 0;
  for (let i = 0; i < n; i++) sub(c, track, input, h);
}

function sub(c, track, input, dt) {
  const s = c.s;
  const gas = !c.crashed && c.fuel > 0 && input.gas ? 1 : 0;
  const brake = !c.crashed && input.brake ? 1 : 0;
  let fx = 0, fy = -track.gravity, torque = 0;
  c.grounded = false;
  const wasCrashed = c.crashed;
  let impact = 0;

  const contact = (lx, ly, radius, k, damp, wheelIndex) => {
    const [rx, ry] = rot(c, lx, ly);
    const px = c.x + rx, py = c.y + ry;
    const gy = track.height(px);
    const slope = (track.height(px + 0.1) - track.height(px - 0.1)) / 0.2;
    const len = Math.hypot(1, slope);
    const pen = radius - (py - gy) / len;
    if (wheelIndex >= 0) c.comp[wheelIndex] = Math.max(0, Math.min(pen, radius));
    if (pen <= 0) return;
    const nx = -slope / len, ny = 1 / len, tx = ny, ty = -nx;
    const cx = rx - nx * radius, cy = ry - ny * radius;   // contact arm
    const vx = c.vx - c.w * cy, vy = c.vy + c.w * cx;     // contact velocity
    const vn = vx * nx + vy * ny, vt = vx * tx + vy * ty;
    c.hit = Math.max(c.hit, -vn);
    // landing on the wheels is survivable from much higher than landing on the bodywork
    impact = Math.max(impact, -vn / (wheelIndex >= 0 ? 17 : 12));
    const N = Math.max(0, k * Math.min(pen, 0.5) - damp * vn);
    let T = 0;
    if (wheelIndex >= 0) {
      c.grounded = true;
      if (gas) T += (s.power / 2) * Math.max(0, 1 - vt / s.speed);
      if (brake) T -= vt > 0.5 ? s.power * 0.7 : (s.power / 4) * Math.max(0, 1 + vt / 6);
      T -= vt * (c.crashed ? 0.5 : 0.04); // a wreck drags
    } else {
      T = -vt * 1.5; // body scraping
    }
    T = Math.max(-N * s.grip, Math.min(N * s.grip, T));
    const Fx = nx * N + tx * T, Fy = ny * N + ty * T;
    fx += Fx; fy += Fy;
    torque += cx * Fy - cy * Fx;
  };

  const half = s.base / 2;
  if (c.lost !== 0) contact(-half, -DROP, s.wheel, s.susp, s.damp, 0);
  if (c.lost !== 1) contact(half, -(DROP + s.wheel - (s.fr || s.wheel)), s.fr || s.wheel, s.susp, s.damp, 1); // small front wheels hang lower
  if (c.crashed) { // the whole shell is solid now: roof, cage and corners hit the road
    const top = (s.head || [-0.2, 1.05])[1];
    for (const [lx, ly] of [[-half * 0.7, top], [half * 0.45, top], [-half - 0.35, 0.45], [half + 0.35, 0.45]]) contact(lx, ly, 0.14, 90, 9, -1);
  }
  contact(-half - 0.3, 0, 0.15, 160, 12, -1);
  contact(half + 0.3, 0, 0.15, 160, 12, -1);

  // Holding gas off a jump only tilts gently. Release and press again to flip.
  if (c.grounded) c.armed = false;
  else {
    if (!input.gas) c.armed = true;
    torque += (gas * (c.armed ? 5 : 0.7) - brake * 5) * s.air;
  }
  torque -= c.w * (c.crashed ? 0.5 : c.grounded ? 2.2 * (s.stab || 1) : 0.7); // bikes are steadied by the rider

  c.vx += fx * dt; c.vy += fy * dt;
  c.w += (torque / 1.4) * dt;
  c.w = Math.max(-6, Math.min(6, c.w));
  c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt;
  if (c.x < 1) { c.x = 1; c.vx = Math.max(0, c.vx); }

  const [hx, hy] = rot(c, ...(s.head || [-0.2, 1.05])); // driver's head
  if (c.y + hy < track.height(c.x + hx) + 0.1 || impact > 1) c.crashed = true;
  if (!c.crashed && c.hit < 3) c.free = { vx: c.vx, vy: c.vy }; // speed before any impact
  if (c.crashed && !wasCrashed && c.hit + Math.hypot(c.vx, c.vy) * 0.5 > 8) c.lost = c.vx >= 0 ? 1 : 0; // a hard one tears a wheel off

  c.spin += (c.vx / s.wheel) * dt;
  c.fuel = Math.max(0, c.fuel - s.burn * (gas ? 1 : 0.25) * dt);
}
