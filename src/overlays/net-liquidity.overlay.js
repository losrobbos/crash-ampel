import { change, dfmt, fnum, idxAt, known, regimeTable } from '../chart/utils.js';

// Fed-Nettoliquidität: Fed-Bilanzsumme − Konto des US-Finanzministeriums (TGA) − Reverse Repo, wöchentlich (Mrd. USD, Reihe NETLIQ).
// Regime-Tabelle: Kursentwicklung je nachdem, ob die Nettoliquidität über das gewählte Fenster gestiegen oder gefallen ist.
const COLOR = '#1f6fb2', LAG = 1; // Stand Mittwoch, veröffentlicht Donnerstag

export default {
  id: 'net-liquidity', label: 'Fed-Nettoliquidität', group: 'Liquidität', order: 61, defaultOn: false, color: COLOR,
  about: 'Fed-Bilanz minus Konto des Finanzministeriums minus Reverse Repo: Zentralbankgeld, das im Markt ankommt.',
  explain: "Fed-Bilanz minus Konto des Finanzministeriums minus Reverse Repo, wöchentlich in Billionen Dollar. Die Größe misst, wie viel Zentralbankgeld tatsächlich im Markt ankommt, und wird vor allem bei Aktien beachtet. Die Regime-Tabelle unterscheidet steigende, seitwärts laufende und fallende Phasen.",
  sources: [["WALCL", "https://fred.stlouisfed.org/series/WALCL"], ["WTREGEN", "https://fred.stlouisfed.org/series/WTREGEN"], ["RRPONTSYD", "https://fred.stlouisfed.org/series/RRPONTSYD"]],
  needs: ['NETLIQ'],
  params: [
    { key: 'weeks', label: 'Trend: Veränderung über (Wochen)', min: 4, max: 52, step: 1, def: 13, presets: [4, 13, 26] },
    { key: 'band', label: 'Seitwärts-Band (Prozent)', min: 0, max: 5, step: 0.5, def: 1 },
  ],
  compute({ series, bars }, p) {
    const lvl = known(series.NETLIQ, LAG), ch = change(lvl, p.weeks * 7);
    const at = (d) => { const k = idxAt(ch, d); return k < 0 || Date.parse(d) - Date.parse(ch[k][0]) > 14 * 864e5 ? null : ch[k][1]; };
    const t = regimeTable(bars, (d) => { const v = at(d); return v == null ? null : v < -p.band ? 0 : v > p.band ? 2 : 1; },
      [`fällt (< −${fnum(p.band, 1)} %)`, 'seitwärts', `steigt (> +${fnum(p.band, 1)} %)`]);
    return {
      panel: { label: 'Fed-Nettoliquidität (Bio. USD)', series: lvl.map(([d, v]) => [d, v / 1000]), hold: 10, color: COLOR, decimals: 2, extra: [] },
      table: {
        title: `Kurs je nach Trend der Fed-Nettoliquidität über ${p.weeks} Wochen (Monatsenden ${t.first ? dfmt(t.first).slice(3) : '–'} bis ${t.last ? dfmt(t.last).slice(3) : '–'})`,
        note: 'Nettoliquidität = Fed-Bilanzsumme (WALCL) − Konto des Finanzministeriums (WTREGEN) − Reverse Repo (RRPONTSYD), Stand jeweils Mittwoch. Jedes Monatsende wird nach der Veränderung über das gewählte Fenster eingeordnet. Danach die Rendite des gewählten Kurses nach 3 und 12 Monaten. Die Fenster überlappen, die Monate sind keine unabhängigen Beobachtungen.',
        groups: t.groups, columns: t.columns, rows: t.rows,
      },
    };
  },
};
