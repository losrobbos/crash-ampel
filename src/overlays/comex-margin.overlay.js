import { dfmt, fnum, forward, idxAt, pct } from '../chart/utils.js';

// COMEX-Margins (nur Gold): Erhöhungen (▲) und Senkungen (▼) der Sicherheitsleistung für den Gold-Future GC, am Tag der Bekanntgabe.
// Ring = Erhöhungsserie (mindestens `count` Erhöhungen innerhalb von `window` Handelstagen), das eigentliche Warnsignal.
// Datenbasis: von Hand gepflegte Ereignisliste data/comex/gc-margins.json (ausgewählte Episoden, keine lückenlose Historie).
const COLOR = '#a0701a';
const usd = (x) => x.toLocaleString('de-DE') + ' $';
const lvl = (e, x) => (e.unit === '%' ? `${fnum(x, 1)} %` : usd(x));
const SURE = { hoch: '', mittel: ' · Quelle: mittlere Sicherheit', niedrig: ' · Quelle unsicher', auto: ' · automatisch erkannt' };

export default {
  id: 'comex-margin', label: 'COMEX-Margins', group: 'Terminmarkt', order: 50, defaultOn: true, color: COLOR,
  about: 'Margin-Änderungen der CME für den Gold-Future (ausgewählte Episoden). Ring = Serie von Erhöhungen in kurzer Zeit.',
  explain: "▲ und ▼ markieren Erhöhungen und Senkungen der Sicherheitsleistung für den Gold-Future am Tag der Bekanntgabe, ein Ring eine Serie von Erhöhungen in kurzer Zeit. Erhöhungen zwingen gehebelte Anleger, Geld nachzuschießen oder Positionen zu schließen, und kamen mehrfach kurz vor oder nach einem Hoch (2008, 2011, 2026). Die Liste umfasst ausgewählte Episoden; neue Änderungen werden über Webull erkannt.",
  sources: [["Aktuelle Gold-Margins bei der CME", "https://www.cmegroup.com/markets/metals/precious/gold.margins.html"]],
  needs: ['COMEX_GC_MARGIN'],
  refs: ['GOLD'],
  params: [
    { key: 'count', label: 'Serie: Mindestzahl Erhöhungen', min: 1, max: 5, step: 1, def: 2, presets: [1, 2, 3] },
    { key: 'window', label: 'Serie: Zeitfenster (Handelstage)', min: 5, max: 130, step: 1, def: 30, presets: [20, 30, 60] },
    { key: 'cuts', label: 'Senkungen zeigen', type: 'bool', def: true },
    { key: 'unsure', label: 'Unsichere Einträge einbeziehen', type: 'bool', def: true },
  ],
  compute({ series, bars }, p) {
    const byDate = new Map(bars.map((b, i) => [b[0], i])), ix = (d) => (byDate.has(d) ? byDate.get(d) : idxAt(bars, d));
    const ev = series.COMEX_GC_MARGIN.filter((e) => (p.unsure || e.sure !== 'niedrig') && bars.length && e.d >= bars[0][0]);
    const hikes = ev.filter((e) => e.kind === 'up').map((e) => ({ e, i: ix(e.d), chg: e.to / e.from - 1 }));
    const title = (e, what) => `${what}${e.from != null ? ` ${pct(e.to / e.from - 1).replace(/^(?!-)/, '+')} (${lvl(e, e.from)} → ${lvl(e, e.to)})` : ` (${lvl(e, e.to)})`}`
      + `${e.eff && e.eff !== e.d ? `, gültig ab ${dfmt(e.eff)}` : ''}${e.advisory ? `, CME ${e.advisory}` : ''}${e.note ? ` – ${e.note}` : ''}${SURE[e.sure] || ''}`;

    const markers = [];
    for (const e of ev) {
      if (e.kind === 'up') markers.push({ d: e.d, kind: 'up', color: COLOR, title: title(e, 'Margin-Erhöhung') });
      else if (e.kind === 'down' && p.cuts) markers.push({ d: e.d, kind: 'down', color: COLOR, title: title(e, 'Margin-Senkung') });
      else if (e.kind === 'method') markers.push({ d: e.d, kind: 'dot', color: '#8a8f98', title: title(e, 'Neue Berechnung') });
    }
    // Serien: die count-te Erhöhung innerhalb von window Handelstagen löst ein Signal aus; danach erst wieder nach einer Pause von window Tagen
    const signal = new Set(); let lastSig = -1e9;
    hikes.forEach((h, k) => {
      const n = hikes.slice(0, k + 1).filter((x) => x.i > h.i - p.window).length;
      if (n >= p.count && h.i - lastSig > p.window) { signal.add(k); lastSig = h.i; }
    });
    hikes.forEach((h, k) => { if (signal.has(k)) markers.push({ d: h.e.d, kind: 'ring', color: COLOR, title: `Erhöhungsserie: ${p.count === 1 ? 'Erhöhung' : `${p.count}. Erhöhung innerhalb von ${p.window} Handelstagen`}` }); });

    const cell = (x, k) => (x && x.r[k] != null ? pct(x.r[k]) : '–'), low = (x) => (x && x.w != null ? pct(x.w) : '–');
    const rows = hikes.map((h, k) => {
      const f = h.i >= 0 ? forward(bars, h.i, [21, 63, 126], 63) : null;
      return [dfmt(h.e.d), `${pct(h.chg).replace(/^(?!-)/, '+')} (${lvl(h.e, h.e.to)})`, signal.has(k) ? 'Serie' : '', cell(f, 0), cell(f, 1), cell(f, 2), low(f), h.e.sure];
    });
    return {
      markers,
      table: {
        title: `COMEX-Margin-Erhöhungen Gold: ${hikes.length} in der Liste, ${signal.size} Serie${signal.size === 1 ? '' : 'n'} (mind. ${p.count} in ${p.window} Handelstagen)`,
        note: 'Datum = Bekanntgabe durch die CME (gültig meist ab dem nächsten Handelsschluss). Bis 2025 Initial-Margin je Kontrakt in Dollar, seit 13.01.2026 Prozent vom Kontraktwert. Goldrendite nach 1, 3 und 6 Monaten (21, 63, 126 Handelstage, Schlusskurse des Futures) und schlimmster weiterer Rückgang innerhalb von 3 Monaten (am Tagestief), jeweils gegen den Schlusskurs am Tag der Bekanntgabe. Die Liste umfasst nur ausgewählte Episoden (2008, 2011, 2013, 2020, 2026) und wird von Hand gepflegt (data/comex/gc-margins.json); die Werte stützen sich auf Presseberichte, nicht auf geprüfte CME-Originale.',
        groups: [{ label: '', span: 3 }, { label: 'Gold danach', span: 4 }, { label: '', span: 1 }],
        columns: ['Bekanntgabe', 'Erhöhung (neu)', 'Signal', '1 Mon.', '3 Mon.', '6 Mon.', 'Tief 3 Mon.', 'Quelle'],
        rows,
      },
    };
  },
};
