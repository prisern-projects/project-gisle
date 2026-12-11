// Kassalapp API (https://kassal.app/api): prices from Norwegian grocery chains.
// In the Android app, requests go through the native bridge (no CORS limits);
// in a plain browser they use fetch.
import { settings, cacheGet, cachePut } from './store.js';
import { normalizeProduct } from './products.js';

const BASE = 'https://kassal.app/api/v1';
export const CACHE_MS = 12 * 60 * 60 * 1000; // prices change weekly; 12 hours is fresh enough

const native = window.AndroidApp && window.AndroidApp.http ? window.AndroidApp : null;
const waiting = new Map();
let seq = 0;

window.onNativeHttp = (id, status, body) => {
  const done = waiting.get(id);
  if (done) { waiting.delete(id); done({ status, body }); }
};

function rawGet(url, headers) {
  if (native) {
    return new Promise((resolve) => {
      const id = 'r' + (++seq);
      waiting.set(id, resolve);
      native.http(id, url, JSON.stringify(headers));
    });
  }
  return fetch(url, { headers })
    .then(async (r) => ({ status: r.status, body: await r.text() }))
    .catch((e) => ({ status: 0, body: String(e) }));
}

export class ApiError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

// Requests are spaced out so a full refresh stays under the API's rate limit.
let lastStart = 0;
const SPACING_MS = 1100;
async function throttle() {
  const wait = lastStart + SPACING_MS - Date.now();
  lastStart = Math.max(Date.now(), lastStart + SPACING_MS);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

export async function apiGet(path, params = {}) {
  const key = settings().apiKey.trim();
  if (!key) throw new ApiError('nokey', 'Mangler API-nøkkel');
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString();
  const url = BASE + path + (qs ? '?' + qs : '');
  for (let attempt = 0; attempt < 3; attempt++) {
    await throttle();
    const { status, body } = await rawGet(url, { Authorization: 'Bearer ' + key });
    if (status === 200) {
      try { return JSON.parse(body); } catch { throw new ApiError('bad', 'Uventet svar fra Kassalapp'); }
    }
    if (status === 401 || status === 403) throw new ApiError('auth', 'API-nøkkelen ble avvist');
    if (status === 429) { await new Promise((r) => setTimeout(r, 15000 * (attempt + 1))); continue; }
    if (status === 0) throw new ApiError('offline', 'Ingen internettforbindelse');
    throw new ApiError('http', 'Kassalapp svarte ' + status);
  }
  throw new ApiError('rate', 'For mange forespørsler. Prøv igjen om litt.');
}

// Search products for a term. Returns normalized products (one per store listing).
export async function searchProducts(term, { force = false } = {}) {
  const key = term.toLowerCase().trim();
  if (!force) {
    const hit = cacheGet(key, CACHE_MS);
    if (hit) return hit;
  }
  const res = await apiGet('/products', { search: key, size: 100 });
  const items = (res.data || []).map(normalizeProduct).filter(Boolean);
  cachePut(key, items);
  return items;
}

// Check that a key works (used by the settings screen).
export async function testKey() {
  await apiGet('/products', { search: 'melk', size: 1 });
}
