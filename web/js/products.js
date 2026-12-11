// Turning Kassalapp products into what the app needs: chain, size, unit price and offer.

// Chain ids, display names and colors. Kassalapp's store.code is the key.
export const CHAINS = {
  REMA_1000: { name: 'REMA 1000', color: '#1E3A8A' },
  KIWI: { name: 'Kiwi', color: '#65A30D' },
  COOP_EXTRA: { name: 'Extra', color: '#B91C1C' },
  COOP_PRIX: { name: 'Prix', color: '#CA8A04' },
  BUNNPRIS: { name: 'Bunnpris', color: '#EA580C' },
  MENY_NO: { name: 'Meny', color: '#991B1B' },
  SPAR_NO: { name: 'Spar', color: '#15803D' },
  JOKER_NO: { name: 'Joker', color: '#A16207' },
  COOP_OBS: { name: 'Obs', color: '#1D4ED8' },
  COOP_MEGA: { name: 'Mega', color: '#7E22CE' },
  COOP_MARKED: { name: 'Coop Marked', color: '#0F766E' },
  ODA_NO: { name: 'Oda', color: '#DB2777' },
  NAERBUTIKKEN: { name: 'Nærbutikken', color: '#4B5563' },
};

export function chainName(id) { return (CHAINS[id] && CHAINS[id].name) || id; }
export function chainColor(id) { return (CHAINS[id] && CHAINS[id].color) || '#6B7280'; }

// Size in a base unit: grams (also used for ml, 1 ml ≈ 1 g) or pieces.
const TO_G = { g: 1, hg: 100, kg: 1000, ml: 1, cl: 10, dl: 100, l: 1000 };

export function sizeOf(weight, unit, name) {
  const u = (unit || '').toLowerCase();
  if (weight > 0 && TO_G[u]) return { g: weight * TO_G[u] };
  if (weight > 0 && (u === 'piece' || u === 'stk')) return { stk: weight };
  // Fall back to the name: "Kjøttdeig 400g", "Egg 12stk", "Melk 1,75l", "2x400 g"
  const n = (name || '').toLowerCase().replace(',', '.');
  const multi = n.match(/(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(kg|hg|g|l|dl|cl|ml)\b/);
  if (multi) return { g: Number(multi[1]) * Number(multi[2]) * TO_G[multi[3]] };
  const m = n.match(/(\d+(?:\.\d+)?)\s*(kg|hg|g|l|dl|cl|ml|stk|pk)\b/);
  if (m) {
    if (m[2] === 'stk') return { stk: Number(m[1]) };
    if (m[2] !== 'pk') return { g: Number(m[1]) * TO_G[m[2]] };
  }
  return null;
}

// "Normal price" from the price history: the median of the last 60 days.
// A product is on offer when the current price is at least 10 % below it.
function offerFrom(price, history) {
  if (!Array.isArray(history) || history.length < 2) return null;
  const since = Date.now() - 60 * 24 * 3600 * 1000;
  const prices = history
    .filter((h) => h && typeof h.price === 'number' && h.price > 0 && Date.parse(h.date) >= since)
    .map((h) => h.price)
    .sort((a, b) => a - b);
  if (prices.length < 2) return null;
  const before = prices[Math.floor(prices.length / 2)];
  const pct = Math.round((1 - price / before) * 100);
  return pct >= 10 && pct < 80 ? { before, pct } : null;
}

export function normalizeProduct(p) {
  if (!p || typeof p.current_price !== 'number' || p.current_price <= 0) return null;
  const store = p.store || {};
  const chain = store.code || store.name;
  if (!chain) return null;
  const size = sizeOf(p.weight, p.weight_unit, p.name);
  const price = p.current_price;
  return {
    id: p.id,
    ean: p.ean || null,
    name: p.name || '',
    brand: p.brand || '',
    image: p.image || '',
    chain,
    price,
    size,
    unitPrice: size && size.g ? price / (size.g / 1000) : (typeof p.current_unit_price === 'number' ? p.current_unit_price : null),
    offer: offerFrom(price, p.price_history),
    updated: p.updated_at || null,
  };
}

const norm = (s) => s.toLowerCase().normalize('NFC');

// Does a product name fit an ingredient? `match`: all words must appear; `avoid`: none may.
export function fits(product, ing) {
  const n = norm(product.name);
  const need = ing.match || [ing.q];
  if (!need.every((w) => n.includes(norm(w)))) return false;
  if ((ing.avoid || []).some((w) => n.includes(norm(w)))) return false;
  return true;
}

export function kr(v, decimals = 0) {
  if (v == null || !isFinite(v)) return '–';
  return v.toLocaleString('nb-NO', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + ' kr';
}

export function unitLabel(p) {
  if (p.size && p.size.g) return kr(p.unitPrice, 2) + '/kg';
  if (p.size && p.size.stk) return kr(p.price / p.size.stk, 2) + '/stk';
  return '';
}

export function sizeLabel(size) {
  if (!size) return '';
  if (size.stk) return size.stk + ' stk';
  return size.g >= 1000 ? (size.g / 1000).toLocaleString('nb-NO') + ' kg' : Math.round(size.g) + ' g';
}
