import { change, dfmt, fnum, idxAt, known, regimeTable } from '../chart/utils.js';

// Notenbank-Bilanzen Fed + EZB + BoJ in USD (Monatsende, Reihe CB_GLOBAL: [Datum, Summe, Fed, EZB, BoJ], Mrd. USD).
// Frei verfügbare Annäherung an "globale Liquidität". Wechselkurse wirken mit: ein schwacher Dollar erhöht EZB- und BoJ-Anteil.
const COLOR = '#7a4fb0', LAG = 7; // BoJ veröffentlicht Anfang des Folgemonats

export default {
  id: 'cb-global', label: 'Notenbank-Bilanzen (Fed, EZB, BoJ)', group: 'Liquidität', order: 62, defaultOn: false, color: COLOR,
  about: 'Bilanzsummen von Fed, EZB und Bank of Japan in Dollar: Annäherung an die globale Liquidität.',
  explain: "Summe der Bilanzen von Fed, EZB und Bank of Japan in Dollar, die beste frei verfügbare Annäherung an „globale Liquidität“ (die globalen M2-Reihen bei FRED wurden eingestellt). Wechselkurse wirken mit: Ein schwacher Dollar lässt die Summe steigen. Die Regime-Tabelle unterscheidet nach dem Wachstum zum Vorjahr.",
  sources: [["WALCL", "https://fred.stlouisfed.org/series/WALCL"], ["ECBASSETSW", "https://fred.stlouisfed.org/series/ECBASSETSW"], ["JPNASSETS", "https://fred.stlouisfed.org/series/JPNASSETS"], ["DEXUSEU", "https://fred.stlouisfed.org/series/DEXUSEU"], ["DEXJPUS", "https://fred.stlouisfed.org/series/DEXJPUS"]],
  needs: ['CB_GLOBAL'],
  params: [
    { key: 'yoy', label: 'Wachstum zum Vorjahr zeigen (sonst Niveau je Notenbank)', type: 'bool', def: true },
    { key: 'fast', label: 'Schwelle starkes Wachstum (Prozent)', min: 1, max: 40, step: 1, def: 10, presets: [5, 10, 20] },
  ],
  compute({ series, bars }, p) {
    const raw = known(series.CB_GLOBAL, LAG), sum = raw.map(([d, v]) => [d, v]), g = change(sum, 365, { tol: 20 });
    const at = (d) => { const k = idxAt(g, d); return k < 0 || Date.parse(d) - Date.parse(g[k][0]) > 45 * 864e5 ? null : g[k][1]; };
    const t = regimeTable(bars, (d) => { const v = at(d); return v == null ? null : v < 0 ? 0 : v < p.fast ? 1 : 2; },
      ['Bilanzen schrumpfen (< 0 %)', `wachsen 0 bis ${fnum(p.fast, 0)} %`, `wachsen ≥ ${fnum(p.fast, 0)} %`]);
    const bn = (k) => raw.map((r) => [r[0], r[k] / 1000]);
    return {
      panel: p.yoy
        ? { label: 'Fed + EZB + BoJ zum Vorjahr (%)', series: g, hold: 40, color: COLOR, decimals: 1, lines: [{ v: 0, label: '0 %', color: '#5a6676' }, { v: p.fast, label: `${fnum(p.fast, 0)} %`, color: COLOR }] }
        : { label: 'Fed + EZB + BoJ (Bio. USD)', series: bn(1), hold: 40, color: COLOR, decimals: 2, min: 0,
          extra: [{ label: 'Fed', series: bn(2), color: '#1f6fb2', dash: '5 3' }, { label: 'EZB', series: bn(3), color: '#2a7f62', dash: '5 3' }, { label: 'BoJ', series: bn(4), color: '#b5452b', dash: '5 3' }] },
      table: {
        title: `Kurs je nach Wachstum der Notenbank-Bilanzen (Monatsenden ${t.first ? dfmt(t.first).slice(3) : '–'} bis ${t.last ? dfmt(t.last).slice(3) : '–'})`,
        note: 'Summe der Bilanzen von Fed (WALCL), EZB (ECBASSETSW, umgerechnet mit DEXUSEU) und Bank of Japan (JPNASSETS, umgerechnet mit DEXJPUS) am Monatsende, Wachstum zum Vorjahr in Dollar. Wechselkurse wirken mit. Danach die Rendite des gewählten Kurses nach 3 und 12 Monaten. Die Fenster überlappen, die Monate sind keine unabhängigen Beobachtungen.',
        groups: t.groups, columns: t.columns, rows: t.rows,
      },
    };
  },
};
