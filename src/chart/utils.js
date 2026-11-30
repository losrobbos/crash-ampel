// Kleine Helfer für Chart und Overlays
export const dfmt = (d) => d.split('-').reverse().join('.');
export const fnum = (x, d = 0) => x.toFixed(d).replace('.', ',');
export const pct = (x) => fnum(x * 100, 1) + ' %';

// Wochenschlüssel (Freitag der Woche): Reihen mit leicht abweichenden Wochentagen landen in derselben Woche
export const weekKey = (iso) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7));
  return d.toISOString().slice(0, 10);
};

// Vorwärts-Kennzahlen ab Wochenindex i: Rendite nach n Wochen und schlimmster Rückgang innerhalb von H Wochen
export function forward(px, i, steps = [13, 26, 52], H = 26) {
  const base = px[i][1], r = steps.map((n) => (i + n < px.length ? px[i + n][1] / base - 1 : null));
  let w = null;
  if (i + H < px.length) { w = 0; for (let k = 1; k <= H; k++) w = Math.min(w, px[i + k][1] / base - 1); }
  return { r, w };
}

// Monats- und Rezessions-Helfer (ISO-Datum 'YYYY-MM-DD')
export const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
export function addMonths(iso, n) {
  const m = +iso.slice(5, 7) - 1 + n, y = +iso.slice(0, 4) + Math.floor(m / 12), mo = ((m % 12) + 12) % 12;
  const dim = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return `${y}-${String(mo + 1).padStart(2, '0')}-${String(Math.min(+iso.slice(8, 10), dim)).padStart(2, '0')}`;
}
export const endOfMonth = (iso) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7), 0)).toISOString().slice(0, 10);
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
export const mfmt = (iso) => `${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
// Letzter Index einer aufsteigenden Reihe [[d, v], ...] mit Datum <= d (-1, wenn keiner)
export const idxAt = (s, d) => { let lo = 0, hi = s.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
// NBER-Monatsreihe (USREC: 1 = Rezession) in zusammenhängende Rezessionen umwandeln
export function recessions(rows) {
  const out = []; let cur = null;
  rows.forEach(([d, v]) => { if (v === 1) { if (cur) cur.last = d; else { cur = { first: d, last: d }; out.push(cur); } } else cur = null; });
  const lastRow = rows[rows.length - 1];
  return out.map((r) => ({ from: r.first, last: r.last, to: endOfMonth(r.last), months: monthsBetween(r.first, r.last) + 1, ongoing: !!lastRow && lastRow[1] === 1 && r.last === lastRow[0] }));
}
