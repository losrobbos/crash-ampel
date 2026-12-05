import { addMonths, dfmt, fnum, forward, idxAt, mfmt, monthsBetween, pct, recessions } from '../chart/utils.js';

// Zinskurven-Inversion: schattiert die Zeiträume, in denen der Abstand 10J minus 3M unter der Schwelle liegt (Standard 0).
// Raute = Beginn der Inversion, hohle Raute = Ende (Normalisierung der Kurve).
const COLOR = '#1d5fa8';

export default {
  id: 'inversion', label: 'Zinskurven-Inversion', group: 'Zinsen & Inflation', order: 20, defaultOn: false, color: COLOR,
  about: 'Schattiert Zeiträume, in denen der Zins-Abstand 10 Jahre minus 3 Monate unter der Schwelle liegt (Standard 0 = invertiert).',
  explain: "Schattiert sind Phasen, in denen zehnjährige Staatsanleihen weniger rentieren als dreimonatige. Die Inversion ging vielen Rezessionen voraus, aber mit sehr unterschiedlichem Vorlauf, und 2022 bis 2024 folgte keine. Die Tabelle zeigt die Kursentwicklung nach Beginn und Ende jeder Inversion.",
  needs: ['T10Y3M'],
  params: [
    { key: 'threshold', label: 'Schwelle (Prozentpunkte)', min: -3, max: 3, step: 0.1, def: 0, presets: [-0.5, 0, 0.5] },
    { key: 'minDays', label: 'Mindestdauer (Handelstage)', min: 1, max: 130, step: 1, def: 20 },
    { key: 'gap', label: 'Lücke, die zusammengefasst wird (Handelstage)', min: 0, max: 130, step: 1, def: 20 },
    { key: 'marks', label: 'Beginn und Ende markieren', type: 'bool', def: true },
  ],
  compute({ series, bars }, p) {
    const s = series.T10Y3M, byDate = new Map(bars.map((b, i) => [b[0], i])), ix = (d) => (byDate.has(d) ? byDate.get(d) : idxAt(bars, d));
    const recs = series.USREC ? recessions(series.USREC) : null; // optional: ergänzt die Spalte "Rezession danach"
    // 1) zusammenhängende Läufe unter der Schwelle
    let runs = []; let cur = null;
    s.forEach(([, v], k) => {
      if (v < p.threshold) { if (cur) cur.end = k; else { cur = { start: k, end: k }; runs.push(cur); } } else cur = null;
    });
    // 2) kurze Lücken schließen, 3) zu kurze Läufe verwerfen
    runs = runs.reduce((acc, r) => {
      const l = acc[acc.length - 1];
      if (l && r.start - l.end - 1 <= p.gap) l.end = r.end; else acc.push({ ...r });
      return acc;
    }, []).filter((r) => r.end - r.start + 1 >= p.minDays);

    const last = s.length - 1, spans = [], markers = [], rows = [];
    for (const r of runs) {
      const ongoing = r.end === last, [sd] = s[r.start], [ed] = s[r.end];
      const days = r.end - r.start + 1, low = Math.min(...s.slice(r.start, r.end + 1).map((x) => x[1]));
      spans.push({ from: sd, to: ed, color: COLOR, short: `Zinskurve invertiert seit ${dfmt(sd)}`, title: `Zinskurve unter ${fnum(p.threshold, 1)}: ${dfmt(sd)} bis ${ongoing ? 'heute' : dfmt(ed)} (${days} Handelstage, tiefster Wert ${fnum(low, 2)})` });
      const endD = ongoing ? null : s[r.end + 1][0]; // erste Woche wieder über der Schwelle
      if (p.marks) {
        markers.push({ d: sd, kind: 'diamond', color: COLOR, title: `Inversion beginnt (Abstand ${fnum(s[r.start][1], 2)})` });
        if (endD) markers.push({ d: endD, kind: 'diamond', hollow: true, color: COLOR, title: `Inversion endet nach ${days} Handelstagen` });
      }
      const is = ix(sd), ie = endD ? ix(endD) : -1;
      const f = (i) => (i >= 0 ? forward(bars, i, [126, 252, 504], 252) : null);
      const a = f(is), b = f(ie), cell = (x, k) => (x && x.r[k] != null ? pct(x.r[k]) : '–'), lw = (x) => (x && x.w != null ? pct(x.w) : '–');
      let rec = [];
      if (recs) {
        const nx = recs.find((x) => x.from >= sd.slice(0, 7) + '-01' && monthsBetween(sd, x.from) <= 36);
        rec = [nx ? `${mfmt(nx.from)} (+${monthsBetween(sd.slice(0, 7) + '-01', nx.from)} Mon.)` : addMonths(sd, 36) > s[last][0] ? 'offen' : 'keine'];
      }
      rows.push([dfmt(sd), ongoing ? 'läuft' : dfmt(endD), String(days), fnum(low, 2), ...rec, cell(a, 0), cell(a, 1), cell(a, 2), lw(a), cell(b, 0), cell(b, 1), cell(b, 2), lw(b)]);
    }
    return {
      spans, markers,
      panel: { label: 'Zinskurve: 10 Jahre minus 3 Monate (Pp.)', series: s, agg: 'last', lines: [{ v: p.threshold, label: `Schwelle ${fnum(p.threshold, 1)}`, color: COLOR }], color: '#1b2430', decimals: 2 },
      table: {
        title: `Inversionen unter ${fnum(p.threshold, 1)}: ${rows.length} Episode${rows.length === 1 ? '' : 'n'} seit ${dfmt(s[0][0]).slice(6)} (unabhängig vom Chart-Ausschnitt)`,
        note: 'Rendite des Index nach 6, 12 und 24 Monaten (126, 252, 504 Handelstage, Schlusskurse) sowie der schlimmste weitere Rückgang innerhalb von 12 Monaten (gemessen am Tagestief), jeweils gegen den Schlusskurs am Beginn bzw. Ende der Inversion. Die Inversion selbst ist kein Verkaufssignal: Zwischen Beginn und Rezession liegen oft viele Monate, 2022 bis 2024 folgte keine Rezession. Die Spalte "Rezession danach" nutzt die NBER-Daten (nur sichtbar, wenn USREC geladen ist).',
        groups: [{ label: '', span: recs ? 5 : 4 }, { label: 'ab Beginn (Raute)', span: 4 }, { label: 'ab Ende (hohle Raute)', span: 4 }],
        columns: ['Beginn', 'Ende', 'Handelstage', 'Tiefster Wert', ...(recs ? ['Rezession danach (≤ 36 Mon.)'] : []), '6 Mon.', '12 Mon.', '24 Mon.', 'Tief 12 Mon.', '6 Mon.', '12 Mon.', '24 Mon.', 'Tief 12 Mon.'],
        rows,
      },
    };
  },
};
