// Progress saved in this browser, encrypted with AES-GCM (Web Crypto).
// The key is random, made on this device, kept in IndexedDB and marked non-extractable.
// GCM also rejects a save that has been edited by hand. This stops casual cheating only:
// someone who can run their own code on the page can still get round it.
const SAVE = 'ridge-rush-save-v2', PLAIN = 'ridge-rush-save', BAD = 'ridge-rush-save-unreadable';
const AES = { name: 'AES-GCM', length: 256 };

const request = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const timeout = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 3000))]);

async function deviceKey() {
  const open = indexedDB.open('ridge-rush', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('keys');
  const db = await request(open);
  const keys = (mode) => db.transaction('keys', mode).objectStore('keys');
  const found = await request(keys('readonly').get('save'));
  if (found) return { key: found, isNew: false };
  const made = await crypto.subtle.generateKey(AES, false, ['encrypt', 'decrypt']);
  try { await request(keys('readwrite').add(made, 'save')); } catch { /* another tab got there first */ }
  return { key: await request(keys('readonly').get('save')), isNew: true };
}
// Only for browsers that refuse IndexedDB. Weaker, because this text is in the public code.
async function builtInKey() {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ridge-rush:fallback:v1'));
  return crypto.subtle.importKey('raw', hash, AES, false, ['encrypt', 'decrypt']);
}

const toText = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
async function seal(key, tag, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data)));
  return `${tag}.${toText(iv)}.${toText(new Uint8Array(body))}`;
}
async function unseal(key, text) {
  const [, iv, body] = text.split('.');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(iv) }, key, toBytes(body));
  return JSON.parse(new TextDecoder().decode(plain));
}

let key = null, tag = '', locked = false, queue = Promise.resolve();

// Returns { data, problem }. problem is '', 'rejected' or 'unavailable'.
export async function loadSave() {
  let stored = null, old = null;
  try { stored = localStorage.getItem(SAVE); old = localStorage.getItem(PLAIN); } catch { return { data: null, problem: '' }; }
  let device = null;
  try { device = await timeout(deviceKey()); } catch { /* IndexedDB blocked or slow */ }
  try {
    if (stored?.startsWith('f1.') || !device) { key = await builtInKey(); tag = 'f1'; }
    else { key = device.key; tag = 'k1'; }
  } catch { key = null; } // no Web Crypto (not https): nothing can be encrypted

  if (stored) {
    // Never overwrite a good save just because its key could not be opened this time.
    if (!key || (stored.startsWith('k1.') && !device)) { locked = true; return { data: null, problem: 'unavailable' }; }
    try {
      const data = await unseal(key, stored);
      if (device) { key = device.key; tag = 'k1'; } // move a fallback save to the device key
      return { data, problem: '' };
    } catch {
      try { localStorage.setItem(BAD, stored); } catch { /* storage full */ }
      return { data: null, problem: 'rejected' };
    }
  }
  // One-time move from the old plain save. Not repeated once a device key exists.
  if (old && (!device || device.isNew)) {
    try { return { data: JSON.parse(old), problem: '' }; } catch { /* damaged */ }
  }
  return { data: null, problem: '' };
}

// Writes are queued so an older save can never land after a newer one.
export function writeSave(data) {
  if (locked || !key) return queue;
  const copy = structuredClone(data), useKey = key, useTag = tag;
  queue = queue.then(async () => {
    localStorage.setItem(SAVE, await seal(useKey, useTag, copy));
    localStorage.removeItem(PLAIN); // only after the encrypted copy is safely written
  }).catch(() => { /* storage blocked */ });
  return queue;
}

export async function eraseSave() {
  locked = true;
  await queue;
  try { for (const k of [SAVE, PLAIN, BAD]) localStorage.removeItem(k); } catch { /* storage blocked */ }
}
