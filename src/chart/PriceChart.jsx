import { memo, useEffect, useMemo, useState } from 'react';
import { COLORS, LABEL } from '../engine.js';
import { dfmt, fnum, weekKey } from './utils.js';

// Gemeinsamer Chart-Kern: Indexverlauf (log), optional Ampelleiste (band) und Overlays aus src/overlays/
// strip: [{ d, p, c? }] je Woche; overlays: [{ id, label, markers, spans, panel }] (Ergebnis von overlay.compute)
const W = 900, H = 260, TOP = 8, BAND_Y = 214, BAND_H = 26, GRID_BOTTOM = BAND_Y + BAND_H, PANEL_H = 96;
const INK = '#1b2430';

// Statische Ebene (Gitter, Ampelleiste, Kurslinie): wird beim Hovern nicht neu gezeichnet
const Layer = memo(function Layer({ strip, g, band }) {
  return (
    <>
      {g.ticks.map((t) => (
        <g key={t.i}>
          <line x1={g.x(t.i)} x2={g.x(t.i)} y1={TOP} y2={GRID_BOTTOM} stroke="#d3d9e0" strokeWidth="1" />
          <text x={g.x(t.i)} y={H - 4} fontSize="12" fill="#5a6676" textAnchor={t.a}>{t.yr}</text>
        </g>
      ))}
      {band && strip.map((s, i) => s.c != null && <rect key={i} x={g.x(i) - g.cw / 2} y={BAND_Y} width={g.cw} height={BAND_H} fill={COLORS[s.c]} />)}
      <polyline points={g.pts} fill="none" stroke={INK} strokeWidth="1.4" />
    </>
  );
});

// Overlay-Ergebnisse (mit Datumsangaben) auf die Wochenindizes des sichtbaren Ausschnitts abbilden
function useShapes(strip, overlays) {
  return useMemo(() => {
    const P = strip.length, byWeek = new Map(strip.map((s, i) => [weekKey(s.d), i]));
    const first = (d) => { let lo = 0, hi = P; while (lo < hi) { const m = (lo + hi) >> 1; if (strip[m].d >= d) hi = m; else lo = m + 1; } return lo; };
    const last = (d) => { let lo = 0, hi = P; while (lo < hi) { const m = (lo + hi) >> 1; if (strip[m].d <= d) lo = m + 1; else hi = m; } return lo - 1; };
    const markers = [], spans = [], panels = [];
    for (const o of overlays) {
      for (const m of o.markers || []) { const i = byWeek.get(weekKey(m.d)); if (i != null) markers.push({ ...m, i, oid: o.id }); }
      for (const s of o.spans || []) { const i0 = first(s.from), i1 = last(s.to); if (i0 <= i1) spans.push({ ...s, i0, i1 }); }
      if (o.panel) {
        const byW = new Map(o.panel.series.map(([d, v]) => [weekKey(d), v]));
        const vals = strip.map((s) => (byW.has(weekKey(s.d)) ? byW.get(weekKey(s.d)) : null));
        panels.push({ ...o.panel, id: o.id, vals });
      }
    }
    return { markers, spans, panels };
  }, [strip, overlays]);
}

function Panel({ p, g, h, handlers }) {
  const vs = p.vals.filter((v) => v != null), lines = p.lines || [];
  const dmin = Math.min(...vs, ...lines.map((l) => l.v)), dmax = Math.max(...vs, ...lines.map((l) => l.v)), pad = (dmax - dmin) * 0.05;
  const lo = p.min ?? dmin - pad, hi = p.min != null ? dmax * 1.05 || 1 : dmax + pad;
  const T = 18, B = PANEL_H - 8, y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (B - T);
  const segs = []; let cur = [];
  p.vals.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(`${g.x(i).toFixed(1)},${y(v).toFixed(1)}`); });
  if (cur.length) segs.push(cur);
  const cx = h != null ? g.x(h) : 0, hv = h != null ? p.vals[h] : null;
  return (
    <svg viewBox={`0 0 ${W} ${PANEL_H}`} className="chart panel" role="img" aria-label={`${p.label}: Verlauf mit Schwellenlinie`} {...handlers}>
      <text x="6" y="12" fontSize="12" fill="#5a6676">{p.label}</text>
      {lines.map((l, k) => (
        <g key={k}>
          <line x1="0" x2={W} y1={y(l.v)} y2={y(l.v)} stroke={l.color || INK} strokeDasharray="4 3" strokeWidth="1.2" />
          <text x={W - 6} y={y(l.v) - 4} fontSize="12" fill={l.color || INK} textAnchor="end">{l.label}</text>
        </g>
      ))}
      {segs.map((s, k) => <polyline key={k} points={s.join(' ')} fill="none" stroke={p.color || INK} strokeWidth="1.3" />)}
      {h != null && (
        <g pointerEvents="none">
          <line x1={cx} x2={cx} y1={T - 6} y2={B} stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
          {hv != null && <circle cx={cx} cy={y(hv)} r="3.5" fill="#fff" stroke={INK} strokeWidth="2" />}
        </g>
      )}
    </svg>
  );
}

export default function PriceChart({ strip, band = false, overlays = [] }) {
  const P = strip.length, [h, setH] = useState(null);
  const bottom = band ? 204 : 236;
  const g = useMemo(() => {
    const lp = strip.map((s) => Math.log(s.p)), lo = Math.min(...lp), hi = Math.max(...lp);
    const x = (i) => (i / (P - 1)) * W, y = (v) => TOP + (1 - (v - lo) / (hi - lo || 1)) * (bottom - TOP);
    const span = +strip[P - 1].d.slice(0, 4) - +strip[0].d.slice(0, 4), step = span > 40 ? 10 : span > 20 ? 5 : span > 10 ? 2 : 1;
    const ticks = [];
    strip.forEach((s, i) => {
      const yr = +s.d.slice(0, 4);
      if (yr % step === 0 && (i === 0 || +strip[i - 1].d.slice(0, 4) !== yr)) {
        const px = x(i); ticks.push({ i, yr, a: px < 24 ? 'start' : px > W - 24 ? 'end' : 'middle' });
      }
    });
    return { lp, x, y, cw: W / (P - 1) + 0.4, ticks, pts: lp.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ') };
  }, [strip, P, bottom]);
  const shapes = useShapes(strip, overlays);

  useEffect(() => setH(null), [strip]);

  const clamp = (n) => Math.max(0, Math.min(P - 1, n));
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setH(clamp(Math.round(((e.clientX - r.left) / r.width) * (P - 1))));
  };
  const key = (e) => {
    const step = e.shiftKey ? 13 : 1; let n = h ?? P - 1;
    if (e.key === 'ArrowLeft') n -= step; else if (e.key === 'ArrowRight') n += step;
    else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = P - 1; else return;
    e.preventDefault(); setH(clamp(n));
  };
  const pointer = { onPointerMove: pick, onPointerDown: pick, onPointerLeave: (e) => e.pointerType === 'mouse' && setH(null) };

  const s = h != null ? strip[h] : null, cx = s ? g.x(h) : 0;
  const hits = s ? shapes.markers.filter((m) => m.i === h) : [], inSpans = s ? shapes.spans.filter((sp) => h >= sp.i0 && h <= sp.i1) : [];
  return (
    <div className="chartwrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" tabIndex={0} role="img"
        aria-label={`Indexverlauf${band ? ' mit Ampelfarbe je Woche' : ''}${shapes.markers.length ? ` und ${shapes.markers.length} Markierungen` : ''}. Pfeiltasten wählen die Woche, Umschalt+Pfeil springt 13 Wochen.`}
        {...pointer} onKeyDown={key} onFocus={() => h == null && setH(P - 1)} onBlur={() => setH(null)}>
        {shapes.spans.map((sp, k) => <rect key={k} x={g.x(sp.i0) - g.cw / 2} y={TOP} width={g.x(sp.i1) - g.x(sp.i0) + g.cw} height={bottom - TOP} fill={sp.color || '#c8402f'} opacity={sp.opacity ?? 0.14}><title>{sp.title}</title></rect>)}
        <Layer strip={strip} g={g} band={band} />
        {shapes.markers.map((m, k) => (
          m.kind === 'ring'
            ? <circle key={k} cx={g.x(m.i)} cy={g.y(g.lp[m.i])} r="10" fill="none" stroke={m.color || '#c8402f'} strokeWidth="2.5"><title>{m.title}</title></circle>
            : m.kind === 'diamond'
              ? <polygon key={k} points={`${g.x(m.i)},${g.y(g.lp[m.i]) - 7} ${g.x(m.i) + 7},${g.y(g.lp[m.i])} ${g.x(m.i)},${g.y(g.lp[m.i]) + 7} ${g.x(m.i) - 7},${g.y(g.lp[m.i])}`} fill={m.hollow ? '#fff' : m.color || '#1d5fa8'} stroke={m.color || '#1d5fa8'} strokeWidth="2"><title>{m.title}</title></polygon>
              : <circle key={k} cx={g.x(m.i)} cy={g.y(g.lp[m.i])} r="4" fill={m.color || '#c8402f'} stroke="#fff" strokeWidth="1.2"><title>{m.title}</title></circle>
        ))}
        {s && (
          <g pointerEvents="none">
            <line x1={cx} x2={cx} y1={TOP} y2={band ? GRID_BOTTOM : bottom} stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
            {band && <rect x={cx - Math.max(g.cw, 3) / 2} y={BAND_Y - 1} width={Math.max(g.cw, 3)} height={BAND_H + 2} fill="none" stroke={INK} strokeWidth="2" />}
            <circle cx={cx} cy={g.y(g.lp[h])} r="4.5" fill="#fff" stroke={INK} strokeWidth="2" />
          </g>
        )}
      </svg>
      {shapes.panels.map((p) => <Panel key={p.id} p={p} g={g} h={h} handlers={pointer} />)}
      {s && (
        <div className="tip" role="status" style={{ left: `${(cx / W) * 100}%`, transform: `translateX(${cx < W * 0.15 ? '0' : cx > W * 0.85 ? '-100%' : '-50%'})` }}>
          <b>{dfmt(s.d)}</b> <small>Wochenschluss</small>
          <span>Index {s.p.toLocaleString('de-DE', { maximumFractionDigits: 0 })}</span>
          {band && <span>{s.c != null ? <><i className="dot" style={{ background: COLORS[s.c] }} /> {LABEL[s.c]}</> : 'keine Ampel (zu wenig Daten)'}</span>}
          {shapes.panels.map((p) => p.vals[h] != null && <span key={p.id}>{p.label}: {fnum(p.vals[h], p.decimals ?? 1)}</span>)}
          {inSpans.map((sp, k) => <span key={`s${k}`}>{sp.short || sp.title}</span>)}
          {hits.map((m, k) => <span key={k}>{m.title}</span>)}
        </div>
      )}
    </div>
  );
}
