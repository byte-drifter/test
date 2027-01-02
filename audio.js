// Synthesized Web Audio sound engine for Ridge Rush.
// Pure Web Audio API: zero external files, safe when muted or unavailable.

const MUTE_KEY = 'ridge-rush-mute';
let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* ignore */ }

// Continuous engine synthesizer state
let eng = null;
let lastCoinAt = 0, coinStreak = 0;
let lastLowFuelAt = 0;
let lastScreechAt = 0;

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      // Pre-generate 1s white noise buffer for exhaust, dirt, screech & crash FX.
      const len = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
  if (muted) stopEngine();
  else { ensure(); playClick(1.2); }
  return muted;
}

export function unlockAudio() { ensure(); }

function tone(freq, dur, type = 'sine', vol = 0.25, delay = 0, slideTo = null) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, filterFreq = 900, q = 1, vol = 0.2, delay = 0, filterType = 'bandpass', slideTo = null) {
  const ac = ensure();
  if (!ac || !noiseBuf) return;
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const flt = ac.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.setValueAtTime(filterFreq, t);
  if (slideTo !== null) flt.frequency.exponentialRampToValueAtTime(Math.max(60, slideTo), t + dur);
  flt.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt); flt.connect(g); g.connect(master);
  src.start(t); src.stop(t + dur + 0.03);
}

// ---------- UI & Garage Sounds ----------
export function playClick(pitch = 1) {
  tone(520 * pitch, 0.06, 'triangle', 0.16, 0, 740 * pitch);
}
export function playTab() {
  tone(420, 0.055, 'sine', 0.13, 0, 620);
}
export function playBack() {
  tone(440, 0.07, 'triangle', 0.14, 0, 290);
}
export function playBuy() {
  tone(784, 0.09, 'triangle', 0.20, 0, 880);
  tone(1047, 0.12, 'sine', 0.22, 0.06);
  tone(1319, 0.22, 'sine', 0.20, 0.13);
}
export function playEquip() {
  noise(0.06, 1800, 2.5, 0.14);
  tone(360, 0.08, 'square', 0.10, 0, 520);
  tone(560, 0.09, 'triangle', 0.14, 0.04, 720);
}
export function playMax() {
  [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.18, i * 0.055));
}
export function playError() {
  tone(220, 0.10, 'sawtooth', 0.14, 0, 165);
  tone(165, 0.14, 'sawtooth', 0.12, 0.09, 130);
}

// ---------- Gameplay Sounds ----------
export function playCoin() {
  const now = performance.now();
  if (now - lastCoinAt < 850) coinStreak = Math.min(8, coinStreak + 1);
  else coinStreak = 0;
  lastCoinAt = now;
  const mul = Math.pow(1.06, coinStreak);
  tone(988 * mul, 0.08, 'sine', 0.22, 0);
  tone(1319 * mul, 0.16, 'sine', 0.18, 0.055);
}

export function playFuel() {
  tone(340, 0.10, 'sine', 0.20, 0, 520);
  tone(460, 0.10, 'sine', 0.20, 0.08, 690);
  tone(640, 0.18, 'triangle', 0.22, 0.16, 960);
}

export function playStunt(flips = 0) {
  if (flips > 0) {
    const notes = [523, 659, 784, 1047, ...(flips > 1 ? [1319, 1568] : [])];
    notes.forEach((f, i) => tone(f, 0.16, 'triangle', 0.20, i * 0.05));
    noise(0.18, 2200, 1.5, 0.10, 0.04);
  } else {
    tone(587, 0.10, 'sine', 0.17, 0);
    tone(880, 0.18, 'triangle', 0.18, 0.07);
  }
}

export function playCrash() {
  stopEngine();
  noise(0.42, 420, 0.7, 0.42, 0, 'lowpass', 90);
  tone(140, 0.28, 'sawtooth', 0.28, 0, 42);
  tone(95, 0.35, 'square', 0.18, 0.04, 34);
}

export function playOutOfFuel() {
  stopEngine();
  tone(260, 0.18, 'sawtooth', 0.18, 0, 190);
  tone(200, 0.18, 'sawtooth', 0.16, 0.16, 135);
  tone(145, 0.28, 'triangle', 0.18, 0.32, 68);
  noise(0.24, 520, 1.4, 0.14, 0.28, 'bandpass', 180);
}

export function playCountdown(step) {
  if (step === 0) {
    // Punchy GO! horn + chime
    tone(523, 0.28, 'sawtooth', 0.16, 0);
    tone(784, 0.30, 'triangle', 0.24, 0);
    tone(1047, 0.34, 'sine', 0.22, 0.03);
  } else {
    tone(440, 0.14, 'triangle', 0.22, 0, 415);
  }
}

export function playNewRoad() {
  [523, 659, 784, 1047, 988, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.20, i * 0.07));
}

export function playResults(place = 0) {
  if (place === 0) [523, 659, 784, 1047, 784, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, i * 0.09));
  else if (place > 0 && place < 3) [440, 554, 659, 880].forEach((f, i) => tone(f, 0.18, 'triangle', 0.18, i * 0.09));
  else [392, 440, 523].forEach((f, i) => tone(f, 0.18, 'sine', 0.16, i * 0.11));
}

export function playLowFuel() {
  const now = performance.now();
  if (now - lastLowFuelAt < 900) return;
  lastLowFuelAt = now;
  tone(820, 0.08, 'square', 0.09, 0, 660);
}

export function playBrakeScreech() {
  const now = performance.now();
  if (now - lastScreechAt < 260) return;
  lastScreechAt = now;
  noise(0.11, 2200, 3.2, 0.07, 0, 'bandpass', 1700);
}

// ---------- Gift Sounds ----------
export function playGiftSend() {
  tone(659, 0.10, 'sine', 0.18, 0, 784);
  tone(988, 0.12, 'triangle', 0.18, 0.08, 1175);
  tone(1319, 0.22, 'sine', 0.16, 0.15);
}

export function playGiftReceive() {
  [523, 659, 784, 988, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.18, 'triangle', 0.20, i * 0.06));
  noise(0.20, 3200, 1.2, 0.08, 0.12);
}

export function playBoostPop() {
  noise(0.12, 1100, 1.1, 0.10, 0, 'bandpass', 420);
}

// ---------- Continuous engine sound: one voice per vehicle ----------
// pitch: idle note (Hz). rev: how far it climbs with speed. waves/ratio: the two tones.
// beat: firing pulses per second at idle (the "putt-putt"). depth: how strong they are.
// cut: low-pass brightness. air: [noise level, noise frequency]. whistle: high whine.
export const VOICES = {
  buggy:     { pitch: 66,  rev: 1.5,  waves: ['sawtooth', 'square'],   ratio: 1.5,  beat: 22,  depth: 0.45, cut: 520,  q: 2,   air: [0.10, 700],  vol: 0.11 },
  bicycle:   { pedal: true, beat: 5, air: [0.9, 3600], vol: 0.24 },
  scoot:     { pitch: 132, rev: 1.7,  waves: ['square', 'square'],     ratio: 1.01, beat: 34,  depth: 0.6,  cut: 1500, q: 3,   air: [0.05, 2400], vol: 0.07 },
  motorbike: { pitch: 98,  rev: 2.1,  waves: ['sawtooth', 'sawtooth'], ratio: 2.01, beat: 15,  depth: 0.85, cut: 1150, q: 4,   air: [0.12, 1600], vol: 0.085 },
  pickup:    { pitch: 52,  rev: 1.1,  waves: ['sawtooth', 'triangle'], ratio: 0.5,  beat: 13,  depth: 0.55, cut: 340,  q: 1,   air: [0.16, 320],  vol: 0.13 },
  quad:      { pitch: 82,  rev: 1.6,  waves: ['square', 'sawtooth'],   ratio: 0.75, beat: 18,  depth: 0.75, cut: 700,  q: 5,   air: [0.10, 1100], vol: 0.085 },
  jeep:      { pitch: 60,  rev: 1.25, waves: ['triangle', 'sawtooth'], ratio: 1.26, beat: 27,  depth: 0.3,  cut: 430,  q: 1.5, air: [0.14, 520],  vol: 0.13, whistle: [9, 0.018] },
  tractor:   { pitch: 40,  rev: 0.7,  waves: ['square', 'triangle'],   ratio: 2,    beat: 7,   depth: 0.95, cut: 300,  q: 3,   air: [0.28, 240],  vol: 0.14 },
  monster:   { pitch: 44,  rev: 1.35, waves: ['sawtooth', 'sawtooth'], ratio: 1.03, beat: 10,  depth: 0.65, cut: 620,  q: 2,   air: [0.34, 460],  vol: 0.13 },
  bus:       { pitch: 34,  rev: 0.9,  waves: ['sawtooth', 'square'],   ratio: 3,    beat: 19,  depth: 0.5,  cut: 250,  q: 1,   air: [0.30, 170],  vol: 0.16, whistle: [16, 0.012] },
  rally:     { pitch: 112, rev: 2.4,  waves: ['sawtooth', 'triangle'], ratio: 1.5,  beat: 46,  depth: 0.25, cut: 1900, q: 2.5, air: [0.14, 3000], vol: 0.08, whistle: [13, 0.03] },
};
// An engine upgrade colours the vehicle's own voice instead of replacing it.
const TUNES = {
  stock: { pitch: 1,    beat: 1,    bright: 1,    whistle: 0 },
  sport: { pitch: 1.14, beat: 1.15, bright: 1.35, whistle: 0 },
  turbo: { pitch: 1.08, beat: 1.1,  bright: 1.2,  whistle: 0.035 },
  v8:    { pitch: 0.82, beat: 0.7,  bright: 0.9,  whistle: 0 },
};

function voiceFor(carId, engineId) {
  const car = VOICES[carId] || VOICES.buggy;
  if (car.pedal) return car; // no motor to upgrade
  if (engineId === 'ev') { // electric: a clean whine, still pitched by the vehicle's size
    return { pitch: 120 + car.pitch * 1.6, rev: 2.6, waves: ['sine', 'triangle'], ratio: 2 + car.depth * 0.5, beat: car.beat * 4, depth: 0.12, cut: 2400, q: 1, air: [0.03, 4000], vol: 0.075, electric: true };
  }
  const tune = TUNES[engineId] || TUNES.stock;
  return {
    ...car, pitch: car.pitch * tune.pitch, beat: car.beat * tune.beat, cut: car.cut * tune.bright,
    depth: engineId === 'v8' ? Math.min(0.95, car.depth + 0.2) : car.depth,
    whistle: tune.whistle ? [car.whistle?.[0] || 11, tune.whistle] : car.whistle,
  };
}

function buildEngine(ac, key, v) {
  const out = ac.createGain(); out.gain.value = 0.0001; out.connect(master);
  const chop = ac.createGain(); chop.connect(out); // pulsed by the firing beat
  const lfo = ac.createOscillator(), amount = ac.createGain();
  const depth = v.pedal ? 1 : v.depth;
  lfo.type = v.electric ? 'sine' : 'square';
  lfo.frequency.value = v.beat;
  chop.gain.value = 1 - depth / 2; amount.gain.value = depth / 2;
  // soften the square edges so the pulses don't click
  const soften = ac.createBiquadFilter(); soften.type = 'lowpass'; soften.frequency.value = v.pedal ? 260 : 90;
  lfo.connect(soften); soften.connect(amount); amount.connect(chop.gain);
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const band = ac.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = v.air[1]; band.Q.value = v.pedal ? 6 : 1;
  const hiss = ac.createGain(); hiss.gain.value = v.air[0];
  src.connect(band); band.connect(hiss); hiss.connect(chop);
  const nodes = [lfo, src];
  const e = { key, v, out, lfo, nodes };
  if (!v.pedal) {
    e.flt = ac.createBiquadFilter(); e.flt.type = 'lowpass'; e.flt.frequency.value = v.cut; e.flt.Q.value = v.q;
    e.flt.connect(chop);
    const level = [0.75, 0.4];
    e.oscs = v.waves.map((type, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = v.pitch * (i ? v.ratio : 1); g.gain.value = level[i];
      o.connect(g); g.connect(e.flt); nodes.push(o);
      return o;
    });
    if (v.whistle) {
      e.whine = ac.createOscillator(); const g = ac.createGain();
      e.whine.frequency.value = v.pitch * v.whistle[0]; g.gain.value = v.whistle[1] / v.vol;
      e.whine.connect(g); g.connect(out); nodes.push(e.whine);
    }
  }
  nodes.forEach((n) => n.start());
  return e;
}

export function updateEngine({ active, speed = 0, gas = false, carId = 'buggy', engineId = 'stock', crashed = false, fuel = 1 }) {
  if (muted || !active || crashed || fuel <= 0) {
    stopEngine();
    return;
  }
  const ac = ensure();
  if (!ac || !noiseBuf) return;
  const key = `${carId}:${engineId}`;
  if (!eng || eng.key !== key) {
    stopEngine();
    eng = buildEngine(ac, key, voiceFor(carId, engineId));
  }
  const { v } = eng;
  const sp = Math.min(1.6, Math.abs(speed) / 18);
  const t = ac.currentTime;
  if (v.pedal) { // chain and freewheel ticking, silent when standing still
    eng.lfo.frequency.setTargetAtTime(v.beat + sp * 18, t, 0.08);
    eng.out.gain.setTargetAtTime(sp < 0.03 ? 0.0001 : v.vol * (gas ? 1 : 0.6), t, 0.08);
    return;
  }
  const freq = v.pitch * (1 + sp * v.rev + (gas ? 0.3 : 0));
  eng.oscs[0].frequency.setTargetAtTime(freq, t, 0.06);
  eng.oscs[1].frequency.setTargetAtTime(freq * v.ratio, t, 0.06);
  eng.lfo.frequency.setTargetAtTime(v.beat * (1 + sp * 1.3 + (gas ? 0.35 : 0)), t, 0.06);
  eng.flt.frequency.setTargetAtTime(v.cut * ((gas ? 1.3 : 0.75) + sp), t, 0.07);
  eng.whine?.frequency.setTargetAtTime(freq * v.whistle[0], t, 0.15);
  eng.out.gain.setTargetAtTime(v.vol * (gas ? 1 : 0.45), t, 0.06);
}

export function stopEngine() {
  if (!eng) return;
  try {
    const { out, nodes } = eng;
    if (ctx) out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
    setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); out.disconnect(); }, 90);
  } catch { /* ignore */ }
  eng = null;
}
