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

// ---------- Continuous Engine Hum ----------
export function updateEngine({ active, speed = 0, gas = false, engineId = 'stock', crashed = false, fuel = 1 }) {
  if (muted || !active || crashed || fuel <= 0) {
    stopEngine();
    return;
  }
  const ac = ensure();
  if (!ac) return;
  if (!eng || eng.engineId !== engineId) {
    stopEngine();
    const osc1 = ac.createOscillator();
    const osc2 = ac.createOscillator();
    const flt = ac.createBiquadFilter();
    const g = ac.createGain();
    osc1.type = engineId === 'ev' ? 'sine' : engineId === 'v8' ? 'sawtooth' : engineId === 'turbo' ? 'sawtooth' : 'triangle';
    osc2.type = engineId === 'ev' ? 'triangle' : 'square';
    flt.type = 'lowpass';
    flt.frequency.value = engineId === 'ev' ? 1400 : 380;
    flt.Q.value = engineId === 'turbo' ? 3.5 : 1.5;
    g.gain.value = 0.0001;
    const g2 = ac.createGain();
    g2.gain.value = engineId === 'ev' ? 0.18 : 0.22;
    osc1.connect(flt); osc2.connect(g2); g2.connect(flt);
    flt.connect(g); g.connect(master);
    osc1.start(); osc2.start();
    eng = { osc1, osc2, flt, g, engineId };
  }
  const sp = Math.min(1.6, Math.abs(speed) / 18);
  const t = ac.currentTime;
  const base = { stock: 68, sport: 84, turbo: 96, v8: 54, ev: 190 }[engineId] || 72;
  const freq = base * (1 + sp * 1.45 + (gas ? 0.35 : 0));
  eng.osc1.frequency.setTargetAtTime(freq, t, 0.05);
  eng.osc2.frequency.setTargetAtTime(engineId === 'ev' ? freq * 2.02 : freq * (engineId === 'v8' ? 0.5 : 1.5), t, 0.05);
  eng.flt.frequency.setTargetAtTime(engineId === 'ev' ? 900 + sp * 1800 : (gas ? 480 : 240) + sp * 460, t, 0.06);
  eng.g.gain.setTargetAtTime(gas ? 0.11 : 0.045, t, 0.06);
}

export function stopEngine() {
  if (!eng) return;
  try {
    const { osc1, osc2, g } = eng;
    if (ctx) g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
    setTimeout(() => { try { osc1.stop(); osc2.stop(); } catch { /* already stopped */ } }, 90);
  } catch { /* ignore */ }
  eng = null;
}
