// Steps + food rules that move money in the ledger. Pure logic: no DOM, no storage.
//
// Each finished day (from the start date up to yesterday) that has a step count gets settled:
//   • steps ≥ goal                                  → reward  (+₹500 by default)
//   • steps < goal  OR  overate (cheat meal, or calories ≥ goal + margin) → ONE penalty (−₹1,000 by default)
// Missing steps and overeating on the same day still cost one penalty, never two.
// Injury days: steps never count and nothing is fined. Whether the reward is added is your choice for that day (day.injuryPay).
// The rules in force on the day it's first settled are frozen onto that day, so changing
// the rules later only affects future days. Editing a settled day (say, adding a meal you
// forgot) re-settles it with its frozen rules.
import { addDays, isoDate, parseDate } from './calc.js';

export const REWARD_SOURCE = { id: 'src_fitness', name: 'Fitness reward' };
export const PENALTY_CATEGORY = { id: 'cat_fitness', name: 'Fitness penalty', icon: '🏃' };

export function defaultHealth() {
  return {
    enabled: false,
    startDate: null,         // first day the rules count
    stepGoal: 10000,
    calorieGoal: 2000,       // kcal per day
    overMargin: 500,         // overeating = calories ≥ goal + this
    injuryCut: 500,          // an injury day's calorie goal is this much lower
    reward: 50000,           // paise
    penalty: 100000,         // paise
    method: 'upi',           // 'upi' moves the bank balance, 'cash' moves cash in hand
    accountId: null,         // bucket the money lands in (first account if empty)
    profile: null,           // { sex, age, heightCm, weightKg, bodyFat, activity, goal, pace }
    diet: ['veg', 'egg', 'nonveg'], // which kinds of food the picker shows
    autoGoal: true,          // calorie goal follows the target from the profile
    weights: [],             // [{ date, kg }]
    foods: [],               // your scanned / label / hand-made foods
    recipes: [],             // meals you make: { id, name, servings, items }
    water: {},               // 'YYYY-MM-DD': [ml, ml, …]
    plan: null,              // weight goal: { startKg, startDate, targetKg, targetDate, exerciseKcal, exerciseDays, sundayKcal, apply }
    planSunday: null,        // calorie goal for Sundays while a plan with a different Sunday is driving the goal
    days: {},                // 'YYYY-MM-DD': { steps, stepsAt, stepsFrom, meals: [{ id, name, kcal, time, cheat }], rules?, skip?, injury?, injuryPay? }
  };
}

// cheatNoSteps: from 2.6, a cheat-meal day is fined and settles without steps (steps can't earn the reward).
// Days settled before keep the rules frozen onto them, which don't have it, so past money doesn't change.
export const rulesOf = (h) => ({ stepGoal: h.stepGoal, calorieGoal: h.calorieGoal, overMargin: h.overMargin, reward: h.reward, penalty: h.penalty, cheatNoSteps: true, injuryCut: h.injuryCut ?? 500 });
export const isSunday = (date) => parseDate(date).getDay() === 0;
/** The rules for one date. A weight plan can give Sundays their own calorie goal; everything else is the same every day. */
export function rulesFor(h, date) {
  const r = rulesOf(h);
  if (date && h.planSunday && h.plan?.apply && isSunday(date)) r.calorieGoal = h.planSunday;
  return r;
}
/** The day's calorie goal: an injury day's is lower (500 kcal by default), since you move less. */
export const goalOf = (day, rules) => (day?.injury ? Math.max(0, rules.calorieGoal - (rules.injuryCut ?? 500)) : rules.calorieGoal);
export const caloriesOf = (day) => (day?.meals || []).reduce((s, m) => s + (Number(m.kcal) || 0), 0);

/** What a day earns or costs under the given rules. Works for unfinished days too (a preview). */
export function verdict(day, rules) {
  const steps = day?.steps ?? null;
  const kcal = caloriesOf(day);
  const cheat = (day?.meals || []).some((m) => m.cheat);
  const stepsKnown = steps != null;
  const stepsMet = stepsKnown && steps >= rules.stepGoal;
  const goal = goalOf(day, rules);
  const over = goal > 0 ? kcal - goal : 0;
  const overByCalories = goal > 0 && over >= rules.overMargin;
  const overate = cheat || overByCalories;
  const skipped = !!day?.skip;              // you took this day out: nothing counts
  const injured = !!day?.injury && !skipped; // injury day: no fine, a lower calorie goal, and the reward only if you said yes
  const noRules = skipped || injured, injuryPay = injured && !!day.injuryPay;
  const cheatDay = cheat && !!rules.cheatNoSteps; // the fine is already counted, so steps don't count either way
  const stepsCount = stepsKnown && !cheatDay && !noRules;
  const reward = injuryPay || (stepsCount && stepsMet) ? rules.reward : 0;
  const penalty = noRules ? 0 : (stepsCount && !stepsMet) || overate ? rules.penalty : 0;
  const reasons = [];
  if (!noRules) {
    if (stepsCount && !stepsMet) reasons.push('missed steps');
    if (cheat) reasons.push('cheat meal');
    if (overByCalories) reasons.push(`${over} kcal over`);
  }
  return { steps, stepsKnown, stepsMet, kcal, goal, cheat, cheatDay, skipped, injured, injuryPay, over, overByCalories, overate, reward, penalty, net: reward - penalty, reasons };
}

/**
 * Is this day's step count the final one? A count synced early in the day (say 4,000 at 3 PM)
 * can only go up, so it's final if it already meets the goal, or if it was taken at 11:30 PM
 * or later. Otherwise the day waits for a later sync instead of being fined on half a day.
 */
export function stepsFinal(date, day, stepGoal) {
  if (day?.skip || day?.injury) return true; // a skipped or injury day needs no steps
  // a cheat-meal day settles with its fine without waiting for steps (under the rules that say so)
  if ((day?.meals || []).some((m) => m.cheat) && (!day.rules || day.rules.cheatNoSteps)) return true;
  if (day?.steps == null) return false;
  if (day.steps >= stepGoal) return true;
  if (day.stepsFrom === 'whoop') return !!day.stepsClosed; // final once WHOOP closes the day, when you fall asleep
  if (!day.stepsAt) return true;
  const cutoff = parseDate(date); cutoff.setHours(23, 30, 0, 0);
  return day.stepsAt >= cutoff.getTime();
}

/**
 * The yes / no for an injury day's reward arrived on 22 December 2026. Injury days from before that never had the
 * choice, so they get the reward, once. After this it is only ever what you tap. Returns how many days it added.
 */
export function payOldInjuries(h) {
  if (!h?.enabled || !h.startDate || h.oldInjuriesPaid) return 0;
  h.oldInjuriesPaid = true;
  let n = 0;
  for (const [d, day] of Object.entries(h.days)) if (d >= h.startDate && d < '2026-12-22' && day.injury && !day.skip && !day.injuryPay) { day.injuryPay = true; n++; }
  return n;
}

/** Days from the start date up to yesterday that still have no step count (newest first). */
export function waitingDays(health, today = isoDate()) {
  if (!health?.enabled || !health.startDate) return [];
  const out = [];
  for (let d = addDays(today, -1); d >= health.startDate && out.length < 60; d = addDays(d, -1)) {
    const day = health.days[d];
    if (!stepsFinal(d, day, day?.rules?.stepGoal ?? health.stepGoal)) out.push(d);
  }
  return out;
}

const fmtSteps = (n) => new Intl.NumberFormat('en-IN').format(n);

/** The ledger entries the rules call for, keyed "day:kind". Freezes rules onto newly settled days. */
export function desiredEntries(state, today = isoDate()) {
  const h = state.health;
  const out = new Map();
  if (!h?.enabled || !h.startDate) return out;
  const accountId = state.accounts.some((a) => a.id === h.accountId) ? h.accountId : state.accounts[0]?.id;
  for (const [date, day] of Object.entries(h.days)) {
    if (date < h.startDate || date >= today || !stepsFinal(date, day, day.rules?.stepGoal ?? h.stepGoal)) continue;
    if (!day.rules) day.rules = rulesFor(h, date);
    const v = verdict(day, day.rules);
    const base = { date, time: '23:59', method: h.method === 'cash' ? 'cash' : 'upi', accountId };
    if (v.reward) out.set(`${date}:reward`, { ...base, type: 'received', amount: v.reward, sourceId: REWARD_SOURCE.id,
      note: v.injured ? 'Injury day' : `Step goal hit · ${fmtSteps(v.steps)} steps`, health: { day: date, kind: 'reward' } });
    if (v.penalty) out.set(`${date}:penalty`, { ...base, type: 'spent', amount: v.penalty, categoryId: PENALTY_CATEGORY.id,
      note: `Health penalty · ${v.reasons.join(' + ')}`, health: { day: date, kind: 'penalty' } });
  }
  return out;
}

/**
 * Brings the ledger's health entries in line with the rules. Mutates state.entries (and freezes
 * rules onto newly settled days). Safe to run as often as you like: it never posts a day twice.
 * Returns the days whose money changed, with their net effect in paise.
 */
export function syncHealth(state, today = isoDate(), newId = () => Math.random().toString(36).slice(2)) {
  const h = state.health;
  if (!h?.enabled || !h.startDate) return [];
  const want = desiredEntries(state, today);
  const touched = new Map();
  const bump = (day, delta) => touched.set(day, (touched.get(day) || 0) + delta);
  const signed = (e) => (e.type === 'received' ? e.amount : -e.amount);
  const kept = [];
  for (const e of state.entries) {
    if (!e.health) { kept.push(e); continue; }
    const key = `${e.health.day}:${e.health.kind}`;
    const w = want.get(key);
    if (!w) {
      // only take back money for days the rules cover
      if (e.health.day >= h.startDate) { bump(e.health.day, -signed(e)); continue; }
      kept.push(e); continue;
    }
    want.delete(key);
    if (e.amount !== w.amount || e.note !== w.note || e.method !== w.method || e.accountId !== w.accountId) {
      bump(e.health.day, signed(w) - signed(e));
      Object.assign(e, w);
    }
    kept.push(e);
  }
  for (const w of want.values()) { kept.push({ ...w, id: newId(), createdAt: Date.now() }); bump(w.date, signed(w)); }
  state.entries = kept;
  return [...touched].filter(([, d]) => d !== 0).map(([day, delta]) => ({ day, delta })).sort((a, b) => a.day.localeCompare(b.day));
}

/** Makes sure the reward source and penalty category exist, so entries have names. */
export function ensureTags(state) {
  if (!state.sources.some((s) => s.id === REWARD_SOURCE.id)) state.sources.push({ ...REWARD_SOURCE });
  if (!state.categories.some((c) => c.id === PENALTY_CATEGORY.id)) state.categories.push({ ...PENALTY_CATEGORY });
}

/**
 * Reads step counts out of pasted text or a link. Understands:
 *   "2026-11-10=12034"   "2026-11-10: 12,034"   "steps 2026-11-10 12034.0"   several pairs separated by , ; or new lines
 * A bare number with no date is returned under `fallbackDay` (if given).
 */
export function parseSteps(text, fallbackDay = null) {
  const out = {};
  const t = String(text || '');
  const re = /(\d{4}-\d{2}-\d{2})[^\d]{0,12}?([\d][\d,]*(?:\.\d+)?)/g;
  let m;
  while ((m = re.exec(t))) {
    const n = Math.round(parseFloat(m[2].replace(/,/g, '')));
    if (Number.isFinite(n) && n >= 0 && n < 200000) out[m[1]] = n;
  }
  if (!Object.keys(out).length && fallbackDay) {
    const bare = t.trim().match(/^([\d][\d,]*(?:\.\d+)?)$/);
    if (bare) { const n = Math.round(parseFloat(bare[1].replace(/,/g, ''))); if (n >= 0 && n < 200000) out[fallbackDay] = n; }
  }
  return out;
}

/** Totals over a date range: money earned, lost, and days that hit the goal. */
export function healthSummary(state, from, to) {
  let earned = 0, lost = 0, good = 0, bad = 0;
  for (const e of state.entries) {
    if (!e.health || e.health.day < from || e.health.day > to) continue;
    if (e.health.kind === 'reward') earned += e.amount; else lost += e.amount;
  }
  for (const [d, day] of Object.entries(state.health?.days || {})) {
    if (d < from || d > to || !day.rules || day.skip || day.injury) continue;
    const v = verdict(day, day.rules); if (v.penalty) bad++; else good++;
  }
  return { earned, lost, net: earned - lost, good, bad };
}

/** Foods logged before, most used first, for one-tap re-adding. */
export function frequentFoods(health, limit = 8) {
  const m = new Map();
  for (const day of Object.values(health?.days || {})) for (const f of day.meals || []) {
    if (f.mix) continue; // a meal with its ingredients changed that one time isn't offered again at those amounts
    const k = `${f.name.toLowerCase()}|${f.kcal}`;
    const r = m.get(k) || { name: f.name, kcal: f.kcal, count: 0 };
    r.count++; m.set(k, r);
  }
  return [...m.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}
