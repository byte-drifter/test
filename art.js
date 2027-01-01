// Toybox comic-arcade canvas renderer: biomes, roads, landmarks, cars, mods, costumes and FX.
import { DROP, RAMP_GAP, HATS, PAINTS, ENGINES, WHEELS, COLORS, makeTrack } from './shared.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const OUTLINE = '#141b2d';

const THEMES = [
  { prop: 'tree',     weather: 'sun',    far: '#5dc270', mid: '#3ca350', edge: '#89ee58', flora: '#ff6b9d', skyTop: '#249cf2', skyBot: '#dcf6ff', sun: '#ffe359', land: 'hills' },
  { prop: 'barn',     weather: 'sun',    far: '#98ca64', mid: '#72a83e', edge: '#b5ed58', flora: '#ffd43b', skyTop: '#45b6f7', skyBot: '#fff4d4', sun: '#ffd84d', land: 'hills' },
  { prop: 'cactus',   weather: 'sun',    far: '#e9ac65', mid: '#d1863f', edge: '#fce078', flora: '#ff7096', skyTop: '#ffaa5a', skyBot: '#fff5d1', sun: '#fff08a', land: 'pyramids' },
  { prop: 'pine',     weather: 'sun',    far: '#5a9cb0', mid: '#32705a', edge: '#54be6b', flora: '#ffe066', skyTop: '#3e9ec9', skyBot: '#e1f7f1', sun: '#ffe680', land: 'peaks' },
  { prop: 'rock',     weather: 'sun',    far: '#d97b55', mid: '#b04e2d', edge: '#ef7b4d', flora: '#ffb703', skyTop: '#ff8a5b', skyBot: '#ffe8d4', sun: '#ffd166', land: 'mesas' },
  { prop: 'snowpine', weather: 'snow',   far: '#a6cfea', mid: '#7aa7cc', edge: '#ffffff', flora: null,      skyTop: '#6cb2f2', skyBot: '#f5fbff', sun: '#fff8c4', land: 'peaks' },
  { prop: 'tower',    weather: 'moon',   far: '#1d2856', mid: '#12193b', edge: '#64748b', flora: null,      skyTop: '#080c24', skyBot: '#38468f', sun: '#e0e7ff', land: 'city' },
  { prop: 'deadtree', weather: 'fog',    far: '#5f7a52', mid: '#425937', edge: '#7ba646', flora: '#bef264', skyTop: '#647c5d', skyBot: '#dbe8c4', sun: '#eef5b8', land: 'hills' },
  { prop: 'lava',     weather: 'embers', far: '#5c2222', mid: '#3b1515', edge: '#6b5353', flora: null,      skyTop: '#1f0b12', skyBot: '#b8371c', sun: '#ff7b29', land: 'volcano' },
  { prop: 'dome',     weather: 'stars',  far: '#2a325c', mid: '#181e3a', edge: '#e2e8f0', flora: null,      skyTop: '#030617', skyBot: '#1c285e', sun: '#60a5fa', land: 'craters' },
  { prop: 'marsrock', weather: 'sun',    far: '#bd603c', mid: '#8e3e22', edge: '#de7245', flora: null,      skyTop: '#a8472e', skyBot: '#f7b892', sun: '#ffe3a3', land: 'mesas' },
  { prop: 'snowpine', weather: 'snow',   far: '#75a5db', mid: '#4d7cb0', edge: '#ffffff', flora: null,      skyTop: '#2c6ec7', skyBot: '#e8f4ff', sun: '#fff5c2', land: 'peaks' },
];

export const isNightTheme = (index) => ['moon', 'stars', 'embers'].includes(THEMES[index]?.weather);

const dot = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); ctx.fill(); };
const ring = (ctx, x, y, r, color, lw) => { ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.5, lw); ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); ctx.stroke(); };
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
  return `rgb(${clamp(((n >> 16) & 255) + amt)},${clamp(((n >> 8) & 255) + amt)},${clamp((n & 255) + amt)})`;
}

// Per-car anchor coordinates (in metres, relative to car body origin).
function anchors(id, half) {
  const L = -half - 0.35, R = half + 0.35;
  return {
    buggy:   { driver: [-0.20, -1.00], engine: [half - 0.25, -0.34], wing: [L + 0.05, -0.34], bumper: [R + 0.02, 0.04], roof: [-0.26, -1.16], exhaust: [L - 0.04, 0.04], tank: [L - 0.04, 0.08] },
    scoot:   { driver: [-0.22, -0.88], engine: [half - 0.25, -0.24], wing: [L + 0.08, -0.20], bumper: [R + 0.02, 0.06], roof: [-0.22, -1.28], exhaust: [L - 0.02, 0.06], tank: [L - 0.04, 0.08] },
    pickup:  { driver: [-0.15, -1.02], engine: [half - 0.25, -0.36], wing: [L + 0.06, -0.56], bumper: [R + 0.02, 0.02], roof: [-0.20, -1.38], exhaust: [L - 0.03, 0.06], tank: [L - 0.04, 0.08] },
    jeep:    { driver: [-0.18, -1.02], engine: [half - 0.24, -0.36], wing: [L + 0.14, -0.46], bumper: [R + 0.02, 0.02], roof: [-0.22, -1.24], exhaust: [L - 0.03, 0.06], tank: [L - 0.04, 0.08] },
    monster: { driver: [-0.22, -1.06], engine: [half - 0.28, -0.42], wing: [L + 0.10, -0.52], bumper: [R + 0.02, -0.02], roof: [-0.26, -1.28], exhaust: [L - 0.02, 0.02], tank: [L - 0.04, 0.08] },
    rally:   { driver: [-0.18, -0.98], engine: [half - 0.28, -0.30], wing: [L + 0.14, -0.46], bumper: [R + 0.04, 0.05], roof: [-0.22, -1.30], exhaust: [L - 0.02, 0.06], tank: [L - 0.04, 0.08] },
  }[id] || { driver: [-0.2, -1.0], engine: [half - 0.25, -0.34], wing: [L, -0.35], bumper: [R, 0.05], roof: [-0.25, -1.2], exhaust: [L, 0.06], tank: [L, 0.08] };
}

function drawLandmarks(ctx, th, view, time) {
  const { W, H, S, camX } = view;
  const base = H * 0.56;
  const span = 18;
  for (let i = Math.floor((camX * 0.08) / span) - 1; i * span < camX * 0.08 + W / S + span; i++) {
    const px = (i * span - camX * 0.08) * S;
    const h = (3.4 + hash(i * 19) * 2.8) * S;
    if (th.land === 'pyramids') {
      poly(ctx, '#d49a52', [[px - h * 0.9, base], [px, base - h * 0.88], [px + h * 0.9, base]]);
      poly(ctx, '#f2c179', [[px, base - h * 0.88], [px + h * 0.9, base], [px + h * 0.08, base]]);
    } else if (th.land === 'mesas') {
      poly(ctx, shadeHex(th.far, -18), [[px - h * 0.95, base], [px - h * 0.62, base - h * 0.72], [px + h * 0.62, base - h * 0.72], [px + h * 0.95, base]]);
      box(ctx, '#ffffff22', px - h * 0.6, base - h * 0.72, h * 1.2, 0.14 * S);
    } else if (th.land === 'peaks') {
      poly(ctx, shadeHex(th.far, -15), [[px - h * 0.9, base], [px, base - h * 1.05], [px + h * 0.9, base]]);
      poly(ctx, '#f8fbffdd', [[px - h * 0.34, base - h * 0.66], [px, base - h * 1.05], [px + h * 0.34, base - h * 0.66], [px + h * 0.1, base - h * 0.56], [px - h * 0.12, base - h * 0.72]]);
    } else if (th.land === 'volcano') {
      poly(ctx, '#2b1215', [[px - h * 1.1, base], [px - h * 0.3, base - h * 0.95], [px + h * 0.3, base - h * 0.95], [px + h * 1.1, base]]);
      const pulse = 0.7 + 0.3 * Math.sin(time * 2.5 + i);
      dot(ctx, px, base - h * 0.96, h * 0.25 * pulse, '#ff5d1f66');
      poly(ctx, '#ff6b2b', [[px - h * 0.28, base - h * 0.95], [px + h * 0.28, base - h * 0.95], [px + h * 0.12, base - h * 0.55], [px - h * 0.05, base - h * 0.72]]);
    } else if (th.land === 'city') {
      for (let b = 0; b < 3; b++) {
        const bw = (1.6 + hash(i * 7 + b) * 1.8) * S;
        const bh = (2.8 + hash(i * 11 + b) * 4.5) * S;
        const bx = px + b * 2.4 * S;
        box(ctx, b % 2 ? '#18214a' : '#1f2b5e', bx, base - bh, bw, bh, 0.08 * S);
        if (hash(i + b * 3) > 0.4) box(ctx, '#fde04788', bx + bw * 0.2, base - bh + 0.4 * S, bw * 0.22, 0.3 * S);
        if (hash(i + b * 5) > 0.3) box(ctx, '#7dd3fc88', bx + bw * 0.56, base - bh + 0.9 * S, bw * 0.22, 0.3 * S);
      }
    } else if (th.land === 'craters') {
      dot(ctx, px, base + 0.2 * S, h * 0.55, '#1e2445');
      dot(ctx, px, base + 0.28 * S, h * 0.35, '#141933');
    }
  }
}

function prop(ctx, kind, x, y, S, k) {
  const h = (1.65 + k * 1.55) * S;
  const ol = Math.max(1, 0.048 * S);
  const trunk = (c = '#7a4b25') => {
    box(ctx, c, x - 0.15 * S, y - h * 0.58, 0.30 * S, h * 0.58, 0.07 * S, OUTLINE, ol);
    box(ctx, '#ffffff26', x - 0.09 * S, y - h * 0.54, 0.07 * S, h * 0.46, 0.03 * S);
  };
  if (kind === 'tree') {
    trunk();
    dot(ctx, x - 0.24 * h, y - 0.62 * h, 0.27 * h, '#227c35');
    dot(ctx, x + 0.24 * h, y - 0.62 * h, 0.27 * h, '#227c35');
    dot(ctx, x, y - 0.80 * h, 0.38 * h, '#34b14b');
    dot(ctx, x - 0.09 * h, y - 0.90 * h, 0.24 * h, '#6de066');
    dot(ctx, x + 0.18 * h, y - 0.72 * h, 0.14 * h, '#52cc58');
    if (k > 0.48) {
      for (const [ax, ay] of [[-0.14, -0.74], [0.13, -0.84], [0.02, -0.64]]) {
        dot(ctx, x + ax * h, y + ay * h, 0.06 * h, '#ff4d4f');
        dot(ctx, x + (ax - 0.02) * h, y + (ay - 0.02) * h, 0.022 * h, '#fff');
      }
    }
  } else if (kind === 'pine' || kind === 'snowpine') {
    trunk('#5b3a22');
    for (let i = 0; i < 3; i++) {
      const top = y - h * (0.68 + i * 0.23), w = h * (0.42 - i * 0.08);
      poly(ctx, i === 2 ? '#298a52' : '#1b6139', [[x - w, top + h * 0.34], [x, top], [x + w, top + h * 0.34]], OUTLINE, ol);
      poly(ctx, '#ffffff22', [[x, top + 0.05 * h], [x - w * 0.46, top + h * 0.30], [x, top + h * 0.30]]);
      if (kind === 'snowpine') {
        poly(ctx, '#ffffff', [[x - w * 0.54, top + h * 0.17], [x, top], [x + w * 0.54, top + h * 0.17], [x + w * 0.26, top + h * 0.21], [x, top + h * 0.14], [x - w * 0.26, top + h * 0.21]]);
      }
    }
  } else if (kind === 'cactus') {
    box(ctx, '#2fb360', x - 0.21 * S, y - h, 0.42 * S, h, 0.21 * S, OUTLINE, ol);
    box(ctx, '#73e696', x - 0.13 * S, y - h + 0.12 * S, 0.10 * S, h * 0.8, 0.06 * S);
    box(ctx, '#2fb360', x - 0.70 * S, y - h * 0.74, 0.27 * S, h * 0.36, 0.13 * S, OUTLINE, ol);
    box(ctx, '#2fb360', x - 0.64 * S, y - h * 0.48, 0.54 * S, 0.25 * S, 0.10 * S, OUTLINE, ol);
    box(ctx, '#2fb360', x + 0.43 * S, y - h * 0.62, 0.27 * S, h * 0.30, 0.13 * S, OUTLINE, ol);
    box(ctx, '#2fb360', x + 0.12 * S, y - h * 0.40, 0.52 * S, 0.25 * S, 0.10 * S, OUTLINE, ol);
    if (k > 0.4) { dot(ctx, x, y - h - 0.05 * S, 0.18 * S, '#ff5c8a'); dot(ctx, x, y - h - 0.05 * S, 0.08 * S, '#ffe066'); }
  } else if (kind === 'barn' && k > 0.55) {
    box(ctx, '#e04843', x - 1.1 * S, y - 1.5 * S, 2.2 * S, 1.5 * S, 0.08 * S, OUTLINE, ol);
    poly(ctx, '#7f1d1d', [[x - 1.32 * S, y - 1.42 * S], [x, y - 2.48 * S], [x + 1.32 * S, y - 1.42 * S]], OUTLINE, ol);
    box(ctx, '#fff6e0', x - 0.44 * S, y - 0.92 * S, 0.88 * S, 0.92 * S, 0.06 * S, '#7f1d1d', ol * 0.85);
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = ol;
    ctx.beginPath(); ctx.moveTo(x - 0.4 * S, y - 0.88 * S); ctx.lineTo(x + 0.4 * S, y); ctx.moveTo(x + 0.4 * S, y - 0.88 * S); ctx.lineTo(x - 0.4 * S, y); ctx.stroke();
    dot(ctx, x, y - 1.78 * S, 0.21 * S, '#ffe8a3'); ring(ctx, x, y - 1.78 * S, 0.21 * S, OUTLINE, ol * 0.7);
  } else if (kind === 'barn') {
    for (let i = -1; i <= 1; i++) box(ctx, '#deb97f', x + i * 0.64 * S, y - 0.90 * S, 0.17 * S, 0.90 * S, 0.05 * S, OUTLINE, ol * 0.75);
    box(ctx, '#deb97f', x - 0.86 * S, y - 0.65 * S, 1.88 * S, 0.16 * S, 0.05 * S, OUTLINE, ol * 0.75);
    box(ctx, '#deb97f', x - 0.86 * S, y - 0.35 * S, 1.88 * S, 0.16 * S, 0.05 * S, OUTLINE, ol * 0.75);
  } else if (kind === 'tower') {
    const tw = (1.35 + k * 0.6) * S, th = h * 1.7;
    box(ctx, '#283668', x - tw / 2, y - th, tw, th, 0.09 * S, '#0f1633', ol);
    box(ctx, '#41559c', x - tw / 2 + ol, y - th + ol, tw * 0.26, th - ol * 2);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if (hash(k * 97 + r * 7 + c * 13) > 0.3) {
        const lit = hash(k * 41 + r * 5 + c) > 0.5 ? '#ffe066' : '#7dd3fc';
        box(ctx, lit, x - tw * 0.35 + c * tw * 0.28, y - th + (0.28 + r * 0.6) * S, tw * 0.19, 0.29 * S, 0.04 * S);
      }
    }
    dot(ctx, x, y - th - 0.13 * S, 0.12 * S, '#ff5252');
  } else if (kind === 'deadtree') {
    ctx.strokeStyle = '#362d21'; ctx.lineWidth = 0.24 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h);
    ctx.moveTo(x, y - h * 0.62); ctx.lineTo(x - h * 0.34, y - h * 0.88);
    ctx.moveTo(x, y - h * 0.45); ctx.lineTo(x + h * 0.34, y - h * 0.72);
    ctx.stroke();
    dot(ctx, x - h * 0.34, y - h * 0.90, 0.1 * S, '#a3e635');
    dot(ctx, x + h * 0.34, y - h * 0.74, 0.08 * S, '#bef264');
  } else if (kind === 'dome') {
    ctx.fillStyle = '#7dd3fcbb'; ctx.beginPath(); ctx.arc(x, y - 0.12 * S, h * 0.54, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = ol; ctx.stroke();
    ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 0.09 * S; ctx.beginPath(); ctx.arc(x, y - 0.12 * S, h * 0.38, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
    box(ctx, '#94a3b8', x - h * 0.60, y - 0.22 * S, h * 1.20, 0.26 * S, 0.08 * S, OUTLINE, ol);
    dot(ctx, x, y - h * 0.68, 0.11 * S, '#38bdf8');
  } else if (kind === 'lava') {
    poly(ctx, '#3a2727', [[x - h * 0.55, y], [x - h * 0.22, y - h * 0.50], [x + h * 0.22, y - h * 0.50], [x + h * 0.55, y]], '#1a1111', ol);
    poly(ctx, '#ff6b2b', [[x - h * 0.19, y - h * 0.48], [x, y - h * 0.62], [x + h * 0.19, y - h * 0.48]]);
    dot(ctx, x, y - h * 0.54, h * 0.14, '#ffe06688');
  } else if (kind === 'marsrock') {
    poly(ctx, '#a84828', [[x - h * 0.50, y], [x - h * 0.26, y - h * 0.44], [x + h * 0.18, y - h * 0.52], [x + h * 0.52, y]], '#5e2412', ol);
    poly(ctx, '#e88b5d77', [[x - h * 0.26, y - h * 0.44], [x + h * 0.12, y - h * 0.50], [x - h * 0.04, y - h * 0.16]]);
  } else {
    poly(ctx, '#9c6342', [[x - h * 0.50, y], [x - h * 0.22, y - h * 0.42], [x + h * 0.16, y - h * 0.52], [x + h * 0.50, y]], '#4a2c1c', ol);
    poly(ctx, '#e29a6f77', [[x - h * 0.22, y - h * 0.42], [x + h * 0.12, y - h * 0.50], [x - h * 0.04, y - h * 0.15]]);
  }
}

export function scenery(ctx, t, view, time) {
  const { W, H, S, camX, sx, sy } = view;
  const th = THEMES[t.index] || THEMES[0];
  const night = isNightTheme(t.index);
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.85);
  sky.addColorStop(0, th.skyTop);
  sky.addColorStop(0.65, t.sky);
  sky.addColorStop(1, th.skyBot);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  if (night) {
    for (let i = 0; i < 95; i++) {
      const tw = 0.5 + 0.5 * Math.sin(time * (1.8 + hash(i) * 2.8) + i * 2.3);
      dot(ctx, hash(i) * W, hash(i + 99) * H * 0.58, (0.025 + hash(i + 7) * 0.05) * S * tw, '#ffffffea');
    }
  }

  // Sun / Moon / Ringed Planet / Glowing Ember Orb
  const bx = W * 0.80, by = H * 0.19;
  if (th.weather === 'sun' || th.weather === 'snow' || th.weather === 'fog') {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(time * 0.08);
    ctx.fillStyle = '#fff5b530';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath(); ctx.moveTo(-0.26 * S, 0); ctx.lineTo(0, -3.8 * S); ctx.lineTo(0.26 * S, 0); ctx.fill();
    }
    ctx.restore();
    dot(ctx, bx, by, S * 1.65, '#fff3a335');
    dot(ctx, bx, by, S * 1.25, '#ffe87544');
    dot(ctx, bx, by, S * 0.96, th.sun);
    dot(ctx, bx - 0.24 * S, by - 0.24 * S, S * 0.34, '#ffffff88');
  } else if (th.weather === 'moon') {
    dot(ctx, bx, by, S * 1.5, '#c7d2fe2c');
    dot(ctx, bx, by, S * 0.90, '#f8fafc');
    dot(ctx, bx - 0.24 * S, by - 0.14 * S, S * 0.19, '#cbd5e1');
    dot(ctx, bx + 0.30 * S, by + 0.20 * S, S * 0.13, '#cbd5e1');
  } else if (th.weather === 'stars') {
    dot(ctx, bx, by, S * 1.65, '#3b82f628');
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-0.28);
    ctx.strokeStyle = '#93c5fdaa'; ctx.lineWidth = S * 0.18;
    ctx.beginPath(); ctx.ellipse(0, 0, S * 1.72, S * 0.36, 0, Math.PI, Math.PI * 2); ctx.stroke();
    dot(ctx, 0, 0, S * 0.98, '#3b82f6');
    dot(ctx, -S * 0.24, -S * 0.18, S * 0.44, '#4ade80');
    dot(ctx, S * 0.26, S * 0.24, S * 0.28, '#22c55e');
    ctx.beginPath(); ctx.ellipse(0, 0, S * 1.72, S * 0.36, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
  } else if (th.weather === 'embers') {
    dot(ctx, bx, by, S * 1.8, '#ff6b2b33');
    dot(ctx, bx, by, S * 1.0, '#ff922b');
    dot(ctx, bx - 0.2 * S, by - 0.2 * S, S * 0.35, '#ffe06688');
  }

  // Fluffy layered clouds
  if (!night) {
    for (let i = 0; i < 6; i++) {
      const span = 46;
      const x = ((((hash(i) * span - camX * (0.05 + (i % 2) * 0.03) - time * (0.28 + (i % 3) * 0.12)) % span) + span) % span) * S - 5 * S;
      const y = H * (0.08 + hash(i + 3) * 0.21);
      const sc = 0.8 + hash(i + 17) * 0.45;
      dot(ctx, x, y + 0.16 * S * sc, 0.82 * S * sc, '#99ccf555');
      dot(ctx, x - 0.82 * S * sc, y + 0.17 * S * sc, 0.58 * S * sc, '#ffffffec');
      dot(ctx, x + 0.84 * S * sc, y + 0.17 * S * sc, 0.60 * S * sc, '#ffffffec');
      dot(ctx, x, y - 0.08 * S * sc, 0.80 * S * sc, '#ffffffff');
    }
  }

  // Distant biome landmarks
  drawLandmarks(ctx, th, view, time);

  // Layered parallax hills with sunlit rims
  for (const [speed, base, amp, color, rim] of [
    [0.10, 0.47, 2.4, th.far, '#ffffff30'],
    [0.24, 0.57, 1.65, th.mid, '#0000001c'],
  ]) {
    const pts = [[0, H]], ridge = [];
    for (let px = 0; px <= W + 18; px += 18) {
      const wx = px / S + camX * speed;
      const y = H * base + (Math.sin(wx * 0.21) + 0.55 * Math.sin(wx * 0.58 + 2.2) + 0.22 * Math.cos(wx * 1.15)) * amp * S * 0.52;
      pts.push([px, y]); ridge.push([px, y]);
    }
    pts.push([W, H]);
    poly(ctx, color, pts);
    ctx.strokeStyle = rim; ctx.lineWidth = 0.09 * S; ctx.beginPath();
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

  // Rich beveled soil gradient
  const soil = ctx.createLinearGradient(0, H * 0.45, 0, H);
  soil.addColorStop(0, shadeHex(t.dirt, 12));
  soil.addColorStop(0.5, t.dirt);
  soil.addColorStop(1, shadeHex(t.dirt, -48));
  poly(ctx, soil, [[-10, H], ...top, [W + 10, H]]);

  // Stylized underground rock strata
  ctx.save(); ctx.beginPath();
  top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 1.05 * S) : ctx.moveTo(x, y + 1.05 * S)));
  ctx.lineTo(W + 10, H); ctx.lineTo(-10, H); ctx.closePath(); ctx.clip();
  for (let i = Math.floor(camX / 3.8); i < camX + W / S + 4; i++) {
    const wx = i * 3.8 + hash(i * 5) * 2.2;
    const py = sy(t.height(wx)) + (1.5 + hash(i * 9) * 3.2) * S;
    const rr = (0.34 + hash(i * 11) * 0.56) * S;
    dot(ctx, sx(wx), py, rr, '#00000022');
    dot(ctx, sx(wx) - rr * 0.25, py - rr * 0.25, rr * 0.42, '#ffffff18');
  }
  ctx.restore();

  // Pebbles
  for (let i = Math.floor(camX); i < camX + W / S + 1; i++) {
    for (let j = 0; j < 2; j++) {
      const px = sx(i + hash(i * 3 + j)), py = sy(t.height(i)) + (0.75 + hash(i + j * 17) * 2.6) * S;
      dot(ctx, px, py, (0.07 + hash(i * 7 + j) * 0.10) * S, '#00000038');
    }
  }

  // Thick outlined comic road ribbon
  const line = (color, width, dy, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width * S; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.setLineDash(dash.map((d) => d * S));
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy * S) : ctx.moveTo(x, y + dy * S)));
    ctx.stroke();
    ctx.restore();
  };
  line('#00000048', 0.30, 0.48);
  line(OUTLINE, 0.60, 0.18);
  line(t.ground, 0.46, 0.18);
  line(th.edge, 0.15, 0.03);
  if (t.index === 6) line('#facc15', 0.08, 0.22, [0.9, 0.7]);
  else line('#ffffff55', 0.06, -0.02);

  // Cute grass tufts & occasional tiny flowers
  if (th.flora) {
    for (let i = Math.floor(camX / 2.2); i * 2.2 < camX + W / S + 2; i++) {
      if (hash(i * 23) < 0.32) continue;
      const wx = i * 2.2 + hash(i * 7);
      const px = sx(wx), py = sy(t.height(wx));
      poly(ctx, t.ground, [[px - 0.15 * S, py], [px - 0.05 * S, py - 0.26 * S], [px, py - 0.06 * S], [px + 0.08 * S, py - 0.30 * S], [px + 0.17 * S, py]]);
      if (hash(i * 41) > 0.72) {
        dot(ctx, px + 0.07 * S, py - 0.34 * S, 0.10 * S, th.flora);
        dot(ctx, px + 0.07 * S, py - 0.34 * S, 0.04 * S, '#fff5b8');
      }
    }
  }

  // Distance milepost signs every 100m
  const startM = Math.max(100, Math.floor(camX / 100) * 100);
  for (let m = startM; m < camX + W / S + 5; m += 100) {
    const px = sx(m), py = sy(t.height(m));
    box(ctx, '#475569', px - 0.055 * S, py - 1.15 * S, 0.11 * S, 1.15 * S, 0.03 * S, OUTLINE, 0.035 * S);
    box(ctx, '#f8fafc', px - 0.45 * S, py - 1.55 * S, 0.90 * S, 0.46 * S, 0.09 * S, OUTLINE, 0.045 * S);
    ctx.fillStyle = OUTLINE; ctx.textAlign = 'center'; ctx.font = `900 ${0.26 * S}px system-ui,sans-serif`;
    ctx.fillText(`${m}m`, px, py - 1.24 * S);
  }

  // Ramp warning signs & bright jump stripes
  for (let x = 160 + Math.max(0, Math.floor((camX - 160) / RAMP_GAP)) * RAMP_GAP; x < camX + W / S + 30; x += RAMP_GAP) {
    const at = x - 22;
    if (at >= camX - 2 && at <= camX + W / S + 2) {
      const px = sx(at), py = sy(t.height(at));
      box(ctx, '#475569', px - 0.07 * S, py - 1.35 * S, 0.14 * S, 1.35 * S, 0.04 * S, OUTLINE, 0.04 * S);
      poly(ctx, '#ffd43b', [[px - 0.68 * S, py - 1.22 * S], [px, py - 2.38 * S], [px + 0.68 * S, py - 1.22 * S]], OUTLINE, 0.065 * S);
      ctx.fillStyle = OUTLINE; ctx.textAlign = 'center'; ctx.font = `900 ${0.65 * S}px system-ui,sans-serif`; ctx.fillText('▲', px, py - 1.44 * S);
    }
    const rampStart = x - 12;
    if (rampStart < camX + W / S + 10 && rampStart + 14 > camX - 4) {
      for (let k = 0; k < 5; k++) {
        const rx = rampStart + k * 2.5;
        dot(ctx, sx(rx), sy(t.height(rx)) + 0.15 * S, 0.18 * S, k % 2 ? '#ffd43b' : '#ff5d00');
      }
    }
  }
}

export function drawStartGate(ctx, t, view, time = 0) {
  const { S, sx, sy } = view;
  const x = 6;
  if (x < view.camX - 5 || x > view.camX + view.W / S + 5) return;
  const px = sx(x), py = sy(t.height(x));
  const wave = Math.sin(time * 5) * 0.09 * S;
  box(ctx, '#334155', px - 0.13 * S, py - 3.7 * S, 0.26 * S, 3.7 * S, 0.06 * S, OUTLINE, 0.055 * S);
  dot(ctx, px, py - 3.75 * S, 0.19 * S, '#ffd43b'); ring(ctx, px, py - 3.75 * S, 0.19 * S, OUTLINE, 0.045 * S);
  box(ctx, '#ffffff', px - 0.08 * S, py - 3.65 * S + wave * 0.2, 2.0 * S, 0.78 * S, 0.12 * S, OUTLINE, 0.055 * S);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    if ((i + j) % 2) box(ctx, OUTLINE, px + i * 0.31 * S, py - 3.57 * S + j * 0.31 * S + wave * 0.2, 0.31 * S, 0.31 * S);
  }
}

export function drawGoalArch(ctx, goalX, t, view, reached = false, time = 0) {
  const { S, sx, sy } = view;
  if (goalX < view.camX - 5 || goalX > view.camX + view.W / S + 5) return;
  const px = sx(goalX), py = sy(t.height(goalX));
  const wave = Math.sin(time * 6) * 0.08 * S;
  box(ctx, '#475569', px - 0.12 * S, py - 3.9 * S, 0.24 * S, 3.9 * S, 0.06 * S, OUTLINE, 0.055 * S);
  dot(ctx, px, py - 3.95 * S, 0.20 * S, reached ? '#4ade80' : '#ffd43b'); ring(ctx, px, py - 3.95 * S, 0.20 * S, OUTLINE, 0.045 * S);
  box(ctx, reached ? '#22c55e' : '#f59e0b', px - 0.08 * S, py - 3.8 * S + wave * 0.3, 2.4 * S, 0.96 * S, 0.18 * S, OUTLINE, 0.06 * S);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `900 ${0.44 * S}px system-ui,sans-serif`;
  ctx.fillText(reached ? '★ GOAL!' : `${goalX}m`, px + 1.12 * S, py - 3.18 * S + wave * 0.3);
}

export function weatherFx(ctx, t, view, time) {
  const { W, H, S, camX } = view;
  const weather = (THEMES[t.index] || THEMES[0]).weather;
  if (weather === 'snow' || weather === 'embers') {
    for (let i = 0; i < 65; i++) {
      const dir = weather === 'snow' ? 1 : -1;
      const sway = Math.sin(time * 2.1 + i) * 0.38 * S;
      const x = ((((hash(i) * W - camX * S * 0.5) % W) + W) % W) + sway;
      const y = (((hash(i + 50) * H + time * dir * (1.0 + hash(i) * 1.4) * S) % H) + H) % H;
      const r = (0.045 + hash(i + 9) * 0.075) * S;
      if (weather === 'embers') dot(ctx, x, y, r * 2.2, '#ff6b2b38');
      dot(ctx, x, y, r, weather === 'snow' ? '#fffffff2' : '#ffcf56f2');
    }
  }
  if (weather === 'fog') {
    const g = ctx.createLinearGradient(0, H * 0.48, 0, H);
    g.addColorStop(0, '#d5dfc000'); g.addColorStop(1, '#d5dfc048');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.48, W, H * 0.52);
    for (let i = 0; i < 16; i++) {
      const fx = (((hash(i * 11) * W - camX * S * 0.2) % W) + W) % W;
      const fy = H * (0.50 + hash(i * 13) * 0.34) + Math.sin(time * 2.2 + i) * 0.38 * S;
      const glow = 0.45 + 0.55 * Math.sin(time * 4 + i * 3);
      dot(ctx, fx, fy, 0.19 * S * glow, '#d9f99d44');
      dot(ctx, fx, fy, 0.06 * S, '#ecfccb');
    }
  }
}

export function coin(ctx, x, y, S, time) {
  y += Math.sin(time * 4.2 + x * 0.02) * 0.09 * S;
  const w = Math.max(0.20, Math.abs(Math.cos(time * 3.8 + x * 0.015)));
  dot(ctx, x, y, 0.58 * S, '#ffe06633');
  ctx.save(); ctx.translate(x, y); ctx.scale(w, 1);
  dot(ctx, 0.05 * S, 0, 0.40 * S, '#9a5b00');
  dot(ctx, 0, 0, 0.40 * S, '#f59e0b');
  ring(ctx, 0, 0, 0.40 * S, OUTLINE, 0.05 * S);
  dot(ctx, 0, 0, 0.30 * S, '#ffe047');
  ctx.fillStyle = '#fff9d6cc'; ctx.beginPath(); ctx.ellipse(-0.09 * S, -0.12 * S, 0.13 * S, 0.07 * S, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9a5b00'; ctx.textAlign = 'center'; ctx.font = `900 ${0.39 * S}px system-ui,sans-serif`; ctx.fillText('★', 0, 0.13 * S);
  ctx.restore();
}

export function fuelCan(ctx, x, y, S, time) {
  y += Math.sin(time * 3.4) * 0.14 * S;
  dot(ctx, x, y + 0.46 * S, 0.94 * S, '#ff6b6b33');
  const ol = Math.max(1, 0.05 * S);
  box(ctx, '#991b1b', x - 0.19 * S, y - 0.21 * S, 0.38 * S, 0.22 * S, 0.07 * S, OUTLINE, ol);
  box(ctx, '#fbbf24', x + 0.16 * S, y - 0.28 * S, 0.20 * S, 0.28 * S, 0.06 * S, OUTLINE, ol);
  box(ctx, '#ef4444', x - 0.42 * S, y, 0.84 * S, 0.98 * S, 0.16 * S, OUTLINE, ol);
  box(ctx, '#fca5a566', x - 0.31 * S, y + 0.10 * S, 0.14 * S, 0.76 * S, 0.07 * S);
  box(ctx, '#fff', x - 0.24 * S, y + 0.26 * S, 0.48 * S, 0.48 * S, 0.12 * S, OUTLINE, ol * 0.4);
  ctx.fillStyle = '#dc2626'; ctx.textAlign = 'center'; ctx.font = `900 ${0.44 * S}px system-ui,sans-serif`;
  ctx.fillText('F', x, y + 0.65 * S);
}

// Driver's head at (x, y); r is its radius in pixels.
export function hat(ctx, id, x, y, r) {
  const ol = Math.max(1, r * 0.15);
  if (id === 'cap') {
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(x, y - r * 0.18, r * 1.08, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol; ctx.stroke();
    box(ctx, '#dc2626', x + r * 0.04, y - r * 0.38, r * 1.75, r * 0.34, r * 0.17, OUTLINE, ol);
    dot(ctx, x, y - r * 1.26, r * 0.18, '#ffd43b');
  } else if (id === 'helmet') {
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(x, y - r * 0.08, r * 1.34, Math.PI * 0.82, Math.PI * 2.12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol; ctx.stroke();
    box(ctx, '#fff', x - r * 1.15, y - r * 1.0, r * 2.3, r * 0.32, r * 0.14);
    box(ctx, '#0ea5e9', x + r * 0.14, y - r * 0.46, r * 1.16, r * 0.64, r * 0.24, OUTLINE, ol);
    box(ctx, '#ffffffaa', x + r * 0.32, y - r * 0.36, r * 0.66, r * 0.17, r * 0.08);
  } else if (id === 'cowboy') {
    box(ctx, '#92400e', x - r * 1.95, y - r * 0.86, r * 3.9, r * 0.38, r * 0.19, OUTLINE, ol);
    box(ctx, '#b45309', x - r * 0.96, y - r * 2.02, r * 1.92, r * 1.30, r * 0.50, OUTLINE, ol);
    box(ctx, '#451a03', x - r * 0.96, y - r * 1.18, r * 1.92, r * 0.29);
    dot(ctx, x, y - r * 1.04, r * 0.17, '#fbbf24');
  } else if (id === 'wizard') {
    box(ctx, '#4c1d95', x - r * 1.48, y - r * 0.82, r * 2.96, r * 0.36, r * 0.18, OUTLINE, ol);
    poly(ctx, '#7c3aed', [[x - r * 1.18, y - r * 0.64], [x - r * 0.55, y - r * 3.25], [x + r * 1.22, y - r * 0.64]], OUTLINE, ol);
    dot(ctx, x - r * 0.15, y - r * 1.58, r * 0.23, '#ffd43b');
    dot(ctx, x + r * 0.36, y - r * 1.02, r * 0.16, '#fef08a');
  } else if (id === 'ninja') {
    box(ctx, '#1e293b', x - r * 1.06, y - r * 0.64, r * 2.12, r * 0.54, r * 0.18, OUTLINE, ol * 0.8);
    poly(ctx, '#ef4444', [[x - r, y - r * 0.42], [x - r * 2.55, y - r * 0.96], [x - r * 2.25, y - r * 0.08]], OUTLINE, ol * 0.7);
    box(ctx, '#ef4444', x - r * 0.98, y - r * 0.5, r * 1.96, r * 0.23);
    box(ctx, '#e2e8f0', x + r * 0.14, y - r * 0.57, r * 0.60, r * 0.35, r * 0.08, OUTLINE, ol * 0.6);
  } else if (id === 'crown') {
    poly(ctx, '#facc15', [[x - r * 1.06, y - r * 0.6], [x - r * 1.20, y - r * 1.98], [x - r * 0.46, y - r * 1.24], [x, y - r * 2.22], [x + r * 0.46, y - r * 1.24], [x + r * 1.20, y - r * 1.98], [x + r * 1.06, y - r * 0.6]], OUTLINE, ol);
    dot(ctx, x, y - r * 1.06, r * 0.19, '#ef4444');
    dot(ctx, x - r * 0.56, y - r * 0.98, r * 0.14, '#38bdf8');
    dot(ctx, x + r * 0.56, y - r * 0.98, r * 0.14, '#38bdf8');
  } else {
    ctx.fillStyle = '#5c3a21'; ctx.beginPath(); ctx.arc(x, y - r * 0.22, r * 1.08, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol * 0.8; ctx.stroke();
  }
}

export function drawDriverPortrait(ctx, hatId, bgColor = '#3b82f6', W = 120, H = 120) {
  const g = ctx.createRadialGradient(W * 0.35, H * 0.3, 4, W * 0.5, H * 0.5, W * 0.7);
  g.addColorStop(0, shadeHex(bgColor, 45));
  g.addColorStop(1, shadeHex(bgColor, -45));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Shoulders
  box(ctx, '#334155', W * 0.22, H * 0.72, W * 0.56, H * 0.38, W * 0.18, OUTLINE, 4);
  box(ctx, '#ef4444', W * 0.28, H * 0.70, W * 0.44, H * 0.10, W * 0.05, OUTLINE, 3);
  // Face
  const cx = W * 0.5, cy = H * 0.54, r = W * 0.22;
  dot(ctx, cx, cy, r, '#ffd8b0'); ring(ctx, cx, cy, r, OUTLINE, 4);
  dot(ctx, cx - r * 0.32, cy - r * 0.06, r * 0.12, OUTLINE);
  dot(ctx, cx + r * 0.32, cy - r * 0.06, r * 0.12, OUTLINE);
  dot(ctx, cx - r * 0.36, cy - r * 0.12, r * 0.045, '#fff');
  dot(ctx, cx + r * 0.28, cy - r * 0.12, r * 0.045, '#fff');
  dot(ctx, cx - r * 0.52, cy + r * 0.22, r * 0.14, '#fb718566');
  dot(ctx, cx + r * 0.52, cy + r * 0.22, r * 0.14, '#fb718566');
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy + r * 0.14, r * 0.28, 0.25, Math.PI - 0.25); ctx.stroke();
  hat(ctx, known(HATS, hatId), cx, cy, r);
}

function paintJob(ctx, id, S, half, time = 0) {
  const from = (-half - 0.35) * S, width = (half * 2 + 0.7) * S;
  if (id === 'stripes') {
    box(ctx, '#fffffff0', from, -0.26 * S, width, 0.12 * S);
    box(ctx, '#ffffffd0', from, -0.05 * S, width, 0.08 * S);
  } else if (id === 'checker') {
    for (let i = 0; i * 0.22 * S < width; i++) for (let j = 0; j < 2; j++)
      box(ctx, (i + j) % 2 ? '#111827' : '#ffffff', from + i * 0.22 * S, (-0.18 + j * 0.20) * S, 0.22 * S, 0.20 * S);
  } else if (id === 'stars') {
    for (let i = 0; i < 5; i++) {
      const cx = from + width * (0.14 + i * 0.18), pts = [];
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = (k % 2 ? 0.08 : 0.20) * S;
        pts.push([cx + Math.cos(a) * r, -0.08 * S + Math.sin(a) * r]);
      }
      poly(ctx, '#fff', pts, '#00000022', 0.02 * S);
    }
  } else if (id === 'flames') {
    for (const [color, len] of [['#ff4d00', 1], ['#ffb703', 0.72], ['#fff3b0', 0.44]]) {
      const x = from + width, pts = [[x, -0.48 * S]];
      for (let i = 0; i < 3; i++) pts.push([x - width * len * (0.76 - i * 0.12), (-0.28 + i * 0.19) * S], [x - width * 0.18, (-0.18 + i * 0.19) * S]);
      pts.push([x, 0.30 * S]);
      poly(ctx, color, pts);
    }
  } else if (id === 'gold') {
    const shimmer = (Math.sin(time * 2.6) * 0.5 + 0.5) * width;
    const g = ctx.createLinearGradient(from + shimmer - 0.9 * S, -0.6 * S, from + shimmer + 0.9 * S, 0.3 * S);
    g.addColorStop(0, '#ffffff00'); g.addColorStop(0.5, '#ffffff99'); g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g; ctx.fillRect(from, -0.7 * S, width, 1.1 * S);
  }
}

export function drawWheel(ctx, id, r, spin, tires = 0) {
  id = known(WHEELS, id);
  ctx.save(); ctx.rotate(spin);
  const rim = { stock: '#e2e8f0', offroad: '#94a3b8', chrome: '#f8fafc', neon: '#0f172a', spiked: '#dc2626', gold: '#ffd43b' }[id];
  if (id === 'neon') dot(ctx, 0, 0, r * 1.32, '#22d3ee44');
  const knobs = (id === 'offroad' ? 14 : 10) + Math.floor(tires / 2);
  const depth = id === 'offroad' ? 1.19 : 1.08 + tires * 0.01;
  for (let k = 0; k < knobs; k++) {
    ctx.rotate((Math.PI * 2) / knobs);
    if (id === 'spiked') poly(ctx, '#f1f5f9', [[-r * 0.13, -r * 0.92], [0, -r * 1.34], [r * 0.13, -r * 0.92]], OUTLINE, r * 0.055);
    else box(ctx, '#1b202b', -r * 0.13, -r * depth, r * 0.26, r * 0.22, r * 0.06);
  }
  dot(ctx, 0, 0, r, '#232936');
  ring(ctx, 0, 0, r, OUTLINE, r * 0.09);
  if (tires >= 2) ring(ctx, 0, 0, r * 0.78, tires >= 8 ? '#ffd43b' : tires >= 5 ? '#38bdf8' : '#64748b', r * 0.08);
  if (tires >= 5) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      dot(ctx, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, r * 0.06, tires >= 8 ? '#fff3b0' : '#f8fafc');
    }
  }
  dot(ctx, 0, 0, r * 0.60, rim);
  ring(ctx, 0, 0, r * 0.60, OUTLINE, r * 0.065);
  if (id === 'neon') ring(ctx, 0, 0, r * 0.54, '#22d3ee', r * 0.12);
  if (id === 'gold') ring(ctx, 0, 0, r * 0.54, '#fff3b0bb', r * 0.08);
  const spokes = id === 'chrome' ? 10 : id === 'gold' ? 8 : 5;
  for (let k = 0; k < spokes; k++) {
    ctx.rotate((Math.PI * 2) / spokes);
    box(ctx, id === 'neon' ? '#22d3ee' : id === 'gold' ? '#92400e' : '#475569', -r * (spokes > 6 ? 0.042 : 0.08), -r * 0.56, r * (spokes > 6 ? 0.084 : 0.16), r * 0.50, r * 0.04);
  }
  dot(ctx, 0, 0, r * 0.21, id === 'gold' ? '#fef08a' : id === 'neon' ? '#22d3ee' : '#334155');
  dot(ctx, -r * 0.06, -r * 0.06, r * 0.08, '#ffffffcc');
  ctx.restore();
}

export function drawEngine(ctx, id, S, tune = 0) {
  id = known(ENGINES, id);
  const ol = Math.max(1, 0.038 * S);
  if (id === 'stock') {
    box(ctx, '#64748b', -0.28 * S, -0.26 * S, 0.56 * S, 0.26 * S, 0.07 * S, OUTLINE, ol);
    for (let i = 0; i < 3; i++) box(ctx, '#334155', (-0.20 + i * 0.16) * S, -0.35 * S, 0.09 * S, 0.11 * S, 0.03 * S, OUTLINE, ol * 0.7);
  } else if (id === 'sport') {
    box(ctx, '#64748b', -0.30 * S, -0.22 * S, 0.60 * S, 0.22 * S, 0.06 * S, OUTLINE, ol);
    box(ctx, '#ef4444', -0.28 * S, -0.46 * S, 0.56 * S, 0.26 * S, 0.10 * S, OUTLINE, ol);
    for (let i = 0; i < 4; i++) box(ctx, '#fecaca', (-0.19 + i * 0.11) * S, -0.41 * S, 0.05 * S, 0.15 * S, 0.02 * S);
  } else if (id === 'turbo') {
    box(ctx, '#475569', -0.34 * S, -0.32 * S, 0.54 * S, 0.32 * S, 0.07 * S, OUTLINE, ol);
    box(ctx, '#cbd5e1', -0.22 * S, -0.58 * S, 0.44 * S, 0.14 * S, 0.07 * S, OUTLINE, ol);
    dot(ctx, 0.22 * S, -0.35 * S, 0.25 * S, '#e2e8f0'); ring(ctx, 0.22 * S, -0.35 * S, 0.25 * S, OUTLINE, ol);
    dot(ctx, 0.22 * S, -0.35 * S, 0.13 * S, '#2563eb'); dot(ctx, 0.18 * S, -0.39 * S, 0.045 * S, '#fff');
  } else if (id === 'v8') {
    box(ctx, '#334155', -0.38 * S, -0.24 * S, 0.76 * S, 0.24 * S, 0.06 * S, OUTLINE, ol);
    for (let i = 0; i < 4; i++) box(ctx, '#f8fafc', (-0.33 + i * 0.18) * S, -0.47 * S, 0.11 * S, 0.26 * S, 0.04 * S, OUTLINE, ol * 0.7);
    box(ctx, '#f8fafc', -0.26 * S, -0.68 * S, 0.52 * S, 0.23 * S, 0.07 * S, OUTLINE, ol);
    box(ctx, '#ef4444', -0.15 * S, -0.86 * S, 0.42 * S, 0.20 * S, 0.08 * S, OUTLINE, ol);
    box(ctx, '#1e293b', 0.19 * S, -0.82 * S, 0.09 * S, 0.12 * S, 0.03 * S);
  } else if (id === 'ev') {
    box(ctx, '#0d9488', -0.38 * S, -0.43 * S, 0.76 * S, 0.43 * S, 0.11 * S, OUTLINE, ol);
    box(ctx, '#5eead4', -0.30 * S, -0.36 * S, 0.60 * S, 0.09 * S, 0.04 * S);
    poly(ctx, '#fde047', [[0.03 * S, -0.35 * S], [-0.14 * S, -0.14 * S], [-0.01 * S, -0.15 * S], [-0.06 * S, -0.02 * S], [0.14 * S, -0.22 * S], [0.01 * S, -0.21 * S]], OUTLINE, ol * 0.6);
  }
  for (let i = 0; i < Math.floor(tune / 2); i++) dot(ctx, (-0.24 + i * 0.16) * S, -0.05 * S, 0.055 * S, tune >= 8 ? '#38bdf8' : '#ffd43b');
}

export function drawMod(ctx, slot, id, S, time = 0, gas = false, carColor = '#3b82f6') {
  if (!id || id === 'none') return;
  const ol = Math.max(1, 0.045 * S);
  if (slot === 'spoiler') {
    if (id === 'lip') {
      poly(ctx, carColor, [[-0.22 * S, 0], [-0.40 * S, -0.26 * S], [0.14 * S, -0.19 * S], [0.10 * S, 0]], OUTLINE, ol);
      box(ctx, '#ffffff44', -0.34 * S, -0.24 * S, 0.36 * S, 0.06 * S, 0.02 * S);
    } else if (id === 'gt') {
      box(ctx, '#1e293b', -0.09 * S, -0.72 * S, 0.12 * S, 0.74 * S, 0.03 * S, OUTLINE, ol);
      box(ctx, '#1e293b', 0.12 * S, -0.72 * S, 0.12 * S, 0.74 * S, 0.03 * S, OUTLINE, ol);
      poly(ctx, carColor, [[-0.54 * S, -0.82 * S], [0.36 * S, -0.66 * S], [0.36 * S, -0.52 * S], [-0.54 * S, -0.66 * S]], OUTLINE, ol);
      box(ctx, '#ffd43b', -0.58 * S, -0.90 * S, 0.15 * S, 0.39 * S, 0.06 * S, OUTLINE, ol);
    } else if (id === 'rocket') {
      box(ctx, '#334155', -0.13 * S, -0.68 * S, 0.26 * S, 0.70 * S, 0.06 * S, OUTLINE, ol);
      poly(ctx, '#ef4444', [[-0.60 * S, -0.86 * S], [0.38 * S, -0.64 * S], [0.30 * S, -0.46 * S], [-0.60 * S, -0.64 * S]], OUTLINE, ol);
      box(ctx, '#64748b', -0.60 * S, -0.62 * S, 0.64 * S, 0.24 * S, 0.09 * S, OUTLINE, ol);
      box(ctx, '#0f172a', -0.66 * S, -0.59 * S, 0.13 * S, 0.19 * S, 0.04 * S);
      const pulse = gas ? 1.0 + Math.sin(time * 30) * 0.25 : 0.45 + Math.sin(time * 10) * 0.1;
      poly(ctx, '#38bdf8', [[-0.64 * S, -0.59 * S], [(-0.64 - 0.72 * pulse) * S, -0.50 * S], [-0.64 * S, -0.41 * S]]);
      poly(ctx, '#ffffff', [[-0.64 * S, -0.54 * S], [(-0.64 - 0.36 * pulse) * S, -0.50 * S], [-0.64 * S, -0.46 * S]]);
    }
  } else if (slot === 'bumper') {
    if (id === 'bull') {
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 0.22 * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-0.08 * S, 0.19 * S); ctx.lineTo(0.30 * S, 0.19 * S); ctx.lineTo(0.40 * S, -0.34 * S); ctx.stroke();
      ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 0.12 * S; ctx.stroke();
      box(ctx, '#cbd5e1', 0.16 * S, -0.15 * S, 0.24 * S, 0.09 * S, 0.04 * S, OUTLINE, ol * 0.7);
    } else if (id === 'plow') {
      poly(ctx, '#1e293b', [[-0.14 * S, 0.23 * S], [0.54 * S, 0.25 * S], [0.38 * S, 0.0], [-0.14 * S, 0.02 * S]], OUTLINE, ol);
      box(ctx, '#ffd43b', 0.06 * S, 0.14 * S, 0.38 * S, 0.07 * S, 0.03 * S);
      ring(ctx, 0.44 * S, 0.08 * S, 0.075 * S, '#ff5252', 0.04 * S);
    } else if (id === 'ram') {
      poly(ctx, '#475569', [[-0.08 * S, 0.27 * S], [0.54 * S, 0.19 * S], [0.36 * S, -0.36 * S], [-0.08 * S, -0.22 * S]], OUTLINE, ol);
      for (let i = 0; i < 3; i++) {
        const sy = (-0.19 + i * 0.18) * S;
        poly(ctx, '#f8fafc', [[0.35 * S, sy - 0.07 * S], [0.68 * S, sy], [0.35 * S, sy + 0.07 * S]], OUTLINE, ol * 0.8);
      }
    }
  } else if (slot === 'roof') {
    if (id === 'scoop') {
      poly(ctx, carColor, [[-0.40 * S, 0.05 * S], [-0.16 * S, -0.29 * S], [0.30 * S, -0.27 * S], [0.38 * S, 0.05 * S]], OUTLINE, ol);
      box(ctx, '#1e293b', 0.17 * S, -0.22 * S, 0.19 * S, 0.20 * S, 0.05 * S);
      box(ctx, '#ffffff44', -0.26 * S, -0.24 * S, 0.36 * S, 0.06 * S, 0.02 * S);
    } else if (id === 'lights') {
      box(ctx, '#1e293b', -0.30 * S, -0.06 * S, 0.60 * S, 0.10 * S, 0.04 * S, OUTLINE, ol * 0.7);
      for (let i = 0; i < 3; i++) {
        const lx = (-0.19 + i * 0.19) * S;
        dot(ctx, lx, -0.16 * S, 0.12 * S, '#fef08a');
        ring(ctx, lx, -0.16 * S, 0.12 * S, OUTLINE, ol * 0.75);
      }
      const b = ctx.createLinearGradient(0.1 * S, -0.16 * S, 2.4 * S, -0.16 * S);
      b.addColorStop(0, '#fef08a66'); b.addColorStop(1, '#fef08a00');
      poly(ctx, b, [[0.2 * S, -0.28 * S], [2.4 * S, -0.82 * S], [2.4 * S, 0.68 * S], [0.2 * S, -0.04 * S]]);
    } else if (id === 'rack') {
      box(ctx, '#334155', -0.54 * S, -0.06 * S, 1.08 * S, 0.11 * S, 0.04 * S, OUTLINE, ol);
      box(ctx, '#d97706', -0.46 * S, -0.36 * S, 0.44 * S, 0.30 * S, 0.06 * S, OUTLINE, ol);
      box(ctx, '#fef08a', -0.35 * S, -0.36 * S, 0.08 * S, 0.30 * S);
      dot(ctx, 0.25 * S, -0.22 * S, 0.21 * S, '#1e293b');
      dot(ctx, 0.25 * S, -0.22 * S, 0.10 * S, '#e2e8f0');
    } else if (id === 'beacon') {
      const redOn = Math.floor(time * 8) % 2 === 0;
      box(ctx, '#334155', -0.36 * S, -0.06 * S, 0.72 * S, 0.10 * S, 0.04 * S, OUTLINE, ol);
      box(ctx, redOn ? '#ff3b30' : '#7f1d1d', -0.32 * S, -0.30 * S, 0.28 * S, 0.24 * S, 0.08 * S, OUTLINE, ol);
      box(ctx, !redOn ? '#38bdf8' : '#1e3a8a', 0.04 * S, -0.30 * S, 0.28 * S, 0.24 * S, 0.08 * S, OUTLINE, ol);
      if (redOn) dot(ctx, -0.18 * S, -0.19 * S, 0.48 * S, '#ff3b3048');
      else dot(ctx, 0.18 * S, -0.19 * S, 0.48 * S, '#38bdf848');
    }
  } else if (slot === 'boost') {
    if (id === 'dual') {
      for (let i = 0; i < 2; i++) {
        box(ctx, '#e2e8f0', -0.54 * S, (-0.06 + i * 0.15) * S, 0.58 * S, 0.12 * S, 0.06 * S, OUTLINE, ol * 0.8);
        box(ctx, '#0f172a', -0.58 * S, (-0.05 + i * 0.15) * S, 0.09 * S, 0.10 * S, 0.02 * S);
      }
      if (gas) {
        const fl = 0.28 + Math.sin(time * 32) * 0.12;
        poly(ctx, '#ff922b', [[-0.57 * S, -0.05 * S], [(-0.57 - fl) * S, 0.0 * S], [-0.57 * S, 0.05 * S]]);
        poly(ctx, '#ff922b', [[-0.57 * S, 0.10 * S], [(-0.57 - fl) * S, 0.15 * S], [-0.57 * S, 0.20 * S]]);
      }
    } else if (id === 'turbo_stack') {
      box(ctx, '#e2e8f0', -0.25 * S, -1.00 * S, 0.16 * S, 1.00 * S, 0.05 * S, OUTLINE, ol);
      box(ctx, '#94a3b8', -0.30 * S, -1.04 * S, 0.26 * S, 0.09 * S, 0.04 * S, OUTLINE, ol * 0.7);
      if (gas || Math.sin(time * 10) > 0.3) {
        const fh = (gas ? 0.60 : 0.24) + Math.sin(time * 26) * 0.12;
        poly(ctx, '#ff5d00', [[-0.25 * S, -1.02 * S], [-0.17 * S, (-1.04 - fh) * S], [-0.09 * S, -1.02 * S]]);
        poly(ctx, '#ffe066', [[-0.22 * S, -1.02 * S], [-0.17 * S, (-1.04 - fh * 0.56) * S], [-0.12 * S, -1.02 * S]]);
      }
    } else if (id === 'nitro') {
      box(ctx, '#0284c7', -0.46 * S, -0.48 * S, 0.30 * S, 0.58 * S, 0.11 * S, OUTLINE, ol);
      box(ctx, '#7dd3fc', -0.40 * S, -0.38 * S, 0.09 * S, 0.40 * S, 0.04 * S);
      box(ctx, '#facc15', -0.37 * S, -0.56 * S, 0.13 * S, 0.11 * S, 0.04 * S, OUTLINE, ol * 0.7);
      box(ctx, '#334155', -0.64 * S, 0.0, 0.52 * S, 0.17 * S, 0.06 * S, OUTLINE, ol * 0.8);
      if (gas) {
        const fl = 0.72 + Math.sin(time * 36) * 0.24;
        poly(ctx, '#06b6d4', [[-0.64 * S, -0.02 * S], [(-0.64 - fl) * S, 0.08 * S], [-0.64 * S, 0.19 * S]]);
        poly(ctx, '#ffffff', [[-0.64 * S, 0.02 * S], [(-0.64 - fl * 0.55) * S, 0.08 * S], [-0.64 * S, 0.15 * S]]);
      }
    }
  }
}

function bodyPath(ctx, id, S, half) {
  const L = -half - 0.35, R = half + 0.35;
  const shape = {
    buggy:   [[L, -0.32], [-0.08, -0.40], [R - 0.40, -0.36], [R, -0.09], [R, 0.23], [L, 0.23]],
    scoot:   [[L, -0.20], [R - 0.55, -0.20], [R - 0.26, -0.54], [R, -0.04], [R - 0.10, 0.21], [L, 0.21]],
    pickup:  [[L, -0.58], [-0.62, -0.58], [-0.62, -0.36], [0.56, -0.40], [R, -0.28], [R, 0.26], [L, 0.26]],
    jeep:    [[L, -0.48], [-0.60, -0.48], [-0.50, -0.34], [0.45, -0.34], [0.55, -0.50], [R, -0.44], [R, 0.26], [L, 0.26]],
    monster: [[L, -0.52], [-0.60, -0.66], [0.56, -0.58], [R, -0.34], [R, 0.16], [R - 0.30, 0.30], [L + 0.30, 0.30], [L, 0.16]],
    rally:   [[L, -0.46], [-0.60, -0.54], [0.45, -0.42], [R, -0.06], [R, 0.23], [L, 0.23]],
  }[id] || [[L, -0.35], [R, -0.35], [R, 0.22], [L, 0.22]];
  ctx.beginPath();
  shape.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)));
  ctx.closePath();
}

export function drawCarShadow(ctx, sx, gy, S, heightAboveGround, widthMetres = 2.6) {
  const factor = Math.max(0.28, 1 - Math.max(0, heightAboveGround) * 0.16);
  ctx.save();
  ctx.globalAlpha = 0.32 * factor;
  ctx.fillStyle = '#0b1120';
  ctx.beginPath();
  ctx.ellipse(sx, gy + 0.12 * S, widthMetres * 0.64 * S * factor, 0.22 * S * factor, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCar(ctx, car, S) {
  const { x, y, a, stats, comp = [0, 0], spin = 0, look = {}, time = 0, gas = false, brake = false, night = false } = car;
  const paint = known(PAINTS, look.paint), engine = known(ENGINES, look.engine), wheels = known(WHEELS, look.wheels);
  const colorChoice = COLORS.find((c) => c.id === look.color);
  const mods = look.mods || {};
  const lvl = (k) => Math.max(0, Math.min(8, Math.floor(Number(look.parts?.[k]) || 0)));
  const color = paint === 'gold' ? '#f5b700' : (colorChoice?.hex || stats.color);
  const half = stats.base / 2, id = stats.id;
  const an = anchors(id, half);
  const ol = Math.max(1.2, 0.06 * S);

  ctx.save(); ctx.translate(x, y); ctx.rotate(-a);

  // Fuel tank upgrade strapped to tail
  const tLvl = lvl('tank');
  if (tLvl > 0) {
    const n = tLvl >= 5 ? 2 : 1, h = 0.34 + tLvl * 0.05;
    for (let i = 0; i < n; i++) {
      const tx = an.tank[0] - 0.34 - i * 0.32;
      box(ctx, tLvl >= 7 ? '#f59e0b' : '#ef4444', tx * S, (an.tank[1] - h) * S, 0.28 * S, h * S, 0.07 * S, OUTLINE, ol * 0.8);
      box(ctx, '#7f1d1d', (tx + 0.06) * S, (an.tank[1] - h - 0.09) * S, 0.16 * S, 0.10 * S, 0.03 * S, OUTLINE, ol * 0.6);
      box(ctx, '#ffffff66', (tx + 0.05) * S, (an.tank[1] - h + 0.08) * S, 0.06 * S, (h - 0.16) * S, 0.03 * S);
    }
  }

  // Attached Exhaust / Boost Kit
  if (mods.boost && mods.boost !== 'none') {
    ctx.save(); ctx.translate(an.exhaust[0] * S, an.exhaust[1] * S);
    drawMod(ctx, 'boost', mods.boost, S, time, gas, color);
    ctx.restore();
  } else if (engine !== 'ev') {
    const pipes = engine === 'turbo' || engine === 'v8' ? 2 : 1;
    for (let i = 0; i < pipes; i++) {
      box(ctx, engine === 'stock' ? '#94a3b8' : '#e2e8f0', (an.exhaust[0] - 0.30) * S, (an.exhaust[1] - 0.03 + i * 0.14) * S, 0.42 * S, 0.12 * S, 0.05 * S, OUTLINE, ol * 0.8);
    }
    if ((lvl('motor') >= 3 && gas) || (lvl('motor') >= 5 && Math.sin(time * 22) > 0.2)) {
      const fl = 0.26 + lvl('motor') * 0.06 + Math.sin(time * 34) * 0.10;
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

  // Driver torso + joyful face + fluttering scarf
  const [dx, dy] = an.driver;
  const wave = Math.sin(time * (gas ? 20 : 11)) * 0.09;
  poly(ctx, '#ef4444', [[(dx - 0.16) * S, (dy + 0.22) * S], [(dx - 0.62) * S, (dy + 0.15 + wave) * S], [(dx - 0.52) * S, (dy + 0.36 + wave) * S]], OUTLINE, ol * 0.6);
  box(ctx, '#334155', (dx - 0.24) * S, (dy + 0.18) * S, 0.46 * S, 0.52 * S, 0.17 * S, OUTLINE, ol * 0.9);
  dot(ctx, dx * S, dy * S, 0.27 * S, '#ffd8b0');
  ring(ctx, dx * S, dy * S, 0.27 * S, OUTLINE, ol * 0.85);
  dot(ctx, (dx + 0.10) * S, (dy - 0.03) * S, 0.048 * S, OUTLINE);
  dot(ctx, (dx + 0.11) * S, (dy - 0.05) * S, 0.02 * S, '#fff');
  dot(ctx, (dx + 0.15) * S, (dy + 0.07) * S, 0.06 * S, '#fb718566');
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 0.032 * S; ctx.beginPath();
  ctx.arc((dx + 0.07) * S, (dy + 0.06) * S, 0.085 * S, 0.2, 1.35); ctx.stroke();
  hat(ctx, known(HATS, look.hat), dx * S, dy * S, 0.27 * S);

  // Roll bars / cabins
  const bar = (pts, col = '#1e293b', lw = 0.10) => {
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = (lw + 0.06) * S; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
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
      for (let i = 0; i < 3; i++) { dot(ctx, (-0.54 + i * 0.28) * S, -1.37 * S, 0.095 * S, '#fef08a'); ring(ctx, (-0.54 + i * 0.28) * S, -1.37 * S, 0.095 * S, OUTLINE, ol * 0.6); }
    }
  }
  if (id === 'rally') {
    if (!mods.spoiler || mods.spoiler === 'none') {
      box(ctx, color, (-half - 0.56) * S, -0.90 * S, 0.66 * S, 0.16 * S, 0.06 * S, OUTLINE, ol);
      box(ctx, '#1e293b', (-half - 0.26) * S, -0.75 * S, 0.12 * S, 0.36 * S, 0.03 * S, OUTLINE, ol * 0.6);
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

  // Car Body with glossy gradient, paint clip, wheel arches & comic outline
  const bGrad = ctx.createLinearGradient(0, -0.68 * S, 0, 0.30 * S);
  bGrad.addColorStop(0, shadeHex(color, 36));
  bGrad.addColorStop(0.55, color);
  bGrad.addColorStop(1, shadeHex(color, -42));
  ctx.fillStyle = bGrad; bodyPath(ctx, id, S, half); ctx.fill();

  ctx.save(); bodyPath(ctx, id, S, half); ctx.clip();
  paintJob(ctx, paint, S, half, time);
  box(ctx, '#ffffff44', (-half - 0.35) * S, -0.54 * S, (half * 2 + 0.7) * S, 0.22 * S);
  box(ctx, '#00000028', (-half - 0.35) * S, 0.10 * S, (half * 2 + 0.7) * S, 0.24 * S);
  // Subtle wheel well arches
  for (const wx of [-half, half]) dot(ctx, wx * S, 0.25 * S, stats.wheel * 0.85 * S, '#00000033');
  ctx.restore();

  ctx.strokeStyle = OUTLINE; ctx.lineWidth = ol; ctx.lineJoin = 'round';
  bodyPath(ctx, id, S, half); ctx.stroke();

  if (id === 'scoot') bar([[0.30, -0.18], [0.46, -0.76]], '#475569', 0.08);
  if (id === 'buggy' || id === 'scoot' || id === 'monster' || id === 'rally') {
    poly(ctx, '#7dd3fcdd', [[0.14 * S, -0.42 * S], [0.30 * S, -0.74 * S], [0.48 * S, -0.42 * S]], OUTLINE, ol * 0.75);
    poly(ctx, '#ffffffaa', [[0.20 * S, -0.46 * S], [0.29 * S, -0.66 * S], [0.34 * S, -0.46 * S]]);
  }
  if (id === 'rally') {
    dot(ctx, -0.94 * S, -0.14 * S, 0.25 * S, '#fff');
    ring(ctx, -0.94 * S, -0.14 * S, 0.25 * S, OUTLINE, ol * 0.75);
    ctx.fillStyle = OUTLINE; ctx.textAlign = 'center'; ctx.font = `900 ${0.31 * S}px system-ui,sans-serif`; ctx.fillText('7', -0.94 * S, -0.04 * S);
  }

  // Headlight + night cone
  const hx = (half + 0.27) * S, hy = -0.08 * S;
  if (night) {
    const beam = ctx.createLinearGradient(hx, hy, hx + 3.4 * S, hy);
    beam.addColorStop(0, '#fef08a5a'); beam.addColorStop(1, '#fef08a00');
    poly(ctx, beam, [[hx, hy - 0.08 * S], [hx + 3.4 * S, hy - 0.95 * S], [hx + 3.4 * S, hy + 0.95 * S], [hx, hy + 0.08 * S]]);
  }
  dot(ctx, hx, hy, 0.12 * S, '#fef08a');
  ring(ctx, hx, hy, 0.12 * S, OUTLINE, ol * 0.65);

  // Taillight with brake glow!
  const tx = (-half - 0.36) * S, ty = -0.22 * S;
  if (brake) dot(ctx, tx, ty + 0.10 * S, 0.32 * S, '#ff3b3066');
  box(ctx, brake ? '#ff6b6b' : '#ff3b30', tx, ty, 0.12 * S, 0.21 * S, 0.04 * S, OUTLINE, ol * 0.65);

  // Front Bumper Mod
  if (mods.bumper && mods.bumper !== 'none') {
    ctx.save(); ctx.translate(an.bumper[0] * S, an.bumper[1] * S);
    drawMod(ctx, 'bumper', mods.bumper, S, time, gas, color);
    ctx.restore();
  }

  // Engine
  ctx.save(); ctx.translate(an.engine[0] * S, an.engine[1] * S);
  drawEngine(ctx, engine, S, lvl('motor'));
  ctx.restore();

  // Wheels & Coilover Suspension
  [-half, half].forEach((wx, i) => {
    const r = stats.wheel * S, wy = (DROP - (comp[i] || 0)) * S, top = -0.08 * S;
    ctx.save(); ctx.translate(wx * S, 0);
    const sLvl = lvl('susp');
    const coilColor = sLvl >= 7 ? '#ffd43b' : sLvl >= 4 ? '#ef4444' : sLvl >= 2 ? '#38bdf8' : '#94a3b8';
    ctx.strokeStyle = '#334155'; ctx.lineWidth = (0.065 + sLvl * 0.005) * S;
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(0, wy); ctx.stroke();
    if (sLvl >= 4) box(ctx, coilColor, 0.15 * S, top + 0.05 * S, 0.11 * S, 0.27 * S, 0.04 * S, OUTLINE, ol * 0.6);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = (0.12 + sLvl * 0.01) * S; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, top);
    for (let k = 1; k <= 6; k++) ctx.lineTo((k % 2 ? 0.17 : -0.17) * S, top + ((wy - top) * k) / 7);
    ctx.lineTo(0, wy); ctx.stroke();
    ctx.strokeStyle = coilColor; ctx.lineWidth = (0.07 + sLvl * 0.009) * S; ctx.stroke();
    ctx.translate(0, wy);
    drawWheel(ctx, wheels, r, spin, lvl('tires'));
    ctx.restore();
  });

  ctx.restore();
}

export function drawRoadPreview(ctx, index, W, H) {
  const t = makeTrack(index);
  const S = W / 18;
  const camX = 12;
  const sx = (x) => (x - camX) * S;
  const sy = (y) => H * 0.68 - (y - t.height(camX + 9)) * S * 0.9;
  scenery(ctx, t, { W, H, S, camX, sx, sy }, index * 0.7);
  ground(ctx, t, { W, H, S, camX, sx, sy });
}
