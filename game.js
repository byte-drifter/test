import {
  CARS, ENGINES, PARTS, MAX_PART, LEVELS, HATS, PAINTS, WHEELS, COLORS,
  MOD_SLOTS, MODS, GIFT_KINDS, GIFT_AMOUNTS, GIFT_NOTES, ACHIEVEMENTS,
  goalFor, partCost, coinValue, makeTrack, statsFor, makeCar, step, stunts, makeStunts, rankInfo,
  throwDriver, stepDriver, breakWheel, stepWheel,
} from './shared.js';
import {
  scenery, ground, weatherFx, coin as drawCoin, fuelCan, drawCar, drawCarShadow,
  drawWheel, drawEngine, drawMod, hat as drawHat, drawRoadPreview,
  drawStartGate, drawGoalArch, drawDriverPortrait, isNightTheme, drawThrownDriver, drawPuff, exhaustTip,
} from './art.js';
import {
  isMuted, toggleMute, unlockAudio, playClick, playTab, playBack, playBuy, playEquip, playMax,
  playError, playCoin, playFuel, playStunt, playCrash, playOutOfFuel, playCountdown,
  playNewRoad, playResults, playLowFuel, playBrakeScreech, playGiftSend, playGiftReceive,
  updateEngine, stopEngine,
} from './audio.js';
import { f4t, embedded } from './free4talk.js';
import { loadSave, writeSave, eraseSave } from './store.js';
import {
  room, hooks, host, hostId, people, eligible, announce, colorOf, configure,
  startRace, endRace, report, sendGift, PRIZES, MAX_RACERS, MAX_GIFT, DURATIONS,
} from './race.js';

const $ = (s) => document.querySelector(s);
const cv = $('#cv'), ctx = cv.getContext('2d'), menu = $('#menu');

// Progress & lifetime profile records stay on this device, encrypted. No names or accounts.
const defaultOwnedMods = () => ({ spoiler: ['none'], bumper: ['none'], roof: ['none'], boost: ['none'] });
const defaultStats = () => ({
  totalDist: 0, runs: 0, bestRun: 0, totalCoins: 0,
  flips: 0, maxCombo: 0, bestAir: 0,
  races: 0, wins: 0, giftsSent: 0, giftsGot: 0, coinsGifted: 0,
});
const fresh = {
  coins: 0, unlocked: 0, record: {},
  car: 'buggy', engine: 'stock', cars: ['buggy'], engines: ['stock'],
  parts: {}, hat: 'none', paint: 'plain', hats: ['none'], paints: ['plain'],
  wheel: 'stock', wheels: ['stock'],
  color: 'factory', colors: ['factory'],
  mods: {}, ownedMods: defaultOwnedMods(),
  stats: defaultStats(),
};
let me = structuredClone(fresh);
const stored = await loadSave();
try {
  const loaded = stored.data;
  if (loaded && typeof loaded === 'object') {
    me = { ...structuredClone(fresh), ...loaded };
    me.parts = loaded.parts && typeof loaded.parts === 'object' ? loaded.parts : {};
    me.mods = loaded.mods && typeof loaded.mods === 'object' ? loaded.mods : {};
    me.stats = { ...defaultStats(), ...(loaded.stats && typeof loaded.stats === 'object' ? loaded.stats : {}) };
    // Seed bestRun/totalCoins gently from legacy saves if absent
    if (!me.stats.bestRun) me.stats.bestRun = Math.max(0, ...Object.values(me.record || {}));
    me.ownedMods = defaultOwnedMods();
    if (loaded.ownedMods && typeof loaded.ownedMods === 'object') {
      for (const slot of Object.keys(MOD_SLOTS)) {
        const arr = Array.isArray(loaded.ownedMods[slot]) ? loaded.ownedMods[slot] : ['none'];
        me.ownedMods[slot] = [...new Set(['none', ...arr])];
      }
    }
    if (!Array.isArray(me.colors) || !me.colors.includes('factory')) me.colors = ['factory'];
  }
} catch { /* damaged save */ }
const save = () => writeSave(me);
if (stored.data) save(); // rewrites an old plain save in encrypted form

// Unlock Web Audio on first gesture
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, unlockAudio, { once: true, passive: true });

let game = null, view = '', garageTab = 'upgrades';
let showcaseEl = null, showcaseTime = 0, showcaseBounce = 0, showcaseFx = [];
const input = { gas: false, brake: false };

const SHOP = { car: CARS, engine: ENGINES, hat: HATS, paint: PAINTS, wheel: WHEELS, color: COLORS };
const myMods = () => ({ spoiler: 'none', bumper: 'none', roof: 'none', boost: 'none', ...(me.mods[me.car] || {}) });
const myLook = () => ({
  hat: me.hat, paint: me.paint, wheels: me.wheel, engine: me.engine,
  color: me.color, parts: me.parts[me.car] || {}, mods: myMods(),
});
const myStats = () => statsFor(me.car, me.engine, me.parts[me.car], me.wheel, myMods());
const clearedCount = () => LEVELS.filter((_, i) => (me.record[i] || 0) >= goalFor(i)).length;

function triggerShowcasePop(color = '#cfb65b') {
  showcaseBounce = 1.0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    showcaseFx.push({
      x: 320 + Math.cos(a) * 30, y: 155 + Math.sin(a) * 18,
      vx: Math.cos(a) * (90 + Math.random() * 110),
      vy: Math.sin(a) * (70 + Math.random() * 90) - 40,
      age: 0, size: 5 + Math.random() * 5,
      color: i % 2 ? color : ['#cfb65b', '#63accd', '#d7759f', '#4fab78'][i % 4],
    });
  }
}

function shop(kind, id, slot) {
  let bought = false, maxed = false;
  if (kind === 'part') {
    const parts = (me.parts[me.car] ||= {});
    const lvl = parts[id] || 0;
    if (lvl >= MAX_PART || me.coins < partCost(id, lvl)) { playError(); return false; }
    me.coins -= partCost(id, lvl);
    parts[id] = lvl + 1;
    bought = true;
    maxed = parts[id] >= MAX_PART;
  } else if (kind === 'mod') {
    const item = MODS[slot]?.find((i) => i.id === id);
    if (!item) return false;
    const owned = (me.ownedMods[slot] ||= ['none']);
    if (!owned.includes(id)) {
      if (me.coins < item.price) { playError(); return false; }
      me.coins -= item.price;
      owned.push(id);
      bought = true;
    }
    (me.mods[me.car] ||= {})[slot] = id;
  } else {
    const item = SHOP[kind]?.find((i) => i.id === id);
    if (!item) return false;
    const owned = me[kind + 's'];
    if (!owned.includes(id)) {
      if (me.coins < item.price) { playError(); return false; }
      me.coins -= item.price;
      owned.push(id);
      bought = true;
    }
    me[kind] = id;
  }
  save();
  triggerShowcasePop();
  if (maxed) playMax();
  else if (bought) playBuy();
  else playEquip();
  return true;
}

// ---------- helpers ----------
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(Boolean));
  return n;
}
const btn = (label, onclick, cls = '', disabled = false) => el('button', {
  textContent: label, className: cls, disabled,
  onclick: (e) => {
    if (disabled) { playError(); return; }
    if (onclick) onclick(e);
  },
});
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2600);
}
function syncMuteButtons() {
  const icon = isMuted() ? '🔇' : '🔊';
  document.querySelectorAll('.mute-btn').forEach((b) => (b.textContent = icon));
}
function updateCoinBadge(pop = false) {
  const b = document.querySelector('.coin-badge');
  if (!b) return;
  b.textContent = `🪙 ${me.coins.toLocaleString()}`;
  if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
}

// ---------- menus ----------
function screen(name, title, back, ...kids) {
  stopEngine();
  const changed = view !== name;
  view = name;
  if (changed) { announce(); menu.scrollTop = 0; }
  showcaseEl = null;
  $('#hud').hidden = true; menu.hidden = false;
  menu.className = name;
  backdrop();

  const muteBtn = el('button', {
    className: 'icon-btn mute-btn sm',
    textContent: isMuted() ? '🔇' : '🔊',
    ariaLabel: 'Toggle Sound',
    onclick: () => { toggleMute(); syncMuteButtons(); },
  });

  const heading = title === 'BRAND'
    ? el('div', { className: 'brand-row' },
      el('img', { src: 'icon.png', className: 'brand-icon', alt: 'Ridge Rush' }),
      el('h1', { textContent: 'RIDGE RUSH' }))
    : title ? el('h1', { textContent: title }) : null;

  menu.replaceChildren(el('div', { className: 'wrap' },
    el('div', { className: 'top' },
      el('div', { className: 'top-left' }, back ? btn('← Back', () => { playBack(); back(); }, 'sm slate') : el('span')),
      el('div', { className: 'top-right' },
        el('div', { className: 'coin-badge', textContent: `🪙 ${me.coins.toLocaleString()}` }),
        muteBtn)),
    heading,
    ...kids));
}

// A landscape behind the menus, which the CSS blurs into frosted glass.
let backdropKey = '';
function backdrop(force) {
  const key = `${cv.width}x${cv.height}:${me.unlocked}`;
  cv.classList.add('backdrop');
  if (!force && key === backdropKey) return;
  backdropKey = key;
  const W = cv.width, H = cv.height, S = Math.max(W, H) / 22;
  const track = makeTrack(Math.min(me.unlocked, LEVELS.length - 1));
  const camX = 14, mid = track.height(camX + 8);
  const view = { W, H, S, camX, sx: (x) => (x - camX) * S, sy: (y) => H * 0.88 - (y - mid) * S };
  scenery(ctx, track, view, 2);
  ground(ctx, track, view, 2);
}

function showcase(sticky = false) {
  const c = el('canvas', { className: 'showcase', width: 640, height: 270 });
  showcaseEl = c;
  drawShowcase(0);
  const carName = CARS.find((v) => v.id === me.car)?.name || 'Car';
  return el('div', { className: 'showcase-wrap' + (sticky ? ' sticky' : '') },
    c,
    el('div', { className: 'showcase-tag', textContent: carName }),
    sticky ? el('div', { className: 'showcase-hint', textContent: 'LIVE' }) : null);
}

function drawShowcase(dt) {
  if (!showcaseEl) return;
  showcaseTime += dt;
  if (showcaseBounce > 0) showcaseBounce = Math.max(0, showcaseBounce - dt * 3.2);
  for (const p of showcaseFx) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  showcaseFx = showcaseFx.filter((p) => p.age < 0.75);

  const g = showcaseEl.getContext('2d');
  const W = showcaseEl.width, H = showcaseEl.height;
  const stats = myStats(), S = 205 / (stats.wheel + 2.25);

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#599bc9');
  sky.addColorStop(0.68, '#a6d1e5');
  sky.addColorStop(1, '#f2ead2');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);

  g.save(); g.translate(548, 56); g.rotate(showcaseTime * 0.16);
  g.fillStyle = '#ebe4ba3d';
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.beginPath(); g.moveTo(-13, 0); g.lineTo(0, -170); g.lineTo(13, 0); g.fill();
  }
  g.restore();
  g.fillStyle = '#d6c572'; g.beginPath(); g.arc(548, 56, 36, 0, 7); g.fill();
  g.fillStyle = '#ffffff77'; g.beginPath(); g.arc(538, 46, 12, 0, 7); g.fill();

  for (let i = 0; i < 3; i++) {
    const cx = ((i * 250 + 90 - showcaseTime * (16 + i * 5)) % 760 + 760) % 760 - 60;
    const cy = 44 + (i % 2) * 32;
    g.fillStyle = '#fffffff0';
    g.beginPath();
    g.arc(cx, cy, 22, 0, 7); g.arc(cx - 22, cy + 7, 16, 0, 7); g.arc(cx + 22, cy + 7, 17, 0, 7);
    g.fill();
  }

  g.fillStyle = '#7bb583';
  g.beginPath(); g.ellipse(160, 275, 290, 96, 0, 0, 7); g.fill();
  g.fillStyle = '#6aa472';
  g.beginPath(); g.ellipse(510, 278, 270, 92, 0, 0, 7); g.fill();

  g.fillStyle = '#59995f';
  g.beginPath(); g.ellipse(320, 326, 460, 118, 0, 0, 7); g.fill();
  g.strokeStyle = '#8cc86f'; g.lineWidth = 8;
  g.beginPath(); g.ellipse(320, 326, 460, 118, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke();

  drawCoin(g, 90, 140, 31, showcaseTime);
  drawCoin(g, 550, 154, 28, showcaseTime + 1.2);

  const idle = Math.sin(showcaseTime * 8) * 1.4;
  const popLift = Math.sin(showcaseBounce * Math.PI) * 18;
  const carY = 230 - (0.45 + stats.wheel) * S + idle - popLift;
  drawCarShadow(g, 320, 224, S, popLift / S, stats.base);
  drawCar(g, {
    x: 320, y: carY, a: Math.sin(showcaseTime * 3.2) * 0.014,
    stats, comp: [0, 0], spin: showcaseTime * 2.2,
    look: myLook(), time: showcaseTime, gas: true,
  }, S);

  for (const p of showcaseFx) {
    g.globalAlpha = Math.max(0, 1 - p.age / 0.75);
    g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

function statsStrip() {
  const s = myStats();
  const bar = (label, val, max, color) => {
    const pct = Math.max(8, Math.min(100, Math.round((val / max) * 100)));
    return el('div', { className: 'stat' },
      el('div', { className: 'stat-top' }, el('span', { textContent: label }), el('span', { textContent: Math.round(val) })),
      el('div', { className: 'stat-bar' }, el('i', { style: `width:${pct}%;background:${color}` })));
  };
  return el('div', { className: 'stats-strip' },
    bar('PWR', s.power, 28, 'linear-gradient(90deg,#cc8e5b,#c45f5f)'),
    bar('TOP', s.speed, 45, 'linear-gradient(90deg,#63accd,#787acd)'),
    bar('GRP', s.grip * 10, 34, 'linear-gradient(90deg,#6bbd89,#368352)'),
    bar('GAS', s.tank, 290, 'linear-gradient(90deg,#d1bf64,#c09040)'));
}

function home() {
  const others = embedded && f4t.ready ? Math.max(0, people().length - 1) : 0;
  const rank = rankInfo(me.stats, clearedCount());
  const rankCard = el('div', { className: 'home-rank', onclick: () => { playClick(); profile(); } },
    el('div', { className: 'home-rank-ico', textContent: rank.icon }),
    el('div', { className: 'home-rank-body' },
      el('div', { className: 'home-rank-top' },
        el('span', { textContent: `LV ${rank.level} · ${rank.name}` }),
        el('span', { textContent: `${clearedCount()}/${LEVELS.length} Roads · 👤 Profile →` })),
      el('div', { className: 'xp-bar' }, el('i', { style: `width:${rank.pct}%` }))));

  screen('home', 'BRAND', null,
    showcase(false),
    rankCard,
    el('div', { className: 'big' },
      btn('▶ PLAY ROADS', () => { playClick(); levels(); }, 'green'),
      btn('🔧 GARAGE & MODS', () => { playClick(); garage(); }, 'purple'),
      el('div', { className: 'home-row' },
        btn('🏁 RACE ROOM', () => { playClick(); lobby(); }, 'gold'),
        btn(others ? `🎁 GIFTS (${others})` : '🎁 ROOM GIFTS', () => { playClick(); giftsScreen(); }, 'pink'))));
}

function levels() {
  screen('levels', 'ROADS', home,
    el('div', { className: 'subtitle', textContent: 'Every road is endless! Reach the target to unlock the next world. Fuel out = instant game over!' }),
    el('div', { className: 'grid roads' }, ...LEVELS.map((l, i) => {
      const locked = i > me.unlocked;
      const best = me.record[i] || 0;
      const goal = goalFor(i);
      const cleared = best >= goal;
      const pct = Math.min(100, Math.round((best / goal) * 100));
      const thumb = el('canvas', { className: 'road-thumb', width: 320, height: 140 });
      drawRoadPreview(thumb.getContext('2d'), i, 320, 140);
      return el('div', { className: 'card' + (locked ? ' locked' : '') + (cleared ? ' on' : '') },
        thumb,
        el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:4px' },
          el('b', { textContent: `${i + 1}. ${l.name}` }),
          cleared ? el('span', { className: 'badge', textContent: best >= goal * 3 ? '🥇' : best >= goal * 2 ? '🥈' : '★ CLEAR' }) : null),
        el('div', { className: 'meta', textContent: `Best ${best} m / ${goal} m · 🪙 x${coinValue(i)}` }),
        el('div', { className: 'prog' + (cleared ? ' done' : '') }, el('i', { style: `width:${pct}%` })),
        btn(locked ? '🔒 Locked' : '▶ Drive', () => { playClick(1.1); startSolo(i); }, locked ? '' : 'green', locked));
    })));
}

// ---------- Player Profile & Records ----------
function profile() {
  const st = me.stats || defaultStats();
  const cleared = clearedCount();
  const rank = rankInfo(st, cleared);
  const ownedModCount = Object.values(me.ownedMods || {}).reduce((n, a) => n + Math.max(0, (a?.length || 1) - 1), 0);

  let avatarBox;
  if (embedded && f4t.ready && f4t.me?.id) {
    avatarBox = el('div', { className: 'profile-pic' }, f4t.profile('avatar', f4t.me.id, { width: '84px', height: '84px' }));
  } else {
    const pc = el('canvas', { width: 140, height: 140 });
    const bg = COLORS.find((c) => c.id === me.color)?.hex || CARS.find((c) => c.id === me.car)?.color || '#658ccc';
    drawDriverPortrait(pc.getContext('2d'), me.hat, bg, 140, 140);
    avatarBox = el('div', { className: 'profile-pic' }, pc);
  }

  const nameNode = embedded && f4t.ready && f4t.me?.id
    ? f4t.profile('name', f4t.me.id, { color: '#eae5b7', fontSize: '18px', fontWeight: 'bold' })
    : el('div', { className: 'profile-name', textContent: 'Ridge Driver' });

  const hero = el('div', { className: 'profile-hero' },
    avatarBox,
    el('div', { className: 'profile-meta' },
      nameNode,
      el('div', { className: 'rank-pill', textContent: `${rank.icon} LV ${rank.level} · ${rank.name} (${rank.xp.toLocaleString()} XP)` }),
      el('div', { className: 'xp-bar' }, el('i', { style: `width:${rank.pct}%` })),
      el('div', { style: 'font-size:11px;color:#cee0f1;font-weight:700', textContent: rank.next ? `${rank.next.xp - rank.xp} XP to ${rank.next.name}` : 'MAX RANK REACHED! 👑' })));

  const kpi = (val, label) => el('div', { className: 'kpi' },
    el('div', { className: 'kv', textContent: val }),
    el('div', { className: 'kl', textContent: label }));

  const kpis = el('div', { className: 'kpi-grid' },
    kpi(`${(st.bestRun || 0).toLocaleString()}m`, 'Best Single Run'),
    kpi(`${(st.totalDist || 0).toLocaleString()}m`, 'Total Distance'),
    kpi(`${st.runs || 0}`, 'Total Runs'),
    kpi(`${st.flips || 0}`, 'Flips Landed'),
    kpi(`${st.maxCombo ? st.maxCombo + 'x' : '—'}`, 'Best Flip Combo'),
    kpi(`${st.bestAir ? st.bestAir.toFixed(1) + 's' : '—'}`, 'Longest Air Time'),
    kpi(`${(st.totalCoins || 0).toLocaleString()}`, 'Lifetime Coins'),
    kpi(`${cleared}/${LEVELS.length}`, 'Roads Cleared'),
    kpi(`${st.wins || 0}/${st.races || 0}`, 'Race Wins'),
    kpi(`${ownedModCount}`, 'Mods Owned'),
    kpi(`${st.giftsSent || 0}`, 'Gifts Sent'),
    kpi(`${st.giftsGot || 0}`, 'Gifts Received'));

  const achs = el('div', { className: 'ach-grid' }, ...ACHIEVEMENTS.map((a) => {
    const ok = !!a.check(me, st);
    return el('div', { className: 'ach' + (ok ? ' unlocked' : '') },
      el('div', { className: 'ai', textContent: ok ? a.icon : '🔒' }),
      el('div', { className: 'ab' },
        el('b', { textContent: a.name }),
        el('span', { textContent: a.desc })));
  }));

  const recs = el('div', { className: 'rec-list' }, ...LEVELS.map((l, i) => {
    const best = me.record[i] || 0, goal = goalFor(i), locked = i > me.unlocked;
    const medal = locked ? '🔒' : best >= goal * 3 ? '🥇' : best >= goal * 2 ? '🥈' : best >= goal ? '🥉' : '•';
    return el('div', { className: 'rec-row' },
      el('div', { className: 'rm', textContent: medal }),
      el('div', { className: 'ri' },
        el('b', { textContent: `${i + 1}. ${l.name}` }),
        el('span', { textContent: locked ? `Unlock at road ${i}` : `Best: ${best.toLocaleString()} m · Goal: ${goal} m` })),
      btn('▶', () => { playClick(1.1); startSolo(i); }, 'green sm', locked));
  }));

  const unlockedAch = ACHIEVEMENTS.filter((a) => a.check(me, st)).length;
  screen('profile', 'PROFILE & RECORDS', home,
    hero,
    showcase(false),
    el('h2', { textContent: '📊 Lifetime Records' }),
    kpis,
    el('h2', { textContent: `🏅 Achievements (${unlockedAch}/${ACHIEVEMENTS.length})` }),
    achs,
    el('h2', { textContent: '🗺 Road Records' }),
    recs);
}

// Small picture for a garage card.
function picture(paint) {
  const c = el('canvas', { className: 'thumb', width: 260, height: 150 });
  const g = c.getContext('2d');
  g.translate(130, 75);
  paint(g);
  return c;
}
const carPicture = (carId, look) => {
  const stats = statsFor(carId), S = 148 / (stats.base + 1.85);
  return picture((g) => drawCar(g, { x: 0, y: 70 - (0.5 + stats.wheel) * S, a: 0, stats, look, time: 0.4 }, S));
};
const PICTURES = {
  car: (it) => carPicture(it.id, myLook()),
  paint: (it) => carPicture(me.car, { ...myLook(), paint: it.id }),
  wheel: (it) => picture((g) => drawWheel(g, it.id, 52, 0.3, me.parts[me.car]?.tires || 0)),
  engine: (it) => picture((g) => { g.translate(0, 50); drawEngine(g, it.id, 132); }),
  hat: (it) => picture((g) => {
    g.translate(0, 32); g.fillStyle = '#ead0b6'; g.beginPath(); g.arc(0, 0, 32, 0, 7); g.fill();
    g.strokeStyle = '#141b2d'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#141b2d'; g.beginPath(); g.arc(13, -3, 5, 0, 7); g.fill();
    drawHat(g, it.id, 0, 0, 32);
  }),
  motor: () => picture((g) => { g.translate(0, 50); drawEngine(g, me.engine, 126, Math.min(8, (me.parts[me.car]?.motor || 0) + 1)); }),
  susp: () => picture((g) => {
    const sLvl = Math.min(8, (me.parts[me.car]?.susp || 0) + 1);
    const col = sLvl >= 7 ? '#cfb65b' : sLvl >= 4 ? '#c45f5f' : sLvl >= 2 ? '#63accd' : '#94a3b8';
    g.strokeStyle = '#141b2d'; g.lineWidth = 18; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -58);
    for (let k = 1; k <= 8; k++) g.lineTo(k % 2 ? 32 : -32, -58 + k * 13);
    g.lineTo(0, 58); g.stroke();
    g.strokeStyle = col; g.lineWidth = 11; g.stroke();
  }),
  tires: () => picture((g) => drawWheel(g, me.wheel, 52, 0.2, Math.min(8, (me.parts[me.car]?.tires || 0) + 1))),
  tank: () => picture((g) => fuelCan(g, 0, -50, 108, 0)),
  mod: (slot, it) => picture((g) => {
    if (it.id === 'none') {
      g.fillStyle = '#64748b'; g.textAlign = 'center'; g.font = '900 22px system-ui,sans-serif';
      g.fillText('NONE', 0, 8);
      return;
    }
    const col = COLORS.find((c) => c.id === me.color)?.hex || CARS.find((c) => c.id === me.car)?.color || '#658ccc';
    if (slot === 'spoiler') g.translate(10, 44);
    else if (slot === 'bumper') g.translate(-22, 6);
    else if (slot === 'roof') g.translate(0, 22);
    else if (slot === 'boost') g.translate(22, 28);
    drawMod(g, slot, it.id, 92, 0.4, true, col);
  }),
};

function bonusTags(it) {
  const tags = [];
  if (it.power) tags.push(`PWR +${Math.round(it.power * 100)}%`);
  if (it.speed) tags.push(`TOP +${Math.round(it.speed * 100)}%`);
  if (it.grip) tags.push(`GRP +${Math.round(it.grip * 100)}%`);
  if (it.air) tags.push(`AIR +${Math.round(it.air * 100)}%`);
  return tags.length ? el('div', { className: 'mini-tags' }, ...tags.map((t) => el('span', { className: 'mtag', textContent: t }))) : null;
}

function garage(keepScroll = false) {
  const scrollY = keepScroll ? menu.scrollTop : 0;
  const parts = me.parts[me.car] || {};
  const equippedMods = myMods();
  const buy = (kind, id, slot) => { if (shop(kind, id, slot)) garage(true); };
  const item = (kind, it, owned, info) => {
    const has = owned.includes(it.id), on = me[kind] === it.id;
    return el('div', { className: 'card' + (on ? ' on' : '') },
      PICTURES[kind](it),
      el('b', { textContent: it.name }),
      el('div', { className: 'meta', textContent: info }),
      btn(on ? '✓ Equipped' : has ? 'Equip' : `🪙 ${it.price.toLocaleString()}`, () => buy(kind, it.id),
        on ? 'green' : has ? '' : 'gold', on || (!has && me.coins < it.price)));
  };

  const tabBtn = (id, label) => btn(label, () => { playTab(); garageTab = id; garage(false); }, 'tab' + (garageTab === id ? ' active' : ''));
  const tabs = el('div', { className: 'tabs' },
    tabBtn('upgrades', '⚡ Upgrades'),
    tabBtn('mods', '🛠 Mods'),
    tabBtn('style', '🎨 Style'),
    tabBtn('cars', '🚗 Cars'),
    tabBtn('engines', '⚙ Engine'));

  const content = [];
  if (garageTab === 'upgrades') {
    content.push(
      el('h2', { textContent: `⚡ Upgrades for ${CARS.find((c) => c.id === me.car).name}` }),
      el('div', { className: 'grid' }, ...Object.entries(PARTS).map(([id, p]) => {
        const lvl = parts[id] || 0, max = lvl >= MAX_PART;
        const pips = el('div', { className: 'pips' }, ...Array.from({ length: MAX_PART }, (_, k) =>
          el('span', { className: 'pip' + (k < lvl ? (max ? ' max' : ' on') : '') })));
        return el('div', { className: 'card' + (max ? ' on' : '') },
          PICTURES[id](),
          el('b', { textContent: p.name }),
          el('div', { className: 'meta', textContent: max ? 'MAXED OUT!' : `Level ${lvl} / ${MAX_PART} · Visible on car!` }),
          pips,
          btn(max ? '★ MAX' : `Upgrade 🪙 ${partCost(id, lvl).toLocaleString()}`, () => buy('part', id),
            max ? 'green' : 'gold', max || me.coins < partCost(id, lvl)));
      })));
  } else if (garageTab === 'mods') {
    content.push(el('div', { className: 'subtitle', textContent: 'Attach wings, bumpers, roof gear & boost kits! Every mod shows up on your car and in room races.' }));
    for (const [slot, meta] of Object.entries(MOD_SLOTS)) {
      const owned = me.ownedMods[slot] || ['none'];
      content.push(
        el('h2', { textContent: `${meta.icon} ${meta.name}` }),
        el('div', { className: 'grid' }, ...MODS[slot].map((m) => {
          const has = owned.includes(m.id), on = equippedMods[slot] === m.id;
          return el('div', { className: 'card' + (on ? ' on' : '') },
            PICTURES.mod(slot, m),
            el('b', { textContent: m.name }),
            el('div', { className: 'meta', textContent: m.desc }),
            bonusTags(m),
            btn(on ? '✓ Attached' : has ? 'Attach' : `🪙 ${m.price.toLocaleString()}`, () => buy('mod', m.id, slot),
              on ? 'green' : has ? 'purple' : 'gold', on || (!has && me.coins < m.price)));
        })));
    }
  } else if (garageTab === 'style') {
    content.push(
      el('h2', { textContent: '🎨 Body Color' }),
      el('div', { className: 'swatches' }, ...COLORS.map((c) => {
        const has = me.colors.includes(c.id), on = me.color === c.id;
        const bg = c.hex || CARS.find((v) => v.id === me.car).color;
        return el('button', {
          className: 'swatch' + (on ? ' on' : ''),
          title: has ? c.name : `${c.name} (🪙 ${c.price})`,
          style: `background:${bg}`,
          disabled: !has && me.coins < c.price,
          onclick: () => buy('color', c.id),
        }, !has ? el('span', { className: 'lock-dot', textContent: c.price }) : on ? el('span', { textContent: '✓' }) : null);
      })),
      el('h2', { textContent: '✨ Paint Patterns' }),
      el('div', { className: 'grid' }, ...PAINTS.map((p) => item('paint', p, me.paints, 'Seen by the whole room'))),
      el('h2', { textContent: '🛞 Wheels' }),
      el('div', { className: 'grid' }, ...WHEELS.map((w) => item('wheel', w, me.wheels, `Grip x${w.grip.toFixed(2)}`))),
      el('h2', { textContent: '🧢 Driver Costumes' }),
      el('div', { className: 'grid' }, ...HATS.map((h) => item('hat', h, me.hats, 'Worn by your driver'))));
  } else if (garageTab === 'cars') {
    content.push(
      el('h2', { textContent: '🚗 Vehicles' }),
      el('div', { className: 'grid' }, ...CARS.map((c) => item('car', c, me.cars, `${c.id === 'bicycle' ? 'Pedal power · ' : ''}PWR ${c.power} · TOP ${c.speed} · GAS ${c.tank}`))));
  } else if (garageTab === 'engines') {
    content.push(
      el('h2', { textContent: '⚙ Engines' }),
      el('div', { className: 'grid' }, ...ENGINES.map((e) => item('engine', e, me.engines, `PWR x${e.power} · TOP x${e.speed} · Fuel x${e.burn}`))),
      btn('Reset progress', (e) => {
        playError();
        if (e.target.dataset.sure) eraseSave().then(() => location.reload());
        e.target.dataset.sure = '1'; e.target.textContent = 'Tap again to erase everything';
      }, 'red sm footer-reset'));
  }

  screen('garage', 'GARAGE', home, showcase(true), statsStrip(), tabs, ...content);
  menu.scrollTop = scrollY;
}

// ---------- multiplayer & gifts ----------
const driver = (id, extra = '', action = null, isMe = false) => el('div', { className: 'driver' + (isMe ? ' me' : '') },
  f4t.profile('avatar', id, { width: '38px', height: '38px' }),
  el('div', { className: 'd-info' },
    f4t.profile('name', id, { color: '#ffffff', fontSize: '14px', fontWeight: 'bold' }),
    extra ? el('div', { className: 'd-sub', textContent: extra }) : null),
  action);

const STATE_TEXT = { lobby: 'in lobby', menu: 'in menus', solo: 'playing a road', race: 'racing' };
let drawn = '';

function giftFeedSection() {
  if (!room.gifts.length) return null;
  return el('div', {},
    el('h2', { textContent: '🎁 Recent Room Gifts' }),
    el('div', { className: 'gift-feed' }, ...room.gifts.slice(0, 8).map((g) => {
      const kind = GIFT_KINDS.find((k) => k.id === g.gift) || GIFT_KINDS[0];
      return el('div', { className: 'gift-row' },
        el('span', { className: 'g-ico', textContent: kind.icon }),
        el('div', { className: 'g-body' },
          f4t.profile('avatar', g.from, { width: '22px', height: '22px' }),
          el('b', { textContent: g.from === f4t.me?.id ? 'You' : 'Friend' }),
          el('span', { textContent: '→' }),
          f4t.profile('avatar', g.to, { width: '22px', height: '22px' }),
          el('b', { textContent: g.to === f4t.me?.id ? 'You' : 'Friend' }),
          el('span', { style: 'color:#ded18e;font-weight:900', textContent: `🪙 ${g.amount}` })),
        el('span', { className: 'g-status', textContent: g.ack ? '✓' : '…' }));
    })));
}

function giftsScreen() {
  if (!embedded || !f4t.ready) { playError(); return toast('Open inside Free4Talk to send gifts'); }
  const others = people().filter((id) => id !== f4t.me?.id);
  screen('gifts', 'ROOM GIFTS', home,
    el('div', { className: 'subtitle', textContent: 'Share coins and gift boxes with anyone playing Ridge Rush in your room!' }),
    el('h2', { textContent: `Players in Room (${others.length})` }),
    ...(others.length
      ? others.map((id) => driver(id, STATE_TEXT[room.peers.get(id) || 'menu'], btn('🎁 Gift', () => { playClick(); openGiftModal(id); }, 'pink sm')))
      : [el('div', { className: 'subtitle', textContent: 'Waiting for friends to open Ridge Rush in this room…' })]),
    giftFeedSection());
}

function openGiftModal(targetId) {
  const modal = $('#modal');
  let selectedGift = 'box';
  let selectedAmt = Math.min(100, me.coins || 50);
  let selectedNote = 0;

  const renderModal = () => {
    const valid = selectedAmt >= 1 && selectedAmt <= me.coins && selectedAmt <= MAX_GIFT;
    const inputEl = el('input', {
      type: 'number', className: 'custom-amt', min: 1, max: Math.min(me.coins, MAX_GIFT),
      value: selectedAmt || '', placeholder: 'Enter coins…',
      oninput: (e) => {
        selectedAmt = Math.floor(Number(e.target.value) || 0);
        sendBtn.disabled = !(selectedAmt >= 1 && selectedAmt <= me.coins && selectedAmt <= MAX_GIFT);
        sendBtn.textContent = selectedAmt > 0 ? `🎁 Send 🪙 ${selectedAmt.toLocaleString()}` : 'Enter an amount';
        balEl.textContent = selectedAmt > me.coins ? 'Not enough coins!' : `After sending: 🪙 ${(me.coins - Math.max(0, selectedAmt)).toLocaleString()}`;
      },
    });
    const balEl = el('div', {
      style: 'text-align:center;font-size:12px;font-weight:800;color:' + (selectedAmt > me.coins ? '#e19696' : '#bddbea'),
      textContent: selectedAmt > me.coins ? 'Not enough coins!' : `Your balance: 🪙 ${me.coins.toLocaleString()} → 🪙 ${(me.coins - Math.max(0, selectedAmt)).toLocaleString()}`,
    });
    const sendBtn = btn(selectedAmt > 0 ? `🎁 Send 🪙 ${selectedAmt.toLocaleString()}` : 'Enter an amount', () => {
      if (!(selectedAmt >= 1 && selectedAmt <= me.coins && selectedAmt <= MAX_GIFT)) { playError(); return; }
      const entry = sendGift({ to: targetId, amount: selectedAmt, gift: selectedGift, note: selectedNote });
      if (!entry) { playError(); return toast('Could not send gift'); }
      me.coins -= selectedAmt;
      me.stats.giftsSent = (me.stats.giftsSent || 0) + 1;
      me.stats.coinsGifted = (me.stats.coinsGifted || 0) + selectedAmt;
      save();
      playGiftSend();
      updateCoinBadge(true);
      modal.hidden = true;
      const gMeta = GIFT_KINDS.find((k) => k.id === selectedGift) || GIFT_KINDS[0];
      toast(`${gMeta.icon} Sent 🪙 ${selectedAmt.toLocaleString()}!`);
      if (view === 'lobby') { drawn = ''; lobby(); }
      else if (view === 'gifts') giftsScreen();
    }, 'pink', !valid);

    modal.replaceChildren(el('div', { className: 'modal-card' },
      el('div', { className: 'modal-head' },
        el('h2', { textContent: '🎁 Send a Gift' }),
        btn('✕', () => { playBack(); modal.hidden = true; }, 'red sm')),
      driver(targetId, 'In your room', null),
      el('div', { className: 'gift-types' }, ...GIFT_KINDS.map((k) =>
        el('button', {
          className: 'gtype' + (selectedGift === k.id ? ' on' : ''),
          onclick: () => { playTab(); selectedGift = k.id; renderModal(); },
        }, el('span', { className: 'gi', textContent: k.icon }), el('span', { textContent: k.name })))),
      el('div', { className: 'amt-row' }, ...GIFT_AMOUNTS.map((a) =>
        btn(`🪙${a}`, () => { playTab(); selectedAmt = a; renderModal(); }, 'amt-chip' + (selectedAmt === a ? ' on' : ''), me.coins < a))),
      inputEl,
      balEl,
      el('div', { className: 'note-chips' }, ...GIFT_NOTES.map((txt, idx) =>
        btn(txt, () => { playTab(); selectedNote = idx; renderModal(); }, 'note-chip' + (selectedNote === idx ? ' on' : '')))),
      sendBtn));
  };
  modal.hidden = false;
  modal.onclick = (e) => { if (e.target === modal) { playBack(); modal.hidden = true; } };
  renderModal();
}

let giftPopTimer = null;
function showGiftReceived(entry) {
  const pop = $('#gift-pop');
  const k = GIFT_KINDS.find((g) => g.id === entry.gift) || GIFT_KINDS[0];
  pop.replaceChildren(el('div', { className: 'gift-pop-card', onclick: () => (pop.hidden = true) },
    el('div', { className: 'gift-pop-ico', textContent: k.icon }),
    el('div', { className: 'gift-pop-info' },
      el('div', { className: 'gift-pop-title', textContent: `+🪙 ${entry.amount.toLocaleString()} ${k.name}!` }),
      el('div', { className: 'gift-pop-sub' },
        el('span', { textContent: 'From' }),
        f4t.profile('avatar', entry.from, { width: '22px', height: '22px' }),
        f4t.profile('name', entry.from, { color: '#ffffff', fontSize: '12px', fontWeight: 'bold' })),
      el('div', { style: 'font-size:12px;color:#eae5b7;font-weight:800', textContent: GIFT_NOTES[entry.note] || '' }))));
  pop.hidden = false;
  clearTimeout(giftPopTimer);
  giftPopTimer = setTimeout(() => (pop.hidden = true), 5200);
}

function lobby() {
  if (!embedded || !f4t.ready) { playError(); return toast('Open inside Free4Talk to race'); }
  const isHost = host(), all = people();
  const stateOf = (id) => (id === f4t.me.id ? 'lobby' : room.peers.get(id) || 'menu');
  const count = eligible().length;
  const signature = JSON.stringify([isHost, hostId(), all.map((id) => [id, stateOf(id), room.wins.get(id)]), room.level, room.fair, room.duration, !!room.race, me.coins, room.gifts.length]);
  if (view === 'lobby' && signature === drawn) return;
  drawn = signature;
  const select = el('select', { disabled: !isHost || !!room.race, onchange: (e) => { playTab(); configure({ level: +e.target.value }); } },
    ...LEVELS.map((l, i) => el('option', { value: i, textContent: `${i + 1}. ${l.name}` })));
  select.value = room.level;
  const start = room.race
    ? [el('div', { className: 'subtitle', textContent: 'Race in progress…' }), isHost ? btn('End race now', () => { playClick(); endRace(); }, 'gold') : null]
    : isHost
      ? [btn('🏁 START RACE', () => { playClick(1.2); startRace(); }, 'green', count < 2),
        count < 2 ? el('div', { className: 'subtitle', textContent: all.length < 2 ? 'Waiting for another player to open Ridge Rush.' : 'Others are mid-road. Start unlocks when they finish.' }) : null]
      : [el('div', { className: 'subtitle', textContent: 'Waiting for the host to start…' })];
  screen('lobby', 'RACE LOBBY', home,
    el('h2', { textContent: `Players (${all.length}) · max ${MAX_RACERS} per race` }),
    ...all.map((id) => driver(
      id,
      [id === hostId() && '👑 host', id === f4t.me.id && 'you', STATE_TEXT[stateOf(id)], room.wins.get(id) && `🏆 ${room.wins.get(id)}`].filter(Boolean).join(' · '),
      id !== f4t.me.id ? btn('🎁 Gift', () => { playClick(); openGiftModal(id); }, 'pink sm') : null,
      id === f4t.me.id,
    )),
    el('div', { className: 'big' },
      select,
      btn(`⏱ Race time: ${room.duration}s`, () => { playTab(); configure({ duration: DURATIONS[(DURATIONS.indexOf(room.duration) + 1) % DURATIONS.length] }); }, 'slate', !isHost || !!room.race),
      btn(room.fair ? '⚖ Cars: Fair (visual mods kept)' : '🔥 Cars: Own Garage & Mods', () => { playTab(); configure({ fair: !room.fair }); }, 'purple', !isHost || !!room.race),
      ...start.filter(Boolean)),
    giftFeedSection());
}

const lobbyRefresh = () => {
  if (view === 'lobby') lobby();
  else if (view === 'gifts') giftsScreen();
};
hooks.change = lobbyRefresh;
hooks.state = () => (game ? (game.race ? 'race' : 'solo') : view === 'lobby' ? 'lobby' : 'menu');
hooks.gift = (entry) => {
  me.coins += entry.amount;
  me.stats.giftsGot = (me.stats.giftsGot || 0) + 1;
  me.stats.totalCoins = (me.stats.totalCoins || 0) + entry.amount;
  save();
  playGiftReceive();
  updateCoinBadge(true);
  showGiftReceived(entry);
  if (game) burst(game, game.car.x, game.car.y + 1.5, 28);
  if (view === 'garage' || view === 'home' || view === 'profile') triggerShowcasePop('#d7759f');
  if (view === 'lobby') { drawn = ''; lobby(); }
  else if (view === 'gifts') giftsScreen();
};
hooks.giftFeed = (entry) => {
  const k = GIFT_KINDS.find((g) => g.id === entry.gift) || GIFT_KINDS[0];
  toast(`${k.icon} Someone gifted 🪙 ${entry.amount.toLocaleString()} in the room!`);
};
hooks.go = (race) => {
  startGame(race.level, { race: true, fair: race.fair, duration: race.duration, delay: 3 });
  $('#racers').replaceChildren(...race.racers.map((id) => {
    const row = driver(id);
    row.style.borderLeftColor = colorOf(id);
    row.dataset.id = id;
    return row;
  }));
};
hooks.pos = (id, m) => { if (game?.race && [m.x, m.y, m.a].every(Number.isFinite)) game.others.set(id, m); };
hooks.results = (results, starters) => {
  stopEngine();
  const place = results.findIndex((r) => r.id === f4t.me.id);
  const prize = (place >= 0 && starters >= 2 ? PRIZES[place] || 10 : 0) + (game?.race ? game.bonus : 0);
  me.coins += prize;
  me.stats.races = (me.stats.races || 0) + 1;
  if (place === 0 && starters >= 2) me.stats.wins = (me.stats.wins || 0) + 1;
  me.stats.totalCoins = (me.stats.totalCoins || 0) + prize;
  save();
  playResults(place >= 0 ? place : 9);
  if (view !== 'game' || !game?.race) return lobbyRefresh();
  game = null;
  screen('results', '🏆 RESULTS', null,
    ...(results.length ? results.map((r, i) => driver(
      r.id,
      `#${i + 1} · ${r.metres} m`,
      r.id !== f4t.me.id ? btn('🎁 Gift', () => { playClick(); openGiftModal(r.id); }, 'pink sm') : null,
      r.id === f4t.me.id,
    )) : [el('div', { className: 'subtitle', textContent: 'No distances recorded.' })]),
    el('h2', { style: 'justify-content:center', textContent: `🎉 You won 🪙 ${prize.toLocaleString()}!` }),
    el('div', { className: 'big' }, btn('🏁 Back to Lobby', () => { playClick(); lobby(); }, 'green'), btn('🏠 Menu', () => { playClick(); home(); }, 'slate')));
};

// ---------- driving ----------
function startSolo(level) {
  startGame(level, {});
}

function startGame(level, opts) {
  const track = makeTrack(level);
  const even = opts.race && opts.fair, fairParts = { motor: 3, susp: 3, tires: 3, tank: 3 };
  const stats = even ? statsFor('jeep', 'turbo', fairParts) : myStats();
  const look = even ? { ...myLook(), engine: 'turbo', parts: fairParts } : myLook();
  view = 'game';
  showcaseEl = null;
  cv.classList.remove('backdrop'); backdropKey = '';
  $('#racers').replaceChildren();
  game = {
    ...opts, level, track, look, record: me.record[level] || 0,
    car: makeCar(stats, track), taken: new Set(), cans: new Set(), others: new Map(),
    coins: 0, bonus: 0, far: 4, time: 0, clock: 0, st: makeStunts(), pops: [], fx: [],
    delay: opts.delay || 0, dolls: new Map(), shake: 0, lastBeep: 4, down: 0, fuelOut: 0, sent: 0, over: false,
  };
  input.gas = input.brake = false;
  menu.hidden = true; $('#hud').hidden = false; $('#banner').textContent = track.name;
  syncMuteButtons();
  announce();
}

function burst(g, x, y, n, color) {
  for (let i = 0; i < n; i++) g.fx.push({
    x, y, vx: (Math.random() - 0.5) * 10, vy: 2 + Math.random() * 8, age: 0, size: 0.11 + Math.random() * 0.08,
    color: color || ['#d77676', '#cfb65b', '#4fab78', '#63accd', '#9d74d7', '#d7759f'][i % 6],
  });
}

const DUST = ['#a8906a', '#b5a07c', '#d6bc8a', '#8f7a60', '#b98a70', '#eef2f6', '#8d9098', '#8a7a58', '#6f615c', '#b4b6bc', '#b9866a', '#a7abb0'];
const dustColor = (level) => DUST[level] || DUST[0];
function dust(g, x, n) {
  for (let i = 0; i < n; i++) g.fx.push({ puff: dustColor(g.level), x: x + (Math.random() - 0.5) * 1.6, y: g.track.height(x) + 0.2, vx: (Math.random() - 0.5) * 6, vy: 0.5 + Math.random() * 2.5, age: 0, life: 0.6 + Math.random() * 0.5, size: 0.12 + Math.random() * 0.14, grow: 0.7, alpha: 0.7 });
}
// Everything a crash sets in motion: the shell, the driver and any loose wheel.
function wreckStep(g, dt) {
  const c = g.car;
  step(c, g.track, {}, dt);
  if (c.hit > 3.5) { dust(g, c.x, 6); g.shake = Math.max(g.shake, Math.min(0.5, c.hit / 20)); }
  if (g.doll) { stepDriver(g.doll, g.track, dt, c); if (g.doll.hit > 3) dust(g, g.doll.x, 5); }
  if (Math.random() < 0.22) g.fx.push({ puff: '#4a4e57', x: c.x, y: c.y + 0.3, vx: (Math.random() - 0.5) * 0.8, vy: 1.4, age: 0, life: 1.6, size: 0.2, grow: 0.7, alpha: 0.7 });
}

function update(dt) {
  const g = game, c = g.car;
  if (g.delay > 0) {
    g.delay -= dt;
    const sec = Math.ceil(g.delay);
    if (sec < g.lastBeep) { g.lastBeep = sec; playCountdown(Math.max(0, sec)); }
    $('#banner').textContent = g.delay > 0 ? sec : 'GO!';
    return;
  }
  if (f4t.minimized && !g.race) { stopEngine(); return; }
  g.clock += dt;
  for (const p of g.fx) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.puff) { p.vx -= p.vx * 2.2 * dt; p.vy += (0.7 - p.vy) * 1.5 * dt; p.size += p.grow * dt; } else p.vy -= 10 * dt; }
  g.fx = g.fx.filter((p) => p.age < (p.life || 0.85));
  for (const p of g.pops) p.age += dt;
  g.pops = g.pops.filter((p) => p.age < 1.8);
  for (const [id, d] of g.dolls) stepDriver(d, g.track, dt);
  if (g.wheel) { stepWheel(g.wheel, g.track, dt); if (g.wheel.hit > 3) dust(g, g.wheel.x, 4); }
  g.shake = Math.max(0, g.shake - dt * 1.6);
  if (g.over) {
    stopEngine();
    if (c.crashed) wreckStep(g, dt); // the wreck keeps obeying physics
    return;
  }
  g.time += dt;
  g.track.extend(c.x);
  if (c.crashed) wreckStep(g, dt);
  else step(c, g.track, input, dt);
  if (c.crashed && !g.doll) {
    g.doll = throwDriver(c, g.track.height(c.x));
    if (c.lost >= 0) g.wheel = breakWheel(c);
    g.shake = 0.7;
    dust(g, c.x, 18);
    for (let i = 0; i < 14; i++) g.fx.push({ x: c.x, y: c.y + 0.5, vx: c.vx * 0.5 + (Math.random() - 0.5) * 11, vy: 2 + Math.random() * 7, age: 0, size: 0.04 + Math.random() * 0.07, color: ['#ffd27a', c.s.color, '#3a4050'][i % 3] });
    if (g.race) playCrash();
  }
  g.far = Math.max(g.far, c.x);

  // Continuous engine sound + brake screech + low fuel pulse!
  updateEngine({
    active: true, speed: c.vx, gas: input.gas, carId: c.s.id,
    engineId: g.look.engine || 'stock', crashed: c.crashed, fuel: c.fuel,
  });
  if (input.brake && c.grounded && c.vx > 3.5) playBrakeScreech();
  if (c.fuel > 0 && c.fuel / c.s.tank < 0.22) playLowFuel();

  const stunt = stunts(g.st, c, dt);
  if (stunt) {
    const gain = stunt.coins;
    g.bonus += gain;
    if (stunt.flips) {
      me.stats.flips = (me.stats.flips || 0) + stunt.flips;
      me.stats.maxCombo = Math.max(me.stats.maxCombo || 0, stunt.flips);
      burst(g, c.x, c.y + 1, 32);
    }
    const airMatch = /AIR TIME ([\d.]+)/.exec(stunt.text);
    if (airMatch) me.stats.bestAir = Math.max(me.stats.bestAir || 0, parseFloat(airMatch[1]));
    playStunt(stunt.flips || 0);
    g.pops.push({ text: stunt.text, sub: `+🪙 ${gain}`, age: 0 });
  }

  if (c.grounded && input.gas && Math.abs(c.vx) > 1.8 && Math.random() < 0.5) {
    const back = c.x - c.s.base / 2 - 0.3;
    g.fx.push({ puff: dustColor(g.level), x: back, y: g.track.height(back) + 0.18, vx: c.vx * 0.15 - 1.2, vy: 0.4 + Math.random() * 1.1, age: 0, life: 0.65, size: 0.13, grow: 0.7, alpha: 0.55 });
    if (Math.random() < 0.5) g.fx.push({ x: back + 0.2, y: g.track.height(back) + 0.1, vx: -c.vx * 0.2 - 1, vy: 1.5 + Math.random() * 2.5, age: 0.2, color: g.track.dirt, size: 0.035 });
  }
  // exhaust: a thin haze when idling, thick puffs under load
  const tip = exhaustTip(c.s, g.look);
  if (tip && !c.crashed && c.fuel > 0 && Math.random() < (input.gas ? 0.55 : 0.12)) {
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    g.fx.push({
      puff: input.gas ? '#8b9099' : '#c2c6cc', x: c.x + cos * tip[0] + sin * tip[1], y: c.y + sin * tip[0] - cos * tip[1],
      vx: c.vx * 0.35 - cos * (input.gas ? 2 : 0.6), vy: 0.35 + Math.random() * 0.5, age: 0, life: 1.1, size: 0.09, grow: input.gas ? 0.8 : 0.45, alpha: input.gas ? 0.7 : 0.4,
    });
  }
  if (input.gas && !c.crashed && c.fuel > 0 && g.look.mods?.boost === 'nitro' && Math.random() < 0.5) {
    g.fx.push({ x: c.x - c.s.base * 0.72, y: c.y, vx: -c.vx * 0.4 - 3, vy: (Math.random() - 0.5) * 1.5, age: 0.35, color: '#63accd', size: 0.13 });
  }
  if (g.far > 15 && !g.fuelOut) $('#banner').textContent = '';
  if (!g.race && g.level === me.unlocked && g.far >= goalFor(g.level) && me.unlocked < LEVELS.length - 1) {
    me.unlocked++; save();
    playNewRoad();
    burst(g, c.x, c.y + 1.4, 34);
    g.pops.push({ text: 'NEW ROAD!', sub: LEVELS[me.unlocked].name, age: 0 });
  }

  g.track.coins.forEach((coin, i) => {
    if (!g.taken.has(i) && Math.abs(coin.x - c.x) < 1.6 && Math.abs(g.track.height(coin.x) + 1.2 - c.y) < 2.5) {
      g.taken.add(i); g.coins++;
      playCoin();
      burst(g, coin.x, g.track.height(coin.x) + 1.2, 6, '#d9c67d');
    }
  });
  g.track.fuel.forEach((f, i) => {
    if (!g.cans.has(i) && c.x >= f.x - 1) {
      g.cans.add(i); c.fuel = c.s.tank;
      playFuel();
      burst(g, f.x, g.track.height(f.x) + 1.5, 10, '#da8080');
      g.pops.push({ text: 'FUEL FULL!', sub: '⛽', age: 0.3 });
    }
  });

  for (const [id, o] of g.others) {
    if (!o.out) g.dolls.delete(id);
    else if (!g.dolls.has(id)) g.dolls.set(id, Object.assign(throwDriver({ x: o.x, y: o.y, vx: 6, vy: 0, a: o.a, w: 0, s: CARS.find((v) => v.id === o.car) || CARS[0] }, g.track.height(o.x)), { hat: o.hat }));
  }

  if (g.race) {
    // Immediate out-of-fuel feedback in race mode with quick respawn so timed race stays fair.
    if (c.fuel <= 0) {
      if (g.fuelOut === 0) { playOutOfFuel(); $('#banner').textContent = 'OUT OF FUEL!'; }
      g.fuelOut += dt;
    } else g.fuelOut = 0;
    g.down = c.crashed ? g.down + dt : 0;
    if (g.down > 2.4 || g.fuelOut > 1.1) {
      g.doll = g.wheel = g.cam = null; g.shake = 0;
      g.st = makeStunts();
      g.car = Object.assign(makeCar(c.s, g.track, Math.max(4, c.x - (g.fuelOut > 1.1 ? 0 : 3))), { fuel: Math.max(c.fuel, c.s.tank * 0.4) });
      g.down = g.fuelOut = 0;
      $('#banner').textContent = '';
    }
    if ((g.sent += dt) > 0.1) {
      g.sent = 0;
      f4t.send(room.race?.racers || [], { type: 'POS', out: !!g.doll, lost: c.lost, x: c.x, y: c.y, a: c.a, car: c.s.id, ...g.look }, 'UDP');
    }
    if ((performance.now() - room.race.at) / 1000 - 3 >= g.duration) {
      g.over = true; stopEngine(); $('#banner').textContent = "TIME'S UP!"; report(g.far);
    }
  } else {
    // Solo mode: game over IMMEDIATELY when crashed or fuel reaches 0!
    if (c.crashed) { playCrash(); endSolo('CRASHED!'); }
    else if (c.fuel <= 0) { playOutOfFuel(); endSolo('OUT OF FUEL!'); }
  }
}

function endSolo(text) {
  const g = game, metres = Math.floor(g.far), newBest = metres > g.record;
  g.over = true;
  stopEngine();
  $('#banner').textContent = text;
  const milestones = Math.max(0, Math.floor(metres / 250) - Math.floor(g.record / 250));
  const earned = g.coins * coinValue(g.level) + g.bonus + Math.floor(metres / 50) + milestones * 40 * (g.level + 1);
  me.coins += earned;
  me.record[g.level] = Math.max(g.record, metres);
  me.stats.runs = (me.stats.runs || 0) + 1;
  me.stats.totalDist = (me.stats.totalDist || 0) + metres;
  me.stats.bestRun = Math.max(me.stats.bestRun || 0, metres);
  me.stats.totalCoins = (me.stats.totalCoins || 0) + earned;
  save();
  const wait = g.car.crashed ? 3400 : 950; // time to see the driver tumble
  setTimeout(() => {
    if (game !== g) return;
    game = null;
    if (newBest) playNewRoad();
    screen('over', text, null,
      el('div', { className: 'subtitle', textContent: `Distance ${metres.toLocaleString()} m${newBest ? ' · 🎉 NEW BEST!' : ` · best ${g.record.toLocaleString()} m`}` }),
      el('h2', { style: 'justify-content:center', textContent: `Stunts +🪙${g.bonus} · Total +🪙${earned.toLocaleString()}` }),
      el('div', { className: 'big' },
        g.level < me.unlocked ? btn('▶ Next Road', () => { playClick(1.1); startSolo(g.level + 1); }, 'green') : null,
        btn('🔄 Retry', () => { playClick(1.1); startSolo(g.level); }, 'gold'),
        btn('🔧 Garage & Mods', () => { playClick(); garage(); }, 'purple'),
        el('div', { className: 'home-row' },
          btn('👤 Profile', () => { playClick(); profile(); }, 'slate'),
          btn('🏠 Menu', () => { playClick(); home(); }, 'slate'))));
  }, wait);
}

$('#quit').onclick = () => {
  playBack();
  const g = game;
  if (!g) return;
  if (g.race) { stopEngine(); if (!g.over) report(null); game = null; home(); }
  else if (!g.over) endSolo('RUN ENDED');
};
$('#mute-hud').onclick = () => { toggleMute(); syncMuteButtons(); };

// ---------- drawing ----------
const resize = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; };
addEventListener('resize', () => { resize(); if (!game && !menu.hidden) backdrop(true); });
resize();

function draw() {
  const g = game, c = g.car, t = g.track, W = cv.width, H = cv.height;
  // After a crash the camera eases over to keep both the wreck and the driver in view.
  const aim = g.doll ? { x: (c.x + g.doll.x) / 2, y: (c.y + g.doll.y) / 2, far: Math.abs(g.doll.x - c.x), at: 0.5 } : { x: c.x, y: c.y, far: 0, at: 0.32 };
  if (!g.doll || !g.cam) g.cam = { x: c.x, y: c.y, far: 0, at: 0.32 };
  if (g.doll) for (const k in aim) g.cam[k] += (aim[k] - g.cam[k]) * 0.06;
  const S = Math.min(W / Math.max(18, g.cam.far * 1.4 + 6), H / 12);
  const jolt = () => (Math.random() - 0.5) * g.shake * 0.5;
  const camX = g.cam.x - (W * g.cam.at) / S + jolt(), camY = g.cam.y + jolt();
  const sx = (x) => (x - camX) * S, sy = (y) => H * 0.55 - (y - camY) * S;
  const vw = { W, H, S, camX, sx, sy };
  const night = isNightTheme(t.index);
  scenery(ctx, t, vw, g.clock);
  ground(ctx, t, vw, g.clock);
  drawStartGate(ctx, t, vw, g.clock);
  if (!g.race) drawGoalArch(ctx, goalFor(g.level), t, vw, g.far >= goalFor(g.level), g.clock);
  if (!g.race && g.record > 30) {
    const px = sx(g.record), py = sy(t.height(g.record));
    ctx.fillStyle = '#cfb65b'; ctx.fillRect(px - 0.05 * S, py - 1.55 * S, 0.1 * S, 1.55 * S);
    ctx.textAlign = 'center'; ctx.font = `900 ${0.42 * S}px system-ui,sans-serif`;
    ctx.strokeStyle = '#141b2d'; ctx.lineWidth = 0.09 * S;
    ctx.strokeText('BEST', px, py - 1.68 * S); ctx.fillText('BEST', px, py - 1.68 * S);
  }
  t.coins.forEach((coin, i) => {
    if (!g.taken.has(i) && sx(coin.x) > -S && sx(coin.x) < W + S) drawCoin(ctx, sx(coin.x), sy(t.height(coin.x) + 1.2), S, g.clock);
  });
  t.fuel.forEach((f, i) => {
    if (!g.cans.has(i) && sx(f.x) > -S && sx(f.x) < W + S) fuelCan(ctx, sx(f.x), sy(t.height(f.x) + 1.5), S, g.clock);
  });

  ctx.globalAlpha = 0.68;
  for (const [id, o] of g.others) {
    const stats = CARS.find((v) => v.id === o.car) || CARS[0];
    drawCarShadow(ctx, sx(o.x), sy(t.height(o.x)), S, o.y - t.height(o.x) - stats.wheel, stats.base);
    drawCar(ctx, { x: sx(o.x), y: sy(o.y), a: o.a, stats, spin: o.x / stats.wheel, look: o, time: g.clock, gas: true, night, empty: o.out, lost: o.lost }, S);
    ctx.fillStyle = colorOf(id); ctx.beginPath(); ctx.arc(sx(o.x), sy(o.y + 2.35), 0.24 * S, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.05 * S; ctx.stroke();
  }
  ctx.globalAlpha = 1;

  drawCarShadow(ctx, sx(c.x), sy(t.height(c.x)), S, c.y - t.height(c.x) - c.s.wheel, c.s.base);
  drawCar(ctx, {
    x: sx(c.x), y: sy(c.y), a: c.a, stats: c.s, comp: c.comp, spin: c.spin,
    look: g.look, time: g.clock, gas: input.gas && !c.crashed && c.fuel > 0, brake: input.brake, night, empty: !!g.doll, lost: c.lost,
  }, S);
  if (g.race) {
    ctx.fillStyle = colorOf(f4t.me.id); ctx.beginPath(); ctx.arc(sx(c.x), sy(c.y + 2.35), 0.24 * S, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.05 * S; ctx.stroke();
  }
  for (const d of g.dolls.values()) drawThrownDriver(ctx, d, sx(d.x), sy(d.y), S, d.hat);
  if (g.wheel) { ctx.save(); ctx.translate(sx(g.wheel.x), sy(g.wheel.y)); drawWheel(ctx, g.look.wheels, g.wheel.r * S, -g.wheel.a, g.look.parts?.tires || 0); ctx.restore(); }
  if (g.doll) drawThrownDriver(ctx, g.doll, sx(g.doll.x), sy(g.doll.y), S, g.look.hat);
  for (const p of g.fx) {
    if (p.puff) { drawPuff(ctx, sx(p.x), sy(p.y), p.size * S * 1.6, p.puff, p.alpha * (1 - p.age / p.life)); continue; }
    ctx.globalAlpha = Math.max(0, 1 - p.age / 0.85); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), p.size * S, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  weatherFx(ctx, t, vw, g.clock);

  g.pops.forEach((p, i) => {
    ctx.globalAlpha = Math.min(1, (1.8 - p.age) * 2); ctx.textAlign = 'center';
    ctx.font = `900 ${0.88 * S}px system-ui,sans-serif`; ctx.lineWidth = 0.16 * S; ctx.strokeStyle = '#141b2d';
    const y = H * 0.28 + i * 1.5 * S - p.age * S;
    for (const [text, dy, color] of [[p.text, 0, '#ded18e'], [p.sub, 0.9 * S, '#ffffff']]) {
      ctx.strokeText(text, W / 2, y + dy); ctx.fillStyle = color; ctx.fillText(text, W / 2, y + dy);
    }
  });
  ctx.globalAlpha = 1;

  $('#coins').textContent = `${g.coins * (g.race ? 0 : coinValue(g.level)) + g.bonus}`;
  const left = g.race ? Math.max(0, Math.ceil(g.duration - Math.max(0, (performance.now() - (room.race?.at || 0)) / 1000 - 3))) : 0;
  $('#dist').textContent = g.race ? `${Math.floor(g.far)}m · ⏱${left}s` : `${Math.floor(g.far)}m / ${goalFor(g.level)}m`;
  $('#speed').textContent = Math.round(Math.abs(c.vx) * 4.2);
  const f = $('#fuel'), pct = Math.max(0, Math.min(100, (c.fuel / c.s.tank) * 100));
  f.style.width = pct + '%';
  f.classList.toggle('low', pct < 25);
}

// ---------- input and loop ----------
for (const [id, key] of [['#gas', 'gas'], ['#brake', 'brake']]) {
  const b = $(id);
  const set = (v) => (e) => { e.preventDefault(); unlockAudio(); input[key] = v; b.classList.toggle('down', v); };
  b.addEventListener('pointerdown', set(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
}
// Holding a pedal must not count as a "long press": phones buzz and open menus for that.
// Cancelling the touch events stops the gesture; the pointer events above still arrive.
for (const el of ['#gas', '#brake', '#cv'].map($)) {
  for (const ev of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
}
for (const ev of ['contextmenu', 'selectstart']) addEventListener(ev, (e) => e.preventDefault());
const KEYS = { ArrowRight: 'gas', KeyD: 'gas', ArrowLeft: 'brake', KeyA: 'brake' };
addEventListener('keydown', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = true; });
addEventListener('keyup', (e) => { if (KEYS[e.code]) input[KEYS[e.code]] = false; });
addEventListener('blur', () => {
  input.gas = input.brake = false; stopEngine();
  document.querySelectorAll('.pedal').forEach((b) => b.classList.remove('down'));
});

let last = performance.now(), acc = 0;
function frame(now) {
  const rawDt = Math.min(0.1, (now - last) / 1000);
  acc += rawDt; last = now;
  while (acc >= 1 / 60) { if (game) update(1 / 60); acc -= 1 / 60; }
  if (game) draw();
  else if (showcaseEl) drawShowcase(rawDt);
  requestAnimationFrame(frame);
}

f4t.connect();
home();
if (stored.problem === 'rejected') toast('Saved data was changed or damaged. Starting fresh.');
if (stored.problem === 'unavailable') toast('Could not open your save. Reload to try again.');
requestAnimationFrame(frame);
