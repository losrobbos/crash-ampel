import { dfmt, fnum } from '../chart/utils.js';

// Inflationsrate: Veränderung des Verbraucherpreisindex (CPI) zum Vorjahresmonat, optional zusätzlich die Kerninflation (ohne Energie und Lebensmittel).
// Die Reihen sind nicht saisonbereinigt und werden nicht revidiert. Ein Monatswert erscheint erst ab der Veröffentlichung (etwa Mitte des Folgemonats).
const COLOR = '#7b3fa0', CORE = '#3a2a5e', LAG = 45; // Tage ab Monatsanfang bis zur Veröffentlichung (BLS veröffentlicht um den 10. bis 15. des Folgemonats)
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Vorjahresveränderung in Prozent; fehlt ein Monat (z. B. Oktober 2025), entfällt der Wert und der des Folgejahres
export function yoy(index) {
  const by = new Map(index.map(([d, v]) => [d.slice(0, 7), v])), out = [];
  for (const [d, v] of index) {
    const prev = by.get(`${+d.slice(0, 4) - 1}${d.slice(4, 7)}`);
    if (prev != null) out.push([addDays(d.slice(0, 7) + '-01', LAG), +((v / prev - 1) * 100).toFixed(2), d.slice(0, 7) + '-01']);
  }
  return out;
}

export default {
  id: 'inflation', label: 'Inflationsrate (CPI)', group: 'Zinsen & Inflation', order: 40, defaultOn: false, color: COLOR,
  about: 'Zeigt die US-Inflationsrate (Verbraucherpreise zum Vorjahr). Die Kerninflation ist optional zuschaltbar.',
  explain: "Das Panel zeigt die Inflationsrate zum Vorjahr, optional mit Kerninflation. Ein Monatswert erscheint erst ab seiner Veröffentlichung (etwa Mitte des Folgemonats). Phasen über einer einstellbaren Schwelle lassen sich schattieren.",
  sources: [["CPIAUCNS", "https://fred.stlouisfed.org/series/CPIAUCNS"], ["CPILFENS", "https://fred.stlouisfed.org/series/CPILFENS"]],
  needs: ['CPIAUCNS'],
  params: [
    { key: 'core', label: 'Kerninflation (ohne Energie und Lebensmittel) zusätzlich zeigen', type: 'bool', def: true },
    { key: 'ref', label: 'Referenzlinie (Prozent)', min: 0, max: 10, step: 0.5, def: 2, presets: [2, 4] },
    { key: 'shade', label: 'Phasen mit hoher Inflation schattieren', type: 'bool', def: false },
    { key: 'high', label: 'Schwelle für hohe Inflation (Prozent)', min: 2, max: 15, step: 0.5, def: 4 },
  ],
  compute({ series }, p) {
    const head = yoy(series.CPIAUCNS), core = series.CPILFENS ? yoy(series.CPILFENS) : null;
    const spans = [];
    if (p.shade) { // zusammenhängende Monate über der Schwelle (Gesamtinflation) als ein Zeitraum
      let cur = null;
      head.forEach(([, v, month], k) => {
        const next = head[k + 1];
        if (v >= p.high) { if (!cur) cur = { from: month }; cur.to = month; } else if (cur) { spans.push(cur); cur = null; }
        if (cur && !next) spans.push(cur);
      });
    }
    return {
      spans: spans.map((s) => ({ from: s.from, to: addDays(s.to, 30), color: COLOR, opacity: 0.16, short: `Inflation über ${fnum(p.high, 1)} %`, title: `Inflation über ${fnum(p.high, 1)} %: ${dfmt(s.from)} bis ${dfmt(addDays(s.to, 30))}` })),
      panel: {
        label: 'Inflation zum Vorjahr (%)', series: head.map(([d, v]) => [d, v]), hold: 45, color: COLOR, decimals: 1,
        lines: p.ref > 0 ? [{ v: p.ref, label: `${fnum(p.ref, 1)} %`, color: '#5a6676' }] : [],
        extra: p.core && core ? [{ label: 'Kerninflation', series: core.map(([d, v]) => [d, v]), color: CORE, dash: '5 3' }] : [],
      },
    };
  },
};
