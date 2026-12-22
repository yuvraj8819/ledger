// Training: weekly plan, workouts with sets, attendance, progress. Pure logic: no DOM, no storage.
//
// state.training = {
//   plan:       { 0..6: { focus: ['chest','triceps'], exercises: ['ex:…'] } }   // JS weekday, 0 = Sunday
//   sessions:   { 'YYYY-MM-DD': { items: [{ ex, sets: [{ kg, reps, sec, done }], min, km, kcal, done }], at, finished } }
//   attendance: { 'YYYY-MM-DD': 'present' | 'absent' }
//   custom:     [{ id, name, muscle, type, equip, met }]                         // exercises you added
// }
// On an injury day (state.health.days[d].injury, set from Health or Diet & food) training is up to you: a workout
// counts as present, and not training never counts as absent.
import { parseDate } from './calc.js';
import { exerciseById, defaultPlan, GROUPS, MUSCLE_LABEL } from './exercises.js';

export function defaultTraining() {
  return { plan: defaultPlan(), sessions: {}, attendance: {}, custom: [], minutesPerSet: 2.5, since: null }; // since: the day you started using Training
}

export const weekday = (date) => parseDate(date).getDay();
export const DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']];

export const planFor = (t, date) => t.plan?.[weekday(date)] || { focus: [], exercises: [] };
export const isRest = (pd) => !pd?.focus?.length && !pd?.exercises?.length;
export function focusLabel(pd) {
  if (isRest(pd)) return 'Rest day';
  if (!pd.focus.length) return 'Workout';
  const names = pd.focus.map((f) => GROUPS[f]?.label || f);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0];
}

/** Other weekdays that train the same muscles, like Monday and Thursday for chest & triceps. */
export function twinDays(plan, w) {
  const key = (p) => [...(p?.focus || [])].sort().join(), k = key(plan[w]);
  return k ? DAYS.map(([x]) => x).filter((x) => x !== w && key(plan[x]) === k) : [];
}
export const sameExercises = (a, b) => (a?.exercises || []).join() === (b?.exercises || []).join();

/** How an exercise is logged: weight × reps, reps (+ extra kg), seconds held, or minutes for cardio and yoga. */
export function logKind(ex) {
  if (!ex) return 'weights';
  if (ex.type === 'cardio' || ex.type === 'mobility') return 'cardio';
  if (ex.type === 'timed') return 'timed';
  if (ex.type === 'bodyweight') return 'bodyweight';
  if (ex.type === 'functional') return 'functional';
  return 'weights';
}

const doneSets = (item) => (item.sets || []).filter((s) => s.done);
const hasWork = (item, kind) => (kind === 'cardio' ? !!(item.done || item.min > 0) : doneSets(item).length > 0);

/** Estimated one-rep max (Epley). Bodyweight sets with no extra weight have none. */
export const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : 0);

export function itemStats(item, ex) {
  const kind = logKind(ex), sets = doneSets(item);
  let volume = 0, best = 0, top = null, reps = 0, sec = 0;
  for (const s of sets) {
    const kg = Number(s.kg) || 0, r = Number(s.reps) || 0;
    volume += kg * r; reps += r; sec += Number(s.sec) || 0;
    const e = e1rm(kg, r);
    if (e > best) { best = e; top = { kg, reps: r }; } else if (!top && r) top = { kg, reps: r }; // bodyweight: first set
  }
  return { kind, sets: sets.length, volume: Math.round(volume), best: Math.round(best * 10) / 10, top, reps, sec, done: hasWork(item, kind) };
}

/** Minutes and calories for a workout. Calories = MET × body weight × hours: an estimate. */
export function sessionStats(t, session, bodyKg = 70) {
  const per = t.minutesPerSet || 2.5;
  let sets = 0, volume = 0, minutes = 0, kcal = 0, exercises = 0;
  for (const item of session?.items || []) {
    const ex = exerciseById(item.ex, t.custom), st = itemStats(item, ex);
    if (!st.done) continue;
    exercises++; sets += st.sets; volume += st.volume;
    let m;
    if (st.kind === 'cardio') m = Number(item.min) || 0;
    else if (st.kind === 'timed') m = st.sec / 60 + st.sets * 1; // the hold plus rest between holds
    else if (st.kind === 'functional' && st.sec) m = st.sec / 60 + st.sets * 1;
    else m = st.sets * per;
    minutes += m;
    kcal += st.kind === 'cardio' && Number(item.kcal) > 0 ? Number(item.kcal) : (ex?.met || 5) * bodyKg * (m / 60);
  }
  return { exercises, sets, volume: Math.round(volume), minutes: Math.round(minutes), kcal: Math.round(kcal) };
}

/** The last time you did an exercise before a date: its date and the sets you finished. */
export function lastPerformance(t, exId, before) {
  const dates = Object.keys(t.sessions || {}).filter((d) => d < before).sort().reverse();
  for (const d of dates) {
    const item = t.sessions[d].items?.find((i) => i.ex === exId);
    if (item && (doneSets(item).length || item.min > 0)) return { date: d, sets: doneSets(item), min: item.min, km: item.km };
  }
  return null;
}

/** A new workout for a date: the plan's exercises, with last time's sets ready to repeat (not yet ticked). */
export function newSession(t, date, { empty = false } = {}) {
  const ids = empty ? [] : planFor(t, date).exercises;
  return { items: ids.map((id) => newItem(t, id, date)), at: Date.now(), finished: false, label: empty ? 'Workout' : focusLabel(planFor(t, date)) };
}
export function newItem(t, id, date) {
  const ex = exerciseById(id, t.custom), kind = logKind(ex), last = lastPerformance(t, id, date);
  if (kind === 'cardio') return { ex: id, sets: [], min: last?.min || null, km: last?.km || null, kcal: null, done: false };
  const base = last?.sets?.length ? last.sets.map((s) => ({ kg: s.kg ?? null, reps: s.reps ?? null, sec: s.sec ?? null, done: false }))
    : Array.from({ length: kind === 'timed' ? 3 : 3 }, () => ({ kg: null, reps: null, sec: null, done: false }));
  return { ex: id, sets: base };
}

/** What a day is: injury, rest, present, absent, or still open. Attendance you set wins; logged sets count as present.
    An injury day is 'present' if you trained, otherwise 'injury', never absent. */
export function dayStatus(t, healthDay, date, today) {
  const att = t.attendance?.[date], s = t.sessions?.[date];
  const logged = !!s && s.items.some((i) => hasWork(i, logKind(exerciseById(i.ex, t.custom))));
  if (healthDay?.injury) return att === 'present' || logged ? 'present' : 'injury';
  if (att === 'present' || att === 'absent') return att;
  if (logged) return 'present';
  if (isRest(planFor(t, date))) return 'rest';
  if (t.since && date < t.since) return 'before'; // before you used Training: not counted as missed
  return date < today ? 'unmarked' : 'planned';
}

/** Counts over a date range (inclusive): present, absent, injury, rest and unmarked training days. */
export function attendanceSummary(t, healthDays, from, to, today) {
  const out = { present: 0, absent: 0, injury: 0, rest: 0, unmarked: 0, planned: 0, before: 0 };
  for (let d = from; d <= to; d = nextDay(d)) out[dayStatus(t, healthDays?.[d], d, today)]++;
  return out;
}
const nextDay = (d) => { const x = parseDate(d); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const addDay = (d, n) => { const x = parseDate(d); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** Monday of the week a date falls in. */
export const weekStart = (d) => addDay(d, -((weekday(d) + 6) % 7));

/** Best estimated 1RM per workout for an exercise, oldest first: for the progress chart. */
export function exerciseHistory(t, exId) {
  const out = [];
  for (const d of Object.keys(t.sessions || {}).sort()) {
    const item = t.sessions[d].items?.find((i) => i.ex === exId);
    if (!item) continue;
    const st = itemStats(item, exerciseById(exId, t.custom));
    if (!st.done) continue;
    out.push({ date: d, best: st.best, volume: st.volume, top: st.top, sets: st.sets, min: Number(item.min) || 0, km: Number(item.km) || 0 });
  }
  return out;
}

/** Exercises in a day's workout that beat every earlier workout's best estimated 1RM. */
export function personalRecords(t, date) {
  const s = t.sessions?.[date]; if (!s) return [];
  const prs = [];
  for (const item of s.items) {
    const ex = exerciseById(item.ex, t.custom), st = itemStats(item, ex);
    if (!st.best) continue;
    const before = exerciseHistory(t, item.ex).filter((h) => h.date < date);
    if (before.length && st.best > Math.max(...before.map((h) => h.best))) prs.push({ ex: item.ex, name: ex?.name || item.ex, best: st.best, top: st.top });
  }
  return prs;
}

export const setLine = (sets, kind) => sets.map((s) => (kind === 'timed' ? `${s.sec || 0}s` : kind === 'bodyweight' && !(s.kg > 0) ? `${s.reps || 0}` : `${s.kg || 0}×${s.reps || 0}`)).join(' · ');
/** What a day was called: the label saved with its workout, else today's plan for that weekday. */
export const dayLabel = (t, date) => t.sessions?.[date]?.label || focusLabel(planFor(t, date));
export const muscleLabel = (m) => MUSCLE_LABEL[m] || m;
