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

/** A line's weight on a date: straight between its points and level after the last. null before it starts. */
export function kgOn(pts, date) {
  if (!pts?.length || date < pts[0].date) return null;
  const i = pts.findIndex((p) => p.date >= date); if (i < 0) return pts.at(-1).kg;
  const b = pts[i], a = pts[i - 1]; if (!a || b.date === date) return b.kg;
  const t = (s) => parseDate(s).getTime();
  return a.kg + (b.kg - a.kg) * ((t(date) - t(a.date)) / (t(b.date) - t(a.date)));
}

/** The plot area inside the graph's 320-wide box, so a finger's place can be turned into a date. */
export const PLOT = { w: 320, left: 30, right: 10 };
/**
 * The weight graph: the app's plan (dashed), your own target (blue) and your actual weight (green, a dot per weigh-in),
 * with a dotted line for where you're heading. Shows from..to; lines that run past the edge are cut there.
 * Every line is [{ date, kg }]. `goalKg` draws the goal across the bottom.
 */
export function targetChartSvg({ app = [], target = [], actual = [], ahead = [], goalKg = null, today, from, to, h = 214 } = {}) {
  const { w, left, right } = PLOT, top = 18, bottom = 22;
  const inside = (pts) => {
    if (pts.length < 2) return [];
    const a = pts[0].date > from ? pts[0].date : from, b = pts.at(-1).date < to ? pts.at(-1).date : to;
    return a < b ? [{ date: a, kg: kgOn(pts, a) }, ...pts.filter((p) => p.date > a && p.date < b), { date: b, kg: kgOn(pts, b) }] : [];
  };
  const A = inside(app), T = inside(target), Y0 = inside(ahead), W = actual.filter((p) => p.date >= from && p.date <= to);
  const kgs = [...A, ...T, ...Y0, ...W].map((p) => p.kg); if (!kgs.length) return '';
  if (goalKg > 0) kgs.push(goalKg);
  let lo = Math.min(...kgs), hi = Math.max(...kgs);
  if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
  const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
  const day = (s) => Math.round(parseDate(s).getTime() / 86400000), x0 = day(from), x1 = Math.max(day(to), x0 + 1);
  const X = (d) => f2(left + ((day(d) - x0) / (x1 - x0)) * (w - left - right)), Y = (kg) => f2(top + (1 - (kg - lo) / (hi - lo)) * (h - top - bottom));
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((s) => (hi - lo) / s <= 5) || 100, ticks = [];
  for (let k = Math.ceil(lo / step) * step; k <= hi; k += step) ticks.push(Math.round(k * 10) / 10);
  const grid = ticks.map((k) => `<line class="pgrid" x1="${left}" x2="${w - right}" y1="${Y(k)}" y2="${Y(k)}"/><text class="pt" x="${left - 6}" y="${f2(Y(k) + 3.5)}" text-anchor="end">${k}</text>`).join('');
  const goal = goalKg > 0 ? `<line class="pgoal" x1="${left}" x2="${w - right}" y1="${Y(goalKg)}" y2="${Y(goalKg)}"/>` : '';
  const line = (pts, cls) => (pts.length > 1 ? `<path class="${cls}" d="M${pts.map((p) => `${X(p.date)} ${Y(p.kg)}`).join('L')}"/>` : '');
  const end = (pts, cls) => (goalKg > 0 && pts.length > 1 && Math.abs(pts.at(-1).kg - goalKg) < 0.05 ? `<circle class="fend ${cls}" cx="${X(pts.at(-1).date)}" cy="${Y(pts.at(-1).kg)}" r="4"/>` : '');
  const mark = today >= from && today <= to ? `<line class="ptoday" x1="${X(today)}" x2="${X(today)}" y1="${top - 4}" y2="${h - bottom}"/><text class="pt" x="${X(today)}" y="${top - 8}" text-anchor="middle">Today</text>` : '';
  const many = W.length > 1 && (X(W.at(-1).date) - X(W[0].date)) / W.length < 7; // dots that would touch: only the last one is drawn
  const dots = W.map((p, i) => (many && i < W.length - 1 ? '' : `<circle class="tdot${i === W.length - 1 ? ' last' : ''}" cx="${X(p.date)}" cy="${Y(p.kg)}" r="${i === W.length - 1 ? 4.5 : 3}"/>`)).join('');
  const lab = (s) => parseDate(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(s.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) });
  return `<svg class="pchart tchart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Your weight against the app’s plan and your own target">${grid}${goal}${mark}${line(A, 'tapp')}${line(T, 'tmine')}${line(Y0, 'tahead')}${W.length > 1 ? `<path class="treal" d="${monotonePath(W.map((p) => ({ x: X(p.date), y: Y(p.kg) })))}"/>` : ''}${dots}${end(A, 'app')}${end(T, 'mine')}${end(Y0, 'real')}<line class="tcur" x1="0" x2="0" y1="${top - 4}" y2="${h - bottom}"/><text class="pt" x="${left}" y="${h - 5}">${lab(from)}</text><text class="pt" x="${w - right}" y="${h - 5}" text-anchor="end">${lab(to)}</text></svg>`;
}
