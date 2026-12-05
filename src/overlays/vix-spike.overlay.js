import { dfmt, fnum, forward, idxAt, pct } from '../chart/utils.js';

// VIX-Schwelle: markiert Episoden, in denen der VIX (Tagesschluss) die Schwelle erreicht hat.
// Ring = erster Tag über der Schwelle (das Signal in Echtzeit), Punkt = Höhepunkt der Episode.
const COLOR = '#c8402f';

export default {
  id: 'vix-spike', label: 'VIX-Schwelle', group: 'Volatilität', order: 10, defaultOn: true, color: COLOR,
  about: 'Markiert Episoden, in denen der VIX-Schlusskurs eine Schwelle erreicht hat (Kapitulation: ab 44).',
  explain: "Ein Ring markiert den ersten Tag, an dem der VIX-Schlusskurs die Schwelle erreicht, ein Punkt den Höhepunkt der Episode. Werte ab etwa 40 traten meist in Panikphasen nahe am Kurstief auf. Die Tabelle zeigt, wie sich der gewählte Kurs danach entwickelt hat.",
  needs: ['VIXCLS'],
  params: [
    { key: 'threshold', label: 'Schwelle', min: 10, max: 90, step: 1, def: 44, presets: [30, 35, 40, 44] },
    { key: 'gap', label: 'Pause zwischen Episoden (Handelstage)', min: 1, max: 130, step: 1, def: 40 },
    { key: 'peaks', label: 'Höhepunkte als Punkt zeigen', type: 'bool', def: true },
  ],
  compute({ series, bars }, p) {
    const vix = series.VIXCLS, byDate = new Map(bars.map((b, i) => [b[0], i])), ix = (d) => (byDate.has(d) ? byDate.get(d) : idxAt(bars, d));
    // Episoden: beginnt, wenn die Schwelle erreicht wird und die letzten `gap` Handelstage darunter lagen
    const eps = []; let lastAbove = -1e9;
    vix.forEach(([, v], k) => {
      if (v < p.threshold) return;
      if (k - lastAbove > p.gap) eps.push({ start: k, peak: k });
      else if (v > vix[eps[eps.length - 1].peak][1]) eps[eps.length - 1].peak = k;
      lastAbove = k;
    });
    const markers = [], rows = [];
    for (const e of eps) {
      const [sd, sv] = vix[e.start], [pd, pv] = vix[e.peak];
      markers.push({ d: sd, kind: 'ring', color: COLOR, title: `VIX-Signal: Schluss ${fnum(sv, 1)} (Schwelle ${p.threshold})` });
      if (p.peaks) markers.push({ d: pd, kind: 'dot', color: COLOR, title: `VIX-Höhepunkt: Schluss ${fnum(pv, 1)}` });
      const is = ix(sd), ip = ix(pd);
      const a = is >= 0 ? forward(bars, is) : null, b = ip >= 0 ? forward(bars, ip) : null;
      const cell = (x, k) => (x && x.r[k] != null ? pct(x.r[k]) : '–'), low = (x) => (x && x.w != null ? pct(x.w) : '–');
      rows.push([dfmt(sd), `${fnum(pv, 1)} (${dfmt(pd)})`, cell(a, 0), cell(a, 1), cell(a, 2), low(a), cell(b, 0), cell(b, 1), cell(b, 2), low(b)]);
    }
    return {
      markers,
      panel: { label: 'VIX (Tagesschluss)', series: vix, agg: 'max', lines: [{ v: p.threshold, label: `Schwelle ${p.threshold}`, color: COLOR }], min: 0, color: '#1b2430', decimals: 1 },
      table: {
        title: `VIX ≥ ${p.threshold}: ${eps.length} Episode${eps.length === 1 ? '' : 'n'} seit ${vix.length ? dfmt(vix[0][0]).slice(6) : '–'} (unabhängig vom Chart-Ausschnitt)`,
        note: 'Rendite des Index nach 3, 6 und 12 Monaten (63, 126, 252 Handelstage, Schlusskurse) sowie der schlimmste weitere Rückgang innerhalb von 6 Monaten (gemessen am Tagestief), jeweils gegen den Schlusskurs des Signaltags bzw. des Höhepunkts. Der VIX ist der Tagesschlusskurs; Tageshochs während des Handels stehen bei FRED nicht zur Verfügung. Bei wenigen Episoden sind das Einzelfälle, keine Statistik.',
        groups: [{ label: '', span: 2 }, { label: 'ab Signal (Ring)', span: 4 }, { label: 'ab Höhepunkt (Punkt)', span: 4 }],
        columns: ['Signal', 'Höchstwert (Tag)', '3 Mon.', '6 Mon.', '12 Mon.', 'Tief 6 Mon.', '3 Mon.', '6 Mon.', '12 Mon.', 'Tief 6 Mon.'],
        rows,
      },
    };
  },
};
