// All drawing is original canvas code: scenery, cars, costumes and effects.
import { DROP, RAMP_GAP, HATS, PAINTS, ENGINES, WHEELS } from './shared.js';

const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const THEMES = [
  ['tree', 'sun'], ['barn', 'sun'], ['cactus', 'sun'], ['pine', 'sun'], ['rock', 'sun'], ['snowpine', 'snow'],
  ['tower', 'moon'], ['deadtree', 'fog'], ['rock', 'embers'], ['dome', 'stars'], ['rock', 'sun'], ['snowpine', 'snow'],
];

const dot = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
const poly = (ctx, color, pts) => {
  ctx.fillStyle = color; ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fill();
};
const box = (ctx, color, x, y, w, h, r = 0) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };

function prop(ctx, kind, x, y, S, k) {
  const h = (1.6 + k * 1.6) * S;
  const trunk = () => box(ctx, '#6b4423', x - 0.12 * S, y - h * 0.5, 0.24 * S, h * 0.5);
  if (kind === 'tree') { trunk(); for (const [dx, dy, r] of [[0, -0.8, 0.34], [-0.22, -0.62, 0.26], [0.22, -0.62, 0.26]]) dot(ctx, x + dx * h, y + dy * h, r * h, dy < -0.7 ? '#4fae4a' : '#3d9440'); }
  else if (kind === 'pine' || kind === 'snowpine') {
    trunk();
    for (let i = 0; i < 3; i++) {
      const top = y - h * (0.65 + i * 0.22), w = h * (0.36 - i * 0.07);
      poly(ctx, '#23603a', [[x - w, top + h * 0.3], [x, top], [x + w, top + h * 0.3]]);
      if (kind === 'snowpine') poly(ctx, '#fff', [[x - w * 0.4, top + h * 0.12], [x, top], [x + w * 0.4, top + h * 0.12]]);
    }
  } else if (kind === 'cactus') {
    box(ctx, '#3f8f4f', x - 0.18 * S, y - h, 0.36 * S, h, 0.18 * S);
    box(ctx, '#3f8f4f', x - 0.62 * S, y - h * 0.75, 0.24 * S, h * 0.35, 0.12 * S); box(ctx, '#3f8f4f', x - 0.62 * S, y - h * 0.46, 0.55 * S, 0.22 * S);
    box(ctx, '#3f8f4f', x + 0.38 * S, y - h * 0.62, 0.24 * S, h * 0.3, 0.12 * S); box(ctx, '#3f8f4f', x + 0.1 * S, y - h * 0.38, 0.5 * S, 0.22 * S);
  } else if (kind === 'barn' && k > 0.6) {
    box(ctx, '#b23b32', x - S, y - 1.4 * S, 2 * S, 1.4 * S); poly(ctx, '#6e2a26', [[x - 1.15 * S, y - 1.35 * S], [x, y - 2.3 * S], [x + 1.15 * S, y - 1.35 * S]]);
    box(ctx, '#f3e3c3', x - 0.35 * S, y - 0.85 * S, 0.7 * S, 0.85 * S);
  } else if (kind === 'barn') { for (let i = -1; i <= 1; i++) box(ctx, '#c9a26b', x + i * 0.6 * S, y - 0.8 * S, 0.14 * S, 0.8 * S); box(ctx, '#c9a26b', x - 0.75 * S, y - 0.6 * S, 1.65 * S, 0.12 * S); }
  else if (kind === 'tower') {
    box(ctx, '#2c3560', x - 0.8 * S, y - h * 1.6, 1.6 * S, h * 1.6);
    for (let i = 0; i < 12; i++) if (hash(x * 0 + k * 90 + i) > 0.4) box(ctx, '#ffd86b', x - 0.55 * S + (i % 3) * 0.45 * S, y - h * 1.5 + Math.floor(i / 3) * h * 0.33, 0.22 * S, 0.28 * S);
  } else if (kind === 'deadtree') {
    ctx.strokeStyle = '#4a3f30'; ctx.lineWidth = 0.18 * S; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h);
    ctx.moveTo(x, y - h * 0.6); ctx.lineTo(x - h * 0.3, y - h * 0.85); ctx.moveTo(x, y - h * 0.45); ctx.lineTo(x + h * 0.3, y - h * 0.7); ctx.stroke();
  } else if (kind === 'dome') { ctx.fillStyle = '#9fd8ff88'; ctx.beginPath(); ctx.arc(x, y, h * 0.55, Math.PI, 0); ctx.fill(); box(ctx, '#8b909c', x - h * 0.6, y - 0.15 * S, h * 1.2, 0.2 * S); }
  else poly(ctx, '#0000004d', [[x - h * 0.45, y], [x - h * 0.2, y - h * 0.35], [x + h * 0.15, y - h * 0.45], [x + h * 0.45, y]]);
}

export function scenery(ctx, t, view, time) {
  const { W, H, S, camX, sx, sy } = view;
  const [kind, weather] = THEMES[t.index];
  const night = weather === 'moon' || weather === 'stars' || weather === 'embers';
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.75);
  sky.addColorStop(0, night ? '#05060f' : t.sky); sky.addColorStop(1, night ? t.sky : '#fff6e0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  if (night) for (let i = 0; i < 70; i++) dot(ctx, hash(i) * W, hash(i + 99) * H * 0.5, (0.6 + hash(i + 7)) * S * 0.035, '#ffffffaa');
  const bx = W * 0.82, by = H * 0.2;
  if (weather === 'sun' || weather === 'snow') { dot(ctx, bx, by, S * 1.4, '#fff3a355'); dot(ctx, bx, by, S * 0.9, '#ffe066'); }
  if (weather === 'moon') dot(ctx, bx, by, S * 0.8, '#f1f3ff');
  if (weather === 'stars') { dot(ctx, bx, by, S, '#3b82f6'); dot(ctx, bx - S * 0.25, by - S * 0.2, S * 0.4, '#4ade80'); }
  for (let i = 0; i < 6; i++) { // clouds
    if (night) break;
    const x = ((((hash(i) * 60 - camX * 0.08 - time * 0.4) % 40) + 40) % 40) * S - 4 * S, y = H * (0.08 + hash(i + 3) * 0.22);
    for (const [dx, dy, r] of [[0, 0, 0.7], [0.8, 0.15, 0.55], [-0.8, 0.2, 0.5]]) dot(ctx, x + dx * S, y + dy * S, r * S, '#ffffffbb');
  }
  for (const [speed, base, amp, color] of [[0.15, 0.46, 2.2, '#00000018'], [0.35, 0.56, 1.3, '#00000024']]) {
    const pts = [[0, H]];
    for (let px = 0; px <= W + 16; px += 16) { const wx = px / S + camX * speed; pts.push([px, H * base + (Math.sin(wx * 0.23) + 0.6 * Math.sin(wx * 0.61 + 2)) * amp * S * 0.6]); }
    pts.push([W, H]);
    poly(ctx, color, pts);
  }
  for (let i = Math.floor(camX / 9) - 1; i * 9 < camX + W / S + 9; i++) {
    const wx = i * 9 + hash(i) * 6;
    if (wx > 2) prop(ctx, kind, sx(wx), sy(t.height(wx)) + 0.15 * S, S, hash(i + 31));
  }
}

export function ground(ctx, t, view) {
  const { W, H, S, camX, sx, sy } = view;
  const top = [];
  for (let px = -8; px <= W + 8; px += 6) top.push([px, sy(t.height(px / S + camX))]);
  poly(ctx, t.dirt, [[-8, H], ...top, [W + 8, H]]);
  for (let i = Math.floor(camX); i < camX + W / S + 1; i++) // pebbles
    for (let j = 0; j < 3; j++) dot(ctx, sx(i + hash(i * 3 + j)), sy(t.height(i)) + (0.7 + hash(i + j * 17) * 4) * S, (0.06 + hash(i * 7 + j) * 0.12) * S, '#00000033');
  const line = (color, width, dy) => {
    ctx.strokeStyle = color; ctx.lineWidth = width * S; ctx.lineJoin = 'round'; ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy * S) : ctx.moveTo(x, y + dy * S)));
    ctx.stroke();
  };
  line('#00000040', 0.2, 0.42); line(t.ground, 0.42, 0.14); line('#ffffff55', 0.07, -0.04);
  for (let x = 160 + Math.max(0, Math.floor((camX - 160) / RAMP_GAP)) * RAMP_GAP; x < camX + W / S + 30; x += RAMP_GAP) { // ramp warning signs
    const at = x - 22;
    if (at < camX - 2 || at > camX + W / S + 2) continue;
    const px = sx(at), py = sy(t.height(at));
    box(ctx, '#555', px - 0.06 * S, py - 1.2 * S, 0.12 * S, 1.2 * S);
    poly(ctx, '#ffcc00', [[px - 0.6 * S, py - 1.2 * S], [px, py - 2.2 * S], [px + 0.6 * S, py - 1.2 * S]]);
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.font = `bold ${0.55 * S}px monospace`; ctx.fillText('!', px, py - 1.35 * S);
  }
}

export function weatherFx(ctx, t, view, time) {
  const { W, H, S, camX } = view;
  const weather = THEMES[t.index][1];
  if (weather === 'snow' || weather === 'embers') for (let i = 0; i < 60; i++) {
    const dir = weather === 'snow' ? 1 : -1;
    const x = (((hash(i) * W - camX * S * 0.5) % W) + W) % W;
    const y = (((hash(i + 50) * H + time * dir * (1 + hash(i)) * S) % H) + H) % H;
    dot(ctx, x, y, (0.04 + hash(i + 9) * 0.06) * S, weather === 'snow' ? '#ffffffcc' : '#ff8a3dcc');
  }
  if (weather === 'fog') { ctx.fillStyle = '#d5dfc02e'; ctx.fillRect(0, H * 0.5, W, H * 0.5); }
}

export function coin(ctx, x, y, S, time) {
  const w = Math.max(0.12, Math.abs(Math.cos(time * 4 + x * 0.01)));
  ctx.save(); ctx.translate(x, y); ctx.scale(w, 1);
  dot(ctx, 0, 0, 0.36 * S, '#b4750a'); dot(ctx, 0, 0, 0.29 * S, '#ffd23f');
  ctx.fillStyle = '#b4750a'; ctx.textAlign = 'center'; ctx.font = `bold ${0.4 * S}px monospace`; ctx.fillText('R', 0, 0.14 * S);
  ctx.restore();
}

export function fuelCan(ctx, x, y, S, time) {
  y += Math.sin(time * 3) * 0.12 * S;
  dot(ctx, x, y + 0.45 * S, 0.75 * S, '#ffffff33');
  box(ctx, '#d7262b', x - 0.38 * S, y, 0.76 * S, 0.95 * S, 0.1 * S); box(ctx, '#8f1418', x - 0.2 * S, y - 0.18 * S, 0.4 * S, 0.2 * S);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `bold ${0.5 * S}px monospace`; ctx.fillText('F', x, y + 0.66 * S);
}

// Driver's head at (x, y); r is its radius in pixels.
export function hat(ctx, id, x, y, r) {
  if (id === 'cap') { ctx.fillStyle = '#d7262b'; ctx.beginPath(); ctx.arc(x, y - r * 0.2, r, Math.PI, 0); ctx.fill(); box(ctx, '#d7262b', x, y - r * 0.4, r * 1.7, r * 0.3, r * 0.15); }
  else if (id === 'helmet') { ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(x, y - r * 0.1, r * 1.3, Math.PI * 0.85, Math.PI * 2.05); ctx.fill(); box(ctx, '#fff', x - r * 1.15, y - r * 0.95, r * 2.3, r * 0.28); box(ctx, '#0b1220cc', x + r * 0.2, y - r * 0.4, r * 1.05, r * 0.6, r * 0.2); }
  else if (id === 'cowboy') { box(ctx, '#8b5a2b', x - r * 1.9, y - r * 0.85, r * 3.8, r * 0.35, r * 0.17); box(ctx, '#8b5a2b', x - r * 0.95, y - r * 2, r * 1.9, r * 1.3, r * 0.5); box(ctx, '#3b2412', x - r * 0.95, y - r * 1.15, r * 1.9, r * 0.25); }
  else if (id === 'wizard') { poly(ctx, '#5b21b6', [[x - r * 1.3, y - r * 0.6], [x - r * 0.5, y - r * 3.1], [x + r * 1.3, y - r * 0.6]]); dot(ctx, x - r * 0.1, y - r * 1.4, r * 0.22, '#ffd23f'); dot(ctx, x + r * 0.3, y - r * 0.95, r * 0.16, '#ffd23f'); }
  else if (id === 'ninja') { box(ctx, '#111827', x - r, y - r * 0.55, r * 2, r * 0.5); poly(ctx, '#111827', [[x - r, y - r * 0.4], [x - r * 2.4, y - r * 0.9], [x - r * 2.2, y - r * 0.1]]); }
  else if (id === 'crown') poly(ctx, '#ffc21c', [[x - r, y - r * 0.6], [x - r * 1.1, y - r * 1.9], [x - r * 0.45, y - r * 1.2], [x, y - r * 2.1], [x + r * 0.45, y - r * 1.2], [x + r * 1.1, y - r * 1.9], [x + r, y - r * 0.6]]);
  else { ctx.fillStyle = '#3b2412'; ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 1.05, Math.PI, 0); ctx.fill(); }
}

function paintJob(ctx, id, S, half) {
  const from = (-half - 0.35) * S, width = (half * 2 + 0.7) * S;
  if (id === 'stripes') for (const y of [-0.22, -0.02]) box(ctx, '#ffffffdd', from, y * S, width, 0.09 * S);
  if (id === 'checker') for (let i = 0; i * 0.2 * S < width; i++) for (let j = 0; j < 2; j++) box(ctx, (i + j) % 2 ? '#111' : '#fff', from + i * 0.2 * S, (-0.2 + j * 0.2) * S, 0.2 * S, 0.2 * S);
  if (id === 'stars') for (let i = 0; i < 5; i++) {
    const cx = from + width * (0.12 + i * 0.19), pts = [];
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = (k % 2 ? 0.07 : 0.17) * S; pts.push([cx + Math.cos(a) * r, -0.07 * S + Math.sin(a) * r]); }
    poly(ctx, '#fff', pts);
  }
  if (id === 'flames') for (const [color, len] of [['#ff7a00', 1], ['#ffe14d', 0.65]]) {
    const x = from + width, pts = [[x, -0.35 * S]];
    for (let i = 0; i < 3; i++) pts.push([x - width * len * (0.75 - i * 0.12), (-0.26 + i * 0.18) * S], [x - width * 0.18, (-0.17 + i * 0.18) * S]);
    pts.push([x, 0.2 * S]);
    poly(ctx, color, pts);
  }
}

const known = (list, id) => (list.some((i) => i.id === id) ? id : list[0].id);

export function drawWheel(ctx, id, r, spin, tires = 0) {
  ctx.save(); ctx.rotate(spin);
  const rim = { stock: '#cfd4dc', offroad: '#8d949e', chrome: '#f4f8ff', neon: '#111827', spiked: '#b91c1c', gold: '#ffd23f' }[id];
  if (id === 'neon') dot(ctx, 0, 0, r * 1.22, '#22d3ee44');
  const knobs = (id === 'offroad' ? 14 : 10) + Math.floor(tires / 2), depth = id === 'offroad' ? 1.16 : 1.07 + tires * 0.008;
  dot(ctx, 0, 0, r, '#16181c');
  for (let k = 0; k < knobs; k++) {
    ctx.rotate((Math.PI * 2) / knobs);
    if (id === 'spiked') poly(ctx, '#d1d5db', [[-r * 0.1, -r * 0.93], [0, -r * 1.3], [r * 0.1, -r * 0.93]]);
    else box(ctx, '#16181c', -r * 0.11, -r * depth, r * 0.22, r * 0.2);
  }
  if (tires >= 5) { ctx.strokeStyle = tires >= 8 ? '#ffd23f' : '#e5e7eb'; ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, 7); ctx.stroke(); }
  dot(ctx, 0, 0, r * 0.6, rim);
  if (id === 'neon') { ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, 7); ctx.stroke(); }
  const spokes = id === 'chrome' ? 10 : id === 'gold' ? 8 : 5;
  for (let k = 0; k < spokes; k++) { ctx.rotate((Math.PI * 2) / spokes); box(ctx, id === 'neon' ? '#22d3ee' : id === 'gold' ? '#8a5a00' : '#555c66', -r * (spokes > 6 ? 0.035 : 0.065), -r * 0.56, r * (spokes > 6 ? 0.07 : 0.13), r * 0.5); }
  dot(ctx, 0, 0, r * 0.17, id === 'gold' ? '#fff3b0' : '#333');
  ctx.restore();
}

// Engine sitting on a deck whose centre is (0, 0); S is pixels per metre.
export function drawEngine(ctx, id, S, tune = 0) {
  if (id === 'stock') { box(ctx, '#6b7280', -0.28 * S, -0.25 * S, 0.56 * S, 0.25 * S, 0.05 * S); for (let i = 0; i < 3; i++) box(ctx, '#374151', (-0.2 + i * 0.16) * S, -0.33 * S, 0.08 * S, 0.1 * S); }
  if (id === 'sport') { box(ctx, '#6b7280', -0.3 * S, -0.22 * S, 0.6 * S, 0.22 * S); box(ctx, '#dc2626', -0.26 * S, -0.42 * S, 0.52 * S, 0.22 * S, 0.1 * S); for (let i = 0; i < 4; i++) box(ctx, '#fecaca', (-0.18 + i * 0.11) * S, -0.38 * S, 0.04 * S, 0.14 * S); }
  if (id === 'turbo') { box(ctx, '#4b5563', -0.32 * S, -0.3 * S, 0.5 * S, 0.3 * S, 0.06 * S); dot(ctx, 0.2 * S, -0.34 * S, 0.22 * S, '#d1d5db'); dot(ctx, 0.2 * S, -0.34 * S, 0.11 * S, '#2563eb'); box(ctx, '#d1d5db', -0.2 * S, -0.55 * S, 0.42 * S, 0.11 * S, 0.05 * S); }
  if (id === 'v8') {
    box(ctx, '#374151', -0.36 * S, -0.22 * S, 0.72 * S, 0.22 * S);
    for (let i = 0; i < 4; i++) box(ctx, '#e5e7eb', (-0.32 + i * 0.18) * S, -0.42 * S, 0.1 * S, 0.22 * S, 0.04 * S);
    box(ctx, '#f9fafb', -0.24 * S, -0.62 * S, 0.48 * S, 0.22 * S, 0.06 * S); box(ctx, '#dc2626', -0.14 * S, -0.78 * S, 0.4 * S, 0.17 * S, 0.06 * S); box(ctx, '#111', 0.18 * S, -0.75 * S, 0.09 * S, 0.11 * S);
  }
  if (id === 'ev') { box(ctx, '#0f766e', -0.36 * S, -0.4 * S, 0.72 * S, 0.4 * S, 0.08 * S); box(ctx, '#5eead4', -0.3 * S, -0.34 * S, 0.6 * S, 0.06 * S); poly(ctx, '#fde047', [[0.03 * S, -0.34 * S], [-0.13 * S, -0.14 * S], [-0.01 * S, -0.15 * S], [-0.06 * S, -0.01 * S], [0.13 * S, -0.22 * S], [0.01 * S, -0.21 * S]]); }
  for (let i = 0; i < Math.floor(tune / 2); i++) dot(ctx, (-0.24 + i * 0.16) * S, -0.04 * S, 0.045 * S, '#ffd23f');
}

// Body panels per car. Also used as the clip area for paint jobs.
function bodyPath(ctx, id, S, half) {
  const L = -half - 0.35, R = half + 0.35;
  const shape = {
    buggy: [[L, -0.3], [0.05, -0.35], [R - 0.4, -0.35], [R, -0.1], [R, 0.22], [L, 0.22]],
    scoot: [[L, -0.18], [R - 0.55, -0.18], [R - 0.3, -0.5], [R, -0.05], [R - 0.1, 0.18], [L, 0.18]],
    pickup: [[L, -0.55], [-0.62, -0.55], [-0.62, -0.35], [0.55, -0.4], [R, -0.3], [R, 0.24], [L, 0.24]],
    jeep: [[L, -0.45], [-0.6, -0.45], [-0.5, -0.32], [0.45, -0.32], [0.55, -0.5], [R, -0.45], [R, 0.24], [L, 0.24]],
    monster: [[L, -0.5], [-0.6, -0.62], [0.55, -0.55], [R, -0.35], [R, 0.15], [R - 0.3, 0.28], [L + 0.3, 0.28], [L, 0.15]],
    rally: [[L, -0.42], [-0.6, -0.5], [0.45, -0.42], [R, -0.08], [R, 0.2], [L, 0.2]],
  }[id];
  ctx.beginPath();
  shape.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)));
  ctx.closePath();
}

export function drawCar(ctx, car, S) {
  const { x, y, a, stats, comp = [0, 0], spin = 0, look = {} } = car;
  const paint = known(PAINTS, look.paint), engine = known(ENGINES, look.engine), wheels = known(WHEELS, look.wheels);
  const lvl = (k) => Math.max(0, Math.min(8, Math.floor(Number(look.parts?.[k]) || 0)));
  const color = paint === 'gold' ? '#e8b019' : stats.color;
  const half = stats.base / 2, id = stats.id;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-a);

  // fuel tank upgrade: cans strapped to the tail, bigger with each level
  if (lvl('tank')) {
    const n = lvl('tank') > 4 ? 2 : 1, h = 0.34 + lvl('tank') * 0.045;
    for (let i = 0; i < n; i++) { const tx = -half - 0.66 - i * 0.3; box(ctx, '#d7262b', tx * S, (0.1 - h) * S, 0.27 * S, h * S, 0.05 * S); box(ctx, '#7f1014', (tx + 0.06) * S, (0.03 - h) * S, 0.14 * S, 0.08 * S); }
  }
  // driver
  box(ctx, '#2f3a56', -0.45 * S, -0.82 * S, 0.45 * S, 0.5 * S, 0.14 * S);
  dot(ctx, -0.2 * S, -1.0 * S, 0.25 * S, '#ffd7a8'); dot(ctx, -0.1 * S, -1.02 * S, 0.04 * S, '#222');
  hat(ctx, known(HATS, look.hat), -0.2 * S, -1.0 * S, 0.25 * S);
  const bar = (pts) => { ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 0.09 * S; ctx.beginPath(); pts.forEach(([bx, by], i) => (i ? ctx.lineTo(bx * S, by * S) : ctx.moveTo(bx * S, by * S))); ctx.stroke(); };
  if (id === 'buggy') bar([[-0.85, -0.3], [-0.65, -1.15], [0.1, -1.15], [0.3, -0.35]]);
  if (id === 'jeep') { bar([[-0.75, -0.35], [-0.7, -1.2], [0.3, -1.2], [0.5, -0.45]]); dot(ctx, (-half - 0.45) * S, -0.25 * S, 0.3 * S, '#16181c'); dot(ctx, (-half - 0.45) * S, -0.25 * S, 0.13 * S, '#999'); }
  if (id === 'pickup') poly(ctx, color, [[-0.65 * S, -0.35 * S], [-0.62 * S, -1.38 * S], [0.22 * S, -1.38 * S], [0.55 * S, -0.4 * S], [0.42 * S, -0.4 * S], [0.14 * S, -1.25 * S], [-0.5 * S, -1.25 * S], [-0.5 * S, -0.35 * S]]);
  if (id === 'monster') { bar([[-0.9, -0.5], [-0.7, -1.25], [0.15, -1.25], [0.45, -0.55]]); for (let i = 0; i < 3; i++) dot(ctx, (-0.55 + i * 0.3) * S, -1.33 * S, 0.09 * S, '#fff6b0'); }
  if (id === 'rally') { box(ctx, color, (-half - 0.55) * S, -0.85 * S, 0.6 * S, 0.14 * S); box(ctx, '#222', (-half - 0.25) * S, -0.75 * S, 0.1 * S, 0.35 * S); bar([[-0.75, -0.5], [-0.45, -1.3], [0.05, -1.3], [0.45, -0.42]]); }

  // exhausts: none on electric, two on the big engines
  if (engine !== 'ev') {
    const pipes = engine === 'turbo' || engine === 'v8' ? 2 : 1;
    for (let i = 0; i < pipes; i++) box(ctx, engine === 'stock' ? '#777' : '#d1d5db', (-half - 0.62) * S, (0.02 + i * 0.14) * S, 0.4 * S, 0.11 * S, 0.05 * S);
    if (lvl('motor') >= 4 && spin % 2 > 0.6) poly(ctx, '#ff9f1c', [[(-half - 0.62) * S, 0.03 * S], [(-half - 1.05) * S, 0.08 * S], [(-half - 0.62) * S, 0.13 * S]]);
  }

  ctx.fillStyle = color; bodyPath(ctx, id, S, half); ctx.fill();
  ctx.save(); bodyPath(ctx, id, S, half); ctx.clip(); paintJob(ctx, paint, S, half); ctx.restore();
  ctx.strokeStyle = '#00000055'; ctx.lineWidth = 0.05 * S; bodyPath(ctx, id, S, half); ctx.stroke();
  if (id === 'scoot') bar([[0.3, -0.18], [0.45, -0.72]]);
  if (id === 'buggy' || id === 'scoot' || id === 'monster' || id === 'rally') poly(ctx, '#bfe6ffcc', [[0.14 * S, -0.42 * S], [0.29 * S, -0.72 * S], [0.45 * S, -0.42 * S]]);
  if (id === 'rally') { dot(ctx, -0.95 * S, -0.15 * S, 0.22 * S, '#fff'); ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.font = `bold ${0.3 * S}px monospace`; ctx.fillText('7', -0.95 * S, -0.05 * S); }
  dot(ctx, (half + 0.27) * S, -0.08 * S, 0.09 * S, '#fff6b0'); box(ctx, '#ff3b30', (-half - 0.34) * S, -0.2 * S, 0.09 * S, 0.17 * S);

  ctx.save(); ctx.translate((half - 0.25) * S, -0.34 * S); drawEngine(ctx, engine, S, lvl('motor')); ctx.restore();

  [-half, half].forEach((wx, i) => {
    const r = stats.wheel * S, wy = (DROP - (comp[i] || 0)) * S, top = -0.05 * S;
    ctx.save(); ctx.translate(wx * S, 0);
    // suspension upgrade: a coil spring whose colour and thickness grow
    const s = lvl('susp');
    ctx.strokeStyle = s >= 6 ? '#ffd23f' : s >= 3 ? '#ef4444' : '#9ca3af'; ctx.lineWidth = (0.07 + s * 0.008) * S; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, top);
    for (let k = 1; k <= 6; k++) ctx.lineTo((k % 2 ? 0.16 : -0.16) * S, top + ((wy - top) * k) / 7);
    ctx.lineTo(0, wy); ctx.stroke();
    ctx.translate(0, wy);
    drawWheel(ctx, wheels, r, spin, lvl('tires'));
    ctx.restore();
  });
  ctx.restore();
}
