// Room lobby and races. The host decides who races and publishes results.
import { f4t } from './free4talk.js';
import { LEVELS, GIFT_KINDS, GIFT_NOTES } from './shared.js';

export const DURATIONS = [60, 90, 180]; // seconds

const COLORS = ['#ff5d5d', '#ffd23f', '#4ade80', '#60a5fa', '#c084fc', '#fb923c', '#2dd4bf', '#f472b6'];
export const PRIZES = [100, 60, 30];
export const MAX_RACERS = 8;
export const MAX_GIFT = 100000;

export const room = {
  level: 0, fair: true, duration: 90,
  peers: new Map(),  // id -> 'lobby' | 'menu' | 'solo' | 'race'
  race: null,        // { id, level, fair, duration, racers, done: Map(id -> metres|null), at }
  wins: new Map(),   // this session only
  gifts: [],         // [{ id, from, to, amount, gift, note, at, ack }]
};
export const hooks = { change() {}, go() {}, pos() {}, results() {}, gift() {}, giftFeed() {}, state: () => 'menu' };
const seenGifts = new Set();
const validGiftKind = (id) => GIFT_KINDS.some((g) => g.id === id);
const pushGiftLog = (entry) => {
  const existing = room.gifts.find((g) => g.id === entry.id);
  if (existing) { Object.assign(existing, entry); return existing; }
  room.gifts.unshift(entry);
  if (room.gifts.length > 20) room.gifts.length = 20;
  return entry;
};

// Everyone with the app open, always including me.
export const people = () => [...new Set([f4t.me?.id, ...f4t.list.map((p) => p.id)].filter(Boolean))];
export function hostId() {
  if (f4t.me?.role === 'OWNER') return f4t.me.id;
  const owner = f4t.list.find((p) => p.role === 'OWNER');
  return owner ? owner.id : people().sort()[0];
}
export const eligible = () => [f4t.me.id, ...people().filter((id) => id !== f4t.me.id && room.peers.get(id) !== 'solo')].slice(0, MAX_RACERS);
const isHost = () => !!f4t.me && hostId() === f4t.me.id;
export const host = isHost;
export const colorOf = (id) => COLORS[Math.max(0, room.race?.racers.indexOf(id) ?? 0) % COLORS.length];
const all = (data, protocol) => f4t.send(people(), data, protocol);

// Repeated every 2s so a lost or early message cannot leave the lobby stuck.
export function announce() { if (f4t.ready) all({ type: 'HERE', state: hooks.state() }); }
setInterval(announce, 2000);

export function configure(change) {
  if (!isHost() || room.race) return;
  Object.assign(room, change);
  all({ type: 'CONFIG', level: room.level, fair: room.fair, duration: room.duration });
  hooks.change();
}

export function startRace() {
  if (!isHost() || room.race) return;
  const racers = eligible();
  if (racers.length < 2) return;
  const msg = { type: 'GO', id: Math.random().toString(36).slice(2), level: room.level, fair: room.fair, duration: room.duration, racers };
  all(msg);
  begin(msg);
}

function begin({ id, level, fair, duration, racers }) {
  if (!LEVELS[level] || !Array.isArray(racers) || !DURATIONS.includes(duration)) return;
  room.race = { id, level, fair, duration, racers, done: new Map(), at: performance.now() };
  if (racers.includes(f4t.me.id)) hooks.go(room.race);
  else hooks.change();
}

// Each player's clock starts at their own GO, so lag does not cost anyone.
export function report(metres) {
  if (!room.race) return;
  all({ type: 'DONE', id: room.race.id, metres });
  record(f4t.me.id, metres);
}

function record(id, metres) {
  const race = room.race;
  if (!race || !race.racers.includes(id) || race.done.has(id)) return;
  const valid = Number.isFinite(metres) && metres >= 0 && metres <= race.duration * 45;
  race.done.set(id, valid ? Math.floor(metres) : null);
  settle();
}

// Host can cut a race short if someone has gone quiet.
export function endRace() { settle(true); }

function settle(force) {
  const race = room.race;
  if (!race || !isHost()) return;
  const present = new Set(f4t.list.map((p) => p.id));
  const waiting = race.racers.filter((id) => present.has(id) && !race.done.has(id));
  // 3s countdown plus 12s grace for slow or vanished players
  if (force !== true && waiting.length && performance.now() - race.at < (race.duration + 15) * 1000) return;
  const results = [...race.done].filter(([, d]) => d !== null).sort((a, b) => b[1] - a[1]).map(([id, metres]) => ({ id, metres }));
  const msg = { type: 'RESULTS', id: race.id, results, starters: race.racers.length };
  all(msg);
  finish(msg);
}
setInterval(() => settle(), 1000);

function finish({ id, results, starters }) {
  if (!room.race || room.race.id !== id || !Array.isArray(results)) return;
  const raced = room.race.racers.includes(f4t.me.id);
  if (results[0] && starters >= 2) room.wins.set(results[0].id, (room.wins.get(results[0].id) || 0) + 1);
  room.race = null;
  if (raced) hooks.results(results, starters);
  else hooks.change();
}

// Send coins / gift box to another player in the same room.
export function sendGift({ to, amount, gift = 'box', note = 0 }) {
  if (!f4t.ready || !f4t.me?.id || !to || to === f4t.me.id) return null;
  if (!people().includes(to)) return null;
  const amt = Math.floor(Number(amount));
  if (!Number.isFinite(amt) || amt < 1 || amt > MAX_GIFT) return null;
  const kind = validGiftKind(gift) ? gift : GIFT_KINDS[0].id;
  const noteIdx = Number.isInteger(note) && note >= 0 && note < GIFT_NOTES.length ? note : 0;
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const entry = { id, from: f4t.me.id, to, amount: amt, gift: kind, note: noteIdx, at: Date.now(), ack: false };
  pushGiftLog(entry);
  f4t.send(to, { type: 'GIFT', id, amount: amt, gift: kind, note: noteIdx }, 'TCP');
  const others = people().filter((pid) => pid !== f4t.me.id && pid !== to);
  if (others.length) f4t.send(others, { type: 'GIFT_FEED', id, to, amount: amt, gift: kind, note: noteIdx }, 'TCP');
  hooks.change();
  return entry;
}

f4t.onMessage = (from, m) => {
  const fromHost = from === hostId();
  if (m.type === 'HERE') {
    if (room.peers.get(from) === m.state) return;
    room.peers.set(from, m.state);
    hooks.change();
  } else if (m.type === 'HELLO') {
    f4t.send(from, { type: 'HERE', state: hooks.state() });
    if (isHost()) f4t.send(from, { type: 'CONFIG', level: room.level, fair: room.fair, duration: room.duration });
  } else if (m.type === 'CONFIG' && fromHost && LEVELS[m.level]) {
    room.level = m.level; room.fair = !!m.fair;
    if (DURATIONS.includes(m.duration)) room.duration = m.duration;
    hooks.change();
  } else if (m.type === 'GO' && fromHost) begin(m);
  else if (m.type === 'DONE' && m.id === room.race?.id) record(from, m.metres);
  else if (m.type === 'RESULTS' && fromHost) finish(m);
  else if (m.type === 'POS' && room.race?.racers.includes(from)) hooks.pos(from, m);
  else if (m.type === 'GIFT' && from !== f4t.me?.id && typeof m.id === 'string') {
    const amt = Math.floor(Number(m.amount));
    if (!Number.isFinite(amt) || amt < 1 || amt > MAX_GIFT || seenGifts.has(m.id)) return;
    seenGifts.add(m.id);
    if (seenGifts.size > 300) seenGifts.delete(seenGifts.values().next().value);
    const kind = validGiftKind(m.gift) ? m.gift : GIFT_KINDS[0].id;
    const noteIdx = Number.isInteger(m.note) && m.note >= 0 && m.note < GIFT_NOTES.length ? m.note : 0;
    const entry = pushGiftLog({ id: m.id, from, to: f4t.me.id, amount: amt, gift: kind, note: noteIdx, at: Date.now(), ack: true });
    f4t.send(from, { type: 'GIFT_ACK', id: m.id }, 'TCP');
    hooks.gift(entry);
    hooks.change();
  } else if (m.type === 'GIFT_ACK' && typeof m.id === 'string') {
    const entry = room.gifts.find((g) => g.id === m.id && g.to === from);
    if (entry && !entry.ack) { entry.ack = true; hooks.change(); }
  } else if (m.type === 'GIFT_FEED' && from !== f4t.me?.id && typeof m.id === 'string' && typeof m.to === 'string') {
    const amt = Math.floor(Number(m.amount));
    if (!Number.isFinite(amt) || amt < 1 || amt > MAX_GIFT) return;
    const kind = validGiftKind(m.gift) ? m.gift : GIFT_KINDS[0].id;
    const noteIdx = Number.isInteger(m.note) && m.note >= 0 && m.note < GIFT_NOTES.length ? m.note : 0;
    const entry = pushGiftLog({ id: m.id, from, to: m.to, amount: amt, gift: kind, note: noteIdx, at: Date.now(), ack: true });
    hooks.giftFeed(entry);
    hooks.change();
  }
};

f4t.onChange = (cmd) => {
  if (cmd === 'READY') all({ type: 'HELLO' });
  if (cmd === 'PARTICIPANT_LIST') {
    const present = new Set(f4t.list.map((p) => p.id));
    for (const id of room.peers.keys()) if (!present.has(id)) room.peers.delete(id);
    announce();
    settle();
  }
  hooks.change(cmd);
};
