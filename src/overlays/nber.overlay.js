import { addMonths, fnum, idxAt, mfmt, monthsBetween, pct, recessions } from '../chart/utils.js';

// US-Rezessionen laut NBER (FRED USREC): graue Schattierung von Beginn bis Ende der Rezession.
// Wichtig: Der NBER legt die Daten erst Monate später fest, im Rückblick ist das Overlay eine Orientierung, kein Echtzeit-Signal.
const COLOR = '#6b7684';

export default {
  id: 'nber', label: 'US-Rezessionen (NBER)', group: 'Konjunktur', order: 30, defaultOn: false, color: COLOR,
  about: 'Schattiert die vom NBER datierten US-Rezessionen (Monat nach dem Konjunkturhoch bis zum Konjunkturtief).',
  explain: "Schattiert sind die offiziellen US-Rezessionen. Das NBER datiert sie erst im Nachhinein, oft Monate später. Sie taugen deshalb nicht als Warnsignal, sondern als Hintergrund, um andere Signale einzuordnen.",
  needs: ['USREC'],
  params: [],
  compute({ series, px }) {
    const recs = recessions(series.USREC), spans = [], rows = [];
    for (const r of recs) {
      const label = `${mfmt(r.from)} bis ${r.ongoing ? 'heute' : mfmt(r.last)}`;
      spans.push({ from: r.from, to: r.to, color: COLOR, opacity: 0.22, short: `US-Rezession (NBER): ${label}`, title: `US-Rezession (NBER): ${label} (${r.months} Monate)` });
      const head = [mfmt(r.from), r.ongoing ? 'läuft' : mfmt(r.last), `${r.months}${r.ongoing ? '+' : ''}`];
      // Aktien-Kennzahlen nur, wenn die Kurse mindestens 24 Monate vor Beginn vorliegen
      if (px[0][0] > addMonths(r.from, -24)) { rows.push([...head, '–', '–', '–', '–', '–']); continue; }
      const iS = idxAt(px, r.from), iE = idxAt(px, r.to), w0 = idxAt(px, addMonths(r.from, -24));
      let hi = Math.max(w0, 0); for (let k = hi; k <= iS; k++) if (px[k][1] >= px[hi][1]) hi = k;
      let low = px[hi][1]; for (let k = hi; k <= iE; k++) low = Math.min(low, px[k][1]);
      rows.push([...head, `${px[hi][0].split('-').reverse().join('.')}`, String(monthsBetween(px[hi][0], r.from)), pct(px[iS][1] / px[hi][1] - 1), pct(low / px[hi][1] - 1), pct(px[iE][1] / px[iS][1] - 1)]);
    }
    return {
      spans,
      table: {
        title: `US-Rezessionen laut NBER: ${recs.length} seit ${recs.length ? recs[0].from.slice(0, 4) : '–'} (unabhängig vom Chart-Ausschnitt)`,
        note: 'Aktien-Hoch = höchster Schlusskurs in den 24 Monaten vor Rezessionsbeginn (Monate vor Beginn = Abstand dazu). Hoch bis Tief = größter Rückgang vom Hoch bis zum Ende der Rezession; spätere Tiefs (z. B. 2002) sind darin nicht enthalten. Der NBER datiert Rezessionen oft erst Monate bis über ein Jahr nach dem Beginn.',
        groups: [{ label: '', span: 3 }, { label: 'Index (Schlusskurse)', span: 5 }],
        columns: ['Beginn', 'Ende', 'Dauer (Mon.)', 'Aktien-Hoch davor', 'Mon. vor Beginn', 'Hoch bis Beginn', 'Hoch bis Tief', 'Beginn bis Ende'],
        rows,
      },
    };
  },
};
