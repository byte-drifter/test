// Playful cartoon-arcade canvas renderer: scenery, roads, cars, mods, costumes and FX.
import { DROP, RAMP_GAP, HATS, PAINTS, ENGINES, WHEELS, COLORS, MODS, LEVELS, goalFor, makeTrack } from './shared.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const THEMES = [
  { prop: 'tree',     weather: 'sun',    far: '#68b96a', mid: '#4e9e4c', edge: '#7de055', line: '#47942a', skyBot: '#e8f9ff', sun: '#ffe359', accent: '#ffffff66' },
  { prop: 'barn',     weather: 'sun',    far: '#98c468', mid: '#78aa42', edge: '#a2dc52', line: '#5f942c', skyBot: '#fff5da', sun: '#ffd84d', accent: '#ffffff55' },
  { prop: 'cactus',   weather: 'sun',    far: '#e2a35f', mid: '#cf8c45', edge: '#f5ce6b', line: '#d49d37', skyBot: '#fff3d4', sun: '#ffd166', accent: '#fff4c266' },
  { prop: 'pine',     weather: 'sun',    far: '#5b8ea6', mid: '#3a6f59', edge: '#46a360', line: '#225934', skyBot: '#e0f5f2', sun: '#ffe680', accent: '#ffffff44' },
  { prop: 'rock',     weather: 'sun',    far: '#d17858', mid: '#b05538', edge: '#e06e47', line: '#9d3e23', skyBot: '#ffe6d5', sun: '#ffcb69', accent: '#ffd5b844' },
  { prop: 'snowpine', weather: 'snow',   far: '#9fc5df', mid: '#7ea8c9', edge: '#ffffff', line: '#b8d7ed', skyBot: '#ffffff', sun: '#fff7c2', accent: '#ffffffaa' },
  { prop: 'tower',    weather: 'moon',   far: '#1d274d', mid: '#141b36', edge: '#4b5563', line: '#facc15', skyBot: '#3b4a85', sun: '#e0e7ff', accent: '#93c5fd66' },
  { prop: 'deadtree', weather: 'fog',    far: '#5a6e4c', mid: '#455939', edge: '#6d9142', line: '#3b5424', skyBot: '#dce8c5', sun: '#eef5b8', accent: '#d8f3dc55' },
  { prop: 'lava',     weather: 'embers', far: '#5c2626', mid: '#3d1d1d', edge: '#574848', line: '#ff5d1f', skyBot: '#a13322', sun: '#ff7b29', accent: '#ff922b66' },
  { prop: 'dome',     weather: 'stars',  far: '#2a2f4d', mid: '#1c2038', edge: '#d8dce8', line: '#9aa0b2', skyBot: '#18224a', sun: '#60a5fa', accent: '#ffffff66' },
  { prop: 'marsrock', weather: 'sun',    far: '#b8613f', mid: '#91462c', edge: '#cf693c', line: '#8a391e', skyBot: '#f5b895', sun: '#ffe3a3', accent: '#ffd2a655' },
  { prop: 'snowpine', weather: 'snow',   far: '#79a4d4', mid: '#567fa8', edge: '#f5fbff', line: '#9bbad6', skyBot: '#e8f3ff', sun: '#fff5c2', accent: '#ffffffaa' },
];

export const isNightTheme = (index) => ['moon', 'stars', 'embers'].includes(THEMES[index]?.weather);

const OUTLINE = '#1b2234';
const dot = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); ctx.fill(); };
const ring = (ctx, x, y, r, color, lw) => { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); ctx.stroke(); };
const poly = (ctx, color, pts, stroke = null, lw = 0) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (color) { ctx.fillStyle = color; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
};
const box = (ctx, color, x, y, w, h, r = 0, stroke = null, lw = 0) => {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (color) { ctx.fillStyle = color; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
};
const known = (list, id) => (list.some((i) => i.id === id) ? id : list[0].id);

function shadeHex(hex, amt) {
  if (!hex || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) return hex || '#888';
  let h = hex.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) + amt);
  const g = clamp(((n >> 8) & 255) + amt);
  const b = clamp((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

// Per-car anchor coordinates (in metres, relative to car body origin).
function anchors(id, half) {
  const L = -half - 0.35, R = half + 0.35;
  return {
    buggy:   { driver: [-0.20, -1.00], engine: [half - 0.25, -0.34], wing: [L + 0.05, -0.34], bumper: [R + 0.02, 0.04], roof: [-0.28, -1.16], exhaust: [L - 0.04, 0.04], tank: [L - 0.05, 0.08] },
    scoot:   { driver: [-0.22, -0.88], engine: [half - 0.25, -0.24], wing: [L + 0.08, -0.20], bumper: [R + 0.02, 0.06], roof: [-0.22, -1.28], exhaust: [L - 0.02, 0.06], tank: [L - 0.05, 0.08] },
    pickup:  { driver: [-0.15, -1.02], engine: [half - 0.25, -0.36], wing: [L + 0.06, -0.56], bumper: [R + 0.02, 0.02], roof: [-0.20, -1.38], exhaust: [L - 0.03, 0.06], tank: [L - 0.05, 0.08] },
    jeep:    { driver: [-0.18, -1.02], engine: [half - 0.24, -0.36], wing: [L + 0.14, -0.46], bumper: [R + 0.02, 0.02], roof: [-0.22, -1.24], exhaust: [L - 0.03, 0.06], tank: [L - 0.05, 0.08] },
    monster: { driver: [-0.22, -1.06], engine: [half - 0.28, -0.42], wing: [L + 0.10, -0.52], bumper: [R + 0.02, -0.02], roof: [-0.26, -1.28], exhaust: [L - 0.02, 0.02], tank: [L - 0.05, 0.08] },
    rally:   { driver: [-0.18, -0.98], engine: [half - 0.28, -0.30], wing: [L + 0.14, -0.46], bumper: [R + 0.04, 0.05], roof: [-0.22, -1.30], exhaust: [L - 0.02, 0.06], tank: [L - 0.05, 0.08] },
  }[id] || { driver: [-0.2, -1.0], engine: [half - 0.25, -0.34], wing: [L, -0.35], bumper: [R, 0.05], roof: [-0.25, -1.2], exhaust: [L, 0.06], tank: [L, 0.08] };
}

function prop(ctx, kind, x, y, S, k) {
  const h = (1.6 + k * 1.55) * S;
  const ol = Math.max(1, 0.045 * S);
  const trunk = (c = '#7a4b25') => {
    box(ctx, c, x - 0.14 * S, y - h * 0.56, 0.28 * S, h * 0.56, 0.06 * S, OUTLINE, ol);
    box(ctx, '#ffffff22', x - 0.08 * S, y - h * 0.52, 0.06 * S, h * 0.45, 0.03 * S);
  };
  if (kind === 'tree') {
    trunk();
    dot(ctx, x - 0.22 * h, y - 0.63 * h, 0.26 * h, '#2c7e34');
    dot(ctx, x + 0.22 * h, y - 0.63 * h, 0.26 * h, '#2c7e34');
    dot(ctx, x, y - 0.80 * h, 0.36 * h, '#39a342');
    dot(ctx, x - 0.08 * h, y - 0.88 * h, 0.22 * h, '#67cc52');
    dot(ctx, x + 0.16 * h, y - 0.72 * h, 0.14 * h, '#52bc48');
    if (k > 0.55) {
      dot(ctx, x - 0.12 * h, y - 0.73 * h, 0.055 * h, '#ff5252');
      dot(ctx, x + 0.12 * h, y - 0.85 * h, 0.055 * h, '#ff5252');
      dot(ctx, x + 0.02 * h, y - 0.65 * h, 0.05 * h, '#ff7b7b');
    }
  } else if (kind === 'pine' || kind === 'snowpine') {
    trunk('#5b3a22');
    for (let i = 0; i < 3; i++) {
      const top = y - h * (0.68 + i * 0.22), w = h * (0.40 - i * 0.08);
      poly(ctx, i === 2 ? '#297a49' : '#1e5c37', [[x - w, top + h * 0.33], [x, top], [x + w, top + h * 0.33]], OUTLINE, ol);
      poly(ctx, '#ffffff1c', [[x, top + 0.04 * h], [x - w * 0.45, top + h * 0.30], [x, top + h * 0.30]]);
      if (kind === 'snowpine') {
        poly(ctx, '#f8fbff', [[x - w * 0.5, top + h * 0.16], [x, top], [x + w * 0.5, top + h * 0.16], [x + w * 0.25, top + h * 0.19], [x, top + h * 0.13], [x - w * 0.25, top + h * 0.19]]);
      }
    }
  } else if (kind === 'cactus') {
    box(ctx, '#389b56', x - 0.20 * S, y - h, 0.40 * S, h, 0.20 * S, OUTLINE, ol);
    box(ctx, '#58c973', x - 0.12 * S, y - h + 0.12 * S, 0.10 * S, h * 0.8, 0.06 * S);
    box(ctx, '#389b56', x - 0.68 * S, y - h * 0.74, 0.26 * S, h * 0.36, 0.13 * S, OUTLINE, ol);
    box(ctx, '#389b56', x - 0.62 * S, y - h * 0.48, 0.52 * S, 0.24 * S, 0.1 * S, OUTLINE, ol);
    box(ctx, '#389b56', x + 0.42 * S, y - h * 0.62, 0.26 * S, h * 0.30, 0.13 * S, OUTLINE, ol);
    box(ctx, '#389b56', x + 0.12 * S, y - h * 0.40, 0.50 * S, 0.24 * S, 0.1 * S, OUTLINE, ol);
    if (k > 0.45) { dot(ctx, x, y - h - 0.04 * S, 0.16 * S, '#ff6b9d'); dot(ctx, x, y - h - 0.04 * S, 0.07 * S, '#ffe066'); }
  } else if (kind === 'barn' && k > 0.55) {
    box(ctx, '#d64541', x - 1.05 * S, y - 1.45 * S, 2.1 * S, 1.45 * S, 0.06 * S, OUTLINE, ol);
    poly(ctx, '#7f1d1d', [[x - 1.24 * S, y - 1.38 * S], [x, y - 2.38 * S], [x + 1.24 * S, y - 1.38 * S]], OUTLINE, ol);
    box(ctx, '#fff3db', x - 0.40 * S, y - 0.88 * S, 0.80 * S, 0.88 * S, 0.05 * S, '#7f1d1d', ol * 0.8);
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = ol;
    ctx.beginPath(); ctx.moveTo(x - 0.38 * S, y - 0.86 * S); ctx.lineTo(x + 0.38 * S, y); ctx.moveTo(x + 0.38 * S, y - 0.86 * S); ctx.lineTo(x - 0.38 * S, y); ctx.stroke();
    dot(ctx, x, y - 1.72 * S, 0.19 * S, '#ffe8a3'); ring(ctx, x, y - 1.72 * S, 0.19 * S, OUTLINE, ol * 0.7);
  } else if (kind === 'barn') {
    for (let i = -1; i <= 1; i++) box(ctx, '#d6b078', x + i * 0.62 * S, y - 0.86 * S, 0.16 * S, 0.86 * S, 0.05 * S, OUTLINE, ol * 0.7);
    box(ctx, '#d6b078', x - 0.82 * S, y - 0.62 * S, 1.80 * S, 0.15 * S, 0.05 * S, OUTLINE, ol * 0.7);
    box(ctx, '#d6b078', x - 0.82 * S, y - 0.34 * S, 1.80 * S, 0.15 * S, 0.05 * S, OUTLINE, ol * 0.7);
  } else if (kind === 'tower') {
    const tw = (1.3 + k * 0.6) * S, th = h * 1.65;
    box(ctx, '#283360', x - tw / 2, y - th, tw, th, 0.08 * S, '#101630', ol);
    box(ctx, '#3b4b88', x - tw / 2 + ol, y - th + ol, tw * 0.25, th - ol * 2);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if (hash(k * 97 + r * 7 + c * 13) > 0.32) {
        const lit = hash(k * 41 + r * 5 + c) > 0.5 ? '#ffe066' : '#7dd3fc';
        box(ctx, lit, x - tw * 0.34 + c * tw * 0.28, y - th + (0.28 + r * 0.6) * S, tw * 0.18, 0.28 * S, 0.04 * S);
      }
    }
    dot(ctx, x, y - th - 0.12 * S, 0.11 * S, '#ff5252');
  } else if (kind === 'deadtree') {
    ctx.strokeStyle = '#3b3326'; ctx.lineWidth = 0.22 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h);
    ctx.moveTo(x, y - h * 0.62); ctx.lineTo(x - h * 0.34, y - h * 0.88);
    ctx.moveTo(x, y - h * 0.45); ctx.lineTo(x + h * 0.34, y - h * 0.72);
    ctx.stroke();
    dot(ctx, x - h * 0.34, y - h * 0.90, 0.09 * S, '#a3e635');
    dot(ctx, x + h * 0.34, y - h * 0.74, 0.07 * S, '#bef264');
  } else if (kind === 'dome') {
    ctx.fillStyle = '#7dd3fcaa'; ctx.beginPath(); ctx.arc(x, y - 0.1 * S, h * 0.52, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = ol; ctx.stroke();
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 0.08 * S; ctx.beginPath(); ctx.arc(x, y - 0.1 * S, h * 0.37, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
    box(ctx, '#94a3b8', x - h * 0.58, y - 0.20 * S, h * 1.16, 0.24 * S, 0.08 * S, OUTLINE, ol);
    dot(ctx, x, y - h * 0.65, 0.1 * S, '#38bdf8');
  } else if (kind === 'lava') {
    poly(ctx, '#3b2b2b', [[x - h * 0.52, y], [x - h * 0.2, y - h * 0.48], [x + h * 0.2, y - h * 0.48], [x + h * 0.52, y]], '#1a1111', ol);
    poly(ctx, '#ff6b2b', [[x - h * 0.18, y - h * 0.46], [x, y - h * 0.58], [x + h * 0.18, y - h * 0.46]]);
    dot(ctx, x, y - h * 0.52, h * 0.12, '#ffe06688');
  } else if (kind === 'marsrock') {
    poly(ctx, '#9b4426', [[x - h * 0.48, y], [x - h * 0.26, y - h * 0.42], [x + h * 0.18, y - h * 0.50], [x + h * 0.50, y]], '#5e2412', ol);
    poly(ctx, '#d97a4f88', [[x - h * 0.26, y - h * 0.42], [x + h * 0.12, y - h * 0.48], [x - h * 0.05, y - h * 0.16]]);
  } else {
    poly(ctx, '#8d5b3e', [[x - h * 0.48, y], [x - h * 0.22, y - h * 0.40], [x + h * 0.16, y - h * 0.50], [x + h * 0.48, y]], '#4a2c1c', ol);
    poly(ctx, '#d48d6166', [[x - h * 0.22, y - h * 0.40], [x + h * 0.12, y - h * 0.48], [x - h * 0.05, y - h * 0.15]]);
  }
}

export function scenery(ctx, t, view, time) {
  const { W, H, S, camX, sx, sy } = view;
  const th = THEMES[t.index] || THEMES[0];
  const night = isNightTheme(t.index);
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.82);
  sky.addColorStop(0, night ? '#070b1a' : t.sky);
  sky.addColorStop(0.7, t.sky);
  sky.addColorStop(1, th.skyBot);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  if (night) {
    for (let i = 0; i < 85; i++) {
      const tw = 0.55 + 0.45 * Math.sin(time * (1.8 + hash(i) * 2.5) + i * 2.1);
      dot(ctx, hash(i) * W, hash(i + 99) * H * 0.56, (0.025 + hash(i + 7) * 0.045) * S * tw, '#ffffffdd');
    }
  }

  // Sun / Moon / Planet
  const bx = W * 0.80, by = H * 0.20;
  if (th.weather === 'sun' || th.weather === 'snow' || th.weather === 'fog') {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(time * 0.08);
    ctx.fillStyle = '#fff5b52e';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath(); ctx.moveTo(-0.22 * S, 0); ctx.lineTo(0, -3.4 * S); ctx.lineTo(0.22 * S, 0); ctx.fill();
    }
    ctx.restore();
    dot(ctx, bx, by, S * 1.38, '#fff29944');
    dot(ctx, bx, by, S * 0.96, th.sun);
    dot(ctx, bx - 0.22 * S, by - 0.22 * S, S * 0.34, '#ffffff77');
  } else if (th.weather === 'moon') {
    dot(ctx, bx, by, S * 1.4, '#c7d2fe33');
    dot(ctx, bx, by, S * 0.86, '#f1f5f9');
    dot(ctx, bx - 0.22 * S, by - 0.14 * S, S * 0.18, '#cbd5e1');
    dot(ctx, bx + 0.28 * S, by + 0.20 * S, S * 0.12, '#cbd5e1');
  } else if (th.weather === 'stars') {
    dot(ctx, bx, by, S * 1.5, '#3b82f628');
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-0.28);
    ctx.strokeStyle = '#93c5fd88'; ctx.lineWidth = S * 0.18;
    ctx.beginPath(); ctx.ellipse(0, 0, S * 1.65, S * 0.35, 0, Math.PI, Math.PI * 2); ctx.stroke();
    dot(ctx, 0, 0, S * 0.95, '#3b82f6');
    dot(ctx, -S * 0.22, -S * 0.18, S * 0.42, '#4ade80');
    dot(ctx, S * 0.25, S * 0.22, S * 0.28, '#22c55e');
    ctx.beginPath(); ctx.ellipse(0, 0, S * 1.65, S * 0.35, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
  } else if (th.weather === 'embers') {
    dot(ctx, bx, by, S * 1.6, '#ff6b2b33');
    dot(ctx, bx, by, S * 0.95, '#ff922b');
  }

  // Soft playful multi-puff clouds
  if (!night) {
    for (let i = 0; i < 6; i++) {
      const span = 46;
      const x = ((((hash(i) * span - camX * (0.06 + (i % 2) * 0.03) - time * (0.28 + (i % 3) * 0.12)) % span) + span) % span) * S - 5 * S;
      const y = H * (0.09 + hash(i + 3) * 0.22);
      const sc = 0.78 + hash(i + 17) * 0.45;
      dot(ctx, x, y + 0.14 * S * sc, 0.78 * S * sc, '#b9dcf755');
      dot(ctx, x - 0.78 * S * sc, y + 0.16 * S * sc, 0.56 * S * sc, '#ffffffdd');
      dot(ctx, x + 0.80 * S * sc, y + 0.16 * S * sc, 0.58 * S * sc, '#ffffffdd');
      dot(ctx, x, y - 0.08 * S * sc, 0.76 * S * sc, '#fffffff2');
    }
  }

  // Layered parallax hills
  for (const [speed, base, amp, color, rim] of [
    [0.10, 0.44, 2.5, th.far, '#ffffff22'],
    [0.24, 0.54, 1.7, th.mid, '#00000018'],
  ]) {
    const pts = [[0, H]], ridge = [];
    for (let px = 0; px <= W + 18; px += 18) {
      const wx = px / S + camX * speed;
      const y = H * base + (Math.sin(wx * 0.21) + 0.55 * Math.sin(wx * 0.58 + 2.2) + 0.25 * Math.cos(wx * 1.15)) * amp * S * 0.55;
      pts.push([px, y]); ridge.push([px, y]);
    }
    pts.push([W, H]);
    poly(ctx, color, pts);
    ctx.strokeStyle = rim; ctx.lineWidth = 0.08 * S; ctx.beginPath();
    ridge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }

  // Roadside props
  for (let i = Math.floor(camX / 8.5) - 1; i * 8.5 < camX + W / S + 9; i++) {
    const wx = i * 8.5 + hash(i) * 5.2;
    if (wx > 8) prop(ctx, th.prop, sx(wx), sy(t.height(wx)) + 0.18 * S, S, hash(i + 31));
  }
}

export function ground(ctx, t, view) {
  const { W, H, S, camX, sx, sy } = view;
  const th = THEMES[t.index] || THEMES[0];
  const top = [];
  for (let px = -10; px <= W + 10; px += 6) top.push([px, sy(t.height(px / S + camX))]);

  // Dirt body gradient
  const soil = ctx.createLinearGradient(0, H * 0.45, 0, H);
  soil.addColorStop(0, t.dirt);
  soil.addColorStop(1, shadeHex(t.dirt, -42));
  poly(ctx, soil, [[-10, H], ...top, [W + 10, H]]);

  // Decorative underground strata stripe
  ctx.save(); ctx.beginPath(); top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 1.1 * S) : ctx.moveTo(x, y + 1.1 * S)));
  ctx.lineTo(W + 10, H); ctx.lineTo(-10, H); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#00000018';
  for (let i = Math.floor(camX / 4); i < camX + W / S + 4; i++) {
    const wx = i * 4 + hash(i * 5) * 2;
    const py = sy(t.height(wx)) + (1.5 + hash(i * 9) * 3.2) * S;
    dot(ctx, sx(wx), py, (0.35 + hash(i * 11) * 0.55) * S, '#0000001e');
    dot(ctx, sx(wx) - 0.1 * S, py - 0.1 * S, (0.14 + hash(i * 13) * 0.2) * S, '#ffffff18');
  }
  ctx.restore();

  // Pebbles
  for (let i = Math.floor(camX); i < camX + W / S + 1; i++) {
    for (let j = 0; j < 2; j++) {
      const px = sx(i + hash(i * 3 + j)), py = sy(t.height(i)) + (0.75 + hash(i + j * 17) * 2.8) * S;
      dot(ctx, px, py, (0.07 + hash(i * 7 + j) * 0.10) * S, '#00000033');
    }
  }

  // Thick outlined playful road crust
  const line = (color, width, dy, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width * S; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.setLineDash(dash.map((d) => d * S));
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy * S) : ctx.moveTo(x, y + dy * S)));
    ctx.stroke();
    ctx.restore();
  };
  line('#00000044', 0.28, 0.44);
  line(OUTLINE, 0.54, 0.16);
  line(t.ground, 0.42, 0.16);
  line(th.edge, 0.14, 0.03);
  if (t.index === 6) line(th.line, 0.07, 0.20, [0.8, 0.7]); // Night City glowing dashed lane
  else line('#ffffff44', 0.06, -0.02);

  // Cute grass tufts / snow bumps on surface
  if (t.index <= 1 || t.index === 3 || t.index === 7) {
    ctx.fillStyle = th.edge;
    for (let i = Math.floor(camX / 2); i * 2 < camX + W / S + 2; i++) {
      if (hash(i * 23) < 0.35) continue;
      const wx = i * 2 + hash(i * 7);
      const px = sx(wx), py = sy(t.height(wx));
      poly(ctx, t.ground, [[px - 0.14 * S, py], [px - 0.05 * S, py - 0.24 * S], [px, py - 0.06 * S], [px + 0.08 * S, py - 0.28 * S], [px + 0.16 * S, py]]);
    }
  }

  // Bold ramp warning signs + glowing chevron paint on kickers
  for (let x = 160 + Math.max(0, Math.floor((camX - 160) / RAMP_GAP)) * RAMP_GAP; x < camX + W / S + 30; x += RAMP_GAP) {
    const at = x - 22;
    if (at >= camX - 2 && at <= camX + W / S + 2) {
      const px = sx(at), py = sy(t.height(at));
      box(ctx, '#475569', px - 0.07 * S, py - 1.3 * S, 0.14 * S, 1.3 * S, 0.04 * S, OUTLINE, 0.04 * S);
      poly(ctx, '#ffd23f', [[px - 0.65 * S, py - 1.2 * S], [px, py - 2.3 * S], [px + 0.65 * S, py - 1.2 * S]], OUTLINE, 0.06 * S);
      ctx.fillStyle = OUTLINE; ctx.textAlign = 'center'; ctx.font = `900 ${0.62 * S}px system-ui,sans-serif`; ctx.fillText('▲', px, py - 1.4 * S);
    }
    // Paint glowing jump stripes along the kicker ramp itself
    const rampStart = x - 12;
    if (rampStart < camX + W / S + 10 && rampStart + 14 > camX - 4) {
      for (let k = 0; k < 4; k++) {
        const rx = rampStart + k * 2.8;
        const ry = t.height(rx);
        const px = sx(rx), py = sy(ry);
        dot(ctx, px, py + 0.12 * S, 0.16 * S, k % 2 ? '#ffd23f' : '#ff6b2b');
      }
    }
  }
}

export function drawStartGate(ctx, t, view) {
  const { S, sx, sy } = view;
  const x = 6;
  if (x < view.camX - 5 || x > view.camX + view.W / S + 5) return;
  const px = sx(x), py = sy(t.height(x));
  box(ctx, '#334155', px - 0.12 * S, py - 3.6 * S, 0.24 * S, 3.6 * S, 0.05 * S, OUTLINE, 0.05 * S);
  box(ctx, '#ffffff', px - 0.12 * S, py - 3.6 * S, 1.9 * S, 0.68 * S, 0.1 * S, OUTLINE, 0.05 * S);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    if ((i + j) % 2) box(ctx, '#111827', px - 0.05 * S + i * 0.29 * S, py - 3.53 * S + j * 0.27 * S, 0.29 * S, 0.27 * S);
  }
}

export function drawGoalArch(ctx, goalX, t, view, reached = false) {
  const { S, sx, sy } = view;
  if (goalX < view.camX - 5 || goalX > view.camX + view.W / S + 5) return;
  const px = sx(goalX), py = sy(t.height(goalX));
  box(ctx, '#475569', px - 0.11 * S, py - 3.8 * S, 0.22 * S, 3.8 * S, 0.05 * S, OUTLINE, 0.05 * S);
  box(ctx, reached ? '#22c55e' : '#f59e0b', px - 0.1 * S, py - 3.7 * S, 2.3 * S, 0.9 * S, 0.16 * S, OUTLINE, 0.06 * S);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `900 ${0.42 * S}px system-ui,sans-serif`;
  ctx.fillText(reached ? '★ GOAL!' : `${goalX}m`, px + 1.05 * S, py - 3.12 * S);
}

export function weatherFx(ctx, t, view, time) {
  const { W, H, S, camX } = view;
  const weather = (THEMES[t.index] || THEMES[0]).weather;
  if (weather === 'snow' || weather === 'embers') {
    for (let i = 0; i < 60; i++) {
      const dir = weather === 'snow' ? 1 : -1;
      const sway = Math.sin(time * 2 + i) * 0.35 * S;
      const x = ((((hash(i) * W - camX * S * 0.5) % W) + W) % W) + sway;
      const y = (((hash(i + 50) * H + time * dir * (1.0 + hash(i) * 1.4) * S) % H) + H) % H;
      const r = (0.045 + hash(i + 9) * 0.07) * S;
      if (weather === 'embers') dot(ctx, x, y, r * 2.1, '#ff6b2b33');
      dot(ctx, x, y, r, weather === 'snow' ? '#fffffff0' : '#ffcf56ee');
    }
  }
  if (weather === 'fog') {
    const g = ctx.createLinearGradient(0, H * 0.48, 0, H);
    g.addColorStop(0, '#d5dfc000'); g.addColorStop(1, '#d5dfc044');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.48, W, H * 0.52);
    for (let i = 0; i < 14; i++) {
      const fx = (((hash(i * 11) * W - camX * S * 0.2) % W) + W) % W;
      const fy = H * (0.52 + hash(i * 13) * 0.32) + Math.sin(time * 2.2 + i) * 0.35 * S;
      const glow = 0.45 + 0.55 * Math.sin(time * 4 + i * 3);
      dot(ctx, fx, fy, 0.16 * S * glow, '#d9f99d44');
      dot(ctx, fx, fy, 0.055 * S, '#ecfccb');
    }
  }
}

export function coin(ctx, x, y, S, time) {
  y += Math.sin(time * 4 + x * 0.02) * 0.08 * S;
  const w = Math.max(0.18, Math.abs(Math.cos(time * 3.8 + x * 0.015)));
  dot(ctx, x, y, 0.54 * S, '#ffe0662e');
  ctx.save(); ctx.translate(x, y); ctx.scale(w, 1);
  dot(ctx, 0.04 * S, 0, 0.38 * S, '#9a5b00');
  dot(ctx, 0, 0, 0.38 * S, '#f59e0b');
  ring(ctx, 0, 0, 0.38 * S, OUTLINE, 0.045 * S);
  dot(ctx, 0, 0, 0.29 * S, '#ffd43b');
  ctx.fillStyle = '#fff5b8aa'; ctx.beginPath(); ctx.ellipse(-0.08 * S, -0.1 * S, 0.12 * S, 0.07 * S, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9a5b00'; ctx.textAlign = 'center'; ctx.font = `900 ${0.38 * S}px system-ui,sans-serif`; ctx.fillText('★', 0, 0.13 * S);
  ctx.restore();
}

export function fuelCan(ctx, x, y, S, time) {
  y += Math.sin(time * 3.2) * 0.13 * S;
  dot(ctx, x, y + 0.45 * S, 0.88 * S, '#ff6b6b33');
  const ol = Math.max(1, 0.045 * S);
  // Handle & spout
  box(ctx, '#991b1b', x - 0.18 * S, y - 0.20 * S, 0.36 * S, 0.20 * S, 0.06 * S, OUTLINE, ol);
  box(ctx, '#fbbf24', x + 0.16 * S, y - 0.26 * S, 0.18 * S, 0.26 * S, 0.05 * S, OUTLINE, ol);
  // Main jerrycan body
  box(ctx, '#ef4444', x - 0.40 * S, y, 0.80 * S, 0.96 * S, 0.14 * S, OUTLINE, ol);
  box(ctx, '#fca5a555', x - 0.30 * S, y + 0.10 * S, 0.14 * S, 0.72 * S, 0.07 * S);
  // Cute label emblem
  box(ctx, '#fff', x - 0.22 * S, y + 0.26 * S, 0.44 * S, 0.46 * S, 0.1 * S);
  ctx.fillStyle = '#dc2626'; ctx.textAlign = 'center'; ctx.font = `900 ${0.42 * S}px system-ui,sans-serif`;
  ctx.fillText('F', x, y + 0.63 * S);
}

// Driver's head at (x, y); r is its radius in pixels.
export function hat(ctx, id, x, y, r) {
  const ol = Math.max(1, r * 0.14);
  if (id === 'cap') {
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(x, y - r * 0.18, r * 1.06, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol; ctx.stroke();
    box(ctx, '#dc2626', x + r * 0.05, y - r * 0.38, r * 1.7, r * 0.32, r * 0.16, OUTLINE, ol);
    dot(ctx, x, y - r * 1.24, r * 0.18, '#ffd43b');
  } else if (id === 'helmet') {
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(x, y - r * 0.08, r * 1.32, Math.PI * 0.82, Math.PI * 2.12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol; ctx.stroke();
    box(ctx, '#fff', x - r * 1.15, y - r * 0.98, r * 2.3, r * 0.30, r * 0.12);
    box(ctx, '#0ea5e9', x + r * 0.15, y - r * 0.45, r * 1.12, r * 0.62, r * 0.22, OUTLINE, ol);
    box(ctx, '#ffffff99', x + r * 0.32, y - r * 0.35, r * 0.65, r * 0.16, r * 0.08);
  } else if (id === 'cowboy') {
    box(ctx, '#92400e', x - r * 1.9, y - r * 0.85, r * 3.8, r * 0.36, r * 0.18, OUTLINE, ol);
    box(ctx, '#b45309', x - r * 0.95, y - r * 2.0, r * 1.9, r * 1.28, r * 0.48, OUTLINE, ol);
    box(ctx, '#451a03', x - r * 0.95, y - r * 1.16, r * 1.9, r * 0.28);
    dot(ctx, x, y - r * 1.02, r * 0.16, '#fbbf24');
  } else if (id === 'wizard') {
    box(ctx, '#4c1d95', x - r * 1.45, y - r * 0.82, r * 2.9, r * 0.34, r * 0.17, OUTLINE, ol);
    poly(ctx, '#6d28d9', [[x - r * 1.15, y - r * 0.64], [x - r * 0.55, y - r * 3.2], [x + r * 1.2, y - r * 0.64]], OUTLINE, ol);
    dot(ctx, x - r * 0.15, y - r * 1.55, r * 0.22, '#ffd43b');
    dot(ctx, x + r * 0.35, y - r * 1.02, r * 0.15, '#fef08a');
  } else if (id === 'ninja') {
    box(ctx, '#1e293b', x - r * 1.04, y - r * 0.62, r * 2.08, r * 0.52, r * 0.18, OUTLINE, ol * 0.8);
    poly(ctx, '#ef4444', [[x - r, y - r * 0.4], [x - r * 2.5, y - r * 0.95], [x - r * 2.2, y - r * 0.08]], OUTLINE, ol * 0.7);
    box(ctx, '#ef4444', x - r * 0.98, y - r * 0.5, r * 1.96, r * 0.22);
    box(ctx, '#cbd5e1', x + r * 0.15, y - r * 0.56, r * 0.58, r * 0.34, r * 0.08, OUTLINE, ol * 0.6);
  } else if (id === 'crown') {
    poly(ctx, '#facc15', [[x - r * 1.05, y - r * 0.6], [x - r * 1.18, y - r * 1.95], [x - r * 0.45, y - r * 1.22], [x, y - r * 2.18], [x + r * 0.45, y - r * 1.22], [x + r * 1.18, y - r * 1.95], [x + r * 1.05, y - r * 0.6]], OUTLINE, ol);
    dot(ctx, x, y - r * 1.05, r * 0.18, '#ef4444');
    dot(ctx, x - r * 0.55, y - r * 0.98, r * 0.13, '#38bdf8');
    dot(ctx, x + r * 0.55, y - r * 0.98, r * 0.13, '#38bdf8');
  } else {
    ctx.fillStyle = '#5c3a21'; ctx.beginPath(); ctx.arc(x, y - r * 0.22, r * 1.06, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol * 0.8; ctx.stroke();
  }
}

function paintJob(ctx, id, S, half, time = 0) {
  const from = (-half - 0.35) * S, width = (half * 2 + 0.7) * S;
  if (id === 'stripes') {
    box(ctx, '#ffffffe6', from, -0.24 * S, width, 0.11 * S);
    box(ctx, '#ffffffcc', from, -0.04 * S, width, 0.08 * S);
  } else if (id === 'checker') {
    for (let i = 0; i * 0.22 * S < width; i++) for (let j = 0; j < 2; j++)
      box(ctx, (i + j) % 2 ? '#111827' : '#ffffff', from + i * 0.22 * S, (-0.18 + j * 0.20) * S, 0.22 * S, 0.20 * S);
  } else if (id === 'stars') {
    for (let i = 0; i < 5; i++) {
      const cx = from + width * (0.14 + i * 0.18), pts = [];
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = (k % 2 ? 0.08 : 0.19) * S;
        pts.push([cx + Math.cos(a) * r, -0.08 * S + Math.sin(a) * r]);
      }
      poly(ctx, '#fff', pts, '#00000022', 0.02 * S);
    }
  } else if (id === 'flames') {
    for (const [color, len] of [['#ff5400', 1], ['#ffb703', 0.72], ['#fff3b0', 0.42]]) {
      const x = from + width, pts = [[x, -0.45 * S]];
      for (let i = 0; i < 3; i++) pts.push([x - width * len * (0.76 - i * 0.12), (-0.28 + i * 0.19) * S], [x - width * 0.18, (-0.18 + i * 0.19) * S]);
      pts.push([x, 0.28 * S]);
      poly(ctx, color, pts);
    }
  } else if (id === 'gold') {
    const shimmer = (Math.sin(time * 2.5) * 0.5 + 0.5) * width;
    const g = ctx.createLinearGradient(from + shimmer - 0.8 * S, -0.6 * S, from + shimmer + 0.8 * S, 0.3 * S);
    g.addColorStop(0, '#ffffff00'); g.addColorStop(0.5, '#ffffff88'); g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g; ctx.fillRect(from, -0.7 * S, width, 1.1 * S);
  }
}

export function drawWheel(ctx, id, r, spin, tires = 0) {
  id = known(WHEELS, id);
  ctx.save(); ctx.rotate(spin);
  const rim = { stock: '#e2e8f0', offroad: '#94a3b8', chrome: '#f8fafc', neon: '#0f172a', spiked: '#dc2626', gold: '#ffd43b' }[id];
  if (id === 'neon') dot(ctx, 0, 0, r * 1.28, '#22d3ee40');
  const knobs = (id === 'offroad' ? 14 : 10) + Math.floor(tires / 2);
  const depth = id === 'offroad' ? 1.18 : 1.07 + tires * 0.01;
  // Tire rubber + tread lugs
  for (let k = 0; k < knobs; k++) {
    ctx.rotate((Math.PI * 2) / knobs);
    if (id === 'spiked') poly(ctx, '#e2e8f0', [[-r * 0.12, -r * 0.92], [0, -r * 1.32], [r * 0.12, -r * 0.92]], OUTLINE, r * 0.05);
    else box(ctx, '#1b202b', -r * 0.12, -r * depth, r * 0.24, r * 0.22, r * 0.05);
  }
  dot(ctx, 0, 0, r, '#232936');
  ring(ctx, 0, 0, r, OUTLINE, r * 0.08);
  // Tire level ring upgrade
  if (tires >= 2) ring(ctx, 0, 0, r * 0.78, tires >= 8 ? '#ffd43b' : tires >= 5 ? '#38bdf8' : '#64748b', r * 0.075);
  if (tires >= 5) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      dot(ctx, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, r * 0.055, tires >= 8 ? '#fff3b0' : '#f8fafc');
    }
  }
  // Rim dish
  dot(ctx, 0, 0, r * 0.60, rim);
  ring(ctx, 0, 0, r * 0.60, OUTLINE, r * 0.06);
  if (id === 'neon') ring(ctx, 0, 0, r * 0.54, '#22d3ee', r * 0.11);
  if (id === 'gold') ring(ctx, 0, 0, r * 0.54, '#fff3b0aa', r * 0.08);
  const spokes = id === 'chrome' ? 10 : id === 'gold' ? 8 : 5;
  for (let k = 0; k < spokes; k++) {
    ctx.rotate((Math.PI * 2) / spokes);
    box(ctx, id === 'neon' ? '#22d3ee' : id === 'gold' ? '#92400e' : '#475569', -r * (spokes > 6 ? 0.04 : 0.075), -r * 0.56, r * (spokes > 6 ? 0.08 : 0.15), r * 0.50, r * 0.04);
  }
  dot(ctx, 0, 0, r * 0.20, id === 'gold' ? '#fef08a' : id === 'neon' ? '#22d3ee' : '#334155');
  dot(ctx, -r * 0.05, -r * 0.05, r * 0.07, '#ffffffbb');
  ctx.restore();
}

// Engine sitting on a deck whose centre is (0, 0); S is pixels per metre.
export function drawEngine(ctx, id, S, tune = 0) {
  id = known(ENGINES, id);
  const ol = Math.max(1, 0.035 * S);
  if (id === 'stock') {
    box(ctx, '#64748b', -0.28 * S, -0.26 * S, 0.56 * S, 0.26 * S, 0.06 * S, OUTLINE, ol);
    for (let i = 0; i < 3; i++) box(ctx, '#334155', (-0.20 + i * 0.16) * S, -0.35 * S, 0.09 * S, 0.11 * S, 0.03 * S, OUTLINE, ol * 0.7);
  } else if (id === 'sport') {
    box(ctx, '#64748b', -0.30 * S, -0.22 * S, 0.60 * S, 0.22 * S, 0.05 * S, OUTLINE, ol);
    box(ctx, '#ef4444', -0.28 * S, -0.45 * S, 0.56 * S, 0.25 * S, 0.10 * S, OUTLINE, ol);
    for (let i = 0; i < 4; i++) box(ctx, '#fecaca', (-0.19 + i * 0.11) * S, -0.40 * S, 0.05 * S, 0.14 * S, 0.02 * S);
  } else if (id === 'turbo') {
    box(ctx, '#475569', -0.34 * S, -0.32 * S, 0.54 * S, 0.32 * S, 0.06 * S, OUTLINE, ol);
    box(ctx, '#cbd5e1', -0.22 * S, -0.56 * S, 0.44 * S, 0.13 * S, 0.06 * S, OUTLINE, ol);
    dot(ctx, 0.22 * S, -0.35 * S, 0.24 * S, '#e2e8f0'); ring(ctx, 0.22 * S, -0.35 * S, 0.24 * S, OUTLINE, ol);
    dot(ctx, 0.22 * S, -0.35 * S, 0.12 * S, '#2563eb'); dot(ctx, 0.18 * S, -0.39 * S, 0.04 * S, '#fff');
  } else if (id === 'v8') {
    box(ctx, '#334155', -0.38 * S, -0.24 * S, 0.76 * S, 0.24 * S, 0.05 * S, OUTLINE, ol);
    for (let i = 0; i < 4; i++) box(ctx, '#f1f5f9', (-0.33 + i * 0.18) * S, -0.46 * S, 0.11 * S, 0.25 * S, 0.04 * S, OUTLINE, ol * 0.7);
    box(ctx, '#f8fafc', -0.26 * S, -0.66 * S, 0.52 * S, 0.22 * S, 0.06 * S, OUTLINE, ol);
    box(ctx, '#ef4444', -0.15 * S, -0.84 * S, 0.42 * S, 0.20 * S, 0.07 * S, OUTLINE, ol);
    box(ctx, '#1e293b', 0.19 * S, -0.80 * S, 0.09 * S, 0.12 * S, 0.03 * S);
  } else if (id === 'ev') {
    box(ctx, '#0d9488', -0.38 * S, -0.42 * S, 0.76 * S, 0.42 * S, 0.10 * S, OUTLINE, ol);
    box(ctx, '#5eead4', -0.30 * S, -0.35 * S, 0.60 * S, 0.08 * S, 0.04 * S);
    poly(ctx, '#fde047', [[0.03 * S, -0.34 * S], [-0.14 * S, -0.14 * S], [-0.01 * S, -0.15 * S], [-0.06 * S, -0.02 * S], [0.14 * S, -0.22 * S], [0.01 * S, -0.21 * S]], OUTLINE, ol * 0.6);
  }
  for (let i = 0; i < Math.floor(tune / 2); i++) dot(ctx, (-0.24 + i * 0.16) * S, -0.05 * S, 0.05 * S, tune >= 8 ? '#38bdf8' : '#ffd43b');
}

// Standalone & attached renderer for the 4 customizable MOD slots.
export function drawMod(ctx, slot, id, S, time = 0, gas = false, carColor = '#3b82f6') {
  if (!id || id === 'none') return;
  const ol = Math.max(1, 0.04 * S);
  if (slot === 'spoiler') {
    if (id === 'lip') {
      poly(ctx, carColor, [[-0.20 * S, 0], [-0.36 * S, -0.24 * S], [0.12 * S, -0.18 * S], [0.10 * S, 0]], OUTLINE, ol);
    } else if (id === 'gt') {
      box(ctx, '#1e293b', -0.08 * S, -0.68 * S, 0.11 * S, 0.70 * S, 0.03 * S, OUTLINE, ol);
      box(ctx, '#1e293b', 0.12 * S, -0.68 * S, 0.11 * S, 0.70 * S, 0.03 * S, OUTLINE, ol);
      poly(ctx, carColor, [[-0.50 * S, -0.78 * S], [0.34 * S, -0.64 * S], [0.34 * S, -0.52 * S], [-0.50 * S, -0.64 * S]], OUTLINE, ol);
      box(ctx, '#facc15', -0.54 * S, -0.86 * S, 0.14 * S, 0.36 * S, 0.05 * S, OUTLINE, ol);
    } else if (id === 'rocket') {
      box(ctx, '#334155', -0.12 * S, -0.66 * S, 0.24 * S, 0.68 * S, 0.05 * S, OUTLINE, ol);
      poly(ctx, '#ef4444', [[-0.56 * S, -0.82 * S], [0.36 * S, -0.62 * S], [0.28 * S, -0.46 * S], [-0.56 * S, -0.62 * S]], OUTLINE, ol);
      // Twin thruster pods
      box(ctx, '#64748b', -0.56 * S, -0.60 * S, 0.60 * S, 0.22 * S, 0.08 * S, OUTLINE, ol);
      box(ctx, '#1e293b', -0.62 * S, -0.58 * S, 0.12 * S, 0.18 * S, 0.04 * S);
      const pulse = gas ? 0.9 + Math.sin(time * 28) * 0.25 : 0.45 + Math.sin(time * 10) * 0.1;
      poly(ctx, '#38bdf8', [[-0.60 * S, -0.57 * S], [(-0.60 - 0.65 * pulse) * S, -0.49 * S], [-0.60 * S, -0.41 * S]]);
      poly(ctx, '#ffffff', [[-0.60 * S, -0.53 * S], [(-0.60 - 0.32 * pulse) * S, -0.49 * S], [-0.60 * S, -0.45 * S]]);
    }
  } else if (slot === 'bumper') {
    if (id === 'bull') {
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 0.20 * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-0.08 * S, 0.18 * S); ctx.lineTo(0.28 * S, 0.18 * S); ctx.lineTo(0.38 * S, -0.32 * S); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.11 * S; ctx.stroke();
      box(ctx, '#cbd5e1', 0.16 * S, -0.14 * S, 0.22 * S, 0.08 * S, 0.03 * S, OUTLINE, ol * 0.7);
    } else if (id === 'plow') {
      poly(ctx, '#1e293b', [[-0.12 * S, 0.22 * S], [0.50 * S, 0.24 * S], [0.36 * S, 0.0], [-0.12 * S, 0.02 * S]], OUTLINE, ol);
      box(ctx, '#facc15', 0.06 * S, 0.14 * S, 0.36 * S, 0.06 * S, 0.02 * S);
      ring(ctx, 0.42 * S, 0.08 * S, 0.07 * S, '#ef4444', 0.04 * S);
    } else if (id === 'ram') {
      poly(ctx, '#475569', [[-0.08 * S, 0.26 * S], [0.52 * S, 0.18 * S], [0.34 * S, -0.34 * S], [-0.08 * S, -0.22 * S]], OUTLINE, ol);
      for (let i = 0; i < 3; i++) {
        const sy = (-0.18 + i * 0.17) * S;
        poly(ctx, '#e2e8f0', [[0.34 * S, sy - 0.06 * S], [0.64 * S, sy], [0.34 * S, sy + 0.06 * S]], OUTLINE, ol * 0.8);
      }
    }
  } else if (slot === 'roof') {
    if (id === 'scoop') {
      poly(ctx, carColor, [[-0.38 * S, 0.04 * S], [-0.16 * S, -0.26 * S], [0.28 * S, -0.24 * S], [0.36 * S, 0.04 * S]], OUTLINE, ol);
      box(ctx, '#1e293b', 0.16 * S, -0.20 * S, 0.18 * S, 0.18 * S, 0.04 * S);
    } else if (id === 'lights') {
      box(ctx, '#1e293b', -0.28 * S, -0.06 * S, 0.56 * S, 0.09 * S, 0.03 * S, OUTLINE, ol * 0.7);
      for (let i = 0; i < 3; i++) {
        const lx = (-0.18 + i * 0.18) * S;
        dot(ctx, lx, -0.14 * S, 0.11 * S, '#fef08a');
        ring(ctx, lx, -0.14 * S, 0.11 * S, OUTLINE, ol * 0.7);
      }
      // Soft glowing beam cone
      const b = ctx.createLinearGradient(0.1 * S, -0.14 * S, 2.2 * S, -0.14 * S);
      b.addColorStop(0, '#fef08a55'); b.addColorStop(1, '#fef08a00');
      poly(ctx, b, [[0.2 * S, -0.24 * S], [2.2 * S, -0.75 * S], [2.2 * S, 0.65 * S], [0.2 * S, -0.04 * S]]);
    } else if (id === 'rack') {
      box(ctx, '#334155', -0.52 * S, -0.06 * S, 1.04 * S, 0.10 * S, 0.04 * S, OUTLINE, ol);
      box(ctx, '#b45309', -0.44 * S, -0.34 * S, 0.42 * S, 0.28 * S, 0.05 * S, OUTLINE, ol);
      box(ctx, '#fbbf24', -0.34 * S, -0.34 * S, 0.07 * S, 0.28 * S);
      dot(ctx, 0.24 * S, -0.20 * S, 0.20 * S, '#1e293b');
      dot(ctx, 0.24 * S, -0.20 * S, 0.09 * S, '#cbd5e1');
    } else if (id === 'beacon') {
      const redOn = Math.floor(time * 8) % 2 === 0;
      box(ctx, '#334155', -0.34 * S, -0.06 * S, 0.68 * S, 0.10 * S, 0.04 * S, OUTLINE, ol);
      box(ctx, redOn ? '#ff3b30' : '#7f1d1d', -0.30 * S, -0.28 * S, 0.26 * S, 0.22 * S, 0.07 * S, OUTLINE, ol);
      box(ctx, !redOn ? '#38bdf8' : '#1e3a8a', 0.04 * S, -0.28 * S, 0.26 * S, 0.22 * S, 0.07 * S, OUTLINE, ol);
      if (redOn) dot(ctx, -0.17 * S, -0.18 * S, 0.42 * S, '#ff3b3044');
      else dot(ctx, 0.17 * S, -0.18 * S, 0.42 * S, '#38bdf844');
    }
  } else if (slot === 'boost') {
    if (id === 'dual') {
      for (let i = 0; i < 2; i++) {
        box(ctx, '#cbd5e1', -0.52 * S, (-0.06 + i * 0.15) * S, 0.56 * S, 0.12 * S, 0.05 * S, OUTLINE, ol * 0.8);
        box(ctx, '#1e293b', -0.56 * S, (-0.05 + i * 0.15) * S, 0.08 * S, 0.10 * S, 0.02 * S);
      }
      if (gas) {
        const fl = 0.25 + Math.sin(time * 32) * 0.12;
        poly(ctx, '#ff922b', [[-0.55 * S, -0.05 * S], [(-0.55 - fl) * S, 0.0 * S], [-0.55 * S, 0.05 * S]]);
        poly(ctx, '#ff922b', [[-0.55 * S, 0.10 * S], [(-0.55 - fl) * S, 0.15 * S], [-0.55 * S, 0.20 * S]]);
      }
    } else if (id === 'turbo_stack') {
      box(ctx, '#cbd5e1', -0.24 * S, -0.96 * S, 0.15 * S, 0.96 * S, 0.05 * S, OUTLINE, ol);
      box(ctx, '#94a3b8', -0.28 * S, -1.0 * S, 0.23 * S, 0.08 * S, 0.03 * S, OUTLINE, ol * 0.7);
      if (gas || (Math.sin(time * 10) > 0.3)) {
        const fh = (gas ? 0.55 : 0.22) + Math.sin(time * 26) * 0.12;
        poly(ctx, '#ff5d00', [[-0.24 * S, -0.98 * S], [-0.16 * S, (-1.0 - fh) * S], [-0.08 * S, -0.98 * S]]);
        poly(ctx, '#ffe066', [[-0.21 * S, -0.98 * S], [-0.16 * S, (-1.0 - fh * 0.55) * S], [-0.11 * S, -0.98 * S]]);
      }
    } else if (id === 'nitro') {
      // Strapped twin NOS cyan canisters + booster jet!
      box(ctx, '#0284c7', -0.44 * S, -0.44 * S, 0.28 * S, 0.54 * S, 0.10 * S, OUTLINE, ol);
      box(ctx, '#38bdf8', -0.38 * S, -0.36 * S, 0.08 * S, 0.38 * S, 0.04 * S);
      box(ctx, '#facc15', -0.36 * S, -0.52 * S, 0.12 * S, 0.10 * S, 0.03 * S, OUTLINE, ol * 0.7);
      box(ctx, '#334155', -0.62 * S, 0.0, 0.50 * S, 0.16 * S, 0.05 * S, OUTLINE, ol * 0.8);
      if (gas) {
        const fl = 0.65 + Math.sin(time * 36) * 0.22;
        poly(ctx, '#06b6d4', [[-0.62 * S, -0.02 * S], [(-0.62 - fl) * S, 0.08 * S], [-0.62 * S, 0.18 * S]]);
        poly(ctx, '#e0f2fe', [[-0.62 * S, 0.02 * S], [(-0.62 - fl * 0.55) * S, 0.08 * S], [-0.62 * S, 0.14 * S]]);
      }
    }
  }
}

// Body panels per car. Also used as the clip area for paint jobs.
function bodyPath(ctx, id, S, half) {
  const L = -half - 0.35, R = half + 0.35;
  const shape = {
    buggy:   [[L, -0.30], [-0.10, -0.38], [R - 0.40, -0.36], [R, -0.10], [R, 0.22], [L, 0.22]],
    scoot:   [[L, -0.18], [R - 0.55, -0.18], [R - 0.26, -0.52], [R, -0.04], [R - 0.10, 0.20], [L, 0.20]],
    pickup:  [[L, -0.56], [-0.62, -0.56], [-0.62, -0.36], [0.56, -0.40], [R, -0.28], [R, 0.25], [L, 0.25]],
    jeep:    [[L, -0.46], [-0.60, -0.46], [-0.50, -0.34], [0.45, -0.34], [0.55, -0.50], [R, -0.44], [R, 0.25], [L, 0.25]],
    monster: [[L, -0.50], [-0.60, -0.64], [0.56, -0.56], [R, -0.34], [R, 0.16], [R - 0.30, 0.30], [L + 0.30, 0.30], [L, 0.16]],
    rally:   [[L, -0.44], [-0.60, -0.52], [0.45, -0.42], [R, -0.06], [R, 0.22], [L, 0.22]],
  }[id] || [[L, -0.35], [R, -0.35], [R, 0.22], [L, 0.22]];
  ctx.beginPath();
  shape.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)));
  ctx.closePath();
}

export function drawCarShadow(ctx, sx, gy, S, heightAboveGround, widthMetres = 2.6) {
  const factor = Math.max(0.28, 1 - Math.max(0, heightAboveGround) * 0.16);
  ctx.save();
  ctx.globalAlpha = 0.30 * factor;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(sx, gy + 0.1 * S, widthMetres * 0.62 * S * factor, 0.20 * S * factor, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCar(ctx, car, S) {
  const { x, y, a, stats, comp = [0, 0], spin = 0, look = {}, time = 0, gas = false, night = false } = car;
  const paint = known(PAINTS, look.paint), engine = known(ENGINES, look.engine), wheels = known(WHEELS, look.wheels);
  const colorChoice = COLORS.find((c) => c.id === look.color);
  const mods = look.mods || {};
  const lvl = (k) => Math.max(0, Math.min(8, Math.floor(Number(look.parts?.[k]) || 0)));
  const color = paint === 'gold' ? '#f5b700' : (colorChoice?.hex || stats.color);
  const half = stats.base / 2, id = stats.id;
  const an = anchors(id, half);
  const ol = Math.max(1.2, 0.055 * S);

  ctx.save(); ctx.translate(x, y); ctx.rotate(-a);

  // Fuel tank upgrade strapped to tail (grows noticeably with level!)
  const tLvl = lvl('tank');
  if (tLvl > 0) {
    const n = tLvl >= 5 ? 2 : 1, h = 0.34 + tLvl * 0.05;
    for (let i = 0; i < n; i++) {
      const tx = an.tank[0] - 0.34 - i * 0.32;
      box(ctx, tLvl >= 7 ? '#f59e0b' : '#ef4444', tx * S, (an.tank[1] - h) * S, 0.28 * S, h * S, 0.06 * S, OUTLINE, ol * 0.8);
      box(ctx, '#7f1d1d', (tx + 0.06) * S, (an.tank[1] - h - 0.09) * S, 0.16 * S, 0.10 * S, 0.03 * S, OUTLINE, ol * 0.6);
      box(ctx, '#ffffff66', (tx + 0.05) * S, (an.tank[1] - h + 0.08) * S, 0.06 * S, (h - 0.16) * S, 0.03 * S);
    }
  }

  // Attached Exhaust / Boost Kit (drawn behind chassis edge if vertical)
  if (mods.boost && mods.boost !== 'none') {
    ctx.save(); ctx.translate(an.exhaust[0] * S, an.exhaust[1] * S);
    drawMod(ctx, 'boost', mods.boost, S, time, gas, color);
    ctx.restore();
  } else if (engine !== 'ev') {
    // Stock / engine-scaled exhaust pipe
    const pipes = engine === 'turbo' || engine === 'v8' ? 2 : 1;
    for (let i = 0; i < pipes; i++) {
      box(ctx, engine === 'stock' ? '#94a3b8' : '#e2e8f0', (an.exhaust[0] - 0.30) * S, (an.exhaust[1] - 0.03 + i * 0.14) * S, 0.42 * S, 0.12 * S, 0.05 * S, OUTLINE, ol * 0.8);
    }
    if ((lvl('motor') >= 3 && gas) || (lvl('motor') >= 5 && Math.sin(time * 22) > 0.2)) {
      const fl = 0.25 + (lvl('motor') * 0.06) + Math.sin(time * 34) * 0.10;
      poly(ctx, '#ff6b00', [[(an.exhaust[0] - 0.30) * S, (an.exhaust[1] - 0.04) * S], [(an.exhaust[0] - 0.30 - fl) * S, (an.exhaust[1] + 0.03) * S], [(an.exhaust[0] - 0.30) * S, (an.exhaust[1] + 0.10) * S]]);
      poly(ctx, '#ffe066', [[(an.exhaust[0] - 0.30) * S, (an.exhaust[1] - 0.01) * S], [(an.exhaust[0] - 0.30 - fl * 0.55) * S, (an.exhaust[1] + 0.03) * S], [(an.exhaust[0] - 0.30) * S, (an.exhaust[1] + 0.07) * S]]);
    }
  }

  // Rear Spoiler / Wing Mod
  if (mods.spoiler && mods.spoiler !== 'none') {
    ctx.save(); ctx.translate(an.wing[0] * S, an.wing[1] * S);
    drawMod(ctx, 'spoiler', mods.spoiler, S, time, gas, color);
    ctx.restore();
  }

  // Driver torso + expressive face + fluttering scarf!
  const [dx, dy] = an.driver;
  const wave = Math.sin(time * 12) * 0.08;
  poly(ctx, '#ef4444', [[(dx - 0.16) * S, (dy + 0.22) * S], [(dx - 0.58) * S, (dy + 0.16 + wave) * S], [(dx - 0.50) * S, (dy + 0.34 + wave) * S]], OUTLINE, ol * 0.6);
  box(ctx, '#334155', (dx - 0.24) * S, (dy + 0.18) * S, 0.46 * S, 0.52 * S, 0.16 * S, OUTLINE, ol * 0.9);
  dot(ctx, dx * S, dy * S, 0.26 * S, '#ffd8b0');
  ring(ctx, dx * S, dy * S, 0.26 * S, OUTLINE, ol * 0.8);
  dot(ctx, (dx + 0.10) * S, (dy - 0.03) * S, 0.045 * S, OUTLINE);
  dot(ctx, (dx + 0.11) * S, (dy - 0.05) * S, 0.018 * S, '#fff');
  dot(ctx, (dx + 0.14) * S, (dy + 0.06) * S, 0.055 * S, '#fb718555'); // rosy cheek
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 0.03 * S; ctx.beginPath();
  ctx.arc((dx + 0.07) * S, (dy + 0.06) * S, 0.08 * S, 0.2, 1.3); ctx.stroke();
  hat(ctx, known(HATS, look.hat), dx * S, dy * S, 0.26 * S);

  // Roll bars / cabins / signature car silhouettes
  const bar = (pts, col = '#1e293b', lw = 0.10) => {
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = (lw + 0.05) * S; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); pts.forEach(([bx, by], i) => (i ? ctx.lineTo(bx * S, by * S) : ctx.moveTo(bx * S, by * S))); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = lw * S; ctx.stroke();
  };
  if (id === 'buggy') bar([[-0.85, -0.32], [-0.65, -1.16], [0.12, -1.16], [0.34, -0.36]]);
  if (id === 'jeep') {
    bar([[-0.76, -0.36], [-0.70, -1.24], [0.32, -1.24], [0.52, -0.46]]);
    dot(ctx, (-half - 0.44) * S, -0.22 * S, 0.32 * S, '#1e293b');
    ring(ctx, (-half - 0.44) * S, -0.22 * S, 0.32 * S, OUTLINE, ol * 0.8);
    dot(ctx, (-half - 0.44) * S, -0.22 * S, 0.14 * S, '#cbd5e1');
  }
  if (id === 'pickup') {
    poly(ctx, color, [[-0.68 * S, -0.36 * S], [-0.62 * S, -1.38 * S], [0.24 * S, -1.38 * S], [0.58 * S, -0.40 * S], [0.44 * S, -0.40 * S], [0.16 * S, -1.24 * S], [-0.50 * S, -1.24 * S], [-0.52 * S, -0.36 * S]], OUTLINE, ol);
  }
  if (id === 'monster') {
    bar([[-0.92, -0.50], [-0.72, -1.28], [0.18, -1.28], [0.48, -0.56]]);
    if (!mods.roof || mods.roof === 'none') {
      for (let i = 0; i < 3; i++) { dot(ctx, (-0.54 + i * 0.28) * S, -1.36 * S, 0.09 * S, '#fef08a'); ring(ctx, (-0.54 + i * 0.28) * S, -1.36 * S, 0.09 * S, OUTLINE, ol * 0.6); }
    }
  }
  if (id === 'rally') {
    if (!mods.spoiler || mods.spoiler === 'none') {
      box(ctx, color, (-half - 0.56) * S, -0.88 * S, 0.64 * S, 0.15 * S, 0.05 * S, OUTLINE, ol);
      box(ctx, '#1e293b', (-half - 0.26) * S, -0.74 * S, 0.12 * S, 0.36 * S, 0.03 * S, OUTLINE, ol * 0.6);
    }
    bar([[-0.76, -0.52], [-0.46, -1.30], [0.06, -1.30], [0.46, -0.42]]);
  }

  if (id === 'scoot' && mods.roof && mods.roof !== 'none') {
    bar([[-0.76, -0.18], [-0.58, -1.28], [0.16, -1.28], [0.34, -0.18]]);
  }
  // Roof Gear Mod
  if (mods.roof && mods.roof !== 'none') {
    ctx.save(); ctx.translate(an.roof[0] * S, an.roof[1] * S);
    drawMod(ctx, 'roof', mods.roof, S, time, gas, color);
    ctx.restore();
  }

  // Car Body (with glossy gradient, paint clip, highlights & crisp cartoon outline)
  const bGrad = ctx.createLinearGradient(0, -0.65 * S, 0, 0.30 * S);
  bGrad.addColorStop(0, shadeHex(color, 30));
  bGrad.addColorStop(0.55, color);
  bGrad.addColorStop(1, shadeHex(color, -38));
  ctx.fillStyle = bGrad; bodyPath(ctx, id, S, half); ctx.fill();

  ctx.save(); bodyPath(ctx, id, S, half); ctx.clip();
  paintJob(ctx, paint, S, half, time);
  // Glossy top shine strip
  box(ctx, '#ffffff38', (-half - 0.35) * S, -0.52 * S, (half * 2 + 0.7) * S, 0.22 * S);
  // Subtle lower shadow band
  box(ctx, '#00000022', (-half - 0.35) * S, 0.10 * S, (half * 2 + 0.7) * S, 0.24 * S);
  ctx.restore();

  ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol; ctx.lineJoin = 'round';
  bodyPath(ctx, id, S, half); ctx.stroke();

  if (id === 'scoot') bar([[0.30, -0.18], [0.46, -0.74]], '#475569', 0.08);
  // Glossy windshield glass
  if (id === 'buggy' || id === 'scoot' || id === 'monster' || id === 'rally') {
    poly(ctx, '#7dd3fccc', [[0.14 * S, -0.42 * S], [0.30 * S, -0.74 * S], [0.48 * S, -0.42 * S]], OUTLINE, ol * 0.7);
    poly(ctx, '#ffffff99', [[0.20 * S, -0.46 * S], [0.29 * S, -0.66 * S], [0.34 * S, -0.46 * S]]);
  }
  if (id === 'rally') {
    dot(ctx, -0.94 * S, -0.14 * S, 0.24 * S, '#fff');
    ring(ctx, -0.94 * S, -0.14 * S, 0.24 * S, OUTLINE, ol * 0.7);
    ctx.fillStyle = OUTLINE; ctx.textAlign = 'center'; ctx.font = `900 ${0.30 * S}px system-ui,sans-serif`; ctx.fillText('7', -0.94 * S, -0.04 * S);
  }

  // Headlight + optional night glow cone
  const hx = (half + 0.27) * S, hy = -0.08 * S;
  if (night) {
    const beam = ctx.createLinearGradient(hx, hy, hx + 3.2 * S, hy);
    beam.addColorStop(0, '#fef08a55'); beam.addColorStop(1, '#fef08a00');
    poly(ctx, beam, [[hx, hy - 0.08 * S], [hx + 3.2 * S, hy - 0.9 * S], [hx + 3.2 * S, hy + 0.9 * S], [hx, hy + 0.08 * S]]);
  }
  dot(ctx, hx, hy, 0.11 * S, '#fef08a');
  ring(ctx, hx, hy, 0.11 * S, OUTLINE, ol * 0.6);
  // Taillight
  box(ctx, '#ff3b30', (-half - 0.36) * S, -0.22 * S, 0.11 * S, 0.20 * S, 0.04 * S, OUTLINE, ol * 0.6);

  // Front Bumper Mod
  if (mods.bumper && mods.bumper !== 'none') {
    ctx.save(); ctx.translate(an.bumper[0] * S, an.bumper[1] * S);
    drawMod(ctx, 'bumper', mods.bumper, S, time, gas, color);
    ctx.restore();
  }

  // Engine mounted on hood/deck
  ctx.save(); ctx.translate(an.engine[0] * S, an.engine[1] * S);
  drawEngine(ctx, engine, S, lvl('motor'));
  ctx.restore();

  // Wheels & Coilover Suspension (clearly upgraded by susp level!)
  [-half, half].forEach((wx, i) => {
    const r = stats.wheel * S, wy = (DROP - (comp[i] || 0)) * S, top = -0.08 * S;
    ctx.save(); ctx.translate(wx * S, 0);
    const sLvl = lvl('susp');
    const coilColor = sLvl >= 7 ? '#ffd43b' : sLvl >= 4 ? '#ef4444' : sLvl >= 2 ? '#38bdf8' : '#94a3b8';
    // Strut damper shaft
    ctx.strokeStyle = '#334155'; ctx.lineWidth = (0.06 + sLvl * 0.005) * S;
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(0, wy); ctx.stroke();
    // Reservoir canister at susp lvl 4+
    if (sLvl >= 4) box(ctx, coilColor, 0.14 * S, top + 0.05 * S, 0.11 * S, 0.26 * S, 0.04 * S, OUTLINE, ol * 0.6);
    // Zig-zag spring
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = (0.11 + sLvl * 0.01) * S; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, top);
    for (let k = 1; k <= 6; k++) ctx.lineTo((k % 2 ? 0.16 : -0.16) * S, top + ((wy - top) * k) / 7);
    ctx.lineTo(0, wy); ctx.stroke();
    ctx.strokeStyle = coilColor; ctx.lineWidth = (0.065 + sLvl * 0.009) * S; ctx.stroke();

    ctx.translate(0, wy);
    drawWheel(ctx, wheels, r, spin, lvl('tires'));
    ctx.restore();
  });

  ctx.restore();
}

// Illustrated mini thumbnail for each road card in the level selector!
export function drawRoadPreview(ctx, index, W, H) {
  const t = makeTrack(index);
  const S = W / 18;
  const camX = 12;
  const sx = (x) => (x - camX) * S;
  const sy = (y) => H * 0.68 - (y - t.height(camX + 9)) * S * 0.9;
  scenery(ctx, t, { W, H, S, camX, sx, sy }, index * 0.7);
  ground(ctx, t, { W, H, S, camX, sx, sy });
}
