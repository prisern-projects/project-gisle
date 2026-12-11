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
  theme: 'light',   // light | dark | auto (follow the phone)
  area: 'Oslo',      // where to look for flyers (chains' offers can differ by region)
  portions: 4,
  chains: null,      // null = all chains; otherwise list of chain ids the user shops in
  oneStore: true,    // shopping list in one store (true) or cheapest per item (false)
};

export function settings() { return { ...DEFAULT_SETTINGS, ...load('settings', {}) }; }
export function saveSettings(patch) { const s = { ...settings(), ...patch }; save('settings', s); return s; }
