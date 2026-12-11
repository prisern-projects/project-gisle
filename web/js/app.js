import { appVersion, initUpdates, applyUpdate, checkForUpdates } from './updates.js';
import { settings, saveSettings, load, save, clearCache, cacheAge } from './store.js';
import { searchProducts, testKey, ApiError } from './api.js';
import { CHAINS, chainName, chainColor, kr, unitLabel, sizeLabel } from './products.js';
import { INGREDIENTS, RECIPES, OFFER_TERMS, amountLabel } from './recipes.js';
import { loadIngredients, hasData, priceRecipe, makePlan, alternatives, shoppingList, chainsInData } from './planner.js';

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['Søndag', 'Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag'];

let tab = 'middag';
let sub = null;          // 'handleliste' inside the dinner tab
let busy = false;

// ---------- shared pieces ----------

function chip(chain) {
  return `<span class="chain" style="--c:${chainColor(chain)}">${esc(chainName(chain))}</span>`;
}

function offerTag(p) {
  return p && p.offer ? `<span class="tag">−${p.offer.pct} %</span>` : '';
}

function errorText(e) {
  if (e instanceof ApiError && e.kind === 'nokey') return 'Legg inn en API-nøkkel under Innstillinger først.';
  if (e instanceof ApiError && e.kind === 'auth') return 'API-nøkkelen ble avvist. Sjekk den under Innstillinger.';
  return e.message || String(e);
}

function needKeyCard() {
  return `<div class="card intro">
    <h2>Velkommen!</h2>
    <p>Gisle henter priser fra REMA 1000, Kiwi, Extra, Meny, Spar, Bunnpris og flere via
    <b>Kassalapp</b>. For det trenger appen en gratis API-nøkkel.</p>
    <ol>
      <li>Lag en gratis konto på <a href="https://kassal.app/api">kassal.app/api</a>.</li>
      <li>Opprett en API-nøkkel og kopier den.</li>
      <li>Lim den inn under <b>Innstillinger</b>.</li>
    </ol>
    <button data-go="innstillinger">Gå til Innstillinger</button>
  </div>`;
}

function progressCard(text, done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return `<div class="card"><p>${esc(text)}</p><div class="bar"><i style="width:${pct}%"></i></div>
    <p class="muted">${done} av ${total}. Første gang tar det omtrent et minutt; etterpå husker appen prisene i 12 timer.</p></div>`;
}

function errorCard(e) { return `<div class="card error">${esc(errorText(e))}</div>`; }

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

function planDates() {
  const start = load('planStart', null);
  const d = start ? new Date(start) : new Date();
  return Array.from({ length: 7 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i));
}

function currentPlan() {
  const p = load('plan', null);
  return Array.isArray(p) && p.length && p.every((id) => RECIPES.some((r) => r.id === id)) ? p : null;
}

function newPlan(shuffle) {
  const plan = makePlan(7, { shuffle });
  save('plan', plan);
  const t = new Date();
  save('planStart', new Date(t.getFullYear(), t.getMonth(), t.getDate()).toISOString());
  save('checked', {});
  return plan;
}

async function ensureData(force = false) {
  if (hasData() && !force) return;
  busy = true;
  try {
    await loadIngredients((done, total) => {
      if (tab === 'middag') view.innerHTML = progressCard('Henter priser på middagsvarer…', done, total);
    }, { force });
  } finally { busy = false; }
}

async function renderMiddag() {
  if (!settings().apiKey) { view.innerHTML = needKeyCard(); return; }
  if (!hasData()) {
    view.innerHTML = progressCard('Henter priser på middagsvarer…', 0, Object.keys(INGREDIENTS).length);
    try { await ensureData(); } catch (e) { view.innerHTML = errorCard(e); return; }
    if (tab !== 'middag') return;
  }
  if (sub === 'handleliste') return renderHandleliste();

  let plan = currentPlan();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (!plan || planDates()[6] < today) plan = newPlan(false);
  if (!plan.length) { view.innerHTML = '<div class="card">Fant ikke nok priser til å lage en meny. Prøv «Oppdater priser» senere.</div>'; return; }

  const list = shoppingList(plan);
  const priced = plan.map((id) => priceRecipe(RECIPES.find((r) => r.id === id), list.chain || null));
  const s = settings();
  const fetched = cacheAge(INGREDIENTS.kjottdeig.q);

  view.innerHTML = `
    <div class="summary card">
      <div><span class="muted">Handleliste for uka</span><b class="big">${kr(list.total)}</b>
        <span class="muted">${list.chain ? 'alt i ' + esc(chainName(list.chain)) : 'billigste butikk per vare'} · ${s.portions} porsjoner</span></div>
      <button data-act="handleliste">Handleliste</button>
    </div>
    <div class="days">
      ${planDates().map((d, i) => {
        const p = priced[i];
        if (!p) return '';
        const isToday = d.getTime() === today.getTime();
        return `<button class="day card${isToday ? ' today' : ''}" data-day="${i}">
          <span class="when">${isToday ? 'I dag' : DAYS[d.getDay()]} <span class="muted">${d.getDate()}.${d.getMonth() + 1}.</span></span>
          <span class="dish">${esc(p.recipe.name)}</span>
          <span class="meta">
            <b>${kr(p.total)}</b> <span class="muted">(${kr(p.perPortion)} per porsjon)</span>
            ${p.total == null ? '<span class="muted">mangler pris i denne butikken</span>' : ''}
            ${p.offers ? `<span class="tag">${p.offers} på tilbud</span>` : ''}
          </span>
        </button>`;
      }).join('')}
    </div>
    <div class="row">
      <button class="ghost" data-act="ny">Ny meny</button>
      <button class="ghost" data-act="oppdater">Oppdater priser</button>
    </div>
    <p class="muted small">Prisen per dag er det du bruker av varene. Handlelisten regner hele pakninger.
      ${fetched ? 'Priser fra Kassalapp, hentet ' + esc(new Date(fetched).toLocaleString('nb-NO', { weekday: 'long', hour: '2-digit', minute: '2-digit' })) + '.' : ''}</p>`;
}

function showRecipe(day) {
  const plan = currentPlan();
  const r = RECIPES.find((x) => x.id === plan[day]);
  const list = shoppingList(plan);
  const p = priceRecipe(r, list.chain || null);
  const s = settings();
  const el = sheet(`
    <h2>${esc(r.name)}</h2>
    <p class="muted">${r.min} min · ${s.portions} porsjoner · ${kr(p.total)} (${kr(p.perPortion)} per porsjon)${p.chain ? ' i ' + esc(chainName(p.chain)) : ''}</p>
    <h3>Ingredienser</h3>
    <ul class="ings">
      ${p.detail.map((d) => {
        const amount = r.items.find(([id]) => id === d.id)[1];
        const b = d.best;
        return `<li><span><b>${esc(INGREDIENTS[d.id].label)}</b> <span class="muted">${amountLabel(amount, s.portions / 4)}</span>
          ${b ? `<br><span class="muted small">${esc(b.product.name)} ${chip(b.product.chain)} ${offerTag(b.product)}</span>` : '<br><span class="muted small">Fant ingen pris</span>'}</span>
          <span>${b ? kr(b.cost) : ''}</span></li>`;
      }).join('')}
    </ul>
    <p class="muted small">Du trenger også salt, pepper, olje og krydder.</p>
    <h3>Slik gjør du</h3>
    <p>${esc(r.steps)}</p>
    ${p.ranking.length ? `<h3>Hele middagen i én butikk</h3>
      <ul class="rank">${p.ranking.slice(0, 6).map((x) => `<li>${chip(x.chain)}<span>${kr(x.total)}</span></li>`).join('')}</ul>` : ''}
    <h3>Bytt middag</h3>
    <div class="alts">
      ${alternatives(plan, day).map((a) => `<button class="alt" data-swap="${a.recipe.id}"><span>${esc(a.recipe.name)}</span><b>${kr(a.total)}</b></button>`).join('')}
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
    <button class="back" data-act="tilbake">‹ Ukemeny</button>
    <div class="card summary"><div><span class="muted">Totalt</span><b class="big">${kr(list.total)}</b>
      <span class="muted">${list.chain ? 'Alt i ' + esc(chainName(list.chain)) : 'Billigste butikk per vare'}</span></div>
      <button class="ghost" data-act="modus">${s.oneStore ? 'Billigst per vare' : 'Alt i én butikk'}</button></div>
    ${list.groups.map((g) => `
      <h3>${chip(g.chain)} <span class="muted">${kr(g.total)}</span></h3>
      <ul class="shop">
        ${g.lines.map((l) => {
          const p = l.buy.product;
          return `<li class="${checked[l.id] ? 'done' : ''}" data-check="${l.id}">
            <span class="box"></span>
            <span class="what"><b>${l.buy.count > 1 ? l.buy.count + ' × ' : ''}${esc(p.name)}</b>
              <span class="muted small">${esc(INGREDIENTS[l.id].label)} · ${sizeLabel(p.size)} ${offerTag(p)}</span></span>
            <span>${kr(l.buy.cost)}</span></li>`;
        }).join('')}
      </ul>`).join('')}
    ${list.missing && list.missing.length ? `<p class="muted">Fant ikke pris på: ${list.missing.map((l) => esc(INGREDIENTS[l.id].label)).join(', ')}.</p>` : ''}
    <p class="muted small">Salt, pepper, olje, krydder og buljong er ikke med.</p>`;
}

// ---------- Tilbud ----------

let offerFilter = null;
let offerQuery = '';
let offersCache = null;

async function loadOffers(force) {
  const all = new Map();
  let done = 0;
  let lastError = null;
  for (const term of OFFER_TERMS) {
    try {
      (await searchProducts(term, { force })).forEach((p) => { if (p.offer) all.set(p.chain + ':' + p.id, p); });
    } catch (e) {
      if (e.kind === 'nokey' || e.kind === 'auth') throw e;
      lastError = e;
    }
    done++;
    if (tab === 'tilbud') view.innerHTML = progressCard('Leter etter tilbud i alle kjedene…', done, OFFER_TERMS.length);
  }
  if (!all.size && lastError) throw lastError;
  offersCache = [...all.values()].sort((a, b) => b.offer.pct - a.offer.pct);
}

async function renderTilbud(force = false) {
  if (!settings().apiKey) { view.innerHTML = needKeyCard(); return; }
  if (!offersCache || force) {
    if (busy) { view.innerHTML = '<div class="card">Appen henter priser. Prøv igjen om et øyeblikk.</div>'; return; }
    view.innerHTML = progressCard('Leter etter tilbud i alle kjedene…', 0, OFFER_TERMS.length);
    busy = true;
    try { await loadOffers(force); } catch (e) { busy = false; if (tab === 'tilbud') view.innerHTML = errorCard(e); return; }
    busy = false;
    if (tab !== 'tilbud') return;
  }
  const s = settings();
  const ok = (c) => !s.chains || s.chains.includes(c);
  const chains = [...new Set(offersCache.map((p) => p.chain))].filter(ok);
  const q = offerQuery.toLowerCase();
  const items = offersCache.filter((p) => ok(p.chain) && (!offerFilter || p.chain === offerFilter) && (!q || p.name.toLowerCase().includes(q)));
  view.innerHTML = `
    <input class="search" id="offer-q" type="search" placeholder="Søk i tilbudene" value="${esc(offerQuery)}">
    <div class="chips">
      <button class="pill${!offerFilter ? ' on' : ''}" data-filter="">Alle</button>
      ${chains.map((c) => `<button class="pill${offerFilter === c ? ' on' : ''}" data-filter="${esc(c)}">${esc(chainName(c))}</button>`).join('')}
    </div>
    <p class="muted small">${items.length} varer er minst 10 % billigere enn vanlig pris de siste 60 dagene.</p>
    <ul class="products">${items.slice(0, 300).map(productRow).join('')}</ul>
    ${items.length ? '' : '<p class="muted">Ingen tilbud funnet.</p>'}
    <div class="row"><button class="ghost" data-act="tilbud-oppdater">Oppdater tilbud</button></div>
    <p class="muted small">Tilbudene finnes ved å sammenligne dagens pris med prishistorikken. Kampanjer som «3 for 2» og
      medlemspriser (Trumf, Æ, Coop) vises ikke.</p>`;
  const input = $('#offer-q');
  input.addEventListener('input', () => {
    offerQuery = input.value;
    const pos = input.selectionStart;
    renderTilbud().then(() => { const i = $('#offer-q'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } });
  });
}

function productRow(p) {
  return `<li>
    ${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}
    <span class="what"><b>${esc(p.name)}</b>
      <span class="muted small">${chip(p.chain)} ${sizeLabel(p.size)} ${unitLabel(p) ? '· ' + unitLabel(p) : ''}</span></span>
    <span class="price"><b>${kr(p.price, 2)}</b>${p.offer ? `<s class="muted small">${kr(p.offer.before, 2)}</s>${offerTag(p)}` : ''}</span>
  </li>`;
}

// ---------- Sammenlign ----------

let compareQuery = '';
let compareResult = null;

async function runCompare(q) {
  compareQuery = q.trim();
  if (compareQuery.length < 3) { compareResult = { error: 'Skriv minst 3 bokstaver.' }; return renderSammenlign(); }
  compareResult = { loading: true };
  renderSammenlign();
  try {
    const s = settings();
    const items = (await searchProducts(compareQuery)).filter((p) => !s.chains || s.chains.includes(p.chain));
    const key = (p) => p.unitPrice ?? p.price;
    items.sort((a, b) => key(a) - key(b));
    compareResult = { items };
  } catch (e) { compareResult = { error: errorText(e) }; }
  if (tab === 'sammenlign') renderSammenlign();
}

function renderSammenlign() {
  if (!settings().apiKey) { view.innerHTML = needKeyCard(); return; }
  const r = compareResult;
  let body = '<p class="muted">Søk etter en vare, for eksempel «kjøttdeig», «melk» eller «kaffe», for å se hvor den er billigst.</p>';
  if (r && r.loading) body = '<p class="muted">Søker…</p>';
  else if (r && r.error) body = `<div class="card error">${esc(r.error)}</div>`;
  else if (r && r.items) {
    const byChain = {};
    r.items.forEach((p) => { if (!byChain[p.chain] || p.price < byChain[p.chain].price) byChain[p.chain] = p; });
    const cheapest = Object.values(byChain).sort((a, b) => a.price - b.price);
    body = r.items.length ? `
      <h3>Billigste treff i hver kjede</h3>
      <ul class="rank">${cheapest.map((p) => `<li>${chip(p.chain)}<span class="small">${esc(p.name)}</span><b>${kr(p.price, 2)}</b></li>`).join('')}</ul>
      <h3>Alle treff, billigst per kilo først</h3>
      <ul class="products">${r.items.map(productRow).join('')}</ul>` : '<p class="muted">Ingen treff.</p>';
  }
  view.innerHTML = `
    <form id="cmp"><input class="search" name="q" type="search" placeholder="Hva vil du sammenligne?" value="${esc(compareQuery)}" enterkeyhint="search"></form>
    ${body}`;
  $('#cmp').addEventListener('submit', (ev) => { ev.preventDefault(); $('#cmp input').blur(); runCompare(ev.target.q.value); });
}

// ---------- Innstillinger ----------

function renderInnstillinger() {
  const s = settings();
  const seen = [...new Set([...Object.keys(CHAINS), ...chainsInData()])];
  view.innerHTML = `
    <div class="card">
      <h3>Kassalapp API-nøkkel</h3>
      <p class="muted small">Gratis på <a href="https://kassal.app/api">kassal.app/api</a>. Nøkkelen lagres bare på telefonen.</p>
      <input id="key" type="password" autocomplete="off" placeholder="Lim inn nøkkelen" value="${esc(s.apiKey)}">
      <div class="row"><button data-act="lagre-nokkel">Lagre og test</button></div>
      <p id="key-status" class="muted small"></p>
    </div>
    <div class="card">
      <h3>Antall porsjoner</h3>
      <div class="stepper"><button class="ghost" data-portions="-1">−</button><b>${s.portions}</b><button class="ghost" data-portions="1">+</button></div>
    </div>
    <div class="card">
      <h3>Handle</h3>
      <label class="radio"><input type="radio" name="mode" value="one" ${s.oneStore ? 'checked' : ''}> Alt i én butikk (den billigste)</label>
      <label class="radio"><input type="radio" name="mode" value="mix" ${s.oneStore ? '' : 'checked'}> Billigste butikk for hver vare</label>
    </div>
    <div class="card">
      <h3>Butikker jeg handler i</h3>
      <div class="checks">${seen.map((c) => `<label><input type="checkbox" data-chain="${esc(c)}" ${!s.chains || s.chains.includes(c) ? 'checked' : ''}> ${esc(chainName(c))}</label>`).join('')}</div>
    </div>
    <div class="card">
      <h3>Data</h3>
      <div class="row"><button class="ghost" data-act="tom-cache">Hent alle priser på nytt</button></div>
    </div>
    <div class="card">
      <h3>Om appen</h3>
      <p class="muted small">Versjon ${esc(appVersion())}. Priser fra Kassalapp.</p>
      <div class="row"><button class="ghost" data-act="sjekk">Se etter oppdateringer</button></div>
      <p id="upd-status" class="muted small"></p>
    </div>`;
  view.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => saveSettings({ oneStore: r.value === 'one' })));
  view.querySelectorAll('[data-chain]').forEach((cb) => cb.addEventListener('change', () => {
    const on = [...view.querySelectorAll('[data-chain]')].filter((x) => x.checked).map((x) => x.dataset.chain);
    saveSettings({ chains: on.length === seen.length ? null : on });
    offerFilter = null;
  }));
}

// ---------- navigation ----------

function render() {
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  window.scrollTo(0, 0);
  if (tab === 'middag') renderMiddag();
  else if (tab === 'tilbud') renderTilbud();
  else if (tab === 'sammenlign') renderSammenlign();
  else renderInnstillinger();
}

function go(t) { tab = t; sub = null; closeSheet(); render(); }

document.querySelector('nav').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-tab]');
  if (b) go(b.dataset.tab);
});

view.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-go],[data-act],[data-day],[data-filter],[data-check],[data-portions]');
  if (!t) return;
  if (t.dataset.go) return go(t.dataset.go);
  if (t.dataset.day) return showRecipe(Number(t.dataset.day));
  if (t.dataset.filter !== undefined) { offerFilter = t.dataset.filter || null; return renderTilbud(); }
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
      if (busy) return;
      try { await ensureData(true); } catch (e) { view.innerHTML = errorCard(e); return; }
      offersCache = null;
      return renderMiddag();
    case 'tilbud-oppdater': return renderTilbud(true);
    case 'tom-cache':
      if (busy) return;
      clearCache(); offersCache = null; compareResult = null;
      go('middag');
      try { await ensureData(true); } catch (e) { view.innerHTML = errorCard(e); return; }
      return renderMiddag();
    case 'lagre-nokkel': {
      const st = $('#key-status');
      saveSettings({ apiKey: $('#key').value.trim() });
      st.textContent = 'Tester nøkkelen…';
      try { await testKey(); st.textContent = 'Nøkkelen virker. Gå til Middag for å lage ukemenyen.'; } catch (e) { st.textContent = errorText(e); }
      return;
    }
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
