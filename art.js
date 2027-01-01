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
  ctx.fillStyle = '#0000002e'; ctx.beginPath(); ctx.ellipse(x + 0.25 * S, y - 0.08 * S, h * 0.38, 0.14 * S, 0, 0, Math.PI * 2); ctx.fill();
  const leaf = (lx, ly, r) => {
    const g = ctx.createRadialGradient(lx - r * 0.4, ly - r * 0.45, r * 0.05, lx, ly, r);
    g.addColorStop(0, '#b4ee7a'); g.addColorStop(0.45, '#3fae4a'); g.addColorStop(1, '#14572a');
    dot(ctx, lx, ly, r, g);
  };
  if (kind === 'tree') {
    trunk();
    for (const [lx, ly, r] of [[-0.25, -0.62, 0.27], [0.25, -0.62, 0.27], [0, -0.8, 0.36], [-0.16, -0.82, 0.24], [0.16, -0.74, 0.25], [0, -0.62, 0.24]]) leaf(x + lx * h, y + ly * h, r * h);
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
      const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, '#48a566'); g.addColorStop(0.5, '#24704a'); g.addColorStop(1, '#0e3a28');
      poly(ctx, g, [[x - w, top + h * 0.34], [x, top], [x + w, top + h * 0.34], [x + w * 0.4, top + h * 0.31], [x, top + h * 0.36], [x - w * 0.4, top + h * 0.31]]);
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
      for (const [cx, cy, cr] of [[-0.9, 0.16, 0.6], [0.92, 0.18, 0.62], [-0.35, -0.08, 0.72], [0.38, 0.02, 0.76]]) {
        const px = x + cx * S * sc, py = y + cy * S * sc, r = cr * S * sc;
        const puff = ctx.createRadialGradient(px, py - r * 0.35, r * 0.1, px, py, r);
        puff.addColorStop(0, '#ffffff'); puff.addColorStop(0.7, '#f1f8ffee'); puff.addColorStop(1, '#cfe2f800');
        dot(ctx, px, py, r, puff);
      }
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
    const top = H * base - amp * S, haze = speed < 0.2 ? 55 : 20;
    const fill = ctx.createLinearGradient(0, top, 0, top + H * 0.4);
    fill.addColorStop(0, shadeHex(color, haze)); fill.addColorStop(0.35, color); fill.addColorStop(1, shadeHex(color, -55));
    poly(ctx, fill, pts);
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
  line('#0000002a', 0.34, 0.74);
  line('#00000040', 0.22, 0.58);
  line(shadeHex(t.ground, -70), 0.62, 0.22);
  line(shadeHex(t.ground, -30), 0.40, 0.18);
  line(t.ground, 0.26, 0.09);
  line(th.edge, 0.11, 0.01);
  line('#ffffff50', 0.035, -0.04);
  if (t.index === 6) line('#facc15', 0.08, 0.22, [0.9, 0.7]);
  else line('#00000026', 0.05, 0.22, [0.5, 0.6]);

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
  dot(ctx, x, y, 0.56 * S, '#ffe06628');
  ctx.save(); ctx.translate(x, y); ctx.scale(w, 1);
  const face = (r, stops, flip = 1) => {
    const g = ctx.createLinearGradient(-r * flip, -r * flip, r * flip, r * flip);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  };
  dot(ctx, 0.08 * S, 0, 0.40 * S, '#8a5200');
  dot(ctx, 0, 0, 0.40 * S, face(0.4 * S, ['#fff6b0', '#fbbf24', '#b45309', '#fcd34d']));
  dot(ctx, 0, 0, 0.29 * S, face(0.29 * S, ['#fff6b0', '#fbbf24', '#b45309'], -1));
  ctx.fillStyle = '#fff3a8'; ctx.textAlign = 'center'; ctx.font = `900 ${0.36 * S}px system-ui,sans-serif`;
  ctx.fillText('★', 0, 0.12 * S);
  ctx.fillStyle = '#ffffffcc'; ctx.beginPath(); ctx.ellipse(-0.15 * S, -0.2 * S, 0.11 * S, 0.055 * S, -0.75, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function fuelCan(ctx, x, y, S, time) {
  y += Math.sin(time * 3.4) * 0.14 * S;
  // jerrycan
  dot(ctx, x, y + 0.48 * S, 0.9 * S, '#ff6b6b26');
  const ol = Math.max(1, 0.035 * S);
  const red = ctx.createLinearGradient(x - 0.45 * S, y, x + 0.45 * S, y + S);
  ['#ff8f82', '#e0301f', '#b3190c', '#6d0d05'].forEach((c, n) => red.addColorStop(n / 3, c));
  const silver = ctx.createLinearGradient(0, y - 0.3 * S, 0, y);
  silver.addColorStop(0, '#ffffff'); silver.addColorStop(1, '#6b7688');
  box(ctx, '#8f150a', x - 0.34 * S, y - 0.2 * S, 0.5 * S, 0.3 * S, 0.1 * S, INK, ol);
  box(ctx, '#3b0703', x - 0.25 * S, y - 0.11 * S, 0.32 * S, 0.1 * S, 0.05 * S);
  box(ctx, silver, x + 0.2 * S, y - 0.24 * S, 0.2 * S, 0.3 * S, 0.06 * S, INK, ol);
  box(ctx, red, x - 0.45 * S, y, 0.9 * S, 1.0 * S, 0.17 * S, INK, ol);
  ctx.lineCap = 'round';
  for (const [color, dy] of [['#6d0d05', 0], ['#ff9d90', 0.05]]) {
    ctx.strokeStyle = color; ctx.lineWidth = 0.055 * S; ctx.beginPath();
    ctx.moveTo(x - 0.28 * S, y + (0.2 + dy) * S); ctx.lineTo(x + 0.28 * S, y + (0.8 + dy) * S);
    ctx.moveTo(x + 0.28 * S, y + (0.2 + dy) * S); ctx.lineTo(x - 0.28 * S, y + (0.8 + dy) * S); ctx.stroke();
  }
  box(ctx, '#ffffff4d', x - 0.37 * S, y + 0.08 * S, 0.09 * S, 0.82 * S, 0.045 * S);
}

// ---------- shading helpers ----------
const INK = '#1a2030';
const lin = (ctx, x0, y0, x1, y1, stops) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
};
// A lit sphere / dome: light comes from the top left.
const orb = (ctx, x, y, r, light, mid, dark) => {
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.06, x, y, Math.max(0.2, r));
  g.addColorStop(0, light); g.addColorStop(0.55, mid); g.addColorStop(1, dark);
  return g;
};
const chrome = (ctx, y0, y1) => lin(ctx, 0, y0, 0, y1, ['#ffffff', '#c3ccd8', '#6b7688', '#aeb8c6', '#4a5364']);
const paintFill = (ctx, color, y0, y1) => lin(ctx, 0, y0, 0, y1, [shadeHex(color, 95), shadeHex(color, 30), color, shadeHex(color, -30), shadeHex(color, -80)]);
// Path builder: [x, y] is a straight line, [cx, cy, x, y] a curve. Units are metres.
const trace = (ctx, S, pts) => {
  ctx.beginPath(); ctx.moveTo(pts[0][0] * S, pts[0][1] * S);
  for (const p of pts.slice(1)) {
    if (p.length === 4) ctx.quadraticCurveTo(p[0] * S, p[1] * S, p[2] * S, p[3] * S);
    else ctx.lineTo(p[0] * S, p[1] * S);
  }
  ctx.closePath();
};
const shape = (ctx, S, pts, fill, edge = INK, lw = 0.035) => {
  trace(ctx, S, pts); ctx.fillStyle = fill; ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(0.8, lw * S); ctx.lineJoin = 'round'; ctx.stroke(); }
};
// A round tube (frame, roll cage, limb) with a highlight along its top.
const tube = (ctx, S, pts, color, w, shine = true) => {
  const path = (dy) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S + dy) : ctx.moveTo(x * S, y * S + dy))); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = (w + 0.035) * S; path(0); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = w * S; path(0); ctx.stroke();
  if (shine) { ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = w * 0.28 * S; path(-w * 0.22 * S); ctx.stroke(); }
};

// ---------- wheels ----------
const RIMS = {
  stock: ['#ffffff', '#b9c2cf', '#596273'], offroad: ['#d7dde6', '#7c8798', '#333b49'],
  chrome: ['#ffffff', '#dbe6f2', '#5f7691'], neon: ['#3b4660', '#161c2c', '#05070d'],
  spiked: ['#ff9b93', '#c92a2a', '#5f0f12'], gold: ['#fff7c2', '#f2b90c', '#7a4d00'],
};
export function drawWheel(ctx, id, r, spin, tires = 0, kind = 'car') {
  id = known(WHEELS, id);
  const [hi, mid, lo] = RIMS[id];
  const thin = kind === 'bicycle', slim = thin || kind === 'moto';
  const rimR = r * (thin ? 0.82 : slim ? 0.68 : 0.6);
  if (id === 'neon') { ctx.globalAlpha = 0.28; dot(ctx, 0, 0, r * 1.24, '#22d3ee'); ctx.globalAlpha = 1; }
  ctx.save(); ctx.rotate(spin);
  const knobs = thin ? 0 : (id === 'offroad' ? 18 : 16) + Math.floor(tires / 2);
  const depth = id === 'offroad' ? 1.13 : 1.04 + tires * 0.007;
  for (let k = 0; k < knobs; k++) {
    ctx.rotate((Math.PI * 2) / knobs);
    if (id === 'spiked') poly(ctx, '#dbe2ea', [[-r * 0.09, -r * 0.93], [0, -r * 1.24], [r * 0.09, -r * 0.93]], INK, r * 0.035);
    else box(ctx, '#171a21', -r * 0.11, -r * depth, r * 0.22, r * 0.2, r * 0.07);
  }
  ctx.restore();
  // rubber: a rounded torus
  const rubber = ctx.createRadialGradient(0, 0, rimR, 0, 0, r);
  rubber.addColorStop(0, '#0b0d12'); rubber.addColorStop(0.5, '#3a404d'); rubber.addColorStop(0.82, '#222631'); rubber.addColorStop(1, '#0d0f14');
  dot(ctx, 0, 0, r, rubber);
  if (!thin) ring(ctx, 0, 0, r * 0.83, tires >= 8 ? '#ffd43b' : tires >= 5 ? '#38bdf8' : tires >= 2 ? '#e8edf4' : '#49505f', r * (tires >= 2 ? 0.045 : 0.028));
  // rim well and brake disc
  dot(ctx, 0, 0, rimR, orb(ctx, 0, 0, rimR, '#5b6475', '#252b38', '#0a0c12'));
  if (!thin) {
    dot(ctx, 0, 0, rimR * 0.66, orb(ctx, 0, 0, rimR * 0.66, '#cfd6df', '#7d8795', '#3b4250'));
    box(ctx, '#d9342b', -rimR * 0.74, -rimR * 0.3, rimR * 0.22, rimR * 0.6, rimR * 0.09);
  }
  ctx.save(); ctx.rotate(spin);
  const spokes = thin ? 12 : id === 'chrome' ? 12 : id === 'gold' ? 10 : id === 'offroad' ? 6 : 5;
  const w = thin ? 0.02 : spokes > 8 ? 0.06 : 0.14;
  for (let k = 0; k < spokes; k++) {
    ctx.rotate((Math.PI * 2) / spokes);
    if (thin) { ctx.strokeStyle = mid; ctx.lineWidth = Math.max(0.6, r * w); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.06, -rimR); ctx.stroke(); }
    else poly(ctx, lin(ctx, -r * w, 0, r * w, 0, [hi, mid, lo]), [[-rimR * w * 0.9, 0], [-rimR * w * 1.5, -rimR * 0.92], [rimR * w * 1.5, -rimR * 0.92], [rimR * w * 0.9, 0]], lo, r * 0.015);
  }
  ctx.restore();
  ring(ctx, 0, 0, rimR * 0.95, lin(ctx, -rimR, -rimR, rimR, rimR, [hi, mid, lo]), r * (thin ? 0.05 : 0.1));
  if (id === 'neon') ring(ctx, 0, 0, rimR * 0.95, '#22d3ee', r * 0.06);
  dot(ctx, 0, 0, r * (thin ? 0.1 : 0.19), orb(ctx, 0, 0, r * 0.19, hi, mid, lo));
  if (!thin) for (let k = 0; k < 5; k++) { const a = spin + (k / 5) * Math.PI * 2; dot(ctx, Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, r * 0.032, lo); }
  // gloss that stays put while the wheel turns
  ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff3d'; ctx.lineWidth = r * 0.07;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.9, Math.PI * 1.08, Math.PI * 1.46); ctx.stroke();
}

// ---------- engines ----------
export function drawEngine(ctx, id, S, tune = 0) {
  id = known(ENGINES, id);
  const metal = () => lin(ctx, -0.35 * S, -0.5 * S, 0.3 * S, 0, ['#f1f5f9', '#9aa6b6', '#495365']);
  const block = (x, y, w, h, fill, r = 0.05) => box(ctx, fill, x * S, y * S, w * S, h * S, r * S, INK, Math.max(0.8, 0.028 * S));
  const fins = (x, y, w, n) => { for (let i = 0; i < n; i++) block(x, y + i * 0.065, w, 0.04, metal(), 0.018); };
  const pulley = (x, y, r) => { dot(ctx, x * S, y * S, r * S, orb(ctx, x * S, y * S, r * S, '#e8edf3', '#6d7787', '#222834')); dot(ctx, x * S, y * S, r * 0.35 * S, '#1a2030'); };
  const pipe = (pts) => tube(ctx, S, pts, '#b9c3d0', 0.075);
  if (id === 'stock') {
    block(-0.3, -0.24, 0.6, 0.24, metal()); fins(-0.22, -0.43, 0.44, 3); pulley(0.26, -0.1, 0.09);
    block(-0.14, -0.5, 0.2, 0.08, '#2b3242', 0.03);
  } else if (id === 'sport') {
    block(-0.32, -0.22, 0.62, 0.22, metal());
    block(-0.3, -0.44, 0.58, 0.23, paintFill(ctx, '#d62828', -0.44 * S, -0.21 * S), 0.09);
    for (let i = 0; i < 4; i++) pipe([[-0.22 + i * 0.13, -0.44], [-0.18 + i * 0.13, -0.57], [0.3, -0.58]]);
    pulley(0.3, -0.1, 0.09);
  } else if (id === 'turbo') {
    block(-0.36, -0.28, 0.54, 0.28, metal()); fins(-0.3, -0.42, 0.4, 2);
    pipe([[-0.3, -0.42], [-0.24, -0.6], [0.06, -0.6], [0.2, -0.44]]);
    pulley(0.22, -0.32, 0.24);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; tube(ctx, S, [[0.22, -0.32], [0.22 + Math.cos(a) * 0.15, -0.32 + Math.sin(a) * 0.15]], '#60a5fa', 0.03, false); }
    dot(ctx, 0.22 * S, -0.32 * S, 0.06 * S, '#eef2f7');
  } else if (id === 'v8') {
    block(-0.4, -0.22, 0.8, 0.22, metal());
    for (const side of [-1, 1]) shape(ctx, S, [[side * 0.04, -0.2], [side * 0.14, -0.52], [side * 0.36, -0.46], [side * 0.3, -0.2]], paintFill(ctx, '#d62828', -0.52 * S, -0.2 * S));
    for (let i = 0; i < 4; i++) { pipe([[-0.34 + i * 0.07, -0.34], [-0.4 + i * 0.07, -0.06]]); }
    block(-0.18, -0.64, 0.36, 0.17, metal(), 0.06);
    block(-0.15, -0.79, 0.36, 0.16, chrome(ctx, -0.79 * S, -0.63 * S), 0.07); dot(ctx, 0.17 * S, -0.71 * S, 0.045 * S, '#151a26');
    pulley(0.4, -0.12, 0.09);
  } else if (id === 'ev') {
    block(-0.4, -0.42, 0.8, 0.42, lin(ctx, 0, -0.42 * S, 0, 0, ['#99f6e4', '#0d9488', '#064e47']), 0.12);
    for (let i = 0; i < 5; i++) box(ctx, '#00000033', (-0.3 + i * 0.13) * S, -0.4 * S, 0.035 * S, 0.38 * S, 0.015 * S);
    shape(ctx, S, [[0.04, -0.37], [-0.14, -0.17], [-0.01, -0.18], [-0.06, -0.04], [0.15, -0.25], [0.01, -0.23]], '#fde047', '#7a4d00', 0.02);
    tube(ctx, S, [[-0.28, -0.42], [-0.2, -0.54], [0.2, -0.54], [0.28, -0.42]], '#f97316', 0.06);
  }
  for (let i = 0; i < Math.floor(tune / 2); i++) dot(ctx, (-0.24 + i * 0.16) * S, -0.05 * S, 0.045 * S, tune >= 8 ? '#38bdf8' : '#ffd43b');
}

// ---------- the driver ----------
const SKIN = ['#ffe0c2', '#eeb58c', '#a96a48'];
function head(ctx, S, x, y, hatId, time, gas) {
  const r = 0.25 * S, px = x * S, py = y * S;
  const flap = Math.sin(time * (gas ? 18 : 9)) * 0.06;
  shape(ctx, S, [[x - 0.1, y + 0.24], [x - 0.34, y + 0.17 + flap, x - 0.66, y + 0.22 + flap], [x - 0.52, y + 0.31], [x - 0.64, y + 0.42 + flap], [x - 0.34, y + 0.35, x - 0.06, y + 0.34]],
    lin(ctx, (x - 0.6) * S, 0, x * S, 0, ['#ef4444', '#b91c1c']), '#7f1d1d', 0.02);
  tube(ctx, S, [[x - 0.03, y + 0.16], [x - 0.06, y + 0.3]], SKIN[1], 0.14, false);
  ctx.fillStyle = orb(ctx, px, py, r * 1.1, SKIN[0], SKIN[1], SKIN[2]);
  ctx.beginPath(); // profile: brow, nose, lips, chin
  ctx.arc(px, py, r, Math.PI * 0.5, Math.PI * 1.86);
  ctx.quadraticCurveTo(px + r * 1.06, py - r * 0.24, px + r * 1.22, py + r * 0.16);
  ctx.quadraticCurveTo(px + r * 1.0, py + r * 0.24, px + r * 0.96, py + r * 0.4);
  ctx.quadraticCurveTo(px + r * 0.98, py + r * 0.86, px + r * 0.5, py + r * 0.97);
  ctx.quadraticCurveTo(px + r * 0.2, py + r * 1.06, px, py + r);
  ctx.fill(); ctx.strokeStyle = '#7c4a30'; ctx.lineWidth = Math.max(0.6, r * 0.07); ctx.stroke();
  // hair at the back and over the ear
  ctx.fillStyle = orb(ctx, px - r * 0.3, py - r * 0.3, r * 1.2, '#7a5236', '#4a2e1c', '#23140b');
  ctx.beginPath(); ctx.arc(px, py, r * 1.04, Math.PI * 0.7, Math.PI * 1.7);
  ctx.quadraticCurveTo(px - r * 0.2, py - r * 0.5, px - r * 0.34, py + r * 0.34); ctx.fill();
  dot(ctx, px - r * 0.12, py + r * 0.14, r * 0.2, SKIN[1]); ring(ctx, px - r * 0.12, py + r * 0.14, r * 0.11, '#b5745060', r * 0.06);
  // eye, brow, mouth, cheek
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(px + r * 0.56, py - r * 0.1, r * 0.17, r * 0.12, 0, 0, 7); ctx.fill();
  dot(ctx, px + r * 0.62, py - r * 0.09, r * 0.1, '#33200f'); dot(ctx, px + r * 0.59, py - r * 0.13, r * 0.035, '#fff');
  ctx.strokeStyle = '#4a2e1c'; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.1;
  ctx.beginPath(); ctx.moveTo(px + r * 0.36, py - r * 0.33); ctx.quadraticCurveTo(px + r * 0.6, py - r * 0.42, px + r * 0.82, py - r * 0.3); ctx.stroke();
  ctx.strokeStyle = '#8c4a3a'; ctx.lineWidth = r * 0.08;
  ctx.beginPath(); ctx.moveTo(px + r * 0.54, py + r * 0.56); ctx.quadraticCurveTo(px + r * 0.76, py + r * 0.64, px + r * 0.92, py + r * 0.5); ctx.stroke();
  ctx.globalAlpha = 0.35; dot(ctx, px + r * 0.42, py + r * 0.28, r * 0.17, '#f0706a'); ctx.globalAlpha = 1;
  hat(ctx, hatId, px, py, r);
}
const JACKET = '#33527f';
const limb = (ctx, S, a, b, c, color, w) => { tube(ctx, S, [a, b], color, w); tube(ctx, S, [b, c], color, w * 0.82); };
// Seated in a car: torso and arms reaching for the wheel. The body hides the rest.
function seated(ctx, S, [x, y], hatId, time, gas) {
  shape(ctx, S, [[x - 0.52, y + 0.72], [x - 0.5, y + 0.12, x - 0.3, y + 0.12], [x - 0.3, y + 0.72]], lin(ctx, (x - 0.5) * S, 0, (x - 0.3) * S, 0, ['#4b5563', '#1f2937']), INK, 0.025);
  shape(ctx, S, [[x - 0.3, y + 0.72], [x - 0.34, y + 0.34, x - 0.18, y + 0.25], [x + 0.12, y + 0.24, x + 0.15, y + 0.42], [x + 0.18, y + 0.72]],
    lin(ctx, (x - 0.3) * S, (y + 0.25) * S, (x + 0.18) * S, (y + 0.72) * S, ['#5b82bd', JACKET, '#1c2f4d']));
  head(ctx, S, x, y, hatId, time, gas);
  limb(ctx, S, [x - 0.08, y + 0.35], [x + 0.13, y + 0.62], [x + 0.44, y + 0.47], '#41659b', 0.15);
  dot(ctx, (x + 0.47) * S, (y + 0.46) * S, 0.075 * S, orb(ctx, (x + 0.47) * S, (y + 0.46) * S, 0.075 * S, SKIN[0], SKIN[1], SKIN[2]));
  ring(ctx, (x + 0.53) * S, (y + 0.47) * S, 0.17 * S, '#171b24', 0.055 * S);
  tube(ctx, S, [[x + 0.54, y + 0.5], [x + 0.72, y + 0.68]], '#4b5563', 0.07);
}
// Riding a bike: the whole body, from shoes to helmet.
function rider(ctx, S, p, hatId, time, gas) {
  const [hx, hy] = p.hip, [sx, sy] = p.shoulder;
  limb(ctx, S, [hx, hy], p.farKnee || p.knee, p.farFoot || p.foot, '#1d2638', 0.18);
  limb(ctx, S, [sx, sy], [p.elbow[0] + 0.07, p.elbow[1] - 0.03], p.hand, '#22385c', 0.13);
  shape(ctx, S, [[hx - 0.17, hy + 0.08], [hx - 0.24, hy - 0.22, sx - 0.2, sy - 0.05], [sx + 0.05, sy - 0.16, sx + 0.17, sy + 0.07], [sx, sy + 0.24, hx + 0.16, hy + 0.06]],
    lin(ctx, (sx - 0.2) * S, sy * S, (hx + 0.2) * S, hy * S, ['#5b82bd', JACKET, '#1c2f4d']));
  limb(ctx, S, [hx, hy], p.knee, p.foot, '#33415c', 0.2);
  const [fx, fy] = p.foot;
  shape(ctx, S, [[fx - 0.12, fy - 0.08], [fx + 0.1, fy - 0.1, fx + 0.2, fy], [fx + 0.22, fy + 0.07], [fx - 0.13, fy + 0.07]], '#1b1f29');
  head(ctx, S, sx + 0.08, sy - 0.33, hatId, time, gas);
  limb(ctx, S, [sx, sy + 0.04], p.elbow, p.hand, '#41659b', 0.14);
  dot(ctx, p.hand[0] * S, p.hand[1] * S, 0.07 * S, '#222834');
}

// ---------- hats ----------
export function hat(ctx, id, x, y, r) {
  const ol = Math.max(0.6, r * 0.08);
  const line = () => { ctx.strokeStyle = INK; ctx.lineWidth = ol; ctx.stroke(); };
  const dome = (cy, rad, from, to, light, mid, dark) => {
    ctx.fillStyle = orb(ctx, x, cy, rad * 1.1, light, mid, dark);
    ctx.beginPath(); ctx.arc(x, cy, rad, from, to); ctx.closePath(); ctx.fill(); line();
  };
  if (id === 'cap') {
    dome(y - r * 0.28, r * 1.08, Math.PI, 0, '#ff8a8a', '#dc2626', '#7f1d1d');
    box(ctx, lin(ctx, 0, y - r * 0.4, 0, y - r * 0.12, ['#ef4444', '#8f1d1d']), x + r * 0.55, y - r * 0.44, r * 1.15, r * 0.24, r * 0.12, INK, ol);
    dot(ctx, x, y - r * 1.35, r * 0.13, '#ffd43b');
  } else if (id === 'helmet') {
    ctx.fillStyle = orb(ctx, x, y - r * 0.35, r * 1.45, '#ffb4a8', '#e23b30', '#7c1712');
    ctx.beginPath(); ctx.arc(x - r * 0.04, y - r * 0.1, r * 1.26, Math.PI * 0.8, Math.PI * 1.93);
    ctx.quadraticCurveTo(x + r * 0.45, y - r * 0.6, x + r * 0.02, y - r * 0.3);
    ctx.quadraticCurveTo(x - r * 0.05, y + r * 0.6, x - r * 0.62, y + r * 0.78); ctx.closePath(); ctx.fill(); line();
    ctx.strokeStyle = '#ffffffd0'; ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.arc(x - r * 0.04, y - r * 0.1, r * 0.98, Math.PI * 1.08, Math.PI * 1.7); ctx.stroke();
    // goggles
    box(ctx, '#2b3242', x - r * 0.75, y - r * 0.62, r * 1.5, r * 0.2, r * 0.08);
    box(ctx, lin(ctx, x + r * 0.4, y - r * 0.8, x + r * 1.25, y - r * 0.2, ['#f0fbff', '#38bdf8', '#0b4a78']), x + r * 0.4, y - r * 0.78, r * 0.82, r * 0.52, r * 0.24, '#d1d8e2', ol * 1.6);
  } else if (id === 'cowboy') {
    ctx.fillStyle = orb(ctx, x, y - r * 1.3, r * 1.4, '#d6975a', '#9a5a23', '#5a2f0d');
    ctx.beginPath(); ctx.moveTo(x - r * 0.9, y - r * 0.7); ctx.bezierCurveTo(x - r * 0.95, y - r * 2.4, x - r * 0.1, y - r * 1.75, x, y - r * 1.75);
    ctx.bezierCurveTo(x + r * 0.1, y - r * 1.75, x + r * 0.95, y - r * 2.4, x + r * 0.9, y - r * 0.7); ctx.closePath(); ctx.fill(); line();
    box(ctx, '#3b1a05', x - r * 0.92, y - r * 1.08, r * 1.84, r * 0.26);
    ctx.fillStyle = lin(ctx, 0, y - r, 0, y - r * 0.4, ['#b9773c', '#6b3810']);
    ctx.beginPath(); ctx.moveTo(x - r * 1.95, y - r * 1.05); ctx.quadraticCurveTo(x, y - r * 0.35, x + r * 1.95, y - r * 1.05); ctx.quadraticCurveTo(x, y + r * 0.02, x - r * 1.95, y - r * 1.05); ctx.fill(); line();
  } else if (id === 'wizard') {
    ctx.fillStyle = lin(ctx, x - r, 0, x + r, 0, ['#a78bfa', '#6d28d9', '#3b1175']);
    ctx.beginPath(); ctx.moveTo(x - r * 1.12, y - r * 0.6); ctx.quadraticCurveTo(x - r * 0.3, y - r * 1.8, x - r * 0.75, y - r * 3.2);
    ctx.quadraticCurveTo(x + r * 0.5, y - r * 2.3, x + r * 1.15, y - r * 0.6); ctx.closePath(); ctx.fill(); line();
    box(ctx, lin(ctx, 0, y - r * 0.8, 0, y - r * 0.45, ['#7c3aed', '#33106b']), x - r * 1.55, y - r * 0.8, r * 3.1, r * 0.32, r * 0.16, INK, ol);
    dot(ctx, x - r * 0.1, y - r * 1.55, r * 0.2, '#ffd43b'); dot(ctx, x + r * 0.38, y - r * 1.05, r * 0.13, '#fef08a');
  } else if (id === 'ninja') {
    dome(y - r * 0.18, r * 1.05, Math.PI * 0.98, Math.PI * 2.02, '#6b7688', '#2b3242', '#10141f');
    shape(ctx, 1, [[x - r, y - r * 0.45], [x - r * 2.5, y - r * 1.0], [x - r * 2.1, y - r * 0.4], [x - r * 2.45, y - r * 0.05]], '#dc2626', '#7f1d1d', ol);
    box(ctx, '#dc2626', x - r * 1.05, y - r * 0.58, r * 2.1, r * 0.26, r * 0.08);
    box(ctx, chrome(ctx, y - r * 0.66, y - r * 0.3), x + r * 0.3, y - r * 0.66, r * 0.62, r * 0.38, r * 0.08, INK, ol);
  } else if (id === 'crown') {
    poly(ctx, lin(ctx, x - r, y - r * 2, x + r, y - r * 0.6, ['#fff7c2', '#facc15', '#a16207', '#fde047']), [[x - r * 1.02, y - r * 0.62], [x - r * 1.18, y - r * 1.95], [x - r * 0.46, y - r * 1.26], [x, y - r * 2.2], [x + r * 0.46, y - r * 1.26], [x + r * 1.18, y - r * 1.95], [x + r * 1.02, y - r * 0.62]], '#7a4d00', ol);
    for (const [dx, dy, c] of [[0, -1.02, '#ef4444'], [-0.56, -0.96, '#38bdf8'], [0.56, -0.96, '#38bdf8']]) dot(ctx, x + dx * r, y + dy * r, r * 0.17, orb(ctx, x + dx * r, y + dy * r, r * 0.17, '#fff', c, '#1a2030'));
  } else {
    dome(y - r * 0.14, r * 1.07, Math.PI * 0.98, Math.PI * 1.93, '#8a5f40', '#4a2e1c', '#23140b');
  }
}

export function drawDriverPortrait(ctx, hatId, bgColor = '#3b82f6', W = 120, H = 120) {
  ctx.fillStyle = orb(ctx, W * 0.5, H * 0.5, W * 0.75, shadeHex(bgColor, 70), bgColor, shadeHex(bgColor, -70));
  ctx.fillRect(0, 0, W, H);
  const S = W * 0.9;
  shape(ctx, S, [[0.18, 1.2], [0.22, 0.8, 0.46, 0.76], [0.74, 0.76, 0.82, 1.2]], lin(ctx, 0, H * 0.7, W, H, ['#5b82bd', JACKET, '#1c2f4d']));
  head(ctx, S, 0.5, 0.56, known(HATS, hatId), 0, false);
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

// ---------- bodies ----------
// L/R are the tail and nose of the vehicle, h is half the wheelbase.
const BODIES = {
  buggy: (L, R) => [[L, -0.24], [L, -0.42, L + 0.25, -0.42], [-0.55, -0.44], [-0.05, -0.34], [0.35, -0.48, R - 0.45, -0.38], [R - 0.05, -0.28, R, -0.04], [R + 0.03, 0.22, R - 0.18, 0.25], [L + 0.18, 0.25], [L, 0.22, L, 0.06]],
  scoot: (L, R) => [[L, -0.14], [L + 0.02, -0.34, L + 0.3, -0.26], [-0.1, -0.16], [0.4, -0.2], [R - 0.5, -0.46, R - 0.25, -0.38], [R, -0.22, R, 0.04], [R, 0.22, R - 0.2, 0.22], [L + 0.15, 0.22], [L, 0.2, L, 0.04]],
  pickup: (L, R) => [[L, -0.62], [-0.66, -0.62], [-0.62, -0.36], [0.6, -0.42], [R - 0.08, -0.4, R, -0.14], [R + 0.01, 0.24, R - 0.12, 0.27], [L + 0.1, 0.27], [L, 0.25, L, 0.12]],
  jeep: (L, R) => [[L, -0.5], [-0.62, -0.52, -0.56, -0.36], [0.48, -0.36], [0.54, -0.54, 0.74, -0.52], [R - 0.06, -0.46], [R, -0.42, R, -0.26], [R, 0.26], [L, 0.26]],
  monster: (L, R) => [[L, -0.4], [L + 0.02, -0.58, L + 0.28, -0.6], [-0.4, -0.74, 0.1, -0.64], [0.6, -0.66], [R - 0.05, -0.54, R, -0.26], [R, 0.16, R - 0.3, 0.3], [L + 0.3, 0.3], [L, 0.18]],
  rally: (L, R) => [[L, -0.38], [L + 0.05, -0.56, L + 0.35, -0.54], [-0.45, -0.56, 0.1, -0.44], [0.55, -0.44], [R - 0.15, -0.3, R, -0.04], [R + 0.04, 0.2, R - 0.15, 0.24], [L + 0.1, 0.24], [L, 0.22, L, 0.08]],
  tractor: (L, R) => [[L + 0.15, -0.5], [-0.25, -0.5], [-0.1, -0.74], [R - 0.2, -0.68], [R, -0.66, R, -0.46], [R, 0.06], [R - 0.15, 0.2], [L + 0.15, 0.2], [L + 0.1, -0.1]],
  bus: (L, R) => [[L, -1.62], [L, -1.86, L + 0.3, -1.86], [R - 0.9, -1.86], [R - 0.62, -1.86, R - 0.55, -1.5], [R - 0.48, -0.72], [R - 0.1, -0.66, R, -0.34], [R, 0.24], [R - 0.1, 0.3], [L + 0.1, 0.3], [L, 0.22]],
};
const OPEN_BIKES = ['bicycle', 'motorbike', 'quad'];

// Per-vehicle anchor points (metres, relative to the body origin).
function anchors(id, half) {
  const L = -half - 0.35, R = half + 0.35;
  return {
    buggy:   { driver: [-0.20, -0.98], engine: [half - 0.25, -0.36], wing: [L + 0.05, -0.38], bumper: [R + 0.02, 0.04], roof: [-0.26, -1.22], exhaust: [L - 0.04, 0.04], tank: [L - 0.04, 0.08] },
    scoot:   { driver: [-0.22, -0.80], engine: [half - 0.25, -0.30], wing: [L + 0.08, -0.26], bumper: [R + 0.02, 0.06], roof: [-0.22, -1.34], exhaust: [L - 0.02, 0.06], tank: [L - 0.04, 0.08] },
    pickup:  { driver: [-0.15, -0.94], engine: [half - 0.25, -0.38], wing: [L + 0.06, -0.60], bumper: [R + 0.02, 0.02], roof: [-0.20, -1.46], exhaust: [L - 0.03, 0.06], tank: [L - 0.04, 0.08] },
    jeep:    { driver: [-0.18, -0.98], engine: [half - 0.22, -0.48], wing: [L + 0.14, -0.50], bumper: [R + 0.02, 0.02], roof: [-0.22, -1.32], exhaust: [L - 0.03, 0.06], tank: [L - 0.04, 0.08] },
    monster: { driver: [-0.22, -1.08], engine: [half - 0.28, -0.56], wing: [L + 0.10, -0.58], bumper: [R + 0.02, -0.02], roof: [-0.26, -1.36], exhaust: [L - 0.02, 0.02], tank: [L - 0.04, 0.08] },
    rally:   { driver: [-0.18, -0.92], engine: [half - 0.30, -0.40], wing: [L + 0.14, -0.54], bumper: [R + 0.04, 0.05], roof: [-0.22, -1.38], exhaust: [L - 0.02, 0.06], tank: [L - 0.04, 0.08] },
    tractor: { driver: [-0.55, -1.16], engine: [half - 0.30, -0.70], wing: [L + 0.20, -0.52], bumper: [R + 0.02, -0.02], roof: [-0.45, -1.82], exhaust: [L + 0.10, 0.02], tank: [L + 0.10, 0.02] },
    bus:     { driver: [half - 0.78, -1.28], engine: [half + 0.08, -0.66], wing: [L + 0.08, -1.84], bumper: [R + 0.02, 0.08], roof: [-0.30, -1.92], exhaust: [L - 0.02, 0.14], tank: [L - 0.04, 0.16] },
    bicycle: { driver: [0, -1.2], engine: [0, 0.2], wing: [L + 0.28, -0.40], bumper: [half + 0.30, -0.10], roof: [-half, -0.28], exhaust: [-half - 0.10, 0.30], tank: [-half + 0.20, 0.05] },
    motorbike: { driver: [0, -1.2], engine: [0.02, 0.34], wing: [L + 0.24, -0.38], bumper: [half + 0.22, -0.18], roof: [-half + 0.10, -0.36], exhaust: [-half + 0.05, 0.30], tank: [-half + 0.10, 0.02] },
    quad:    { driver: [0, -1.2], engine: [0.05, 0.22], wing: [L + 0.10, -0.44], bumper: [R - 0.02, 0.02], roof: [half - 0.10, -0.62], exhaust: [L + 0.05, 0.16], tank: [L + 0.05, 0.10] },
  }[id] || { driver: [-0.2, -1.0], engine: [half - 0.25, -0.34], wing: [L, -0.35], bumper: [R, 0.05], roof: [-0.25, -1.2], exhaust: [L, 0.06], tank: [L, 0.08] };
}

function paintJob(ctx, id, S, half, time = 0) {
  const from = (-half - 0.35) * S, width = (half * 2 + 0.7) * S;
  if (id === 'stripes') {
    box(ctx, '#ffffffe8', from, -0.22 * S, width, 0.11 * S);
    box(ctx, '#ffffffb0', from, -0.06 * S, width, 0.06 * S);
  } else if (id === 'checker') {
    for (let i = 0; i * 0.2 * S < width; i++) for (let j = 0; j < 2; j++)
      box(ctx, (i + j) % 2 ? '#111827d0' : '#ffffffd0', from + i * 0.2 * S, (-0.14 + j * 0.15) * S, 0.2 * S, 0.15 * S);
  } else if (id === 'stars') {
    for (let i = 0; i < 5; i++) {
      const cx = from + width * (0.14 + i * 0.18), pts = [];
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = (k % 2 ? 0.07 : 0.17) * S;
        pts.push([cx + Math.cos(a) * r, -0.08 * S + Math.sin(a) * r]);
      }
      poly(ctx, '#ffffffee', pts);
    }
  } else if (id === 'flames') {
    for (const [color, len] of [['#ff4d00', 1], ['#ffb703', 0.72], ['#fff3b0', 0.44]]) {
      const x = from + width;
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, -0.5 * S);
      for (let i = 0; i < 3; i++) {
        const y = (-0.3 + i * 0.2) * S;
        ctx.quadraticCurveTo(x - width * len * 0.35, y - 0.12 * S, x - width * len * (0.8 - i * 0.12), y);
        ctx.quadraticCurveTo(x - width * len * 0.4, y + 0.02 * S, x - width * 0.14, y + 0.11 * S);
      }
      ctx.lineTo(x, 0.34 * S); ctx.fill();
    }
  } else if (id === 'gold') {
    const shimmer = (Math.sin(time * 2.6) * 0.5 + 0.5) * width;
    const g = ctx.createLinearGradient(from + shimmer - 0.9 * S, -0.6 * S, from + shimmer + 0.9 * S, 0.3 * S);
    g.addColorStop(0, '#ffffff00'); g.addColorStop(0.5, '#ffffff99'); g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g; ctx.fillRect(from, -2 * S, width, 2.4 * S);
  }
}

// Painted panel: shaded metal, decals, and a soft reflection along the top.
function panel(ctx, S, pts, color, paint, half, time, top = -0.7, bottom = 0.3) {
  shape(ctx, S, pts, paintFill(ctx, color, top * S, bottom * S), null);
  ctx.save(); trace(ctx, S, pts); ctx.clip();
  paintJob(ctx, paint, S, half, time);
  ctx.fillStyle = lin(ctx, 0, top * S, 0, (top + (bottom - top) * 0.55) * S, ['#ffffff00', '#ffffff70', '#ffffff00']);
  ctx.fillRect((-half - 0.6) * S, top * S, (half * 2 + 1.2) * S, (bottom - top) * 0.55 * S);
  ctx.fillStyle = lin(ctx, 0, -0.02 * S, 0, bottom * S, ['#00000000', '#00000066']);
  ctx.fillRect((-half - 0.6) * S, -0.02 * S, (half * 2 + 1.2) * S, (bottom + 0.02) * S);
  ctx.restore();
  trace(ctx, S, pts); ctx.strokeStyle = shadeHex(color, -110); ctx.lineWidth = Math.max(1, 0.04 * S); ctx.stroke();
}
const glass = (ctx, S, pts) => {
  shape(ctx, S, pts, lin(ctx, -0.4 * S, -1.4 * S, 0.4 * S, -0.4 * S, ['#e6f7ff99', '#7cc4ee55', '#1e4a6e66']), '#1a2030', 0.035);
  ctx.save(); trace(ctx, S, pts); ctx.clip();
  ctx.strokeStyle = '#ffffff70'; ctx.lineWidth = 0.09 * S; ctx.beginPath(); ctx.moveTo(-0.35 * S, -0.3 * S); ctx.lineTo(0.15 * S, -1.5 * S); ctx.stroke();
  ctx.restore();
};
const lamp = (ctx, S, x, y, r, night) => {
  if (night) poly(ctx, lin(ctx, x * S, 0, (x + 3.4) * S, 0, ['#fef08a66', '#fef08a00']), [[x * S, (y - 0.08) * S], [(x + 3.4) * S, (y - 0.95) * S], [(x + 3.4) * S, (y + 0.95) * S], [x * S, (y + 0.08) * S]]);
  dot(ctx, x * S, y * S, r * S, chrome(ctx, (y - r) * S, (y + r) * S));
  dot(ctx, (x + r * 0.16) * S, y * S, r * 0.68 * S, orb(ctx, (x + r * 0.16) * S, y * S, r * 0.68 * S, '#ffffff', '#fde68a', '#d97706'));
};
const tail = (ctx, S, x, y, brake) => {
  if (brake) { ctx.globalAlpha = 0.4; dot(ctx, x * S, (y + 0.09) * S, 0.3 * S, '#ff3b30'); ctx.globalAlpha = 1; }
  box(ctx, lin(ctx, 0, y * S, 0, (y + 0.2) * S, brake ? ['#ffd0cc', '#ff4438', '#ff4438'] : ['#ff8a80', '#d92d20', '#7a130c']), x * S, y * S, 0.11 * S, 0.2 * S, 0.04 * S, INK, Math.max(0.8, 0.025 * S));
};
const fender = (ctx, S, x, y, r, color = '#222834') => {
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 0.17 * S; ctx.beginPath(); ctx.arc(x * S, y * S, r * S, Math.PI * 1.13, Math.PI * 1.87); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 0.12 * S; ctx.stroke();
  ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 0.03 * S; ctx.beginPath(); ctx.arc(x * S, y * S, (r + 0.035) * S, Math.PI * 1.18, Math.PI * 1.8); ctx.stroke();
};
function spring(ctx, S, top, wy, level) {
  const color = level >= 7 ? '#ffd43b' : level >= 4 ? '#ef4444' : level >= 2 ? '#38bdf8' : '#b6bfcc';
  tube(ctx, S, [[0, top], [0, wy]], '#7d8898', 0.07 + level * 0.004);
  const coil = [[0, top]];
  for (let k = 1; k <= 7; k++) coil.push([(k % 2 ? 0.14 : -0.14), top + ((wy - top) * k) / 8]);
  coil.push([0, wy]);
  tube(ctx, S, coil, color, 0.05 + level * 0.007);
}

export function drawCarShadow(ctx, sx, gy, S, heightAboveGround, widthMetres = 2.6) {
  const factor = Math.max(0.28, 1 - Math.max(0, heightAboveGround) * 0.16);
  const rx = widthMetres * 0.72 * S * factor;
  ctx.save(); ctx.translate(sx, gy + 0.1 * S); ctx.scale(1, 0.19);
  const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, Math.max(1, rx));
  g.addColorStop(0, '#05081499'); g.addColorStop(0.65, '#05081455'); g.addColorStop(1, '#05081400');
  ctx.globalAlpha = factor;
  dot(ctx, 0, 0, rx, g);
  ctx.restore();
}

export function drawCar(ctx, car, S) {
  const { x, y, a, stats, comp = [0, 0], spin = 0, look = {}, time = 0, gas = false, brake = false, night = false } = car;
  const paint = known(PAINTS, look.paint), engine = known(ENGINES, look.engine), wheels = known(WHEELS, look.wheels);
  const colorChoice = COLORS.find((c) => c.id === look.color);
  const hatId = known(HATS, look.hat);
  const mods = look.mods || {};
  const lvl = (k) => Math.max(0, Math.min(8, Math.floor(Number(look.parts?.[k]) || 0)));
  const color = paint === 'gold' ? '#f5b700' : (colorChoice?.hex || stats.color);
  const half = stats.base / 2, id = stats.id;
  const an = anchors(id, half);
  const L = -half - 0.35, R = half + 0.35;
  const bike = OPEN_BIKES.includes(id), pedal = id === 'bicycle';
  const rearR = stats.wheel, frontR = stats.fr || stats.wheel;
  // wheel centres in metres; a smaller front wheel hangs lower so the body stays level
  const wy = [DROP - (comp[0] || 0), DROP + rearR - frontR - (comp[1] || 0)];
  const kind = id === 'bicycle' ? 'bicycle' : id === 'motorbike' ? 'moto' : 'car';
  const wheel = (i) => {
    ctx.save(); ctx.translate((i ? half : -half) * S, wy[i] * S);
    const r = (i ? frontR : rearR);
    drawWheel(ctx, wheels, r * S, spin * (rearR / r), lvl('tires'), kind);
    ctx.restore();
  };

  ctx.save(); ctx.translate(x, y); ctx.rotate(-a);

  // Fuel tank upgrade strapped to the tail
  const tLvl = lvl('tank');
  if (tLvl > 0) {
    const n = tLvl >= 5 ? 2 : 1, h = 0.34 + tLvl * 0.05;
    for (let i = 0; i < n; i++) {
      const tx = an.tank[0] - 0.3 - i * 0.3, col = tLvl >= 7 ? '#f59e0b' : '#d92d20';
      box(ctx, '#7f1d1d', (tx + 0.05) * S, (an.tank[1] - h - 0.08) * S, 0.14 * S, 0.11 * S, 0.03 * S, INK, 0.025 * S);
      box(ctx, lin(ctx, tx * S, 0, (tx + 0.27) * S, 0, [shadeHex(col, 70), col, shadeHex(col, -70)]), tx * S, (an.tank[1] - h) * S, 0.27 * S, h * S, 0.09 * S, INK, 0.03 * S);
    }
  }

  // Exhaust or boost kit
  const drawExhaust = () => {
    if (mods.boost && mods.boost !== 'none') {
      ctx.save(); ctx.translate(an.exhaust[0] * S, an.exhaust[1] * S);
      drawMod(ctx, 'boost', mods.boost, S, time, gas, color);
      ctx.restore();
    } else if (engine !== 'ev' && !pedal) {
      const [ex, ey] = an.exhaust, pipes = engine === 'turbo' || engine === 'v8' ? 2 : 1;
      for (let i = 0; i < pipes; i++) {
        box(ctx, chrome(ctx, (ey - 0.03 + i * 0.13) * S, (ey + 0.08 + i * 0.13) * S), (ex - 0.28) * S, (ey - 0.03 + i * 0.13) * S, 0.44 * S, 0.11 * S, 0.05 * S, INK, 0.025 * S);
        dot(ctx, (ex - 0.26) * S, (ey + 0.025 + i * 0.13) * S, 0.032 * S, '#11141c');
      }
      if ((lvl('motor') >= 3 && gas) || (lvl('motor') >= 5 && Math.sin(time * 22) > 0.2)) {
        const fl = 0.26 + lvl('motor') * 0.06 + Math.sin(time * 34) * 0.10;
        shape(ctx, S, [[ex - 0.28, ey - 0.05], [ex - 0.28 - fl * 0.6, ey - 0.07, ex - 0.28 - fl, ey + 0.03], [ex - 0.28 - fl * 0.6, ey + 0.13, ex - 0.28, ey + 0.11]], lin(ctx, (ex - 0.28) * S, 0, (ex - 0.28 - fl) * S, 0, ['#fff3b0', '#ff8a00', '#ff3d0000']), null);
      }
    }
  };
  const drawWing = () => {
    if (!mods.spoiler || mods.spoiler === 'none') return;
    ctx.save(); ctx.translate(an.wing[0] * S, an.wing[1] * S);
    drawMod(ctx, 'spoiler', mods.spoiler, S, time, gas, color);
    ctx.restore();
  };
  const drawRoof = () => {
    if (!mods.roof || mods.roof === 'none') return;
    ctx.save(); ctx.translate(an.roof[0] * S, an.roof[1] * S);
    drawMod(ctx, 'roof', mods.roof, S, time, gas, color);
    ctx.restore();
  };
  const drawFront = () => {
    if (!mods.bumper || mods.bumper === 'none') return;
    ctx.save(); ctx.translate(an.bumper[0] * S, an.bumper[1] * S);
    drawMod(ctx, 'bumper', mods.bumper, S, time, gas, color);
    ctx.restore();
  };
  const drawMotor = (scale = 1) => {
    if (pedal) return;
    ctx.save(); ctx.translate(an.engine[0] * S, an.engine[1] * S);
    drawEngine(ctx, engine, S * scale, lvl('motor'));
    ctx.restore();
  };

  if (bike) {
    const rx = -half, fx = half, ry = wy[0], fy = wy[1];
    drawExhaust(); drawWing();
    if (id === 'quad') {
      for (const [i, wx] of [[0, rx], [1, fx]]) { ctx.save(); ctx.translate(wx * S, 0); spring(ctx, S, -0.1, wy[i], lvl('susp')); ctx.restore(); }
      drawMotor(0.85);
      const pose = { hip: [-0.32, -0.6], shoulder: [-0.04, -1.04], knee: [0.18, -0.46], foot: [0.14, 0.04], elbow: [0.16, -0.76], hand: [0.46, -0.78] };
      rider(ctx, S, pose, hatId, time, gas);
      tube(ctx, S, [[0.62, -0.34], [0.46, -0.78]], '#414a5c', 0.09);
      panel(ctx, S, [[L + 0.08, -0.3], [L + 0.25, -0.58, -0.55, -0.5], [0.0, -0.36], [0.34, -0.42], [0.5, -0.66, R - 0.2, -0.46], [R, -0.26], [0.42, -0.1], [0.28, 0.14], [-0.36, 0.14], [-0.5, -0.12]], color, paint, half, time, -0.66, 0.16);
      shape(ctx, S, [[-0.62, -0.5], [-0.5, -0.62, -0.1, -0.52], [0.02, -0.38], [-0.56, -0.4]], lin(ctx, 0, -0.6 * S, 0, -0.38 * S, ['#4b5563', '#11141c']));
      lamp(ctx, S, R - 0.06, -0.3, 0.1, night); tail(ctx, S, L + 0.02, -0.34, brake);
      wheel(0); wheel(1);
      fender(ctx, S, rx, ry, rearR + 0.11, shadeHex(color, -20)); fender(ctx, S, fx, fy, frontR + 0.11, shadeHex(color, -20));
    } else if (id === 'motorbike') {
      wheel(0); wheel(1);
      tube(ctx, S, [[rx, ry], [-0.15, 0.22]], '#3a4252', 0.13);
      tube(ctx, S, [[fx, fy], [0.5, -0.68]], '#cfd6df', 0.12);
      tube(ctx, S, [[rx + 0.12, ry - 0.08], [-0.4, -0.36]], lvl('susp') >= 4 ? '#ef4444' : '#9aa6b6', 0.09);
      tube(ctx, S, [[-0.5, -0.32], [0.42, -0.52], [0.34, 0.24], [-0.18, 0.26], [-0.5, -0.32]], '#2b3242', 0.09);
      drawMotor(0.8);
      panel(ctx, S, [[-0.14, -0.36], [-0.1, -0.7, 0.24, -0.72], [0.52, -0.7, 0.56, -0.44], [0.3, -0.26, -0.14, -0.36]], color, paint, half, time, -0.72, -0.28);
      panel(ctx, S, [[-half - 0.2, -0.56], [-0.5, -0.5], [-0.24, -0.34], [-0.62, -0.28], [-half + 0.05, -0.34]], color, paint, half, time, -0.56, -0.28);
      shape(ctx, S, [[-0.66, -0.5], [-0.5, -0.6, -0.12, -0.46], [-0.18, -0.36], [-0.6, -0.4]], lin(ctx, 0, -0.58 * S, 0, -0.36 * S, ['#4b5563', '#11141c']));
      fender(ctx, S, fx, fy, frontR + 0.1, color);
      const pose = { hip: [-0.38, -0.58], shoulder: [-0.02, -1.02], knee: [0.16, -0.4], foot: [0.0, 0.2], elbow: [0.2, -0.74], hand: [0.5, -0.74] };
      rider(ctx, S, pose, hatId, time, gas);
      tube(ctx, S, [[0.46, -0.66], [0.54, -0.78], [0.42, -0.82]], '#222834', 0.07);
      lamp(ctx, S, 0.68, -0.6, 0.13, night); tail(ctx, S, -half - 0.26, -0.6, brake);
    } else {
      wheel(0); wheel(1);
      const crank = [-0.05, 0.4], turn = spin * 0.45;
      const foot = (p) => [crank[0] + Math.cos(turn + p) * 0.2, crank[1] + Math.sin(turn + p) * 0.2];
      const tubeW = 0.085, seat = [-0.34, -0.38], stem = [0.52, -0.44];
      for (const [p, q] of [[[rx, ry], crank], [[rx, ry], seat], [crank, seat], [crank, stem], [seat, stem], [stem, [fx, fy]]]) tube(ctx, S, [p, q], paint === 'gold' ? '#f5b700' : color, tubeW);
      tube(ctx, S, [seat, [-0.4, -0.54]], '#aab4c3', 0.06);
      shape(ctx, S, [[-0.62, -0.62], [-0.42, -0.68, -0.18, -0.58], [-0.3, -0.52], [-0.58, -0.52]], '#1b1f29');
      tube(ctx, S, [stem, [0.48, -0.66], [0.62, -0.72], [0.66, -0.62]], '#3a4252', 0.06);
      ring(ctx, crank[0] * S, crank[1] * S, 0.16 * S, chrome(ctx, (crank[1] - 0.16) * S, (crank[1] + 0.16) * S), 0.05 * S);
      const near = foot(0), far = foot(Math.PI);
      const knee = (f) => [f[0] * 0.5 + 0.2, f[1] * 0.35 - 0.36];
      rider(ctx, S, { hip: [-0.36, -0.68], shoulder: [0.04, -1.1], knee: knee(near), farKnee: knee(far), foot: near, farFoot: far, elbow: [0.32, -0.84], hand: [0.6, -0.72] }, hatId, time, gas);
      tube(ctx, S, [crank, near], '#cfd6df', 0.05);
      if (paint !== 'plain' && paint !== 'gold') { ctx.save(); ctx.translate(-half * S, -0.1 * S); ctx.scale(0.35, 0.8); box(ctx, '#222834', 0, -0.4 * S, 1.6 * S, 0.5 * S, 0.1 * S); paintJob(ctx, paint, S, 0.45, time); ctx.restore(); }
      lamp(ctx, S, 0.66, -0.54, 0.08, night); tail(ctx, S, rx + 0.1, -0.34, brake);
    }
    drawRoof(); drawFront();
    ctx.restore();
    return;
  }

  drawWing(); drawExhaust();
  // Chassis and suspension behind the body
  tube(ctx, S, [[-half, 0.2], [half, 0.2]], '#3a4252', 0.14);
  [-half, half].forEach((wx, i) => { ctx.save(); ctx.translate(wx * S, 0); spring(ctx, S, -0.1, wy[i], lvl('susp')); ctx.restore(); });

  const [dx, dy] = an.driver;
  const cage = (pts) => tube(ctx, S, pts, '#3a4252', 0.085);
  // far side of cabins and roll cages
  if (id === 'buggy') cage([[-0.72, -0.4], [-0.52, -1.24], [0.2, -1.24], [0.46, -0.4]]);
  if (id === 'monster') cage([[-0.74, -0.6], [-0.56, -1.4], [0.3, -1.4], [0.58, -0.62]]);
  if (id === 'pickup') shape(ctx, S, [[-0.56, -0.38], [-0.54, -1.3], [0.18, -1.3], [0.56, -0.42]], '#0f1830aa', null);
  if (id === 'bus') panel(ctx, S, BODIES.bus(L, R), color, paint, half, time, -1.86, 0.3);
  if (id === 'bus') shape(ctx, S, [[half - 1.24, -0.86], [half - 1.24, -1.64], [half - 0.3, -1.64], [half - 0.24, -0.86]], '#18233c');

  seated(ctx, S, [dx, dy], hatId, time, gas);

  if (id === 'buggy') cage([[-0.88, -0.38], [-0.68, -1.3], [0.08, -1.3], [0.36, -0.4]]);
  if (id === 'jeep') {
    cage([[-0.76, -0.4], [-0.68, -1.34], [0.22, -1.34], [0.52, -0.5]]);
    glass(ctx, S, [[0.28, -1.28], [0.56, -0.5], [0.44, -0.5], [0.2, -1.28]]);
  }
  if (id === 'monster') {
    cage([[-0.92, -0.58], [-0.72, -1.36], [0.16, -1.36], [0.5, -0.62]]);
    if (!mods.roof || mods.roof === 'none') for (let i = 0; i < 3; i++) lamp(ctx, S, -0.52 + i * 0.28, -1.46, 0.09, false);
  }
  if (id === 'rally') cage([[-0.78, -0.52], [-0.5, -1.36], [0.06, -1.36], [0.5, -0.44]]);
  if (id === 'scoot' && mods.roof && mods.roof !== 'none') cage([[-0.76, -0.2], [-0.58, -1.34], [0.16, -1.34], [0.34, -0.2]]);
  if (id === 'rally' && (!mods.spoiler || mods.spoiler === 'none')) {
    tube(ctx, S, [[L + 0.3, -0.45], [L + 0.18, -0.86]], '#222834', 0.08);
    panel(ctx, S, [[L - 0.14, -0.98], [L + 0.5, -0.92], [L + 0.46, -0.82], [L - 0.14, -0.86]], color, paint, half, time, -1.0, -0.8);
  }

  if (id !== 'bus') panel(ctx, S, BODIES[id] ? BODIES[id](L, R) : BODIES.buggy(L, R), color, paint, half, time);

  if (id === 'pickup') {
    panel(ctx, S, [[-0.68, -0.36], [-0.64, -1.3], [-0.6, -1.46, -0.4, -1.46], [0.1, -1.46], [0.24, -1.46, 0.32, -1.3], [0.68, -0.42], [0.52, -0.42], [0.18, -1.3], [-0.5, -1.3], [-0.52, -0.36]], color, paint, half, time, -1.46, -0.36);
    glass(ctx, S, [[-0.5, -0.42], [-0.5, -1.3], [0.18, -1.3], [0.52, -0.42]]);
    tube(ctx, S, [[L + 0.08, -0.66], [-0.72, -0.66]], '#222834', 0.06);
  }
  if (id === 'bus') {
    for (let bx = L + 0.14; bx + 0.46 < half - 1.28; bx += 0.54) glass(ctx, S, [[bx, -0.9], [bx, -1.62], [bx + 0.46, -1.62], [bx + 0.46, -0.9]]);
    glass(ctx, S, [[half - 1.24, -0.86], [half - 1.24, -1.64], [half - 0.3, -1.64], [half - 0.22, -0.86]]);
    box(ctx, '#141926', (L + 0.02) * S, -0.6 * S, (R - L - 0.5) * S, 0.07 * S);
    box(ctx, '#141926', (L + 0.02) * S, -0.14 * S, (R - L - 0.04) * S, 0.06 * S);
  }
  if (id === 'tractor') {
    for (let i = 0; i < 4; i++) tube(ctx, S, [[half - 0.28 + i * 0.13, -0.44], [half - 0.28 + i * 0.13, -0.12]], '#222834', 0.045, false);
    tube(ctx, S, [[0.18, -0.68], [0.18, -1.5], [0.3, -1.58]], '#6b7688', 0.11);
    cage([[-1.0, -0.5], [-0.96, -1.68], [-0.14, -1.68], [-0.08, -0.72]]);
    panel(ctx, S, [[-1.16, -1.7], [-1.0, -1.82, -0.6, -1.82], [0.0, -1.8, 0.04, -1.68]], color, paint, half, time, -1.84, -1.66);
    if (gas) { ctx.globalAlpha = 0.35; for (let i = 0; i < 3; i++) { const p = (time * 1.6 + i / 3) % 1; dot(ctx, (0.3 - p * 0.7) * S, (-1.62 - p * 0.7) * S, (0.08 + p * 0.14) * S, '#6b7280'); } ctx.globalAlpha = 1; }
  }
  if (['buggy', 'scoot', 'monster', 'rally'].includes(id)) glass(ctx, S, [[0.34, -0.44], [0.4, -0.86, 0.5, -0.8], [0.74, -0.42]]);
  if (id === 'scoot') tube(ctx, S, [[0.4, -0.18], [0.24, -0.4]], '#4b5563', 0.07);
  // door seam and handle
  if (!['bus', 'tractor', 'scoot'].includes(id)) {
    ctx.strokeStyle = shadeHex(color, -95); ctx.lineWidth = 0.025 * S; ctx.beginPath();
    ctx.moveTo(-0.46 * S, -0.34 * S); ctx.quadraticCurveTo(-0.5 * S, 0.14 * S, -0.3 * S, 0.16 * S); ctx.lineTo(0.3 * S, 0.16 * S); ctx.quadraticCurveTo(0.44 * S, 0.1 * S, 0.44 * S, -0.34 * S); ctx.stroke();
    box(ctx, chrome(ctx, -0.22 * S, -0.16 * S), 0.18 * S, -0.22 * S, 0.17 * S, 0.06 * S, 0.03 * S);
  }
  if (id === 'rally') {
    dot(ctx, -0.06 * S, -0.08 * S, 0.22 * S, '#fff');
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = `900 ${0.3 * S}px system-ui,sans-serif`; ctx.fillText('7', -0.06 * S, 0.02 * S);
  }
  if (id === 'jeep') {
    const sx = (L - 0.08) * S;
    dot(ctx, sx, -0.22 * S, 0.33 * S, orb(ctx, sx, -0.22 * S, 0.33 * S, '#4b5563', '#1f2430', '#090b10'));
    dot(ctx, sx, -0.22 * S, 0.15 * S, orb(ctx, sx, -0.22 * S, 0.15 * S, '#fff', '#a7b1bf', '#505a6a'));
  }

  lamp(ctx, S, id === 'bus' || id === 'tractor' ? R - 0.05 : half + 0.27, id === 'tractor' ? -0.52 : -0.1, 0.12, night);
  tail(ctx, S, L - 0.01, id === 'tractor' ? -0.44 : -0.22, brake);
  drawRoof(); drawFront(); drawMotor();

  wheel(0); wheel(1);
  fender(ctx, S, -half, wy[0], rearR + 0.12, id === 'tractor' ? shadeHex(color, -25) : '#222834');
  fender(ctx, S, half, wy[1], frontR + 0.12, id === 'tractor' ? shadeHex(color, -25) : '#222834');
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
