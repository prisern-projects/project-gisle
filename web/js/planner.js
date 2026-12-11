// Prices dinners from this week's flyer offers (and everyday prices for the rest),
// builds a cheap weekly menu and the shopping list.
import { INGREDIENTS, RECIPES, parseAmount } from './recipes.js';
import { settings } from './store.js';

// ingredient id -> offers that fit it
let MATCHES = {};
let OFFERS = [];

const words = (s) => s.toLowerCase().split(/[^a-zæøåéü0-9%]+/).filter(Boolean);

// A term fits a heading when a word starts or ends with it ("kyllingfilet", "jasminris", "frittgående egg").
function hasTerm(heading, term) {
  const t = term.toLowerCase();
  if (t.includes(' ')) return heading.toLowerCase().includes(t);
  return words(heading).some((w) => w === t || w.startsWith(t) || w.endsWith(t));
}

export function fits(offer, ing) {
  const need = ing.match || [ing.q];
  if (!need.every((w) => hasTerm(offer.title, w))) return false;
  const all = (offer.title + ' ' + offer.desc).toLowerCase();
  return !(ing.avoid || []).some((w) => all.includes(w.toLowerCase()));
}

function allowed(chain) {
  const s = settings();
  return !s.chains || s.chains.includes(chain);
}

export function setOffers(offers) {
  OFFERS = offers;
  MATCHES = {};
  for (const [id, ing] of Object.entries(INGREDIENTS)) MATCHES[id] = offers.filter((o) => fits(o, ing));
}

export function hasOffers() { return OFFERS.length > 0; }
export function offersFor(id) { return (MATCHES[id] || []).filter((o) => allowed(o.chain)); }

// Cost of an amount from one offer (what the dinner uses), or null if the units do not fit.
function offerCost(o, amount) {
  if (amount.pk) return o.each;
  if (amount.g && o.perKg) return (o.perKg * amount.g) / 1000;
  if (amount.stk && o.perStk) return o.perStk * amount.stk;
  if (amount.stk && o.perKg) return (o.perKg * amount.stk * 60) / 1000; // eggs sold by weight: ~60 g each
  return null;
}

function normalCost(id, amount) {
  const n = INGREDIENTS[id].normal;
  if (amount.pk) return n.pk != null ? n.pk : null;
  if (amount.g && n.kg != null) return (n.kg * amount.g) / 1000;
  if (amount.stk && n.stk != null) return n.stk * amount.stk;
  if (amount.stk && n.kg != null) return (n.kg * amount.stk * 60) / 1000;
  return null;
}

// Cheapest way to get an ingredient: the best fitting offer (optionally in one chain), else the everyday price.
export function bestFor(id, amount, chain = null) {
  let best = null;
  for (const o of offersFor(id)) {
    if (chain && o.chain !== chain) continue;
    const c = offerCost(o, amount);
    if (c != null && (!best || c < best.cost)) best = { cost: c, offer: o };
  }
  const normal = normalCost(id, amount);
  if (best && normal != null && best.cost > normal * 1.15) best = null; // an "offer" dearer than everyday price is no help
  return best || { cost: normal ?? 0, offer: null, estimate: true };
}

function scaled(amount, k) {
  if (amount.pk) return amount;
  if (amount.stk) return { stk: Math.ceil(amount.stk * k) };
  return { g: amount.g * k };
}

const scale = () => settings().portions / 4;

export function priceRecipe(recipe, chain = null) {
  const k = scale();
  const detail = recipe.items.map(([id, a]) => {
    const amount = scaled(parseAmount(a), k);
    return { id, amount, raw: a, ...bestFor(id, amount, chain) };
  });
  const total = detail.reduce((s, d) => s + d.cost, 0);
  const normal = recipe.items.reduce((s, [id, a]) => s + (normalCost(id, scaled(parseAmount(a), k)) || 0), 0);
  return {
    recipe, detail, total, normal,
    saved: Math.max(0, normal - total),
    perPortion: total / settings().portions,
    offers: detail.filter((d) => d.offer).length,
  };
}

export function priceAll(chain = null) {
  return RECIPES.map((r) => priceRecipe(r, chain)).sort((a, b) => a.total - b.total);
}

// A week of dinners: cheapest first, but not the same kind of protein two days in a row.
export function makePlan(days = 7, { shuffle = false } = {}) {
  let ranked = priceAll();
  if (shuffle) ranked = ranked.map((r, i) => ({ r, w: i + Math.random() * 8 })).sort((a, b) => a.w - b.w).map((x) => x.r);
  const plan = [];
  const used = new Set();
  for (let d = 0; d < days; d++) {
    const prevKind = plan[d - 1] && RECIPES.find((r) => r.id === plan[d - 1]).kind;
    const pick = ranked.find((r) => !used.has(r.recipe.id) && r.recipe.kind !== prevKind)
      || ranked.find((r) => !used.has(r.recipe.id));
    if (!pick) break;
    used.add(pick.recipe.id);
    plan.push(pick.recipe.id);
  }
  return plan;
}

export function alternatives(plan, n = 10) {
  const inPlan = new Set(plan);
  return priceAll().filter((r) => !inPlan.has(r.recipe.id)).slice(0, n);
}

// What to buy for the whole week. With oneStore, the chain whose offers make the week cheapest.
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
  Object.values(need).forEach((n) => { if (n.pk && (n.g || n.stk)) delete n.pk; });

  const buyLine = (id, chain) => {
    const amount = need[id];
    const b = bestFor(id, amount, chain);
    let count = 1;
    let cost = b.cost;
    if (b.offer && b.offer.size) {
      const o = b.offer;
      if (amount.g && o.size.kg) count = Math.max(1, Math.ceil(amount.g / 1000 / o.size.kg - 0.05));
      else if (amount.stk && o.size.stk) count = Math.max(1, Math.ceil(amount.stk / o.size.stk));
      cost = count * o.each;
    }
    return { id, need: amount, offer: b.offer, count, cost, estimate: !b.offer };
  };

  const ids = Object.keys(need);
  let chain = null;
  if (settings().oneStore) {
    const chains = [...new Set(OFFERS.map((o) => o.chain))].filter(allowed);
    let best = null;
    for (const c of chains) {
      const total = ids.reduce((s, id) => s + buyLine(id, c).cost, 0);
      if (!best || total < best.total) best = { chain: c, total };
    }
    chain = best ? best.chain : null;
  }
  const lines = ids.map((id) => buyLine(id, chain));
  const groups = {};
  lines.forEach((l) => {
    const key = l.offer ? l.offer.chain : '_';
    (groups[key] || (groups[key] = { chain: l.offer ? l.offer.chain : null, lines: [], total: 0 })).lines.push(l);
    groups[key].total += l.cost;
  });
  const sorted = Object.values(groups).sort((a, b) => (a.chain ? 0 : 1) - (b.chain ? 0 : 1) || b.lines.length - a.lines.length);
  return { chain, total: lines.reduce((s, l) => s + l.cost, 0), groups: sorted };
}
