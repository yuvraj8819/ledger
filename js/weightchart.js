// The weight chart: a smooth curve through the weigh-ins with a dot on each one. Pure functions, no DOM,
// so the maths can be tested. The curve is a cubic Hermite spline through every weigh-in with tangents from the
// neighbouring points (like Catmull-Rom), so it flows instead of kinking. The Fritsch-Carlson limit keeps each
// segment from swinging wildly, so a peak or dip that was not weighed stays small.
import { parseDate } from './calc.js';

const f2 = (x) => Math.round(x * 100) / 100;

/** SVG path "M x y C ..." through points [{x, y}] (x ascending). One point gives an empty path. */
export function monotonePath(pts) {
  const n = pts.length;
  if (n < 2) return '';
  const dx = [], sl = [];
  for (let i = 0; i < n - 1; i++) { dx.push(pts[i + 1].x - pts[i].x); sl.push(dx[i] === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx[i]); }
  const m = [sl[0]];
  for (let i = 1; i < n - 1; i++) m.push((pts[i + 1].y - pts[i - 1].y) / ((pts[i + 1].x - pts[i - 1].x) || 1)); // a cardinal spline: no flat spots at the peaks
  m.push(sl[n - 2]);
  for (let i = 0; i < n - 1; i++) { // stop a segment from over-shooting
    if (sl[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / sl[i], b = m[i + 1] / sl[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * sl[i]; m[i + 1] = t * b * sl[i]; }
  }
  let d = `M${f2(pts[0].x)} ${f2(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${f2(pts[i].x + h)} ${f2(pts[i].y + m[i] * h)} ${f2(pts[i + 1].x - h)} ${f2(pts[i + 1].y - m[i + 1] * h)} ${f2(pts[i + 1].x)} ${f2(pts[i + 1].y)}`;
  }
  return d;
}

/** Where each weigh-in sits in a W x H box: x by date (so gaps look like gaps), y by kg. */
export function chartPoints(weights, { w = 320, h = 96, padX = 10, padY = 14 } = {}) {
  const xs = weights.map((p) => Math.round(parseDate(p.date).getTime() / 86400000));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const lo = Math.min(...weights.map((p) => p.kg)), hi = Math.max(...weights.map((p) => p.kg));
  return weights.map((p, i) => ({
    x: x1 === x0 ? w / 2 : padX + ((xs[i] - x0) / (x1 - x0)) * (w - 2 * padX),
    y: hi === lo ? h / 2 : padY + (1 - (p.kg - lo) / (hi - lo)) * (h - 2 * padY),
    kg: p.kg, date: p.date,
  }));
}

/** The chart as an SVG string, for up to the last `max` weigh-ins (sorted by date). Colours come from CSS. */
export function weightChartSvg(weights, { max = 14 } = {}) {
  const ws = weights.slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-max);
  if (!ws.length) return '';
  const W = 320, H = 96;
  const pts = chartPoints(ws, { w: W, h: H });
  const path = monotonePath(pts);
  const dots = pts.map((p, i) => `<circle class="wdot${i === pts.length - 1 ? ' last' : ''}" cx="${f2(p.x)}" cy="${f2(p.y)}" r="${i === pts.length - 1 ? 4.6 : 3.4}"><title>${p.kg} kg, ${p.date}</title></circle>`).join('');
  return `<svg class="wspark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight over your last ${ws.length} weigh-ins">${path ? `<path class="wline" d="${path}"/>` : ''}${dots}</svg>`;
}

/**
 * The progress chart: your weigh-ins (solid, with dots) and the weight your logged calories say you should be
 * (dashed), on one date axis, with your goal as a faint line. actual and expected are [{date, kg}] sorted by date.
 */
/**
 * The goal forecast: the app's plan (eat your target every day) against your own line (weight from your logged calories),
 * your weigh-ins, and where your recent pace takes you. Each series is [{ date, kg }]. `today` draws a marker.
 */
export function forecastChartSvg({ plan = [], logged = [], actual = [], projection = [], targetKg = null, today = null, w = 320, h = 170 } = {}) {
  const all = [...plan, ...logged, ...actual, ...projection];
  if (!all.length) return '';
  const day = (s) => Math.round(parseDate(s).getTime() / 86400000);
  const xs = all.map((p) => day(p.date)); if (today) xs.push(day(today));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const kgs = all.map((p) => p.kg); if (targetKg > 0) kgs.push(targetKg);
  let lo = Math.min(...kgs), hi = Math.max(...kgs);
  if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
  const span = hi - lo; lo -= span * 0.08; hi += span * 0.08;
  const left = 30, right = 8, top = 14, bottom = 22, ph = h - top - bottom;
  const X = (d) => (x1 === x0 ? left + (w - left - right) / 2 : left + ((day(d) - x0) / (x1 - x0)) * (w - left - right));
  const Y = (kg) => top + (1 - (kg - lo) / (hi - lo)) * ph;
  const fmt = (k) => (Math.round(k * 10) / 10).toString();
  const ticks = [hi - span * 0.08, (hi + lo) / 2, lo + span * 0.08];
  const grid = ticks.map((k) => `<line class="pgrid" x1="${left}" x2="${w - right}" y1="${f2(Y(k))}" y2="${f2(Y(k))}"/><text class="pt" x="${left - 4}" y="${f2(Y(k) + 3.5)}" text-anchor="end">${fmt(k)}</text>`).join('');
  const goal = targetKg > 0 ? `<line class="pgoal" x1="${left}" x2="${w - right}" y1="${f2(Y(targetKg))}" y2="${f2(Y(targetKg))}"/>` : '';
  const line = (pts, cls) => (pts.length > 1 ? `<path class="${cls}" d="${monotonePath(pts.map((p) => ({ x: X(p.date), y: Y(p.kg) })))}"/>` : '');
  const endDot = (pts, cls) => (pts.length > 1 ? `<circle class="fend ${cls}" cx="${f2(X(pts.at(-1).date))}" cy="${f2(Y(pts.at(-1).kg))}" r="3.6"/>` : '');
  const tx = today ? X(today) : null;
  const tmark = tx != null ? `<line class="ptoday" x1="${f2(tx)}" x2="${f2(tx)}" y1="${top - 4}" y2="${h - bottom}"/><text class="pt" x="${f2(tx)}" y="${top - 6}" text-anchor="middle">Today</text>` : '';
  const dots = actual.map((p, i) => `<circle class="pdot w${i === actual.length - 1 ? ' last' : ''}" cx="${f2(X(p.date))}" cy="${f2(Y(p.kg))}" r="${i === actual.length - 1 ? 4 : 2.8}"><title>${p.kg} kg, ${p.date}</title></circle>`).join('');
  const first = all.reduce((a, p) => (p.date < a ? p.date : a), all[0].date);
  const last = [...all.map((p) => p.date), today].filter(Boolean).reduce((a, d) => (d > a ? d : a), first);
  const lab = (s) => parseDate(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const xl = `<text class="pt" x="${left}" y="${h - 6}">${lab(first)}</text>${last !== first ? `<text class="pt" x="${w - right}" y="${h - 6}" text-anchor="end">${lab(last)}</text>` : ''}`;
  return `<svg class="pchart fchart" viewBox="0 0 ${w} ${h}" role="img" aria-label="The app's plan for your weight against your own logged line">${grid}${goal}${tmark}${line(plan, 'fplan')}${line(projection, 'fproj')}${line(logged, 'pact')}${dots}${endDot(plan, 'plan')}${endDot(projection, 'you')}${xl}</svg>`;
}

export function progressChartSvg({ actual = [], expected = [], targetKg = null, w = 320, h = 150 } = {}) {
  const all = [...actual, ...expected];
  if (!all.length) return '';
  const day = (s) => Math.round(parseDate(s).getTime() / 86400000);
  const xs = all.map((p) => day(p.date)); const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const kgs = all.map((p) => p.kg); if (targetKg > 0) kgs.push(targetKg);
  let lo = Math.min(...kgs), hi = Math.max(...kgs);
  if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
  const span = hi - lo; lo -= span * 0.08; hi += span * 0.08;
  const left = 30, right = 8, top = 8, bottom = 22, ph = h - top - bottom;
  const X = (d) => (x1 === x0 ? left + (w - left - right) / 2 : left + ((day(d) - x0) / (x1 - x0)) * (w - left - right));
  const Y = (kg) => top + (1 - (kg - lo) / (hi - lo)) * ph;
  const fmt = (k) => (Math.round(k * 10) / 10).toString();
  // three quiet gridlines with their kg
  const ticks = [hi - span * 0.08, (hi + lo) / 2, lo + span * 0.08];
  const grid = ticks.map((k) => `<line class="pgrid" x1="${left}" x2="${w - right}" y1="${f2(Y(k))}" y2="${f2(Y(k))}"/><text class="pt" x="${left - 4}" y="${f2(Y(k) + 3.5)}" text-anchor="end">${fmt(k)}</text>`).join('');
  const goal = targetKg > 0 ? `<line class="pgoal" x1="${left}" x2="${w - right}" y1="${f2(Y(targetKg))}" y2="${f2(Y(targetKg))}"/>` : '';
  const ep = expected.map((p) => ({ x: X(p.date), y: Y(p.kg) }));
  const ap = actual.map((p) => ({ x: X(p.date), y: Y(p.kg), kg: p.kg, date: p.date }));
  const expPath = ep.length > 1 ? `<path class="pexp" d="${monotonePath(ep)}"/>` : '';
  const actPath = ap.length > 1 ? `<path class="pact" d="${monotonePath(ap)}"/>` : '';
  const dots = ap.map((p, i) => `<circle class="pdot${i === ap.length - 1 ? ' last' : ''}" cx="${f2(p.x)}" cy="${f2(p.y)}" r="${i === ap.length - 1 ? 4.4 : 3.2}"><title>${p.kg} kg, ${p.date}</title></circle>`).join('');
  const first = all.reduce((a, p) => (p.date < a ? p.date : a), all[0].date), last = all.reduce((a, p) => (p.date > a ? p.date : a), all[0].date);
  const lab = (s) => { const d = parseDate(s); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
  const xl = `<text class="pt" x="${left}" y="${h - 6}">${lab(first)}</text>${last !== first ? `<text class="pt" x="${w - right}" y="${h - 6}" text-anchor="end">${lab(last)}</text>` : ''}`;
  return `<svg class="pchart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Your weight and the weight your calories predict">${grid}${goal}${expPath}${actPath}${dots}${xl}</svg>`;
}
