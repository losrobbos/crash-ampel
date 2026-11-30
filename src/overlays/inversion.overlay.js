import { addMonths, dfmt, fnum, forward, mfmt, monthsBetween, pct, recessions, weekKey } from '../chart/utils.js';

// Zinskurven-Inversion: schattiert die Zeiträume, in denen der Abstand 10J minus 3M unter der Schwelle liegt (Standard 0).
// Raute = Beginn der Inversion, hohle Raute = Ende (Normalisierung der Kurve).
const COLOR = '#1d5fa8';

export default {
  id: 'inversion', label: 'Zinskurven-Inversion', group: 'Zinsen', order: 20, defaultOn: false, color: COLOR,
  about: 'Schattiert Zeiträume, in denen der Zins-Abstand 10 Jahre minus 3 Monate unter der Schwelle liegt (Standard 0 = invertiert).',
  needs: ['T10Y3M'],
  params: [
    { key: 'threshold', label: 'Schwelle (Prozentpunkte)', min: -3, max: 3, step: 0.1, def: 0, presets: [-0.5, 0, 0.5] },
    { key: 'minWeeks', label: 'Mindestdauer (Wochen)', min: 1, max: 26, step: 1, def: 4 },
    { key: 'gap', label: 'Lücke, die zusammengefasst wird (Wochen)', min: 0, max: 26, step: 1, def: 4 },
    { key: 'marks', label: 'Beginn und Ende markieren', type: 'bool', def: true },
  ],
  compute({ series, px }, p) {
    const s = series.T10Y3M, byWeek = new Map(px.map(([d], i) => [weekKey(d), i]));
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
    }, []).filter((r) => r.end - r.start + 1 >= p.minWeeks);

    const last = s.length - 1, spans = [], markers = [], rows = [];
    for (const r of runs) {
      const ongoing = r.end === last, [sd] = s[r.start], [ed] = s[r.end];
      const weeks = r.end - r.start + 1, low = Math.min(...s.slice(r.start, r.end + 1).map((x) => x[1]));
      spans.push({ from: sd, to: ed, color: COLOR, short: `Zinskurve invertiert seit ${dfmt(sd)}`, title: `Zinskurve unter ${fnum(p.threshold, 1)}: ${dfmt(sd)} bis ${ongoing ? 'heute' : dfmt(ed)} (${weeks} Wochen, tiefster Wert ${fnum(low, 2)})` });
      const endD = ongoing ? null : s[r.end + 1][0]; // erste Woche wieder über der Schwelle
      if (p.marks) {
        markers.push({ d: sd, kind: 'diamond', color: COLOR, title: `Inversion beginnt (Abstand ${fnum(s[r.start][1], 2)})` });
        if (endD) markers.push({ d: endD, kind: 'diamond', hollow: true, color: COLOR, title: `Inversion endet nach ${weeks} Wochen` });
      }
      const is = byWeek.get(weekKey(sd)), ie = endD ? byWeek.get(weekKey(endD)) : null;
      const f = (i) => (i != null ? forward(px, i, [26, 52, 104], 52) : null);
      const a = f(is), b = f(ie), cell = (x, k) => (x && x.r[k] != null ? pct(x.r[k]) : '–'), lw = (x) => (x && x.w != null ? pct(x.w) : '–');
      let rec = [];
      if (recs) {
        const nx = recs.find((x) => x.from >= sd.slice(0, 7) + '-01' && monthsBetween(sd, x.from) <= 36);
        rec = [nx ? `${mfmt(nx.from)} (+${monthsBetween(sd.slice(0, 7) + '-01', nx.from)} Mon.)` : addMonths(sd, 36) > s[last][0] ? 'offen' : 'keine'];
      }
      rows.push([dfmt(sd), ongoing ? 'läuft' : dfmt(endD), String(weeks), fnum(low, 2), ...rec, cell(a, 0), cell(a, 1), cell(a, 2), lw(a), cell(b, 0), cell(b, 1), cell(b, 2), lw(b)]);
    }
    return {
      spans, markers,
      panel: { label: 'Zinskurve: 10 Jahre minus 3 Monate (Pp.)', series: s, lines: [{ v: p.threshold, label: `Schwelle ${fnum(p.threshold, 1)}`, color: COLOR }], color: '#1b2430', decimals: 2 },
      table: {
        title: `Inversionen unter ${fnum(p.threshold, 1)}: ${rows.length} Episode${rows.length === 1 ? '' : 'n'} seit ${dfmt(s[0][0]).slice(6)} (unabhängig vom Chart-Ausschnitt)`,
        note: 'Rendite des Index nach 26, 52 und 104 Wochen sowie der schlimmste weitere Rückgang innerhalb von 52 Wochen, gemessen ab Beginn der Inversion bzw. ab ihrem Ende. Die Inversion selbst ist kein Verkaufssignal: Zwischen Beginn und Rezession liegen oft viele Monate, 2022 bis 2024 folgte keine Rezession. Die Spalte "Rezession danach" nutzt die NBER-Daten (nur sichtbar, wenn USREC geladen ist).',
        groups: [{ label: '', span: recs ? 5 : 4 }, { label: 'ab Beginn (Raute)', span: 4 }, { label: 'ab Ende (hohle Raute)', span: 4 }],
        columns: ['Beginn', 'Ende', 'Wochen', 'Tiefster Wert', ...(recs ? ['Rezession danach (≤ 36 Mon.)'] : []), '26 Wo.', '52 Wo.', '104 Wo.', 'Tief 52 Wo.', '26 Wo.', '52 Wo.', '104 Wo.', 'Tief 52 Wo.'],
        rows,
      },
    };
  },
};
