// Offers from the grocery chains' weekly flyers (kundeaviser), via Tjek, the service behind Mattilbud.
// Unofficial, keyless API: GET /v2/catalogs near a location, then GET /v2/offers per catalog.
import { load, save } from './store.js';

const API = 'https://squid-api.tjek.com/v2';
export const CACHE_MS = 6 * 60 * 60 * 1000;

// Grocery chains on Tjek: dealer id -> name and brand color. Other dealers (Jula, Europris …) are skipped.
export const CHAINS = {
  faa0Ym: { name: 'REMA 1000', color: '#1E3A8A' },
  '257bxm': { name: 'Kiwi', color: '#5BA829' },
  '80742m': { name: 'Extra', color: '#D7263D' },
  f5d5lm: { name: 'Prix', color: '#E3A008' },
  '5b11sm': { name: 'Bunnpris', color: '#F26B21' },
  '4333pm': { name: 'Meny', color: '#B4123E' },
  c062vm: { name: 'Spar', color: '#0E8A43' },
  b3e8Fm: { name: 'Joker', color: '#C2410C' },
  '51dawm': { name: 'Obs', color: '#1D4ED8' },
  de79dm: { name: 'Mega', color: '#7C3AED' },
  '68baam': { name: 'Coop Marked', color: '#0F766E' },
  '2686gD': { name: 'Matkroken', color: '#B45309' },
  '5861Qq': { name: 'Nærbutikken', color: '#475569' },
};

export const AREAS = [
  { name: 'Oslo', lat: 59.9139, lng: 10.7522 },
  { name: 'Bergen', lat: 60.3913, lng: 5.3221 },
  { name: 'Trondheim', lat: 63.4305, lng: 10.3951 },
  { name: 'Stavanger', lat: 58.97, lng: 5.7331 },
  { name: 'Kristiansand', lat: 58.1467, lng: 7.9956 },
  { name: 'Drammen', lat: 59.7439, lng: 10.2045 },
  { name: 'Fredrikstad', lat: 59.2181, lng: 10.9298 },
  { name: 'Tromsø', lat: 69.6492, lng: 18.9553 },
  { name: 'Bodø', lat: 67.2804, lng: 14.4049 },
  { name: 'Ålesund', lat: 62.4722, lng: 6.1495 },
  { name: 'Hamar', lat: 60.7945, lng: 11.0680 },
  { name: 'Lillehammer', lat: 61.1153, lng: 10.4662 },
  { name: 'Tønsberg', lat: 59.2675, lng: 10.4076 },
  { name: 'Haugesund', lat: 59.4138, lng: 5.2680 },
];

export function chainName(id) { return (CHAINS[id] && CHAINS[id].name) || id; }
export function chainColor(id) { return (CHAINS[id] && CHAINS[id].color) || '#64748B'; }

// ---------- HTTP (native bridge in the app, fetch in a browser) ----------

const native = window.AndroidApp && window.AndroidApp.http ? window.AndroidApp : null;
const waiting = new Map();
let seq = 0;
window.onNativeHttp = (id, status, body) => {
  const done = waiting.get(id);
  if (done) { waiting.delete(id); done({ status, body }); }
};

function rawGet(url) {
  if (native) {
    return new Promise((resolve) => {
      const id = 'r' + (++seq);
      waiting.set(id, resolve);
      native.http(id, url, JSON.stringify({ Accept: 'application/json' }));
    });
  }
  return fetch(url, { headers: { Accept: 'application/json' } })
    .then(async (r) => ({ status: r.status, body: await r.text() }))
    .catch((e) => ({ status: 0, body: String(e) }));
}

async function getJSON(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { status, body } = await rawGet(url);
    if (status === 200) {
      try { return JSON.parse(body); } catch { throw new Error('Uventet svar fra Mattilbud'); }
    }
    if (status === 0) throw new Error('Ingen internettforbindelse');
    if (status === 429 || status >= 500) { await new Promise((r) => setTimeout(r, 2000 * (attempt + 1))); continue; }
    throw new Error('Mattilbud svarte ' + status);
  }
  throw new Error('Mattilbud svarer ikke akkurat nå. Prøv igjen om litt.');
}

async function pool(items, limit, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

// ---------- understanding an offer ----------

const num = (s) => parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));
const TO_KG = { g: 0.001, kg: 1, hg: 0.1, ml: 0.001, cl: 0.01, dl: 0.1, l: 1 };

export function parseDate(s) {
  if (!s) return null;
  const t = Date.parse(String(s).replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return isNaN(t) ? null : t;
}

// "Pr kg 69,39", "72,46/kg", "Kilopris 99,90", "pr. liter 21,90"
function printedUnit(text) {
  const t = text.toLowerCase();
  let m = t.match(/(?:pr\.?|per)\s*(kg|kilo|l|liter)\.?\s*(?:kr\.?\s*)?(\d+[.,]\d{1,2})/);
  if (m) return num(m[2]);
  m = t.match(/(\d+[.,]\d{2})\s*(?:kr\.?\s*)?(?:\/|pr\.?\s*|per\s*)(kg|kilo|l|liter)\b/);
  if (m) return num(m[1]);
  m = t.match(/(kilo|liter)pris:?\s*(?:fra\s*)?(?:kr\.?\s*)?(\d+[.,]\d{1,2})/);
  if (m) return num(m[2]);
  return null;
}

// "3 for 2" -> {n:3, payFor:2}; "4 for 50" -> {n:4, total:50}
function multiBuy(text) {
  const t = text.toLowerCase();
  let m = t.match(/kjøp\s+(\d{1,2})\D{0,12}betal\s+(?:for\s+)?(\d{1,2})\b/);
  if (m && +m[2] < +m[1]) return { n: +m[1], payFor: +m[2] };
  m = t.match(/\b(\d{1,2})\s*(?:stk\.?\s*|pk\.?\s*)?for\s*(?:kr\.?\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:,-|kr\b)?/);
  if (!m) return null;
  const n = +m[1];
  const v = num(m[2]);
  if (n < 2 || n > 24) return null;
  return Number.isInteger(v) && v < n ? { n, payFor: v } : { n, total: v };
}

// Size of one package, in kg (or litres) or pieces.
function sizeFrom(o, text) {
  const q = o.quantity || {};
  const si = q.unit && q.unit.si;
  const pieces = (q.pieces && q.pieces.from) || 1;
  if (si && q.size && q.size.from && q.size.from === (q.size.to || q.size.from)) {
    if (si.symbol === 'kg' || si.symbol === 'l') return { kg: q.size.from * (si.factor || 1) * pieces };
    if (si.symbol === 'pcs') return { stk: q.size.from * pieces };
  }
  const t = text.toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  let m = t.match(/\b(\d{1,2})\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|hg|g|l|dl|cl|ml)\b/);
  if (m) return { kg: +m[1] * +m[2] * TO_KG[m[3]] };
  const all = [...t.matchAll(/(?:^|[^\d.\-–])(\d+(?:\.\d+)?)\s*(kg|hg|g|l|dl|cl|ml)\b(?!\s*[-–]\s*\d)/g)];
  if (all.length === 1) return { kg: +all[0][1] * TO_KG[all[0][2]] };
  m = t.match(/\b(\d{1,2})\s*(?:stk|pk)\b/);
  if (m && +m[1] > 1) return { stk: +m[1] };
  return null;
}

export function normalizeOffer(o) {
  const price = o.pricing && typeof o.pricing.price === 'number' ? o.pricing.price : null;
  const title = (o.heading || '').trim();
  if (!price || price <= 0 || !title || !CHAINS[o.dealer_id]) return null;
  const desc = (o.description || '').split('\n').map((s) => s.trim()).filter(Boolean).join(' · ');
  const text = title + ' · ' + desc;
  const pre = o.pricing.pre_price && o.pricing.pre_price > price ? o.pricing.pre_price : null;
  const mb = multiBuy(text);
  const perKgPrinted = printedUnit(desc);
  const looseKg = /\b(pr\.?|per)\s*(kg|kilo)\b/i.test(desc) && !perKgPrinted && !mb;
  const size = looseKg ? { kg: 1 } : sizeFrom(o, text);

  let each = price;              // price of one package
  if (mb) each = mb.total != null ? mb.total / mb.n : (price * mb.payFor) / mb.n;

  let perKg = perKgPrinted;
  if (perKg == null && size && size.kg) perKg = each / size.kg;
  const perStk = size && size.stk ? each / size.stk : null;

  return {
    id: o.id,
    chain: o.dealer_id,
    title: title.charAt(0) + title.slice(1).toLowerCase(),
    desc,
    price,
    pre,
    pct: pre ? Math.round((1 - price / pre) * 100) : null,
    multi: mb ? (mb.payFor ? `${mb.n} for ${mb.payFor}` : `${mb.n} for ${String(mb.total).replace('.', ',')}`) : null,
    each,
    size: looseKg ? null : size,
    loose: looseKg,
    perKg: perKg != null && isFinite(perKg) ? perKg : null,
    perStk: perStk != null && isFinite(perStk) ? perStk : null,
    from: parseDate(o.run_from),
    till: parseDate(o.run_till),
    img: o.images ? (o.images.thumb || o.images.view || '') : '',
  };
}

// Words that show an offer is not food (flyers from Obs, Extra and others carry other goods too).
const NON_FOOD = ['vaskemiddel', 'oppvask', 'toalettpapir', 'tørkerull', 'bleier', 'sjampo', 'tannkrem', 'deodorant',
  'batteri', 'lyspære', 'pære e27', 'stekepanne', 'kjele', 'håndkle', 'sengetøy', 'leke', 'kattemat', 'hundemat',
  'kattesand', 'blomst', 'potteplante', 'grill ', 'tv ', 'mobil', 'klær', 'sokker', 'servietter', 'stearinlys', 'telys'];

export function isFood(o) {
  const t = (o.title + ' ' + o.desc).toLowerCase();
  return !NON_FOOD.some((w) => t.includes(w));
}

// ---------- fetching ----------

export function cachedOffers(area) {
  const c = load('offers', null);
  if (!c || c.area !== area.name || Date.now() - c.ts > CACHE_MS) return null;
  const now = Date.now();
  c.offers = c.offers.filter((o) => !o.till || o.till > now);
  return c;
}

export function lastOffers() { return load('offers', null); }

export async function fetchOffers(area, onProgress = () => {}) {
  const catalogs = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const page = await getJSON(`${API}/catalogs?r_lat=${area.lat}&r_lng=${area.lng}&r_radius=30000&limit=100&offset=${offset}`);
    if (!Array.isArray(page)) throw new Error('Uventet svar fra Mattilbud');
    catalogs.push(...page);
    if (page.length < 100) break;
  }
  const now = Date.now();
  const wanted = catalogs.filter((c) => CHAINS[c.dealer_id] && (parseDate(c.run_till) || now + 1) > now && c.offer_count > 0);
  let done = 0;
  onProgress(0, wanted.length);
  const lists = await pool(wanted, 4, async (c) => {
    const all = [];
    for (let offset = 0; offset < 2000; offset += 100) {
      const page = await getJSON(`${API}/offers?catalog_id=${encodeURIComponent(c.id)}&limit=100&offset=${offset}`);
      if (!Array.isArray(page)) break;
      all.push(...page);
      if (page.length < 100) break;
    }
    onProgress(++done, wanted.length);
    return all;
  });

  const seen = new Set();
  const offers = [];
  for (const raw of lists.flat()) {
    const o = normalizeOffer(raw);
    if (!o || (o.till && o.till < now) || !isFood(o)) continue;
    const key = o.chain + '|' + o.title.toLowerCase() + '|' + o.price;
    if (seen.has(key)) continue;
    seen.add(key);
    offers.push(o);
  }
  const result = { ts: now, area: area.name, catalogs: wanted.length, offers };
  if (!save('offers', result)) { // too big for storage: keep the useful part
    save('offers', { ...result, offers: offers.map(({ desc, ...rest }) => ({ ...rest, desc: desc.slice(0, 80) })) });
  }
  return result;
}
