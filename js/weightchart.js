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
