import * as C from './calc.js';
import * as S from './store.js';
import { I } from './icons.js';
import * as X from './sfx.js';
import * as H from './health.js';
import * as N from './nutrition.js';
import * as F from './foods.js';
import * as SC from './scan.js';
import * as WC from './weightchart.js';
import * as T from './training.js';
import * as E from './exercises.js';
import * as LK from './link.js';

// ================================================================ state
let state = S.load();
let link = LK.loadLink(); // your health dashboard, if connected
const ui = {
  tab: location.hash.slice(1) || null, // null = the launcher
  period: 'month',
  filter: 'all',
  locked: !!state.settings.pinHash,
  hiddenAt: 0,
  hday: null, // day shown on the Health tab (null = today)
  tday: null, // day shown on the Training tab (null = today)
};
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const hintKey = 'ledger.installHint';
const showInstallHint = () => { if (STANDALONE) return false; try { return !localStorage.getItem(hintKey) && (IOS || /Android/.test(navigator.userAgent)); } catch { return false; } };
const FINE = matchMedia('(pointer: fine)').matches; // mouse/trackpad, not a phone
// Three apps share this page: Ledger (money), Health (steps and the money rules) and Diet & food.
// Opening the page shows a launcher; each app has its own tabs and a back button to the launcher.
const APPS = {
  ledger: { name: 'Ledger', tabs: [['home', 'Home', 'home'], ['ledger', 'Ledger', 'ledger'], ['accounts', 'Accounts', 'accounts'], ['pay', 'Pay', 'pay'], ['settings', 'Settings', 'settings']] },
  health: { name: 'Health', tabs: [['health', 'Today', 'steps'], ['days', 'Days', 'clock'], ['rules', 'Setup', 'settings']] },
  food: { name: 'Diet & food', tabs: [['food', 'Today', 'food'], ['meals', 'Meals', 'bowl'], ['body', 'Body', 'scale']] },
  train: { name: 'Training', tabs: [['train', 'Today', 'dumbbell'], ['tplan', 'Plan', 'calendar'], ['thist', 'History', 'clock']] },
};
const TAB_APP = Object.fromEntries(Object.entries(APPS).flatMap(([a, x]) => x.tabs.map(([t]) => [t, a])));
const TABS = Object.keys(TAB_APP);
const bootHash = location.hash;
const appOf = (tab) => TAB_APP[tab] || null;
// a link straight to a tab (or a steps link) opens it; otherwise start on the launcher
if (!TABS.includes(ui.tab)) ui.tab = null;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The theme to draw: 'auto' follows the phone's light/dark setting. */
const themeOf = (s) => (s.theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : s.theme === 'light' ? 'light' : 'dark');
/** An amount field's value in paise. Reads "1,200", "₹500/-", "1.5k", "120+80"; anything unreadable is 0. */
const amtOf = (v) => { const n = C.parseAmount(v); return Number.isFinite(n) ? n : 0; };

let lastBalance = null; // to hear when money moves
// The daily safety copy holds up to 10 copies of everything. Rewriting it on every tap froze the app for a moment,
// so it waits until you pause (or leave the app).
let snapTimer = null;
const snapSoon = () => { clearTimeout(snapTimer); snapTimer = setTimeout(snapNow, 2500); };
function snapNow() { if (!snapTimer) return; clearTimeout(snapTimer); snapTimer = null; S.autoSnapshot(state); }
function commit(msg, sound = 'success') {
  S.save(state);
  snapSoon();
  render();
  if (msg) toast(msg);
  sendSoon();
  const moved = balanceSound();
  if (moved) { X.play(moved); moneyMoment(moved); } else if (msg) X.play(sound);
}
/** Swap in a whole new set of data (restore, demo, erase) without the "money moved" sound firing. */
function swapState(next) { clearTimeout(snapTimer); snapTimer = null; state = next; lastBalance = C.balances(state).total; ui.lastTotal = null; ui.hday = null; }
/** When money moves and the balance is on screen, the figure flashes green or red as it counts to its new value. */
function moneyMoment(dir) {
  const el = $('#total-num')?.closest('.total'); if (!el) return;
  el.classList.remove('up', 'dn'); void el.offsetWidth; el.classList.add(dir === 'coinIn' ? 'up' : 'dn');
}
/** 'coinIn' / 'coinOut' if the total balance changed since the last look, else null. */
function balanceSound() {
  const bal = C.balances(state).total;
  const moved = lastBalance != null && bal !== lastBalance ? (bal > lastBalance ? 'coinIn' : 'coinOut') : null;
  lastBalance = bal;
  return moved;
}
/** A toast for "you missed something", with the error sound. */
function warn(msg) { toast(msg); X.play('error'); }
function countUp(el, from, to) {
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(), dur = 500;
  const step = (now) => {
    if (!el.isConnected) return;
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
    el.textContent = nf0.format(Math.round(from + (to - from) * e));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // frames pause when the app is in the background; never leave a half-counted number
  setTimeout(() => { if (el.isConnected) el.textContent = nf0.format(to); }, dur + 60);
}

// ================================================================ helpers
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** ₹ string from paise. */
function rs(p, { sign = false } = {}) {
  const abs = Math.abs(p);
  const body = abs % 100 ? nf2.format(abs / 100) : nf0.format(abs / 100);
  const pre = p < 0 ? '−' : sign && p > 0 ? '+' : '';
  return `${pre}₹${body}`;
}
/** Money, drawn as dots when amounts are hidden. */
const money = (p, opts) => `<span class="num money">${rs(p, opts)}</span>`;
const byId = (list, id) => list.find((x) => x.id === id);
const howMuch = (a) => (a || '').replace(/^1 × /, '').replace(/ × 1 /, ' ');
/** The small line under "Today" or "Fri, 18 Dec". */
const dayLine = (d) => esc(C.parseDate(d).toLocaleDateString('en-IN', /\d/.test(fmtDay(d)) ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' }));
const nameOf = (list, id) => byId(list, id)?.name || '';
const today = () => C.isoDate();
/** The day Health, Food and Training are in: with WHOOP connected it changes when WHOOP says you woke up, not at midnight. */
const lifeToday = () => LK.lifeDay(link);
const nowTime = () => { const d = new Date(); return `${C.pad(d.getHours())}:${C.pad(d.getMinutes())}`; };
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${C.pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}
function fmtDay(d) {
  const t = appOf(ui.tab) === 'ledger' ? today() : lifeToday();
  if (d === t) return 'Today';
  if (d === C.addDays(t, -1)) return 'Yesterday';
  const dt = C.parseDate(d);
  const sameYear = d.slice(0, 4) === t.slice(0, 4);
  return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}
const visibleEntries = () => state.entries.filter((e) => !e.hidden || state.settings.showHidden);
const sortEntries = (list) => list.slice().sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || (b.createdAt || 0) - (a.createdAt || 0));

function entryTitle(e) {
  if (e.type === 'transfer') {
    if (e.kind === 'account') return `${nameOf(state.accounts, e.accountId)} → ${nameOf(state.accounts, e.toAccountId)}`;
    return { toBank: 'Cash deposited', toCash: 'Cash withdrawn', cardBill: 'Card bill paid' }[e.kind] || 'Transfer';
  }
  // day results are saved as "Health penalty · missed steps"; the row already shows it's a cost, so just say why
  if (e.health && e.note) { const n = e.note.replace('Health penalty · ', '').replace(' · ', ', '); return n[0].toUpperCase() + n.slice(1); }
  return e.note || (e.type === 'received' ? nameOf(state.sources, e.sourceId) : '') || nameOf(state.people, e.personId)
    || nameOf(state.categories, e.categoryId) || ({ spent: 'Spent', received: 'Received', forSomeone: 'For someone' }[e.type]);
}
function entrySub(e) {
  if (e.type === 'transfer') return fmtTime(e.time);
  const who = e.type === 'received' ? nameOf(state.sources, e.sourceId) : e.personId ? `${e.type === 'forSomeone' ? 'for ' : ''}${nameOf(state.people, e.personId)}` : '';
  return [who, C.METHODS[e.method]?.label, fmtTime(e.time)].filter(Boolean).filter((x) => x !== entryTitle(e)).map(esc).join(', ');
}
const CAT_ICONS = { cat_food: ['🍜', 'food'], cat_travel: ['🚕', 'car'], cat_shop: ['🛍️', 'bag'], cat_bills: ['🧾', 'bill'], cat_fun: ['🎬', 'film'], cat_health: ['💊', 'health'], cat_study: ['📚', 'book'], cat_other: ['•', 'dots'], cat_fitness: ['🏃', 'steps'] };
/** A category's icon: a line icon for the ones that came with the app, or the emoji you picked. */
const catIcon = (c) => { const d = CAT_ICONS[c?.id]; return d && (!c.icon || c.icon === d[0]) ? I[d[1]] : c?.icon ? esc(c.icon) : I.tag; };
function entryIcon(e) {
  if (e.type === 'received') return `<div class="ic in">${I.down}</div>`;
  if (e.type === 'transfer') return `<div class="ic mv">${I.swap}</div>`;
  if (e.type === 'forSomeone') return `<div class="ic">${I.user}</div>`;
  const cat = byId(state.categories, e.categoryId);
  return `<div class="ic">${cat ? catIcon(cat) : I.up}</div>`;
}
function entryRow(e) {
  const cls = e.type === 'received' ? 'in' : e.offBalance ? 'off' : '';
  const amt = e.type === 'received' ? money(e.amount, { sign: true }) : e.type === 'transfer' ? money(e.amount) : money(-e.amount);
  const tags = [e.hidden ? '<span class="tag">hidden</span>' : '', e.offBalance ? '<span class="tag">not mine</span>' : '',
    e.expectBack ? '<span class="tag warn">owed</span>' : '', e.recurringId ? '<span class="tag">auto</span>' : '', e.health ? '<span class="tag">health</span>' : ''].join('');
  return `<button class="row" data-act="open-entry" data-id="${e.id}">
    ${entryIcon(e)}
    <div class="mid"><div class="t">${esc(entryTitle(e))}${tags}</div><div class="s">${entrySub(e)}</div></div>
    <div class="amt ${cls}">${amt}</div></button>`;
}
function groupedList(entries, { showDayTotal = true } = {}) {
  if (!entries.length) return `<div class="empty"><b>Nothing here yet</b>Tap + to add your first entry.</div>`;
  let out = '', cur = null, buf = [];
  const flush = () => {
    if (!cur) return;
    const net = buf.reduce((s, e) => s + (e.type === 'received' ? e.amount : C.isSpend(e) ? -e.amount : 0), 0);
    out += `<div class="day-head"><span>${fmtDay(cur)}</span>${showDayTotal ? `<span>${money(net, { sign: true })}</span>` : ''}</div><div class="list flat">${buf.map(entryRow).join('')}</div>`;
  };
  for (const e of sortEntries(entries)) {
    if (e.date !== cur) { flush(); cur = e.date; buf = []; }
    buf.push(e);
  }
  flush();
  return out;
}

// ================================================================ shell
function topbar() {
  const s = state.settings, app = appOf(ui.tab), a = APPS[app];
  const lock = s.pinHash && (!app || app === 'ledger') ? `<button class="icon-btn" data-act="lock-now" aria-label="Lock now">${I.lock}</button>` : '';
  return `<header class="topbar">
    ${a ? `<div class="brand"><button class="icon-btn" data-act="go-apps" aria-label="All apps">${I.back}</button><h1>${esc(a.name)}</h1></div>`
    : `<div class="brand"><div><div class="date">${esc(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }))}</div><h1>Balance</h1></div></div>`}
    <div class="top-actions">
      ${app === 'ledger' ? `<button class="icon-btn" data-act="search" aria-label="Search">${I.search}</button>` : ''}
      <button class="icon-btn ${s.hideAmounts ? 'on' : ''}" data-act="toggle-hide" aria-label="${s.hideAmounts ? 'Show amounts' : 'Hide amounts'}">${s.hideAmounts ? I.eyeOff : I.eye}</button>
      ${lock}${a ? '' : `<button class="icon-btn" data-act="open-settings" aria-label="Settings">${I.settings}</button>`}
    </div></header>`;
}
function tabbar(app) {
  const tabs = APPS[app].tabs;
  const t = ([id, label, icon]) => `<button class="tab" data-act="tab" data-tab="${id}">${I[icon]}<span>${label}</span></button>`;
  return `<nav class="tabbar" data-app="${app}" style="--n:${tabs.length}"><i class="ind"></i>${tabs.map(t).join('')}</nav>
    ${app !== 'health' ? `<button class="fab" data-act="new-entry" aria-label="${app === 'food' ? 'Add food' : app === 'train' ? 'Add exercise' : 'New entry'}">${I.plus}</button>` : ''}`;
}

/** The bottom bar is built once per app; later renders only move the highlight. */
function syncChrome() {
  const app = appOf(ui.tab);
  if (!app) { $('#chrome').innerHTML = ''; return; }
  let nav = $('#chrome .tabbar');
  if (!nav || nav.dataset.app !== app) { $('#chrome').innerHTML = tabbar(app); nav = $('#chrome .tabbar'); }
  $$('.tab', nav).forEach((b) => { const on = b.dataset.tab === ui.tab; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('.ind', nav).style.setProperty('--i', APPS[app].tabs.findIndex((x) => x[0] === ui.tab));
}
/** Switch tab. Entering an app from the launcher pushes history, so the phone's back gesture returns there. */
function openTab(tab, { push = false } = {}) {
  closeAllSheets();
  if (appOf(tab) !== appOf(ui.tab) || tab === 'health' || tab === 'food') ui.hday = null;
  if (appOf(tab) !== appOf(ui.tab)) ui.tday = null;
  ui.tab = tab;
  if (push) { history.pushState({ tab }, '', '#' + tab); ui.pushed = true; } else history.replaceState({ tab }, '', '#' + tab);
  render(); window.scrollTo(0, 0);
}
function goApps() {
  closeAllSheets();
  // Opening an app added a step to the phone's back history. Go back over it instead of adding another,
  // or every open-and-close would leave one more launcher behind the back button.
  const pushed = ui.pushed; ui.pushed = false;
  ui.tab = null; ui.hday = null;
  if (!pushed) history.replaceState(null, '', location.pathname);
  render(); window.scrollTo(0, 0);
  if (pushed) history.back();
}

// ---------------------------------------------------------------- redrawing
// Screens are written as whole pages of HTML, but only the parts that differ are changed on screen. Throwing the page
// away on every tap is what made it flicker: the field you were typing in lost its text and its keyboard, side-scrolled
// rows jumped back, and bars could never glide to a new value.
const tpl = document.createElement('template');
const keyOf = (n) => (n.nodeType === 1 ? [n.getAttribute('data-act'), n.getAttribute('data-id'), n.getAttribute('data-d')].join() : '');
const twin = (x, y) => x.nodeName === y.nodeName && keyOf(x) === keyOf(y);
const ahead = (n, like) => { for (n = n.nextSibling; n; n = n.nextSibling) if (twin(n, like)) return n; return null; };
function patch(a, b) {
  let x = a.firstChild, y = b.firstChild;
  while (y) {
    const nextY = y.nextSibling;
    if (x && !twin(x, y)) { // something was added, removed or swapped here
      const kept = !ahead(y, x) && ahead(x, y);
      if (kept) while (x !== kept) { const gone = x; x = x.nextSibling; gone.remove(); }
      else if (ahead(y, x)) { a.insertBefore(y, x); y = nextY; continue; }
      else { const old = x; x = x.nextSibling; a.replaceChild(y, old); y = nextY; continue; }
    }
    if (!x) a.append(y);
    else {
      if (x.nodeType === 3) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; }
      else if (!x.isEqualNode(y)) {
        const value = y.getAttribute('value') ?? '', set = x.nodeName === 'INPUT' && x.getAttribute('value') !== y.getAttribute('value')
          && !(x === document.activeElement && value && Number(x.value.replace(',', '.')) === Number(value)); // "72." is 72 on its way to 72.5
        for (const at of [...x.attributes]) if (!y.hasAttribute(at.name) && at.name !== 'open') x.removeAttribute(at.name);
        for (const at of y.attributes) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
        if (set && x.value !== value) x.value = value;
        patch(x, y);
      }
      x = x.nextSibling;
    }
    y = nextY;
  }
  while (x) { const gone = x; x = x.nextSibling; gone.remove(); }
}
// What you type isn't part of the page's HTML, so note it there: then a redraw can tell "2, typed" from "1, chosen".
document.addEventListener('input', (ev) => { const el = ev.target; if (el.nodeName === 'INPUT' && el.hasAttribute('value')) el.setAttribute('value', el.value); }, true);
/** Show this HTML inside `el`, changing only what's different. */
function setHTML(el, html) { tpl.innerHTML = html; maskDigits(tpl.content); patch(el, tpl.content); tpl.innerHTML = ''; }

function render() {
  const s = state.settings;
  const theme = themeOf(s);
  document.documentElement.dataset.theme = theme;
  document.body.dataset.app = appOf(ui.tab) || 'apps'; // each app wears its own colour
  ui.day = today() + lifeToday();
  X.setEnabled(s.sound !== false);
  X.setPlayOnSilent(s.soundSilent === true); // off unless chosen: it pauses Spotify
  document.body.classList.toggle('privacy', !!s.hideAmounts);
  $('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f2f3f5' : '#000000');
  const app = $('#app');
  if (!s.onboarded) { app.innerHTML = welcomeView(); app.dataset.tab = ''; $('#chrome').innerHTML = ''; return; }
  const views = { home: homeView, ledger: ledgerView, accounts: accountsView, pay: payView, settings: settingsView,
    health: healthView, days: daysView, rules: rulesView, food: foodView, meals: mealsView, body: bodyView,
    train: trainView, tplan: tplanView, thist: thistView };
  const key = ui.tab || 'apps';
  const same = app.dataset.tab === key;
  if (!same) $('main', app)?.remove(); // another screen starts clean; the same screen is only touched up
  setHTML(app, `${topbar()}<main class="view ${same ? '' : 'enter'}">${ui.tab ? views[ui.tab]() : appsView()}</main>`);
  app.dataset.tab = key;
  syncChrome();
  const tn = $('#total-num');
  if (tn) {
    const v = Number(tn.dataset.v);
    if (ui.lastTotal != null && ui.lastTotal !== v) countUp(tn, ui.lastTotal, v);
    ui.lastTotal = v;
  }
  renderLock();
}

/** The launcher: one card per app, each with today's headline. */
function appsView() {
  const b = C.balances(state), safe = C.safeToSpend(state);
  const h = state.health, t = lifeToday(), td = h.days[t] || {}, rules = H.rulesFor(h, t), v = H.verdict(td, rules);
  const waiting = h.enabled ? H.waitingDays(h, t) : [];
  const goalNow = H.goalOf(td, rules); // Sundays can have their own goal, injury days a lower one
  const eaten = N.totals(td.meals || []).kcal, over = eaten > goalNow;
  const tr = state.training, tp = T.planFor(tr, t), tst = T.dayStatus(tr, h.days[t], t, t), ses = tr.sessions[t], sst = ses ? T.sessionStats(tr, ses, bodyKg()) : null;
  const pct = (a, of) => (of ? Math.max(0, Math.min(100, (a / of) * 100)).toFixed(1) : 0);
  const card = (app, icon, big, sub, bar = null) => `<button class="app-card c-${app}" data-act="open-app" data-app="${app}">
    <div class="app-top">${icon}<span>${esc(APPS[app].name)}</span><span class="chev">${I.chev}</span></div>
    <div class="app-big num">${big}</div><div class="app-sub">${sub}</div>
    ${bar != null ? `<div class="app-bar"><i style="width:${bar}%"></i></div>` : ''}</button>`;
  return card('ledger', I.wallet, `<span class="money">${rs(b.total)}</span>`, safe.left < 0 ? `${money(-safe.left)} over today’s limit` : `${money(safe.left)} safe to spend today`)
    + card('health', I.steps, h.enabled ? `${v.stepsKnown ? nf0.format(v.steps) : '—'}<small> of ${nf0.format(h.stepGoal)} steps</small>` : 'Not set up',
      !h.enabled ? `Earn ${rs(h.reward)} for ${nf0.format(h.stepGoal)} steps a day` : waiting.length ? `${esc(fmtDay(waiting[0]))} is waiting for its steps` : td.injury ? (v.reward ? `Injury day, ${rs(v.reward, { sign: true })}` : 'Injury day, no money moves') : v.net ? `${rs(v.net, { sign: true })} if today ended now` : 'No money moves yet', h.enabled ? pct(v.steps || 0, h.stepGoal) : null)
    + card('food', I.food, `${nf0.format(Math.abs(goalNow - eaten))}<small> kcal ${over ? 'over' : 'left'}</small>`, `${nf0.format(eaten)} of ${nf0.format(goalNow)} eaten`, pct(eaten, goalNow))
    + card('train', I.dumbbell, esc(T.focusLabel(tp)), tst === 'absent' ? 'Marked absent' : sst?.sets ? `${sst.sets} set${sst.sets === 1 ? '' : 's'}, ${nf0.format(sst.volume)} kg lifted` : T.isRest(tp) ? 'Rest and recover' : tst === 'injury' ? 'Injury day, train only if it feels okay' : 'Not started yet');
}

// ================================================================ views
function welcomeView() {
  return `<div class="welcome view">
    <div class="logo"><img src="icons/icon-192.png" alt=""></div>
    <h1>Money, steps, food and training in one place</h1>
    <p>Everything you enter stays on this device. There’s no account to make.</p>
    <div class="card">
      <div class="sub-t">What do you have right now?</div>
      <div class="opts">
        <div><label class="eyebrow" for="w-cash">Cash in hand</label><input class="input num" id="w-cash" inputmode="decimal" placeholder="₹0"></div>
        <div><label class="eyebrow" for="w-bank">In the bank</label><input class="input num" id="w-bank" inputmode="decimal" placeholder="₹0"></div>
      </div>
      <button class="btn accent" data-act="onboard">Start</button>
    </div>
  </div>`;
}

/** One nudge at a time above the balance: install first, then a passcode. */
function homeHint() {
  const nudge = (t, s, act, dismiss) => `<section class="card nudge"><div><div class="t">${t}</div><div class="s">${s}</div></div>${act}<button class="x" data-act="${dismiss}" aria-label="Dismiss">${I.x}</button></section>`;
  if (showInstallHint()) return nudge('Add Balance to your Home Screen', IOS ? `Tap Share ${I.up} then Add to Home Screen` : 'Browser menu, then Install app', '', 'dismiss-install');
  let seen = true; try { seen = !!localStorage.getItem('ledger.passcodeHint'); } catch { /* ignore */ }
  return !state.settings.pinHash && !seen ? nudge('Add a passcode', 'So only you can open Balance', '<button class="btn sm accent" data-act="lock-now">Set</button>', 'dismiss-passcode') : '';
}

function homeView() {
  const b = C.balances(state);
  const safe = C.safeToSpend(state), over = safe.left < 0;
  const month = C.summarize(state.entries.filter((e) => C.inRange(e, C.periodRange('month'))));
  const spark = C.dailySpend(state.entries, 7);
  const maxSpark = Math.max(1, ...spark.map((d) => d.amount));
  const recent = sortEntries(visibleEntries()).slice(0, 6);
  const rw = state.settings.rewind !== 'off' ? C.rewindWindow(state.settings.rewind) : null;
  const showRewind = rw && state.settings.lastRewind !== rw.to && state.entries.some((e) => e.date >= rw.from && e.date <= rw.to);
  const owed = C.peopleSummary(state).reduce((s, p) => s + p.owes, 0);
  const row = (act, extra, icon, t, sub) => `<button class="row" data-act="${act}" ${extra}><div class="ic">${icon}</div><div class="mid"><div class="t">${t}</div><div class="s">${sub}</div></div><span class="chev">${I.chev}</span></button>`;
  const stat = (filter, label, v, cls = '') => `<button class="stat" data-act="goto-ledger" data-filter="${filter}"><div class="eyebrow">${label}</div><div class="v ${cls}">${money(v)}</div></button>`;

  return `${homeHint()}
  <section class="card">
    <div class="head"><div class="eyebrow">Total balance</div></div>
    <div class="total money">${b.total < 0 ? '−' : ''}<span class="cur">₹</span><span id="total-num" data-v="${Math.abs(Math.round(b.total / 100))}">${nf0.format(Math.abs(Math.round(b.total / 100)))}</span></div>
    <div class="foot">${month.count ? `${month.net >= 0 ? 'Up' : 'Down'} ${money(Math.abs(month.net))} this month` : 'Nothing in or out this month yet'}</div>
    <div class="split"><div><span>Cash</span><b>${money(b.cash)}</b></div><div><span>Bank</span><b>${money(b.bank)}</b></div>${b.card > 0 ? `<div><span>Card due</span><b>${money(b.card)}</b></div>` : ''}</div>
  </section>

  <button class="card tap" data-act="safe-help">
    <div class="head"><div class="eyebrow">${over ? 'Over today’s limit' : 'Safe to spend today'}</div><span class="chev">${I.chev}</span></div>
    <div class="big ${over ? 'neg' : ''}">${money(Math.abs(safe.left))}${safe.perDay > 0 ? `<small>of ${money(safe.perDay)}</small>` : ''}</div>
    ${safe.perDay > 0 ? `<div class="meter ${over ? 'over' : safe.progress < .25 ? 'low' : ''}"><i style="width:${(safe.progress * 100).toFixed(1)}%"></i></div>` : ''}
    <div class="foot">${money(safe.spentToday)} spent today, ${safe.daysLeft} day${safe.daysLeft === 1 ? '' : 's'} left in the month</div>
    <div class="spark" aria-label="Spending, last 7 days">${spark.map((d, i) => `<div class="b ${i === 6 ? 'today' : ''} ${d.amount ? 'has' : ''}" data-tip="${esc(fmtDay(d.date))}: ${rs(d.amount)}"><i style="height:${Math.max(4, (d.amount / maxSpark) * 44).toFixed(0)}px"></i><span>${'SMTWTFS'[C.parseDate(d.date).getDay()]}</span></div>`).join('')}</div>
  </button>

  <div class="section-head"><h2>This month</h2></div>
  <div class="stats">${stat('spent', 'Spent', month.spent)}${stat('forSomeone', 'For others', month.forOthers)}${stat('received', 'Received', month.received, 'pos')}</div>
  ${owed > 0 ? row('tab', 'data-tab="accounts"', I.user, `People owe you ${money(owed)}`, 'Settle up in Accounts') : ''}
  ${showRewind ? row('rewind', '', I.clock, `Your ${state.settings.rewind === 'monthly' ? 'month' : 'week'} rewind is ready`, 'See where the money went') : ''}

  <div class="section-head"><h2>Recent</h2>${recent.length ? '<button class="link" data-act="tab" data-tab="ledger">See all</button>' : ''}</div>
  ${recent.length ? `<div class="list">${recent.map(entryRow).join('')}</div>` : '<div class="empty"><b>No entries yet</b>Tap + to log money in or out.</div>'}`;
}

function ledgerView() {
  const range = C.periodRange(ui.period);
  const inPeriod = visibleEntries().filter((e) => C.inRange(e, range));
  const sum = C.summarize(inPeriod);
  const filters = {
    all: () => true, cash: (e) => e.method === 'cash', bank: (e) => ['upi', 'debit', 'credit'].includes(e.method),
    spent: (e) => e.type === 'spent', forSomeone: (e) => e.type === 'forSomeone', received: (e) => e.type === 'received', transfer: (e) => e.type === 'transfer',
  };
  const shown = inPeriod.filter(filters[ui.filter] || filters.all);
  const byCat = C.groupSum(inPeriod.filter(C.isSpend), (e) => e.categoryId || 'none');
  const bySrc = C.groupSum(inPeriod.filter((e) => e.type === 'received'), (e) => e.sourceId || 'none');
  const bar = (label, r, inc) => `<div class="bar-row ${inc ? 'inc' : ''}"><div class="top"><span>${label}</span>${money(r.amount)}</div><div class="track"><i style="width:${(r.share * 100).toFixed(1)}%"></i></div></div>`;
  const chip = (k, label, act, cur) => `<button class="chip ${cur === k ? 'on' : ''}" data-act="${act}" data-v="${k}">${label}</button>`;
  const block = (title, rows) => (rows ? `<div class="divider"></div><div class="sub-t">${title}</div><div class="bars">${rows}</div>` : '');

  return `<div class="chips">${Object.entries(C.PERIODS).map(([k, p]) => chip(k, p.label, 'period', ui.period)).join('')}</div>
  <section class="card">
    <div class="kv"><div><div class="eyebrow">Spent</div><div class="v">${money(sum.spent)}</div></div><div><div class="eyebrow">Received</div><div class="v pos">${money(sum.received)}</div></div></div>
    ${block('Spent by category', byCat.slice(0, 6).map((r) => { const c = byId(state.categories, r.key); return bar(c ? `${catIcon(c)}${esc(c.name)}` : 'No category', r); }).join(''))}
    ${block('Received from', bySrc.slice(0, 6).map((r) => bar(esc(nameOf(state.sources, r.key) || 'Not set'), r, true)).join(''))}
  </section>
  <div class="chips">${[['all', 'All'], ['cash', 'Cash'], ['bank', 'Bank and card'], ['spent', 'Spent'], ['forSomeone', 'For others'], ['received', 'Received'], ['transfer', 'Transfers']].map(([k, l]) => chip(k, l, 'filter', ui.filter)).join('')}</div>
  ${groupedList(shown)}`;
}

function accountsView() {
  const all = C.accountBalances(state), b = C.balances(state);
  const people = C.peopleSummary(state).filter((p) => p.spentFor || p.owes);
  const sources = C.sourcesSummary(state);
  return `<div class="section-head first"><h2>Accounts</h2><div style="display:flex;gap:18px"><button class="link" data-act="transfer">Transfer</button><button class="link" data-act="new-account">New</button></div></div>
  <div class="list">${all.map((a) => `<button class="row" data-act="open-account" data-id="${a.id}"><div class="mid acct"><div class="top"><span class="name">${esc(a.name)}</span><span class="bal">${money(a.left)}</span></div><div class="s">${money(a.in)} in, ${money(a.spent)} out</div></div></button>`).join('')}${b.card > 0 ? `<div class="row"><div class="mid acct"><div class="top"><span class="name">Credit card due</span><span class="bal">${money(-b.card)}</span></div><div class="s">Taken off your total on Home</div></div></div>` : ''}</div>

  <div class="section-head"><h2>People</h2><button class="link" data-act="new-person">Add</button></div>
  ${people.length ? `<div class="list">${people.map((p) => `<div class="row"><div class="ic">${esc(p.name[0] || '?')}</div>
      <div class="mid"><div class="t">${esc(p.name)}</div><div class="s">You spent ${money(p.spentFor)}${p.paidBack ? `, got back ${money(p.paidBack)}` : ''}</div></div>
      ${p.owes ? `<button class="btn sm" data-act="settle" data-id="${p.id}">Owes ${money(p.owes)}</button>` : '<span class="faint">Settled</span>'}</div>`).join('')}</div>` : '<div class="empty"><b>No one owes you</b>Choose “For someone” on an entry when you pay for a friend.</div>'}

  ${sources.length ? `<div class="section-head"><h2>Whose money</h2></div><div class="list">${sources.map((r) => `<div class="row"><div class="mid"><div class="t">${esc(nameOf(state.sources, r.key))}</div></div><div class="amt">${money(r.amount)}</div></div>`).join('')}</div>` : ''}`;
}

function payView() {
  const payees = C.byUsage(state.people.filter((p) => p.vpa), C.usage(state.entries, 'personId')); // the ones you pay most come first
  const upcoming = (state.recurring || []).filter((r) => !r.paused).map((r) => ({ ...r, next: C.nextBillDate(r) })).sort((a, b) => a.next.localeCompare(b.next));
  return `<section class="card">
    <div class="head"><div class="eyebrow">Pay by UPI</div></div>
    <div class="search-box">${I.qr}<input id="pay-vpa" aria-label="UPI ID" placeholder="UPI ID or upi:// link" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"></div>
    <p class="hint">Opens your UPI app with the amount filled in, then logs it here.</p>
    <button class="btn accent" data-act="pay-new" style="margin-top:14px">Continue</button>
  </section>

  <div class="section-head"><h2>Saved</h2><button class="link" data-act="new-person">Add</button></div>
  ${payees.length ? `<div class="list">${payees.map((p) => `<button class="row" data-act="pay-person" data-id="${p.id}"><div class="ic">${esc(p.name[0] || '?')}</div><div class="mid"><div class="t">${esc(p.name)}</div><div class="s">${esc(p.vpa)}</div></div><span class="chev">${I.chev}</span></button>`).join('')}</div>`
    : '<div class="empty"><b>No one saved yet</b>Add the shop, friend or bill you pay most.</div>'}

  <div class="section-head"><h2>Bills</h2><button class="link" data-act="settings-page" data-page="money">Manage</button></div>
  ${upcoming.length ? `<div class="list">${upcoming.map((r) => `<div class="row"><div class="ic">${I.repeat}</div><div class="mid"><div class="t">${esc(r.name)}</div><div class="s">Next on ${esc(fmtDay(r.next))}</div></div><div class="amt">${money(r.amount)}</div></div>`).join('')}</div>`
    : '<div class="empty"><b>No repeating bills</b>Add rent, recharges or subscriptions and they’re logged for you on the day.</div>'}`;
}

function settingsView() {
  const s = state.settings; const sound = s.sound !== false;
  const item = (page, icon, t, sub) => `<button class="row" data-act="settings-page" data-page="${page}"><div class="ic">${I[icon]}</div><div class="mid"><div class="t">${t}</div><div class="s">${sub}</div></div><span class="chev">${I.chev}</span></button>`;
  const toggle = (act, icon, t, sub, on) => `<button class="row wrap" data-act="${act}" role="switch" aria-checked="${on}"><div class="ic">${I[icon]}</div><div class="mid"><div class="t">${t}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div><span class="switch ${on ? 'on' : ''}"></span></button>`;
  const cur = ['dark', 'light', 'auto'].includes(s.theme) ? s.theme : 'dark';
  return `<div class="section-head first"><h2>Money</h2></div>
    <div class="list">${item('money', 'rupee', 'Money & bills', 'Opening balance, monthly budget, repeating bills')}${item('tags', 'tag', 'Accounts & tags', 'Accounts, categories, people')}${item('rewind', 'clock', 'Rewind', 'How often you get a wrap-up')}</div>
    <div class="section-head"><h2>Look and sound</h2></div>
    <div class="list">
      <div class="row"><div class="ic">${I.theme}</div><div class="mid"><div class="t">Theme</div></div>
        <div class="seg mini" role="group" aria-label="Theme">${[['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']].map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-act="set-theme" data-v="${v}">${l}</button>`).join('')}</div></div>
      ${toggle('toggle-sound', 'sound', 'Sounds and haptics', '', sound)}
      ${sound && IOS ? toggle('toggle-silent', 'sound', 'Play on silent', 'Plays with the ring switch off, but pauses music apps', s.soundSilent === true) : ''}
    </div>
    <div class="section-head"><h2>Privacy and data</h2></div>
    <div class="list">${item('privacy', 'lock', 'Privacy & lock', 'Passcode, hidden amounts and entries')}${item('export', 'download', 'Export & backup', 'Spreadsheet, backup file, restore')}${item('device', 'device', 'This device', 'Daily copies, erase')}</div>
    <p class="foot-note"><button class="link" data-act="check-update">Version ${S.VERSION}, check for updates</button></p>`;
}

// ================================================================ sheets
let sheetStack = [];
let swapNext = false; // the next sheet takes the place of the one on top, without sliding
let reloadWhenFree = false; // an update arrived while a sheet was open: reload once it closes
// iOS Safari ignores overflow:hidden on body, so the page behind a sheet kept scrolling and jumping.
// Pinning the body in place (and putting it back where it was) is the reliable fix.
let lockedY = 0;
function lockScroll() {
  if (document.body.classList.contains('sheet-open')) return;
  lockedY = window.scrollY;
  Object.assign(document.body.style, { position: 'fixed', top: `-${lockedY}px`, left: '0', right: '0', width: '100%' });
  document.body.classList.add('sheet-open');
}
function unlockScroll() {
  Object.assign(document.body.style, { position: '', top: '', left: '', right: '', width: '' });
  document.body.classList.remove('sheet-open');
  window.scrollTo(0, lockedY);
}
function openSheet(title, body, { onMount, key } = {}) {
  const old = swapNext ? sheetStack.pop() : null; swapNext = false;
  if (old) { old.onClose?.(); old.bd.remove(); old.sh.remove(); }
  const bd = document.createElement('div'); bd.className = 'backdrop';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', title);
  sh.innerHTML = `<div class="grab"></div><div class="sheet-head"><h3>${esc(title)}</h3><button class="x" data-act="close-sheet" aria-label="Close">${I.x}</button></div><div class="sheet-body">${body}</div>`;
  // a sheet opened over another sits above it, and its dimming covers the one below
  // (they used to share one level, so taps beside the top sheet landed on the sheet underneath)
  bd.style.zIndex = 40 + sheetStack.length * 2; sh.style.zIndex = 41 + sheetStack.length * 2;
  document.body.append(bd, sh);
  if (!sheetStack.length) lockScroll();
  if (old) { bd.classList.add('show'); sh.classList.add('show'); } else requestAnimationFrame(() => { bd.classList.add('show'); sh.classList.add('show'); });
  bd.addEventListener('click', () => closeSheet());
  const rec = { bd, sh, key };
  if (!sheetStack.length) ui.moved = null;
  sheetStack.push(rec);
  dragToClose(sh);
  if (!old) X.play('open');
  onMount?.(sh);
  return sh;
}
/** If this page is already the top sheet, update it where it is. (It used to slide away and a new copy slide in.) */
function redrawSheet(key, html) {
  const top = sheetStack.at(-1); if (top?.key !== key) return false;
  setHTML($('.sheet-body', top.sh), html); return true;
}
/** Pull a sheet down by its handle or title to close it. */
function dragToClose(sh) {
  let y0 = null, dy = 0;
  sh.addEventListener('touchstart', (e) => {
    if (!e.target.closest('.grab, .sheet-head') || e.target.closest('button')) return;
    y0 = e.touches[0].clientY; dy = 0; sh.classList.add('dragging');
  }, { passive: true });
  sh.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    sh.style.transform = `translate(-50%, ${dy}px)`;
  }, { passive: true });
  const end = () => {
    if (y0 == null) return;
    y0 = null; sh.classList.remove('dragging');
    if (dy > 90 && sheetStack.at(-1)?.sh === sh) closeSheet(); else sh.style.transform = '';
  };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
}
function closeSheet(quiet = false) {
  const rec = sheetStack.pop();
  if (!rec) return;
  rec.onClose?.();
  if (!quiet) X.play('close');
  rec.bd.classList.add('closing'); rec.sh.classList.add('closing');
  rec.sh.style.transform = '';
  rec.bd.classList.remove('show'); rec.sh.classList.remove('show');
  rec.sh.contains(document.activeElement) && document.activeElement.blur(); // put the keyboard away with it
  setTimeout(() => { rec.bd.remove(); rec.sh.remove(); }, 260);
  if (!sheetStack.length) { unlockScroll(); if (reloadWhenFree) setTimeout(applyUpdate, 500); }
}
function closeAllSheets() { for (let n = 0; sheetStack.length; n++) closeSheet(n > 0); }

function ask(title, text, ok = 'OK', danger = false) {
  return new Promise((resolve) => {
    const sh = openSheet(title, `<p class="lead">${text}</p><div class="btn-row"><button class="btn" data-r="0">Cancel</button><button class="btn ${danger ? 'danger' : 'accent'}" data-r="1">${esc(ok)}</button></div>`);
    let done = false;
    const finish = (v) => { if (done) return; done = true; if (sheetStack.at(-1)?.sh === sh) closeSheet(); resolve(v); };
    sh.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) finish(b.dataset.r === '1'); });
    sheetStack.at(-1).onClose = () => finish(false);
  });
}
function prompt1(title, label, value = '', { placeholder = '', inputmode = 'text', ok = 'Save' } = {}) {
  return new Promise((resolve) => {
    const sh = openSheet(title, `<div class="field"><label class="eyebrow" for="p1">${esc(label)}</label><input class="input" id="p1" value="${esc(value)}" placeholder="${esc(placeholder)}" inputmode="${inputmode}"></div><div class="btn-row"><button class="btn" data-r="0">Cancel</button><button class="btn accent" data-r="1">${esc(ok)}</button></div>`);
    const inp = $('#p1', sh); if (FINE) setTimeout(() => inp.focus(), 300);
    let done = false;
    const finish = (v) => { if (done) return; done = true; if (sheetStack.at(-1)?.sh === sh) closeSheet(); resolve(v); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(inp.value.trim()); });
    sh.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) finish(b.dataset.r === '1' ? inp.value.trim() : null); });
    sheetStack.at(-1).onClose = () => finish(null);
  });
}

let toastTimer;
function toast(msg, action) {
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); action.run(); }; // hide first: undoing shows its own message here
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 5000 : 2400);
}

// ---------------------------------------------------------------- entry sheet
function entrySheet(existing, preset = {}) {
  // Frequency of use: start from what you pick most, and list your most used choices first.
  const mine = state.entries.filter((x) => !x.health && !x.recurringId && x.type !== 'transfer');
  const used = (field) => C.usage(mine, field);
  const e = existing ? { ...existing } : {
    type: 'spent', amount: 0, date: today(), time: nowTime(),
    method: C.mostUsed(C.usage(mine.filter(C.isSpend), 'method'), 'upi', Object.keys(C.METHODS)),
    accountId: C.mostUsed(used('accountId'), state.accounts[0]?.id, state.accounts.map((a) => a.id)),
    sourceId: null, categoryId: null, personId: null, note: '', offBalance: false, hidden: false, expectBack: false, ...preset,
  };
  if (e.type === 'transfer') return transferSheet(existing);
  const title = existing ? 'Edit entry' : 'New entry';
  // Fewer choices up front: date, whose money, account and the rarer switches stay folded on a new entry.
  let more = !!existing;

  const opt = (group, val, label, cur) => `<button class="opt ${cur === val ? 'on' : ''}" data-pick="${group}" data-v="${esc(val ?? '')}">${esc(label)}</button>`;
  function body() {
    const spendy = e.type !== 'received';
    const methods = spendy ? [['cash', 'Cash'], ['upi', 'UPI'], ['credit', 'Credit card'], ['debit', 'Debit card']] : [['cash', 'Cash'], ['upi', 'Bank (UPI)']];
    if (!spendy && !['cash', 'upi'].includes(e.method)) e.method = 'upi';
    // most used first; the tags the Health rules post under aren't choices for an entry you make by hand
    const cats = C.byUsage(state.categories, used('categoryId')).filter((c) => c.id !== H.PENALTY_CATEGORY.id || e.categoryId === c.id);
    const sources = C.byUsage(state.sources, used('sourceId')).filter((x) => x.id !== H.REWARD_SOURCE.id || e.sourceId === x.id);
    const people = C.byUsage(state.people, used('personId'));
    const whose = `<div class="field"><div class="eyebrow label">${spendy ? 'Whose money' : 'From'} <span class="faint">optional</span></div><div class="opts">${sources.map((x) => opt('sourceId', x.id, x.name, e.sourceId)).join('')}<button class="opt add" data-act="add-inline" data-kind="sources">New</button></div></div>`;
    return `
    <div class="seg" role="tablist">${[['spent', 'Spent'], ['received', 'Received'], ['forSomeone', 'For someone']].map(([v, l]) => `<button class="${e.type === v ? 'on' : ''}" data-pick="type" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="field"><label class="eyebrow" for="f-amt">Amount</label>
      <div class="amount-box lg"><span class="cur">₹</span><input id="f-amt" class="num" inputmode="decimal" placeholder="0" value="${e.amount ? (e.amount / 100).toString() : ''}" autocomplete="off"><button class="calc-btn" data-act="calc-into" aria-label="Calculator">${I.calc}</button></div></div>
    ${spendy ? `<div class="field"><div class="eyebrow label">Category</div><div class="cats">${cats.map((c) => `<button class="cat ${e.categoryId === c.id ? 'on' : ''}" data-pick="categoryId" data-v="${c.id}"><span class="e">${catIcon(c)}</span>${esc(c.name)}</button>`).join('')}</div></div>` : ''}
    ${e.type === 'forSomeone' ? `<div class="field"><div class="eyebrow label">For whom</div><div class="opts">${people.map((x) => opt('personId', x.id, x.name, e.personId)).join('')}<button class="opt add" data-act="add-inline" data-kind="people">New</button></div>
      <div class="check ${e.expectBack ? 'on' : ''}" data-toggle="expectBack"><span class="box">${e.expectBack ? I.check : ''}</span><div><div class="t">They'll pay me back</div><div class="s">Shows up under People until it's settled.</div></div></div></div>` : ''}
    <div class="field"><label class="eyebrow" for="f-note">${spendy ? 'What for?' : 'What was it?'} <span class="faint">optional</span></label><input class="input" id="f-note" value="${esc(e.note)}" placeholder="${spendy ? 'Lunch, auto, books…' : 'Pocket money, salary…'}"></div>
    <div class="field"><div class="eyebrow label">${spendy ? 'Paid via' : 'Got it in'}</div><div class="opts">${methods.map(([v, l]) => opt('method', v, l, e.method)).join('')}</div></div>
    ${spendy ? '' : whose}
    <button class="more-btn ${more ? 'open' : ''}" data-more aria-expanded="${more}">${I.chev}<span>Date, ${spendy ? 'whose money, ' : ''}account and more</span></button>
    <div class="more" ${more ? '' : 'hidden'}>
      <div class="field"><div class="eyebrow label">When</div><div class="opts"><input class="input num" type="date" id="f-date" value="${e.date}" max="${C.addDays(today(), 366)}"><input class="input num" type="time" id="f-time" value="${e.time || ''}"></div></div>
      ${spendy ? whose : ''}
      <div class="field"><div class="eyebrow label">Account</div><div class="opts">${state.accounts.map((a) => opt('accountId', a.id, a.name, e.accountId)).join('')}</div></div>
      ${spendy ? `<div class="check ${e.offBalance ? 'on' : ''}" data-toggle="offBalance" style="margin-top:18px"><span class="box">${e.offBalance ? I.check : ''}</span><div><div class="t">Not from my balance</div><div class="s">Someone else's card or cash paid. Track it, but don't deduct it.</div></div></div>` : ''}
      <div class="check ${e.hidden ? 'on' : ''}" data-toggle="hidden"><span class="box">${e.hidden ? I.check : ''}</span><div><div class="t">Hide this entry</div><div class="s">Still counts in totals, but stays out of lists.</div></div></div>
    </div>
    <div class="btn-row stick">${existing ? `<button class="btn danger icon-only" data-act="delete-entry" aria-label="Delete">${I.trash}</button>` : ''}<button class="btn accent" data-act="save-entry">${existing ? 'Save changes' : 'Add entry'}</button></div>`;
  }
  const sh = openSheet(title, body());
  const bodyEl = $('.sheet-body', sh);
  const pull = () => {
    const a = $('#f-amt', sh); if (a) e.amount = amtOf(a.value);
    e.note = $('#f-note', sh)?.value.trim() || ''; e.date = $('#f-date', sh)?.value || today(); e.time = $('#f-time', sh)?.value || '';
  };
  const redraw = () => { pull(); setHTML(bodyEl, body()); };
  if (!existing) if (FINE) setTimeout(() => $('#f-amt', sh)?.focus(), 350);

  sh.addEventListener('click', async (ev) => {
    const mb = ev.target.closest('[data-more]');
    if (mb) { more = !more; mb.classList.toggle('open', more); mb.setAttribute('aria-expanded', more); $('.more', sh).hidden = !more; return; }
    const pick = ev.target.closest('[data-pick]');
    if (pick) {
      const k = pick.dataset.pick, v = pick.dataset.v || null;
      e[k] = (k !== 'type' && k !== 'method' && k !== 'accountId' && e[k] === v) ? null : v;
      if (k === 'type') { if (v !== 'forSomeone') e.expectBack = false; return redraw(); }
      $$(`[data-pick="${k}"]`, sh).forEach((b) => b.classList.toggle('on', (b.dataset.v || null) === e[k]));
      return;
    }
    const tg = ev.target.closest('[data-toggle]');
    if (tg) {
      const k = tg.dataset.toggle; e[k] = !e[k];
      tg.classList.toggle('on', e[k]); $('.box', tg).innerHTML = e[k] ? I.check : '';
      return;
    }
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act === 'add-inline') {
      const kind = ev.target.closest('[data-act]').dataset.kind;
      pull();
      const name = await prompt1(kind === 'people' ? 'New person' : 'Whose money', 'Name', '', { placeholder: kind === 'people' ? 'Aman' : 'Grandmother, Shagan…', ok: 'Add' });
      if (name) { const item = { id: S.uid(), name }; state[kind].push(item); S.save(state); e[kind === 'people' ? 'personId' : 'sourceId'] = item.id; setHTML(bodyEl, body()); }
    } else if (act === 'calc-into') {
      pull();
      openCalc(e.amount ? String(e.amount / 100) : '', (v) => { e.amount = C.toPaise(v); setHTML(bodyEl, body()); });
    } else if (act === 'save-entry') {
      pull();
      if (!(e.amount > 0)) { const box = $('.amount-box', sh); box.classList.remove('nope'); void box.offsetWidth; box.classList.add('nope'); sh.scrollTop = 0; if (FINE) $('#f-amt', sh).focus(); return warn('Enter an amount'); }
      if (e.type === 'forSomeone' && !e.personId) return warn('Pick who it was for');
      if (e.type === 'received') { e.offBalance = false; e.categoryId = null; }
      if (e.type !== 'forSomeone') e.expectBack = false;
      if (existing) Object.assign(byId(state.entries, existing.id), e);
      else state.entries.push({ ...e, id: S.uid(), createdAt: Date.now() });
      closeSheet();
      commit(existing ? 'Saved' : `${e.type === 'received' ? 'Received' : 'Spent'} ${rs(e.amount)} logged`, e.type === 'received' ? 'income' : 'success');
    } else if (act === 'delete-entry') {
      deleteEntry(existing.id);
    }
  });
}

function deleteEntry(id) {
  const idx = state.entries.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const [removed] = state.entries.splice(idx, 1);
  closeAllSheets();
  const before = lastBalance;
  commit();
  if (lastBalance === before) X.play('delete');
  toast('Entry deleted', { label: 'Undo', run: () => { state.entries.push(removed); commit('Restored'); } });
}

// ---------------------------------------------------------------- transfer
function transferSheet(existing) {
  const t = existing ? { ...existing } : { type: 'transfer', kind: 'account', amount: 0, date: today(), time: nowTime(), accountId: state.accounts[0]?.id, toAccountId: state.accounts[1]?.id || state.accounts[0]?.id, note: '' };
  const kinds = [['account', 'Accounts'], ['toBank', 'Deposit'], ['toCash', 'Withdraw'], ['cardBill', 'Card bill']];
  const hint = { account: 'Move money between your accounts. Cash and bank totals stay the same.', toBank: 'You deposited cash into the bank.', toCash: 'You withdrew cash from an ATM or bank.', cardBill: 'You paid your credit card bill from the bank.' };
  const body = () => `
    <div class="seg">${kinds.map(([v, l]) => `<button class="${t.kind === v ? 'on' : ''}" data-k="${v}">${l}</button>`).join('')}</div>
    <p class="hint">${hint[t.kind]}</p>
    <div class="field"><label class="eyebrow" for="t-amt">Amount</label><div class="amount-box lg"><span class="cur">₹</span><input id="t-amt" class="num" inputmode="decimal" placeholder="0" value="${t.amount ? t.amount / 100 : ''}"></div></div>
    ${t.kind === 'account' ? `<div class="field"><div class="eyebrow label">From</div><div class="opts">${state.accounts.map((a) => `<button class="opt ${t.accountId === a.id ? 'on' : ''}" data-from="${a.id}">${esc(a.name)}</button>`).join('')}</div></div>
    <div class="field"><div class="eyebrow label">To</div><div class="opts">${state.accounts.map((a) => `<button class="opt ${t.toAccountId === a.id ? 'on' : ''}" data-to="${a.id}">${esc(a.name)}</button>`).join('')}</div></div>` : ''}
    <div class="field"><div class="eyebrow label">When</div><div class="opts"><input class="input num" type="date" id="t-date" value="${t.date}"><input class="input num" type="time" id="t-time" value="${t.time || ''}"></div></div>
    <div class="field"><label class="eyebrow" for="t-note">Note <span class="faint">optional</span></label><input class="input" id="t-note" value="${esc(t.note || '')}"></div>
    <div class="btn-row stick">${existing ? `<button class="btn danger fit" data-del aria-label="Delete">${I.trash}</button>` : ''}<button class="btn accent" data-save>${existing ? 'Save changes' : 'Transfer'}</button></div>`;
  const sh = openSheet(existing ? 'Edit transfer' : 'Transfer', body());
  const el = $('.sheet-body', sh);
  const pull = () => { t.amount = amtOf($('#t-amt', sh).value); t.date = $('#t-date', sh).value || today(); t.time = $('#t-time', sh).value; t.note = $('#t-note', sh).value.trim(); };
  sh.addEventListener('click', (ev) => {
    const g = ev.target.closest('[data-k],[data-from],[data-to],[data-save],[data-del]');
    if (!g) return;
    if (g.dataset.k) { pull(); t.kind = g.dataset.k; setHTML(el, body()); }
    else if (g.dataset.from) { pull(); t.accountId = g.dataset.from; setHTML(el, body()); }
    else if (g.dataset.to) { pull(); t.toAccountId = g.dataset.to; setHTML(el, body()); }
    else if (g.hasAttribute('data-del')) deleteEntry(existing.id);
    else {
      pull();
      if (!(t.amount > 0)) return warn('Enter an amount');
      if (t.kind === 'account' && t.accountId === t.toAccountId) return warn('Pick two different accounts');
      if (t.kind !== 'account') { delete t.toAccountId; t.accountId = t.accountId || state.accounts[0]?.id; }
      if (existing) { const cur = byId(state.entries, existing.id); Object.assign(cur, t); if (t.kind !== 'account') delete cur.toAccountId; }
      else state.entries.push({ ...t, id: S.uid(), createdAt: Date.now() });
      closeSheet(); commit(existing ? 'Saved' : 'Transfer logged');
    }
  });
}

// ---------------------------------------------------------------- calculator
function openCalc(initial = '', onUse) {
  let expr = initial;
  const draw = (sh) => {
    let res = '';
    try { res = expr ? nf2.format(C.evaluate(expr)).replace(/\.00$/, '') : '0'; } catch { res = '…'; }
    $('.expr', sh).textContent = expr || ' ';
    $('.res', sh).textContent = '₹' + res;
  };
  const keys = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '%', '0', '.', '⌫'];
  const sh = openSheet('Calculator', `<div class="calc-display"><div class="expr"></div><div class="res num">₹0</div></div>
    <div class="keys">${keys.map((k) => `<button class="key ${'÷×−+'.includes(k) ? 'op' : ''} ${'C()%⌫'.includes(k) ? 'fn' : ''}" data-k="${k}">${k}</button>`).join('')}</div>
    <div class="btn-row"><button class="btn" data-k="=">=</button><button class="btn accent" data-use>${onUse ? 'Use amount' : 'Log as entry'}</button></div>`);
  draw(sh);
  sh.addEventListener('click', (ev) => {
    const k = ev.target.closest('[data-k]')?.dataset.k;
    if (ev.target.closest('[data-use]')) {
      let v; try { v = C.evaluate(expr); } catch { return warn('Check the sum'); }
      if (!(v > 0)) return warn('Result must be more than ₹0');
      closeSheet();
      if (onUse) onUse(v); else entrySheet(null, { amount: C.toPaise(v) });
      return;
    }
    if (!k) return;
    if (k === 'C') expr = '';
    else if (k === '⌫') expr = expr.slice(0, -1);
    else if (k === '=') { try { expr = String(C.evaluate(expr)); } catch { warn('Check the sum'); } }
    else expr += k;
    draw(sh);
  });
}

// ---------------------------------------------------------------- search
function openSearch() {
  const sh = openSheet('Search', `<div class="search-box">${I.search}<input id="q" placeholder="Note, person, category, amount…" autocomplete="off"></div><div id="q-res" style="margin-top:6px"></div>`);
  const inp = $('#q', sh), out = $('#q-res', sh);
  const run = () => {
    const q = inp.value.trim().toLowerCase();
    if (!q) { out.innerHTML = `<p class="faint" style="text-align:center;margin:30px 0">Try “chai”, “Aman” or “500”.</p>`; return; }
    const amt = Number(q.replace(/[₹,]/g, ''));
    const hits = visibleEntries().filter((e) => {
      if (!Number.isNaN(amt) && amt > 0 && Math.abs(e.amount / 100 - amt) < 0.005) return true;
      const hay = [entryTitle(e), e.note, nameOf(state.categories, e.categoryId), nameOf(state.people, e.personId), nameOf(state.sources, e.sourceId), nameOf(state.accounts, e.accountId), C.METHODS[e.method]?.label].join(' ').toLowerCase();
      return hay.includes(q);
    });
    const sum = C.summarize(hits);
    out.innerHTML = hits.length ? `<p class="faint" style="margin:14px 4px 0;font-size:13px">${hits.length} match${hits.length === 1 ? '' : 'es'}, spent ${rs(sum.spent)}, received ${rs(sum.received)}</p>${groupedList(hits.slice(0, 80), { showDayTotal: false })}`
      : `<p class="faint" style="text-align:center;margin:30px 0">No matches.</p>`;
  };
  inp.addEventListener('input', run); run();
  if (FINE) setTimeout(() => inp.focus(), 300);
}

// ---------------------------------------------------------------- accounts
function accountSheet(id) {
  const a = byId(state.accounts, id);
  const bal = C.accountBalances(state).find((x) => x.id === id);
  const ents = visibleEntries().filter((e) => e.accountId === id || e.toAccountId === id);
  openSheet(a.name, `
    <div class="card"><div class="big">${money(bal.left)}</div><div class="foot">${money(bal.in)} in, ${money(bal.spent)} out</div></div>
    <div class="btn-row" style="margin-top:12px"><button class="btn sm" data-act="rename-account" data-id="${id}" style="flex:1">Rename</button><button class="btn sm" data-act="transfer" style="flex:1">Transfer</button>${state.accounts.length > 1 ? `<button class="btn danger sm" data-act="delete-account" data-id="${id}" aria-label="Delete account">${I.trash}</button>` : ''}</div>
    ${groupedList(ents)}`);
}

// ---------------------------------------------------------------- pay
function payFlow(target) {
  const p = { amount: target.amount || 0, note: '', categoryId: null, accountId: state.accounts[0]?.id };
  const sh = openSheet(`Pay ${target.name || target.vpa}`, `
    ${target.name ? `<p class="lead">${esc(target.vpa)}</p>` : ''}
    <div class="field"><label class="eyebrow" for="pay-amt">Amount</label><div class="amount-box lg"><span class="cur">₹</span><input id="pay-amt" class="num" inputmode="decimal" placeholder="0" value="${p.amount ? p.amount / 100 : ''}"></div></div>
    <div class="field"><label class="eyebrow" for="pay-note">Note <span class="faint">shows in UPI too</span></label><input class="input" id="pay-note" placeholder="Chai, rent, split…"></div>
    <div class="field"><div class="eyebrow label">Category</div><div class="cats">${C.byUsage(state.categories, C.usage(state.entries, 'categoryId')).filter((c) => c.id !== H.PENALTY_CATEGORY.id).map((c) => `<button class="cat" data-cat="${c.id}"><span class="e">${catIcon(c)}</span>${esc(c.name)}</button>`).join('')}</div></div>
    <div class="field"><div class="eyebrow label">Account</div><div class="opts">${state.accounts.map((a, i) => `<button class="opt ${i === 0 ? 'on' : ''}" data-acc="${a.id}">${esc(a.name)}</button>`).join('')}</div></div>
    ${IOS ? `<div class="eyebrow" style="margin:20px 2px 8px">Pay with</div><div class="opts three">${['gpay', 'phonepe', 'paytm'].map((a) => `<button class="btn accent" data-upi="${a}" style="padding:14px 4px;font-size:14px">${C.UPI_APPS[a].label}</button>`).join('')}</div><button class="btn" data-log style="margin-top:10px">Just log it</button>`
      : `<div class="btn-row"><button class="btn" data-log>Just log it</button><button class="btn accent" data-upi="default">Open UPI app</button></div>`}
    <p class="hint">Your UPI app does the paying. Balance never sees your PIN or bank details.</p>`);
  if (FINE) setTimeout(() => $('#pay-amt', sh).focus(), 300);
  const build = () => ({ id: S.uid(), createdAt: Date.now(), type: 'spent', method: 'upi', date: today(), time: nowTime(),
    amount: amtOf($('#pay-amt', sh).value), note: $('#pay-note', sh).value.trim() || target.name || target.vpa,
    personId: target.personId || null, categoryId: p.categoryId, accountId: p.accountId });
  sh.addEventListener('click', (ev) => {
    const c = ev.target.closest('[data-cat]');
    if (c) { p.categoryId = p.categoryId === c.dataset.cat ? null : c.dataset.cat; $$('[data-cat]', sh).forEach((b) => b.classList.toggle('on', b.dataset.cat === p.categoryId)); return; }
    const a = ev.target.closest('[data-acc]');
    if (a) { p.accountId = a.dataset.acc; $$('[data-acc]', sh).forEach((b) => b.classList.toggle('on', b === a)); return; }
    const upiBtn = ev.target.closest('[data-upi]'), isUpi = !!upiBtn, isLog = ev.target.closest('[data-log]');
    if (!isUpi && !isLog) return;
    const entry = build();
    if (!(entry.amount > 0)) return warn('Enter an amount');
    closeSheet();
    if (isLog) { state.entries.push(entry); return commit(`Paid ${rs(entry.amount)} logged`); }
    try { sessionStorage.setItem('ledger.pendingPay', JSON.stringify(entry)); } catch { /* ignore */ }
    location.href = C.upiLink({ vpa: target.vpa, name: target.name, amount: entry.amount, note: entry.note }, upiBtn.dataset.upi);
    setTimeout(checkPendingPay, 1500);
  });
}
function checkPendingPay() {
  let pending; try { pending = JSON.parse(sessionStorage.getItem('ledger.pendingPay') || 'null'); } catch { pending = null; }
  if (!pending || sheetStack.some((s) => s.sh.dataset.pending)) return;
  ask('Did it go through?', `Log the ${rs(pending.amount)} payment for “${esc(pending.note)}”?`, 'Yes, log it').then((yes) => {
    sessionStorage.removeItem('ledger.pendingPay');
    if (yes) { state.entries.push(pending); commit('Payment logged'); }
  });
  sheetStack.at(-1).sh.dataset.pending = '1';
}

// ---------------------------------------------------------------- rewind
function openRewind() {
  const freq = state.settings.rewind === 'off' ? 'weekly' : state.settings.rewind;
  const w = C.rewindWindow(freq);
  const r = C.rewind(state, w.from, w.to);
  const cat = r.topCat && byId(state.categories, r.topCat.key);
  const ch = r.change == null ? 'Nothing to compare with yet.' : `${Math.abs(Math.round(r.change * 100))}% ${r.change > 0 ? 'more' : 'less'} than the ${freq === 'monthly' ? 'month' : 'week'} before (${rs(r.prevSpent)}).`;
  openSheet(`${w.label} rewind`, `
    <div class="eyebrow">Spent, ${esc(fmtDay(w.from))} to ${esc(fmtDay(w.to))}</div><div class="big">${money(r.spent)}</div>
      <p class="hint" style="margin:6px 0 16px">${ch}</p>
    <div class="rw-grid">
      <div class="stat"><div class="eyebrow">Received</div><div class="v pos">${money(r.received)}</div></div>
      <div class="stat"><div class="eyebrow">Per day</div><div class="v">${money(r.avgPerDay)}</div></div>
      <div class="stat"><div class="eyebrow">Top category</div><div class="v">${cat ? esc(cat.name) : '—'}</div></div>
      <div class="stat"><div class="eyebrow">No-spend days</div><div class="v">${r.noSpendDays}</div></div>
    </div>
    ${r.biggest ? `<div class="eyebrow" style="margin:22px 2px 10px">Biggest spend</div>${entryRow(r.biggest)}` : ''}
    <div class="btn-row"><button class="btn accent" data-act="close-sheet">Done</button></div>`);
  state.settings.lastRewind = w.to; S.save(state);
}

// ---------------------------------------------------------------- settings pages
function settingsPage(page) {
  const s = state.settings;
  const sw = (key, t, sub) => `<div class="line-item" data-switch="${key}" style="cursor:pointer"><div class="grow"><div class="t">${t}</div><div class="s">${sub}</div></div><span class="switch ${s[key] ? 'on' : ''}"></span></div>`;
  let title = '', html = '', mount;
  if (page === 'money') {
    title = 'Money & bills';
    const rupeeField = (id, label, val, hint) => `<div class="field"><label class="eyebrow" for="${id}">${label}</label><div class="amount-box"><span class="cur">₹</span><input id="${id}" class="num" inputmode="decimal" value="${val ? val / 100 : ''}" placeholder="0"></div>${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
    html = `${rupeeField('m-cash', 'Opening cash', s.openingCash, 'What you had in hand before your first entry.')}
      ${rupeeField('m-bank', 'Opening bank, UPI', s.openingBank)}
      ${rupeeField('m-budget', 'Monthly budget', s.monthlyBudget, 'Leave empty to work out “safe to spend” from your balance instead.')}
      <button class="btn accent" data-save-money style="margin-top:16px">Save</button>
      <div class="section-head"><h2>Recurring bills</h2><button class="link" data-add-bill>Add</button></div>
      <div class="card lines">${(state.recurring || []).length ? state.recurring.map((r) => `<div class="line-item"><div class="grow"><div class="t">${esc(r.name)}</div><div class="s">${rs(r.amount)}, day ${r.day} of each month, ${esc(C.METHODS[r.method]?.label)}</div></div><button class="btn sm" data-pause="${r.id}">${r.paused ? 'Resume' : 'Pause'}</button><button class="btn sm danger" data-del-bill="${r.id}" aria-label="Delete bill">${I.trash}</button></div>`).join('') : '<p class="faint" style="padding:14px 0;margin:0">Rent, recharges, subscriptions — added for you on the day.</p>'}</div>`;
    mount = (sh) => sh.addEventListener('click', async (ev) => {
      const get = (id) => amtOf($(id, sh).value);
      if (ev.target.closest('[data-save-money]')) { s.openingCash = get('#m-cash'); s.openingBank = get('#m-bank'); s.monthlyBudget = get('#m-budget'); closeSheet(); commit('Saved'); }
      else if (ev.target.closest('[data-add-bill]')) billSheet();
      else if (ev.target.closest('[data-pause]')) { const r = byId(state.recurring, ev.target.closest('[data-pause]').dataset.pause); r.paused = !r.paused; S.save(state); settingsPage('money'); render(); }
      else if (ev.target.closest('[data-del-bill]')) {
        const id = ev.target.closest('[data-del-bill]').dataset.delBill;
        if (await ask('Delete bill?', 'Entries it already added stay in your ledger.', 'Delete', true)) { state.recurring = state.recurring.filter((r) => r.id !== id); S.save(state); settingsPage('money'); render(); }
      }
    });
  } else if (page === 'tags') {
    title = 'Accounts & tags';
    const group = (kind, label, hint) => `<div class="section-head"><h2>${label}</h2><button class="link" data-add="${kind}">Add</button></div>
      <div class="card lines">${state[kind].length ? state[kind].map((x) => `<div class="line-item">${kind === 'categories' ? `<span class="cat-ic">${catIcon(x)}</span>` : ''}<div class="grow"><div class="t">${esc(x.name)}</div>${x.vpa ? `<div class="s">${esc(x.vpa)}</div>` : ''}</div><button class="btn sm" data-ren="${kind}:${x.id}" aria-label="Rename">${I.edit}</button>${kind !== 'accounts' || state.accounts.length > 1 ? `<button class="btn sm danger" data-rm="${kind}:${x.id}" aria-label="Delete">${I.trash}</button>` : ''}</div>`).join('') : `<p class="faint" style="padding:14px 0;margin:0">${hint}</p>`}</div>`;
    html = group('accounts', 'Accounts', '') + group('sources', 'Whose money', 'Pocket money, grandmother, salary…') + group('categories', 'Categories', '') + group('people', 'People', 'Friends you pay for, or pay by UPI.');
    mount = (sh) => sh.addEventListener('click', async (ev) => {
      const add = ev.target.closest('[data-add]')?.dataset.add;
      const ren = ev.target.closest('[data-ren]')?.dataset.ren;
      const rm = ev.target.closest('[data-rm]')?.dataset.rm;
      if (add) await addTag(add);
      else if (ren) await renameTag(...ren.split(':'));
      else if (rm) await removeTag(...rm.split(':'));
      else return;
      settingsPage('tags');
    });
  } else if (page === 'rewind') {
    title = 'Rewind';
    html = `<p class="lead">A short wrap-up of where your money went: total spent, top category, biggest spend and no-spend days.</p>
      <div class="field"><div class="eyebrow label">How often</div><div class="opts three">${[['off', 'Off'], ['weekly', 'Weekly'], ['monthly', 'Monthly']].map(([v, l]) => `<button class="opt ${s.rewind === v ? 'on' : ''}" data-rw="${v}">${l}</button>`).join('')}</div></div>
      <button class="btn" data-act="rewind" style="margin-top:18px">See a rewind now</button>`;
    mount = (sh) => sh.addEventListener('click', (ev) => { const v = ev.target.closest('[data-rw]')?.dataset.rw; if (v) { s.rewind = v; s.lastRewind = null; S.save(state); $$('[data-rw]', sh).forEach((b) => b.classList.toggle('on', b.dataset.rw === v)); render(); } });
  } else if (page === 'privacy') {
    title = 'Privacy & lock';
    html = `<div class="card lines">
      <div class="line-item"><div class="grow"><div class="t">Passcode</div><div class="s">${s.pinHash ? 'On' : 'Off'}</div></div>${s.pinHash ? `<button class="btn sm" data-pin="change">Change</button><button class="btn sm danger" data-pin="off">Turn off</button>` : `<button class="btn sm accent" data-pin="set">Set passcode</button>`}</div>
      ${s.pinHash ? `<div class="line-item"><div class="grow"><div class="t">Lock again after</div><div class="s">Time away from the app</div></div><select class="input" data-lock-after style="width:auto;padding:8px 10px;font-size:14px">${[[0, 'Immediately'], [60, '1 minute'], [300, '5 minutes'], [1800, '30 minutes']].map(([v, l]) => `<option value="${v}" ${Number(s.lockAfter) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
      ${sw('hideAmounts', 'Hide amounts', 'Dots instead of numbers until you tap the eye')}
      ${sw('showHidden', 'Show hidden entries', (() => { const n = state.entries.filter((e) => e.hidden).length; return n ? `${n} hidden, still counted in totals` : 'None hidden'; })())}
    </div>`;
    mount = (sh) => {
      sh.addEventListener('click', async (ev) => {
        const k = ev.target.closest('[data-switch]')?.dataset.switch;
        if (k) { s[k] = !s[k]; S.save(state); render(); return settingsPage('privacy'); }
        const p = ev.target.closest('[data-pin]')?.dataset.pin;
        if (p === 'off') { if (await ask('Turn off passcode?', 'Anyone with this device could open your ledger.', 'Turn off', true)) { s.pinHash = null; S.save(state); render(); settingsPage('privacy'); toast('Passcode removed'); } }
        else if (p) setPinFlow(() => { render(); settingsPage('privacy'); });
      });
      sh.addEventListener('change', (ev) => { if (ev.target.matches('[data-lock-after]')) { s.lockAfter = Number(ev.target.value); S.save(state); toast('Saved'); } });
    };
  } else if (page === 'export') {
    title = 'Export & backup';
    html = `<div class="list"><button class="row wrap" data-x="csv"><div class="ic">${I.download}</div><div class="mid"><div class="t">Excel / CSV</div><div class="s">Every entry as a spreadsheet</div></div></button>
      <button class="row wrap" data-x="json"><div class="ic">${I.download}</div><div class="mid"><div class="t">Backup file</div><div class="s">Everything, to restore later or on another phone</div></div></button>
      <label class="row wrap"><div class="ic">${I.up}</div><div class="mid"><div class="t">Restore from backup</div><div class="s">Replaces what's on this device</div></div><input type="file" accept="application/json,.json" data-restore hidden></label></div>`;
    mount = (sh) => {
      sh.addEventListener('click', (ev) => {
        const x = ev.target.closest('[data-x]')?.dataset.x;
        if (x === 'csv') download(`balance-${today()}.csv`, new Blob(['﻿' + C.toCSV(state)], { type: 'text/csv;charset=utf-8' }));
        if (x === 'json') download(`balance-backup-${today()}.json`, S.backupBlob(state));
      });
      sh.addEventListener('change', async (ev) => {
        const f = ev.target.files?.[0]; if (!f) return;
        try {
          const next = S.parseBackup(await f.text());
          if (await ask('Restore this backup?', `${next.entries.length} entries from “${esc(f.name)}” will replace the ${state.entries.length} on this device. A snapshot of the current data is kept.`, 'Restore', true)) {
            S.autoSnapshot(state); swapState(next); state.settings.onboarded = true; closeAllSheets(); commit('Backup restored');
          }
        } catch (err) { toast(err.message || 'Could not read that file'); }
        ev.target.value = '';
      });
    };
  } else if (page === 'device') {
    title = 'This device';
    const snaps = S.listSnapshots();
    html = `<div class="section-head"><h2>Daily snapshots</h2></div>
      <div class="card lines">${snaps.length ? snaps.map((sn, i) => `<div class="line-item"><div class="grow"><div class="t">${esc(fmtDay(sn.date))}</div><div class="s">${sn.count} entries, ${new Date(sn.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</div></div><button class="btn sm" data-snap="${i}">Restore</button></div>`).join('') : '<p class="faint" style="padding:14px 0;margin:0">A snapshot is kept each day you make changes.</p>'}</div>
      <div class="btn-row" style="flex-direction:column"><button class="btn accent" data-act="check-update">Check for updates</button><button class="btn danger" data-erase>Erase everything</button></div>`;
    mount = (sh) => sh.addEventListener('click', async (ev) => {
      const sn = ev.target.closest('[data-snap]')?.dataset.snap;
      if (sn != null) { const snap = S.listSnapshots()[Number(sn)]; if (await ask('Restore snapshot?', `Go back to ${esc(fmtDay(snap.date))} (${snap.count} entries)? What you have now is replaced.`, 'Restore', true)) { swapState(S.parseBackup(JSON.stringify(snap.data))); closeAllSheets(); commit('Snapshot restored'); } }
      if (ev.target.closest('[data-erase]')) { if (await ask('Erase everything?', 'All entries, accounts, snapshots and your passcode are deleted from this device. This can’t be undone.', 'Erase', true)) { S.clearAll(); link = null; LK.saveLink(null); swapState(S.defaultState()); ui.locked = false; ui.tab = null; ui.pushed = false; history.replaceState(null, '', location.pathname); closeAllSheets(); render(); window.scrollTo(0, 0); toast('Erased'); } }
    });
  }
  if (redrawSheet(`set:${page}`, html)) return;
  openSheet(title, html, { onMount: mount, key: `set:${page}` });
}

function billSheet() {
  const b = { name: '', amount: 0, method: 'upi', day: new Date().getDate(), accountId: state.accounts[0]?.id, categoryId: 'cat_bills' };
  const sh = openSheet('New recurring bill', `
    <div class="field"><label class="eyebrow" for="b-name">Name</label><input class="input" id="b-name" placeholder="Rent, Netflix, phone recharge…"></div>
    <div class="field"><label class="eyebrow" for="b-amt">Amount</label><div class="amount-box"><span class="cur">₹</span><input id="b-amt" class="num" inputmode="decimal" placeholder="0"></div></div>
    <div class="field"><label class="eyebrow" for="b-day">Day of the month</label><input class="input num" id="b-day" type="number" min="1" max="31" value="${b.day}"></div>
    <div class="field"><div class="eyebrow label">Paid via</div><div class="opts">${Object.entries(C.METHODS).map(([v, m]) => `<button class="opt ${v === b.method ? 'on' : ''}" data-m="${v}">${m.label}</button>`).join('')}</div></div>
    <div class="field"><div class="eyebrow label">Account</div><div class="opts">${state.accounts.map((a, i) => `<button class="opt ${i === 0 ? 'on' : ''}" data-a="${a.id}">${esc(a.name)}</button>`).join('')}</div></div>
    <p class="hint">It's added to your ledger on that day each month, starting this month if the day hasn't passed.</p>
    <button class="btn accent" data-save-bill style="margin-top:16px">Add bill</button>`);
  sh.addEventListener('click', (ev) => {
    const m = ev.target.closest('[data-m]'), a = ev.target.closest('[data-a]');
    if (m) { b.method = m.dataset.m; $$('[data-m]', sh).forEach((x) => x.classList.toggle('on', x === m)); }
    if (a) { b.accountId = a.dataset.a; $$('[data-a]', sh).forEach((x) => x.classList.toggle('on', x === a)); }
    if (ev.target.closest('[data-save-bill]')) {
      b.name = $('#b-name', sh).value.trim(); b.amount = amtOf($('#b-amt', sh).value); b.day = Math.max(1, Math.min(31, Number($('#b-day', sh).value) || 1));
      if (!b.name || !(b.amount > 0)) return warn('Add a name and an amount');
      const t = today(); const thisMonth = C.monthKey(t);
      const startMonth = b.day >= Number(t.slice(8)) ? thisMonth : C.nextMonth(thisMonth);
      state.recurring.push({ ...b, id: S.uid(), lastPosted: null, startMonth });
      S.save(state); closeSheet(); settingsPage('money'); render(); toast('Bill added');
    }
  });
}

async function addTag(kind) {
  const labels = { accounts: ['New account', 'Savings, Trip, Gifts…'], sources: ['Whose money', 'Grandmother, Shagan…'], categories: ['New category', 'Gym, Pets…'], people: ['New person', 'Aman'] };
  const name = await prompt1(labels[kind][0], 'Name', '', { placeholder: labels[kind][1], ok: 'Add' });
  if (!name) return null;
  const item = { id: S.uid(), name };
  if (kind === 'categories') item.icon = (await prompt1('Pick an emoji', 'Emoji', '🏷️', { ok: 'Done' })) || '•';
  if (kind === 'people') { const v = await prompt1('UPI ID', 'UPI ID (optional)', '', { placeholder: 'name@okaxis', ok: 'Done' }); if (v) item.vpa = v; }
  state[kind].push(item); commit(`${name} added`);
  return item;
}
async function renameTag(kind, id) {
  const x = byId(state[kind], id);
  const name = await prompt1('Rename', 'Name', x.name);
  if (name === null) return; // cancelled
  if (name) x.name = name;
  if (kind === 'people') { const v = await prompt1('UPI ID', 'UPI ID (optional)', x.vpa || '', { placeholder: 'name@okaxis' }); if (v !== null) x.vpa = v || undefined; }
  if (kind === 'categories') { const e = await prompt1('Emoji', 'Emoji', x.icon || ''); if (e) x.icon = e; }
  commit('Saved');
}
async function removeTag(kind, id) {
  const x = byId(state[kind], id);
  const used = state.entries.filter((e) => [e.accountId, e.toAccountId, e.sourceId, e.categoryId, e.personId].includes(id)).length;
  if (kind === 'accounts') {
    const rest = state.accounts.filter((a) => a.id !== id);
    if (!rest.length) return;
    if (!(await ask(`Delete ${x.name}?`, used ? `Its ${used} entr${used === 1 ? 'y moves' : 'ies move'} to ${esc(rest[0].name)}.` : 'It has no entries.', 'Delete', true))) return;
    state.entries.forEach((e) => { if (e.accountId === id) e.accountId = rest[0].id; if (e.toAccountId === id) e.toAccountId = rest[0].id; });
    state.entries = state.entries.filter((e) => !(e.type === 'transfer' && e.kind === 'account' && e.accountId === e.toAccountId));
    state.recurring.forEach((r) => { if (r.accountId === id) r.accountId = rest[0].id; });
  } else {
    if (!(await ask(`Delete ${x.name}?`, used ? `${used} entr${used === 1 ? 'y keeps its' : 'ies keep their'} amount but lose this tag.` : 'Nothing uses it yet.', 'Delete', true))) return;
    const field = { sources: 'sourceId', categories: 'categoryId', people: 'personId' }[kind];
    state.entries.forEach((e) => { if (e[field] === id) e[field] = null; });
  }
  state[kind] = state[kind].filter((t) => t.id !== id);
  commit('Deleted');
}

/**
 * Hands a file to the user. An installed iPhone app can't download a file the usual way (the link
 * opens a blank page with no way back), so there it goes through the share sheet: Save to Files, AirDrop…
 */
async function download(name, blob) {
  const file = new File([blob], name, { type: blob.type });
  if ((IOS || (STANDALONE && !FINE)) && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; }
    catch (err) { if (err?.name === 'AbortError') return; /* otherwise fall back to a plain download */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`Saved ${name}`);
}

// ================================================================ health: steps + food
// Steps come from Apple Health through an iPhone Shortcut (see "Connect Apple Watch"), or are typed in.
// Food is logged here. Each finished day is settled into the ledger by health.js: +₹500 for the step
// goal, and one −₹1,000 if you missed it or overate. Never two penalties on one day.
const healthDay = () => { const t = lifeToday(); return ui.hday && ui.hday < t ? ui.hday : t; };
/** Food you were adding to "today" when WHOOP said a new day had begun goes on the new day. */
const landDay = (d) => (ui.moved?.from === d ? ui.moved.to : d);
const dayRec = (d) => (state.health.days[d] ||= { steps: null, meals: [] });
const kcal = (n) => `${nf0.format(n)} kcal`;
function openHealthDay(d) { ui.tab = 'health'; ui.hday = d; history.replaceState(null, '', '#health'); render(); window.scrollTo(0, 0); }

/** Runs the rules and saves. Returns the summed ledger change, in paise, of the days that moved. */
function runHealthRules() {
  if (!state.health.enabled) return null;
  H.ensureTags(state);
  const changes = H.syncHealth(state, LK.settleDay(link), S.uid);
  return changes.length ? { changes, net: changes.reduce((s, c) => s + c.delta, 0) } : null;
}
function healthCommit(msg) {
  const r = runHealthRules();
  if (r) msg += `. Ledger ${rs(r.net, { sign: true })}`;
  commit(msg, r ? (r.net >= 0 ? 'income' : 'delete') : 'success');
}
/** Settles days that just finished (on open, on return to the app, and at midnight). */
function settleHealth({ quietRender = false, note = '' } = {}) {
  const r = runHealthRules();
  if (!state.health.enabled) return;
  S.save(state);
  if (!r) return;
  snapSoon();
  if (!quietRender && !sheetStack.length) { render(); }
  const msg = note || (r.changes.length === 1 ? `${fmtDay(r.changes[0].day)} settled: ${rs(r.net, { sign: true })}` : `${r.changes.length} days settled: ${rs(r.net, { sign: true })}`);
  const coin = balanceSound() || (r.net >= 0 ? 'coinIn' : 'coinOut');
  setTimeout(() => { toast(msg); X.play(coin); }, note ? 3600 : quietRender ? 800 : 0);
}
function scheduleMidnight() {
  const n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
  setTimeout(() => { catchUp(); if (!sheetStack.length) render(); scheduleMidnight(); }, next - n);
}

/** 'skip' or 'cheat' when a day's steps don't count (a skipped day, or a cheat-meal day under the current rules), else null. */
function dayLock(d) {
  const h = state.health, day = h.days[d];
  if (!day) return null;
  if (day.skip) return 'skip';
  if (day.injury) return 'injury';
  return H.verdict(day, day.rules || H.rulesFor(h, d)).cheatDay ? 'cheat' : null;
}
const dayLockMsg = (d) => { const l = dayLock(d); return l === 'skip' ? `${fmtDay(d)} is skipped, so its steps don't count` : l === 'injury' ? `${fmtDay(d)} is an injury day, so its steps don't count` : l === 'cheat' ? `${fmtDay(d)} is a cheat-meal day: −${rs(state.health.penalty)} is already counted, so its steps don't count` : null; };

function applySteps(map, from) {
  const t = lifeToday(); let n = 0, last = null, held = 0;
  for (const [d, steps] of Object.entries(map)) {
    if (d > t) continue;
    if (dayLock(d)) { held++; continue; }
    Object.assign(dayRec(d), { steps, stepsAt: Date.now(), stepsFrom: from }); n++; last = d;
  }
  if (!n) return warn(held ? 'Those steps are for a cheat-meal or skipped day, so they don’t count' : 'Those steps are for a day that hasn’t happened yet');
  healthCommit(n === 1 ? `${fmtDay(last)}: ${nf0.format(map[last])} steps saved` : `Steps saved for ${n} days`);
}
/** A link like …/ledger/#steps=2026-11-10=12034 (from a Shortcut, on Android or in Safari). */
function importStepsFromLink() {
  const m = bootHash.match(/^#steps=(.+)$/);
  if (!m) return;
  ui.tab = 'health'; history.replaceState(null, '', '#health');
  const got = H.parseSteps(decodeURIComponent(m[1]));
  if (!Object.keys(got).length) return;
  if (!state.health.enabled) { setTimeout(() => toast('Set up Health first, then sync your steps again'), 700); return; }
  const t = lifeToday();
  for (const [d, steps] of Object.entries(got)) if (d <= t) Object.assign(dayRec(d), { steps, stepsAt: Date.now(), stepsFrom: 'health' });
  S.save(state);
  setTimeout(() => toast(`Steps synced from Apple Health`), 700);
}
async function pasteSteps(d) {
  if (dayLockMsg(d)) return warn(dayLockMsg(d));
  let text = null;
  try { text = await navigator.clipboard.readText(); } catch { text = null; }
  const got = text ? H.parseSteps(text) : {};
  if (Object.keys(got).length) return applySteps(got, 'health');
  const bare = text && H.parseSteps(text, d)[d];
  stepsSheet(d, bare != null ? { value: bare, note: `The clipboard has ${nf0.format(bare)} but no date. Is that ${fmtDay(d)}'s count?` }
    : { note: text == null ? 'Couldn’t read the clipboard here. Paste what the shortcut copied into the box below.' : 'No step count on the clipboard. Run your steps shortcut first, or type the number.' });
}

function rulesList(h) {
  const li = (what, amt, cls) => `<li><span>${what}</span><b class="${cls}">${amt}</b></li>`;
  return `<ul class="rule-list">${li(`Walk ${nf0.format(h.stepGoal)} steps`, `+${rs(h.reward)}`, 'plus')}${li('Fall short', `−${rs(h.penalty)}`, 'minus')}${li(`Eat ${nf0.format(h.overMargin)} kcal over your goal, or a cheat meal`, `−${rs(h.penalty)}`, 'minus')}</ul>
  <p class="hint">Both on one day still cost one fine. On a cheat-meal day, steps don’t count.</p>`;
}

function healthIntro() {
  return `<section class="card">
    <div class="head"><div class="eyebrow">How it works</div></div>
    <p class="muted" style="margin-bottom:8px">Your steps and food move money in your ledger at the end of every day.</p>
    ${rulesList(state.health)}
    <button class="btn accent" data-act="h-setup" style="margin-top:16px">Set it up</button>
  </section>`;
}

function verdictCard(d, day, rules) {
  const h = state.health, t = lifeToday();
  const v = H.verdict(day, rules);
  const amts = (x) => `<div class="amts">${x.reward ? `<span class="plus num">+${rs(x.reward)}</span>` : ''}${x.penalty ? `<span class="minus num">−${rs(x.penalty)}</span>` : ''}${!x.reward && !x.penalty ? '<span class="num">₹0</span>' : ''}</div>`;
  const why = v.reasons.length ? `Lost for ${v.reasons.join(' + ')}.` : '';
  let t1, s1, show = true;
  if (day?.skip) { t1 = 'Skipped'; s1 = 'No reward and no fine for this day.'; show = false; }
  else if (day?.injury) { t1 = 'Injury day'; s1 = `${v.injuryPay ? (d === t ? `${rs(v.reward)} goes into your ledger ${settleWhen()}.` : `${rs(v.reward)} is in your ledger.`) : 'No money moves for this day.'} Your calorie goal is ${nf0.format(rules.injuryCut ?? 500)} kcal lower: ${kcal(v.goal)}.`; show = false; }
  else if (d < h.startDate) { t1 = 'Before your rules started'; s1 = `Rules count from ${fmtDay(h.startDate)}.`; show = false; }
  else if (d === t) {
    t1 = 'If today ended now';
    s1 = v.cheatDay ? `Cheat-meal day: the fine counts and steps don’t. Settles ${settleWhen()}.` : v.stepsKnown ? `${why} Settles into your ledger ${settleWhen()}.` : `Steps not synced yet today. Settles ${settleWhen()}, once they are.`;
    if (!v.stepsKnown && !v.cheatDay) show = false;
  } else if (!H.stepsFinal(d, day, rules.stepGoal)) {
    t1 = 'Waiting for the final step count'; show = false;
    s1 = day.stepsFrom === 'whoop' ? `WHOOP has ${nf0.format(day.steps)} steps so far. It settles by itself once WHOOP closes the day.` : day.steps != null ? `Only ${nf0.format(day.steps)} steps were synced, at ${new Date(day.stepsAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. Sync again or type the day's total to settle it.` : 'Sync from Apple Health or type the steps to settle this day.';
  } else { t1 = 'Settled in your ledger'; s1 = `${why} Change anything here and the ledger updates to match.`; }
  return `<section class="card verdict"><div class="t">${t1}</div>${show ? amts(v) : ''}<div class="s">${esc(s1.trim())}</div>${day?.injury && !day.skip && d >= h.startDate ? `<div class="pay-ask"><span>Add ${rs(rules.reward)}?</span><div class="seg" role="group" aria-label="Add ${rs(rules.reward)} for this injury day">
    <button class="${v.injuryPay ? 'on' : ''}" aria-pressed="${v.injuryPay}" data-act="h-injury-pay" data-d="${d}" data-id="yes">Yes</button><button class="${v.injuryPay ? '' : 'on'}" aria-pressed="${!v.injuryPay}" data-act="h-injury-pay" data-d="${d}" data-id="no">No</button></div></div>` : ''}</section>`;
}

/** ‹ Today › day switcher, shared by Health and Diet & food. */
function dayNav(d, minDate) {
  const t = lifeToday();
  return `<div class="h-nav">
    <button class="icon-btn" data-act="h-shift" data-n="-1" aria-label="Previous day" ${minDate && d <= minDate ? 'disabled' : ''}>${I.back}</button>
    <div class="when"><b>${esc(fmtDay(d))}</b><span>${dayLine(d)}</span></div>
    <button class="icon-btn fwd" data-act="h-shift" data-n="1" aria-label="Next day" ${d >= t ? 'disabled' : ''}>${I.back}</button>
  </div>`;
}

// ---------------------------------------------------------------- dashboard & WHOOP
const whoopOn = (d) => !!(link?.token && link.since && d >= link.since);
const settleWhen = () => (link?.token && link.since ? 'once WHOOP says you’re awake' : 'after midnight');
const linkLine = () => (!link ? 'Get steps from WHOOP by themselves' : !link.token ? 'Needs connecting again' : link.whoop ? 'Connected, steps come from WHOOP' : 'Connected, but WHOOP isn’t linked yet');
/** After midnight but before WHOOP says you're awake: says which day you're in. From noon there's a way out, in case WHOOP missed your sleep. */
function lateNote(d) {
  if (d !== lifeToday() || d === today()) return '';
  const name = (x) => C.parseDate(x).toLocaleDateString('en-IN', { weekday: 'long' });
  return `<div class="row wrap"><div class="mid"><div class="t">Still ${name(d)}</div><div class="s">Food, steps and training count for ${name(d)} until WHOOP says you’re awake.</div></div>${new Date().getHours() >= 12 ? '<button class="btn sm" data-act="h-newday">I’ve slept</button>' : ''}</div>`;
}
let sendTimer = null, sending = false, pulling = false;
function sendSoon() { if (!link?.token) return; clearTimeout(sendTimer); sendTimer = setTimeout(() => sendNow(), 1500); }
function linkFailed(l, err) {
  if (link !== l) return;
  if (err.status === 401) link = { ...l, token: null }; else link.error = err.name === 'TimeoutError' || err instanceof TypeError ? 'Couldn’t reach your dashboard. It tries again by itself.' : err.message;
  LK.saveLink(link);
}
async function sendNow(opts) {
  clearTimeout(sendTimer); sendTimer = null;
  const l = link; if (!l?.token) return;
  if (sending) return sendSoon();
  sending = true;
  try { const n = await LK.send(l, LK.payload(state, lifeToday()), { ...opts, plan: LK.planPayload(state.training, lifeToday()) }); if (link === l && n) { l.sentAt = Date.now(); delete l.error; LK.saveLink(l); } } catch (err) { linkFailed(l, err); }
  sending = false;
  if (link !== l) LK.saveLink(link); // disconnected or replaced while this was on its way
}
/** Fetches WHOOP's steps and which day you're in, then settles anything that finished. */
async function refreshLink() {
  const l = link; if (!l?.token || pulling) return;
  pulling = true;
  const was = lifeToday();
  try {
    const r = await LK.getSteps(l);
    if (link === l) {
      l.whoop = !!r.connected; l.at = Date.now(); delete l.error;
      if (r.currentDay) { l.currentDay = r.currentDay; l.since ||= LK.firstDay(state, r.currentDay); }
      const was2 = JSON.stringify([l.goals, l.burn]); l.goals = LK.goalsFrom(r.goals) || l.goals || null; l.burn = LK.burnFrom(r.days, r.currentDay || today()) || l.burn || null;
      const news = JSON.stringify([l.goals, l.burn]) !== was2, n = LK.applyWhoop(state, l, r.days, dayLock);
      LK.saveLink(l);
      if (sheetStack.length && lifeToday() !== was) ui.moved = { from: was, to: lifeToday() };
      if (n) S.save(state);
      settleHealth();
      if ((n || news || ui.day !== today() + lifeToday()) && !sheetStack.length) { if (ui.day !== today() + lifeToday()) ui.hday = null; render(); }
      sendSoon();
    }
  } catch (err) { linkFailed(l, err); }
  pulling = false;
}
function linkSheet() {
  const time = (ms) => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  if (link?.token) {
    const sh = openSheet('Dashboard & WHOOP', `
      <p class="lead">${link.whoop ? 'Steps come from WHOOP by themselves, and your day changes when WHOOP says you’re awake.' : 'Your dashboard is connected. Open it and tap Connect WHOOP to get your steps.'}</p>
      <ul class="rule-list"><li><span>Steps last checked</span><b>${link.at ? esc(time(link.at)) : 'Not yet'}</b></li><li><span>Food and training last sent</span><b>${link.sentAt ? esc(time(link.sentAt)) : 'Not yet'}</b></li>${link.since ? `<li><span>WHOOP counts from</span><b>${esc(fmtDay(link.since))}</b></li>` : ''}</ul>
      ${link.error ? `<p class="faint" style="margin:10px 2px 0">${esc(link.error)}</p>` : ''}
      <div class="btn-row"><button class="btn" data-off>Disconnect</button><button class="btn accent" data-now>Check now</button></div>`);
    sh.addEventListener('click', async (ev) => {
      if (ev.target.closest('[data-now]')) { ev.target.closest('button').disabled = true; await refreshLink(); await sendNow(); closeAllSheets(); render(); if (link?.error || !link?.token) warn(link?.error || 'Connect your dashboard again'); else toast('Up to date'); }
      if (ev.target.closest('[data-off]') && await ask('Disconnect the dashboard?', 'Steps stop coming from WHOOP and your day ends at midnight again. What you already sent stays on your dashboard.', 'Disconnect', true)) { link = null; LK.saveLink(null); closeAllSheets(); render(); toast('Disconnected'); }
    });
    return;
  }
  const sh = openSheet('Dashboard & WHOOP', `
    <p class="lead">On your dashboard, tap <b>Copy a code for Balance</b>. Then paste it here within 10 minutes.</p>
    <div class="field"><label class="eyebrow" for="lk-code">Code from your dashboard</label><textarea class="input" id="lk-code" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Paste it here"></textarea></div>
    <p class="hint">Balance sends your food, water, weight and training to your dashboard. Your money, people and passcode stay on this device. Connect the device you log food on: only one can be connected at a time.</p>
    <div class="btn-row"><button class="btn" data-act="close-sheet">Cancel</button><button class="btn accent" data-pair>Connect</button></div>`);
  sh.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-pair]'); if (!b) return;
    const got = LK.parsePair($('#lk-code', sh).value, { local: ['localhost', '127.0.0.1'].includes(location.hostname) });
    if (!got) return warn('Copy the whole line from your dashboard and paste it here');
    b.disabled = true; b.textContent = 'Connecting…';
    try { link = await LK.pair(got); LK.saveLink(link); } catch (err) { b.disabled = false; b.textContent = 'Connect'; return warn(err.status ? err.message : 'Couldn’t reach your dashboard. Check your internet and try again.'); }
    await refreshLink(); await sendNow();
    closeAllSheets(); render(); toast(link?.whoop ? 'Connected. Steps now come from WHOOP' : 'Connected. Now link WHOOP on your dashboard');
  });
}

// ---------------------------------------------------------------- Health app
function healthView() {
  const h = state.health;
  if (!h.enabled) return healthIntro();
  const t = lifeToday(), d = healthDay();
  const day = h.days[d] || { steps: null, meals: [] };
  const rules = day.rules || H.rulesFor(h, d);
  const v = H.verdict(day, rules), off = day.skip || day.injury || v.cheatDay;
  const stepPct = v.stepsKnown ? Math.min(1, v.steps / rules.stepGoal) : 0;
  const waiting = H.waitingDays(h, t);
  const month = H.healthSummary(state, `${C.monthKey(t)}-01`, t);
  const limit = v.goal + rules.overMargin;
  const from = { whoop: 'From WHOOP', health: 'From Apple Health', typed: 'Typed in' }[day.stepsFrom] || '';
  return `${dayNav(d, h.days[C.addDays(d, -1)] ? null : h.startDate)}${lateNote(d)}
  ${waiting.length && d === t ? `<button class="row" data-act="h-day" data-d="${waiting[0]}"><div class="ic">${I.watch}</div><div class="mid"><div class="t">${waiting.length === 1 ? `${esc(fmtDay(waiting[0]))} needs its steps` : `${waiting.length} days need their steps`}</div><div class="s">It settles once the count is in</div></div><span class="chev">${I.chev}</span></button>` : ''}
  <section class="card">
    <div class="head"><div class="eyebrow">${I.steps}Steps</div><span>${from}</span></div>
    <div class="h-big">${v.stepsKnown ? nf0.format(v.steps) : '—'}<small>of ${nf0.format(rules.stepGoal)}</small></div>
    <div class="meter ${v.stepsMet ? 'good' : ''}" style="--c:var(--steps)"><i style="width:${(stepPct * 100).toFixed(1)}%"></i></div>
    <div class="foot">${off ? 'Steps don’t count today'.replace('today', d === t ? 'today' : 'this day') : v.stepsMet ? 'Goal reached' : v.stepsKnown ? `${nf0.format(rules.stepGoal - v.steps)} to go` : 'No count yet'}</div>
    ${off ? '' : `<div class="h-btns">${whoopOn(d) ? '' : `<button class="btn accent" data-act="h-paste" data-d="${d}">Paste steps</button>`}<button class="btn" data-act="h-steps" data-d="${d}">Type steps</button></div>`}
  </section>
  <button class="row" data-act="open-app" data-app="food" data-day="${d}"><div class="ic">${I.food}</div>
    <div class="mid"><div class="t">${kcal(v.kcal)} eaten${v.cheat ? '<span class="tag warn">cheat</span>' : ''}</div><div class="s">${v.overate ? `Over the ${kcal(limit)} limit` : `Limit ${kcal(limit)}`}</div></div><span class="chev">${I.chev}</span></button>
  ${verdictCard(d, day, rules)}
  ${d >= h.startDate ? `<div class="h-btns"><button class="btn" data-act="h-injury" data-d="${d}">${day.injury ? 'Not injured' : `${I.plaster}Injured`}</button><button class="btn" data-act="h-skip" data-d="${d}">${day.skip ? 'Count this day' : 'Skip this day'}</button></div>` : ''}
  <div class="section-head"><h2>This month</h2></div>
  <div class="stats">
    <div class="stat"><div class="eyebrow">Earned</div><div class="v pos">${money(month.earned)}</div></div>
    <div class="stat"><div class="eyebrow">Lost</div><div class="v neg">${money(month.lost)}</div></div>
    <div class="stat"><div class="eyebrow">Good days</div><div class="v">${month.good} of ${month.good + month.bad}</div></div>
  </div>`;
}

function daysView() {
  const h = state.health;
  if (!h.enabled) return healthIntro();
  const t = lifeToday();
  const hist = [];
  for (let x = C.addDays(t, -1); x >= h.startDate && hist.length < 60; x = C.addDays(x, -1)) hist.push(x);
  const all = H.healthSummary(state, h.startDate, t);
  const histRow = (x) => {
    const r = h.days[x] || {}; const rr = r.rules || H.rulesFor(h, x); const vv = H.verdict(r, rr);
    const done = H.stepsFinal(x, r, rr.stepGoal);
    const word = r.skip ? 'Skipped' : r.injury ? (vv.reward ? 'Injury day' : `Injury day, tap to add ${rs(rr.reward)}`) : [vv.stepsKnown ? `${nf0.format(vv.steps)} steps` : 'No steps yet', kcal(vv.kcal), vv.cheat ? 'cheat meal' : ''].filter(Boolean).join(', ');
    return `<button class="row" data-act="h-day" data-d="${x}"><div class="ic t-st ${r.skip ? '' : r.injury ? 'injury' : done ? (vv.penalty ? 'absent' : 'present') : ''}">${r.skip ? I.minus : r.injury ? I.plaster : done ? (vv.penalty ? I.x : I.check) : I.watch}</div>
      <div class="mid"><div class="t">${esc(fmtDay(x))}</div><div class="s">${word}</div></div>
      <div class="amt ${done && vv.net > 0 ? 'in' : ''}">${done ? money(vv.net, { sign: true }) : '<span class="tag warn">Add steps</span>'}</div></button>`;
  };
  return `<div class="section-head first"><h2>Since ${esc(fmtDay(h.startDate))}</h2></div>
  <div class="stats">
    <div class="stat"><div class="eyebrow">Earned</div><div class="v pos">${money(all.earned)}</div></div>
    <div class="stat"><div class="eyebrow">Lost</div><div class="v neg">${money(all.lost)}</div></div>
    <div class="stat"><div class="eyebrow">Net</div><div class="v ${all.net < 0 ? 'neg' : 'pos'}">${money(all.net, { sign: true })}</div></div>
  </div>
  ${hist.length ? `<div class="section-head"><h2>Past days</h2></div><div class="list flat">${hist.map(histRow).join('')}</div>` : `<div class="empty"><b>No finished days yet</b>Today settles ${settleWhen()}.</div>`}`;
}

function rulesView() {
  const h = state.health;
  const row = (act, icon, t, s) => `<button class="row wrap" data-act="${act}"><div class="ic">${I[icon]}</div><div class="mid"><div class="t">${t}</div><div class="s">${s}</div></div><span class="chev">${I.chev}</span></button>`;
  return `${h.enabled ? `<section class="card"><div class="head"><div class="eyebrow">Your rules</div><button class="link" data-act="h-rules">Change</button></div>${rulesList(h)}</section>` : ''}
  <div class="list">${h.enabled ? '' : row('h-setup', 'rupee', 'Goals & money', 'Off. Turn the rules on')}${row('h-link', 'steps', 'Dashboard & WHOOP', linkLine())}${link?.whoop ? '' : row('h-connect', 'watch', 'Connect Apple Watch', 'Send your steps with a Shortcut')}</div>`;
}

// ---------------------------------------------------------------- Diet & food app
function foodView() {
  const h = state.health;
  const t = lifeToday(), d = healthDay();
  const day = h.days[d] || { steps: null, meals: [] };
  const rules = day.rules || H.rulesFor(h, d);
  const v = H.verdict(day, rules);
  const limit = v.goal + rules.overMargin;
  const meals = (day.meals || []).slice().sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  return `${dayNav(d, C.addDays(t, -90))}${lateNote(d)}
  ${!h.profile ? '<section class="card nudge"><div><div class="t">Set your body & goal</div><div class="s">For calorie, protein, carb and fat targets</div></div><button class="btn sm accent" data-act="h-body">Set</button></section>' : ''}
  ${foodCard(d, day, rules, v, limit, meals)}
  ${waterCard(d)}
  ${d === t ? forecastCard() : ''}`;
}

function mealsView() {
  const h = state.health, src = { scanned: 'Scanned', label: 'From a label', hand: 'Added by hand' };
  return `<div class="section-head first"><h2>Your meals</h2><button class="link" data-act="h-new-meal">New meal</button></div>
  ${h.recipes.length ? `<div class="list">${h.recipes.map((r) => `<div class="row"><div class="mid"><div class="t">${esc(r.name)}</div><div class="s">${kcal(recipeFood(r).n.kcal)} a serving</div></div><button class="btn sm" data-act="h-edit-meal" data-id="${r.id}">Edit</button><button class="btn sm accent" data-act="h-log-meal" data-id="${r.id}">Log</button></div>`).join('')}</div>`
    : '<div class="empty"><b>No meals yet</b>Build a dish you make often from its ingredients, then log it in one tap.</div>'}
  <div class="section-head"><h2>Your foods</h2></div>
  ${h.foods.length ? `<div class="list">${h.foods.slice().reverse().map((f) => `<div class="row"><div class="mid"><div class="t">${dietMark(f.diet)}${esc(f.name)}</div><div class="s">${esc([f.brand || src[f.source], `${f.n.kcal} kcal per ${f.serving.label}`].filter(Boolean).join(', '))}</div></div><button class="btn sm danger" data-act="h-del-food" data-id="${f.id}" aria-label="Delete ${esc(f.name)}">${I.trash}</button><button class="btn sm accent" data-act="h-log-food" data-id="${f.id}">Log</button></div>`).join('')}</div>`
    : '<div class="empty"><b>Nothing here yet</b>Foods you scan, read from a label or add by hand are kept here.</div>'}`;
}

function bodyView() {
  const h = state.health, p = h.profile, tg = TG();
  if (!p) return `${progressCard()}<section class="card"><div class="head"><div class="eyebrow">Body & goal</div></div><p class="muted">Your age, height, weight and goal set your calories, protein, carbs, fat and water.</p><button class="btn accent" data-act="h-body" style="margin-top:14px">Set it up</button></section>${energyCard()}`;
  const b = N.bmi(p), bl = N.bmiLabel(b, p.age), warns = tg.notes.filter((n) => n.warn), rest = tg.notes.filter((n) => !n.warn);
  const cell = (l, v) => `<div><span>${l}</span><b class="num">${v}</b></div>`;
  return `${progressCard()}${energyCard()}${planCard()}
  <section class="card">
    <div class="head"><div class="eyebrow">Daily targets</div><button class="link" data-act="h-body">Change</button></div>
    <div class="kc-row"><div class="h-big">${nf0.format(h.calorieGoal)}<small>kcal</small></div><div class="eaten"><span class="eyebrow">Maintenance</span><b class="num">${nf0.format(tg.maintenance)}</b></div></div>
    <div class="foot">${h.plan?.apply ? 'Set by your weight plan' : h.calorieGoal !== tg.target ? `Set by hand. Your body & goal suggest ${nf0.format(tg.target)}` : `To ${esc(N.GOALS[p.goal].toLowerCase())}${p.goal !== 'maintain' ? ` ${tg.pace} kg a week` : ''}`}</div>
    <div class="tg-grid">${cell('Protein', `${tg.protein} g`)}${cell('Carbs', `${tg.carbs} g`)}${cell('Fat', `${tg.fat} g`)}${cell('Fibre', `${tg.fibre} g`)}${cell('Sugar max', `${tg.sugarMax} g`)}${cell('Water', `${tg.water} L`)}</div>
    ${warns.length ? notesHtml(warns) : ''}
    <details style="margin-top:8px"><summary>How these were worked out</summary>${notesHtml([{ t: `BMI ${b}${bl ? `, ${bl}` : ''}`, s: `${p.age} years, ${p.heightCm} cm, ${p.weightKg} kg${p.bodyFat ? `, ${p.bodyFat}% fat` : ''}` }, ...rest])}</details>
  </section>`;
}

function rulesSheet(first = false) {
  const h = state.health;
  let planReleased = false;
  const r = { ...h, accountId: h.accountId || state.accounts[0]?.id };
  const num = (id, label, val, hint, suffix = '') => `<div class="field"><label class="eyebrow" for="${id}">${label}</label><div class="amount-box">${suffix === '₹' ? '<span class="cur">₹</span>' : ''}<input id="${id}" class="num" inputmode="numeric" value="${val}">${suffix && suffix !== '₹' ? `<span class="unit">${suffix}</span>` : ''}</div>${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
  const body = () => `
    ${first ? `<p class="lead">Your calorie goal comes from your body & goal. The rest is set the way you described, and you can change any of it.</p>` : ''}
    ${num('r-kcal', 'Daily calorie goal', r.calorieGoal, h.plan?.apply ? 'Your weight plan sets this. Changing it here turns that off.' : TG() ? `Your target from Body & goal is ${nf0.format(TG().target)} kcal. Change it here to set your own.` : '', 'kcal')}
    ${num('r-margin', 'Overeating starts at', r.overMargin, 'Calories over your goal that cost the penalty. A cheat meal always does.', 'kcal over')}
    ${num('r-steps', 'Daily step goal', r.stepGoal, '', 'steps')}
    <div class="opts" style="margin-top:0">
      <div>${num('r-reward', 'Reward', r.reward / 100, '', '₹')}</div>
      <div>${num('r-penalty', 'Penalty', r.penalty / 100, '', '₹')}</div>
    </div>
    <div class="field"><div class="eyebrow label">Money moves in</div><div class="opts">${[['upi', 'Bank (UPI)'], ['cash', 'Cash']].map(([v, l]) => `<button class="opt ${r.method === v ? 'on' : ''}" data-rm="${v}">${l}</button>`).join('')}</div></div>
    <div class="field"><div class="eyebrow label">Account</div><div class="opts">${state.accounts.map((a) => `<button class="opt ${r.accountId === a.id ? 'on' : ''}" data-ra="${a.id}">${esc(a.name)}</button>`).join('')}</div></div>
    <p class="hint">${first ? `Rules start today. Each day settles into your ledger ${settleWhen()}.` : 'Changes count from today. Days already settled keep the rules they had.'}</p>
    <div class="btn-row">${!first ? `<button class="btn fit" data-off>Turn off</button>` : ''}<button class="btn accent" data-save-rules>${first ? 'Start' : 'Save'}</button></div>`;
  const sh = openSheet(first ? 'Set up Health' : 'Goals & money', body());
  const el = $('.sheet-body', sh);
  const int = (id) => Math.round(Number(($(id, sh).value || '').replace(/[,₹\s]/g, '')));
  const pull = () => { r.calorieGoal = int('#r-kcal'); r.overMargin = int('#r-margin'); r.stepGoal = int('#r-steps'); r.reward = C.toPaise(int('#r-reward')); r.penalty = C.toPaise(int('#r-penalty')); };
  sh.addEventListener('click', async (ev) => {
    const m = ev.target.closest('[data-rm]'), a = ev.target.closest('[data-ra]');
    if (m || a) { pull(); if (m) r.method = m.dataset.rm; if (a) r.accountId = a.dataset.ra; setHTML(el, body()); return; }
    if (ev.target.closest('[data-off]')) {
      if (await ask('Turn off Health?', 'Days stop settling. Money already added or taken stays in your ledger, and your step and food log is kept.', 'Turn off', true)) { h.enabled = false; closeAllSheets(); commit('Health rules off'); }
      return;
    }
    if (!ev.target.closest('[data-save-rules]')) return;
    pull();
    if (!(r.calorieGoal >= 800 && r.calorieGoal <= 6000)) return warn('Calorie goal should be between 800 and 6,000');
    if (!(r.stepGoal >= 1000) || !(r.overMargin >= 0) || !(r.reward >= 0) || !(r.penalty >= 0)) return warn('Check the numbers');
    if (TG()) h.autoGoal = r.calorieGoal === TG().target;
    if (h.plan?.apply && r.calorieGoal !== h.calorieGoal) { h.plan.apply = false; h.planSunday = null; planReleased = true; }
    Object.assign(h, { calorieGoal: r.calorieGoal, overMargin: r.overMargin, stepGoal: r.stepGoal, reward: r.reward, penalty: r.penalty, method: r.method, accountId: r.accountId });
    if (!h.enabled) { h.enabled = true; h.startDate = h.startDate && !first ? h.startDate : lifeToday(); }
    // today isn't settled yet, so it picks up the new rules too
    if (h.days[lifeToday()]) delete h.days[lifeToday()].rules;
    closeSheet();
    ui.tab = 'health'; history.replaceState(null, '', '#health');
    healthCommit(first ? 'Health is on. Today counts.' : planReleased ? 'Saved. The weight plan no longer sets your calorie goal' : 'Saved');
    if (first) setTimeout(() => connectSheet(), 700);
  });
}

function stepsSheet(d, { note = '', value } = {}) {
  if (dayLockMsg(d)) return warn(dayLockMsg(d));
  const r = state.health.days[d];
  const sh = openSheet(d === lifeToday() ? 'Steps today' : `Steps on ${fmtDay(d)}`, `
    ${note ? `<p class="lead">${esc(note)}</p>` : ''}
    <div class="field"><input class="input num" id="st-n" aria-label="Steps" inputmode="numeric" placeholder="${nf0.format(state.health.stepGoal)}" value="${value ?? r?.steps ?? ''}" style="font-size:22px"></div>
    ${link?.whoop ? '' : '<div class="field"><label class="eyebrow" for="st-paste">Or paste what the shortcut copied</label><textarea class="input" id="st-paste" placeholder="2026-11-10=12034"></textarea></div>'}
    <div class="btn-row"><button class="btn" data-act="close-sheet">Cancel</button><button class="btn accent" data-st-save>Save steps</button></div>`);
  if (FINE) setTimeout(() => $('#st-n', sh)?.focus(), 300);
  sh.addEventListener('click', (ev) => {
    if (!ev.target.closest('[data-st-save]')) return;
    const pasted = $('#st-paste', sh)?.value.trim();
    if (pasted) {
      const got = H.parseSteps(pasted, d);
      if (!Object.keys(got).length) return warn('Couldn’t find a step count in that text');
      closeSheet(); return applySteps(got, 'health');
    }
    const n = Math.round(Number(($('#st-n', sh).value || '').replace(/[,\s]/g, '')));
    if (!Number.isFinite(n) || n < 0 || n > 200000 || $('#st-n', sh).value.trim() === '') return warn('Enter the number of steps');
    closeSheet(); applySteps({ [d]: n }, 'typed');
  });
}

function foodSheet(d, meal) {
  const h = state.health;
  const m = meal ? { ...meal } : { name: '', kcal: '', cheat: false, time: d === lifeToday() ? nowTime() : '13:00' };
  const freq = meal ? [] : H.frequentFoods(h);
  const rules = h.days[d]?.rules || H.rulesFor(h, d);
  const before = H.caloriesOf(h.days[d]) - (meal ? Number(meal.kcal) || 0 : 0);
  const sh = openSheet(meal ? 'Edit food' : 'Quick add', `
    ${freq.length ? `<div class="eyebrow label" style="margin-top:0">Again?</div><div class="opts" style="flex-wrap:wrap">${freq.map((f, i) => `<button class="opt" data-ff="${i}">${esc(f.name)}, ${nf0.format(f.kcal)}</button>`).join('')}</div>` : ''}
    <div class="field" ${freq.length ? '' : 'style="margin-top:0"'}><label class="eyebrow" for="fd-name">What did you eat?</label><input class="input" id="fd-name" value="${esc(m.name)}" placeholder="Dal rice, 2 rotis, chai…" autocomplete="off"></div>
    <div class="field"><label class="eyebrow" for="fd-kcal">Calories</label><div class="amount-box"><input id="fd-kcal" class="num" inputmode="numeric" placeholder="0" value="${m.kcal}"><span class="unit">kcal</span></div>
      <p class="hint" id="fd-left"></p></div>
    <div class="nf-grid three">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([k, l]) => `<div><label class="eyebrow" for="fd-${k}">${l} <span class="faint">g</span></label><input class="input num" id="fd-${k}" inputmode="decimal" placeholder="—" value="${m[k] ?? ''}" style="margin-top:6px"></div>`).join('')}</div>
    <div class="field"><label class="eyebrow" for="fd-time">Time</label><input class="input num" type="time" id="fd-time" value="${m.time || ''}"></div>
    <div class="check ${m.cheat ? 'on' : ''}" data-cheat style="margin-top:18px"><span class="box">${m.cheat ? I.check : ''}</span><div><div class="t">Cheat meal</div><div class="s">−${rs(rules.penalty)}, whatever the calories. Steps don’t count that day.</div></div></div>
    <div class="btn-row stick">${meal ? `<button class="btn danger fit" data-fd-del aria-label="Delete">${I.trash}</button>` : ''}<button class="btn accent" data-fd-save>${meal ? 'Save' : 'Add food'}</button></div>`);
  const left = () => {
    const k = Math.round(Number(($('#fd-kcal', sh).value || '0').replace(/,/g, ''))) || 0;
    const total = before + k, lim = H.goalOf(h.days[d], rules) + rules.overMargin;
    $('#fd-left', sh).textContent = total >= lim ? `That makes ${nf0.format(total)} kcal today, over the ${nf0.format(lim)} limit (−${rs(rules.penalty)}).` : `That makes ${nf0.format(total)} kcal today. ${nf0.format(lim - total)} left before the ${nf0.format(lim)} limit.`;
  };
  left();
  $('#fd-kcal', sh).addEventListener('input', left);
  if (FINE && !meal) setTimeout(() => $('#fd-name', sh)?.focus(), 300);
  sh.addEventListener('click', async (ev) => {
    const ff = ev.target.closest('[data-ff]');
    if (ff) { const f = freq[Number(ff.dataset.ff)]; $('#fd-name', sh).value = f.name; $('#fd-kcal', sh).value = f.kcal; left(); return; }
    const ch = ev.target.closest('[data-cheat]');
    if (ch) { m.cheat = !m.cheat; ch.classList.toggle('on', m.cheat); $('.box', ch).innerHTML = m.cheat ? I.check : ''; return; }
    if (ev.target.closest('[data-fd-del]')) {
      const rec = dayRec(d); rec.meals = rec.meals.filter((x) => x.id !== meal.id);
      closeSheet(); X.play('delete'); return healthCommit(`${meal.name} removed`);
    }
    if (!ev.target.closest('[data-fd-save]')) return;
    m.name = $('#fd-name', sh).value.trim() || (m.cheat ? 'Cheat meal' : '');
    const raw = ($('#fd-kcal', sh).value || '').replace(/[,\s]/g, '');
    m.kcal = Math.round(Number(raw));
    m.time = $('#fd-time', sh).value || '';
    for (const k of ['p', 'c', 'f']) { const v = $(`#fd-${k}`, sh).value.trim().replace(',', '.'); m[k] = v === '' ? null : Math.max(0, Number(v) || 0); }
    if (!m.name) return warn('Say what you ate');
    if (raw === '' && !m.cheat) return warn('Add the calories (a guess is fine)');
    if (!Number.isFinite(m.kcal) || m.kcal < 0 || m.kcal > 10000) m.kcal = 0;
    const rec = dayRec(meal ? d : landDay(d));
    if (meal) Object.assign(rec.meals.find((x) => x.id === meal.id), m);
    else rec.meals.push({ ...m, id: S.uid() });
    closeAllSheets();
    healthCommit(meal ? 'Saved' : `${m.name} added, ${kcal(m.kcal)}`);
  });
}

function connectSheet() {
  const site = location.origin + location.pathname;
  openSheet('Connect Apple Watch', `
    <p class="lead">A Shortcut on your iPhone copies the day’s steps from Health, and you paste them here.</p>
    <div class="eyebrow label">1. Make the shortcut (once)</div>
    <ol class="steps-guide">
      <li>Open <b>Shortcuts</b> → <b>+</b>. Name it <b>Balance steps</b>. (Already made one called Ledger steps? It works as it is.)</li>
      <li>Add <b>Find Health Samples</b>: Type <b>Steps</b>, Start Date <b>is today</b>. Tap it and set <b>Group By: Day</b>.</li>
      <li>Add <b>Calculate Statistics</b>: <b>Sum</b> of the Health Samples.</li>
      <li>Add <b>Format Date</b>: Current Date, Custom format <code>yyyy-MM-dd</code>.</li>
      <li>Add <b>Text</b>: the Formatted Date, then <code>=</code>, then the Statistics result. It reads like <code>2026-11-10=12034</code>.</li>
      <li>Add <b>Copy to Clipboard</b> (the Text), then <b>Show Notification</b> “Steps ready for Balance”.</li>
      <li>Run it once and tap <b>Allow</b> when it asks for Health access.</li>
    </ol>
    <div class="eyebrow label" style="margin-top:20px">2. Run it at 11:59 PM every day</div>
    <ol class="steps-guide">
      <li>Shortcuts → <b>Automation</b> → <b>+</b> → <b>Time of Day</b> → <b>11:59 PM</b>, <b>Daily</b>.</li>
      <li>Choose <b>Run Immediately</b>, then pick your steps shortcut.</li>
    </ol>
    <div class="eyebrow label" style="margin-top:20px">3. Paste it in</div>
    <ol class="steps-guide">
      <li>Open Balance → <b>Health</b> → <b>Paste steps</b>, and tap <b>Paste</b> when iPhone asks. That day settles straight away.</li>
      <li>Missed it? Run the shortcut by hand the next morning, but change its Start Date to <b>yesterday</b> and its date to yesterday too. Or just type the steps.</li>
    </ol>
    <p class="hint">iPhone hides Health data while the phone is locked, so the 11:59 PM run can fail if your phone is locked. If it does, Balance simply waits. It never fines a day without a final count. A count taken before 11:30 PM only counts if it already hits your goal.</p>
    <p class="hint">On Android or a computer, a link works too: <span class="code-line">${esc(site)}#steps=2026-11-10=12034</span></p>
    <div class="btn-row"><button class="btn accent" data-act="close-sheet">Done</button></div>`);
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act^="h-"]');
  if (!el) return;
  const d = el.dataset.d || healthDay();
  switch (el.dataset.act) {
    case 'h-rules': rulesSheet(el.dataset.first === '1'); break;
    case 'h-setup': if (state.health.profile) rulesSheet(true); else profileSheet(true); break;
    case 'h-connect': connectSheet(); break;
    case 'h-link': linkSheet(); break;
    case 'h-newday': {
      link.woke = today(); LK.saveLink(link); catchUp(); render();
      toast(`${C.parseDate(today()).toLocaleDateString('en-IN', { weekday: 'long' })} started`, { label: 'Undo', run: () => { delete link.woke; LK.saveLink(link); catchUp(); render(); } });
      break;
    }
    case 'h-shift': { const n = C.addDays(healthDay(), Number(el.dataset.n)); ui.hday = n >= lifeToday() ? null : n; render(); break; }
    case 'h-day': openHealthDay(d); break;
    case 'h-paste': pasteSteps(d); break;
    case 'h-steps': stepsSheet(d); break;
    case 'h-injury': {
      const h = state.health, on = !h.days[d]?.injury, r0 = h.days[d]?.rules || H.rulesFor(h, d), goal = kcal(Math.max(0, r0.calorieGoal - (r0.injuryCut ?? 500)));
      const when = d === lifeToday() ? 'today' : `on ${fmtDay(d)}`;
      const set = (pay) => {
        const rec = dayRec(d); delete rec.injuryPay;
        if (on) { rec.injury = true; delete rec.skip; if (pay) rec.injuryPay = true; } else delete rec.injury;
        healthCommit(on ? `${fmtDay(d)}: injury day${pay && d >= lifeToday() ? `, ${rs(r0.reward)} when it ends` : ''}` : `${fmtDay(d)} counts again`);
      };
      if (!on) { ask(`Not injured ${when}?`, 'Its steps and food count again, with the usual calorie goal.', 'Count it').then((yes) => { if (yes) set(); }); break; }
      const about = `Steps don't count, you can't be fined, and your calorie goal drops to ${goal}. You can still log strength training.`;
      if (!h.enabled || d < h.startDate) { ask(`Injured ${when}?`, about, 'Injury day').then((yes) => { if (yes) set(); }); break; }
      const sh = openSheet(`Injured ${when}?`, `<p class="lead">${about}</p><p class="ask-line">Add ${rs(r0.reward)} for this day?</p>
        <div class="btn-row"><button class="btn" data-pay="0">No money</button><button class="btn accent" data-pay="1">Yes, add ${rs(r0.reward)}</button></div>`);
      sh.addEventListener('click', (e) => { const b = e.target.closest('[data-pay]'); if (b) { closeSheet(true); set(b.dataset.pay === '1'); } });
      break;
    }
    case 'h-injury-pay': {
      const yes = el.dataset.id === 'yes', rec = dayRec(d); if (!rec.injury || !!rec.injuryPay === yes) break;
      if (yes) rec.injuryPay = true; else delete rec.injuryPay;
      const amt = rs((rec.rules || H.rulesFor(state.health, d)).reward);
      healthCommit(d >= lifeToday() ? (yes ? `${amt} will be added when the day ends` : `No money for ${d === lifeToday() ? 'today' : fmtDay(d)}`) : `${fmtDay(d)} updated`);
      break;
    }
    case 'h-skip': {
      const on = !state.health.days[d]?.skip;
      ask(on ? `Skip ${fmtDay(d)}?` : `Count ${fmtDay(d)} again?`,
        on ? 'No steps or food rules count for this day: no reward and no fine. Any money it already settled comes back out of your ledger.' : 'Its steps and food count again, and it settles into your ledger like any other day.',
        on ? 'Skip day' : 'Count it', on).then((yes) => {
        if (!yes) return;
        const rec = dayRec(d); if (on) { rec.skip = true; delete rec.injury; delete rec.injuryPay; } else delete rec.skip;
        healthCommit(on ? `${fmtDay(d)} skipped` : `${fmtDay(d)} counts again`);
      });
      break;
    }
    case 'h-meal': { const m = state.health.days[d]?.meals.find((x) => x.id === el.dataset.id); const fd = m?.ref && anyFood(m.ref); if (fd) amountSheet(fd, { day: d, existing: m }); else if (m) foodSheet(d, m); break; }
  }
});

// ================================================================ food: targets, picker, scanning
// Body & goal works out calories and macros (nutrition.js). The food picker searches the built-in list
// (foods.js) and your own foods, meals, barcodes and label photos. Every logged item keeps its calories,
// so the ₹1,000 overeating rule keeps working on the day's total.
const TG = () => N.targets(state.health.profile);
const myFoods = () => state.health.foods;
const g1 = (x) => (x == null ? '—' : Math.round(x * 10) / 10);
const dietSel = () => { const d = state.health.diet; return Array.isArray(d) && d.length ? d : ['veg', 'egg', 'nonveg']; };
const byDiet = (foods) => foods.filter((f) => F.dietOk(f, dietSel()));
const DIET_NAME = { veg: 'Vegetarian', egg: 'Contains egg', nonveg: 'Non-vegetarian' };
const dietMark = (d) => (d ? `<i class="dm dm-${d}" title="${DIET_NAME[d]}" aria-label="${DIET_NAME[d]}"></i>` : '');
const recipeFood = (r) => {
  const t = N.totals(r.items); const k = Math.max(1, Number(r.servings) || 1);
  const n = {}; for (const [key] of N.NUTRIENTS) n[key] = key === 'kcal' || key === 'na' ? Math.round(t[key] / k) : Math.round((t[key] / k) * 10) / 10;
  const grams = r.items.reduce((s, i) => s + (Number(i.g) || 0), 0);
  // a meal is as non-veg as its most non-veg ingredient
  const ds = r.items.map((i) => (i.ref ? anyFood(i.ref)?.diet : null)).filter(Boolean);
  const diet = ds.includes('nonveg') ? 'nonveg' : ds.includes('egg') ? 'egg' : ds.length ? 'veg' : null;
  return { id: `rec:${r.id}`, name: r.name, brand: '', source: 'recipe', recipeId: r.id, diet, serving: { label: '1 serving', g: grams ? Math.round(grams / k) : null }, n, count: r.items.length };
};
const anyFood = (id) => (id?.startsWith('rec:') ? (() => { const r = state.health.recipes.find((x) => `rec:${x.id}` === id); return r ? recipeFood(r) : null; })() : F.foodById(id, myFoods()));

/** Recently and most logged foods, as foods you can tap again. */
function loggedFoods() {
  const seen = new Map();
  const days = Object.keys(state.health.days).sort().reverse();
  let order = 0;
  for (const d of days) for (const m of (state.health.days[d].meals || []).slice().reverse()) {
    const key = m.ref || `quick:${m.name.toLowerCase()}|${m.kcal}`;
    const r = seen.get(key) || { key, count: 0, order: order++, m };
    r.count++; seen.set(key, r);
  }
  const toFood = (r) => (r.m.ref && anyFood(r.m.ref)) || { id: r.key, name: r.m.name, brand: '', source: 'quick', serving: { label: '1 serving', g: null }, n: { kcal: r.m.kcal, p: r.m.p ?? null, c: r.m.c ?? null, f: r.m.f ?? null, fib: r.m.fib ?? null, sug: r.m.sug ?? null, na: r.m.na ?? null } };
  const all = [...seen.values()];
  return { recent: all.sort((a, b) => a.order - b.order).slice(0, 8).map(toFood), most: all.slice().sort((a, b) => b.count - a.count).filter((r) => r.count > 1).slice(0, 8).map(toFood) };
}

function macroBars(t, tg) {
  const bar = (label, v, goal, cls) => `<div class="mac ${cls}"><span>${label}</span><b class="num">${Math.round(v || 0)}<small> / ${goal} g</small></b><div class="track"><i style="width:${goal ? Math.min(100, (v / goal) * 100).toFixed(1) : 0}%"></i></div></div>`;
  return tg ? `<div class="macs">${bar('Protein', t.p, tg.protein, 'pro')}${bar('Carbs', t.c, tg.carbs, 'carb')}${bar('Fat', t.f, tg.fat, 'fat')}</div>` : '';
}

function foodCard(d, day, rules, v, limit, meals) {
  const tg = TG(), t = N.totals(meals), left = v.goal - v.kcal, on = state.health.enabled;
  const note = !on ? '' : day?.skip ? 'Skipped day, food doesn’t count' : v.cheat ? `Cheat meal logged, <span class="neg">−${rs(rules.penalty)}</span>` : v.overByCalories ? `Past the ${kcal(limit)} limit, <span class="neg">−${rs(rules.penalty)}</span>` : v.injured ? `Injury day, goal ${nf0.format(rules.injuryCut ?? 500)} kcal lower` : `${kcal(Math.max(0, limit - v.kcal))} before the ${nf0.format(limit)} limit`;
  return `<section class="card">
    <div class="head"><div class="eyebrow">${I.food}Food</div>${meals.length && tg ? `<button class="link" data-act="h-breakdown" data-d="${d}">Breakdown</button>` : ''}</div>
    <div class="kc-row"><div class="h-big">${nf0.format(Math.abs(left))}<small>kcal ${left < 0 ? 'over' : 'left'}</small></div><div class="eaten"><span class="eyebrow">Eaten</span><b class="num">${nf0.format(v.kcal)}</b></div></div>
    <div class="meter ${v.overate ? 'over' : left < 0 ? 'low' : ''}" style="--c:var(--protein)"><i style="width:${(v.goal ? Math.min(1, v.kcal / v.goal) * 100 : 0).toFixed(1)}%"></i></div>
    ${note ? `<div class="foot">${note}</div>` : ''}
    ${macroBars(t, tg)}
    ${meals.length ? `<div class="list">${meals.map((m) => `<button class="row" data-act="h-meal" data-d="${d}" data-id="${m.id}"><div class="mid"><div class="t">${esc(m.name)}${m.cheat ? '<span class="tag warn">cheat</span>' : ''}</div><div class="s">${esc([howMuch(m.amount), fmtTime(m.time)].filter(Boolean).join(', '))}</div></div><div class="amt">${kcal(m.kcal)}</div></button>`).join('')}</div>` : '<p class="hint" style="margin:16px 0 0">Nothing logged yet. Tap + to add food.</p>'}
    ${on && d >= (state.health.startDate || d) && !day?.skip ? `<div class="card-foot"><button class="sw" data-act="h-injury" data-d="${d}" role="switch" aria-checked="${!!v.injured}"><span>Injured ${d === lifeToday() ? 'today' : 'this day'}</span><span class="switch ${v.injured ? 'on' : ''}"></span></button></div>` : ''}
  </section>`;
}

function waterCard(d) {
  const adds = state.health.water[d] || [], ml = adds.reduce((s, x) => s + x, 0);
  const goal = Math.round((TG()?.water || 3) * 1000), l = (x) => (x / 1000).toFixed(x % 100 ? 2 : 1);
  return `<section class="card">
    <div class="head"><div class="eyebrow">${I.drop}Water</div>${adds.length ? `<button class="link" data-act="h-water" data-d="${d}" data-ml="undo">Undo</button>` : ''}</div>
    <div class="h-big">${l(ml)}<small>of ${l(goal)} L</small></div>
    <div class="meter" style="--c:var(--water)"><i style="width:${Math.min(100, (ml / goal) * 100).toFixed(1)}%"></i></div>
    <div class="h-btns"><button class="btn" data-act="h-water" data-d="${d}" data-ml="250">250 ml</button><button class="btn" data-act="h-water" data-d="${d}" data-ml="500">500 ml</button></div>
  </section>`;
}


// ---------------------------------------------------------------- progress: where you started, where you are, where your calories say you should be
const r2 = (x) => Math.round(x * 100) / 100;
/** Your starting weight: what you set, else your first weigh-in. */
function startWeight() {
  const h = state.health;
  if (h.startWeight?.kg > 0 && h.startWeight.date) return h.startWeight;
  const w = h.weights.slice().sort((a, b) => a.date.localeCompare(b.date))[0];
  return w ? { kg: w.kg, date: w.date, auto: true } : null;
}
function startSheet() {
  const h = state.health, t = lifeToday(); const st = startWeight();
  const sh = openSheet('Starting weight', `
    <p class="lead">Where you started. Your progress, how much you've lost and the chart all count from here.</p>
    <div class="opts" style="margin-top:6px">
      <div class="field"><label class="eyebrow" for="sw-kg">Weight</label><div class="amount-box"><input id="sw-kg" class="num" inputmode="decimal" value="${st?.kg ?? ''}"><span class="unit">kg</span></div></div>
      <div class="field"><label class="eyebrow" for="sw-date">On</label><input class="input num" type="date" id="sw-date" value="${st?.date ?? t}" max="${t}" style="margin-top:8px"></div>
    </div>
    <div class="btn-row stick">${h.startWeight ? '<button class="btn fit" data-sw-reset>Use first weigh-in</button>' : ''}<button class="btn accent" data-sw-save>Save</button></div>`);
  sh.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-sw-reset]')) { delete h.startWeight; closeSheet(); commit('Starting weight is your first weigh-in'); return; }
    if (!ev.target.closest('[data-sw-save]')) return;
    const kg = Number(($('#sw-kg', sh).value || '').replace(',', '.')), date = $('#sw-date', sh).value;
    if (!(kg >= 25 && kg <= 300)) return warn('Enter your starting weight in kg');
    if (!date || date > t) return warn('Pick a date up to today');
    h.startWeight = { kg, date };
    closeSheet(); commit(`Starting weight: ${kg} kg`);
  });
}

function progressCard() {
  const h = state.health, t = lifeToday();
  const st = startWeight();
  const head = `<div class="head"><div class="eyebrow">${I.scale}Weight</div>${h.weights.length ? '<button class="link" data-act="h-weights">All weigh-ins</button>' : ''}</div>`;
  const log = `<div class="h-btns"><input class="input num" id="h-wkg" aria-label="Today’s weight in kg" inputmode="decimal" placeholder="Today’s weight, kg"><button class="btn accent fit" data-act="h-weigh">Log</button></div>`;
  if (!st) return `<section class="card">${head}<p class="muted">Log your weight to see your progress. Mornings give the steadiest numbers.</p>${log}</section>`;
  const trend = N.weightTrend(h.weights.slice().sort((a, b) => a.date.localeCompare(b.date)), t);
  const ws = h.weights.filter((w) => w.date >= st.date).sort((a, b) => a.date.localeCompare(b.date));
  const now = ws.length ? ws.at(-1).kg : st.kg;
  const lost = r1(st.kg - now);
  const goal = goalKg();
  const gaining = goal != null && goal > st.kg;
  const good = gaining ? lost < 0 : lost > 0;
  const span = goal != null ? st.kg - goal : 0;
  const pct = goal != null && Math.abs(span) > 0.05 ? Math.max(0, Math.min(1, (st.kg - now) / span)) : null;
  const toGo = goal != null ? r1(Math.abs(now - goal)) : null;
  const actual = [{ date: st.date, kg: st.kg }, ...ws.filter((w) => w.date > st.date)];
  const exp = N.expectedWeights(h.days, st.kg, st.date, t);
  const counted = exp.at(-1)?.counted || 0;
  const expNow = counted ? exp.at(-1).kg : null;
  const diff = expNow != null ? r1(now - expNow) : null;
  const read = expNow == null ? ''
    : Math.abs(diff) < 0.3 ? `On track: your calories say ${r1(expNow)} kg, and you weigh ${now} kg.`
    : diff > 0 ? `You weigh ${diff} kg more than your calories say (${r1(expNow)} kg). Water and salt move the scale, so go by the trend.`
    : `You weigh ${Math.abs(diff)} kg less than your calories say (${r1(expNow)} kg).`;
  return `<section class="card">${head}
    <div class="pg-stats">
      <button data-act="h-start"><span>Started</span><b class="num">${st.kg}<small> kg</small></b><i>${esc(fmtDay(st.date))}</i></button>
      <div><span>Now</span><b class="num">${now}<small> kg</small></b><i>${ws.length ? esc(fmtDay(ws.at(-1).date)) : 'no weigh-in yet'}</i></div>
      <div><span>${lost >= 0 ? 'Lost' : 'Gained'}</span><b class="num ${good ? 'pos' : ''}">${Math.abs(lost)}<small> kg</small></b><i>${goal != null ? `${toGo} kg to go` : '&nbsp;'}</i></div>
    </div>
    ${pct != null ? `<div class="pg-bar"><div class="meter"><i style="width:${(pct * 100).toFixed(1)}%"></i></div><div class="pg-ends"><span>${st.kg} kg</span><span>${Math.round(pct * 100)}% there</span><span>Goal ${goal} kg</span></div></div>` : ''}
    ${read || trend != null ? `<p class="pg-read">${[trend != null ? `10-day average ${trend} kg.` : '', read].filter(Boolean).join(' ')}</p>` : ''}
    ${log}
  </section>`;
}

/** Calories in & out: what you ate and the total you burned (e.g. WHOOP), day by day, and what they add up to. */
function energyCard() {
  const h = state.health, t = lifeToday();
  const wk = N.energySummary(h.days, C.addDays(t, -7), C.addDays(t, -1));
  const goal = goalKg();
  const nowKg = latestWeight();
  const dGoal = goal != null && wk.n ? N.daysToGoal(nowKg, goal, wk.avgNet) : null;
  const ds = []; for (let i = 0; i < 7; i++) ds.push(C.addDays(t, -i));
  const row = (d) => {
    const day = h.days[d]; const e = N.eatenOf(day), b = N.burnedOf(day); const n = e != null && b != null ? b - e : null;
    return `<button class="row" data-act="h-energy" data-d="${d}"><div class="mid"><div class="t">${esc(fmtDay(d))}</div>
      <div class="s">${[e != null && `${nf0.format(e)} eaten`, b != null && `${nf0.format(b)} burned`].filter(Boolean).join(', ') || 'Nothing added yet'}</div></div>
      <div class="amt ${n > 0 ? 'in' : ''}">${n == null ? '<span class="link">Add</span>' : `${n > 0 ? '−' : '+'}${nf0.format(Math.abs(n))}`}</div></button>`;
  };
  const head = `<div class="head"><div class="eyebrow">${I.bolt}Calories in & out</div><button class="link" data-act="h-energy" data-d="${C.addDays(t, -7)}">Older day</button></div>`;
  const top = wk.n ? `<div class="kc-row"><div><div class="eyebrow">${wk.avgNet >= 0 ? 'Losing about' : 'Gaining about'}</div><div class="h-big num">${Math.abs(wk.kgPerWeek)}<small>kg a week</small></div></div><div class="eaten"><span class="eyebrow">Avg ${wk.avgNet >= 0 ? 'deficit' : 'surplus'}</span><b class="num">${nf0.format(Math.abs(wk.avgNet))}</b></div></div>
      <p class="pg-read">Your last ${wk.n} day${wk.n === 1 ? '' : 's'}: ${nf0.format(wk.avgEaten)} eaten and ${nf0.format(wk.avgBurned)} burned a day.${dGoal ? ` At this rate you reach ${goal} kg in about ${dGoal < 14 ? `${dGoal} days` : `${Math.round(dGoal / 7)} weeks`}, around ${esc(fmtDay(C.addDays(t, dGoal)))}.` : goal != null && Math.abs(nowKg - goal) >= 0.05 ? ` At this rate you won't reach ${goal} kg.` : ''}</p>`
    : `<p class="muted">Add what you ate and the total you burned each day (the number WHOOP shows) to see your real weekly pace.</p>`;
  return `<section class="card">${head}${top}<div class="list">${ds.map(row).join('')}</div></section>`;
}
function energySheet(d0) {
  const h = state.health, t = lifeToday(); let d = d0 && d0 <= t ? d0 : t;
  const body = () => {
    const day = h.days[d]; const logged = H.caloriesOf(day);
    return `<div class="field"><label class="eyebrow" for="en-d">Day</label><input class="input num" type="date" id="en-d" value="${d}" max="${t}" style="margin-top:8px"></div>
    <div class="field"><label class="eyebrow" for="en-in">Calories eaten</label><div class="amount-box"><input id="en-in" class="num" inputmode="numeric" value="${day?.eatenKcal ?? ''}" placeholder="${logged || '0'}"><span class="unit">kcal</span></div>
      <p class="hint">${logged ? `Your food log says ${nf0.format(logged)} kcal. Leave this empty to use it, or type a different total.` : 'Nothing logged in Diet & food for this day. Type what you ate.'}</p></div>
    <div class="field"><label class="eyebrow" for="en-out">Calories burned, total</label><div class="amount-box"><input id="en-out" class="num" inputmode="numeric" value="${day?.burn?.total ?? ''}" placeholder="0"><span class="unit">kcal</span></div>
      <p class="hint">The day's total from WHOOP, resting burn included. With an Apple Watch, add Active and Resting Energy together.</p></div>
    <div id="en-res"></div>
    <div class="btn-row stick">${day?.eatenKcal || day?.burn?.total ? '<button class="btn danger fit" data-en-clear>Clear</button>' : ''}<button class="btn accent" data-en-save>Save</button></div>`;
  };
  const sh = openSheet('Calories in & out', body());
  const el = $('.sheet-body', sh);
  const num = (id) => { const v = ($(id, sh)?.value || '').replace(/,/g, '').trim(); return v === '' ? null : Number(v); };
  const show = () => {
    const logged = H.caloriesOf(h.days[d]); const e = num('#en-in') ?? (logged || null), b = num('#en-out');
    const out = $('#en-res', sh); if (!out) return;
    if (e == null || b == null || !(b > 0) || !(e >= 0)) { out.innerHTML = ''; return; }
    const n = b - e;
    out.innerHTML = `<div class="plan-out"><div class="eyebrow">${n >= 0 ? 'Deficit' : 'Surplus'}</div><div class="h-big num">${nf0.format(Math.abs(n))}<small>kcal</small></div><div class="plan-sun">About <b class="num">${Math.abs(r2(n / 7700))} kg</b> ${n >= 0 ? 'lost' : 'gained'} on this day</div></div>`;
  };
  show();
  sh.addEventListener('input', (ev) => { if (ev.target.id !== 'en-d') show(); });
  sh.addEventListener('change', (ev) => { if (ev.target.id === 'en-d' && ev.target.value) { d = ev.target.value > t ? t : ev.target.value; setHTML(el, body()); show(); } });
  sh.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-en-clear]')) {
      const rec = h.days[d]; if (rec) { delete rec.eatenKcal; if (rec.burn) delete rec.burn.total; }
      closeSheet(); syncPlanGoal(); commit(`${fmtDay(d)} cleared`); return;
    }
    if (!ev.target.closest('[data-en-save]')) return;
    const e = num('#en-in'), b = num('#en-out');
    if (e != null && !(e >= 0 && e <= 15000)) return warn('Calories eaten should be 0 to 15,000');
    if (b != null && !(b >= 500 && b <= 15000)) return warn('Calories burned should be 500 to 15,000');
    if (e == null && b == null) return warn('Enter calories eaten, burned, or both');
    const rec = dayRec(d);
    if (e != null && e > 0) rec.eatenKcal = Math.round(e); else delete rec.eatenKcal;
    if (b != null) rec.burn = { ...(rec.burn || {}), total: Math.round(b) };
    closeSheet(); syncPlanGoal();
    const n = N.netOf(rec);
    commit(n != null ? `${fmtDay(d)}: ${n >= 0 ? '−' : '+'}${nf0.format(Math.abs(n))} kcal, about ${Math.abs(r2(n / 7700))} kg` : `${fmtDay(d)} saved`);
  });
}

// ---------------------------------------------------------------- goal forecast on Today: your target, your goal weight, when you get there
/** The weight you're aiming for: the weight plan's target, else the one set on Today. */
const goalKg = () => { const h = state.health; return h.plan?.targetKg > 0 ? h.plan.targetKg : h.goalKg > 0 ? h.goalKg : link?.goals?.goalKg || null; };
/** How fast you want to get there, in kg a week: what you set here, else your weight plan's date, else your dashboard's pace. */
function targetPace() {
  const h = state.health, pl = h.plan;
  if (h.paceKg > 0) return { kg: h.paceKg, from: 'set' };
  if (pl && pl.mode !== 'eta' && pl.targetDate > pl.startDate && pl.targetKg > 0) return { kg: r2((Math.abs(pl.startKg - pl.targetKg) / daySpan(pl.startDate, pl.targetDate)) * 7), from: 'plan', start: pl };
  return link?.goals?.paceKg ? { kg: link.goals.paceKg, from: 'dashboard' } : null;
}
/** What you burn on a usual day: your WHOOP average, else the weight plan's burn, else the Body & goal estimate. */
function usualBurn() {
  const h = state.health; const a = N.recentTotalBurn(h.days, lifeToday());
  if (a) return { kcal: a.kcal, src: `your WHOOP average over ${a.n} day${a.n === 1 ? '' : 's'}`, own: true };
  if (link?.burn) return { kcal: link.burn.kcal, src: `your WHOOP average over ${link.burn.n} day${link.burn.n === 1 ? '' : 's'}`, own: true };
  const r = planNow(); if (r?.ok && r.burn) return { kcal: Math.round(r.burn), src: 'an estimate from your weight plan' };
  const tg = TG(); if (tg?.maintenance) return { kcal: Math.round(tg.maintenance), src: 'an estimate from your body & goal' };
  return null;
}
const nowWeight = () => { const h = state.health; return h.weights.length ? latestWeight() : startWeight()?.kg || h.profile?.weightKg || null; };
const daySpan = (a, b) => Math.round((C.parseDate(b) - C.parseDate(a)) / 864e5);
const inTime = (days) => (days < 14 ? `${days} day${days === 1 ? '' : 's'}` : `${Math.round(days / 7)} weeks`);
const shortDate = (d) => C.parseDate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(d.slice(0, 4) === lifeToday().slice(0, 4) ? {} : { year: 'numeric' }) });
const aWeek = (net) => { const k = Math.abs(Math.round((net * 7 / 7700) * 100) / 100); return k ? `${net > 0 ? '−' : '+'}${k} kg a week` : 'No change'; };
const perWeek = (net) => { const k = Math.abs(Math.round((net * 7 / 7700) * 100) / 100); return net > 0 ? `−${k} kg a week` : net < 0 ? `+${k} kg a week` : 'no change'; };

let graph = null; // the lines on screen, so a finger on the graph can read a day off them
function forecastCard() {
  const h = state.health, t = lifeToday(); graph = null;
  const target = h.calorieGoal, goal = goalKg(), st = startWeight(), B = usualBurn(), nowKg = nowWeight();
  const cells = `<div class="fc-top">
    <button class="fc-cell" data-act="h-goal"><span>Daily target</span><b class="num">${nf0.format(target)}<small> kcal</small></b></button>
    <button class="fc-cell" data-act="h-goal"><span>Goal weight</span><b class="num">${goal != null ? `${goal}<small> kg</small>` : '<em>Set</em>'}</b></button>
    <button class="fc-cell" data-act="h-energy" data-d="${t}"><span>You burn</span><b class="num">${B ? `${nf0.format(B.kcal)}<small> kcal</small>` : '<em>Add</em>'}</b></button></div>`;
  const wrap = (inner, side = '') => `<section class="card"><div class="head"><div class="eyebrow">${I.scale}Goal forecast</div>${side}</div>${cells}${inner}<div class="h-btns"><button class="btn" data-act="h-energy" data-d="${t}">Add calories burned</button></div></section>`;
  if (goal == null || !nowKg) return wrap(`<p class="pg-read">Set your goal weight${nowKg ? '' : ' and your weight now'} to see your graph.</p>`);
  if (Math.abs(nowKg - goal) < 0.05) return wrap(`<p class="pg-read">You're at ${goal} kg.${B ? ` Eat about what you burn, ${nf0.format(B.kcal)} kcal, to stay there.` : ''}</p>`);

  const sDate = st?.date && st.date <= t ? st.date : t, sKg = st?.kg ?? nowKg, far = C.addDays(t, 365), losing = goal < sKg;
  const run = (date, kg, net) => { const l = N.projectLine(date, kg, net, goal, daySpan(date, far)); return { pts: l.pts, net, date: l.days != null ? C.addDays(date, l.days) : null }; };
  const app = B ? run(sDate, sKg, B.kcal - target) : null; // eat your daily target every day
  const tp = targetPace(), mine = tp ? run(tp.start?.startDate || sDate, tp.start?.startKg || sKg, (losing ? 1 : -1) * tp.kg * 1100) : null; // 1 kg a week is 1,100 kcal a day
  const pace = B && N.recentPace(h.days, t, B.kcal), you = pace ? run(t, nowKg, pace.avgNet) : null;
  const actual = h.weights.filter((w) => w.date >= sDate).sort((x, y) => x.date.localeCompare(y.date));
  if (st && !actual.some((w) => w.date === st.date)) actual.unshift({ date: st.date, kg: st.kg });
  const ends = [C.addDays(t, 30), app?.date, mine?.date, you?.date].filter((d) => d && d <= far).sort(), near = !ui.graphAll;
  const from = sDate, to = near ? [C.addDays(t, 14), C.addDays(sDate, 28)].sort()[1] : ends.at(-1);
  graph = { app: app?.pts, mine: mine?.pts, actual, you: you?.pts, from, to, today: t };
  const svg = WC.targetChartSvg({ app: app?.pts, target: mine?.pts, actual, ahead: you?.pts, goalKg: near ? null : goal, today: t, from, to });

  const col = (cls, label, kg, date, rate) => `<div class="tg-col"><span class="tg-l"><i class="lk ${cls}"></i>${label}</span><b class="num"><span data-tg="${cls}">${kg != null ? kg.toFixed(1) : '—'}</span><small> kg</small></b><span>${date}</span><span>${rate}</span></div>`;
  const by = (l) => (l.date ? `by ${esc(shortDate(l.date))}` : 'won’t get there');
  const cols = `<p class="tg-when"><b data-tg="when">Today</b>, with the date each one reaches ${goal} kg</p><div class="tg">
    ${col('app', 'App plan', WC.kgOn(app?.pts, t), app ? by(app) : 'Add what you burn', app ? aWeek(app.net) : '')}
    ${col('mine', 'My target', WC.kgOn(mine?.pts, t), mine ? by(mine) : '<button class="link" data-act="h-goal">Set your pace</button>', mine ? aWeek(mine.net) : '')}
    ${col('real', 'Actual', nowKg, you ? by(you) : 'Log food for a date', you ? aWeek(you.net) : '')}</div>`;
  const than = (line, what) => { const kg = WC.kgOn(line?.pts, t); if (kg == null) return ''; const d = r1(nowKg - kg); return Math.abs(d) < 0.2 ? `right on ${what}` : `${Math.abs(d)} kg ${(d < 0) === losing ? 'ahead of' : 'behind'} ${what}`; };
  const read = [than(mine, 'your target'), than(app, 'the app’s plan')].filter(Boolean).join(' and ');
  return wrap(`${cols}<div class="pchart-wrap">${svg}</div>
    ${read ? `<p class="pg-read">You’re ${read}.</p>` : ''}
    <p class="hint">${you ? 'The dotted line is where your last 7 days are taking you. ' : ''}${B ? `“You burn” is ${B.src}.` : ''}</p>`,
  `<div class="seg mini" role="group" aria-label="How much of the graph to show">${[['', 'So far'], ['all', 'To goal']].map(([v, l]) => `<button class="${!!ui.graphAll === !!v ? 'on' : ''}" aria-pressed="${!!ui.graphAll === !!v}" data-act="h-graph" data-id="${v}">${l}</button>`).join('')}</div>`);
}

/** Slide a finger along the graph: the three weights above it follow, and go back to today when you let go. */
function readGraph(ev) {
  const svg = ev && ev.type !== 'pointerup' && ev.type !== 'pointercancel' ? ev.target.closest?.('.tchart') : null;
  if (!graph || (!svg && !graph.on)) return;
  const g = graph, card = svg?.closest('.card') || $('.tchart')?.closest('.card'); if (!card) return;
  let d = g.today;
  if (svg) { const b = svg.getBoundingClientRect(), P = WC.PLOT, x = ((ev.clientX - b.left) / b.width) * P.w; d = C.addDays(g.from, Math.round(Math.max(0, Math.min(1, (x - P.left) / (P.w - P.left - P.right))) * daySpan(g.from, g.to))); }
  g.on = !!svg;
  const cur = $('.tcur', card), n = daySpan(g.from, g.to) || 1, at = WC.PLOT.left + (daySpan(g.from, d) / n) * (WC.PLOT.w - WC.PLOT.left - WC.PLOT.right);
  cur.style.display = svg ? 'block' : ''; cur.setAttribute('x1', at); cur.setAttribute('x2', at);
  const put = (k, v) => { const el = $(`[data-tg="${k}"]`, card), s = typeof v === 'string' ? v : v == null ? '—' : v.toFixed(1); if (el && el.textContent !== s) el.textContent = s; };
  put('when', d === g.today ? 'Today' : fmtDay(d)); put('app', WC.kgOn(g.app, d)); put('mine', WC.kgOn(g.mine, d));
  put('real', d > g.today ? WC.kgOn(g.you, d) : d === g.today ? nowWeight() : WC.kgOn(g.actual, d));
}
for (const e of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) document.addEventListener(e, readGraph, { passive: true });

/** Change the daily calorie target and the goal weight, with a live forecast. */
function goalSheet() {
  const h = state.health, t = lifeToday(); const B = usualBurn(), tp = targetPace(); const knowNow = !!nowWeight();
  const box = (id, label, value, unit, hint, mode = 'numeric') => `<div class="field"><label class="eyebrow" for="${id}">${label}</label><div class="amount-box"><input id="${id}" class="num" inputmode="${mode}" value="${value ?? ''}"><span class="unit">${unit}</span></div>${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
  const sh = openSheet('Target & goal', `
    ${box('gs-kcal', 'Daily calorie target', h.calorieGoal, 'kcal', h.plan?.apply ? 'Your weight plan sets this now. Changing it here unlinks the plan.' : `Also the limit for the overeating rule (+${nf0.format(h.overMargin)} kcal).`)}
    ${box('gs-kg', 'Goal weight', goalKg(), 'kg', '', 'decimal')}
    ${box('gs-pace', 'My target pace', tp?.kg, 'kg a week', tp?.from === 'dashboard' ? 'From your dashboard. Type another number to use that here.' : tp?.from === 'plan' ? 'From the date in your weight plan.' : 'The blue line on your graph.', 'decimal')}
    ${knowNow ? '' : box('gs-now', 'Your weight now', '', 'kg', 'Saved as your starting weight for today.', 'decimal')}
    <div id="gs-res"></div>
    <div class="btn-row stick"><button class="btn accent" data-gs-save>Save</button></div>`);
  const num = (id) => { const v = ($(id, sh)?.value || '').replace(/,/g, '').replace(/(\d)\.(?=.*\.)/g, '$1').trim(); return v === '' ? null : Number(v); };
  const show = () => {
    const out = $('#gs-res', sh); if (!out) return;
    const k = num('#gs-kcal'), g = num('#gs-kg'), now = knowNow ? nowWeight() : num('#gs-now');
    if (!B) { out.innerHTML = '<p class="faint" style="margin:14px 2px 0;font-size:13px">Add the calories you burn (Calories burned) to see a date.</p>'; return; }
    if (!(k >= 800) || !(g > 0) || !(now > 0)) { out.innerHTML = ''; return; }
    const net = B.kcal - k, d = N.daysToGoal(now, g, net);
    out.innerHTML = `<div class="plan-out">${d != null ? `<div class="eyebrow">You'd reach ${g} kg in about</div><div class="h-big num">${d < 14 ? d : Math.round(d / 7)}<small>${d < 14 ? (d === 1 ? 'day' : 'days') : 'weeks'}</small></div><div class="plan-sun">Around <b>${esc(fmtDay(C.addDays(t, d)))}</b>, ${perWeek(net)}</div>`
      : Math.abs(now - g) < 0.05 ? `<div class="plan-sun">You're already at ${g} kg.</div>` : `<div class="eyebrow">At ${nf0.format(k)} kcal</div><div class="plan-sun">You won't reach ${g} kg: you'd ${net > 0 ? 'lose' : net < 0 ? 'gain' : 'stay the same'}${net ? ` (${perWeek(net)})` : ''}.</div>`}
      <p class="faint plan-how">You burn ${nf0.format(B.kcal)} a day (${B.src}), so ${nf0.format(k)} is a ${net >= 0 ? 'deficit' : 'surplus'} of ${nf0.format(Math.abs(net))}.</p>
      ${TG() && k < TG().bmr ? `<div class="notes"><div class="note warn"><b>Below your resting burn</b><span>${nf0.format(TG().bmr)} kcal is what your body uses at rest. Going under it for long isn't safe.</span></div></div>` : ''}</div>`;
  };
  show();
  sh.addEventListener('input', show);
  sh.addEventListener('click', (ev) => {
    if (!ev.target.closest('[data-gs-save]')) return;
    const k = num('#gs-kcal'), g = num('#gs-kg'), now = knowNow ? null : num('#gs-now');
    if (!(k >= 800 && k <= 6000)) return warn('Daily target should be 800 to 6,000 kcal');
    if (g != null && !(g >= 25 && g <= 300)) return warn('Goal weight should be 25 to 300 kg');
    if (h.plan && g == null) return warn('Enter your goal weight');
    if (now != null && !(now >= 25 && now <= 300)) return warn('Your weight should be 25 to 300 kg');
    const typed = ($('#gs-pace', sh).value || '').replace(',', '.').trim(), pace = typed ? Number(typed) : null;
    if (typed && !(pace >= 0.05 && pace <= 3)) return warn('Your pace should be 0.05 to 3 kg a week');
    if (pace == null) delete h.paceKg; else if (pace !== tp?.kg) h.paceKg = pace;
    const kChanged = Math.round(k) !== h.calorieGoal;
    let unlinked = false;
    if (kChanged) {
      if (h.plan?.apply) { h.plan.apply = false; unlinked = true; }
      h.planSunday = null; h.calorieGoal = Math.round(k); h.autoGoal = TG() ? h.calorieGoal === TG().target : false;
      if (h.days[t]) delete h.days[t].rules; // today isn't settled yet, so it follows the new target
    }
    if (h.plan) h.plan.targetKg = g; else if (g != null) h.goalKg = g; else delete h.goalKg;
    if (now != null) h.startWeight = { kg: now, date: t };
    if (!kChanged) syncPlanGoal();
    closeSheet();
    healthCommit(unlinked ? `Target ${kcal(h.calorieGoal)}. The weight plan no longer sets it` : `Target ${kcal(h.calorieGoal)}${g != null ? `, goal ${g} kg` : ''}`);
  });
}

// ---------------------------------------------------------------- edit past weigh-ins
/** After a weigh-in is changed or deleted: the latest weigh-in becomes the profile weight, and targets follow, like logging one. */
function weightsChanged(msg) {
  const h = state.health, t = lifeToday();
  const last = h.weights.slice().sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  if (last && h.profile) { h.profile.weightKg = last.kg; const tg = TG(); if (h.autoGoal !== false && tg) { h.calorieGoal = tg.target; if (h.days[t]) delete h.days[t].rules; } }
  if (syncPlanGoal() && h.days[t]) delete h.days[t].rules;
  healthCommit(msg);
}
/** Every weigh-in, newest first. Tap one to change its kg or date, or delete it. */
function weightsSheet() {
  const rows = () => {
    const w = state.health.weights.slice().sort((a, b) => b.date.localeCompare(a.date));
    if (!w.length) return '<p class="lead">No weigh-ins yet.</p>';
    return w.map((x, i) => {
      const prev = w[i + 1]; const dl = prev ? Math.round((x.kg - prev.kg) * 10) / 10 : null;
      return `<button class="line-item" data-wedit="${esc(x.date)}"><div class="grow"><div class="t">${esc(fmtDay(x.date))}</div>${dl ? `<div class="s">${Math.abs(dl)} kg ${dl > 0 ? 'up' : 'down'}</div>` : ''}</div><b class="num">${x.kg} kg</b></button>`;
    }).join('');
  };
  const sh = openSheet('Weigh-ins', `<div class="card lines" id="w-list">${rows()}</div>`);
  const redraw = () => { const el = $('#w-list', sh); if (el) el.innerHTML = rows(); };
  sh.addEventListener('click', (ev) => { const b = ev.target.closest('[data-wedit]'); if (b) weightEditSheet(b.dataset.wedit, redraw); });
}
function weightEditSheet(date, onDone) {
  const h = state.health, t = lifeToday();
  const entry = h.weights.find((x) => x.date === date); if (!entry) return;
  const sh = openSheet('Edit weigh-in', `
    <div class="field"><label class="eyebrow" for="we-kg">Weight</label><div class="amount-box"><input id="we-kg" class="num" inputmode="decimal" value="${entry.kg}"><span class="unit">kg</span></div></div>
    <div class="field"><label class="eyebrow" for="we-date">Date</label><input class="input num" type="date" id="we-date" value="${esc(entry.date)}" max="${t}"></div>
    <div class="btn-row stick"><button class="btn danger fit" data-we-del>Delete</button><button class="btn accent" data-we-save>Save</button></div>`);
  sh.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-we-del]')) {
      const i = h.weights.indexOf(entry); if (i < 0) return;
      const copy = { ...entry };
      h.weights.splice(i, 1); closeSheet(); weightsChanged(`${copy.kg} kg deleted`);
      toast(`${copy.kg} kg deleted`, { label: 'Undo', run: () => { if (!h.weights.some((x) => x.date === copy.date)) h.weights.push(copy); weightsChanged('Weigh-in restored'); onDone?.(); } });
      onDone?.(); return;
    }
    if (!ev.target.closest('[data-we-save]')) return;
    const kg = Number(($('#we-kg', sh).value || '').replace(',', '.')), nd = $('#we-date', sh).value;
    if (!(kg >= 25 && kg <= 300)) return warn('Enter the weight in kg, 25 to 300');
    if (!nd || nd > t) return warn('Pick a date up to today');
    if (nd !== entry.date && h.weights.some((x) => x.date === nd)) return warn('There is already a weigh-in on that day. Edit or delete that one');
    entry.kg = kg; entry.date = nd;
    closeSheet(); weightsChanged(`Weigh-in saved: ${kg} kg`); onDone?.();
  });
}

// ---------------------------------------------------------------- weight goal plan
const latestWeight = () => { const h = state.health; const w = h.weights.slice().sort((a, b) => a.date.localeCompare(b.date)).at(-1); return w ? w.kg : h.profile?.weightKg || 0; };
/** The plan as it stands today: worked out from your latest weight, so it adjusts as you weigh in. */
function planNow() {
  const h = state.health, pl = h.plan;
  if (!pl || !h.profile) return null;
  const common = { profile: h.profile, currentKg: latestWeight(), targetKg: pl.targetKg, today: lifeToday(), exerciseKcal: pl.exerciseKcal, exerciseDays: pl.exerciseDays, sundayKcal: pl.sundayKcal, restingKcal: pl.restingKcal };
  return pl.mode === 'eta' ? N.weightEta({ ...common, eatKcal: pl.eatKcal, ...totalBurnFor(pl.totalKcal) }) : N.weightPlan({ ...common, targetDate: pl.targetDate });
}
/** Total daily burn for "When will I get there?": what you typed, else the 7-day average from WHOOP, else nothing (estimate). */
function totalBurnFor(typed) {
  if (Number(typed) > 0) return { totalKcal: Number(typed), totalSource: 'typed' };
  const a = N.recentTotalBurn(state.health.days, lifeToday());
  return a ? { totalKcal: a.kcal, totalSource: `avg${a.n}` } : {};
}
/** What you've actually been eating: the average of the last 7 finished days with food logged (2 or more days). */
function recentIntake() {
  const h = state.health, t = lifeToday(), xs = [];
  for (let i = 1; i <= 7; i++) { const k = H.caloriesOf(h.days[C.addDays(t, -i)]); if (k > 0) xs.push(k); }
  return xs.length >= 2 ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
}
/** While a plan drives the goal, today's calorie goal (and the Sunday one) follow it. Returns true if anything changed. */
function syncPlanGoal() {
  const h = state.health;
  if (!h.plan?.apply) return false;
  const r = planNow();
  if (!r?.ok) return false;
  const sun = r.sunday !== r.weekday ? r.sunday : null;
  if (h.calorieGoal === r.weekday && h.autoGoal === false && h.planSunday === sun) return false;
  h.calorieGoal = r.weekday; h.autoGoal = false; h.planSunday = sun;
  if (h.days[lifeToday()]) delete h.days[lifeToday()].rules; // today isn't settled yet, so it follows the new goal
  return true;
}
/** Hand the calorie goal back to the body target. */
function releasePlanGoal() {
  const h = state.health; h.planSunday = null;
  const tg = TG(); if (tg) { h.calorieGoal = tg.target; h.autoGoal = true; }
}

const burnLine = (r) => r.totalBurn ? `You burn about ${nf0.format(r.burn)} a day in total, resting included (${r.burnSource === 'typed' ? 'the number you entered' : `your average over the last ${r.burnSource.slice(3)} day${r.burnSource === 'avg1' ? '' : 's'} with a total from WHOOP`}).` : `You burn about ${nf0.format(r.burn)} a day: ${nf0.format(r.base)} ${r.customResting ? 'resting (your number)' : 'resting and daily life'}${r.exAvg ? `, plus ${nf0.format(r.exAvg)} active` : ''}.`;
const notesHtml = (notes) => `<div class="notes">${notes.map((n) => `<div class="note ${n.warn ? 'warn' : ''}"><b>${esc(n.t)}</b><span>${esc(n.s)}</span></div>`).join('')}</div>`;

function planResultHtml(r, { targetKg, targetDate }) {
  if (!r.ok) return `<p class="faint" style="margin:14px 2px 0">${r.why === 'date' ? 'Pick a date after today.' : 'Fill in your current and target weight to see the plan.'}</p>`;
  const up = r.dir === 'gain', hold = r.dir === 'hold';
  return `<div class="plan-out">
    <div class="eyebrow">${hold ? 'To hold your weight, eat about' : 'Eat about'}</div>
    <div class="h-big num">${nf0.format(r.weekday)}<small>kcal a day</small></div>
    ${r.sundays && r.sunday !== r.weekday ? `<div class="plan-sun">${r.sundayAdjusted ? 'Sundays up to' : 'Sundays'} <b class="num">${nf0.format(r.sunday)} kcal</b>, other days <b class="num">${nf0.format(r.weekday)}</b></div>` : ''}
    ${hold ? '' : `<div class="tg-grid plan-facts">
      <div><span>${up ? 'Gain' : 'Lose'}</span><b class="num">${r.change} kg</b></div>
      <div><span>By</span><b>${esc(fmtDay(r.endDate))}</b></div>
      <div><span>Days</span><b class="num">${r.horizon}</b></div>
      <div><span>Pace</span><b class="num">${r.paceKgWeek} kg/wk</b></div>
      <div><span>You burn</span><b class="num">${nf0.format(r.burn)}</b></div>
      <div><span>${up ? 'Extra' : 'Deficit'}</span><b class="num">${nf0.format(r.dailyGap)}</b></div>
    </div>`}
    <p class="faint plan-how">${burnLine(r)}${r.sundays ? ` ${r.sundays} Sunday${r.sundays === 1 ? '' : 's'} in this plan.` : ''}</p>
    ${r.tooFast ? `<div class="notes"><div class="note warn"><b>${targetDate ? `${esc(fmtDay(targetDate))} is too soon` : 'That date is too soon'}</b><span>The safe plan reaches ${targetKg} kg on ${esc(fmtDay(r.safe.date))} instead, at ${r.safe.paceKgWeek} kg a week.</span></div></div>` : ''}
    ${notesHtml(r.notes)}
  </div>`;
}

/** "When will I get there?": the estimated date at the calories you eat and burn. */
function etaResultHtml(r, { targetKg }) {
  if (!r.ok) return `<p class="faint" style="margin:14px 2px 0">${r.why === 'eat' ? 'Enter the calories you eat on a usual day.' : 'Fill in your weight now and your target weight.'}</p>`;
  const up = r.dir === 'gain';
  let head;
  if (r.status === 'there') head = `<div class="eyebrow">You're already at ${targetKg} kg</div><div class="plan-sun">Eat about your burn, ${nf0.format(r.burn)} kcal a day, to stay there.</div>`;
  else if (r.status === 'never') head = `<div class="eyebrow">At these numbers</div><div class="plan-head">You won't reach ${targetKg} kg</div><div class="plan-sun">${r.gap === 0 ? 'Your weight would stay about the same.' : `You'd ${r.gap > 0 ? 'lose' : 'gain'} about <b class="num">${r.paceKgWeek} kg</b> a week instead.`}</div>`;
  else {
    const short = r.days < 14;
    head = `<div class="eyebrow">You'd reach ${targetKg} kg in about</div>
      <div class="h-big num">${short ? r.days : nf0.format(Math.round(r.weeks))}<small>${short ? (r.days === 1 ? 'day' : 'days') : 'weeks'}</small></div>
      <div class="plan-sun">Around <b>${esc(fmtDay(r.date))}</b>${short ? '' : `, ${nf0.format(r.days)} days`}</div>`;
  }
  return `<div class="plan-out">${head}
    ${r.status === 'there' ? '' : `<div class="tg-grid plan-facts">
      <div><span>You eat</span><b class="num">${nf0.format(r.avgIntake)}</b></div>
      <div><span>You burn</span><b class="num">${nf0.format(r.burn)}</b></div>
      <div><span>${r.gap >= 0 ? 'Deficit' : 'Extra'}</span><b class="num">${nf0.format(Math.abs(r.gap))}</b></div>
      <div><span>${up ? 'To gain' : 'To lose'}</span><b class="num">${r.change} kg</b></div>
      <div><span>Pace</span><b class="num">${r.paceKgWeek} kg/wk</b></div>
      <div><span>Weeks</span><b class="num">${r.weeks ?? '—'}</b></div>
    </div>`}
    <p class="faint plan-how">${burnLine(r)}${r.sunday !== r.weekday ? ` You eat ${nf0.format(r.weekday)} on most days and ${nf0.format(r.sunday)} on Sundays: ${nf0.format(r.avgIntake)} a day on average.` : ''} A kilo is taken as 7,700 kcal, so treat the date as a guide.</p>
    ${r.status === 'never' && r.suggest ? `<div class="notes"><div class="note"><b>To ${up ? 'gain' : 'lose'} about 0.5 kg a week</b><span>Eat about ${nf0.format(r.suggest)} kcal a day.</span></div></div>` : ''}
    ${notesHtml(r.notes)}
  </div>`;
}

function planCard() {
  const h = state.health, pl = h.plan;
  const head = (edit) => `<div class="head"><div class="eyebrow">Weight plan</div>${edit ? `<button class="link" data-act="h-plan">Edit</button>` : ''}</div>`;
  if (!pl) return `<section class="card">${head(false)}
    <p class="muted">Pick a goal weight and see how much to eat to reach it by a date, or when you’ll get there.</p>
    <button class="btn" data-act="h-plan" style="margin-top:14px">Make a plan</button></section>`;
  const r = planNow();
  const eta = pl.mode === 'eta';
  const end = eta ? (r?.ok && r.date ? r.date : null) : pl.targetDate;
  const pr = N.planProgress({ ...pl, targetDate: end || C.addDays(pl.startDate, 365) }, h.weights, lifeToday());
  const say = eta ? '' : pr.status === 'on' ? 'On track with this plan' : pr.status === 'ahead' ? `${Math.abs(pr.off)} kg ahead of this plan` : `${Math.abs(pr.off)} kg behind this plan. Today's number already makes up for it`;
  const when = eta ? (end ? `around ${esc(fmtDay(end))}` : '') : `by ${esc(fmtDay(pl.targetDate))}`;
  const result = !r ? '' : !r.ok && r.why === 'date' ? '<p class="faint" style="margin:14px 2px 0">Your target date has passed. Tap Edit to set a new one.</p>'
    : eta ? etaResultHtml(r, { targetKg: pl.targetKg }) : planResultHtml(r, { targetKg: pl.targetKg, targetDate: pl.targetDate });
  return `<section class="card">${head(true)}
    <div class="plan-line">To ${pl.targetKg} kg ${when}</div>
    ${say && !(r?.ok && r.dir === 'hold') ? `<div class="foot">${say}</div>` : ''}
    ${result}
    ${pl.apply ? '' : '<p class="hint">Your daily calorie goal isn’t linked to this plan.</p>'}
  </section>`;
}
const r1 = (x) => Math.round(x * 10) / 10;

function planSheet() {
  const h = state.health, old = h.plan, t = lifeToday();
  const avg = recentIntake();
  const whoopAvg = N.recentTotalBurn(h.days, t);
  const est = N.targets({ ...h.profile, weightKg: latestWeight() || h.profile.weightKg, activity: 'sedentary', goal: 'maintain', pace: 0 });
  const f = {
    mode: old?.mode === 'eta' ? 'eta' : 'date', cur: latestWeight(), target: old?.targetKg ?? '',
    date: old?.targetDate && old.mode !== 'eta' ? old.targetDate : C.addDays(t, 56),
    ex: old?.exerciseKcal ?? 0, exd: old?.exerciseDays ?? 7, sun: old?.sundayKcal ?? '', tot: old?.totalKcal ?? '', rest: old?.restingKcal ?? '',
    eat: old?.eatKcal ?? avg ?? h.calorieGoal, apply: old ? !!old.apply : true, applyTouched: !!old,
  };
  const field = (id, label, val, unit, mode = 'decimal', hint = '') => `<div class="field"><label class="eyebrow" for="${id}">${label}</label><div class="amount-box"><input id="${id}" class="num" inputmode="${mode}" value="${val ?? ''}"><span class="unit">${unit}</span></div>${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
  const body = () => {
    const eta = f.mode === 'eta';
    return `
    <div class="seg" role="tablist" aria-label="What to work out"><button class="${!eta ? 'on' : ''}" data-mode="date">Reach it by a date</button><button class="${eta ? 'on' : ''}" data-mode="eta">When will I get there?</button></div>
    <p class="lead" style="margin-top:14px">${eta ? 'Enter what you eat and burn. Balance estimates when you reach your target, and updates the estimate every time you weigh in.' : 'Pick where you are, where you want to be and when. The plan is worked out from today and adjusts every time you weigh in.'}</p>
    <div class="opts" style="margin-top:6px">${field('pl-cur', 'Weight now', f.cur, 'kg')}${field('pl-target', 'Target weight', f.target, 'kg')}</div>
    ${eta
      ? `${field('pl-eat', 'Calories I eat a day', f.eat, 'kcal', 'numeric', avg ? `Your last 7 days average ${nf0.format(avg)} kcal. <button class="link" data-use-avg style="font-size:12.5px;padding:6px 4px;margin:-6px -4px">Use that</button>` : 'A usual day. Log food for a few days and Balance can fill this in from what you ate.')}
         ${field('pl-tot', 'Total calories I burn a day (includes resting burn, e.g. from WHOOP)', f.tot, 'kcal', 'numeric', whoopAvg ? `Leave it empty to use your WHOOP average of ${nf0.format(whoopAvg.kcal)} kcal over the last ${whoopAvg.n} day${whoopAvg.n === 1 ? '' : 's'}. Type one to override it.` : 'The whole day, resting and active together, as WHOOP reports it. Leave it empty to work it out from the two numbers below.')}
         ${field('pl-ex', 'Active calories I burn a day', f.ex, 'kcal', 'numeric', 'Only used if you give no total above: exercise and movement, the Active Energy number on your Apple Watch, or in the Health app.')}`
      : `<div class="field"><label class="eyebrow" for="pl-date">Reach it by</label><input class="input num" type="date" id="pl-date" value="${f.date}" min="${C.addDays(t, 1)}">
           <div class="chips wrap" style="margin-top:10px">${[[4, '4 weeks'], [8, '8 weeks'], [12, '12 weeks'], [26, '6 months']].map(([w, l]) => `<button class="chip" data-wk="${w}">${l}</button>`).join('')}</div></div>
         <div class="opts">${field('pl-ex', 'Active calories per workout', f.ex, 'kcal', 'numeric', 'What a workout burns, from your Watch or the machine.')}${field('pl-exd', 'Workout days', f.exd, 'a week', 'numeric', 'Days a week, 1 to 7.')}</div>`}
    ${field('pl-rest', 'Resting calories a day', f.rest, 'kcal', 'numeric', `Optional: your Watch's Resting Energy. Balance then adds your active calories to it, like the Watch does. Leave it empty to use Balance's estimate${est ? ` of ${nf0.format(est.maintenance)} kcal for a normal day without exercise` : ''}.`)}
    ${field('pl-sun', 'Sundays I eat about', f.sun, 'kcal', 'numeric', eta ? 'Optional. Leave it empty if Sundays are like other days.' : 'Optional. Leave it empty to eat the same every day. The other days adjust so you still land on the date.')}
    <div class="check ${f.apply ? 'on' : ''}" data-pl-apply style="margin-top:18px"><span class="box">${f.apply ? I.check : ''}</span><div><div class="t">${eta ? 'Use these calories as my daily goal' : 'Use it as my daily calorie goal'}</div><div class="s">Your Today screen and the overeating rule follow it, with its own goal on Sundays.</div></div></div>
    <div id="pl-res"></div>
    <div class="btn-row stick">${old ? `<button class="btn danger fit" data-pl-remove>Remove</button>` : ''}<button class="btn accent" data-pl-save>${old ? 'Save' : eta ? 'Save estimate' : 'Make my plan'}</button></div>`;
  };
  const sh = openSheet(old ? 'Weight goal' : 'Plan my weight goal', body());
  const el = $('.sheet-body', sh);
  const num = (id) => { const v = ($(id, sh)?.value || '').replace(/,/g, '').trim(); return v === '' ? null : Number(v); };
  const pull = () => {
    f.cur = num('#pl-cur'); f.target = num('#pl-target'); f.ex = num('#pl-ex') ?? 0; f.sun = num('#pl-sun'); f.rest = num('#pl-rest'); if ($('#pl-tot', sh)) f.tot = num('#pl-tot');
    if (f.mode === 'eta') { f.eat = num('#pl-eat'); f.exd = 7; } else { f.date = $('#pl-date', sh).value; f.exd = num('#pl-exd') ?? 0; }
  };
  const compute = () => {
    const c = { profile: h.profile, currentKg: f.cur, targetKg: f.target, today: t, exerciseKcal: f.ex, exerciseDays: f.exd, sundayKcal: f.sun, restingKcal: f.rest, ...(f.mode === 'eta' ? totalBurnFor(f.tot) : {}) };
    return f.mode === 'eta' ? N.weightEta({ ...c, eatKcal: f.eat }) : N.weightPlan({ ...c, targetDate: f.date });
  };
  const show = () => { pull(); $('#pl-res', sh).innerHTML = f.mode === 'eta' ? etaResultHtml(compute(), { targetKg: f.target }) : planResultHtml(compute(), { targetKg: f.target, targetDate: f.date }); };
  const redraw = () => { setHTML(el, body()); show(); };
  show();
  sh.addEventListener('input', show);
  sh.addEventListener('click', async (ev) => {
    const md = ev.target.closest('[data-mode]');
    if (md) { pull(); f.mode = md.dataset.mode; if (!f.applyTouched) f.apply = f.mode === 'date'; return redraw(); }
    if (ev.target.closest('[data-use-avg]')) { $('#pl-eat', sh).value = avg; return show(); }
    const wk = ev.target.closest('[data-wk]');
    if (wk) { $('#pl-date', sh).value = C.addDays(t, Number(wk.dataset.wk) * 7); return show(); }
    const ap = ev.target.closest('[data-pl-apply]');
    if (ap) { f.apply = !f.apply; f.applyTouched = true; ap.classList.toggle('on', f.apply); $('.box', ap).innerHTML = f.apply ? I.check : ''; return; }
    if (ev.target.closest('[data-pl-remove]')) {
      if (await ask('Remove this plan?', 'Your weigh-ins stay. Your calorie goal goes back to the target from Body & goal.', 'Remove', true)) {
        if (h.plan?.apply) releasePlanGoal(); h.planSunday = null; h.plan = null; if (h.days[t]) delete h.days[t].rules;
        closeAllSheets(); healthCommit('Weight plan removed');
      }
      return;
    }
    if (!ev.target.closest('[data-pl-save]')) return;
    pull();
    const eta = f.mode === 'eta';
    if (!(f.cur >= 25 && f.cur <= 300)) return warn('Enter your weight now, in kg');
    if (!(f.target >= 25 && f.target <= 300)) return warn('Enter the weight you want, in kg');
    if (eta && !(f.eat >= 500 && f.eat <= 8000)) return warn('Calories a day should be 500 to 8,000');
    if (!eta && !(f.date > t)) return warn('Pick a date after today');
    if (!(f.ex >= 0 && f.ex <= 3000)) return warn('Active calories should be 0 to 3,000');
    if (!eta && f.ex > 0 && !(f.exd >= 1 && f.exd <= 7)) return warn('Workout days should be 1 to 7 a week');
    if (eta && f.tot != null && !(f.tot >= 1000 && f.tot <= 8000)) return warn('Total calories burned should be 1,000 to 8,000, or empty');
    if (f.rest != null && !(f.rest >= 800 && f.rest <= 4000)) return warn('Resting calories should be 800 to 4,000, or empty');
    if (f.sun != null && !(f.sun >= 500 && f.sun <= 6000)) return warn('Sunday calories should be 500 to 6,000, or empty');
    const r = compute(); if (!r.ok) return warn('Check the numbers');
    const wasApplied = !!h.plan?.apply;
    if (Math.abs(f.cur - latestWeight()) > 0.001) { // a new "weight now" is a weigh-in
      const ex = h.weights.find((x) => x.date === t); if (ex) ex.kg = f.cur; else h.weights.push({ date: t, kg: f.cur });
      h.profile.weightKg = f.cur;
    }
    h.plan = {
      mode: f.mode, startKg: f.cur, startDate: t, targetKg: f.target,
      targetDate: eta ? (r.date || C.addDays(t, 365)) : f.date, eatKcal: eta ? f.eat : null,
      exerciseKcal: f.ex, exerciseDays: f.exd, sundayKcal: f.sun, restingKcal: f.rest || null, totalKcal: eta ? f.tot || null : null, apply: f.apply,
    };
    if (f.apply) syncPlanGoal(); else { h.planSunday = null; if (wasApplied) releasePlanGoal(); }
    if (h.days[t]) delete h.days[t].rules;
    closeSheet();
    const msg = !eta ? (r.dir === 'hold' ? 'Plan saved. Hold your weight' : `Plan saved. Eat about ${nf0.format(r.weekday)} kcal a day`)
      : r.status === 'never' ? `Saved. At ${nf0.format(r.avgIntake)} kcal you won't reach ${f.target} kg` : r.status === 'there' ? `Saved. You're at ${f.target} kg`
      : `Saved. ${f.target} kg around ${fmtDay(r.date)}`;
    healthCommit(msg);
  });
}

// ---------------------------------------------------------------- body & goal
function profileSheet(first = false) {
  const h = state.health;
  const p = { sex: 'male', age: '', heightCm: '', weightKg: '', bodyFat: '', activity: 'light', goal: 'lose', pace: 0.5, ...(h.profile || {}) };
  const lastW = h.weights.slice().sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  if (lastW && !h.profile) p.weightKg = lastW.kg;
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(p[key]) === String(v) ? 'on' : ''}" data-pp="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const field = (id, label, val, unit, mode = 'decimal') => `<div><label class="eyebrow" for="${id}">${label}</label><div class="amount-box"><input id="${id}" class="num" inputmode="${mode}" value="${val ?? ''}"><span class="unit">${unit}</span></div></div>`;
  const result = () => {
    const tg = N.targets({ ...p, age: +p.age, heightCm: +p.heightCm, weightKg: +p.weightKg, bodyFat: +p.bodyFat || null, pace: +p.pace });
    if (!tg) return '<p class="faint" style="margin:18px 2px 0">Fill in age, height and weight to see your numbers.</p>';
    const b = N.bmi({ heightCm: +p.heightCm, weightKg: +p.weightKg }); const bl = N.bmiLabel(b, +p.age);
    return `<div class="card" style="margin-top:18px">
      <div class="kc-row"><div><div class="eyebrow">Daily target</div><div class="h-big num">${nf0.format(tg.target)}<small>kcal</small></div></div><div class="eaten"><span class="eyebrow">Maintenance</span><b class="num">${nf0.format(tg.maintenance)}</b></div></div>
      <div class="tg-grid"><div><span>Protein</span><b class="num">${tg.protein} g</b></div><div><span>Carbs</span><b class="num">${tg.carbs} g</b></div><div><span>Fat</span><b class="num">${tg.fat} g</b></div><div><span>Fibre</span><b class="num">${tg.fibre} g</b></div><div><span>Sugar max</span><b class="num">${tg.sugarMax} g</b></div><div><span>Water</span><b class="num">${tg.water} L</b></div></div>
      <div class="divider"></div>
      <div class="line-item" style="padding:0"><div class="grow"><div class="t">BMI ${b}</div><div class="s">${bl ? bl : 'Under 18 BMI is read on a growth chart for your age, so there’s no adult label.'}${+p.bodyFat ? `, ${p.bodyFat}% body fat says more than BMI.` : ''}</div></div></div>
      <div class="notes">${tg.notes.map((n) => `<div class="note ${n.warn ? 'warn' : ''}"><b>${esc(n.t)}</b><span>${esc(n.s)}</span></div>`).join('')}</div>
    </div>`;
  };
  const body = () => `
    ${first ? '<p class="lead">Tell Balance about you. It works out your calories, protein, carbs, fat and water, and your calorie target becomes the limit for the overeating rule.</p>' : ''}
    <div class="eyebrow label">Sex</div>${seg('sex', [['male', 'Male'], ['female', 'Female']])}
    <div class="opts" style="margin-top:16px">${field('pp-age', 'Age', p.age, 'years', 'numeric')}${field('pp-h', 'Height', p.heightCm, 'cm')}</div>
    <div class="opts" style="margin-top:12px">${field('pp-w', 'Weight', p.weightKg, 'kg')}${field('pp-bf', 'Body fat (optional)', p.bodyFat, '%')}</div>
    <div class="field"><div class="eyebrow label">How active</div><div class="opts one">${Object.entries(N.ACTIVITY).map(([k, a]) => `<button class="opt ${p.activity === k ? 'on' : ''}" data-pp="activity" data-v="${k}"><b>${a.label}</b><br><span>${a.sub}</span></button>`).join('')}</div></div>
    <div class="field"><div class="eyebrow label">Goal</div>${seg('goal', Object.entries(N.GOALS))}</div>
    ${p.goal !== 'maintain' ? `<div class="field"><div class="eyebrow label">Pace</div>${seg('pace', (p.goal === 'gain' ? [0.25, 0.5] : [0.25, 0.5, 0.75, 1]).map((x) => [x, `${x} kg/wk`]))}</div>` : ''}
    <div id="pp-res">${result()}</div>
    <div class="btn-row stick"><button class="btn accent" data-pp-save>${first ? 'Use these targets' : 'Save'}</button></div>`;
  const sh = openSheet(first ? 'Your body & goal' : 'Body & goal', body());
  const el = $('.sheet-body', sh);
  const pull = () => { p.age = $('#pp-age', sh).value.trim(); p.heightCm = $('#pp-h', sh).value.trim(); p.weightKg = $('#pp-w', sh).value.trim(); p.bodyFat = $('#pp-bf', sh).value.trim(); };
  sh.addEventListener('input', () => { pull(); $('#pp-res', sh).innerHTML = result(); });
  sh.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pp]');
    if (b) { pull(); p[b.dataset.pp] = b.dataset.pp === 'pace' ? Number(b.dataset.v) : b.dataset.v; if (b.dataset.pp === 'goal' && p.goal === 'gain' && p.pace > 0.5) p.pace = 0.25; setHTML(el, body()); return; }
    if (!ev.target.closest('[data-pp-save]')) return;
    pull();
    const prof = { sex: p.sex, age: Math.round(+p.age), heightCm: +p.heightCm, weightKg: +p.weightKg, bodyFat: +p.bodyFat || null, activity: p.activity, goal: p.goal, pace: +p.pace };
    if (!(prof.age >= 10 && prof.age <= 100)) return warn('Enter your age');
    if (!(prof.heightCm >= 100 && prof.heightCm <= 250)) return warn('Height in cm, like 170');
    if (!(prof.weightKg >= 25 && prof.weightKg <= 300)) return warn('Weight in kg, like 70');
    h.profile = prof;
    const t = lifeToday(); const ex = h.weights.find((w) => w.date === t);
    if (!lastW || lastW.kg !== prof.weightKg) { if (ex) ex.kg = prof.weightKg; else h.weights.push({ date: t, kg: prof.weightKg }); }
    const tg = TG();
    if (h.autoGoal !== false && tg) { h.calorieGoal = tg.target; if (h.days[t]) delete h.days[t].rules; }
    closeSheet();
    if (first) { S.save(state); render(); setTimeout(() => rulesSheet(true), 350); }
    else healthCommit(`Targets updated, ${kcal(h.calorieGoal)} a day`);
  });
}

// ---------------------------------------------------------------- picker
/** Search and pick a food. mode 'log' adds it to the day; mode 'build' hands it to a meal being made. */
const FIRST_GROUPS = ['Indian', 'Momos', 'WOW! Momo', 'Indo-Chinese', 'Vegetables', 'Fruits', 'Amul', 'Condiments', 'Pasta & grains', 'Snacks', 'Fast food', 'Dry fruits & nuts', 'Quick foods', 'Drinks', 'Basics'];
function pickFood({ day, mode = 'log', onPick } = {}) {
  let q = '', brand = null;
  const lf = loggedFoods();
  const row = (f) => `<button class="row" data-pick-food="${esc(f.id)}"><div class="mid"><div class="t">${dietMark(f.diet)}${esc(f.name)}</div><div class="s">${esc([f.brand, f.serving?.label, f.count ? `${f.count} items` : ''].filter(Boolean).join(', '))}${f.official ? ' <span class="tag ok" title="' + esc(f.official) + '">official</span>' : ''}</div></div><div class="amt">${f.n?.kcal != null ? kcal(f.n.kcal) : ''}</div></button>`;
  const dietBar = () => `<div class="diet-bar filter" role="group" aria-label="Show">${F.DIETS.map(([k, l]) => `<button class="dchip ${dietSel().includes(k) ? 'on' : ''}" data-diet="${k}" aria-pressed="${dietSel().includes(k)}"><i class="dm dm-${k}"></i>${l}</button>`).join('')}</div>`;
  const pool = new Map();
  const list = (title, foods, extra = '') => { foods = byDiet(foods); foods.forEach((f) => pool.set(f.id, f)); return foods.length ? `<div class="section-head"><h2>${title}</h2>${extra}</div><div class="list">${foods.map(row).join('')}</div>` : ''; };
  const content = () => {
    pool.clear();
    if (q || brand) {
      const res = F.searchFoods(q, [...myFoods(), ...state.health.recipes.map(recipeFood)], { brandGroup: brand, limit: 40, diets: dietSel() });
      res.forEach((f) => pool.set(f.id, f));
      return `${brand ? `<div class="chips" style="margin-top:12px"><button class="chip on" data-brand="">${esc(brand === 'Mine' ? 'Your foods' : brand)} ✕</button></div>` : ''}
        ${res.length ? `<div class="list" style="margin-top:12px">${res.map(row).join('')}</div>` : `<div class="empty"><b>${q ? `Nothing called “${esc(q)}”` : 'Nothing here'}</b>${dietSel().length < 3 ? 'Your diet filter is hiding some foods. Turn on Egg or Non-veg above to see more. ' : ''}Scan its barcode, read the label, or add it by hand.</div>`}
        <div class="h-btns"><button class="btn" data-fp="create">${I.edit} Add “${esc(q || 'a food')}” by hand</button></div>`;
    }
    const recipes = state.health.recipes.map(recipeFood);
    return `${list('Your meals', recipes, '<button class="link" data-fp="new-meal">New meal</button>')}
      ${!recipes.length && mode === 'log' ? '<div class="section-head"><h2>Your meals</h2><button class="link" data-fp="new-meal">New meal</button></div><p class="hint">Save dishes you make often, like your fried rice, and log them in one tap.</p>' : ''}
      ${list('Recent', lf.recent)}${list('Most eaten', lf.most.filter((f) => !lf.recent.some((x) => x.id === f.id)))}
      ${list('Your foods', myFoods().slice(-8).reverse())}
      <div class="section-head"><h2>Browse</h2></div>
      <div class="chips wrap">${[...FIRST_GROUPS, ...F.BRAND_GROUPS.filter((b) => !FIRST_GROUPS.includes(b)), ...(myFoods().length ? ['Mine'] : [])].map((b) => `<button class="chip" data-brand="${esc(b)}">${esc(b === 'Mine' ? 'Your foods' : b)}</button>`).join('')}</div>
      <p class="hint">Restaurant and home values are estimates. Scan a packet for exact numbers.</p>`;
  };
  const sh = openSheet(mode === 'build' ? 'Add to meal' : day === lifeToday() ? 'Add food' : `Add food for ${fmtDay(day)}`, `
    <div class="search-box">${I.search}<input id="fp-q" placeholder="Dal tadka, Maggi, Farmhouse…" aria-label="Search foods" autocomplete="off" autocapitalize="off"></div>
    ${dietBar()}
    ${mode === 'log' ? `<div class="qas" style="margin-top:12px"><button class="qa" data-fp="scan">${I.barcode}<span>Scan</span></button><button class="qa" data-fp="label">${I.camera}<span>Label</span></button><button class="qa" data-fp="create">${I.edit}<span>By hand</span></button><button class="qa" data-fp="quick">${I.bolt}<span>Quick</span></button></div>` : ''}
    <div id="fp-res">${content()}</div>`);
  const inp = $('#fp-q', sh), out = $('#fp-res', sh);
  if (FINE) setTimeout(() => inp.focus(), 300);
  let wait = 0; // draw once you pause, not on every letter
  inp.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { q = inp.value.trim(); out.innerHTML = content(); }, 90); });
  const done = (food) => amountSheet(food, { day, mode, onPick });
  sh.addEventListener('click', (ev) => {
    const dt = ev.target.closest('[data-diet]');
    if (dt) {
      const k = dt.dataset.diet; let cur = dietSel().slice();
      if (cur.includes(k)) { if (cur.length === 1) return toast('Keep at least one on'); cur = cur.filter((x) => x !== k); } else cur.push(k);
      state.health.diet = cur; S.save(state);
      $$('[data-diet]', sh).forEach((b) => { const on = cur.includes(b.dataset.diet); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      out.innerHTML = content(); return;
    }
    const b = ev.target.closest('[data-brand]');
    if (b) { brand = b.dataset.brand || null; out.innerHTML = content(); sh.scrollTop = 0; return; }
    const pf = ev.target.closest('[data-pick-food]');
    if (pf) { const f = pool.get(pf.dataset.pickFood); if (f) done(f); return; }
    const a = ev.target.closest('[data-fp]')?.dataset.fp;
    if (a === 'scan') scanSheet(day);
    else if (a === 'label') labelFlow(day, { mode, onPick });
    else if (a === 'create') createFoodSheet({ name: q }, { onSaved: done });
    else if (a === 'quick') foodSheet(day);
    else if (a === 'new-meal') recipeSheet();
  });
  return sh;
}

// ---------------------------------------------------------------- amount
/** How much of an ingredient went into a saved meal: grams (or ml) when known, else servings. */
const baseQty = (it) => (Number(it?.g) > 0 ? { v: Number(it.g), u: anyFood(it.ref)?.unit || 'g' } : { v: Number(it?.servings) || 1, u: '×' });
/** An ingredient at `f` times its usual amount. */
function scaleItem(it, f) {
  const o = { ...it };
  for (const [k] of N.NUTRIENTS) if (o[k] != null) o[k] = k === 'kcal' || k === 'na' ? Math.round(o[k] * f) : Math.round(o[k] * f * 10) / 10;
  if (o.g != null) o.g = Math.round(o.g * f);
  if (o.servings != null) o.servings = Math.round(o.servings * f * 100) / 100;
  return o;
}
function amountSheet(food, { day, mode = 'log', onPick, existing } = {}) {
  const perGram = !!food.serving?.g;
  const startG = existing ? (existing.servings != null ? null : existing.g ?? null) : (['scanned', 'label'].includes(food.source) ? food.usualG || food.serving.g : null);
  const a = { useG: perGram && startG != null, g: startG ?? food.serving?.g ?? 100, servings: existing?.servings ?? 1, cheat: !!existing?.cheat, time: existing?.time || (day === lifeToday() ? nowTime() : '13:00') };
  const unit = food.unit || 'g';
  const amount = () => (a.useG ? { g: a.g } : { servings: a.servings });
  // Advanced (saved meals): change how much of each ingredient went in this time. The saved meal stays as it is.
  const recipe = food.source === 'recipe' ? state.health.recipes.find((x) => x.id === food.recipeId) : null;
  const items = recipe?.items || [];
  a.mix = existing?.mix?.length === items.length ? existing.mix.slice() : items.map(() => 1);
  a.adv = !!recipe && mode === 'log' && a.mix.some((f) => f !== 1);
  const changed = () => a.mix.some((f) => Math.abs(f - 1) > 1e-6);
  const curFood = () => (recipe && changed() ? { ...recipeFood({ ...recipe, items: items.map((it, i) => scaleItem(it, a.mix[i])) }), id: food.id } : food);
  const advRows = () => items.map((it, i) => { const q = baseQty(it); const cur = r2(q.v * a.mix[i]);
    return `<div class="adv-row"><div class="mid"><div class="t">${esc(it.name)}</div><div class="s">Usually ${q.u === '×' ? `${q.v} serving${q.v === 1 ? '' : 's'}` : `${q.v} ${q.u}`}, <span data-adv-k="${i}">${kcal(Math.round((it.kcal || 0) * a.mix[i]))}</span></div></div>
      <div class="adv-in"><button class="icon-btn" data-adv-step="${i}" data-dir="-1" aria-label="Less">−</button><input class="num" data-adv="${i}" inputmode="decimal" value="${cur}" aria-label="${esc(it.name)} amount"><span class="faint">${q.u}</span><button class="icon-btn" data-adv-step="${i}" data-dir="1" aria-label="More">+</button></div></div>`; }).join('');
  const advBlock = () => (recipe && mode === 'log' && items.length ? `<div class="check ${a.adv ? 'on' : ''}" data-am-adv style="margin-top:16px"><span class="box">${a.adv ? I.check : ''}</span><div><div class="t">Change ingredients</div><div class="s">Just for this time. Your saved meal stays the same.</div></div></div>
    ${a.adv ? `<div class="adv-list">${advRows()}${changed() ? '<button class="link" data-adv-reset style="margin-top:10px;font-size:13px">Back to the usual amounts</button>' : ''}</div>` : ''}` : '');
  const preview = () => {
    const n = N.scale(curFood(), amount());
    return `<div class="amt-hero"><div class="h-big num">${nf0.format(n.kcal || 0)}<small>kcal</small></div></div>
      <div class="tg-grid">${N.NUTRIENTS.slice(1).map(([k, l, u]) => `<div><span>${l}</span><b class="num">${n[k] == null ? '—' : `${n[k]} ${u}`}</b></div>`).join('')}</div>`;
  };
  const body = () => `
    ${food.brand || food.serving?.g ? `<p class="lead">${esc([food.brand, food.serving?.g && `${food.serving.label} is ${food.serving.g} ${unit}`].filter(Boolean).join(', '))}</p>` : ''}
    ${perGram ? `<div class="seg"><button class="${!a.useG ? 'on' : ''}" data-am="serv">Servings</button><button class="${a.useG ? 'on' : ''}" data-am="g">${unit === 'ml' ? 'Millilitres' : 'Grams'}</button></div>` : ''}
    ${a.useG ? `<div class="field"><label class="eyebrow" for="am-g">How much did you eat?</label><div class="amount-box"><input id="am-g" class="num" inputmode="decimal" value="${a.g}"><span class="unit">${unit}</span></div></div>`
      : `<div class="field"><div class="eyebrow label">How many</div><div class="opts three">${[0.25, 0.5, 1, 1.5, 2, 3].map((x) => `<button class="opt ${a.servings === x ? 'on' : ''}" data-sv="${x}">${{ 0.25: '¼', 0.5: '½', 1.5: '1½' }[x] || x}</button>`).join('')}</div>
        <div class="amount-box" style="margin-top:10px"><input id="am-s" class="num" inputmode="decimal" value="${a.servings}"><span class="unit">× ${esc(food.serving?.label || 'serving')}</span></div></div>`}
    <div id="am-prev">${preview()}</div>
    ${advBlock()}
    ${mode === 'log' ? `<div class="field"><label class="eyebrow" for="am-t">Time</label><input class="input num" type="time" id="am-t" value="${a.time}"></div>
      <div class="check ${a.cheat ? 'on' : ''}" data-am-cheat style="margin-top:16px"><span class="box">${a.cheat ? I.check : ''}</span><div><div class="t">Cheat meal</div><div class="s">−${rs(state.health.penalty)}, whatever the calories. Steps don’t count that day.</div></div></div>` : ''}
    <div class="btn-row stick">${existing ? `<button class="btn danger fit" data-am-del aria-label="Delete">${I.trash}</button>` : ''}<button class="btn accent" data-am-ok>${existing ? 'Save' : mode === 'build' ? 'Add to meal' : 'Add food'}</button></div>`;
  const sh = openSheet(food.name, body());
  const el = $('.sheet-body', sh);
  const pull = () => {
    const gi = $('#am-g', sh), si = $('#am-s', sh), ti = $('#am-t', sh);
    if (gi) a.g = Math.max(0, Number(gi.value.replace(',', '.')) || 0);
    if (si) a.servings = Math.max(0, Number(si.value.replace(',', '.')) || 0);
    if (ti) a.time = ti.value;
    sh.querySelectorAll('[data-adv]').forEach((inp) => { const i = Number(inp.dataset.adv); const b = baseQty(items[i]).v; const q = Math.max(0, Number(inp.value.replace(',', '.')) || 0); a.mix[i] = b > 0 ? q / b : 1; });
  };
  const advKcal = () => sh.querySelectorAll('[data-adv-k]').forEach((x) => { const i = Number(x.dataset.advK); x.textContent = kcal(Math.round((items[i].kcal || 0) * a.mix[i])); });
  const redraw = () => { setHTML(el, body()); };
  sh.addEventListener('input', () => { pull(); advKcal(); $('#am-prev', sh).innerHTML = preview(); });
  sh.addEventListener('click', (ev) => {
    const m = ev.target.closest('[data-am]'); if (m) { pull(); a.useG = m.dataset.am === 'g'; return redraw(); }
    const sv = ev.target.closest('[data-sv]'); if (sv) { pull(); a.servings = Number(sv.dataset.sv); return redraw(); }
    if (ev.target.closest('[data-am-adv]')) { pull(); a.adv = !a.adv; if (!a.adv) a.mix = items.map(() => 1); return redraw(); }
    if (ev.target.closest('[data-adv-reset]')) { pull(); a.mix = items.map(() => 1); return redraw(); }
    const st = ev.target.closest('[data-adv-step]');
    if (st) { pull(); const i = Number(st.dataset.advStep); const q = baseQty(items[i]); const step = q.u === 'g' || q.u === 'ml' ? (q.v >= 40 ? 10 : q.v >= 10 ? 5 : 1) : 0.25; const cur = Math.max(0, r2(q.v * a.mix[i] + step * Number(st.dataset.dir))); a.mix[i] = q.v > 0 ? cur / q.v : 1; return redraw(); }
    const ch = ev.target.closest('[data-am-cheat]'); if (ch) { a.cheat = !a.cheat; ch.classList.toggle('on', a.cheat); $('.box', ch).innerHTML = a.cheat ? I.check : ''; return; }
    if (ev.target.closest('[data-am-del]')) {
      const rec = dayRec(day); rec.meals = rec.meals.filter((x) => x.id !== existing.id);
      closeSheet(); X.play('delete'); return healthCommit(`${existing.name} removed`);
    }
    if (!ev.target.closest('[data-am-ok]')) return;
    pull();
    if (a.useG ? !(a.g > 0) : !(a.servings > 0)) return warn('How much did you have?');
    const amt = amount(); const n = N.scale(curFood(), amt); const mixed = recipe && changed();
    const item = { name: food.brand && !food.name.includes(food.brand) ? `${food.name}, ${food.brand}` : food.name, ref: food.id, src: food.source, amount: N.amountLabel(food, amt) + (mixed ? ', ingredients changed' : ''), ...amt, ...n, kcal: n.kcal || 0, mix: mixed ? a.mix.map((f) => Math.round(f * 1000) / 1000) : undefined };
    if (a.useG) item.g = a.g; else if (food.serving?.g) item.g = Math.round(food.serving.g * a.servings);
    if (mode === 'build') { closeSheet(); closeSheet(); onPick?.(item); return; }
    const to = existing ? day : landDay(day), rec = dayRec(to);
    if (existing) Object.assign(rec.meals.find((x) => x.id === existing.id), item, { time: a.time, cheat: a.cheat });
    else rec.meals.push({ ...item, id: S.uid(), time: a.time, cheat: a.cheat });
    closeAllSheets();
    if (!existing && to !== healthDay()) ui.hday = to;
    if (!existing && ui.tab === 'meals') { ui.tab = 'food'; history.replaceState({ tab: 'food' }, '', '#food'); }
    healthCommit(existing ? 'Saved' : `${food.name} added, ${kcal(item.kcal)}`);
  });
}

// ---------------------------------------------------------------- your own foods
function createFoodSheet(pre = {}, { onSaved, note } = {}) {
  const f = { name: pre.name || '', brand: pre.brand || '', diet: pre.diet || null, per: pre.per || '100', servingG: pre.servingG || '', barcode: pre.barcode || '', source: pre.source || 'hand', n: { ...(pre.n || {}) } };
  const nf = ([k, l, u]) => `<div><label class="eyebrow" for="cf-${k}">${l}</label><div class="amount-box"><input id="cf-${k}" class="num" inputmode="decimal" value="${f.n[k] ?? ''}" placeholder="—"><span class="unit">${u}</span></div></div>`;
  const sh = openSheet(pre.barcode ? 'Add this product' : 'Add a food', `
    ${note ? `<p class="lead">${note}</p>` : ''}
    <div class="field"><label class="eyebrow" for="cf-name">Name</label><input class="input" id="cf-name" value="${esc(f.name)}" placeholder="Paneer wrap from canteen"></div>
    <div class="field"><label class="eyebrow" for="cf-brand">Brand <span class="faint">optional</span></label><input class="input" id="cf-brand" value="${esc(f.brand)}"></div>
    <div class="field"><div class="eyebrow label">Diet <span class="faint">optional</span></div><div class="diet-bar" style="margin-top:8px">${F.DIETS.map(([k, l]) => `<button class="dchip ${f.diet === k ? 'on' : ''}" data-cfdiet="${k}"><i class="dm dm-${k}"></i>${l}</button>`).join('')}</div></div>
    <div class="field"><div class="eyebrow label">The numbers are per</div><div class="seg"><button class="${f.per === '100' ? 'on' : ''}" data-per="100">100 g / ml</button><button class="${f.per === 'serving' ? 'on' : ''}" data-per="serving">1 serving</button></div>
      <div class="amount-box" id="cf-sbox" style="margin-top:10px;${f.per === 'serving' ? '' : 'display:none'}"><input id="cf-sg" class="num" inputmode="decimal" value="${f.servingG}" placeholder="Serving size"><span class="unit">g in a serving</span></div></div>
    <div class="nf-grid">${N.NUTRIENTS.map(nf).join('')}</div>
    ${pre.barcode ? `<p class="hint">Barcode ${esc(pre.barcode)}. Next time you scan it, it's found straight away.</p>` : ''}
    <div class="btn-row stick">${!pre.fromLabel ? `<button class="btn fit" data-cf-label>${I.camera} Read label</button>` : ''}<button class="btn accent" data-cf-save>Save food</button></div>`);
  if (FINE && !f.name) setTimeout(() => $('#cf-name', sh)?.focus(), 300);
  sh.addEventListener('click', async (ev) => {
    const dd = ev.target.closest('[data-cfdiet]');
    if (dd) { f.diet = f.diet === dd.dataset.cfdiet ? null : dd.dataset.cfdiet; $$('[data-cfdiet]', sh).forEach((b) => b.classList.toggle('on', b.dataset.cfdiet === f.diet)); return; }
    const p = ev.target.closest('[data-per]');
    if (p) { f.per = p.dataset.per; $$('[data-per]', sh).forEach((b) => b.classList.toggle('on', b === p)); $('#cf-sbox', sh).style.display = f.per === 'serving' ? '' : 'none'; return; }
    if (ev.target.closest('[data-cf-label]')) {
      const file = await SC.pickPhoto(); if (!file) return;
      const res = await runOCR(file); if (!res) return;
      for (const [k] of N.NUTRIENTS) { const v = res.n[k]; if (v != null) $(`#cf-${k}`, sh).value = v; }
      f.per = res.per100 || !res.servingG ? '100' : 'serving'; if (res.servingG) $('#cf-sg', sh).value = res.servingG;
      $$('[data-per]', sh).forEach((b) => b.classList.toggle('on', b.dataset.per === f.per)); $('#cf-sbox', sh).style.display = f.per === 'serving' ? '' : 'none';
      toast(`Read ${res.found} values. Check them against the label.`); return;
    }
    if (!ev.target.closest('[data-cf-save]')) return;
    const name = $('#cf-name', sh).value.trim(); if (!name) return warn('Give it a name');
    const n = {}; for (const [k] of N.NUTRIENTS) { const raw = $(`#cf-${k}`, sh).value.trim().replace(',', '.'); n[k] = raw === '' ? null : Number(raw); if (n[k] != null && !(n[k] >= 0)) return warn('Check the numbers'); }
    if (n.kcal == null) return warn('Calories are needed');
    const sg = Number($('#cf-sg', sh).value) || null;
    if (f.per === 'serving' && !sg) return warn('How many grams in a serving?');
    const food = { id: `my:${S.uid()}`, name, brand: $('#cf-brand', sh).value.trim(), diet: f.diet || undefined, source: f.source, barcode: f.barcode || undefined, serving: f.per === '100' ? { label: '100 g', g: 100 } : { label: `1 serving (${sg} g)`, g: sg }, n, usualG: pre.usualG || (f.per === 'serving' ? sg : null) };
    const h = state.health;
    if (food.barcode) h.foods = h.foods.filter((x) => x.barcode !== food.barcode);
    h.foods.push(food); S.save(state);
    closeSheet(); toast(`${name} saved to your foods`);
    onSaved?.(food);
  });
}

async function runOCR(file) {
  const sh = openSheet('Reading the label…', `<p class="lead" id="ocr-msg">Getting the reader ready. The first time it downloads the reader (about 15 MB), so give it a minute on mobile data.</p><div class="meter"><i id="ocr-bar" style="width:4%"></i></div>`);
  try {
    const text = await SC.readLabel(file, (p) => { const b = $('#ocr-bar', sh); if (b) { b.style.width = `${Math.max(4, p * 100)}%`; $('#ocr-msg', sh).textContent = 'Reading the numbers…'; } });
    if (sheetStack.at(-1)?.sh === sh) closeSheet();
    const res = N.parseLabel(text); res.raw = text;
    if (!res.found) { warn('Couldn’t read the numbers. Fill the frame with just the nutrition table, in good light, held flat and steady.'); return null; }
    return res;
  } catch (e) { if (sheetStack.at(-1)?.sh === sh) closeSheet(); warn(e.message || 'Couldn’t read the label'); return null; }
}

async function labelFlow(day, { mode = 'log', onPick } = {}) {
  const file = await SC.pickPhoto(); if (!file) return;
  const res = await runOCR(file); if (!res) return;
  createFoodSheet({ n: res.n, per: res.per100 || !res.servingG ? '100' : 'serving', servingG: res.servingG, source: 'label', fromLabel: true }, {
    note: `Read ${res.found} of 7 values from the photo. ${res.repaired?.length ? `I corrected ${res.repaired.length === 1 ? 'one number' : 'some numbers'} that looked ten times too big (a missed decimal point). ` : ''}${res.check?.ok === false ? '<b>These numbers don’t add up, so something was misread.</b> ' : ''}Check each one against the label, fix any misreads, and name it.<details class="seen"><summary>See what the reader saw</summary><pre>${esc((res.raw || '').trim() || '(nothing)')}</pre></details>`,
    onSaved: (food) => amountSheet(food, { day, mode, onPick }),
  });
}

// ---------------------------------------------------------------- barcode
function scanSheet(day) {
  let stop = null;
  const sh = openSheet('Scan a barcode', `
    <div class="scan-box"><video id="sc-v" playsinline muted autoplay></video><i class="aim"></i></div>
    <p class="faint" id="sc-msg" style="text-align:center;font-size:13.5px;margin:10px 0 0">Starting the camera…</p>
    <div class="h-btns"><button class="btn" data-sc-photo>${I.camera} Photo of barcode</button></div>
    <div class="field"><label class="eyebrow" for="sc-num">Or type the number</label><div class="opts"><input class="input num" id="sc-num" inputmode="numeric" placeholder="8901058000290" style="flex:1"><button class="btn accent fit" data-sc-go>Look up</button></div></div>
    <p class="hint">Looks the barcode up in Open Food Facts, a free public food database. Only the barcode number is sent.</p>`);
  const msg = (t) => { const m = $('#sc-msg', sh); if (m) m.textContent = t; };
  sheetStack.at(-1).onClose = () => stop?.();
  const found = async (code) => {
    stop?.(); stop = null; X.play('success'); msg(`Found ${code}. Looking it up…`);
    const mine = myFoods().find((f) => f.barcode === code);
    if (mine) { closeSheet(); return amountSheet(mine, { day }); }
    try {
      const prod = await SC.lookupBarcode(code);
      const food = N.offToFood(code, prod);
      closeSheet();
      if (food) {
        food.id = `my:${S.uid()}`; state.health.foods.push(food); S.save(state);
        toast(`${food.name}${food.brand ? `, ${food.brand}` : ''}`);
        return amountSheet(food, { day });
      }
      createFoodSheet({ name: prod?.product_name || '', brand: (prod?.brands || '').split(',')[0], barcode: code, source: 'scanned' }, { note: prod ? 'This product is listed but has no nutrition numbers. Read the label to fill them in.' : 'This barcode isn’t in the database yet. Read the label once and it’s saved for next time.', onSaved: (f) => amountSheet(f, { day }) });
    } catch (e) { msg(e.message || 'Lookup failed. Check your connection.'); }
  };
  SC.startBarcode($('#sc-v', sh), found).then((s) => { stop = s; if (!sheetStack.some((r) => r.sh === sh)) s(); else msg('Point the camera at the barcode'); })
    .catch((e) => msg(e.name === 'NotAllowedError' ? 'Camera access is off. Allow it in Settings → Safari → Camera, or type the number.' : (e.message || 'The camera isn’t available here. Take a photo or type the number.')));
  sh.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-sc-photo]')) {
      const file = await SC.pickPhoto(); if (!file) return;
      msg('Reading the photo…');
      const code = await SC.barcodeFromPhoto(file);
      if (code) found(code); else msg('No barcode found in that photo. Get closer, with the lines sharp.');
    }
    if (ev.target.closest('[data-sc-go]')) {
      const code = $('#sc-num', sh).value.replace(/\D/g, '');
      if (code.length < 8) return warn('Barcodes have 8 to 14 digits');
      found(code);
    }
  });
}

// ---------------------------------------------------------------- meals you make
function recipeSheet(existing) {
  const r = existing ? JSON.parse(JSON.stringify(existing)) : { id: S.uid(), name: '', servings: 1, items: [] };
  const body = () => {
    const t = N.totals(r.items); const k = Math.max(1, Number(r.servings) || 1);
    return `<div class="field"><label class="eyebrow" for="rc-name">Name</label><input class="input" id="rc-name" value="${esc(r.name)}" placeholder="Fried rice, protein shake…"></div>
      <div class="field"><label class="eyebrow" for="rc-k">Makes</label><div class="amount-box"><input id="rc-k" class="num" inputmode="numeric" value="${r.servings}"><span class="unit">serving${k === 1 ? '' : 's'}</span></div></div>
      <div class="section-head"><h2>Ingredients</h2><button class="link" data-rc-add>Add</button></div>
      ${r.items.length ? `<div class="list">${r.items.map((it, i) => `<div class="row"><div class="mid"><div class="t">${esc(it.name)}</div><div class="s">${esc(howMuch(it.amount))}</div></div><div class="amt">${kcal(it.kcal)}</div><button class="btn sm danger" data-rc-rm="${i}" aria-label="Remove">${I.trash}</button></div>`).join('')}</div>` : '<p class="hint">Add each ingredient with how much went in.</p>'}
      ${r.items.length ? `<div class="card" style="margin-top:12px"><div class="kc-row"><div><div class="eyebrow">Per serving</div><div class="h-big num">${nf0.format(Math.round(t.kcal / k))}<small>kcal</small></div></div><div class="eaten"><span class="eyebrow">Whole dish</span><b class="num">${nf0.format(t.kcal)}</b></div></div><p class="hint">${g1(t.p / k)} g protein, ${g1(t.c / k)} g carbs, ${g1(t.f / k)} g fat</p></div>` : ''}
      <div class="btn-row stick">${existing ? `<button class="btn danger fit" data-rc-del aria-label="Delete">${I.trash}</button>` : ''}<button class="btn accent" data-rc-save>Save meal</button></div>`;
  };
  const sh = openSheet(existing ? 'Edit meal' : 'New meal', body());
  const el = $('.sheet-body', sh);
  const pull = () => { r.name = $('#rc-name', sh).value.trim(); r.servings = Math.max(1, Math.round(Number($('#rc-k', sh).value) || 1)); };
  sh.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-rc-add]')) { pull(); pickFood({ mode: 'build', onPick: (item) => { r.items.push(item); setHTML(el, body()); } }); return; }
    const rm = ev.target.closest('[data-rc-rm]'); if (rm) { pull(); r.items.splice(Number(rm.dataset.rcRm), 1); setHTML(el, body()); return; }
    if (ev.target.closest('[data-rc-del]')) { if (await ask('Delete this meal?', 'Days you already logged it keep their calories.', 'Delete', true)) { state.health.recipes = state.health.recipes.filter((x) => x.id !== r.id); S.save(state); closeSheet(); toast('Meal deleted'); render(); } return; }
    if (!ev.target.closest('[data-rc-save]')) return;
    pull();
    if (!r.name) return warn('Name the meal');
    if (!r.items.length) return warn('Add at least one ingredient');
    const list = state.health.recipes; const i = list.findIndex((x) => x.id === r.id);
    if (i >= 0) list[i] = r; else list.push(r);
    S.save(state); closeSheet(); toast(`${r.name} saved`); render();
  });
}

function breakdownSheet(d) {
  const meals = state.health.days[d]?.meals || []; const t = N.totals(meals); const tg = TG();
  const goal = { kcal: H.goalOf(state.health.days[d], state.health.days[d]?.rules || H.rulesFor(state.health, d)), p: tg?.protein, c: tg?.carbs, f: tg?.fat, fib: tg?.fibre, sug: tg?.sugarMax, na: tg?.sodiumMax };
  const missing = meals.filter((m) => m.p == null).length;
  openSheet(d === lifeToday() ? 'Breakdown' : `Breakdown for ${fmtDay(d)}`, `
    <div class="card lines">${N.NUTRIENTS.map(([k, l, u]) => { const cap = k === 'sug' || k === 'na'; const over = goal[k] && t[k] > goal[k]; return `<div class="line-item"><div class="grow"><div class="t">${l}</div><div class="track" style="margin-top:8px"><i style="width:${goal[k] ? Math.min(100, (t[k] / goal[k]) * 100) : 0}%;${over && cap ? 'background:var(--neg)' : ''}"></i></div></div><div class="num val">${nf0.format(Math.round(t[k] || 0))} <span class="faint">/ ${goal[k] ? nf0.format(Math.round(goal[k])) : '—'} ${u}${cap ? ' max' : ''}</span></div></div>`; }).join('')}</div>
    ${missing ? `<p class="hint">${missing} item${missing === 1 ? ' was' : 's were'} added with calories only, so macros are a little under.</p>` : ''}
    <div class="btn-row"><button class="btn accent" data-act="close-sheet">Done</button></div>`);
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act^="h-"]');
  if (!el) return;
  const d = el.dataset.d || healthDay();
  switch (el.dataset.act) {
    case 'h-body': profileSheet(); break;
    case 'h-plan': planSheet(); break;
    case 'h-new-meal': recipeSheet(); break;
    case 'h-edit-meal': recipeSheet(state.health.recipes.find((x) => x.id === el.dataset.id)); break;
    case 'h-log-meal': { const r = state.health.recipes.find((x) => x.id === el.dataset.id); if (r) amountSheet(recipeFood(r), { day: lifeToday() }); break; }
    case 'h-log-food': { const f = state.health.foods.find((x) => x.id === el.dataset.id); if (f) amountSheet(f, { day: lifeToday() }); break; }
    case 'h-del-food': {
      const f = state.health.foods.find((x) => x.id === el.dataset.id);
      ask(`Delete ${f.name}?`, 'Days you already logged it keep their calories.', 'Delete', true).then((yes) => { if (yes) { state.health.foods = state.health.foods.filter((x) => x.id !== f.id); S.save(state); render(); toast('Deleted'); } });
      break;
    }
    case 'h-breakdown': breakdownSheet(d); break;
    case 'h-water': {
      const w = state.health.water; const list = (w[d] ||= []);
      if (el.dataset.ml === 'undo') list.pop(); else list.push(Number(el.dataset.ml));
      S.save(state); render(); sendSoon(); break;
    }
    case 'h-weights': weightsSheet(); break;
    case 'h-start': startSheet(); break;
    case 'h-energy': energySheet(el.dataset.d || lifeToday()); break;
    case 'h-goal': goalSheet(); break;
    case 'h-graph': ui.graphAll = !!el.dataset.id; render(); break;
    case 'h-weigh': {
      const kg = Number(($('#h-wkg')?.value || '').replace(',', '.'));
      if (!(kg >= 25 && kg <= 300)) { warn('Enter your weight in kg'); break; }
      $('#h-wkg').value = '';
      const h = state.health; const t = lifeToday(); const ex = h.weights.find((x) => x.date === t);
      if (ex) ex.kg = kg; else h.weights.push({ date: t, kg });
      if (h.profile) { h.profile.weightKg = kg; const tg = TG(); if (h.autoGoal !== false && tg) { h.calorieGoal = tg.target; if (h.days[t]) delete h.days[t].rules; } }
      if (syncPlanGoal() && h.days[t]) delete h.days[t].rules;
      healthCommit(`${kg} kg logged${h.profile ? `, target ${kcal(h.calorieGoal)}` : ''}`);
      break;
    }
  }
});

// ================================================================ training
// The fourth app. A weekly split (Monday chest & triceps … Sunday rest) you can change, today's workout with
// weight × reps × sets for every exercise, Present / Absent for each day, and progress per exercise.
// On an injury day (marked in Health or Diet & food, or here) you can still train; a day off then isn't an absence.
const TR = () => state.training;
const trainDay = () => ui.tday || lifeToday();
const exOf = (id) => E.exerciseById(id, TR().custom);
const bodyKg = () => latestWeight() || 70;
const STATUS = { present: ['Present', 'pos'], absent: ['Absent', 'neg'], injury: ['Injury', 'warn'], rest: ['Rest', ''], unmarked: ['Not marked', ''], planned: ['Planned', ''], before: ['Before you started', ''] };
const ST_ICON = { present: I.check, absent: I.x, unmarked: I.x, injury: I.plaster, rest: I.minus };
const tBtnRow = (html) => `<div class="h-btns">${html}</div>`;

function trainView() {
  const t = TR(), d = trainDay(), now = lifeToday();
  if (!t.since) { t.since = now; S.save(state); } // attendance counts from the first time you open Training
  const pd = T.planFor(t, d), st = T.dayStatus(t, state.health.days[d], d, now), s = t.sessions[d];
  const nav = `<div class="h-nav">
    <button class="icon-btn" data-act="t-shift" data-n="-1" aria-label="Previous day">${I.back}</button>
    <div class="when"><b>${esc(fmtDay(d))}</b><span>${dayLine(d)}</span></div>
    <button class="icon-btn fwd" data-act="t-shift" data-n="1" aria-label="Next day" ${d >= C.addDays(now, 6) ? 'disabled' : ''}>${I.back}</button></div>`;
  const future = d > now, rest = T.isRest(pd), hurt = !!state.health.days[d]?.injury;
  const att = future ? '' : `<div class="t-att" role="group" aria-label="Attendance">
      <button class="dchip ${st === 'present' ? 'on' : ''}" aria-pressed="${st === 'present'}" data-act="t-att" data-v="present" data-d="${d}">Present</button>
      ${hurt ? '' : `<button class="dchip ${st === 'absent' ? 'on' : ''}" aria-pressed="${st === 'absent'}" data-act="t-att" data-v="absent" data-d="${d}">Absent</button>`}
      <button class="dchip ${hurt ? 'on' : ''}" aria-pressed="${hurt}" data-act="h-injury" data-d="${d}">Injured</button></div>`;
  const usual = T.usualFor(t, d), swapped = !!t.swaps?.[d], instead = T.isRest(usual) ? 'usually a rest day' : `instead of ${T.focusLabel(usual)}`;
  const n = (s ? s.items : pd.exercises).length, count = `${n} exercise${n === 1 ? '' : 's'}`, every = T.DAYS.find((x) => x[0] === T.weekday(d))[1];
  const line = rest ? (swapped ? `Instead of ${T.focusLabel(usual)}` : 'Walk, stretch, sleep') : hurt ? `Injury day. Train only if it feels okay, a day off isn’t an absence.` : swapped ? `${count}, ${instead}` : future && s ? `${count}, changed for this day only` : count;
  const starts = future ? tBtnRow(`<button class="btn accent" data-act="t-start" ${rest ? 'data-empty="1"' : ''}>${rest ? 'Add a workout' : 'Edit this day'}</button><button class="btn" data-act="t-planday" data-w="${T.weekday(d)}">Edit every ${every}</button>`)
    : st === 'absent' ? '' : tBtnRow(rest ? '<button class="btn" data-act="t-start" data-empty="1">Train anyway</button>' : `<button class="btn accent" data-act="t-start">Start workout</button>${swapped ? '' : `<button class="btn" data-act="t-planday" data-w="${T.weekday(d)}">Edit plan</button>`}`);
  const head = `<section class="card t-head"><div class="t-top"><div class="t-big">${esc(T.focusLabel(pd))}</div><button class="chip" data-act="t-switch" aria-label="Switch to another workout">Switch</button></div><div class="s">${line}</div>${att}${s ? '' : starts}</section>`;
  if (!s) {
    if (st === 'absent') return nav + head;
    const list = pd.exercises.map((id) => { const ex = exOf(id), last = T.lastPerformance(t, id, d), kind = T.logKind(ex);
      return `<div class="row"><div class="mid"><div class="t">${esc(ex?.name || id)}</div><div class="s">${last ? `Last ${esc(fmtDay(last.date))}: ${esc(kind === 'cardio' ? `${last.min || 0} min` : T.setLine(last.sets, kind))}` : esc(T.muscleLabel(ex?.muscle))}</div></div></div>`; }).join('');
    return `${nav}${head}${list ? `<div class="list">${list}</div>` : ''}`;
  }
  if (future) { // set up ahead: same cards, but nothing to tick yet
    return `${nav}${head}${s.items.map((it, i) => exCard(it, i, d, true)).join('')}
      ${tBtnRow(`<button class="btn accent" data-act="t-add">${I.plus} Add exercise</button><button class="btn" data-act="t-unplan">Back to my plan</button>`)}`;
  }
  const ss = T.sessionStats(t, s, bodyKg()), prs = T.personalRecords(t, d);
  const sum = `<section class="card t-sum"><div class="tg-grid">
      <div><span>Sets</span><b class="num">${ss.sets}</b></div><div><span>Lifted</span><b class="num">${nf0.format(ss.volume)} kg</b></div>
      <div><span>Burned, about</span><b class="num">${nf0.format(ss.kcal)} kcal</b></div></div>
    ${prs.length ? `<p class="t-pr">New best: ${prs.map((p) => esc(`${p.name} ${p.top.kg} kg × ${p.top.reps}`)).join(', ')}</p>` : ''}</section>`;
  return `${nav}${head}${s.finished ? sum : ''}${s.items.map((it, i) => exCard(it, i, d)).join('')}${s.finished ? '' : sum}
    ${tBtnRow(`<button class="btn" data-act="t-add">${I.plus} Add exercise</button>${s.finished ? '' : `<button class="btn accent" data-act="t-finish">Finish workout</button>`}`)}`;
}

function exCard(item, i, d, ahead = false) {
  const t = TR(), ex = exOf(item.ex), kind = T.logKind(ex), last = T.lastPerformance(t, item.ex, d), st = T.itemStats(item, ex);
  const inp = (j, f, label, val) => `<label class="t-in"><input class="num" inputmode="decimal" enterkeyhint="next" value="${val ?? ''}" placeholder="–" data-ti="${i}" data-ts="${j}" data-tf="${f}" aria-label="${label}"><span>${label}</span></label>`;
  const lastTxt = last ? `, last ${kind === 'cardio' ? `${last.min || 0} min${last.km ? `, ${last.km} km` : ''}` : T.setLine(last.sets, kind)}` : '';
  const head = `<div class="t-ex-head"><div class="mid"><div class="t">${esc(ex?.name || 'Exercise')}</div><div class="s">${esc(T.muscleLabel(ex?.muscle))}${esc(lastTxt)}</div></div>
    <button class="x" data-act="t-rmex" data-i="${i}" aria-label="Remove exercise">${I.x}</button></div>`;
  if (kind === 'cardio') {
    return `<section class="card t-ex" data-id="${esc(item.ex)}">${head}<div class="t-cardio">${inp(-1, 'min', 'min', item.min)}${ex?.type === 'cardio' ? inp(-1, 'km', 'km', item.km) : ''}${inp(-1, 'kcal', 'kcal (optional)', item.kcal)}</div>
      ${ahead ? '' : `<button class="dchip ${item.done ? 'on' : ''}" data-act="t-done" data-i="${i}" data-s="-1">Done</button>`}</section>`;
  }
  const cols = kind === 'timed' ? [['sec', 'sec']] : kind === 'bodyweight' ? [['reps', 'reps'], ['kg', '+kg']] : [['kg', 'kg'], ['reps', 'reps']];
  const rows = (item.sets || []).map((s, j) => `<div class="t-set ${s.done ? 'done' : ''} ${ahead ? 'ahead' : ''}" style="--c:${cols.length}"><span class="n">${j + 1}</span>${cols.map(([f, l]) => inp(j, f, l, s[f])).join('')}
      ${ahead ? '' : `<button class="t-tick ${s.done ? 'on' : ''}" data-act="t-done" data-i="${i}" data-s="${j}" aria-label="Set ${j + 1} done">${I.check}</button>`}
      <button class="t-del" data-act="t-rmset" data-i="${i}" data-s="${j}" aria-label="Remove set ${j + 1}">${I.x}</button></div>`).join('');
  const stat = st.volume ? `${nf0.format(st.volume)} kg lifted` : ahead || st.sets || i ? '' : 'Tick each set as you finish it';
  return `<section class="card t-ex" data-id="${esc(item.ex)}">${head}<div class="t-sets">${rows}</div>
    <div class="t-ex-foot"><button class="link" data-act="t-addset" data-i="${i}">Add set</button><span>${esc(stat)}</span></div></section>`;
}

function tplanView() {
  const t = TR(), now = lifeToday(), wd = T.weekday(now);
  const rows = T.DAYS.map(([w, name]) => { const pd = t.plan[w] || { focus: [], exercises: [] };
    return `<button class="row ${w === wd ? 'today' : ''}" data-act="t-planday" data-w="${w}"><div class="ic t-dayic">${name.slice(0, 3)}</div>
      <div class="mid"><div class="t">${esc(name)}${w === wd ? '<span class="tag">today</span>' : ''}</div><div class="s">${esc(T.focusLabel(pd))}${T.isRest(pd) ? '' : `, ${pd.exercises.length} exercises`}</div></div><span class="chev">${I.chev}</span></button>`; }).join('');
  return `<div class="section-head first"><h2>Your week</h2></div>
    <div class="list">${rows}</div>
    <p class="hint">Tap a day to change it every week. To change one date only, open it in Today and tap Switch.</p>
    ${tBtnRow(`<button class="btn" data-act="t-reset">Reset to my split</button><button class="btn" data-act="t-progress">Exercise progress</button>`)}`;
}

function thistView() {
  const t = TR(), now = lifeToday(), hd = state.health.days, ws = T.weekStart(now);
  const week = Array.from({ length: 7 }, (_, k) => T.addDay(ws, k)).map((d, k) => { const st = T.dayStatus(t, hd[d], d, now);
    return `<button class="t-pill ${st} ${d === now ? 'now' : ''}" data-act="t-open" data-d="${d}" aria-label="${esc(fmtDay(d))}: ${STATUS[st][0]}"><b>${'MTWTFSS'[k]}</b><i>${ST_ICON[st] || ''}</i></button>`; }).join('');
  const m0 = `${C.monthKey(now)}-01`, ms = T.attendanceSummary(t, hd, m0, now, now);
  const monthSessions = Object.keys(t.sessions).filter((d) => d >= m0 && d <= now && T.sessionStats(t, t.sessions[d], bodyKg()).exercises);
  const lifted = monthSessions.reduce((sum, d) => sum + T.sessionStats(t, t.sessions[d], bodyKg()).volume, 0);
  const days = [...new Set([...Object.keys(t.sessions), ...Object.keys(t.attendance)])].filter((d) => d <= now).sort().reverse().slice(0, 40);
  const rows = days.map((d) => { const s = t.sessions[d], st = T.dayStatus(t, hd[d], d, now), ss = s ? T.sessionStats(t, s, bodyKg()) : null, pr = s ? T.personalRecords(t, d).length : 0;
    return `<button class="row" data-act="t-open" data-d="${d}"><div class="ic t-st ${st}">${ST_ICON[st] || I.minus}</div>
      <div class="mid"><div class="t">${esc(T.dayLabel(t, d))}</div><div class="s">${esc(fmtDay(d))}, ${ss && ss.sets ? `${ss.sets} set${ss.sets === 1 ? '' : 's'}, ${nf0.format(ss.volume)} kg` : STATUS[st][0].toLowerCase()}${pr ? `, ${pr} new best` : ''}</div></div><span class="chev">${I.chev}</span></button>`; }).join('');
  return `<div class="section-head first"><h2>This week</h2></div><div class="t-week">${week}</div>
    <div class="section-head"><h2>This month</h2></div>
    <div class="stats">
      <div class="stat"><div class="eyebrow">Present</div><div class="v pos">${ms.present}</div></div>
      <div class="stat"><div class="eyebrow">Absent</div><div class="v neg">${ms.absent + ms.unmarked}</div></div>
      <div class="stat"><div class="eyebrow">Injury</div><div class="v">${ms.injury}</div></div></div>
    <p class="hint">${nf0.format(lifted)} kg lifted this month. Training days you don’t mark count as absent.</p>
    ${tBtnRow('<button class="btn" data-act="t-progress">Exercise progress</button>')}
    ${rows ? `<div class="section-head"><h2>Past days</h2></div><div class="list flat">${rows}</div>` : '<div class="empty"><b>No workouts yet</b>Start one from Today.</div>'}`;
}

/** Search and pick an exercise: by name, muscle or type. */
function pickExercise(onPick, { title = 'Add exercise', first = [] } = {}) {
  let q = '', muscle = null, type = null;
  const MUS = [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['biceps', 'Biceps'], ['triceps', 'Triceps'], ['legs', 'Legs'], ['core', 'Core'], ['full', 'Full body'], ['cardio', 'Cardio']];
  const TYP = [['weights', 'Weights'], ['bodyweight', 'Bodyweight'], ['cardio', 'Cardio'], ['functional', 'Functional'], ['mobility', 'Yoga']];
  const content = () => {
    const muscles = muscle ? E.GROUPS[muscle].muscles : null;
    const res = first.length && !q && !muscle && !type ? first : E.searchExercises(q, { custom: TR().custom, muscles, type, limit: 40 });
    return `<div class="chips" style="margin-top:12px">${MUS.map(([k, l]) => `<button class="chip ${muscle === k ? 'on' : ''}" data-tm="${k}">${l}</button>`).join('')}</div>
      <div class="chips" style="margin-top:6px">${TYP.map(([k, l]) => `<button class="chip ${type === k ? 'on' : ''}" data-tt="${k}">${l}</button>`).join('')}</div>
      ${res.length ? `<div class="list" style="margin-top:12px">${res.map((e) => `<button class="row" data-pick-ex="${esc(e.id)}"><div class="mid"><div class="t">${esc(e.name)}</div><div class="s">${esc([T.muscleLabel(e.muscle), ['none', 'other', ''].includes(e.equip) ? E.TYPE_LABEL[e.type]?.toLowerCase() : e.equip].filter((x, i, a) => x && x.toLowerCase() !== a[1 - i]?.toLowerCase()).join(', ') || E.TYPE_LABEL[e.type])}</div></div></button>`).join('')}</div>`
      : `<div class="empty"><b>No exercise called “${esc(q)}”</b>Add it as your own.</div>`}
      ${tBtnRow(`<button class="btn" data-t-own>${I.edit} Add “${esc(q || 'my own exercise')}”</button>`)}`;
  };
  const sh = openSheet(title, `<div class="search-box">${I.search}<input id="tp-q" placeholder="Bench press, squat, running…" autocomplete="off" autocapitalize="off"></div><div id="tp-res">${content()}</div>`);
  const out = $('#tp-res', sh), inp = $('#tp-q', sh);
  if (FINE) setTimeout(() => inp.focus(), 300);
  let wait = 0;
  inp.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { q = inp.value.trim(); setHTML(out, content()); }, 90); });
  sh.addEventListener('click', async (ev) => {
    const m = ev.target.closest('[data-tm]'); if (m) { muscle = muscle === m.dataset.tm ? null : m.dataset.tm; setHTML(out, content()); return; }
    const ty = ev.target.closest('[data-tt]'); if (ty) { type = type === ty.dataset.tt ? null : ty.dataset.tt; setHTML(out, content()); return; }
    const p = ev.target.closest('[data-pick-ex]'); if (p) { closeSheet(); onPick(p.dataset.pickEx); return; }
    if (ev.target.closest('[data-t-own]')) {
      const name = await prompt1('Your own exercise', 'Name', q, { placeholder: 'Cable Y-raise', ok: 'Next' }); if (!name) return;
      const ex = { id: `my:${S.uid()}`, name, muscle: muscle && E.GROUPS[muscle] ? E.GROUPS[muscle].muscles[0] : 'full', type: type || 'weights', equip: 'other', aliases: '', met: type === 'cardio' ? 6 : 5 };
      TR().custom.push(ex); S.save(state); closeSheet(); onPick(ex.id);
    }
  });
}

/** Did something else that day? Tap it: one of your own workouts, or any muscles. Only that date changes. */
function switchSheet(d) {
  const t = TR(), week = T.weekWorkouts(t.plan), cur = T.planFor(t, d), ticked = T.hasLogged(t, d), pick = [];
  const use = (to) => {
    const undo = T.switchDay(t, d, to); closeSheet(); commit();
    toast(`${fmtDay(d)}: ${T.focusLabel(to)}${ticked ? ', the sets you ticked are kept' : ''}`, { label: 'Undo', run: () => { undo(); commit(); } });
  };
  const row = (i, title, sub, on) => `<button class="row" data-sw="${i}" aria-pressed="${on}"><div class="mid"><div class="t">${esc(title)}</div><div class="s">${esc(sub)}</div></div>${on ? `<span class="t-on">${I.check}</span>` : ''}</button>`;
  const body = () => `<div class="list">${week.map((p, i) => row(i, T.focusLabel(p), `${p.days.join(' & ')}, ${p.exercises.length} exercise${p.exercises.length === 1 ? '' : 's'}`, T.sameWorkout(p, cur))).join('')}${ticked ? '' : row('rest', 'Rest day', 'No workout', T.isRest(cur))}</div>
    <div class="section-head"><h2>Or pick the muscles</h2></div>
    <div class="chips wrap">${Object.entries(E.GROUPS).map(([k, g]) => `<button class="chip ${pick.includes(k) ? 'on' : ''}" aria-pressed="${pick.includes(k)}" data-sm="${k}">${g.label}</button>`).join('')}</div>
    <p class="hint">Only this day changes. Your week stays the same.</p>
    ${pick.length ? `<div class="btn-row stick"><button class="btn accent" data-sgo>Switch to ${esc(T.focusLabel({ focus: pick }))}</button></div>` : ''}`;
  const sh = openSheet(d > lifeToday() ? 'Switch workout' : 'What did you train?', body()), el = $('.sheet-body', sh);
  sh.addEventListener('click', (ev) => {
    const r = ev.target.closest('[data-sw]'); if (r) return use(week[r.dataset.sw] || { focus: [], exercises: [] });
    const m = ev.target.closest('[data-sm]'); if (m) { const k = m.dataset.sm, at = pick.indexOf(k); if (at < 0) pick.push(k); else pick.splice(at, 1); return setHTML(el, body()); }
    if (ev.target.closest('[data-sgo]')) use({ focus: [...pick], exercises: T.exercisesFor(t, pick) });
  });
}

function planDaySheet(w) {
  const t = TR(), name = T.DAYS.find((x) => x[0] === w)[1];
  const copy = (x) => JSON.parse(JSON.stringify(x)), pd = copy(t.plan[w] || { focus: [], exercises: [] });
  // a day with the same muscles can be saved along with this one: on by default while the two match
  const twins = T.twinDays(t.plan, w), muscles = [...pd.focus].sort().join(), twinNames = twins.map((x) => T.DAYS.find((q) => q[0] === x)[1]).join(' & ');
  let both = twins.length > 0 && twins.every((x) => T.sameExercises(t.plan[x], pd));
  const offer = () => twins.length > 0 && [...pd.focus].sort().join() === muscles;
  const body = () => `<div class="eyebrow label" style="margin-top:0">Muscles</div>
    <div class="chips wrap">${Object.entries(E.GROUPS).map(([k, g]) => `<button class="chip ${pd.focus.includes(k) ? 'on' : ''}" data-pf="${k}">${g.label}</button>`).join('')}<button class="chip ${T.isRest(pd) ? 'on' : ''}" data-prest>Rest day</button></div>
    <div class="section-head"><h2>Exercises</h2><button class="link" data-padd>Add</button></div>
    ${pd.exercises.length ? `<div class="list">${pd.exercises.map((id, i) => `<div class="row"><div class="mid"><div class="t">${esc(exOf(id)?.name || id)}</div><div class="s">${esc(T.muscleLabel(exOf(id)?.muscle))}</div></div>
        <button class="mini" data-pmv="${i}:-1" aria-label="Move up" ${i ? '' : 'disabled'}>${I.up}</button><button class="mini" data-pmv="${i}:1" aria-label="Move down" ${i < pd.exercises.length - 1 ? '' : 'disabled'}>${I.down}</button><button class="mini" data-prm="${i}" aria-label="Remove">${I.x}</button></div>`).join('')}</div>`
      : `<p class="hint">${pd.focus.length ? 'No exercises yet. Add them, or fill in suggestions for these muscles.' : 'A rest day. Pick muscles to make it a training day.'}</p>`}
    ${pd.focus.length ? `<button class="btn" data-psug style="margin-top:12px">Suggest exercises for ${esc(T.focusLabel(pd))}</button>` : ''}
    ${offer() ? `<div class="check ${both ? 'on' : ''}" data-pboth style="margin-top:14px"><span class="box">${both ? I.check : ''}</span><div><div class="t">Save to ${esc(twinNames)} too</div><div class="s">Keeps your ${esc(T.focusLabel(pd))} days the same.</div></div></div>` : ''}
    <div class="btn-row stick"><button class="btn accent" data-psave>Save ${esc(name)}${offer() && both ? ` & ${esc(twinNames)}` : ''}</button></div>`;
  const sh = openSheet(name, body()); const el = $('.sheet-body', sh);
  const redraw = () => { setHTML(el, body()); };
  sh.addEventListener('click', (ev) => {
    const f = ev.target.closest('[data-pf]'); if (f) { const k = f.dataset.pf; pd.focus = pd.focus.includes(k) ? pd.focus.filter((x) => x !== k) : [...pd.focus, k]; return redraw(); }
    if (ev.target.closest('[data-prest]')) { pd.focus = []; pd.exercises = []; return redraw(); }
    if (ev.target.closest('[data-padd]')) return pickExercise((id) => { if (!pd.exercises.includes(id)) pd.exercises.push(id); redraw(); }, { title: `Add to ${name}` });
    const mv = ev.target.closest('[data-pmv]'); if (mv) { const [i, dir] = mv.dataset.pmv.split(':').map(Number); const j = i + dir; [pd.exercises[i], pd.exercises[j]] = [pd.exercises[j], pd.exercises[i]]; return redraw(); }
    const rm = ev.target.closest('[data-prm]'); if (rm) { pd.exercises.splice(Number(rm.dataset.prm), 1); return redraw(); }
    if (ev.target.closest('[data-psug]')) {
      for (const id of E.suggestFor(pd.focus)) if (!pd.exercises.includes(id)) pd.exercises.push(id);
      return redraw();
    }
    if (ev.target.closest('[data-pboth]')) { both = !both; return redraw(); }
    if (ev.target.closest('[data-psave]')) {
      const too = offer() && both; t.plan[w] = pd; if (too) for (const x of twins) t.plan[x] = copy(pd);
      closeSheet(); commit(`${name}${too ? ` & ${twinNames}` : ''} saved: ${T.focusLabel(pd)}`);
    }
  });
}

function progressSheet(id) {
  const t = TR(), ex = exOf(id), kind = T.logKind(ex), hist = T.exerciseHistory(t, id);
  const pts = hist.map((h) => ({ date: h.date, kg: kind === 'cardio' ? h.min : h.best || h.top?.reps || 0 })).filter((p) => p.kg > 0);
  const what = kind === 'cardio' ? 'Minutes per session' : kind === 'weights' || kind === 'functional' ? 'Best estimated 1-rep max (kg)' : 'Best set (reps or kg)';
  openSheet(ex?.name || 'Progress', `
    ${pts.length > 1 ? `<div class="card"><div class="eyebrow">${what}</div>${WC.weightChartSvg(pts, { max: 30 })}</div>` : '<p class="lead">Log this exercise a couple of times to see a chart.</p>'}
    ${hist.length ? `<div class="list" style="margin-top:12px">${hist.slice().reverse().slice(0, 30).map((h) => `<button class="row" data-act="t-open" data-d="${h.date}"><div class="mid"><div class="t">${esc(fmtDay(h.date))}</div><div class="s">${kind === 'cardio' ? `${h.min} min${h.km ? `, ${h.km} km` : ''}` : `${h.sets} sets${h.top ? `, top ${h.top.kg ? `${h.top.kg} kg × ` : ''}${h.top.reps}` : ''}${h.volume ? `, ${nf0.format(h.volume)} kg` : ''}`}</div></div>${h.best ? `<div class="amt">${h.best} kg</div>` : ''}</button>`).join('')}</div>` : ''}
    <div class="btn-row"><button class="btn accent" data-act="close-sheet">Done</button></div>`);
}

/** The day's workout, starting it from the plan if there isn't one yet. */
function ensureSession(d, { empty = false } = {}) {
  const t = TR();
  return (t.sessions[d] ||= T.newSession(t, d, { empty }));
}

document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act^="t-"]');
  if (!el) return;
  const t = TR(), d = el.dataset.d || trainDay(), s = t.sessions[trainDay()];
  const i = Number(el.dataset.i), j = Number(el.dataset.s);
  switch (el.dataset.act) {
    case 't-shift': { const n = C.addDays(trainDay(), Number(el.dataset.n)); ui.tday = n === lifeToday() ? null : n; render(); break; }
    case 't-open': closeAllSheets(); ui.tday = d === lifeToday() ? null : d; if (ui.tab !== 'train') openTab('train'); else { render(); window.scrollTo(0, 0); } break;
    case 't-start': { if (!ensureSession(trainDay(), { empty: !!el.dataset.empty })) break; commit(trainDay() > lifeToday() ? 'Change anything, it saves by itself' : 'Workout started'); break; }
    case 't-unplan': { const day = trainDay(), was = t.sessions[day], swap = t.swaps?.[day]; if (!was) break; delete t.sessions[day]; if (swap) delete t.swaps[day]; commit();
      toast(`${fmtDay(day)} is back to your plan`, { label: 'Undo', run: () => { t.sessions[day] = was; if (swap) t.swaps[day] = swap; commit(); } }); break; }
    case 't-add': pickExercise((id) => { const ses = ensureSession(trainDay(), { empty: true }); if (!ses) return; ses.items.push(T.newItem(t, id, trainDay())); commit(`${exOf(id)?.name} added`); }); break;
    case 't-addset': { const it = s?.items[i]; if (!it) break; const prev = it.sets.at(-1); it.sets.push({ kg: prev?.kg ?? null, reps: prev?.reps ?? null, sec: prev?.sec ?? null, done: false }); S.save(state); render(); sendSoon(); break; }
    case 't-rmset': { const it = s?.items[i]; if (!it) break; it.sets.splice(j, 1); S.save(state); render(); sendSoon(); break; }
    case 't-done': {
      const it = s?.items[i]; if (!it) break;
      if (j < 0) it.done = !it.done; else { const set = it.sets[j]; set.done = !set.done; if (set.done) X.play('success'); }
      S.save(state); render(); sendSoon(); break;
    }
    case 't-rmex': {
      if (!s) break; const [gone] = s.items.splice(i, 1); S.save(state); render(); sendSoon();
      toast(`${exOf(gone.ex)?.name || 'Exercise'} removed`, { label: 'Undo', run: () => { s.items.splice(i, 0, gone); commit(); } }); break;
    }
    case 't-finish': {
      if (!s) break; const ss = T.sessionStats(t, s, bodyKg());
      if (!ss.sets && !ss.exercises) { warn('Tick at least one set first'); break; }
      s.finished = true; t.attendance[trainDay()] = 'present';
      const prs = T.personalRecords(t, trainDay());
      commit(`Workout done: ${ss.sets} set${ss.sets === 1 ? '' : 's'}, ${nf0.format(ss.volume)} kg${prs.length ? `, ${prs.length} new best` : ''}`); break;
    }
    case 't-att': {
      const v = el.dataset.v;
      if (t.attendance[d] === v) delete t.attendance[d]; else t.attendance[d] = v;
      commit(t.attendance[d] ? `${fmtDay(d)}: ${v}` : `${fmtDay(d)}: not marked`); break;
    }
    case 't-switch': switchSheet(trainDay()); break;
    case 't-planday': planDaySheet(Number(el.dataset.w)); break;
    case 't-reset': if (await ask('Reset your week?', 'Monday chest & triceps, Tuesday back & biceps, Wednesday legs, Thursday chest & triceps, Friday back & biceps, Saturday shoulders & arms, Sunday rest. Your logged workouts stay.', 'Reset')) { t.plan = E.defaultPlan(); commit('Week reset to your split'); } break;
    case 't-progress': { // the ones you've done, latest first
      const done = [...new Set(Object.keys(t.sessions).sort().reverse().flatMap((x) => t.sessions[x].items.map((it) => it.ex)))].map(exOf).filter(Boolean);
      pickExercise((id) => progressSheet(id), { title: 'Exercise progress', first: done });
    } break;
  }
});
document.addEventListener('t-add', () => { const b = document.createElement('button'); b.dataset.act = 't-add'; b.hidden = true; document.body.append(b); b.click(); b.remove(); });
// Typing a weight, reps, seconds or minutes keeps it as you type. It used to be kept only when the field was left, and on
// iPhone ticking a set doesn't leave the field, so the number you had just typed could vanish.
const saveSoon = Object.assign(() => { clearTimeout(saveSoon.t); saveSoon.t = setTimeout(saveSoon.now, 500); }, { t: null, now() { if (!saveSoon.t) return; clearTimeout(saveSoon.t); saveSoon.t = null; S.save(state); sendSoon(); } });
document.addEventListener('input', (ev) => {
  const inp = ev.target.closest('[data-tf]'); if (!inp) return;
  const s = TR().sessions[trainDay()]; const it = s?.items[Number(inp.dataset.ti)]; if (!it) return;
  const raw = inp.value.replace(',', '.').trim(); const v = raw === '' ? null : Math.max(0, Number(raw) || 0);
  const j = Number(inp.dataset.ts);
  if (j < 0) it[inp.dataset.tf] = v; else if (it.sets[j]) it.sets[j][inp.dataset.tf] = v;
  saveSoon();
});

// ================================================================ PIN
/**
 * A passcode field that uses the phone's own number keyboard. The dots are drawn from what has been typed;
 * the real input sits invisibly over them, so a tap on the dots opens the keyboard. (A custom on-screen pad
 * was slower than the system one, and the system keyboard works with hardware keyboards too.)
 */
function pinPad(id) {
  return `<div class="pin-wrap"><div class="pin-dots" id="${id}-dots">${'<i></i>'.repeat(4)}</div>
    <input class="pin-input" id="${id}-in" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Passcode, 4 digits"></div>`;
}
function wirePad(root, id, onComplete) {
  const dots = $(`#${id}-dots`, root), inp = $(`#${id}-in`, root);
  let busy = false;
  const draw = () => $$('i', dots).forEach((d, k) => d.classList.toggle('on', k < inp.value.length));
  const focus = () => { try { inp.focus({ preventScroll: true }); } catch { inp.focus(); } };
  inp.addEventListener('input', async () => {
    inp.value = inp.value.replace(/\D/g, '').slice(0, 4);
    draw();
    if (inp.value.length < 4 || busy) return;
    busy = true;
    const ok = await onComplete(inp.value);
    inp.value = ''; draw(); busy = false;
    if (ok === false) { dots.classList.add('shake'); setTimeout(() => dots.classList.remove('shake'), 400); }
    focus(); // keep the keyboard up for the next try
  });
  return { focus, input: inp };
}
function renderLock() {
  let el = $('.lock#lock');
  if (!ui.locked || !state.settings.pinHash) { el?.remove(); return; }
  if (el) return;
  el = document.createElement('div'); el.className = 'lock'; el.id = 'lock';
  el.innerHTML = `<div class="logo"><img src="icons/icon-192.png" alt="Balance"></div><h2>Balance</h2><div class="sub">Enter passcode</div>${pinPad('lk')}`;
  document.body.append(el);
  let tries = 0;
  const pad = wirePad(el, 'lk', async (pin) => {
    if ((await S.hashPin(pin)) === state.settings.pinHash) { ui.locked = false; X.play('unlock'); el.id = ''; el.classList.add('out'); setTimeout(() => el.remove(), 330); return true; }
    X.play('error');
    tries++; if (tries >= 3) $('.sub', el).textContent = 'Wrong passcode. Forgot it? Clear this site’s data, then restore a backup.'; else $('.sub', el).textContent = 'Wrong passcode, try again';
    return false;
  });
  el.addEventListener('pointerdown', () => pad.focus()); // a tap anywhere opens the keyboard
  pad.focus();
  // iPhone only opens the keyboard from a tap; if it didn't open by itself, say what to do
  setTimeout(() => { if (el.isConnected && document.activeElement !== pad.input) { const sub = $('.sub', el); if (sub && sub.textContent === 'Enter passcode') sub.textContent = 'Tap to enter your passcode'; } }, 400);
}
function setPinFlow(done) {
  const sh = openSheet('Set a passcode', `<div class="pin-set"><p class="lead" id="pin-msg">Choose 4 digits</p>${pinPad('sp')}</div>`);
  let first = null;
  const pad = wirePad(sh, 'sp', async (pin) => {
    if (!first) { first = pin; $('#pin-msg', sh).textContent = 'Enter it again'; return true; }
    if (pin !== first) { X.play('error'); first = null; $('#pin-msg', sh).textContent = "Didn't match. Choose 4 digits"; return false; }
    state.settings.pinHash = await S.hashPin(pin); S.save(state); closeSheet(); toast('Passcode on'); done?.(); return true;
  });
  pad.focus(); // still inside the tap that opened the sheet, so the keyboard comes up
  sh.addEventListener('pointerdown', (e) => { if (e.target.closest('.pin-wrap')) pad.focus(); });
}

// ================================================================ events
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const inSheet = !!el.closest('.sheet');
  switch (act) {
    case 'tab': openTab(el.dataset.tab); break;
    case 'open-app': { const day = el.dataset.day; openTab(APPS[el.dataset.app].tabs[0][0], { push: !ui.tab }); if (day && day !== lifeToday()) { ui.hday = day; render(); } break; }
    case 'go-apps': goApps(); break;
    case 'open-settings': openTab('settings', { push: !ui.tab }); break;
    case 'goto-ledger': ui.period = 'month'; ui.filter = el.dataset.filter; openTab('ledger'); break;
    case 'period': ui.period = el.dataset.v; render(); break;
    case 'filter': ui.filter = el.dataset.v; render(); break;
    case 'new-entry': if (appOf(ui.tab) === 'food') pickFood({ day: healthDay() }); else if (appOf(ui.tab) === 'train') document.dispatchEvent(new CustomEvent('t-add')); else entrySheet(null); break;
    case 'open-entry': { const e = byId(state.entries, el.dataset.id); if (e?.health) { closeAllSheets(); openHealthDay(e.health.day); } else if (e) { if (inSheet) closeAllSheets(); entrySheet(e); } break; }
    case 'search': openSearch(); break;
    case 'lock-now':
      if (state.settings.pinHash) { closeAllSheets(); ui.locked = true; renderLock(); X.play('off'); }
      else setPinFlow(() => render());
      break;
    case 'check-update': {
      toast('Checking for updates…');
      try {
        const res = await fetch(`./sw.js?check=${Date.now()}`, { cache: 'no-store' });
        const live = (await res.text()).match(/VERSION = 'ledger-([^']+)'/)?.[1];
        if (live && live === S.VERSION) { toast(`You're on the latest version (${S.VERSION})`); X.play('success'); break; }
        const reg = await navigator.serviceWorker?.getRegistration();
        await reg?.update();
        // throw away the old offline copy so the reload can only get the new files
        for (const k of await caches.keys()) if (k.startsWith('ledger-')) await caches.delete(k);
        toast(`Updating to ${live || 'the latest version'}…`);
        setTimeout(() => location.reload(), 600);
      } catch { warn('Couldn’t reach the internet. Try again when you’re online.'); }
      break;
    }
    case 'dismiss-passcode': try { localStorage.setItem('ledger.passcodeHint', '1'); } catch { /* ignore */ } render(); break;
    case 'toggle-hide': state.settings.hideAmounts = !state.settings.hideAmounts; commit(); break;
    case 'set-theme': {
      const flip = () => { state.settings.theme = el.dataset.v; S.save(state); render(); };
      if (document.startViewTransition && !reducedMotion()) { const vt = document.startViewTransition(flip); vt.ready?.catch(() => {}); vt.finished?.catch(() => {}); } else flip();
      break;
    }
    case 'dismiss-install': try { localStorage.setItem(hintKey, '1'); } catch { /* ignore */ } render(); break;
    case 'toggle-silent': state.settings.soundSilent = state.settings.soundSilent !== true; S.save(state); render(); X.play('success'); break;
    case 'toggle-sound': state.settings.sound = state.settings.sound === false; S.save(state); render(); X.play('success'); break;
    case 'close-sheet': if (!el.closest('.sheet-body') || el.classList.contains('btn')) closeSheet(); break;
    case 'safe-help': {
      const sf = C.safeToSpend(state);
      openSheet('Safe to spend', `<p class="lead">${sf.usedBudget ? `Your monthly budget, minus what you've already spent this month, split evenly over the ${sf.daysLeft} days left (today included).` : `Your balance at the start of today, split evenly over the ${sf.daysLeft} days left in the month (today included).`}</p>
        <p class="lead">Spend less today and tomorrow's number goes up. ${sf.usedBudget ? '' : 'Set a budget to plan around a fixed amount instead.'}</p>
        <div class="btn-row"><button class="btn" data-act="settings-page" data-page="money">${sf.usedBudget ? 'Change budget' : 'Set a budget'}</button><button class="btn accent" data-act="close-sheet">Got it</button></div>`);
      break;
    }
    case 'transfer': transferSheet(); break;
    case 'new-account': await addTag('accounts'); break;
    case 'open-account': accountSheet(el.dataset.id); break;
    case 'rename-account': await renameTag('accounts', el.dataset.id); swapNext = true; accountSheet(el.dataset.id); break;
    case 'delete-account': { const before = state.accounts.length; await removeTag('accounts', el.dataset.id); if (state.accounts.length < before) closeAllSheets(); break; }
    case 'new-person': await addTag('people'); break;
    case 'settle': {
      const p = byId(state.people, el.dataset.id);
      const ps = C.peopleSummary(state).find((x) => x.id === p.id);
      const v = await prompt1(`${p.name} paid you back`, 'Amount received', String(ps.owes / 100), { inputmode: 'decimal', ok: 'Log it' });
      const amt = v && amtOf(v);
      if (amt > 0) { state.entries.push({ id: S.uid(), createdAt: Date.now(), type: 'received', settles: true, personId: p.id, amount: amt, method: 'upi', date: today(), time: nowTime(), accountId: state.accounts[0].id, note: `${p.name} paid back` }); commit(`${rs(amt)} from ${p.name} logged`, 'income'); }
      break;
    }
    case 'pay-person': { const p = byId(state.people, el.dataset.id); payFlow({ vpa: p.vpa, name: p.name, personId: p.id }); break; }
    case 'pay-new': {
      const raw = $('#pay-vpa').value;
      const parsed = C.parseUpi(raw);
      if (!parsed) { warn('Enter a UPI ID like name@okaxis'); $('#pay-vpa').focus(); break; }
      const known = state.people.find((p) => p.vpa && p.vpa.toLowerCase() === parsed.vpa.toLowerCase());
      payFlow({ ...parsed, name: parsed.name || known?.name || '', personId: known?.id });
      break;
    }
    case 'settings-page': swapNext = sheetStack.length > 0; settingsPage(el.dataset.page); break;
    case 'rewind': swapNext = sheetStack.length > 0; openRewind(); break;
    case 'onboard': {
      state.settings.openingCash = amtOf($('#w-cash').value);
      state.settings.openingBank = amtOf($('#w-bank').value);
      state.settings.onboarded = true; lastBalance = C.balances(state).total; commit('Your ledger is ready'); window.scrollTo(0, 0);
      break;
    }
  }
});
// small taps for pickers, keys and tabs (bigger moments play their own sound)
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('.key, .pad button, .tab, .chip, .opt, .seg button, .cat, .check, [data-switch], [role="switch"], .more-btn, .icon-btn, .app-card, .qa');
  if (!t) return;
  X.play(t.matches('.key, .pad button') ? 'key' : t.matches('.app-card') ? 'open' : t.matches('[data-act="go-apps"]') ? 'close' : t.matches('.tab') ? 'tab' : t.matches('.check, [data-switch], [role="switch"]') ? (t.querySelector('.on, .switch.on') || t.classList.contains('on') ? 'off' : 'on') : 'tick');
}, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetStack.length) closeSheet(); });
// back gesture / back button: a hash that isn't a tab means the launcher
const followHash = () => { const t = location.hash.slice(1); const next = TABS.includes(t) ? t : null; if (next !== ui.tab) { closeAllSheets(); ui.pushed = !!next && !ui.tab; ui.tab = next; ui.hday = null; render(); window.scrollTo(0, 0); } };
addEventListener('hashchange', followHash);
addEventListener('popstate', followHash);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    ui.hiddenAt = Date.now();
    saveSoon.now(); snapNow();
    if (sendTimer) sendNow({ leaving: true }); // logged something and left straight away
    // "Lock immediately": put the lock up as the app leaves, so the app switcher never shows your numbers
    if (state.settings.pinHash && Number(state.settings.lockAfter) === 0) { ui.locked = true; renderLock(); }
    return;
  }
  if (state.settings.pinHash && ui.hiddenAt && Date.now() - ui.hiddenAt >= (state.settings.lockAfter ?? 60) * 1000) { ui.locked = true; renderLock(); }
  checkPendingPay();
  catchUp();
});
// follow the phone between light and dark when Appearance is on Auto
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (state.settings.theme === 'auto') render(); });

// ================================================================ recurring bills
/**
 * Everything that depends on the date. The installed app is usually resumed, not reloaded, so this runs
 * when it comes back to the front and at midnight: bills that fell due, health days to settle, and a
 * redraw if the day changed (otherwise "today" and "safe to spend" kept showing yesterday).
 */
function catchUp() {
  postRecurring();
  settleHealth();
  refreshLink();
  if (syncPlanGoal()) { S.save(state); if (!sheetStack.length) render(); } // a new day, a new share of the plan
  if (ui.day !== today() + lifeToday() && !sheetStack.length) { ui.hday = null; render(); }
}
function postRecurring({ boot = false } = {}) {
  const due = C.dueRecurring(state);
  for (const d of due) {
    const r = byId(state.recurring, d.recurringId);
    state.entries.push({ id: S.uid(), createdAt: Date.now(), type: 'spent', amount: r.amount, method: r.method, accountId: r.accountId, categoryId: r.categoryId, note: r.name, date: d.date, time: '09:00', recurringId: r.id });
    r.lastPosted = d.month;
  }
  if (!due.length) return;
  S.save(state);
  lastBalance = C.balances(state).total;
  if (!boot && !sheetStack.length) render();
  setTimeout(() => toast(`${due.length} recurring bill${due.length === 1 ? '' : 's'} added`), 600);
}

// ================================================================ hide amounts
// With "hide amounts" on, every run of digits on screen is wrapped and drawn as four dots of one fixed width: balances,
// counts, dates, times, totals in sentences, sheets, search results and toasts alike.
// Digits you're typing into a field and the keys of the passcode pad / calculator stay readable.
const DIGITS = /[₹+−-]?\d[\d,.:]*%?/g;
const SKIP = '.dg, .pad, .keys, .key, input, textarea, select, script, style, svg, .money, [data-act=period], [data-ml], [data-sv]'; // buttons that are only an amount have to stay readable
function maskDigits(root) {
  if (!state.settings.hideAmounts || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (/\d/.test(n.nodeValue) && !n.parentElement?.closest(SKIP)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  });
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const frag = document.createDocumentFragment(); let last = 0; const t = n.nodeValue;
    t.replace(DIGITS, (m, i) => {
      if (i > last) frag.append(t.slice(last, i));
      const sp = document.createElement('span'); sp.className = 'dg'; sp.textContent = m; frag.append(sp);
      last = i + m.length; return m;
    });
    if (last < t.length) frag.append(t.slice(last));
    n.replaceWith(frag);
  }
}
new MutationObserver((muts) => {
  if (!state.settings.hideAmounts) return;
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType === 1 && !n.closest(SKIP)) maskDigits(n);
    else if (n.nodeType === 3 && n.parentElement && !n.parentElement.closest(SKIP)) maskDigits(n.parentElement);
  }
}).observe(document.body, { childList: true, subtree: true });

// ================================================================ keyboard
// When the iPhone keyboard opens, the visible area shrinks but fixed elements stay put behind it.
// Track the visible area so sheets sit just above the keyboard instead of jumping under it.
if (window.visualViewport) {
  const vv = window.visualViewport, root = document.documentElement.style;
  let kb = -1, h = -1, queued = false;
  const fit = () => {
    queued = false;
    const gap = Math.round(innerHeight - vv.height - vv.offsetTop), k = gap > 60 ? gap : 0, vh = Math.round(vv.height); // small gaps are toolbars, not a keyboard
    if (Math.abs(k - kb) < 3 && Math.abs(vh - h) < 3) return; // this fires on every scroll frame; ignore the wobble
    kb = k; h = vh;
    root.setProperty('--kb', `${kb}px`); root.setProperty('--vvh', `${h}px`);
    const el = document.activeElement, sh = sheetStack.at(-1)?.sh; // keep the field you're typing in above the keyboard
    if (kb && sh?.contains(el)) { const a = el.getBoundingClientRect(), b = sh.getBoundingClientRect(); if (a.bottom > b.bottom - 8 || a.top < b.top) el.scrollIntoView({ block: 'center' }); }
  };
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(fit); } };
  vv.addEventListener('resize', soon); vv.addEventListener('scroll', soon); fit();
}

// ================================================================ boot
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
postRecurring({ boot: true });
lastBalance = C.balances(state).total;
importStepsFromLink();
const oldInjuries = H.payOldInjuries(state.health);
settleHealth({ quietRender: true, note: oldInjuries ? `${rs(oldInjuries * state.health.reward)} added for ${oldInjuries} injury day${oldInjuries === 1 ? '' : 's'}` : '' });
if (syncPlanGoal()) S.save(state);
render();
checkPendingPay();
scheduleMidnight();
refreshLink();
setInterval(() => { if (!document.hidden) refreshLink(); }, 5 * 60 * 1000);
// ================================================================ updates
// A home-screen app on iPhone usually resumes from memory instead of reloading, so it would
// never notice a new version. Check whenever it comes to the front, and reload into the new
// version as soon as it's installed (but never while you're halfway through filling in a sheet).
function applyUpdate() {
  reloadWhenFree = true;
  if (sheetStack.length || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.nodeName)) return; // tried again when the sheet closes or the field is left
  saveSoon.now(); snapNow(); location.reload();
}
document.addEventListener('focusout', () => { if (reloadWhenFree) setTimeout(applyUpdate, 400); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) applyUpdate(); });
}
// Say so once after an update, so it's clear which version is running.
try {
  const seen = localStorage.getItem('ledger.version');
  if (seen && seen !== S.VERSION) setTimeout(() => toast(`Updated to version ${S.VERSION}`), 700);
  localStorage.setItem('ledger.version', S.VERSION);
} catch { /* ignore */ }
window.__ledger = { get state() { return state; }, C, S, X };
