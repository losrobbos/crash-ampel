import { change, dfmt, fnum, idxAt, known, regimeTable } from '../chart/utils.js';

// Realzins 10-jähriger US-Staatsanleihen (TIPS, FRED DFII10, Prozent): der wichtigste Gegenspieler von Gold.
// Regime-Tabelle: Kursentwicklung je nachdem, ob der Realzins über 12 Monate gefallen, seitwärts gelaufen oder gestiegen ist.
const COLOR = '#b5452b', LAG = 1;

export default {
  id: 'real-yield', label: 'Realzins 10 J. (TIPS)', group: 'Zinsen & Inflation', order: 63, defaultOn: false, color: COLOR,
  about: 'Rendite inflationsgeschützter US-Staatsanleihen (10 Jahre). Steigende Realzinsen gelten als Gegenwind für Gold.',
  explain: "Rendite zehnjähriger inflationsgeschützter US-Staatsanleihen. Steigt sie, wird zinsloses Gold im Vergleich weniger attraktiv; das gilt als wichtigster Gegenspieler des Goldpreises. Die Regime-Tabelle unterscheidet fallende, seitwärts laufende und steigende Realzinsen.",
  needs: ['DFII10'],
  params: [
    { key: 'months', label: 'Trend: Veränderung über (Monate)', min: 1, max: 24, step: 1, def: 12, presets: [3, 6, 12] },
    { key: 'band', label: 'Seitwärts-Band (Prozentpunkte)', min: 0, max: 1, step: 0.05, def: 0.25 },
  ],
  compute({ series, bars }, p) {
    const lvl = known(series.DFII10, LAG), ch = change(lvl, Math.round(p.months * 30.44), { pct: false, tol: 5 });
    const at = (d) => { const k = idxAt(ch, d); return k < 0 || Date.parse(d) - Date.parse(ch[k][0]) > 7 * 864e5 ? null : ch[k][1]; };
    const t = regimeTable(bars, (d) => { const v = at(d); return v == null ? null : v < -p.band ? 0 : v > p.band ? 2 : 1; },
      [`fällt (< −${fnum(p.band, 2)} Pp.)`, 'seitwärts', `steigt (> +${fnum(p.band, 2)} Pp.)`]);
    return {
      panel: { label: 'Realzins 10 J. (%)', series: lvl, color: COLOR, decimals: 2, lines: [{ v: 0, label: '0 %', color: '#5a6676' }] },
      table: {
        title: `Kurs je nach Trend des Realzinses über ${p.months} Monat${p.months === 1 ? '' : 'e'} (Monatsenden ${t.first ? dfmt(t.first).slice(3) : '–'} bis ${t.last ? dfmt(t.last).slice(3) : '–'})`,
        note: 'Realzins = Rendite 10-jähriger inflationsgeschützter US-Staatsanleihen (TIPS, FRED DFII10, ab 2003). Jedes Monatsende wird nach der Veränderung über das gewählte Fenster eingeordnet. Danach die Rendite des gewählten Kurses nach 3 und 12 Monaten. Die Fenster überlappen, die Monate sind keine unabhängigen Beobachtungen.',
        groups: t.groups, columns: t.columns, rows: t.rows,
      },
    };
  },
};
