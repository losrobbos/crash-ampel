import { addMonths, dfmt, fnum, forward, idxAt, monthsBetween, pct } from '../chart/utils.js';

// Fed-Leitzins: Panel mit dem effektiven Leitzins (Tageswerte, ab 1970), Marker an den Tagen, an denen die Fed das Zinsziel geändert hat
// (▲ Erhöhung, ▼ Senkung; Zinsziel-Reihe ab 1982), und eine Tabelle der Zinszyklen mit der Indexentwicklung danach.
const COLOR = '#a15c07';
const fp = (x, d = 2) => (x >= 0 ? '+' : '−') + fnum(Math.abs(x), d);

export default {
  id: 'fed-rate', label: 'Fed-Leitzins', group: 'Zinsen & Inflation', order: 25, defaultOn: false, color: COLOR,
  about: 'Zeigt den Leitzins der Fed und markiert Zinserhöhungen (▲) und Zinssenkungen (▼).',
  explain: "Das Panel zeigt den effektiven Leitzins, die Marker die Änderungen des Zinsziels (▲ Erhöhung, ▼ Senkung). Die Tabelle fasst aufeinanderfolgende Schritte in dieselbe Richtung zu Zinszyklen zusammen und zeigt die Kursentwicklung danach.",
  sources: [["DFF", "https://fred.stlouisfed.org/series/DFF"], ["DFEDTAR", "https://fred.stlouisfed.org/series/DFEDTAR"], ["DFEDTARU", "https://fred.stlouisfed.org/series/DFEDTARU"]],
  needs: ['DFF', 'FEDTARGET'],
  params: [
    { key: 'marks', label: 'Zinsschritte markieren', type: 'bool', def: true },
    { key: 'minStep', label: 'Mindestgröße eines Zinsschritts (Prozentpunkte)', min: 0.05, max: 1, step: 0.05, def: 0.25 },
    { key: 'cycleGap', label: 'Pause, die einen Zyklus beendet (Monate)', min: 1, max: 24, step: 1, def: 6 },
  ],
  compute({ series, bars }, p) {
    const T = series.FEDTARGET, byDate = new Map(bars.map((b, i) => [b[0], i])), ix = (d) => (byDate.has(d) ? byDate.get(d) : idxAt(bars, d));
    // Zinsschritte: Änderungen des Zinsziels ab minStep (Rundungsrauschen der Reihe tolerieren)
    const steps = [];
    for (let k = 1; k < T.length; k++) {
      const dlt = T[k][1] - T[k - 1][1];
      if (Math.abs(dlt) >= p.minStep - 1e-9) steps.push({ d: T[k][0], dlt, lvl: T[k][1] });
    }
    const markers = p.marks ? steps.map((s) => ({ d: s.d, kind: s.dlt > 0 ? 'up' : 'down', color: COLOR, title: `${s.dlt > 0 ? 'Zinserhöhung' : 'Zinssenkung'} ${fp(s.dlt)} Pp. auf ${fnum(s.lvl, 2)} %` })) : [];
    // Zyklen: aufeinanderfolgende Schritte in dieselbe Richtung mit höchstens cycleGap Monaten Abstand
    const cycles = [];
    for (const s of steps) {
      const c = cycles[cycles.length - 1];
      if (c && Math.sign(c.sum) === Math.sign(s.dlt) && monthsBetween(c.last.d, s.d) <= p.cycleGap) { c.n++; c.sum += s.dlt; c.last = s; }
      else cycles.push({ first: s, last: s, n: 1, sum: s.dlt });
    }
    const cell = (x, k) => (x && x.r[k] != null ? pct(x.r[k]) : '–'), low = (x) => (x && x.w != null ? pct(x.w) : '–');
    const rows = cycles.map((c) => {
      const a = forward(bars, Math.max(ix(c.first.d), 0), [126, 252], 252), b = forward(bars, Math.max(ix(c.last.d), 0), [126, 252], 252);
      const covered = bars[0][0] <= c.first.d;
      return [dfmt(c.first.d), c.sum > 0 ? 'Erhöhungen' : 'Senkungen', String(c.n), fp(c.sum), `${fnum(c.last.lvl, 2)} %`, String(monthsBetween(c.first.d, c.last.d)),
        covered ? cell(a, 0) : '–', covered ? cell(a, 1) : '–', covered ? low(a) : '–', covered ? cell(b, 0) : '–', covered ? cell(b, 1) : '–'];
    });
    return {
      markers,
      panel: { label: 'Fed-Leitzins, effektiv (%)', series: series.DFF, agg: 'last', color: COLOR, decimals: 2, min: 0 },
      table: {
        title: `Zinszyklen der Fed: ${cycles.length} seit ${T.length ? dfmt(T[0][0]).slice(6) : '–'} (Schritte ab ${fnum(p.minStep, 2)} Pp., unabhängig vom Chart-Ausschnitt)`,
        note: 'Ein Zyklus fasst aufeinanderfolgende Zinsschritte in dieselbe Richtung zusammen. Rendite des Index nach 6 und 12 Monaten (126 und 252 Handelstage, Schlusskurse) und weiterer Rückgang innerhalb von 12 Monaten (am Tagestief), gemessen ab dem ersten bzw. letzten Schritt des Zyklus. Das Zinsziel ist bei FRED erst ab Herbst 1982 verfügbar, der Verlauf des effektiven Leitzinses im Panel reicht weiter zurück. Ab Dezember 2008 gilt die Obergrenze der Zielspanne.',
        groups: [{ label: '', span: 6 }, { label: 'ab erstem Schritt', span: 3 }, { label: 'ab letztem Schritt', span: 2 }],
        columns: ['Beginn', 'Richtung', 'Schritte', 'Summe (Pp.)', 'Zins danach', 'Dauer (Mon.)', '6 Mon.', '12 Mon.', 'Tief 12 Mon.', '6 Mon.', '12 Mon.'],
        rows,
      },
    };
  },
};
