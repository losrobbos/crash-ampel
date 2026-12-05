import cfg from '../ampel/aktien.js';
import { COLORS, LABEL, fredUrl, levelAt } from '../engine.js';
import { dfmt, fnum, idxAt, known, shiftDays, regimeTable } from '../chart/utils.js';

// Baut ein Overlay aus einem Indikator der Crash-Ampel (src/ampel/aktien.js): gleiche Reihe, gleicher Veröffentlichungsverzug,
// gleiche Schwellen und Farbregeln wie auf der Ampel-Seite. Die Reihen kommen fertig berechnet aus data-aktien.json (Wochenwerte).
// Keine eigene *.overlay.js-Datei, damit import.meta.glob sie nicht als Overlay registriert.
//
// id: Indikator-ID in der Ampel-Konfiguration; o: Anzeige (label?, group, order, color, about, explain, step, sources?, decimals?,
// axisMax? = voreingestellte Obergrenze der Achse bei extremen Ausreißern, z. B. Erstanträge 2020)
export function ampelOverlay(id, o) {
  const ind = cfg.indicators.find((i) => i.id === id);
  if (!ind) throw new Error(`Ampel-Indikator ${id} fehlt in src/ampel/aktien.js`);
  const lag = ind.lag || 0, dec = o.decimals ?? 2, unit = ind.unit || '';
  const f = (v) => fnum(v, dec) + unit;
  const [lo, hi] = ind.scale, span = hi - lo;
  const thrParam = (key, label, def) => ({ key, label, min: +(lo - span).toFixed(4), max: +(hi + span).toFixed(4), step: o.step, def });
  return {
    id: `ampel-${id.toLowerCase().replace(/_/g, '-')}`,
    label: o.label || ind.name, group: o.group, order: o.order, defaultOn: false, color: o.color,
    about: o.about, explain: o.explain,
    sources: o.sources || [[`${ind.fred || ind.id} bei FRED`, fredUrl(ind.fred || ind.id)]],
    needs: [id],
    params: [
      thrParam('yellow', `Gelb ab${ind.dir < 0 ? ' (unter)' : ''}`, ind.t[0]),
      thrParam('red', `Rot ab${ind.dir < 0 ? ' (unter)' : ''}`, ind.t[1]),
      { key: 'shadeRed', label: 'Rot-Phasen schattieren', type: 'bool', def: true },
      { key: 'shadeYellow', label: 'Gelb-Phasen schattieren', type: 'bool', def: false },
      { key: 'marks', label: 'Beginn jeder Rot-Phase markieren', type: 'bool', def: true },
      // Nur bei Reihen mit extremen Ausreißern (o.axisMax): Obergrenze der Achse, 0 = automatisch; ändert keine Farbe und keine Tabelle
      ...(o.axisMax ? [{ key: 'axisMax', label: `Achse bis${unit ? ` (${unit.trim()})` : ''}, 0 = automatisch`, min: 0, max: o.axisMax * 50, step: o.axisMax / 10, def: o.axisMax, presets: [0, o.axisMax, o.axisMax * 2] }] : []),
    ],
    compute({ series, bars }, p) {
      // Wert erst ab dem Tag der Veröffentlichung (wie in der Ampel), Farbe einschließlich Anstiegsregel
      const s = known(series[id], lag), t = [p.yellow, p.red];
      const lv = s.map((_, k) => levelAt(ind, s, k, t));
      // Schattierung und Ring in der Farbe des Overlays (nicht Ampel-Rot), damit mehrere Overlays unterscheidbar bleiben; Gelb heller als Rot
      // Zusammenhängende Phasen gleicher Farbe; Ende = Tag vor dem nächsten Wert (bei laufender Phase der letzte Wert)
      const phases = []; let cur = null;
      lv.forEach((c, k) => { if (cur && cur.c === c) cur.end = k; else { cur = { c, start: k, end: k }; phases.push(cur); } });
      const spans = [], markers = [];
      for (const ph of phases) {
        if (ph.c === 0) continue;
        const from = s[ph.start][0], ongoing = ph.end === s.length - 1, to = ongoing ? s[ph.end][0] : shiftDays(s[ph.end + 1][0], -1);
        const peak = s.slice(ph.start, ph.end + 1).reduce((m, x) => (ind.dir * x[1] > ind.dir * m ? x[1] : m), s[ph.start][1]);
        const text = `${o.label || ind.name} ${LABEL[ph.c]}: ${dfmt(from)} bis ${ongoing ? 'heute' : dfmt(to)} (${ind.dir > 0 ? 'Höchstwert' : 'Tiefstwert'} ${f(peak)})`;
        if ((ph.c === 2 && p.shadeRed) || (ph.c === 1 && p.shadeYellow)) {
          spans.push({ from, to, color: o.color, opacity: ph.c === 2 ? 0.16 : 0.07, short: `${o.label || ind.name} ${LABEL[ph.c]} seit ${dfmt(from)}`, title: text });
        }
        if (ph.c === 2 && p.marks) markers.push({ d: from, kind: 'ring', color: o.color, title: `${o.label || ind.name} springt auf Rot (${f(s[ph.start][1])})` });
      }
      // Regime-Tabelle: Monatsende nach der damals bekannten Farbe einordnen (Wert höchstens 14 Tage alt)
      const at = (d) => { const k = idxAt(s, d); return k < 0 || Date.parse(d) - Date.parse(s[k][0]) > 14 * 864e5 ? null : lv[k]; };
      const tb = regimeTable(bars, at, [`Grün (${ind.dir > 0 ? 'unter' : 'über'} ${f(t[0])})`, `Gelb`, `Rot (${ind.dir > 0 ? 'ab' : 'unter'} ${f(t[1])})`]);
      const same = t[0] === ind.t[0] && t[1] === ind.t[1];
      return {
        spans, markers,
        panel: {
          label: `${o.label || ind.name}${unit ? ` (${unit.trim()})` : ''}`, series: s, hold: 10, color: o.color, decimals: dec, max: p.axisMax || undefined,
          // Beschriftung der Gelb-Linie auf der Seite zur grünen Zone, damit sie sich nicht mit der Rot-Beschriftung überdeckt
          lines: [{ v: t[0], label: `Gelb ${fnum(t[0], dec)}`, color: COLORS[1], below: ind.dir > 0 }, { v: t[1], label: `Rot ${fnum(t[1], dec)}`, color: COLORS[2], below: ind.dir < 0 }],
        },
        table: {
          title: `Kurs je nach Farbe von ${o.label || ind.name} (Monatsenden ${tb.first ? dfmt(tb.first).slice(3) : '–'} bis ${tb.last ? dfmt(tb.last).slice(3) : '–'})`,
          note: `Schwellen ${same ? 'wie in der Ampel' : `abweichend von der Ampel (dort Gelb ${fnum(ind.t[0], dec)}, Rot ${fnum(ind.t[1], dec)})`}${ind.rise ? `; schneller Anstieg um ≥ ${fnum(ind.rise, 2)} in 4 Wochen zählt mindestens als Gelb` : ''}. ${lag ? `Werte zählen erst ab Veröffentlichung (${lag} Tage nach dem Stichtag). ` : ''}Jedes Monatsende wird nach der damals bekannten Farbe eingeordnet, danach die Rendite des gewählten Kurses nach 3 und 12 Monaten. Die Fenster überlappen, die Monate sind keine unabhängigen Beobachtungen: Hinweise, keine Statistik.`,
          groups: tb.groups, columns: tb.columns, rows: tb.rows,
        },
      };
    },
  };
}
