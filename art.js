// Toybox comic-arcade canvas renderer: biomes, roads, landmarks, cars, mods, costumes and FX.
import { DROP, RAMP_GAP, HATS, PAINTS, ENGINES, WHEELS, COLORS, makeTrack } from './shared.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const OUTLINE = '#141b2d';

const THEMES = [
  { prop: 'tree', weather: 'sun', far: '#93ab9c', mid: '#647f5c', edge: '#8fa862', flora: '#c9829a', skyTop: '#6f99bd', skyBot: '#dbe7e8', sun: '#f3dd9a', land: 'hills' },
  { prop: 'barn', weather: 'sun', far: '#a7b08c', mid: '#7f8a55', edge: '#a3a55f', flora: '#d6b45c', skyTop: '#7ba3c0', skyBot: '#ece7d4', sun: '#f1d792', land: 'hills' },
  { prop: 'cactus', weather: 'sun', far: '#cfab82', mid: '#b08257', edge: '#d9c08a', flora: '#c07d7d', skyTop: '#c9976e', skyBot: '#f0e2c6', sun: '#f6e2a8', land: 'pyramids' },
  { prop: 'pine', weather: 'sun', far: '#7f9aa4', mid: '#4b6a5d', edge: '#6d8a5a', flora: '#d2bf7a', skyTop: '#6e93a8', skyBot: '#d8e3df', sun: '#efe0a6', land: 'peaks' },
  { prop: 'rock', weather: 'sun', far: '#b98368', mid: '#955c46', edge: '#b97a58', flora: '#cf9c57', skyTop: '#b98670', skyBot: '#ecd8c8', sun: '#f0cf98', land: 'mesas' },
  { prop: 'snowpine', weather: 'snow', far: '#a8bccb', mid: '#8198ab', edge: '#f2f5f6', flora: null, skyTop: '#8aa6c2', skyBot: '#e9eef1', sun: '#f4eec9', land: 'peaks' },
  { prop: 'tower', weather: 'moon', far: '#222b45', mid: '#171d30', edge: '#79808c', flora: null, skyTop: '#0d1122', skyBot: '#394365', sun: '#dfe3ee', land: 'city' },
  { prop: 'deadtree', weather: 'fog', far: '#72806a', mid: '#505c42', edge: '#77854d', flora: '#a9b878', skyTop: '#6d7865', skyBot: '#c9d0b8', sun: '#e6e8c4', land: 'hills' },
  { prop: 'lava', weather: 'embers', far: '#4f302f', mid: '#361f1f', edge: '#6a5955', flora: null, skyTop: '#241619', skyBot: '#8c4a39', sun: '#d98a52', land: 'volcano' },
  { prop: 'dome', weather: 'stars', far: '#2b3048', mid: '#1b1f31', edge: '#c8cacf', flora: null, skyTop: '#05070f', skyBot: '#1d2540', sun: '#7c9cc4', land: 'craters' },
  { prop: 'marsrock', weather: 'sun', far: '#a36a52', mid: '#7c4837', edge: '#b9735a', flora: null, skyTop: '#96604f', skyBot: '#dcb198', sun: '#efd6ae', land: 'mesas' },
  { prop: 'snowpine', weather: 'snow', far: '#8299b3', mid: '#5f7691', edge: '#e8edf0', flora: null, skyTop: '#5f7fa6', skyBot: '#dde6ee', sun: '#f2ebc8', land: 'peaks' },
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

// ---------- painted sprites ----------
// Detailed art is painted once into an off-screen canvas, then stamped every frame.
const sprites = new Map();
function sprite(key, w, h, paint) {
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    sprites.set(key, c);
  }
  return c;
}
const seeded = (seed) => { let n = seed; return () => hash((n += 1.37)); };
const soft = (g, x, y, r, inner, outer, core = 0) => {
  const f = g.createRadialGradient(x, y, r * core, x, y, Math.max(0.1, r));
  f.addColorStop(0, inner); f.addColorStop(1, outer);
  g.fillStyle = f; g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); g.fill();
};

// A rough, tapering branch.
const branch = (g, x0, y0, x1, y1, w0, w1, color) => {
  const nx = -(y1 - y0), ny = x1 - x0, d = Math.hypot(nx, ny) || 1;
  g.fillStyle = color; g.beginPath();
  g.moveTo(x0 + (nx / d) * w0, y0 + (ny / d) * w0);
  g.quadraticCurveTo((x0 + x1) / 2 + (nx / d) * w0 * 0.7, (y0 + y1) / 2, x1 + (nx / d) * w1, y1 + (ny / d) * w1);
  g.lineTo(x1 - (nx / d) * w1, y1 - (ny / d) * w1);
  g.quadraticCurveTo((x0 + x1) / 2 - (nx / d) * w0 * 0.7, (y0 + y1) / 2, x0 - (nx / d) * w0, y0 - (ny / d) * w0);
  g.fill();
};
const bark = (g, r, cx, top, bottom, half) => {
  for (let i = 0; i < 90; i++) {
    const y = top + r() * (bottom - top), x = cx + (r() - 0.5) * half * 1.7;
    g.strokeStyle = r() > 0.62 ? '#c0a07a55' : '#1c100866'; g.lineWidth = 1 + r() * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y + 6 + r() * 16); g.stroke();
  }
};
const leaf = (g, x, y, len, turn, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, len, len * 0.46, turn, 0, Math.PI * 2); g.fill(); };

function broadleaf(variant) {
  return sprite(`tree${variant}`, 320, 380, (g) => {
    const r = seeded(40 + variant * 97);
    const trunk = g.createLinearGradient(140, 0, 190, 0);
    trunk.addColorStop(0, '#8a6a4a'); trunk.addColorStop(0.45, '#664a32'); trunk.addColorStop(1, '#34241a');
    branch(g, 160, 378, 160, 205, 19, 10, trunk);
    for (const [x, y] of [[92, 165], [226, 158], [132, 105], [196, 118]]) branch(g, 160, 252 - r() * 30, x, y, 8, 2, trunk);
    branch(g, 160, 372, 132, 379, 9, 2, '#4a3424'); branch(g, 162, 372, 192, 379, 9, 2, '#3a281c');
    bark(g, r, 160, 220, 370, 15);
    const blobs = [[160, 112, 88], [92, 158, 66], [232, 152, 68], [128, 196, 58], [200, 198, 60], [164, 66, 52], [102, 98, 50], [224, 94, 50]];
    const shades = ['#1f3a22', '#2d5230', '#3f6b38', '#578544', '#77a052', '#9dbb66'];
    // dark mass first, then thousands of leaves lit from the top left
    for (const [x, y, s] of blobs) soft(g, x, y + 8, s * 0.92, '#1c3320', '#1c332000', 0.6);
    for (let layer = 0; layer < 6; layer++) {
      for (const [x, y, s] of blobs) {
        for (let i = 0; i < 74 - layer * 7; i++) {
          const a = r() * Math.PI * 2, d = Math.sqrt(r()) * s * (1.04 - layer * 0.08);
          const px = x + Math.cos(a) * d - layer * s * 0.055, py = y + Math.sin(a) * d * 0.86 - layer * s * 0.075;
          const lit = Math.max(0, Math.min(5, Math.round(layer + (r() - 0.5) * 1.6 - (py - 150) / 130)));
          leaf(g, px, py, 5.5 + r() * 4.5, r() * Math.PI, shades[lit]);
        }
      }
    }
  });
}

function pineTree(snow, variant) {
  return sprite(`pine${snow}${variant}`, 240, 420, (g) => {
    const r = seeded(70 + variant * 53);
    branch(g, 120, 418, 120, 70, 12, 2, '#4a3424'); bark(g, r, 120, 340, 415, 10);
    for (let tier = 0; tier < 13; tier++) {
      const y = 365 - tier * 26.5, reach = 108 - tier * 7.4 + r() * 10;
      // solid boughs first, needles on top
      g.fillStyle = '#1d3b2c'; g.beginPath(); g.moveTo(120, y - 40);
      g.quadraticCurveTo(120 + reach * 0.4, y - 2, 120 + reach, y + 22);
      for (let t = 5; t >= -5; t--) g.lineTo(120 + (t / 6) * reach, y + (t % 2 ? 6 : 19) + Math.abs(t));
      g.lineTo(120 - reach, y + 22); g.quadraticCurveTo(120 - reach * 0.4, y - 2, 120, y - 40); g.fill();
      for (const side of [-1, 1]) {
        for (let i = 0; i < 120; i++) {
          const k = r(), x = 120 + side * k * reach, ly = y + k * k * 22 - (1 - k) * 12 + (r() - 0.5) * 12;
          const lit = side < 0 ? 1 : 0;
          g.strokeStyle = (lit ? ['#2f5a41', '#477754', '#63906a'] : ['#17332a', '#244837', '#335c43'])[Math.floor(r() * 3)];
          g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, ly); g.lineTo(x + side * (5 + r() * 9), ly + 5 + r() * 9); g.stroke();
        }
        if (snow) for (let i = 0; i < 16; i++) {
          const k = r() * 0.92, x = 120 + side * k * reach, ly = y + k * k * 20 - (1 - k) * 15;
          soft(g, x, ly, 5 + r() * 7, '#fbfdfff2', '#dbe6f000', 0.45);
        }
      }
    }
  });
}

function cactus(variant) {
  return sprite(`cactus${variant}`, 200, 380, (g) => {
    const r = seeded(11 + variant * 31);
    const limbPath = (pts, w) => {
      for (const [width, color] of [[w, '#3c5a38'], [w * 0.74, '#547a48'], [w * 0.34, '#769a5c']]) {
        g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x - (w - width) * 0.22, y) : g.moveTo(x - (w - width) * 0.22, y))); g.stroke();
      }
    };
    limbPath([[100, 380], [100, 50]], 48);
    limbPath([[92, 250], [44, 240], [42, 150 + variant * 20]], 30);
    limbPath([[108, 205], [158, 192], [158, 112 - variant * 14]], 28);
    for (let i = 0; i < 260; i++) {
      const y = 45 + r() * 325, x = 78 + r() * 44;
      g.fillStyle = '#e8e2b8aa'; g.fillRect(x, y, 1.6, 3);
    }
    if (variant === 1) for (let i = 0; i < 7; i++) leaf(g, 100 + Math.cos(i) * 10, 32 + Math.sin(i) * 7, 11, i * 0.9, '#c96f86');
  });
}

function bareTree(variant) {
  return sprite(`bare${variant}`, 300, 380, (g) => {
    const r = seeded(23 + variant * 41);
    const grow = (x, y, angle, len, w, depth) => {
      const x1 = x + Math.cos(angle) * len, y1 = y + Math.sin(angle) * len;
      branch(g, x, y, x1, y1, w, w * 0.6, depth > 3 ? '#45392a' : '#5a4b37');
      if (depth > 0) for (const turn of [-0.55, 0.5]) grow(x1, y1, angle + turn + (r() - 0.5) * 0.5, len * (0.68 + r() * 0.12), w * 0.6, depth - 1);
      else if (r() > 0.5) { g.strokeStyle = '#8e9c6288'; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(x1 + 6, y1 + 16, x1 + 2, y1 + 24 + r() * 14); g.stroke(); }
    };
    grow(150, 380, -Math.PI / 2, 130, 17, 5);
    bark(g, r, 150, 260, 375, 13);
  });
}

// Cumulus: many soft puffs, bright on top, cool grey underneath.
function cloud(variant) {
  return sprite(`cloud${variant}`, 520, 240, (g) => {
    const r = seeded(5 + variant * 19);
    const puffs = [];
    for (let i = 0; i < 70; i++) {
      const u = r() * 2 - 1, lift = (1 - u * u) * 78 * (0.6 + 0.4 * Math.sin(u * 5 + variant * 2));
      const size = 20 + (1 - Math.abs(u)) * 34 + r() * 14;
      puffs.push([260 + u * 180, 162 - r() * Math.max(6, lift), size]);
    }
    for (const [x, y, s] of puffs) soft(g, x, y + 10, s, '#b7c6d8cc', '#b7c6d800', 0.45);
    for (const [x, y, s] of puffs) soft(g, x - 4, y - 4, s * 0.86, '#edf2f8e6', '#edf2f800', 0.4);
    for (const [x, y, s] of puffs) if (y < 150) soft(g, x - s * 0.18, y - s * 0.28, s * 0.52, '#ffffffd9', '#ffffff00', 0.2);
    g.globalCompositeOperation = 'destination-out';
    const fade = g.createLinearGradient(0, 168, 0, 205);
    fade.addColorStop(0, '#0000'); fade.addColorStop(1, '#000f');
    g.fillStyle = fade; g.fillRect(0, 168, 520, 72);
  });
}

// A sun with a natural falloff instead of drawn spokes.
function drawSun(ctx, x, y, S, color) {
  const img = sprite(`sun${color}`, 512, 512, (g) => {
    const f = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    [[0, '#ffffff'], [0.11, '#fffdf2'], [0.13, `${color}f0`], [0.17, `${color}88`], [0.3, `${color}3a`], [0.55, `${color}16`], [1, `${color}00`]].forEach(([at, c]) => f.addColorStop(at, c));
    g.fillStyle = f; g.fillRect(0, 0, 512, 512);
  });
  ctx.drawImage(img, x - 4.6 * S, y - 4.6 * S, 9.2 * S, 9.2 * S);
}

// Soft puff used for exhaust smoke and kicked-up dust.
export function drawPuff(ctx, x, y, r, color, alpha) {
  const img = sprite(`puff${color}`, 128, 128, (g) => {
    const rr = seeded(3);
    for (let i = 0; i < 34; i++) {
      const a = rr() * Math.PI * 2, d = rr() * 34;
      soft(g, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 16 + rr() * 14, `${color}52`, `${color}00`, 0.1);
    }
  });
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

// Tileable grain so soil and road read as material, not flat paint.
function grain(ctx, kind) {
  const img = sprite(`grain-${kind}`, 256, 256, (g) => {
    const r = seeded(kind === 'soil' ? 8 : 9);
    const fine = kind === 'soil' ? 2600 : 4200;
    const wrap = (x, y, draw) => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) draw(x + dx, y + dy); };
    for (let i = 0; i < (kind === 'soil' ? 18 : 46); i++) { const x = r() * 256, y = r() * 256, s = 14 + r() * 34, c = r() > 0.5 ? '#ffffff' : '#000000'; wrap(x, y, (a, b) => soft(g, a, b, s, `${c}16`, `${c}00`)); }
    for (let i = 0; i < fine; i++) {
      g.fillStyle = r() > 0.55 ? '#fff4e038' : '#1a0e0650';
      const s = 0.7 + r() * 1.9; g.fillRect(r() * 254, r() * 254, s, s * 0.8);
    }
    if (kind === 'soil') for (let i = 0; i < 14; i++) { // buried stones
      const x = 12 + r() * 232, y = 12 + r() * 232, w = 2 + r() * r() * 9, turn = r() * 3;
      g.fillStyle = '#00000048'; g.beginPath(); g.ellipse(x + 1.5, y + 2, w, w * 0.62, turn, 0, 7); g.fill();
      g.fillStyle = r() > 0.5 ? '#b49a7c88' : '#8d857888'; g.beginPath(); g.ellipse(x, y, w, w * 0.62, turn, 0, 7); g.fill();
      g.fillStyle = '#ffffff30'; g.beginPath(); g.ellipse(x - w * 0.25, y - w * 0.22, w * 0.45, w * 0.22, turn, 0, 7); g.fill();
    }
  });
  return ctx.createPattern(img, 'repeat');
}
// Fill a shape with grain that stays fixed to the world as the camera moves.
function textured(ctx, view, kind, points, metresPerTile = 4, alpha = 1) {
  const k = (metresPerTile * view.S) / 256;
  const pattern = grain(ctx, kind);
  pattern.setTransform(new DOMMatrix([k, 0, 0, k, view.sx(0) % (256 * k), view.sy(0) % (256 * k)]));
  ctx.globalAlpha = alpha;
  poly(ctx, pattern, points);
  ctx.globalAlpha = 1;
}

function drawLandmarks(ctx, th, view, time) {
  const { W, H, S, camX } = view;
  const base = H * 0.56;
  const span = 18;
  for (let i = Math.floor((camX * 0.08) / span) - 1; i * span < camX * 0.08 + W / S + span; i++) {
    const px = (i * span - camX * 0.08) * S;
    const h = (3.4 + hash(i * 19) * 2.8) * S;
    if (th.land === 'pyramids') {
      poly(ctx, '#c29864', [[px - h * 0.9, base], [px, base - h * 0.88], [px + h * 0.9, base]]);
      poly(ctx, '#deb77e', [[px, base - h * 0.88], [px + h * 0.9, base], [px + h * 0.08, base]]);
    } else if (th.land === 'mesas') {
      poly(ctx, shadeHex(th.far, -18), [[px - h * 0.95, base], [px - h * 0.62, base - h * 0.72], [px + h * 0.62, base - h * 0.72], [px + h * 0.95, base]]);
      box(ctx, '#ffffff22', px - h * 0.6, base - h * 0.72, h * 1.2, 0.14 * S);
    } else if (th.land === 'peaks') {
      poly(ctx, shadeHex(th.far, -15), [[px - h * 0.9, base], [px, base - h * 1.05], [px + h * 0.9, base]]);
      poly(ctx, '#f8fbffdd', [[px - h * 0.34, base - h * 0.66], [px, base - h * 1.05], [px + h * 0.34, base - h * 0.66], [px + h * 0.1, base - h * 0.56], [px - h * 0.12, base - h * 0.72]]);
    } else if (th.land === 'volcano') {
      poly(ctx, '#2b1215', [[px - h * 1.1, base], [px - h * 0.3, base - h * 0.95], [px + h * 0.3, base - h * 0.95], [px + h * 1.1, base]]);
      const pulse = 0.7 + 0.3 * Math.sin(time * 2.5 + i);
      dot(ctx, px, base - h * 0.96, h * 0.25 * pulse, '#e06b3e66');
      poly(ctx, '#e17749', [[px - h * 0.28, base - h * 0.95], [px + h * 0.28, base - h * 0.95], [px + h * 0.12, base - h * 0.55], [px - h * 0.05, base - h * 0.72]]);
    } else if (th.land === 'city') {
      for (let b = 0; b < 3; b++) {
        const bw = (1.6 + hash(i * 7 + b) * 1.8) * S;
        const bh = (2.8 + hash(i * 11 + b) * 4.5) * S;
        const bx = px + b * 2.4 * S;
        box(ctx, b % 2 ? '#1f2543' : '#283055', bx, base - bh, bw, bh, 0.08 * S);
        if (hash(i + b * 3) > 0.4) box(ctx, '#e1cb5388', bx + bw * 0.2, base - bh + 0.4 * S, bw * 0.22, 0.3 * S);
        if (hash(i + b * 5) > 0.3) box(ctx, '#82c7e888', bx + bw * 0.56, base - bh + 0.9 * S, bw * 0.22, 0.3 * S);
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
  const trunk = (c = '#6e4c31') => {
    box(ctx, c, x - 0.15 * S, y - h * 0.58, 0.30 * S, h * 0.58, 0.07 * S, OUTLINE, ol);
    box(ctx, '#ffffff26', x - 0.09 * S, y - h * 0.54, 0.07 * S, h * 0.46, 0.03 * S);
  };
  const stamp = (img, height) => {
    const w = (height * img.width) / img.height;
    soft(ctx, x, y - 0.06 * S, w * 0.34, '#00000038', '#00000000');
    ctx.drawImage(img, x - w / 2, y - height, w, height + 0.05 * S);
  };
  const variant = Math.floor(k * 97) % 3;
  if (kind === 'tree') {
    stamp(broadleaf(variant), h * 1.5);
  } else if (kind === 'pine' || kind === 'snowpine') {
    stamp(pineTree(kind === 'snowpine', variant), h * 1.55);
  } else if (kind === 'cactus') {
    stamp(cactus(variant % 2), h * 1.15);
  } else if (kind === 'barn' && k > 0.55) {
    box(ctx, '#ca5d59', x - 1.1 * S, y - 1.5 * S, 2.2 * S, 1.5 * S, 0.08 * S, OUTLINE, ol);
    poly(ctx, '#712b2b', [[x - 1.32 * S, y - 1.42 * S], [x, y - 2.48 * S], [x + 1.32 * S, y - 1.42 * S]], OUTLINE, ol);
    box(ctx, '#fff6e0', x - 0.44 * S, y - 0.92 * S, 0.88 * S, 0.92 * S, 0.06 * S, '#712b2b', ol * 0.85);
    ctx.strokeStyle = '#712b2b'; ctx.lineWidth = ol;
    ctx.beginPath(); ctx.moveTo(x - 0.4 * S, y - 0.88 * S); ctx.lineTo(x + 0.4 * S, y); ctx.moveTo(x + 0.4 * S, y - 0.88 * S); ctx.lineTo(x - 0.4 * S, y); ctx.stroke();
    dot(ctx, x, y - 1.78 * S, 0.21 * S, '#f0dda3'); ring(ctx, x, y - 1.78 * S, 0.21 * S, OUTLINE, ol * 0.7);
  } else if (kind === 'barn') {
    for (let i = -1; i <= 1; i++) box(ctx, '#ccaf81', x + i * 0.64 * S, y - 0.90 * S, 0.17 * S, 0.90 * S, 0.05 * S, OUTLINE, ol * 0.75);
    box(ctx, '#ccaf81', x - 0.86 * S, y - 0.65 * S, 1.88 * S, 0.16 * S, 0.05 * S, OUTLINE, ol * 0.75);
    box(ctx, '#ccaf81', x - 0.86 * S, y - 0.35 * S, 1.88 * S, 0.16 * S, 0.05 * S, OUTLINE, ol * 0.75);
  } else if (kind === 'tower') {
    const tw = (1.35 + k * 0.6) * S, th = h * 1.7;
    box(ctx, '#283668', x - tw / 2, y - th, tw, th, 0.09 * S, '#14192e', ol);
    box(ctx, '#41559c', x - tw / 2 + ol, y - th + ol, tw * 0.26, th - ol * 2);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      if (hash(k * 97 + r * 7 + c * 13) > 0.3) {
        const lit = hash(k * 41 + r * 5 + c) > 0.5 ? '#e7cf6e' : '#82c7e8';
        box(ctx, lit, x - tw * 0.35 + c * tw * 0.28, y - th + (0.28 + r * 0.6) * S, tw * 0.19, 0.29 * S, 0.04 * S);
      }
    }
    dot(ctx, x, y - th - 0.13 * S, 0.12 * S, '#e55d5d');
  } else if (kind === 'deadtree') {
    stamp(bareTree(variant), h * 1.35);
  } else if (kind === 'dome') {
    ctx.fillStyle = '#82c7e8bb'; ctx.beginPath(); ctx.arc(x, y - 0.12 * S, h * 0.54, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = ol; ctx.stroke();
    ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 0.09 * S; ctx.beginPath(); ctx.arc(x, y - 0.12 * S, h * 0.38, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
    box(ctx, '#94a3b8', x - h * 0.60, y - 0.22 * S, h * 1.20, 0.26 * S, 0.08 * S, OUTLINE, ol);
    dot(ctx, x, y - h * 0.68, 0.11 * S, '#53b3dd');
  } else if (kind === 'lava') {
    poly(ctx, '#3a2727', [[x - h * 0.55, y], [x - h * 0.22, y - h * 0.50], [x + h * 0.22, y - h * 0.50], [x + h * 0.55, y]], '#1a1111', ol);
    poly(ctx, '#e17749', [[x - h * 0.19, y - h * 0.48], [x, y - h * 0.62], [x + h * 0.19, y - h * 0.48]]);
    dot(ctx, x, y - h * 0.54, h * 0.14, '#e7cf6e88');
  } else if (kind === 'marsrock') {
    poly(ctx, '#96513a', [[x - h * 0.50, y], [x - h * 0.26, y - h * 0.44], [x + h * 0.18, y - h * 0.52], [x + h * 0.52, y]], '#532a1d', ol);
    poly(ctx, '#d1896577', [[x - h * 0.26, y - h * 0.44], [x + h * 0.12, y - h * 0.50], [x - h * 0.04, y - h * 0.16]]);
  } else {
    poly(ctx, '#9c6342', [[x - h * 0.50, y], [x - h * 0.22, y - h * 0.42], [x + h * 0.16, y - h * 0.52], [x + h * 0.50, y]], '#4a2c1c', ol);
    poly(ctx, '#ce957477', [[x - h * 0.22, y - h * 0.42], [x + h * 0.12, y - h * 0.50], [x - h * 0.04, y - h * 0.15]]);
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
    drawSun(ctx, bx, by, S, th.sun);
  } else if (th.weather === 'moon') {
    dot(ctx, bx, by, S * 1.5, '#c2ccf42c');
    dot(ctx, bx, by, S * 0.90, '#f8fafc');
    dot(ctx, bx - 0.24 * S, by - 0.14 * S, S * 0.19, '#cbd5e1');
    dot(ctx, bx + 0.30 * S, by + 0.20 * S, S * 0.13, '#cbd5e1');
  } else if (th.weather === 'stars') {
    dot(ctx, bx, by, S * 1.65, '#5588dc28');
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-0.28);
    ctx.strokeStyle = '#95beecaa'; ctx.lineWidth = S * 0.18;
    ctx.beginPath(); ctx.ellipse(0, 0, S * 1.72, S * 0.36, 0, Math.PI, Math.PI * 2); ctx.stroke();
    dot(ctx, 0, 0, S * 0.98, '#5588dc');
    dot(ctx, -S * 0.24, -S * 0.18, S * 0.44, '#5fc986');
    dot(ctx, S * 0.26, S * 0.24, S * 0.28, '#39ae64');
    ctx.beginPath(); ctx.ellipse(0, 0, S * 1.72, S * 0.36, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
  } else if (th.weather === 'embers') {
    dot(ctx, bx, by, S * 1.8, '#e1774933');
    dot(ctx, bx, by, S * 1.0, '#e19349');
    dot(ctx, bx - 0.2 * S, by - 0.2 * S, S * 0.35, '#e7cf6e88');
  }

  // Clouds: far ones are small and faint, near ones large
  if (!night) {
    for (let i = 0; i < 8; i++) {
      const span = 34, near = (i % 3) / 2;
      const x = ((((hash(i) * span - camX * (0.03 + near * 0.05) - time * (0.16 + near * 0.22)) % span) + span) % span) * S - 8 * S;
      const y = H * (0.03 + hash(i + 3) * 0.2);
      const w = (3.4 + near * 3.6 + hash(i + 17) * 1.6) * S;
      ctx.globalAlpha = 0.75 + near * 0.25;
      ctx.drawImage(cloud(i % 4), x, y, w, w * 0.46);
    }
    ctx.globalAlpha = 1;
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

  birds(ctx, t, view, time);
  verge(ctx, t, view, time);

  // Roadside props
  for (let i = Math.floor(camX / 8.5) - 1; i * 8.5 < camX + W / S + 9; i++) {
    const wx = i * 8.5 + hash(i) * 5.2;
    if (wx > 8) prop(ctx, th.prop, sx(wx), sy(t.height(wx)) + 0.18 * S, S, hash(i + 31));
  }
}

// ---------- nature ----------
const oval = (ctx, x, y, rx, ry, color, turn = 0) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), turn, 0, Math.PI * 2); ctx.fill(); };
// One entry per road: surface finish and what grows or lies beside it.
const ROADS = [
  { surface: 'grass',   grass: ['#5d7d3c', '#769650', '#92aa62'], density: 5, rock: '#8d8a80', plants: ['flower', 'bush', 'rock'], birds: 'swallow' },
  { surface: 'gravel',  grass: ['#8c8a45', '#a9a055', '#c2b46a'], density: 5, rock: '#948b7a', plants: ['wheat', 'wheat', 'rock', 'bush'], birds: 'swallow' },
  { surface: 'sand',    grass: ['#a8945c', '#bba76c'], density: 1, rock: '#b8956a', plants: ['rock', 'bones', 'dry'], birds: 'hawk' },
  { surface: 'trail',   grass: ['#3f5a38', '#557247', '#6b8554'], density: 4, rock: '#79807a', plants: ['rock', 'log', 'mushroom', 'bush'], birds: 'crow' },
  { surface: 'stone',   grass: ['#99793f', '#ad8f52'], density: 1, rock: '#a66a4d', plants: ['boulder', 'rock', 'dry'], birds: 'hawk' },
  { surface: 'snow',    grass: ['#8a9183', '#a5ab9d'], density: 1, rock: '#8996a3', plants: ['rock', 'drift', 'drift'], birds: 'crow' },
  { surface: 'asphalt', grass: ['#4d5a45', '#5f6c52'], density: 1, rock: '#6b7078', plants: ['lamp', 'bush', 'rock'], birds: 'bat' },
  { surface: 'mud',     grass: ['#4c5a30', '#657240', '#7d8450'], density: 5, rock: '#6a6a55', plants: ['reed', 'reed', 'log', 'mushroom'], birds: 'crow' },
  { surface: 'basalt',  grass: [], density: 0, rock: '#4a4140', plants: ['boulder', 'rock', 'rock'], birds: 'bat' },
  { surface: 'dust',    grass: [], density: 0, rock: '#8d9096', plants: ['rock', 'boulder'], birds: null },
  { surface: 'gravel',  grass: [], density: 0, rock: '#94583f', plants: ['rock', 'boulder', 'rock'], birds: null },
  { surface: 'stone',   grass: ['#7f8a6a', '#95a07c'], density: 2, rock: '#7d858d', plants: ['boulder', 'rock', 'drift'], birds: 'hawk' },
];

function stone(ctx, x, y, w, h, color, seed) {
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI, k = 0.82 + hash(seed + i) * 0.3;
    pts.push([x + Math.cos(a) * w * k, y + Math.sin(a) * h * k]);
  }
  const g = ctx.createLinearGradient(x - w, y - h, x + w * 0.6, y);
  g.addColorStop(0, shadeHex(color, 45)); g.addColorStop(0.5, color); g.addColorStop(1, shadeHex(color, -45));
  poly(ctx, g, pts);
  poly(ctx, '#ffffff24', [pts[1], pts[2], pts[3], [x - w * 0.15, y - h * 0.4]]);
}

function tuft(ctx, x, y, S, colors, seed, time) {
  const sway = Math.sin(time * 1.8 + seed) * 0.035;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const k = hash(seed * 7 + i), bx = x + (i - 2.5) * 0.055 * S, h = (0.13 + k * 0.24) * S;
    ctx.strokeStyle = colors[i % colors.length]; ctx.lineWidth = Math.max(0.8, 0.03 * S);
    ctx.beginPath(); ctx.moveTo(bx, y);
    ctx.quadraticCurveTo(bx + (k - 0.5) * 0.08 * S, y - h * 0.65, bx + (k - 0.5 + sway * 4) * 0.22 * S, y - h);
    ctx.stroke();
  }
}

// Things standing just behind the road.
function verge(ctx, t, view, time) {
  const { W, S, camX, sx, sy } = view;
  const road = ROADS[t.index] || ROADS[0];
  for (let i = Math.floor(camX / 3.4) - 1; i * 3.4 < camX + W / S + 3; i++) {
    const wx = i * 3.4 + hash(i * 3 + t.index) * 2.2;
    if (wx < 9 || hash(i * 13) < 0.3) continue;
    const kind = road.plants[Math.floor(hash(i * 17) * road.plants.length)];
    const x = sx(wx), y = sy(t.height(wx)) - 0.04 * S, k = hash(i * 29);
    if (kind === 'rock' || kind === 'boulder') {
      const big = kind === 'boulder' ? 1.9 : 1;
      stone(ctx, x, y + 0.08 * S, (0.24 + k * 0.28) * S * big, (0.2 + k * 0.24) * S * big, road.rock, i);
      if (road.grass.length) tuft(ctx, x + 0.25 * S, y + 0.08 * S, S, road.grass, i, time);
    } else if (kind === 'bush') {
      for (const [dx, dy, r] of [[-0.3, -0.18, 0.28], [0.28, -0.16, 0.26], [0, -0.32, 0.36]]) {
        const cx = x + dx * S, cy = y + dy * S, rr = r * S * (0.8 + k * 0.5);
        const g = ctx.createRadialGradient(cx - rr * 0.4, cy - rr * 0.5, rr * 0.05, cx, cy, rr);
        g.addColorStop(0, shadeHex(road.grass[road.grass.length - 1] || '#7a8a5a', 30)); g.addColorStop(1, shadeHex(road.grass[0] || '#44532f', -25));
        dot(ctx, cx, cy, rr, g);
      }
    } else if (kind === 'flower') {
      for (let f = 0; f < 4; f++) {
        const fx = x + (f - 1.5) * 0.2 * S, h = (0.25 + hash(i + f) * 0.25) * S, color = ['#c98c9c', '#d3c37e', '#e9e6dc', '#9d93c4'][(i + f) & 3];
        ctx.strokeStyle = road.grass[0]; ctx.lineWidth = Math.max(0.8, 0.025 * S); ctx.beginPath(); ctx.moveTo(fx, y); ctx.lineTo(fx, y - h); ctx.stroke();
        for (let q = 0; q < 5; q++) dot(ctx, fx + Math.cos(q * 1.26) * 0.055 * S, y - h + Math.sin(q * 1.26) * 0.055 * S, 0.042 * S, color);
        dot(ctx, fx, y - h, 0.03 * S, '#a58142');
      }
    } else if (kind === 'wheat' || kind === 'reed' || kind === 'dry') {
      const reed = kind === 'reed', n = kind === 'dry' ? 5 : 9;
      for (let f = 0; f < n; f++) {
        const fx = x + (f - n / 2) * 0.09 * S, h = (reed ? 0.8 : kind === 'wheat' ? 0.55 : 0.3) * S * (0.7 + hash(i + f) * 0.6);
        const tip = fx + (Math.sin(time * 1.6 + wx + f) * 0.05 + (hash(f + i) - 0.5) * 0.18) * S;
        ctx.strokeStyle = reed ? '#6f7745' : '#b39d5a'; ctx.lineWidth = Math.max(0.8, 0.025 * S);
        ctx.beginPath(); ctx.moveTo(fx, y); ctx.quadraticCurveTo(fx, y - h * 0.6, tip, y - h); ctx.stroke();
        if (kind !== 'dry') oval(ctx, tip, y - h, 0.035 * S, (reed ? 0.11 : 0.09) * S, reed ? '#5d422a' : '#cdb56a');
      }
    } else if (kind === 'log') {
      box(ctx, '#6b4c33', x - 0.7 * S, y - 0.3 * S, 1.3 * S, 0.32 * S, 0.14 * S);
      box(ctx, '#ffffff1f', x - 0.6 * S, y - 0.27 * S, 1.05 * S, 0.07 * S, 0.03 * S);
      oval(ctx, x + 0.6 * S, y - 0.14 * S, 0.1 * S, 0.16 * S, '#c0a078'); ring(ctx, x + 0.6 * S, y - 0.14 * S, 0.06 * S, '#8a6a48', 0.02 * S);
    } else if (kind === 'mushroom') {
      for (const [dx, sc] of [[0, 1], [0.3, 0.65]]) {
        box(ctx, '#e3dac6', x + (dx - 0.05 * sc) * S, y - 0.2 * sc * S, 0.1 * sc * S, 0.22 * sc * S, 0.04 * S);
        ctx.fillStyle = '#a65b45'; ctx.beginPath(); ctx.ellipse(x + dx * S, y - 0.19 * sc * S, 0.18 * sc * S, 0.14 * sc * S, 0, Math.PI, 0); ctx.fill();
        dot(ctx, x + (dx - 0.05) * S, y - 0.27 * sc * S, 0.025 * sc * S, '#eee6d4');
      }
    } else if (kind === 'bones') {
      ctx.strokeStyle = '#e6dcc4'; ctx.lineWidth = 0.07 * S; ctx.lineCap = 'round';
      for (let f = 0; f < 4; f++) { ctx.beginPath(); ctx.arc(x + f * 0.17 * S, y, 0.24 * S, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke(); }
      oval(ctx, x - 0.4 * S, y - 0.1 * S, 0.16 * S, 0.13 * S, '#e6dcc4'); dot(ctx, x - 0.44 * S, y - 0.12 * S, 0.035 * S, '#5a4a34');
    } else if (kind === 'drift') {
      oval(ctx, x, y + 0.06 * S, (0.6 + k * 0.6) * S, (0.18 + k * 0.14) * S, '#eef2f5');
      oval(ctx, x + 0.2 * S, y + 0.1 * S, 0.5 * S, 0.1 * S, '#c8d4de');
    } else if (kind === 'lamp' && i % 3 === 0) {
      box(ctx, '#3b4150', x - 0.05 * S, y - 3 * S, 0.1 * S, 3 * S, 0.04 * S);
      box(ctx, '#3b4150', x - 0.05 * S, y - 3 * S, 0.6 * S, 0.09 * S, 0.04 * S);
      const glow = ctx.createRadialGradient(x + 0.55 * S, y - 2.88 * S, 0.05 * S, x + 0.55 * S, y - 2.88 * S, 1.2 * S);
      glow.addColorStop(0, '#f1dca788'); glow.addColorStop(1, '#f1dca700');
      dot(ctx, x + 0.55 * S, y - 2.88 * S, 1.2 * S, glow);
      dot(ctx, x + 0.55 * S, y - 2.89 * S, 0.09 * S, '#f5e8bf');
    }
  }
}

// A few birds crossing the sky, wings beating and gliding.
function birds(ctx, t, view, time) {
  const { W, H, S, camX } = view;
  const kind = (ROADS[t.index] || ROADS[0]).birds;
  if (!kind) return;
  const count = kind === 'hawk' ? 3 : kind === 'bat' ? 6 : 7;
  const size = (kind === 'hawk' ? 0.62 : kind === 'crow' ? 0.4 : 0.3) * S;
  for (let i = 0; i < count; i++) {
    const span = W + 8 * S, flock = Math.floor(i / 3);
    const x = ((((flock * 0.43 + 0.5) * span + (i % 3) * 1.15 * S + time * (0.8 + flock * 0.35) * S - camX * 0.12 * S) % span) + span) % span - 4 * S;
    const y = H * (0.13 + flock * 0.075) + (i % 3) * 0.42 * S + Math.sin(time * 1.3 + i * 2) * 0.22 * S;
    const glide = kind === 'hawk' && Math.sin(time * 0.7 + i) > -0.2;
    const flap = glide ? -0.22 : Math.sin(time * (kind === 'bat' ? 13 : kind === 'hawk' ? 5 : 8) + i * 1.7) * 0.62;
    const color = kind === 'hawk' ? '#4d3a2c' : kind === 'bat' ? '#1d1a24' : kind === 'crow' ? '#262a31' : '#3c4a5c';
    for (const side of [-1, 1]) {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y - size * 0.1);
      ctx.quadraticCurveTo(x + side * size * 0.55, y - size * (flap + 0.34), x + side * size * 1.15, y - size * flap);
      if (kind === 'bat') { ctx.quadraticCurveTo(x + side * size * 0.86, y - size * flap * 0.5, x + side * size * 0.72, y + size * (0.16 - flap * 0.4)); ctx.quadraticCurveTo(x + side * size * 0.5, y - size * 0.04, x + side * size * 0.32, y + size * 0.16); ctx.lineTo(x, y + size * 0.1); }
      else ctx.quadraticCurveTo(x + side * size * 0.6, y - size * (flap * 0.45 - 0.1), x, y + size * 0.13);
      ctx.fill();
    }
    oval(ctx, x + size * 0.05, y, size * 0.27, size * 0.12, color);
    dot(ctx, x + size * 0.3, y - size * 0.05, size * 0.09, color);
    poly(ctx, '#b6955c', [[x + size * 0.37, y - size * 0.08], [x + size * 0.5, y - size * 0.04], [x + size * 0.37, y]]);
    poly(ctx, color, [[x - size * 0.2, y], [x - size * 0.48, y - size * 0.07], [x - size * 0.45, y + size * 0.1]]);
  }
}

// The road itself: a band of the right material with its own texture.
function roadSurface(ctx, t, view, top, time) {
  const { W, S, camX, sx, sy } = view;
  const road = ROADS[t.index] || ROADS[0];
  const edge = (dy) => top.map(([x, y]) => [x, y + dy * S]);
  const band = (from, to, color) => poly(ctx, color, [...edge(from), ...edge(to).reverse()]);
  const stroke = (color, width, dy, dash = []) => {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width * S; ctx.lineJoin = 'round'; ctx.setLineDash(dash.map((d) => d * S));
    ctx.beginPath(); edge(dy).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore();
  };
  // scatter small things across the width of the road, fixed to world positions
  const scatter = (step, seed, draw) => {
    for (let i = Math.floor(camX / step) - 1; i * step < camX + W / S + step; i++) {
      const wx = i * step + hash(i * 5 + seed) * step * 0.9;
      draw(sx(wx), sy(t.height(wx)), hash(i * 11 + seed), hash(i * 7 + seed), i);
    }
  };
  const base = {
    grass: '#9a7b52', gravel: t.index === 10 ? '#99604a' : '#a08a69', sand: '#cfae74', trail: '#7d6247', stone: t.index === 4 ? '#a86c4c' : '#868d92',
    snow: '#dfe8ee', asphalt: '#454a52', mud: '#5c4a31', basalt: '#3b3434', dust: '#9b9da3',
  }[road.surface];
  band(0.4, 0.98, '#0000001c');
  band(0.5, 0.78, '#0000002a');
  band(-0.03, 0.6, shadeHex(base, -26));
  band(-0.03, 0.46, shadeHex(base, -10));
  band(-0.03, 0.3, base);
  band(0.05, 0.19, shadeHex(base, 12));
  textured(ctx, view, 'road', [...edge(-0.03), ...edge(0.6).reverse()], 2.6, road.surface === 'snow' ? 0.3 : 0.85);
  stroke(shadeHex(base, 45), 0.045, -0.005);
  stroke('#00000040', 0.05, 0.6);

  if (road.surface === 'asphalt') {
    scatter(0.25, 3, (x, y, a, b) => dot(ctx, x, y + (0.05 + a * 0.44) * S, 0.018 * S, b > 0.5 ? '#ffffff30' : '#00000040'));
    stroke('#c6b57c', 0.055, 0.25, [1.1, 0.9]);
    stroke('#d9dde2', 0.04, 0.05);
    stroke('#7b8088', 0.1, 0.58);
  } else if (road.surface === 'stone') {
    scatter(1.5, 5, (x, y, a) => {
      ctx.strokeStyle = shadeHex(base, -55); ctx.lineWidth = Math.max(0.8, 0.028 * S);
      ctx.beginPath(); ctx.moveTo(x, y + 0.02 * S); ctx.lineTo(x + (a - 0.5) * 0.35 * S, y + 0.24 * S); ctx.lineTo(x + (a - 0.3) * 0.2 * S, y + 0.52 * S); ctx.stroke();
    });
    scatter(0.6, 9, (x, y, a, b) => oval(ctx, x, y + (0.1 + a * 0.36) * S, (0.05 + b * 0.09) * S, 0.035 * S, b > 0.5 ? '#ffffff26' : '#00000030'));
  } else if (road.surface === 'snow') {
    stroke('#b6c7d4', 0.06, 0.17, [2.4, 0.15]); stroke('#b6c7d4', 0.06, 0.36, [1.7, 0.2]);
    scatter(1.3, 2, (x, y, a) => oval(ctx, x, y + (0.08 + a * 0.3) * S, 0.22 * S, 0.035 * S, '#ffffffd0'));
    scatter(0.8, 4, (x, y, a) => dot(ctx, x, y + (0.04 + a * 0.4) * S, 0.02 * S * (1 + Math.sin(time * 3 + x)), '#ffffff'));
  } else if (road.surface === 'sand' || road.surface === 'dust') {
    scatter(0.75, 6, (x, y, a, b) => {
      ctx.strokeStyle = b > 0.5 ? '#ffffff42' : '#00000026'; ctx.lineWidth = Math.max(0.6, 0.026 * S);
      ctx.beginPath(); ctx.arc(x, y + (0.16 + a * 0.4) * S, 0.24 * S, Math.PI * 1.28, Math.PI * 1.72); ctx.stroke();
    });
    if (road.surface === 'dust') scatter(2.7, 8, (x, y, a) => { oval(ctx, x, y + 0.2 * S, (0.18 + a * 0.24) * S, 0.07 * S, '#00000042'); oval(ctx, x, y + 0.22 * S, (0.13 + a * 0.18) * S, 0.035 * S, '#ffffff38'); });
  } else {
    // loose earth: pebbles, wheel ruts
    scatter(road.surface === 'gravel' ? 0.22 : 0.45, 1, (x, y, a, b) => oval(ctx, x, y + (0.05 + a * 0.44) * S, (0.025 + b * 0.05) * S, (0.018 + b * 0.03) * S, b > 0.55 ? '#d9cbb070' : '#2b1d1060'));
    stroke('#0000001c', 0.13, 0.15); stroke('#0000001c', 0.13, 0.4); stroke('#ffffff14', 0.03, 0.23); stroke('#ffffff14', 0.03, 0.48);
  }
  if (road.surface === 'mud') scatter(3.6, 12, (x, y, a) => {
    oval(ctx, x, y + 0.16 * S, (0.35 + a * 0.5) * S, 0.075 * S, '#56605a');
    oval(ctx, x - 0.08 * S, y + 0.14 * S, (0.18 + a * 0.24) * S, 0.022 * S, '#c4d0c470');
  });
  if (road.surface === 'basalt') scatter(2.2, 13, (x, y, a, b) => {
    const pulse = 0.65 + 0.35 * Math.sin(time * 2 + b * 9);
    ctx.globalAlpha = pulse; ctx.strokeStyle = '#c77245'; ctx.lineWidth = 0.045 * S;
    ctx.beginPath(); ctx.moveTo(x - 0.3 * S, y + 0.14 * S); ctx.lineTo(x - 0.05 * S, y + (0.22 + a * 0.2) * S); ctx.lineTo(x + 0.28 * S, y + (0.14 + b * 0.22) * S); ctx.stroke(); ctx.globalAlpha = 1;
  });
  if (road.surface === 'trail') scatter(1.9, 14, (x, y, a) => { ctx.strokeStyle = '#49331f'; ctx.lineWidth = 0.08 * S; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 0.3 * S, y + 0.14 * S); ctx.quadraticCurveTo(x, y - 0.02 * S, x + (0.2 + a * 0.2) * S, y + 0.24 * S); ctx.stroke(); });

  // grass along both edges, and a few stones on the near bank
  if (road.density) {
    const step = 2.4 / road.density;
    if (road.surface === 'grass') scatter(0.3, 21, (x, y, a) => oval(ctx, x, y + 0.01 * S, 0.22 * S, (0.055 + a * 0.03) * S, road.grass[1]));
    scatter(step, 22, (x, y, a, b, i) => { if (a > 0.25) tuft(ctx, x, y + 0.04 * S, S * 0.8, road.grass, i, time); });
    scatter(step, 23, (x, y, a, b, i) => tuft(ctx, x, y + (0.66 + b * 0.1) * S, S, road.grass, i + 500, time));
  }
  scatter(2.1, 31, (x, y, a, b, i) => { if (b > 0.45) stone(ctx, x, y + (0.74 + a * 0.5) * S, (0.1 + a * 0.16) * S, (0.08 + a * 0.11) * S, road.rock, i); });
}

export function ground(ctx, t, view, time = 0) {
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

  textured(ctx, view, 'soil', [[-10, H], ...top, [W + 10, H]], 7);
  const shadow = ctx.createLinearGradient(0, H * 0.6, 0, H);
  shadow.addColorStop(0, '#00000000'); shadow.addColorStop(1, '#00000055');
  poly(ctx, shadow, [[-10, H], ...top, [W + 10, H]]);

  roadSurface(ctx, t, view, top, time);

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
      poly(ctx, '#e1c049', [[px - 0.68 * S, py - 1.22 * S], [px, py - 2.38 * S], [px + 0.68 * S, py - 1.22 * S]], OUTLINE, 0.065 * S);
      ctx.fillStyle = OUTLINE; ctx.textAlign = 'center'; ctx.font = `900 ${0.65 * S}px system-ui,sans-serif`; ctx.fillText('▲', px, py - 1.44 * S);
    }
    const rampStart = x - 12;
    if (rampStart < camX + W / S + 10 && rampStart + 14 > camX - 4) {
      for (let k = 0; k < 5; k++) {
        const rx = rampStart + k * 2.5;
        dot(ctx, sx(rx), sy(t.height(rx)) + 0.15 * S, 0.18 * S, k % 2 ? '#e1c049' : '#db6724');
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
  dot(ctx, px, py - 3.75 * S, 0.19 * S, '#e1c049'); ring(ctx, px, py - 3.75 * S, 0.19 * S, OUTLINE, 0.045 * S);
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
  dot(ctx, px, py - 3.95 * S, 0.20 * S, reached ? '#5fc986' : '#e1c049'); ring(ctx, px, py - 3.95 * S, 0.20 * S, OUTLINE, 0.045 * S);
  box(ctx, reached ? '#39ae64' : '#d4962c', px - 0.08 * S, py - 3.8 * S + wave * 0.3, 2.4 * S, 0.96 * S, 0.18 * S, OUTLINE, 0.06 * S);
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
      if (weather === 'embers') dot(ctx, x, y, r * 2.2, '#e1774938');
      dot(ctx, x, y, r, weather === 'snow' ? '#fffffff2' : '#e5c061f2');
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
      dot(ctx, fx, fy, 0.19 * S * glow, '#cfe99d44');
      dot(ctx, fx, fy, 0.06 * S, '#e4f2c5');
    }
  }
}

export function coin(ctx, x, y, S, time) {
  y += Math.sin(time * 4.2 + x * 0.02) * 0.09 * S;
  const w = Math.max(0.20, Math.abs(Math.cos(time * 3.8 + x * 0.015)));
  dot(ctx, x, y, 0.56 * S, '#e7cf6e28');
  ctx.save(); ctx.translate(x, y); ctx.scale(w, 1);
  const face = (r, stops, flip = 1) => {
    const g = ctx.createLinearGradient(-r * flip, -r * flip, r * flip, r * flip);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  };
  dot(ctx, 0.08 * S, 0, 0.40 * S, '#774e13');
  dot(ctx, 0, 0, 0.40 * S, face(0.4 * S, ['#f2eaae', '#ddb242', '#9c5621', '#e1c159']));
  dot(ctx, 0, 0, 0.29 * S, face(0.29 * S, ['#f2eaae', '#ddb242', '#9c5621'], -1));
  ctx.fillStyle = '#f1e7a7'; ctx.textAlign = 'center'; ctx.font = `900 ${0.36 * S}px system-ui,sans-serif`;
  ctx.fillText('★', 0, 0.12 * S);
  ctx.fillStyle = '#ffffffcc'; ctx.beginPath(); ctx.ellipse(-0.15 * S, -0.2 * S, 0.11 * S, 0.055 * S, -0.75, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function fuelCan(ctx, x, y, S, time) {
  y += Math.sin(time * 3.4) * 0.14 * S;
  // jerrycan
  dot(ctx, x, y + 0.48 * S, 0.9 * S, '#e8737326');
  const ol = Math.max(1, 0.035 * S);
  const red = ctx.createLinearGradient(x - 0.45 * S, y, x + 0.45 * S, y + S);
  ['#eb9186', '#c5463a', '#9c2d23', '#5e1914'].forEach((c, n) => red.addColorStop(n / 3, c));
  const silver = ctx.createLinearGradient(0, y - 0.3 * S, 0, y);
  silver.addColorStop(0, '#ffffff'); silver.addColorStop(1, '#6b7688');
  box(ctx, '#7c251d', x - 0.34 * S, y - 0.2 * S, 0.5 * S, 0.3 * S, 0.1 * S, INK, ol);
  box(ctx, '#330e0b', x - 0.25 * S, y - 0.11 * S, 0.32 * S, 0.1 * S, 0.05 * S);
  box(ctx, silver, x + 0.2 * S, y - 0.24 * S, 0.2 * S, 0.3 * S, 0.06 * S, INK, ol);
  box(ctx, red, x - 0.45 * S, y, 0.9 * S, 1.0 * S, 0.17 * S, INK, ol);
  ctx.lineCap = 'round';
  for (const [color, dy] of [['#5e1914', 0], ['#ed9d92', 0.05]]) {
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
  spiked: ['#ee9c95', '#b34040', '#541a1c'], gold: ['#f4edbd', '#d2a92c', '#694911'],
};
export function drawWheel(ctx, id, r, spin, tires = 0, kind = 'car') {
  id = known(WHEELS, id);
  const [hi, mid, lo] = RIMS[id];
  const thin = kind === 'bicycle', slim = thin || kind === 'moto';
  const rimR = r * (thin ? 0.82 : slim ? 0.68 : 0.6);
  if (id === 'neon') { ctx.globalAlpha = 0.28; dot(ctx, 0, 0, r * 1.24, '#3fbed1'); ctx.globalAlpha = 1; }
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
  if (!thin) ring(ctx, 0, 0, r * 0.83, tires >= 8 ? '#e1c049' : tires >= 5 ? '#53b3dd' : tires >= 2 ? '#e8edf4' : '#49505f', r * (tires >= 2 ? 0.045 : 0.028));
  // rim well and brake disc
  dot(ctx, 0, 0, rimR, orb(ctx, 0, 0, rimR, '#5b6475', '#252b38', '#0a0c12'));
  if (!thin) {
    dot(ctx, 0, 0, rimR * 0.66, orb(ctx, 0, 0, rimR * 0.66, '#cfd6df', '#7d8795', '#3b4250'));
    box(ctx, '#c14a43', -rimR * 0.74, -rimR * 0.3, rimR * 0.22, rimR * 0.6, rimR * 0.09);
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
  if (id === 'neon') ring(ctx, 0, 0, rimR * 0.95, '#3fbed1', r * 0.06);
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
    block(-0.3, -0.44, 0.58, 0.23, paintFill(ctx, '#be4040', -0.44 * S, -0.21 * S), 0.09);
    for (let i = 0; i < 4; i++) pipe([[-0.22 + i * 0.13, -0.44], [-0.18 + i * 0.13, -0.57], [0.3, -0.58]]);
    pulley(0.3, -0.1, 0.09);
  } else if (id === 'turbo') {
    block(-0.36, -0.28, 0.54, 0.28, metal()); fins(-0.3, -0.42, 0.4, 2);
    pipe([[-0.3, -0.42], [-0.24, -0.6], [0.06, -0.6], [0.2, -0.44]]);
    pulley(0.22, -0.32, 0.24);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; tube(ctx, S, [[0.22, -0.32], [0.22 + Math.cos(a) * 0.15, -0.32 + Math.sin(a) * 0.15]], '#699fe2', 0.03, false); }
    dot(ctx, 0.22 * S, -0.32 * S, 0.06 * S, '#eef2f7');
  } else if (id === 'v8') {
    block(-0.4, -0.22, 0.8, 0.22, metal());
    for (const side of [-1, 1]) shape(ctx, S, [[side * 0.04, -0.2], [side * 0.14, -0.52], [side * 0.36, -0.46], [side * 0.3, -0.2]], paintFill(ctx, '#be4040', -0.52 * S, -0.2 * S));
    for (let i = 0; i < 4; i++) { pipe([[-0.34 + i * 0.07, -0.34], [-0.4 + i * 0.07, -0.06]]); }
    block(-0.18, -0.64, 0.36, 0.17, metal(), 0.06);
    block(-0.15, -0.79, 0.36, 0.16, chrome(ctx, -0.79 * S, -0.63 * S), 0.07); dot(ctx, 0.17 * S, -0.71 * S, 0.045 * S, '#151a26');
    pulley(0.4, -0.12, 0.09);
  } else if (id === 'ev') {
    block(-0.4, -0.42, 0.8, 0.42, lin(ctx, 0, -0.42 * S, 0, 0, ['#9ae6d7', '#208178', '#10443f']), 0.12);
    for (let i = 0; i < 5; i++) box(ctx, '#00000033', (-0.3 + i * 0.13) * S, -0.4 * S, 0.035 * S, 0.38 * S, 0.015 * S);
    shape(ctx, S, [[0.04, -0.37], [-0.14, -0.17], [-0.01, -0.18], [-0.06, -0.04], [0.15, -0.25], [0.01, -0.23]], '#e1cb53', '#694911', 0.02);
    tube(ctx, S, [[-0.28, -0.42], [-0.2, -0.54], [0.2, -0.54], [0.28, -0.42]], '#d97936', 0.06);
  }
  for (let i = 0; i < Math.floor(tune / 2); i++) dot(ctx, (-0.24 + i * 0.16) * S, -0.05 * S, 0.045 * S, tune >= 8 ? '#53b3dd' : '#e1c049');
}

// ---------- the driver ----------
const SKIN = ['#f4d8bd', '#ddaf8e', '#a96a48'];
function head(ctx, S, x, y, hatId, time, gas) {
  const r = 0.25 * S, px = x * S, py = y * S;
  const flap = Math.sin(time * (gas ? 18 : 9)) * 0.06;
  shape(ctx, S, [[x - 0.1, y + 0.24], [x - 0.34, y + 0.17 + flap, x - 0.66, y + 0.22 + flap], [x - 0.52, y + 0.31], [x - 0.64, y + 0.42 + flap], [x - 0.34, y + 0.35, x - 0.06, y + 0.34]],
    lin(ctx, (x - 0.6) * S, 0, x * S, 0, ['#d45050', '#a33232']), '#712b2b', 0.02);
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
  ctx.fillStyle = orb(ctx, px - r * 0.3, py - r * 0.3, r * 1.2, '#7a5236', '#4a2e1c', '#20150e');
  ctx.beginPath(); ctx.arc(px, py, r * 1.04, Math.PI * 0.7, Math.PI * 1.7);
  ctx.quadraticCurveTo(px - r * 0.2, py - r * 0.5, px - r * 0.34, py + r * 0.34); ctx.fill();
  dot(ctx, px - r * 0.12, py + r * 0.14, r * 0.2, SKIN[1]); ring(ctx, px - r * 0.12, py + r * 0.14, r * 0.11, '#b5745060', r * 0.06);
  // eye, brow, mouth, cheek
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(px + r * 0.56, py - r * 0.1, r * 0.17, r * 0.12, 0, 0, 7); ctx.fill();
  dot(ctx, px + r * 0.62, py - r * 0.09, r * 0.1, '#2e2014'); dot(ctx, px + r * 0.59, py - r * 0.13, r * 0.035, '#fff');
  ctx.strokeStyle = '#4a2e1c'; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.1;
  ctx.beginPath(); ctx.moveTo(px + r * 0.36, py - r * 0.33); ctx.quadraticCurveTo(px + r * 0.6, py - r * 0.42, px + r * 0.82, py - r * 0.3); ctx.stroke();
  ctx.strokeStyle = '#8c4a3a'; ctx.lineWidth = r * 0.08;
  ctx.beginPath(); ctx.moveTo(px + r * 0.54, py + r * 0.56); ctx.quadraticCurveTo(px + r * 0.76, py + r * 0.64, px + r * 0.92, py + r * 0.5); ctx.stroke();
  ctx.globalAlpha = 0.35; dot(ctx, px + r * 0.42, py + r * 0.28, r * 0.17, '#da7571'); ctx.globalAlpha = 1;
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
    dome(y - r * 0.28, r * 1.08, Math.PI, 0, '#ec8d8d', '#c33f3f', '#712b2b');
    box(ctx, lin(ctx, 0, y - r * 0.4, 0, y - r * 0.12, ['#d45050', '#7f2d2d']), x + r * 0.55, y - r * 0.44, r * 1.15, r * 0.24, r * 0.12, INK, ol);
    dot(ctx, x, y - r * 1.35, r * 0.13, '#e1c049');
  } else if (id === 'helmet') {
    ctx.fillStyle = orb(ctx, x, y - r * 0.35, r * 1.45, '#f1b1a7', '#c95149', '#6d2421');
    ctx.beginPath(); ctx.arc(x - r * 0.04, y - r * 0.1, r * 1.26, Math.PI * 0.8, Math.PI * 1.93);
    ctx.quadraticCurveTo(x + r * 0.45, y - r * 0.6, x + r * 0.02, y - r * 0.3);
    ctx.quadraticCurveTo(x - r * 0.05, y + r * 0.6, x - r * 0.62, y + r * 0.78); ctx.closePath(); ctx.fill(); line();
    ctx.strokeStyle = '#ffffffd0'; ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.arc(x - r * 0.04, y - r * 0.1, r * 0.98, Math.PI * 1.08, Math.PI * 1.7); ctx.stroke();
    // goggles
    box(ctx, '#2b3242', x - r * 0.75, y - r * 0.62, r * 1.5, r * 0.2, r * 0.08);
    box(ctx, lin(ctx, x + r * 0.4, y - r * 0.8, x + r * 1.25, y - r * 0.2, ['#f0fbff', '#53b3dd', '#1a4869']), x + r * 0.4, y - r * 0.78, r * 0.82, r * 0.52, r * 0.24, '#d1d8e2', ol * 1.6);
  } else if (id === 'cowboy') {
    ctx.fillStyle = orb(ctx, x, y - r * 1.3, r * 1.4, '#c5976b', '#895b34', '#4f3018');
    ctx.beginPath(); ctx.moveTo(x - r * 0.9, y - r * 0.7); ctx.bezierCurveTo(x - r * 0.95, y - r * 2.4, x - r * 0.1, y - r * 1.75, x, y - r * 1.75);
    ctx.bezierCurveTo(x + r * 0.1, y - r * 1.75, x + r * 0.95, y - r * 2.4, x + r * 0.9, y - r * 0.7); ctx.closePath(); ctx.fill(); line();
    box(ctx, '#331c0d', x - r * 0.92, y - r * 1.08, r * 1.84, r * 0.26);
    ctx.fillStyle = lin(ctx, 0, y - r, 0, y - r * 0.4, ['#a7784e', '#5e3a1d']);
    ctx.beginPath(); ctx.moveTo(x - r * 1.95, y - r * 1.05); ctx.quadraticCurveTo(x, y - r * 0.35, x + r * 1.95, y - r * 1.05); ctx.quadraticCurveTo(x, y + r * 0.02, x - r * 1.95, y - r * 1.05); ctx.fill(); line();
  } else if (id === 'wizard') {
    ctx.fillStyle = lin(ctx, x - r, 0, x + r, 0, ['#a58ee8', '#7241c0', '#3d1f67']);
    ctx.beginPath(); ctx.moveTo(x - r * 1.12, y - r * 0.6); ctx.quadraticCurveTo(x - r * 0.3, y - r * 1.8, x - r * 0.75, y - r * 3.2);
    ctx.quadraticCurveTo(x + r * 0.5, y - r * 2.3, x + r * 1.15, y - r * 0.6); ctx.closePath(); ctx.fill(); line();
    box(ctx, lin(ctx, 0, y - r * 0.8, 0, y - r * 0.45, ['#8353d4', '#361d5e']), x - r * 1.55, y - r * 0.8, r * 3.1, r * 0.32, r * 0.16, INK, ol);
    dot(ctx, x - r * 0.1, y - r * 1.55, r * 0.2, '#e1c049'); dot(ctx, x + r * 0.38, y - r * 1.05, r * 0.13, '#ece08d');
  } else if (id === 'ninja') {
    dome(y - r * 0.18, r * 1.05, Math.PI * 0.98, Math.PI * 2.02, '#6b7688', '#2b3242', '#10141f');
    shape(ctx, 1, [[x - r, y - r * 0.45], [x - r * 2.5, y - r * 1.0], [x - r * 2.1, y - r * 0.4], [x - r * 2.45, y - r * 0.05]], '#c33f3f', '#712b2b', ol);
    box(ctx, '#c33f3f', x - r * 1.05, y - r * 0.58, r * 2.1, r * 0.26, r * 0.08);
    box(ctx, chrome(ctx, y - r * 0.66, y - r * 0.3), x + r * 0.3, y - r * 0.66, r * 0.62, r * 0.38, r * 0.08, INK, ol);
  } else if (id === 'crown') {
    poly(ctx, lin(ctx, x - r, y - r * 2, x + r, y - r * 0.6, ['#f4edbd', '#dab935', '#8b5e1d', '#e1cb53']), [[x - r * 1.02, y - r * 0.62], [x - r * 1.18, y - r * 1.95], [x - r * 0.46, y - r * 1.26], [x, y - r * 2.2], [x + r * 0.46, y - r * 1.26], [x + r * 1.18, y - r * 1.95], [x + r * 1.02, y - r * 0.62]], '#694911', ol);
    for (const [dx, dy, c] of [[0, -1.02, '#d45050'], [-0.56, -0.96, '#53b3dd'], [0.56, -0.96, '#53b3dd']]) dot(ctx, x + dx * r, y + dy * r, r * 0.17, orb(ctx, x + dx * r, y + dy * r, r * 0.17, '#fff', c, '#1a2030'));
  } else {
    dome(y - r * 0.14, r * 1.07, Math.PI * 0.98, Math.PI * 1.93, '#8a5f40', '#4a2e1c', '#20150e');
  }
}

export function drawDriverPortrait(ctx, hatId, bgColor = '#5588dc', W = 120, H = 120) {
  ctx.fillStyle = orb(ctx, W * 0.5, H * 0.5, W * 0.75, shadeHex(bgColor, 70), bgColor, shadeHex(bgColor, -70));
  ctx.fillRect(0, 0, W, H);
  const S = W * 0.9;
  shape(ctx, S, [[0.18, 1.2], [0.22, 0.8, 0.46, 0.76], [0.74, 0.76, 0.82, 1.2]], lin(ctx, 0, H * 0.7, W, H, ['#5b82bd', JACKET, '#1c2f4d']));
  head(ctx, S, 0.5, 0.56, known(HATS, hatId), 0, false);
}

export function drawMod(ctx, slot, id, S, time = 0, gas = false, carColor = '#5588dc') {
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
      box(ctx, '#e1c049', -0.58 * S, -0.90 * S, 0.15 * S, 0.39 * S, 0.06 * S, OUTLINE, ol);
    } else if (id === 'rocket') {
      box(ctx, '#334155', -0.13 * S, -0.68 * S, 0.26 * S, 0.70 * S, 0.06 * S, OUTLINE, ol);
      poly(ctx, '#d45050', [[-0.60 * S, -0.86 * S], [0.38 * S, -0.64 * S], [0.30 * S, -0.46 * S], [-0.60 * S, -0.64 * S]], OUTLINE, ol);
      box(ctx, '#64748b', -0.60 * S, -0.62 * S, 0.64 * S, 0.24 * S, 0.09 * S, OUTLINE, ol);
      box(ctx, '#0f172a', -0.66 * S, -0.59 * S, 0.13 * S, 0.19 * S, 0.04 * S);
      const pulse = gas ? 1.0 + Math.sin(time * 30) * 0.25 : 0.45 + Math.sin(time * 10) * 0.1;
      poly(ctx, '#53b3dd', [[-0.64 * S, -0.59 * S], [(-0.64 - 0.72 * pulse) * S, -0.50 * S], [-0.64 * S, -0.41 * S]]);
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
      box(ctx, '#e1c049', 0.06 * S, 0.14 * S, 0.38 * S, 0.07 * S, 0.03 * S);
      ring(ctx, 0.44 * S, 0.08 * S, 0.075 * S, '#e55d5d', 0.04 * S);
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
        dot(ctx, lx, -0.16 * S, 0.12 * S, '#ece08d');
        ring(ctx, lx, -0.16 * S, 0.12 * S, OUTLINE, ol * 0.75);
      }
      const b = ctx.createLinearGradient(0.1 * S, -0.16 * S, 2.4 * S, -0.16 * S);
      b.addColorStop(0, '#ece08d66'); b.addColorStop(1, '#ece08d00');
      poly(ctx, b, [[0.2 * S, -0.28 * S], [2.4 * S, -0.82 * S], [2.4 * S, 0.68 * S], [0.2 * S, -0.04 * S]]);
    } else if (id === 'rack') {
      box(ctx, '#334155', -0.54 * S, -0.06 * S, 1.08 * S, 0.11 * S, 0.04 * S, OUTLINE, ol);
      box(ctx, '#bb7524', -0.46 * S, -0.36 * S, 0.44 * S, 0.30 * S, 0.06 * S, OUTLINE, ol);
      box(ctx, '#ece08d', -0.35 * S, -0.36 * S, 0.08 * S, 0.30 * S);
      dot(ctx, 0.25 * S, -0.22 * S, 0.21 * S, '#1e293b');
      dot(ctx, 0.25 * S, -0.22 * S, 0.10 * S, '#e2e8f0');
    } else if (id === 'beacon') {
      const redOn = Math.floor(time * 8) % 2 === 0;
      box(ctx, '#334155', -0.36 * S, -0.06 * S, 0.72 * S, 0.10 * S, 0.04 * S, OUTLINE, ol);
      box(ctx, redOn ? '#e2554d' : '#712b2b', -0.32 * S, -0.30 * S, 0.28 * S, 0.24 * S, 0.08 * S, OUTLINE, ol);
      box(ctx, !redOn ? '#53b3dd' : '#2d417b', 0.04 * S, -0.30 * S, 0.28 * S, 0.24 * S, 0.08 * S, OUTLINE, ol);
      if (redOn) dot(ctx, -0.18 * S, -0.19 * S, 0.48 * S, '#e2554d48');
      else dot(ctx, 0.18 * S, -0.19 * S, 0.48 * S, '#53b3dd48');
    }
  } else if (slot === 'boost') {
    if (id === 'dual') {
      for (let i = 0; i < 2; i++) {
        box(ctx, '#e2e8f0', -0.54 * S, (-0.06 + i * 0.15) * S, 0.58 * S, 0.12 * S, 0.06 * S, OUTLINE, ol * 0.8);
        box(ctx, '#0f172a', -0.58 * S, (-0.05 + i * 0.15) * S, 0.09 * S, 0.10 * S, 0.02 * S);
      }
      if (gas) {
        const fl = 0.28 + Math.sin(time * 32) * 0.12;
        poly(ctx, '#e19349', [[-0.57 * S, -0.05 * S], [(-0.57 - fl) * S, 0.0 * S], [-0.57 * S, 0.05 * S]]);
        poly(ctx, '#e19349', [[-0.57 * S, 0.10 * S], [(-0.57 - fl) * S, 0.15 * S], [-0.57 * S, 0.20 * S]]);
      }
    } else if (id === 'turbo_stack') {
      box(ctx, '#e2e8f0', -0.25 * S, -1.00 * S, 0.16 * S, 1.00 * S, 0.05 * S, OUTLINE, ol);
      box(ctx, '#94a3b8', -0.30 * S, -1.04 * S, 0.26 * S, 0.09 * S, 0.04 * S, OUTLINE, ol * 0.7);
      if (gas || Math.sin(time * 10) > 0.3) {
        const fh = (gas ? 0.60 : 0.24) + Math.sin(time * 26) * 0.12;
        poly(ctx, '#db6724', [[-0.25 * S, -1.02 * S], [-0.17 * S, (-1.04 - fh) * S], [-0.09 * S, -1.02 * S]]);
        poly(ctx, '#e7cf6e', [[-0.22 * S, -1.02 * S], [-0.17 * S, (-1.04 - fh * 0.56) * S], [-0.12 * S, -1.02 * S]]);
      }
    } else if (id === 'nitro') {
      box(ctx, '#1e7bab', -0.46 * S, -0.48 * S, 0.30 * S, 0.58 * S, 0.11 * S, OUTLINE, ol);
      box(ctx, '#82c7e8', -0.40 * S, -0.38 * S, 0.09 * S, 0.40 * S, 0.04 * S);
      box(ctx, '#dab935', -0.37 * S, -0.56 * S, 0.13 * S, 0.11 * S, 0.04 * S, OUTLINE, ol * 0.7);
      box(ctx, '#334155', -0.64 * S, 0.0, 0.52 * S, 0.17 * S, 0.06 * S, OUTLINE, ol * 0.8);
      if (gas) {
        const fl = 0.72 + Math.sin(time * 36) * 0.24;
        poly(ctx, '#23a2b7', [[-0.64 * S, -0.02 * S], [(-0.64 - fl) * S, 0.08 * S], [-0.64 * S, 0.19 * S]]);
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
    for (const [color, len] of [['#db5b24', 1], ['#dca826', 0.72], ['#f2e7ae', 0.44]]) {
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
  shape(ctx, S, pts, lin(ctx, -0.4 * S, -1.4 * S, 0.4 * S, -0.4 * S, ['#e6f7ff99', '#80b9db55', '#29496366']), '#1a2030', 0.035);
  ctx.save(); trace(ctx, S, pts); ctx.clip();
  ctx.strokeStyle = '#ffffff70'; ctx.lineWidth = 0.09 * S; ctx.beginPath(); ctx.moveTo(-0.35 * S, -0.3 * S); ctx.lineTo(0.15 * S, -1.5 * S); ctx.stroke();
  ctx.restore();
};
const lamp = (ctx, S, x, y, r, night) => {
  if (night) poly(ctx, lin(ctx, x * S, 0, (x + 3.4) * S, 0, ['#ece08d66', '#ece08d00']), [[x * S, (y - 0.08) * S], [(x + 3.4) * S, (y - 0.95) * S], [(x + 3.4) * S, (y + 0.95) * S], [x * S, (y + 0.08) * S]]);
  dot(ctx, x * S, y * S, r * S, chrome(ctx, (y - r) * S, (y + r) * S));
  dot(ctx, (x + r * 0.16) * S, y * S, r * 0.68 * S, orb(ctx, (x + r * 0.16) * S, y * S, r * 0.68 * S, '#ffffff', '#ebd88d', '#bb7524'));
};
const tail = (ctx, S, x, y, brake) => {
  if (brake) { ctx.globalAlpha = 0.4; dot(ctx, x * S, (y + 0.09) * S, 0.3 * S, '#e2554d'); ctx.globalAlpha = 1; }
  box(ctx, lin(ctx, 0, y * S, 0, (y + 0.2) * S, brake ? ['#f6cac6', '#e15047', '#e15047'] : ['#eb8d85', '#bf433a', '#6b201b']), x * S, y * S, 0.11 * S, 0.2 * S, 0.04 * S, INK, Math.max(0.8, 0.025 * S));
};
const fender = (ctx, S, x, y, r, color = '#222834') => {
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 0.17 * S; ctx.beginPath(); ctx.arc(x * S, y * S, r * S, Math.PI * 1.13, Math.PI * 1.87); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 0.12 * S; ctx.stroke();
  ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 0.03 * S; ctx.beginPath(); ctx.arc(x * S, y * S, (r + 0.035) * S, Math.PI * 1.18, Math.PI * 1.8); ctx.stroke();
};
function spring(ctx, S, top, wy, level) {
  const color = level >= 7 ? '#e1c049' : level >= 4 ? '#d45050' : level >= 2 ? '#53b3dd' : '#b6bfcc';
  tube(ctx, S, [[0, top], [0, wy]], '#7d8898', 0.07 + level * 0.004);
  const coil = [[0, top]];
  for (let k = 1; k <= 7; k++) coil.push([(k % 2 ? 0.14 : -0.14), top + ((wy - top) * k) / 8]);
  coil.push([0, wy]);
  tube(ctx, S, coil, color, 0.05 + level * 0.007);
}

// The driver after being thrown out: tumbles with arms and legs loose, then lies on the road.
export function drawThrownDriver(ctx, d, x, y, S, hatId) {
  const loose = d.down && !d.vx ? 0 : 1;
  const swing = (phase, rest) => rest + loose * Math.sin(d.time * 13 + phase) * 0.9;
  const joint = ([px, py], angle, len) => [px + Math.sin(angle) * len, py + Math.cos(angle) * len];
  const limbAt = (root, upper, bend, len, color, w) => {
    const mid = joint(root, upper, len), end = joint(mid, upper + bend, len);
    limb(ctx, S, root, mid, end, color, w);
    return end;
  };
  ctx.save(); ctx.translate(x, y); ctx.rotate(-d.a);
  const hip = [0, 0.16], shoulder = [0, -0.26];
  const farFoot = limbAt(hip, swing(2, 0.25), swing(4, -0.2) * 0.5, 0.31, '#1d2638', 0.17);
  limbAt(shoulder, swing(3.5, -2.3), swing(1, 0.4) * 0.6, 0.24, '#22385c', 0.12);
  shape(ctx, S, [[-0.16, 0.22], [-0.23, -0.2, -0.17, -0.36], [0.06, -0.44, 0.17, -0.28], [0.17, 0.0, 0.15, 0.22]], lin(ctx, -0.2 * S, 0, 0.2 * S, 0, ['#5b82bd', JACKET, '#1c2f4d']));
  const foot = limbAt(hip, swing(5, -0.3), swing(0, 0.35) * 0.5, 0.32, '#33415c', 0.19);
  for (const [fx, fy] of [farFoot, foot]) dot(ctx, fx * S, fy * S, 0.095 * S, '#1b1f29');
  head(ctx, S, 0.02, -0.6, known(HATS, hatId), d.time, false);
  const hand = limbAt(shoulder, swing(0.5, 0.7), swing(2.5, 0.9) * 0.6, 0.25, '#41659b', 0.13);
  dot(ctx, hand[0] * S, hand[1] * S, 0.07 * S, SKIN[1]);
  ctx.restore();
  // seeing stars
  if (d.rest > 0.2) {
    const hx = x - Math.sin(d.a) * 0.62 * S, hy = y - Math.cos(d.a) * 0.62 * S - 0.45 * S;
    for (let i = 0; i < 3; i++) {
      const a = d.time * 3.4 + (i * Math.PI * 2) / 3, pts = [];
      for (let k = 0; k < 10; k++) {
        const q = (k / 10) * Math.PI * 2, r = (k % 2 ? 0.045 : 0.11) * S;
        pts.push([hx + Math.cos(a) * 0.36 * S + Math.sin(q) * r, hy + Math.sin(a) * 0.11 * S - Math.cos(q) * r]);
      }
      poly(ctx, '#dbc472', pts, '#6b5421', 0.018 * S);
    }
  }
}

const pipeAt = (id, an) => (OPEN_BIKES.includes(id) ? an.exhaust : [an.exhaust[0], -0.31]);
// Where smoke leaves the vehicle, in metres from the body origin (y points down). Null: no fumes.
export function exhaustTip(stats, look = {}) {
  if (stats.id === 'bicycle' || look.engine === 'ev') return null;
  if (stats.id === 'tractor') return [0.3, -1.64];
  const [x, y] = pipeAt(stats.id, anchors(stats.id, stats.base / 2));
  return [x - 0.34, y];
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
  const color = paint === 'gold' ? '#d3a622' : (colorChoice?.hex || stats.color);
  const half = stats.base / 2, id = stats.id;
  const an = anchors(id, half);
  const L = -half - 0.35, R = half + 0.35;
  const bike = OPEN_BIKES.includes(id), pedal = id === 'bicycle';
  const rearR = stats.wheel, frontR = stats.fr || stats.wheel;
  // wheel centres in metres; a smaller front wheel hangs lower so the body stays level
  const wy = [DROP - (comp[0] || 0), DROP + rearR - frontR - (comp[1] || 0)];
  const kind = id === 'bicycle' ? 'bicycle' : id === 'motorbike' ? 'moto' : 'car';
  const wheel = (i) => {
    if (car.lost === i) return;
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
      const tx = an.tank[0] - 0.3 - i * 0.3, col = tLvl >= 7 ? '#d4962c' : '#bf433a';
      box(ctx, '#712b2b', (tx + 0.05) * S, (an.tank[1] - h - 0.08) * S, 0.14 * S, 0.11 * S, 0.03 * S, INK, 0.025 * S);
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
      const [ex, ey] = pipeAt(id, an), pipes = engine === 'turbo' || engine === 'v8' ? 2 : 1;
      if (id !== 'tractor') for (let i = 0; i < pipes; i++) {
        const py = ey + i * 0.12, x0 = ex - 0.3;
        tube(ctx, S, [[ex + 0.3, py + 0.16], [ex + 0.12, py + 0.03], [x0 + 0.1, py]], '#7b8594', 0.07);
        shape(ctx, S, [[x0, py - 0.062], [x0 + 0.24, py - 0.046], [x0 + 0.24, py + 0.046], [x0, py + 0.062]], chrome(ctx, (py - 0.062) * S, (py + 0.062) * S), INK, 0.018);
        ctx.fillStyle = '#0d0f14'; ctx.beginPath(); ctx.ellipse(x0 * S, py * S, 0.022 * S, 0.048 * S, 0, 0, 7); ctx.fill();
      }
      if ((lvl('motor') >= 3 && gas) || (lvl('motor') >= 5 && Math.sin(time * 22) > 0.2)) {
        const fl = 0.26 + lvl('motor') * 0.06 + Math.sin(time * 34) * 0.10;
        shape(ctx, S, [[ex - 0.28, ey - 0.05], [ex - 0.28 - fl * 0.6, ey - 0.07, ex - 0.28 - fl, ey + 0.03], [ex - 0.28 - fl * 0.6, ey + 0.13, ex - 0.28, ey + 0.11]], lin(ctx, (ex - 0.28) * S, 0, (ex - 0.28 - fl) * S, 0, ['#f2e7ae', '#db8724', '#db502400']), null);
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
      if (!car.empty) rider(ctx, S, pose, hatId, time, gas);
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
      tube(ctx, S, [[rx + 0.12, ry - 0.08], [-0.4, -0.36]], lvl('susp') >= 4 ? '#d45050' : '#9aa6b6', 0.09);
      tube(ctx, S, [[-0.5, -0.32], [0.42, -0.52], [0.34, 0.24], [-0.18, 0.26], [-0.5, -0.32]], '#2b3242', 0.09);
      drawMotor(0.8);
      panel(ctx, S, [[-0.14, -0.36], [-0.1, -0.7, 0.24, -0.72], [0.52, -0.7, 0.56, -0.44], [0.3, -0.26, -0.14, -0.36]], color, paint, half, time, -0.72, -0.28);
      panel(ctx, S, [[-half - 0.2, -0.56], [-0.5, -0.5], [-0.24, -0.34], [-0.62, -0.28], [-half + 0.05, -0.34]], color, paint, half, time, -0.56, -0.28);
      shape(ctx, S, [[-0.66, -0.5], [-0.5, -0.6, -0.12, -0.46], [-0.18, -0.36], [-0.6, -0.4]], lin(ctx, 0, -0.58 * S, 0, -0.36 * S, ['#4b5563', '#11141c']));
      fender(ctx, S, fx, fy, frontR + 0.1, color);
      const pose = { hip: [-0.38, -0.58], shoulder: [-0.02, -1.02], knee: [0.16, -0.4], foot: [0.0, 0.2], elbow: [0.2, -0.74], hand: [0.5, -0.74] };
      if (!car.empty) rider(ctx, S, pose, hatId, time, gas);
      tube(ctx, S, [[0.46, -0.66], [0.54, -0.78], [0.42, -0.82]], '#222834', 0.07);
      lamp(ctx, S, 0.68, -0.6, 0.13, night); tail(ctx, S, -half - 0.26, -0.6, brake);
    } else {
      wheel(0); wheel(1);
      const crank = [-0.05, 0.4], turn = spin * 0.45;
      const foot = (p) => [crank[0] + Math.cos(turn + p) * 0.2, crank[1] + Math.sin(turn + p) * 0.2];
      const tubeW = 0.085, seat = [-0.34, -0.38], stem = [0.52, -0.44];
      for (const [p, q] of [[[rx, ry], crank], [[rx, ry], seat], [crank, seat], [crank, stem], [seat, stem], [stem, [fx, fy]]]) tube(ctx, S, [p, q], paint === 'gold' ? '#d3a622' : color, tubeW);
      tube(ctx, S, [seat, [-0.4, -0.54]], '#aab4c3', 0.06);
      shape(ctx, S, [[-0.62, -0.62], [-0.42, -0.68, -0.18, -0.58], [-0.3, -0.52], [-0.58, -0.52]], '#1b1f29');
      tube(ctx, S, [stem, [0.48, -0.66], [0.62, -0.72], [0.66, -0.62]], '#3a4252', 0.06);
      ring(ctx, crank[0] * S, crank[1] * S, 0.16 * S, chrome(ctx, (crank[1] - 0.16) * S, (crank[1] + 0.16) * S), 0.05 * S);
      const near = foot(0), far = foot(Math.PI);
      const knee = (f) => [f[0] * 0.5 + 0.2, f[1] * 0.35 - 0.36];
      if (!car.empty) rider(ctx, S, { hip: [-0.36, -0.68], shoulder: [0.04, -1.1], knee: knee(near), farKnee: knee(far), foot: near, farFoot: far, elbow: [0.32, -0.84], hand: [0.6, -0.72] }, hatId, time, gas);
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
  if (id === 'pickup') shape(ctx, S, [[-0.56, -0.38], [-0.54, -1.3], [0.18, -1.3], [0.56, -0.42]], '#141a2baa', null);
  if (id === 'bus') panel(ctx, S, BODIES.bus(L, R), color, paint, half, time, -1.86, 0.3);
  if (id === 'bus') shape(ctx, S, [[half - 1.24, -0.86], [half - 1.24, -1.64], [half - 0.3, -1.64], [half - 0.24, -0.86]], '#18233c');

  if (!car.empty) seated(ctx, S, [dx, dy], hatId, time, gas);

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
  ground(ctx, t, { W, H, S, camX, sx, sy }, index);
}
