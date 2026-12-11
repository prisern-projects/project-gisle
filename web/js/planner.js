// Prices dinners from live product data, builds a cheap weekly menu and the shopping list.
import { INGREDIENTS, RECIPES, parseAmount } from './recipes.js';
import { fits } from './products.js';
import { searchProducts } from './api.js';
import { settings } from './store.js';

// ingredient id -> products that fit it (all chains)
let DATA = {};

export function hasData() { return Object.keys(DATA).length > 0; }

export async function loadIngredients(onProgress, { force = false } = {}) {
  const ids = Object.keys(INGREDIENTS);
  const out = {};
  let done = 0;
  let firstError = null;
  for (const id of ids) {
    const ing = INGREDIENTS[id];
    try {
      const items = await searchProducts(ing.q, { force });
      out[id] = items.filter((p) => fits(p, ing));
    } catch (e) {
      if (e.kind === 'nokey' || e.kind === 'auth') throw e;
      firstError = firstError || e;
      out[id] = [];
    }
    onProgress && onProgress(++done, ids.length);
  }
  DATA = out;
  if (firstError && Object.values(out).every((l) => l.length === 0)) throw firstError;
  return out;
}

function allowed(chain) {
  const s = settings();
  return !s.chains || s.chains.includes(chain);
}

export function chainsInData() {
  const set = new Set();
  Object.values(DATA).forEach((list) => list.forEach((p) => set.add(p.chain)));
  return [...set];
}

// Cost of `amount` of an ingredient in one chain, counting only what the dinner uses.
function usedCost(products, amount, chain) {
  let best = null;
  for (const p of products) {
    if (p.chain !== chain) continue;
    let cost = null;
    if (amount.pk) cost = p.price;
    else if (amount.g && p.size && p.size.g) cost = (p.price / p.size.g) * amount.g;
    else if (amount.stk && p.size && p.size.stk) cost = (p.price / p.size.stk) * amount.stk;
    else if (amount.stk && p.size && p.size.g) cost = (p.price / p.size.g) * amount.stk * 60; // ~60 g per egg
    if (cost != null && (!best || cost < best.cost)) best = { cost, product: p };
  }
  return best;
}

// Cheapest way to buy at least `need` of an ingredient in one chain (whole packages).
function buyCost(products, need, chain) {
  let best = null;
  for (const p of products) {
    if (p.chain !== chain) continue;
    let count = null;
    if (need.pk) count = need.pk;
    else if (need.g && p.size && p.size.g) count = Math.max(1, Math.ceil(need.g / p.size.g - 0.05));
    else if (need.stk && p.size && p.size.stk) count = Math.max(1, Math.ceil(need.stk / p.size.stk));
    if (count == null) continue;
    const cost = count * p.price;
    if (!best || cost < best.cost) best = { cost, count, product: p };
  }
  return best;
}

function scaled(amount, k) {
  if (amount.pk) return amount;
  if (amount.stk) return { stk: Math.ceil(amount.stk * k) };
  return { g: amount.g * k };
}

const scale = () => settings().portions / 4;

// Price a dinner: best single chain, plus cheapest per ingredient across chains.
// With `atChain`, the dinner is priced in that chain (the week's shopping store).
export function priceRecipe(recipe, atChain = null) {
  const k = scale();
  const chains = chainsInData().filter(allowed);
  const lines = recipe.items.map(([id, a]) => ({ id, amount: scaled(parseAmount(a), k) }));
  const byChain = {};
  for (const c of chains) {
    let total = 0;
    let missing = 0;
    let offers = 0;
    for (const l of lines) {
      const b = usedCost(DATA[l.id] || [], l.amount, c);
      if (b) { total += b.cost; if (b.product.offer) offers++; } else missing++;
    }
    byChain[c] = { total, missing, offers };
  }
  const complete = Object.entries(byChain).filter(([, v]) => v.missing === 0).sort((a, b) => a[1].total - b[1].total);

  let mixed = 0;
  let mixedMissing = 0;
  const one = complete[0] ? { chain: complete[0][0], total: complete[0][1].total, offers: complete[0][1].offers } : null;
  const fixed = atChain || (settings().oneStore && one ? one.chain : null);
  const detail = lines.map((l) => {
    let best = null;
    for (const c of fixed ? [fixed] : chains) {
      const b = usedCost(DATA[l.id] || [], l.amount, c);
      if (b && (!best || b.cost < best.cost)) best = b;
    }
    if (best) mixed += best.cost; else mixedMissing++;
    return { ...l, best };
  });

  let total;
  if (fixed) total = mixedMissing === 0 ? mixed : null;
  else total = mixedMissing === 0 ? mixed : (one ? one.total : null);
  return {
    recipe, detail, one, chain: fixed, missing: mixedMissing,
    total, perPortion: total != null ? total / settings().portions : null,
    offers: detail.filter((d) => d.best && d.best.product.offer).length,
    ranking: complete.map(([chain, v]) => ({ chain, total: v.total })),
  };
}

export function priceAll() {
  return RECIPES.map((r) => priceRecipe(r)).filter((r) => r.total != null).sort((a, b) => a.total - b.total);
}

// A week of dinners: cheapest first, but not the same kind of protein two days in a row.
export function makePlan(days = 7, { shuffle = false, keep = {} } = {}) {
  let ranked = priceAll();
  if (shuffle) {
    // Pick among the cheapest dinners with some randomness so "Ny meny" gives a different week.
    ranked = ranked.map((r, i) => ({ r, w: i + Math.random() * 8 })).sort((a, b) => a.w - b.w).map((x) => x.r);
  }
  const plan = [];
  const used = new Set(Object.values(keep));
  for (let d = 0; d < days; d++) {
    if (keep[d]) { plan.push(keep[d]); continue; }
    const prevKind = plan[d - 1] && RECIPES.find((r) => r.id === plan[d - 1])?.kind;
    const pick = ranked.find((r) => !used.has(r.recipe.id) && r.recipe.kind !== prevKind)
      || ranked.find((r) => !used.has(r.recipe.id))
      || ranked[d % Math.max(1, ranked.length)];
    if (!pick) break;
    used.add(pick.recipe.id);
    plan.push(pick.recipe.id);
  }
  return plan;
}

// Alternatives for one day: the cheapest dinners not already in the plan.
export function alternatives(plan, day, n = 8) {
  const inPlan = new Set(plan);
  return priceAll().filter((r) => !inPlan.has(r.recipe.id)).slice(0, n);
}

// Shopping list for the whole plan. Returns { chain?, groups: [{chain, lines, total}], total }
export function shoppingList(plan) {
  const k = scale();
  const need = {};
  plan.forEach((rid) => {
    const r = RECIPES.find((x) => x.id === rid);
    if (!r) return;
    r.items.forEach(([id, a]) => {
      const amt = scaled(parseAmount(a), k);
      const n = need[id] || (need[id] = {});
      for (const key of Object.keys(amt)) n[key] = (n[key] || 0) + amt[key];
    });
  });
  // An ingredient needed both as packages and by weight: buy by weight.
  Object.values(need).forEach((n) => { if (n.pk && (n.g || n.stk)) delete n.pk; });

  const chains = chainsInData().filter(allowed);
  const ids = Object.keys(need);

  const line = (id, b) => ({ id, need: need[id], buy: b });

  if (settings().oneStore) {
    let best = null;
    for (const c of chains) {
      let total = 0;
      let covered = 0;
      const lines = ids.map((id) => {
        const b = buyCost(DATA[id] || [], need[id], c);
        if (b) { total += b.cost; covered++; }
        return line(id, b);
      });
      if (!best || covered > best.covered || (covered === best.covered && total < best.total)) {
        best = { chain: c, total, covered, lines };
      }
    }
    if (!best) return { groups: [], total: 0 };
    const missing = best.lines.filter((l) => !l.buy);
    return { chain: best.chain, total: best.total, groups: [{ chain: best.chain, lines: best.lines.filter((l) => l.buy), total: best.total }], missing };
  }

  const groups = {};
  const missing = [];
  let total = 0;
  ids.forEach((id) => {
    let best = null;
    let bestChain = null;
    for (const c of chains) {
      const b = buyCost(DATA[id] || [], need[id], c);
      if (b && (!best || b.cost < best.cost)) { best = b; bestChain = c; }
    }
    if (!best) { missing.push(line(id, null)); return; }
    const g = groups[bestChain] || (groups[bestChain] = { chain: bestChain, lines: [], total: 0 });
    g.lines.push(line(id, best));
    g.total += best.cost;
    total += best.cost;
  });
  return { total, groups: Object.values(groups).sort((a, b) => b.lines.length - a.lines.length), missing };
}
