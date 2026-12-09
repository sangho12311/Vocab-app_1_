// Whole app state lives in one IndexedDB record (browser only).
import { defaultState, migrate } from './core/state.js';

let dbp;
const open = () => (dbp ??= new Promise((res, rej) => {
  const r = indexedDB.open('vocab', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
}));

const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('kv', mode);
    const req = fn(t.objectStore('kv'));
    t.oncomplete = () => res(req.result);
    t.onerror = () => rej(t.error);
  });
};

export async function loadState() {
  const raw = await tx('readonly', (s) => s.get('state'));
  if (!raw) navigator.storage?.persist?.(); // first run: ask the browser not to evict our data
  return raw ? migrate(raw) : defaultState();
}

export const saveState = (state) => tx('readwrite', (s) => s.put(state, 'state'));
