import { appVersion, initUpdates, applyUpdate, checkForUpdates } from './updates.js';
import { settings, saveSettings, load, save } from './store.js';
import { AREAS, CHAINS, chainName, chainColor, cachedOffers, lastOffers, fetchOffers } from './tjek.js';
import { INGREDIENTS, RECIPES, amountLabel, weightLabel } from './recipes.js';
import { setOffers, hasOffers, priceRecipe, makePlan, alternatives, shoppingList } from './planner.js';

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['Søndag', 'Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag'];
const DAY_COLORS = ['#FF6B4A', '#F43F7F', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EC4899'];

// Remove data left by version 0.1.0 (Kassalapp cache).
Object.keys(localStorage).filter((k) => k.startsWith('gisle.cache:')).forEach((k) => localStorage.removeItem(k));

let tab = 'middag';
let sub = null;
let loading = null;      // promise while offers are being fetched
let progress = [0, 0];
let data = null;         // { ts, area, offers }

// ---------- theme ----------

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const phoneDark = () => (window.AndroidApp && window.AndroidApp.systemDark ? window.AndroidApp.systemDark() : darkQuery.matches);
function applyTheme() {
  const t = settings().theme;
  const dark = t === 'dark' || (t === 'auto' && phoneDark());
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (window.AndroidApp && window.AndroidApp.setDark) window.AndroidApp.setDark(dark);
}
darkQuery.addEventListener('change', applyTheme);
window.onNativeTheme = applyTheme;
applyTheme();

// ---------- formatting ----------

function kr(v, dec = 0) {
  if (v == null || !isFinite(v)) return '–';
  return v.toLocaleString('nb-NO', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' kr';
}
function chip(chain) { return `<span class="chain" style="--c:${chainColor(chain)}">${esc(chainName(chain))}</span>`; }
function unitText(o) {
  if (o.perKg) return kr(o.perKg, 2) + '/kg';
  if (o.perStk) return kr(o.perStk, 2) + '/stk';
  return '';
}
function untilText(o) {
  if (!o.till) return '';
  const d = new Date(o.till - 1000);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  if (o.from && o.from > Date.now()) return 'fra ' + DAYS[new Date(o.from).getDay()].toLowerCase();
  if (days <= 0) return 'siste dag i dag';
  if (days === 1) return 'til i morgen';
  if (days < 7) return 'til ' + DAYS[d.getDay()].toLowerCase();
  return 'til ' + d.getDate() + '.' + (d.getMonth() + 1) + '.';
}
function area() { return AREAS.find((a) => a.name === settings().area) || AREAS[0]; }

// ---------- data ----------

function loadOffers(force = false) {
  if (loading) return loading;
  if (!force) {
    const c = cachedOffers(area());
    if (c) { data = c; setOffers(c.offers); return Promise.resolve(); }
  }
  progress = [0, 0];
  loading = fetchOffers(area(), (done, total) => { progress = [done, total]; if (!data) render(); })
    .then((r) => { data = r; setOffers(r.offers); })
    .catch((e) => {
      const old = lastOffers();
      if (old && old.offers && old.offers.length && !data) { data = { ...old, stale: true }; setOffers(old.offers); }
      throw e;
    })
    .finally(() => { loading = null; });
  return loading;
}

function loadingCard() {
  const [done, total] = progress;
  const pct = total ? Math.round((done / total) * 100) : 5;
  return `<div class="card loading">
    <div class="spin">🛒</div>
    <h2>Blar gjennom kundeavisene…</h2>
    <p class="muted">${total ? `${done} av ${total} aviser i ${esc(area().name)}` : 'Finner ukens aviser'}</p>
    <div class="bar"><i style="width:${pct}%"></i></div>
  </div>`;
}

function errorCard(e) {
  return `<div class="card error"><h2>😕 Fikk ikke hentet tilbudene</h2><p>${esc(e.message || e)}</p>
    <button data-act="prov-igjen">Prøv igjen</button></div>`;
}

async function withOffers(draw) {
  if (!hasOffers()) {
    view.innerHTML = loadingCard();
    try { await loadOffers(); } catch (e) { if (!hasOffers()) { view.innerHTML = errorCard(e); return; } }
  }
  draw();
}

function sheet(html) {
  closeSheet();
  const el = document.createElement('div');
  el.className = 'sheet-wrap';
  el.innerHTML = `<div class="sheet"><button class="close" aria-label="Lukk">✕</button>${html}</div>`;
  el.addEventListener('click', (ev) => { if (ev.target === el || ev.target.closest('.close')) closeSheet(); });
  document.body.appendChild(el);
  return el;
}
function closeSheet() { const s = $('.sheet-wrap'); if (s) { s.remove(); return true; } return false; }

// ---------- Middag ----------

function planStart() {
  const s = load('planStart', null);
  const d = s ? new Date(s) : new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function currentPlan() {
  const p = load('plan', null);
  return Array.isArray(p) && p.length === 7 && p.every((id) => RECIPES.some((r) => r.id === id)) ? p : null;
}
function newPlan(shuffle) {
  const plan = makePlan(7, { shuffle });
  const t = new Date();
  save('plan', plan);
  save('planStart', new Date(t.getFullYear(), t.getMonth(), t.getDate()).toISOString());
  save('checked', {});
  return plan;
}

function renderMiddag() {
  if (sub === 'handleliste') return renderHandleliste();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let plan = currentPlan();
  if (!plan || planStart().getTime() + 6 * 864e5 < today.getTime()) plan = newPlan(false);
  const list = shoppingList(plan);
  const priced = plan.map((id) => priceRecipe(RECIPES.find((r) => r.id === id), list.chain));
  const s = settings();
  const saved = priced.reduce((a, p) => a + p.saved, 0);

  view.innerHTML = `
    <div class="hero">
      <div>
        <p class="hero-label">Ukas middager</p>
        <p class="hero-sum">${kr(priced.reduce((a, p) => a + p.total, 0))}</p>
        <p class="hero-sub">${kr(priced.reduce((a, p) => a + p.perPortion, 0) / 7)} per porsjon · ${s.portions} porsjoner
          ${saved >= 5 ? `<br>Du sparer ca. <b>${kr(saved)}</b> på tilbud` : ''}</p>
      </div>
      <button class="hero-btn" data-act="handleliste">🧾 Handleliste</button>
    </div>
    ${data && data.stale ? '<p class="note">Viser forrige ukes tilbud – fikk ikke kontakt med Mattilbud.</p>' : ''}
    <div class="days">
      ${priced.map((p, i) => {
        const d = new Date(planStart().getTime() + i * 864e5);
        const isToday = d.getTime() === today.getTime();
        return `<button class="day${isToday ? ' today' : ''}" data-day="${i}" style="--accent:${DAY_COLORS[i % 7]}">
          <span class="emoji">${p.recipe.emoji}</span>
          <span class="day-body">
            <span class="when">${isToday ? 'I dag' : DAYS[d.getDay()]} · ${d.getDate()}.${d.getMonth() + 1}.</span>
            <span class="dish">${esc(p.recipe.name)}</span>
            <span class="meta"><b>${kr(p.total)}</b> <span>${kr(p.perPortion)}/porsjon</span>
              ${p.offers ? `<span class="tag">🏷 ${p.offers} på tilbud</span>` : ''}</span>
          </span>
        </button>`;
      }).join('')}
    </div>
    <div class="row center">
      <button class="soft" data-act="ny">🎲 Ny meny</button>
      <button class="soft" data-act="oppdater">🔄 Oppdater tilbud</button>
    </div>
    <p class="fine">Pris per dag er det du bruker av varene. Varer som ikke er på tilbud er regnet med vanlig lavpris.
      ${data ? `Tilbud fra ${data.catalogs || 'flere'} kundeaviser i ${esc(data.area)}.` : ''}</p>`;
}

function showRecipe(day) {
  const plan = currentPlan();
  const r = RECIPES.find((x) => x.id === plan[day]);
  const list = shoppingList(plan);
  const p = priceRecipe(r, list.chain);
  const s = settings();
  const el = sheet(`
    <div class="sheet-head" style="--accent:${DAY_COLORS[day % 7]}"><span class="emoji big">${r.emoji}</span>
      <div><h2>${esc(r.name)}</h2><p>${r.min} min · ${s.portions} porsjoner · <b>${kr(p.total)}</b></p></div></div>
    <h3>Du trenger</h3>
    <ul class="ings">
      ${p.detail.map((d) => `<li>
        <span class="what"><b>${esc(INGREDIENTS[d.id].label)}</b> <span class="muted">${amountLabel(d.raw, s.portions / 4, INGREDIENTS[d.id].liquid)}</span>
          ${d.offer ? `<span class="small">${chip(d.offer.chain)} ${esc(d.offer.title)} <span class="tag">tilbud</span></span>`
            : '<span class="small muted">Vanlig pris (ca.)</span>'}</span>
        <span class="price">${kr(d.cost)}</span></li>`).join('')}
    </ul>
    <p class="fine">Du trenger også salt, pepper, olje og krydder.</p>
    <h3>Slik gjør du</h3>
    <p>${esc(r.steps)}</p>
    <h3>Bytt til en annen billig middag</h3>
    <div class="alts">
      ${alternatives(plan).map((a) => `<button class="alt" data-swap="${a.recipe.id}"><span>${a.recipe.emoji} ${esc(a.recipe.name)}</span><b>${kr(a.total)}</b></button>`).join('')}
    </div>`);
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-swap]');
    if (!b) return;
    plan[day] = b.dataset.swap;
    save('plan', plan);
    closeSheet();
    renderMiddag();
  });
}

function renderHandleliste() {
  const plan = currentPlan() || [];
  const list = shoppingList(plan);
  const checked = load('checked', {});
  const s = settings();
  view.innerHTML = `
    <button class="back" data-act="tilbake">‹ Tilbake til ukemenyen</button>
    <div class="hero small-hero">
      <div><p class="hero-label">Handleliste</p><p class="hero-sum">${kr(list.total)}</p>
        <p class="hero-sub">${list.chain ? 'Alt i ' + esc(chainName(list.chain)) : 'Billigste tilbud for hver vare'}</p></div>
      <button class="hero-btn" data-act="modus">${s.oneStore ? '🔀 Billigst per vare' : '🏪 Alt i én butikk'}</button>
    </div>
    ${list.groups.map((g) => `
      <div class="card">
        <h3>${g.chain ? chip(g.chain) + ' på tilbud' : (list.chain ? '🛒 Andre varer i ' + esc(chainName(list.chain)) : '🛒 Kjøp hvor som helst')}
          <span class="muted right">${g.chain ? '' : 'ca. '}${kr(g.total)}</span></h3>
        <ul class="shop">
          ${g.lines.map((l) => `<li class="${checked[l.id] ? 'done' : ''}" data-check="${l.id}">
            <span class="box"></span>
            <span class="what"><b>${l.offer ? (l.count > 1 ? l.count + ' × ' : '') + esc(l.offer.title) : esc(INGREDIENTS[l.id].label)}</b>
              <span class="small muted">${l.offer ? esc(INGREDIENTS[l.id].label) + (l.offer.multi ? ' · ' + esc(l.offer.multi) : '') + ' · ' + untilText(l.offer)
                : 'Trenger ' + needText(l.need, INGREDIENTS[l.id].liquid)}</span></span>
            <span class="price">${l.estimate ? 'ca. ' : ''}${kr(l.cost)}</span></li>`).join('')}
        </ul>
      </div>`).join('')}
    <p class="fine">Salt, pepper, olje, krydder og buljong er ikke med.</p>`;
}

function needText(n, liquid) {
  if (n.pk) return n.pk + ' pk';
  if (n.stk) return n.stk + ' stk';
  return weightLabel(n.g, liquid);
}

// ---------- Tilbud ----------

let offerChain = null;
let offerQuery = '';
let offerSort = 'rabatt';

function visibleOffers() {
  const s = settings();
  return data.offers.filter((o) => !s.chains || s.chains.includes(o.chain));
}

function offerRow(o) {
  return `<li class="offer">
    ${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy">` : '<span class="noimg">🛍</span>'}
    <span class="what"><b>${esc(o.title)}</b>
      <span class="small muted">${esc(o.desc).slice(0, 90)}</span>
      <span class="small">${chip(o.chain)} ${unitText(o) ? `<span class="muted">${unitText(o)}</span>` : ''} <span class="muted">${untilText(o)}</span></span></span>
    <span class="price"><b>${o.multi ? esc(o.multi) : kr(o.price, 2)}</b>
      ${o.pre ? `<s class="small muted">${kr(o.pre, 2)}</s>` : ''}
      ${o.pct >= 5 ? `<span class="tag">−${o.pct} %</span>` : ''}</span>
  </li>`;
}

function renderTilbud() {
  const all = visibleOffers();
  const chains = [...new Set(all.map((o) => o.chain))].sort((a, b) => chainName(a).localeCompare(chainName(b), 'nb'));
  const q = offerQuery.toLowerCase().trim();
  let items = all.filter((o) => (!offerChain || o.chain === offerChain) && (!q || (o.title + ' ' + o.desc).toLowerCase().includes(q)));
  if (offerSort === 'rabatt') items.sort((a, b) => (b.pct || 0) - (a.pct || 0));
  else if (offerSort === 'kilo') items.sort((a, b) => (a.perKg ?? 1e9) - (b.perKg ?? 1e9));
  else items.sort((a, b) => a.price - b.price);
  view.innerHTML = `
    <div class="searchbox"><span>🔎</span><input id="offer-q" type="search" placeholder="Søk i ${all.length} tilbud" value="${esc(offerQuery)}"></div>
    <div class="chips">
      <button class="pill${!offerChain ? ' on' : ''}" data-chain-filter="">Alle</button>
      ${chains.map((c) => `<button class="pill${offerChain === c ? ' on' : ''}" style="--c:${chainColor(c)}" data-chain-filter="${esc(c)}">${esc(chainName(c))}</button>`).join('')}
    </div>
    <div class="chips sort">
      <span class="muted small">Sorter:</span>
      <button class="pill mini${offerSort === 'rabatt' ? ' on' : ''}" data-sort="rabatt">Størst rabatt</button>
      <button class="pill mini${offerSort === 'kilo' ? ' on' : ''}" data-sort="kilo">Billigst per kg</button>
      <button class="pill mini${offerSort === 'pris' ? ' on' : ''}" data-sort="pris">Lavest pris</button>
    </div>
    <ul class="offers card">${items.slice(0, 250).map(offerRow).join('') || '<li class="empty">Ingen tilbud funnet 🤷</li>'}</ul>
    ${items.length > 250 ? `<p class="fine">Viser 250 av ${items.length}. Søk eller velg en butikk for å se flere.</p>` : ''}
    <p class="fine">Tilbud fra kundeavisene via Mattilbud. Medlemspriser (Trumf, Æ, Coop) er ikke alltid med.</p>`;
  const input = $('#offer-q');
  input.addEventListener('input', () => {
    offerQuery = input.value;
    const pos = input.selectionStart;
    renderTilbud();
    const i = $('#offer-q'); i.focus(); i.setSelectionRange(pos, pos);
  });
}

// ---------- Sammenlign ----------

let compareQuery = '';

function renderSammenlign() {
  const q = compareQuery.toLowerCase().trim();
  let body = `<div class="card hint"><h3>Hvor er det billigst?</h3><p class="muted">Søk etter en vare – for eksempel
    <a href="#" data-q="kjøttdeig">kjøttdeig</a>, <a href="#" data-q="kaffe">kaffe</a>, <a href="#" data-q="laks">laks</a> eller
    <a href="#" data-q="ost">ost</a> – og se ukens tilbud i alle butikkene, billigst per kilo først.</p></div>`;
  if (q.length >= 2) {
    const items = visibleOffers().filter((o) => (o.title + ' ' + o.desc).toLowerCase().includes(q));
    items.sort((a, b) => (a.perKg ?? (a.perStk != null ? 1e6 + a.perStk : 1e9)) - (b.perKg ?? (b.perStk != null ? 1e6 + b.perStk : 1e9)) || a.price - b.price);
    const byChain = {};
    items.forEach((o) => { if (!byChain[o.chain]) byChain[o.chain] = o; });
    const best = Object.values(byChain);
    body = items.length ? `
      <div class="card podium"><h3>🏆 Beste tilbud per butikk</h3>
        <ul class="rank">${best.map((o, i) => `<li><span class="place">${i + 1}</span>${chip(o.chain)}<span class="small ellip">${esc(o.title)}</span>
          <b>${o.perKg ? kr(o.perKg, 0) + '/kg' : kr(o.price, 2)}</b></li>`).join('')}</ul></div>
      <ul class="offers card">${items.map(offerRow).join('')}</ul>`
      : `<div class="card"><p>Ingen av kundeavisene har «${esc(compareQuery)}» på tilbud denne uka.</p></div>`;
  }
  view.innerHTML = `
    <form id="cmp" class="searchbox"><span>⚖️</span><input name="q" type="search" placeholder="Hva vil du sammenligne?" value="${esc(compareQuery)}" enterkeyhint="search"></form>
    ${body}`;
  $('#cmp').addEventListener('submit', (ev) => { ev.preventDefault(); compareQuery = ev.target.q.value; $('#cmp input').blur(); renderSammenlign(); });
}

// ---------- Innstillinger ----------

function renderInnstillinger() {
  const s = settings();
  view.innerHTML = `
    <div class="card">
      <h3>🌙 Utseende</h3>
      <div class="themes">
        ${[['light', '☀️', 'Lys'], ['dark', '🌙', 'Mørk'], ['auto', '📱', 'Som telefonen']].map(([v, i, t]) =>
          `<button class="theme-btn${s.theme === v ? ' on' : ''}" data-theme-pick="${v}"><span>${i}</span>${t}</button>`).join('')}
      </div>
    </div>
    <div class="card">
      <h3>📍 Område</h3>
      <p class="muted small">Kundeavisene kan variere litt mellom landsdeler.</p>
      <select id="area">${AREAS.map((a) => `<option${a.name === s.area ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
    </div>
    <div class="card">
      <h3>👨‍👩‍👧 Antall porsjoner</h3>
      <div class="stepper"><button class="soft" data-portions="-1">−</button><b>${s.portions}</b><button class="soft" data-portions="1">+</button></div>
    </div>
    <div class="card">
      <h3>🛒 Handle</h3>
      <label class="radio"><input type="radio" name="mode" value="one" ${s.oneStore ? 'checked' : ''}> Alt i én butikk (den billigste)</label>
      <label class="radio"><input type="radio" name="mode" value="mix" ${s.oneStore ? '' : 'checked'}> Billigste tilbud uansett butikk</label>
    </div>
    <div class="card">
      <h3>🏪 Butikker jeg handler i</h3>
      <div class="checks">${Object.keys(CHAINS).map((c) => `<label><input type="checkbox" data-chain="${esc(c)}" ${!s.chains || s.chains.includes(c) ? 'checked' : ''}> ${esc(chainName(c))}</label>`).join('')}</div>
    </div>
    <div class="card">
      <h3>ℹ️ Om Gisle</h3>
      <p class="muted small">Versjon ${esc(appVersion())}. Tilbud fra kundeavisene via Mattilbud.
        ${data ? 'Sist hentet ' + esc(new Date(data.ts).toLocaleString('nb-NO', { weekday: 'long', hour: '2-digit', minute: '2-digit' })) + '.' : ''}</p>
      <div class="row"><button class="soft" data-act="sjekk">Se etter oppdateringer</button></div>
      <p id="upd-status" class="muted small"></p>
    </div>`;
  $('#area').addEventListener('change', (ev) => {
    saveSettings({ area: ev.target.value });
    data = null; setOffers([]); save('plan', null);
    loadOffers(true).catch(() => {});
  });
  view.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => saveSettings({ oneStore: r.value === 'one' })));
  view.querySelectorAll('[data-chain]').forEach((cb) => cb.addEventListener('change', () => {
    const all = Object.keys(CHAINS);
    const on = [...view.querySelectorAll('[data-chain]')].filter((x) => x.checked).map((x) => x.dataset.chain);
    saveSettings({ chains: on.length === all.length ? null : on });
    offerChain = null;
  }));
}

// ---------- navigation ----------

function render() {
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'middag') withOffers(renderMiddag);
  else if (tab === 'tilbud') withOffers(renderTilbud);
  else if (tab === 'sammenlign') withOffers(renderSammenlign);
  else renderInnstillinger();
}

function go(t) { tab = t; sub = null; closeSheet(); window.scrollTo(0, 0); render(); }

document.querySelector('nav').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-tab]');
  if (b) go(b.dataset.tab);
});

view.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-theme-pick],[data-act],[data-day],[data-chain-filter],[data-sort],[data-check],[data-portions],[data-q]');
  if (!t) return;
  if (t.dataset.themePick) { saveSettings({ theme: t.dataset.themePick }); applyTheme(); return renderInnstillinger(); }
  if (t.dataset.q) { ev.preventDefault(); compareQuery = t.dataset.q; return renderSammenlign(); }
  if (t.dataset.day) return showRecipe(Number(t.dataset.day));
  if (t.dataset.chainFilter !== undefined) { offerChain = t.dataset.chainFilter || null; return renderTilbud(); }
  if (t.dataset.sort) { offerSort = t.dataset.sort; return renderTilbud(); }
  if (t.dataset.check) {
    const c = load('checked', {});
    c[t.dataset.check] = !c[t.dataset.check];
    save('checked', c);
    return t.classList.toggle('done', c[t.dataset.check]);
  }
  if (t.dataset.portions) {
    saveSettings({ portions: Math.min(12, Math.max(1, settings().portions + Number(t.dataset.portions))) });
    return renderInnstillinger();
  }
  switch (t.dataset.act) {
    case 'handleliste': sub = 'handleliste'; window.scrollTo(0, 0); return renderMiddag();
    case 'tilbake': sub = null; return renderMiddag();
    case 'modus': saveSettings({ oneStore: !settings().oneStore }); return renderMiddag();
    case 'ny': newPlan(true); return renderMiddag();
    case 'oppdater':
    case 'prov-igjen':
      view.innerHTML = loadingCard();
      data = null; setOffers([]);
      try { await loadOffers(true); } catch (e) { if (!hasOffers()) { view.innerHTML = errorCard(e); return; } }
      return render();
    case 'sjekk': {
      const st = $('#upd-status');
      st.textContent = 'Sjekker…';
      const res = await checkForUpdates();
      st.textContent = { available: 'En ny versjon er klar.', latest: 'Du har nyeste versjon.', offline: 'Fikk ikke kontakt med GitHub.', unsupported: 'Oppdateringer virker bare i Android-appen.' }[res];
      return;
    }
    default:
  }
});

window.onNativeBack = () => {
  if (closeSheet()) return true;
  if (sub) { sub = null; renderMiddag(); return true; }
  if (tab !== 'middag') { go('middag'); return true; }
  return false;
};

initUpdates((version) => {
  $('#update-version').textContent = version;
  $('#update').hidden = false;
});
$('#update-btn').addEventListener('click', applyUpdate);

render();
