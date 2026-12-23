// The link to your own health dashboard: sends food and training, gets WHOOP's steps back.
// The first half is pure (tested); the network half only runs once you've connected.
// The key lives apart from your data, so backups never contain it.
import { addDays, isoDate } from './calc.js';
import * as H from './health.js';
import * as N from './nutrition.js';
import * as T from './training.js';
import { exerciseById } from './exercises.js';

const KEY = 'ledger.link';
export const loadLink = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
export const saveLink = (l) => { try { if (l) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY); } catch { /* storage full: tried again next time */ } };

/** Reads what the dashboard's copy button gives: its address and a one-time code. Null if either is missing. */
export function parsePair(text, { local = false } = {}) {
  const t = String(text || '').trim();
  const url = t.match(/(?:https:\/\/)?((?:[a-z0-9-]+\.)+workers\.dev)(?![a-z0-9.-])/i)?.[1];
  const dev = local && t.match(/http:\/\/(?:localhost|127\.0\.0\.1):\d+/)?.[0];
  const rest = t.replace(url || dev || '', ' ');
  const code = rest.match(/(?:^|[^A-Z0-9])([A-Z0-9]{5})-?([A-Z0-9]{5})(?![A-Z0-9])/i);
  return (url || dev) && code ? { url: dev || `https://${url.toLowerCase()}`, code: (code[1] + code[2]).toUpperCase() } : null;
}

/**
 * The day Health, Food and Training are in. Without WHOOP it's the calendar day. With WHOOP the day only changes
 * once WHOOP says you woke up, however late that is. Until WHOOP has been asked since midnight, it's still yesterday.
 * If WHOOP is a whole day behind or can't be reached for that long (strap off, no internet), the calendar takes over.
 */
export function lifeDay(link, now = new Date()) {
  const cal = isoDate(now), before = addDays(cal, -1);
  if (!link?.token || !link.since || link.woke === cal) return cal;
  return link.currentDay === before || (link.currentDay < before && link.at && isoDate(new Date(link.at)) === before) ? before : cal;
}

/** The day the money rules treat as unfinished: the day you're in, and yesterday too until WHOOP has been asked. Days settled before you connected stay settled. */
export function settleDay(link, now = new Date()) {
  const cal = isoDate(now), asked = link?.at && isoDate(new Date(link.at)) === cal;
  const d = link?.token && link.since && link.woke !== cal && !asked ? addDays(cal, -1) : lifeDay(link, now);
  return link?.since > d ? link.since : d;
}

const settled = (state, d) => !!state.health.days[d]?.rules || state.entries.some((e) => e.health?.day === d);
/** The first day WHOOP decides: the one you're in, unless Balance already settled it. */
export function firstDay(state, currentDay, cal = isoDate()) { return currentDay < cal && !settled(state, currentDay) ? currentDay : cal; }

/** Puts WHOOP's step counts on their days. Leaves alone: days before the link, settled days it didn't fill, counts you typed as final, and days whose steps don't count. */
export function applyWhoop(state, link, days, locked = () => false, now = Date.now()) {
  let n = 0;
  if (!link?.since) return n;
  for (const [d, w] of Object.entries(days || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < link.since || !Number.isFinite(w?.steps) || w.steps < 0 || locked(d)) continue;
    const day = state.health.days[d];
    if (day?.stepsFrom !== 'whoop' && day?.steps != null) {
      if (day.rules) continue;
      if (day.stepsFrom === 'typed' && H.stepsFinal(d, day, state.health.stepGoal)) continue;
    }
    const closed = !!w.closed, steps = Math.round(w.steps);
    if (day?.stepsFrom === 'whoop' && day.steps === steps && !!day.stepsClosed === closed) continue;
    Object.assign((state.health.days[d] ||= { steps: null, meals: [] }), { steps, stepsAt: now, stepsFrom: 'whoop', stepsClosed: closed }); n++;
  }
  return n;
}

/** Your goal weight and target pace (kg a week) as set on the dashboard. Null if there's nothing usable. */
export function goalsFrom(g) {
  const ok = (v, lo, hi) => (Number(v) >= lo && Number(v) <= hi ? Number(v) : null), goalKg = ok(g?.goalKg, 25, 300), paceKg = ok(g?.paceKg, 0.05, 3);
  return goalKg || paceKg ? { goalKg, paceKg } : null;
}
/** What WHOOP says you burn on a usual day: the average of the last 7 finished days before `today`. */
export function burnFrom(days, today) {
  const xs = Object.entries(days || {}).filter(([d, w]) => d < today && d >= addDays(today, -7) && w?.closed && w.burned > 0).map(([, w]) => w.burned);
  return xs.length ? { kcal: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), n: xs.length } : null;
}

/** What the dashboard gets for each day: food, water, weight and training. Never money, people or the passcode. */
export function payload(state, today) {
  const h = state.health, t = state.training, out = {};
  const weights = Object.fromEntries((h.weights || []).map((w) => [w.date, w.kg]));
  const dates = new Set([...Object.keys(h.days), ...Object.keys(h.water || {}), ...Object.keys(weights), ...Object.keys(t.sessions), ...Object.keys(t.attendance)]);
  for (const d of [...dates].filter((x) => x <= today).sort()) {
    const day = h.days[d] || {}, rules = day.rules || H.rulesFor(h, d), meals = day.meals || [], o = {};
    const kcal = N.eatenOf(day); if (kcal != null) o.kcal = kcal;
    if (meals.length) {
      const s = N.totals(meals); Object.assign(o, { protein: s.p, carbs: s.c, fat: s.f, fibre: s.fib });
      o.meals = meals.map((m) => ({ name: m.name, kcal: Number(m.kcal) || 0, ...(m.time ? { time: m.time } : {}) }));
    }
    const water = (h.water?.[d] || []).reduce((s, x) => s + x, 0); if (water) o.water = water;
    const burned = N.burnedOf(day); if (burned) o.burned = burned;
    if (weights[d]) o.weightKg = weights[d];
    if (meals.some((m) => m.cheat)) o.cheat = true;
    if (day.injury) o.injury = true;
    if (day.skip) o.skip = true;
    const ses = t.sessions[d], st = ses && T.sessionStats(t, ses, h.weights?.at(-1)?.kg || h.profile?.weightKg || 70);
    if (st?.exercises) {
      o.training = { label: T.dayLabel(t, d), sets: st.sets, volume: st.volume, minutes: st.minutes,
        items: ses.items.flatMap((i) => { const ex = exerciseById(i.ex, t.custom), s = T.itemStats(i, ex); return s.done ? [{ id: i.ex, name: ex?.name || i.ex, muscle: ex?.muscle || null, e1rm: s.best || null,
          sets: (i.sets || []).filter((x) => x.done).map((x) => ({ kg: Number(x.kg) || 0, reps: Number(x.reps) || 0, ...(x.sec ? { sec: Number(x.sec) } : {}) })), ...(i.min ? { min: Number(i.min) } : {}), ...(i.km ? { km: Number(i.km) } : {}) }] : []; }) };
    }
    const status = T.dayStatus(t, day, d, today); if (status === 'present' || status === 'absent') o.attendance = status;
    if (Object.keys(o).length) out[d] = { goalKcal: H.goalOf(day, rules), stepGoal: rules.stepGoal, ...o };
  }
  return out;
}

/** Your weekly gym plan, by weekday (0 = Sunday), for the dashboard's "next lift", plus coming days you changed and days of the last four weeks you switched. */
export function planPayload(t, today) {
  const list = (ids) => ids.map((id) => exerciseById(id, t.custom)).filter(Boolean).map((e) => ({ name: e.name, muscle: e.muscle }));
  const own = !today ? [] : [...Object.keys(t.sessions || {}).filter((d) => d >= today && t.sessions[d].items.length), ...Object.keys(t.swaps || {}).filter((d) => d >= T.addDay(today, -28))];
  const days = [...new Set(own)].sort().map((d) => { const s = t.sessions[d], ids = s?.items.length ? s.items.map((i) => i.ex) : T.planFor(t, d).exercises; return [d, { label: T.dayLabel(t, d), rest: !ids.length, exercises: list(ids) }]; });
  return Object.assign(Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((w) => { const p = t.plan?.[w] || { focus: [], exercises: [] };
    return [w, { label: T.focusLabel(p), rest: T.isRest(p), exercises: list(p.exercises) }]; })), days.length ? { days: Object.fromEntries(days) } : {});
}

const print = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); };
/** Days that changed since they were last sent. A day you emptied goes as {}. */
export function changed(all, sent = {}) {
  const days = {}, marks = {};
  for (const [d, v] of Object.entries(all)) { const m = print(JSON.stringify(v)); if (sent[d] !== m) { days[d] = v; marks[d] = m; } }
  for (const d of Object.keys(sent)) if (!all[d] && sent[d] !== '-') { days[d] = {}; marks[d] = '-'; }
  return { days, marks };
}

// ---------- network ----------
async function call(link, path, method = 'GET', data, opts = {}) {
  const res = await fetch(`${link.url}/api/balance/${path}`, { method, credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout?.(20000), ...opts,
    headers: { ...(link.token ? { Authorization: `Bearer ${link.token}` } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) }, body: data && JSON.stringify(data) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(j.error || `The dashboard answered ${res.status}.`), { status: res.status });
  return j;
}
export async function pair({ url, code }) { const { token } = await call({ url }, 'pair', 'POST', { code }); return { url, token, since: null, currentDay: null, sent: {} }; }
export const getSteps = (link) => call(link, 'steps');
/** Sends changed days, 100 at a time, noting each batch as it lands so a dropped connection never loses its place. */
export async function send(link, all, { leaving = false, plan = null } = {}) {
  const { days, marks } = changed(all, link.sent), list = Object.keys(days);
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100), data = { days: Object.fromEntries(part.map((d) => [d, days[d]])) };
    await call(link, 'days', 'PUT', data, leaving && JSON.stringify(data).length < 60000 ? { keepalive: true } : {});
    link.sent = { ...link.sent, ...Object.fromEntries(part.map((d) => [d, marks[d]])) }; saveLink(link);
  }
  // the plan goes last, so a plan that won't send can never hold up your food
  const planMark = plan && !leaving && print(JSON.stringify(plan));
  if (!planMark || link.sentPlan === planMark) return list.length;
  await call(link, 'plan', 'PUT', { plan }); link.sentPlan = planMark; saveLink(link);
  return list.length + 1;
}
