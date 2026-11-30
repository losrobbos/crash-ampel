import { dfmt, fnum, forward, pct, weekKey } from '../chart/utils.js';

// VIX-Schwelle: markiert Episoden, in denen der VIX (Wochenhoch der Tagesschlusskurse) die Schwelle erreicht hat.
// Ring = erstes Überschreiten (das Signal in Echtzeit), Punkt = Höhepunkt der Episode.
const COLOR = '#c8402f';

export default {
  id: 'vix-spike', label: 'VIX-Schwelle', group: 'Volatilität', order: 10, defaultOn: true, color: COLOR,
  about: 'Markiert Episoden, in denen der VIX eine Schwelle erreicht hat (Kapitulation: ab 44).',
  needs: ['VIXCLS_MAX'],
  params: [
    { key: 'threshold', label: 'Schwelle', min: 10, max: 90, step: 1, def: 44, presets: [30, 35, 40, 44] },
    { key: 'gap', label: 'Pause zwischen Episoden (Wochen)', min: 1, max: 26, step: 1, def: 8 },
    { key: 'peaks', label: 'Höhepunkte als Punkt zeigen', type: 'bool', def: true },
  ],
  compute({ series, px }, p) {
    const vix = series.VIXCLS_MAX, byWeek = new Map(px.map(([d], i) => [weekKey(d), i]));
    // Episoden: beginnt, wenn die Schwelle erreicht wird und die letzten `gap` Wochen darunter lagen
    const eps = []; let lastAbove = -1e9;
    vix.forEach(([, v], k) => {
      if (v < p.threshold) return;
      if (k - lastAbove > p.gap) eps.push({ start: k, peak: k });
      else if (v > vix[eps[eps.length - 1].peak][1]) eps[eps.length - 1].peak = k;
      lastAbove = k;
    });
    const markers = [], rows = [];
    for (const e of eps) {
      const [sd, sv] = vix[e.start], [pd, pv, pday] = vix[e.peak];
      markers.push({ d: sd, kind: 'ring', color: COLOR, title: `VIX-Signal: Wochenhoch ${fnum(sv, 1)} (Schwelle ${p.threshold})` });
      if (p.peaks) markers.push({ d: pd, kind: 'dot', color: COLOR, title: `VIX-Höhepunkt ${fnum(pv, 1)} am ${dfmt(pday || pd)}` });
      const is = byWeek.get(weekKey(sd)), ip = byWeek.get(weekKey(pd));
      const a = is != null ? forward(px, is) : null, b = ip != null ? forward(px, ip) : null;
      const cell = (x, k) => (x && x.r[k] != null ? pct(x.r[k]) : '–'), low = (x) => (x && x.w != null ? pct(x.w) : '–');
      rows.push([dfmt(sd), `${fnum(pv, 1)} (${dfmt(pday || pd)})`, cell(a, 0), cell(a, 1), cell(a, 2), low(a), cell(b, 0), cell(b, 1), cell(b, 2), low(b)]);
    }
    return {
      markers,
      panel: { label: 'VIX (Wochenhoch der Tagesschlusskurse)', series: vix.map(([d, v]) => [d, v]), lines: [{ v: p.threshold, label: `Schwelle ${p.threshold}`, color: COLOR }], min: 0, color: '#1b2430', decimals: 1 },
      table: {
        title: `VIX ≥ ${p.threshold}: ${eps.length} Episode${eps.length === 1 ? '' : 'n'} seit ${vix.length ? dfmt(vix[0][0]).slice(6) : '–'} (unabhängig vom Chart-Ausschnitt)`,
        note: 'Rendite des Index nach 13, 26 und 52 Wochen sowie der schlimmste weitere Rückgang innerhalb von 26 Wochen, gemessen ab dem Signal-Wochenschluss bzw. ab dem Höhepunkt. Bei wenigen Episoden sind das Einzelfälle, keine Statistik.',
        groups: [{ label: '', span: 2 }, { label: 'ab Signal (Ring)', span: 4 }, { label: 'ab Höhepunkt (Punkt)', span: 4 }],
        columns: ['Signal', 'Höchstwert (Tag)', '13 Wo.', '26 Wo.', '52 Wo.', 'Tief 26 Wo.', '13 Wo.', '26 Wo.', '52 Wo.', 'Tief 26 Wo.'],
        rows,
      },
    };
  },
};
