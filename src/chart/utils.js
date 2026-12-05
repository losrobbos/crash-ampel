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

// Vorwärts-Kennzahlen ab Tagesindex i (bars: [d, o, h, l, c]): Rendite nach n Handelstagen (Schlusskurs)
// und schlimmster Rückgang innerhalb von H Handelstagen (gemessen am Tagestief), jeweils gegen den Schlusskurs von Tag i
export function forward(bars, i, steps = [63, 126, 252], H = 126) {
  const base = bars[i][4], r = steps.map((n) => (i + n < bars.length ? bars[i + n][4] / base - 1 : null));
  let w = null;
  if (i + H < bars.length) { w = 0; for (let k = 1; k <= H; k++) w = Math.min(w, bars[i + k][3] / base - 1); }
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
export const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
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

// Tagesbalken [d, o, h, l, c] aus den Spalten der Tagesdatei
export const decodeBars = (s) => s.d.map((d, i) => [d, s.o[i], s.h[i], s.l[i], s.c[i]]);
// Darstellungsformat des Charts: { d, o, h, l, p } (p = Schlusskurs)
export const dayStrip = (bars) => bars.map((b) => ({ d: b[0], o: b[1], h: b[2], l: b[3], p: b[4] }));
// Wochenbalken aus Tagesbalken: Datum des letzten Handelstags der Woche, Schluss = letzter Schluss, Hoch/Tief = Extreme der Woche
export function weeklyBars(bars) {
  const m = new Map();
  for (const b of bars) {
    const k = weekKey(b[0]), c = m.get(k);
    if (!c) m.set(k, { d: b[0], o: b[1], h: b[2], l: b[3], p: b[4] });
    else { c.d = b[0]; c.h = Math.max(c.h, b[2]); c.l = Math.min(c.l, b[3]); c.p = b[4]; }
  }
  return [...m.values()];
}
// Kennzahlen eines Kalenderjahres (Tagesbalken des Jahres; prevClose = letzter Schluss des Vorjahres, falls vorhanden)
export function yearStats(bars, prevClose) {
  const base = prevClose ?? bars[0][1];
  let hi = bars[0], lo = bars[0], runMax = bars[0][2], dd = 0, ddDay = bars[0][0], best = null, worst = null;
  bars.forEach((b, i) => {
    if (b[2] > hi[2]) hi = b;
    if (b[3] < lo[3]) lo = b;
    runMax = Math.max(runMax, b[2]);
    if (b[3] / runMax - 1 < dd) { dd = b[3] / runMax - 1; ddDay = b[0]; }
    const prev = i ? bars[i - 1][4] : prevClose;
    if (prev) { const m = b[4] / prev - 1; if (!best || m > best[1]) best = [b[0], m]; if (!worst || m < worst[1]) worst = [b[0], m]; }
  });
  return { days: bars.length, ret: bars[bars.length - 1][4] / base - 1, hi: [hi[0], hi[2]], lo: [lo[0], lo[3]], dd, ddDay, best, worst, first: bars[0][0], last: bars[bars.length - 1][0] };
}

// --- Liquiditäts-Overlays: Hilfen für Reihen mit Veröffentlichungsverzug und für Regime-Tabellen
export const shiftDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Datum jeder Beobachtung um den Veröffentlichungsverzug verschieben: der Wert erscheint erst, wenn er bekannt war (kein Blick in die Zukunft)
export const known = (series, lag) => series.map(([d, ...v]) => [shiftDays(d, lag), ...v]);
// Veränderung gegenüber dem Wert vor `days` Kalendertagen (Prozent oder Differenz), nur wenn ein Vergleichswert in der Nähe liegt
export function change(series, days, { pct = true, tol = 10 } = {}) {
  const out = [];
  for (const [d, v] of series) {
    const k = idxAt(series, shiftDays(d, -days));
    if (k < 0 || Math.abs(Date.parse(series[k][0]) - Date.parse(shiftDays(d, -days))) > tol * 864e5) continue;
    out.push([d, pct ? +((v / series[k][1] - 1) * 100).toFixed(2) : +(v - series[k][1]).toFixed(3)]);
  }
  return out;
}
// Regime-Tabelle: an jedem Monatsende wird der Kurs einem Regime zugeordnet (classify(d) -> Index in labels oder null);
// je Regime: Anzahl Monate, Anteil der Zeit, Ø Rendite nach 3 und 12 Monaten, Median 12 Monate, Anteil positiver 12-Monats-Renditen
export function regimeTable(bars, classify, labels) {
  const ends = []; bars.forEach((b, i) => { const n = bars[i + 1]; if (!n || n[0].slice(0, 7) !== b[0].slice(0, 7)) ends.push(i); });
  const g = labels.map(() => ({ n: 0, r3: [], r12: [] })); let total = 0, first = null, lastD = null;
  for (const i of ends) {
    const c = classify(bars[i][0]); if (c == null) continue;
    total++; first ??= bars[i][0]; lastD = bars[i][0]; g[c].n++;
    const f = forward(bars, i, [63, 252], 0);
    if (f.r[0] != null) g[c].r3.push(f.r[0]);
    if (f.r[1] != null) g[c].r12.push(f.r[1]);
  }
  const avg = (a) => (a.length ? pct(a.reduce((s, x) => s + x, 0) / a.length) : '–');
  const med = (a) => { if (!a.length) return '–'; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return pct(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2); };
  const rows = labels.map((l, k) => [l, String(g[k].n), total ? `${fnum((g[k].n / total) * 100, 0)} %` : '–', avg(g[k].r3), avg(g[k].r12), med(g[k].r12), g[k].r12.length ? `${fnum((g[k].r12.filter((x) => x > 0).length / g[k].r12.length) * 100, 0)} %` : '–']);
  return {
    rows, first, last: lastD,
    columns: ['Regime', 'Monate', 'Anteil', 'Ø 3 Mon.', 'Ø 12 Mon.', 'Median 12 Mon.', '12 Mon. positiv'],
    groups: [{ label: '', span: 3 }, { label: 'Kurs danach (ab Monatsende)', span: 4 }],
  };
}
