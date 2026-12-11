// Small wrapper around localStorage for settings, plan and cached API answers.
const PREFIX = 'gisle.';

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

export function save(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function remove(key) { localStorage.removeItem(PREFIX + key); }

const DEFAULT_SETTINGS = {
  apiKey: '',
  portions: 4,
  chains: null,      // null = all chains; otherwise list of chain ids the user shops in
  oneStore: true,    // shopping list in one store (true) or cheapest per item (false)
};

export function settings() { return { ...DEFAULT_SETTINGS, ...load('settings', {}) }; }
export function saveSettings(patch) { const s = { ...settings(), ...patch }; save('settings', s); return s; }

// Cached search results: { term: { ts, items } }. Old entries are dropped when storage is full.
export function cacheGet(term, maxAgeMs) {
  const c = load('cache:' + term, null);
  if (!c || Date.now() - c.ts > maxAgeMs) return null;
  return c.items;
}

export function cachePut(term, items) {
  if (save('cache:' + term, { ts: Date.now(), items })) return;
  clearCache();
  save('cache:' + term, { ts: Date.now(), items });
}

export function cacheAge(term) {
  const c = load('cache:' + term, null);
  return c ? c.ts : 0;
}

export function clearCache() {
  Object.keys(localStorage).filter((k) => k.startsWith(PREFIX + 'cache:')).forEach((k) => localStorage.removeItem(k));
}
