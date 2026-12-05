import { change, dfmt, fnum, idxAt, known, regimeTable } from '../chart/utils.js';

// Geldmenge M2 (USA, FRED M2SL, Mrd. USD): Wachstum zum Vorjahr oder Niveau, Schrumpfphasen schattiert,
// Regime-Tabelle: Kursentwicklung je nachdem, ob M2 schrumpft, langsam oder schnell wächst.
// Ein Monatswert erscheint erst ab der Veröffentlichung (etwa vier Wochen nach Monatsende).
const COLOR = '#2a7f62', LAG = 55; // Tage ab Monatsanfang bis zur Veröffentlichung

export default {
  id: 'm2', label: 'Geldmenge M2 (USA)', group: 'Liquidität', order: 60, defaultOn: false, color: COLOR,
  about: 'US-Geldmenge M2: Wachstum zum Vorjahr; Tabelle zeigt die Kursentwicklung je nach Geldmengenwachstum.',
  explain: "Das Panel zeigt das Wachstum der US-Geldmenge M2 zum Vorjahr (oder das Niveau), schrumpfende Phasen sind schattiert. Die Regime-Tabelle ordnet jedes Monatsende nach dem damals veröffentlichten Wachstum ein und zeigt die Kursentwicklung danach. So lässt sich prüfen, ob mehr Geld tatsächlich höhere Kurse bedeutete.",
  needs: ['M2SL'],
  params: [
    { key: 'yoy', label: 'Wachstum zum Vorjahr zeigen (sonst Niveau in Bio. USD)', type: 'bool', def: true },
    { key: 'fast', label: 'Schwelle schnelles Wachstum (Prozent)', min: 1, max: 20, step: 0.5, def: 8, presets: [6, 8, 10] },
    { key: 'shade', label: 'Schrumpfende Geldmenge schattieren', type: 'bool', def: true },
  ],
  compute({ series, bars }, p) {
    const lvl = known(series.M2SL, LAG), g = change(lvl, 365, { tol: 20 });
    const spans = []; let cur = null;
    g.forEach(([d, v], k) => { if (v < 0) { cur ??= { from: d }; cur.to = g[k + 1]?.[0] ?? d; } else if (cur) { spans.push(cur); cur = null; } });
    if (cur) spans.push(cur);
    const at = (d) => { const k = idxAt(g, d); return k < 0 || Date.parse(d) - Date.parse(g[k][0]) > 70 * 864e5 ? null : g[k][1]; };
    const t = regimeTable(bars, (d) => { const v = at(d); return v == null ? null : v < 0 ? 0 : v < p.fast ? 1 : 2; },
      ['M2 schrumpft (< 0 %)', `wächst 0 bis ${fnum(p.fast, 1)} %`, `wächst ≥ ${fnum(p.fast, 1)} %`]);
    return {
      spans: p.shade ? spans.map((s) => ({ ...s, color: COLOR, opacity: 0.14, short: 'M2 schrumpft', title: `Geldmenge M2 schrumpft zum Vorjahr: ${dfmt(s.from)} bis ${dfmt(s.to)}` })) : [],
      panel: p.yoy
        ? { label: 'M2 zum Vorjahr (%)', series: g, hold: 45, color: COLOR, decimals: 1, lines: [{ v: 0, label: '0 %', color: '#5a6676' }, { v: p.fast, label: `${fnum(p.fast, 1)} %`, color: COLOR }] }
        : { label: 'M2 (Bio. USD)', series: lvl.map(([d, v]) => [d, v / 1000]), hold: 45, color: COLOR, decimals: 2 },
      table: {
        title: `Kurs je nach M2-Wachstum (Monatsenden ${t.first ? dfmt(t.first).slice(3) : '–'} bis ${t.last ? dfmt(t.last).slice(3) : '–'})`,
        note: 'Jedes Monatsende wird nach dem damals veröffentlichten M2-Wachstum zum Vorjahr eingeordnet (Veröffentlichung etwa vier Wochen nach Monatsende, kein Blick in die Zukunft). Danach die Rendite des gewählten Kurses nach 3 und 12 Monaten (63 und 252 Handelstage). Die 12-Monats-Fenster überlappen, die Monate sind keine unabhängigen Beobachtungen. M2 wird nachträglich revidiert; FRED liefert nur den heutigen Stand.',
        groups: t.groups, columns: t.columns, rows: t.rows,
      },
    };
  },
};
