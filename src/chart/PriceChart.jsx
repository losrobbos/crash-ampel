import { memo, useEffect, useMemo, useState } from 'react';
import { COLORS, LABEL } from '../engine.js';
import { MON, dfmt, fnum, weekKey } from './utils.js';

// Gemeinsamer Chart-Kern: Indexverlauf (Linie oder Kerzen, log oder linear), optional Ampelleiste (band) und Overlays aus src/overlays/
// strip: [{ d, p, o?, h?, l?, c? }] je Woche oder Tag (p = Schlusskurs); overlays: [{ id, label, markers, spans, panel }] (Ergebnis von overlay.compute)
// mode: 'week' (Marker/Panels werden wochenweise zugeordnet) oder 'day' (tagesgenau); kind: 'line' | 'candles'; scale: 'log' | 'linear'; ticks: 'year' | 'month'
// tip: 'float' (schwebendes Fenster, immer seitlich der Hover-Position) oder 'bar' (feste Info-Leiste über dem Chart, verdeckt nichts; Indikatorwerte stehen im Titel ihres Panels)
const W = 900, H = 260, TOP = 8, BAND_Y = 214, BAND_H = 26, GRID_BOTTOM = BAND_Y + BAND_H, PANEL_H = 96;
const INK = '#1b2430';
const gapDays = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

// Statische Ebene (Gitter, Ampelleiste, Kurslinie oder Kerzen): wird beim Hovern nicht neu gezeichnet
const Layer = memo(function Layer({ strip, g, band, cand }) {
  return (
    <>
      {g.ticks.map((t) => (
        <g key={t.i}>
          <line x1={g.x(t.i)} x2={g.x(t.i)} y1={TOP} y2={GRID_BOTTOM} stroke="#d3d9e0" strokeWidth="1" />
          <text x={g.x(t.i)} y={H - 4} fontSize="12" fill="#5a6676" textAnchor={t.a}>{t.yr}</text>
        </g>
      ))}
      {band && strip.map((s, i) => s.c != null && <rect key={i} x={g.x(i) - g.cw / 2} y={BAND_Y} width={g.cw} height={BAND_H} fill={COLORS[s.c]} />)}
      {cand
        ? strip.map((s, i) => {
          const x = g.x(i), top = g.yv(Math.max(s.o, s.p)), bot = g.yv(Math.min(s.o, s.p));
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={g.yv(s.h)} y2={g.yv(s.l)} stroke={INK} strokeWidth="1" />
              <rect x={x - g.bw / 2} y={top} width={g.bw} height={Math.max(1, bot - top)} fill={s.p >= s.o ? '#fff' : INK} stroke={INK} strokeWidth="1" />
            </g>
          );
        })
        : <polyline points={g.pts} fill="none" stroke={INK} strokeWidth="1.4" />}
    </>
  );
});

// Overlay-Ergebnisse (mit Datumsangaben) auf die Indizes des sichtbaren Ausschnitts abbilden
function useShapes(strip, overlays, mode) {
  return useMemo(() => {
    const P = strip.length, byWeek = new Map(strip.map((s, i) => [weekKey(s.d), i])), byDay = new Map(strip.map((s, i) => [s.d, i]));
    const first = (d) => { let lo = 0, hi = P; while (lo < hi) { const m = (lo + hi) >> 1; if (strip[m].d >= d) hi = m; else lo = m + 1; } return lo; };
    const last = (d) => { let lo = 0, hi = P; while (lo < hi) { const m = (lo + hi) >> 1; if (strip[m].d <= d) lo = m + 1; else hi = m; } return lo - 1; };
    const idxOf = (d) => {
      if (mode !== 'day') return byWeek.get(weekKey(d));
      if (byDay.has(d)) return byDay.get(d);
      return d < strip[0].d || d > strip[P - 1].d ? undefined : last(d); // Nicht-Handelstag: letzter Handelstag davor
    };
    // hold: so viele Tage wird der letzte Wert weitergeführt (Tagesansicht: 5, Monatsreihen z. B. 45); ohne hold zeigt die Wochenansicht je Woche Maximum/Letzten
    const mapSeries = (series, agg, hold) => {
      if (mode === 'day' || hold) {
        const out = []; let j = -1, h = hold ?? 5;
        for (const s of strip) { while (j + 1 < series.length && series[j + 1][0] <= s.d) j++; out.push(j >= 0 && gapDays(series[j][0], s.d) <= h ? series[j][1] : null); }
        return out;
      }
      const byW = new Map();
      for (const [d, v] of series) { const k = weekKey(d), c = byW.get(k); byW.set(k, c == null ? v : agg === 'max' ? Math.max(c, v) : v); }
      return strip.map((s) => (byW.has(weekKey(s.d)) ? byW.get(weekKey(s.d)) : null));
    };
    const markers = [], spans = [], panels = [];
    for (const o of overlays) {
      for (const m of o.markers || []) { const i = idxOf(m.d); if (i != null) markers.push({ ...m, i, oid: o.id }); }
      for (const s of o.spans || []) { const i0 = first(s.from), i1 = last(s.to); if (i0 <= i1) spans.push({ ...s, i0, i1 }); }
      if (o.panel) panels.push({ ...o.panel, id: o.id, vals: mapSeries(o.panel.series, o.panel.agg, o.panel.hold), extra: (o.panel.extra || []).map((e) => ({ ...e, vals: mapSeries(e.series, e.agg, e.hold ?? o.panel.hold) })) });
    }
    return { markers, spans, panels };
  }, [strip, overlays, mode]);
}

function Panel({ p, g, h, handlers }) {
  const extra = p.extra || [], vs = [...p.vals, ...extra.flatMap((e) => e.vals)].filter((v) => v != null), lines = p.lines || [];
  const dmin = Math.min(...vs, ...lines.map((l) => l.v)), dmax = Math.max(...vs, ...lines.map((l) => l.v)), pad = (dmax - dmin) * 0.05;
  // p.max: Obergrenze der Achse (nur Darstellung). Werte darüber werden am oberen Rand abgeschnitten und je Ausreißer-Phase mit ▲ und Höchstwert markiert;
  // Info-Leiste und Titel zeigen weiter den echten Wert
  const clip = p.max != null && dmax > p.max, top = clip ? p.max : dmax;
  const lo = p.min ?? Math.min(dmin, top) - (top - Math.min(dmin, top)) * 0.05, hi = clip ? p.max : p.min != null ? dmax * 1.05 || 1 : dmax + pad;
  const T = 18, B = PANEL_H - 8, y = (v) => T + (1 - (Math.min(v, hi) - lo) / (hi - lo || 1)) * (B - T);
  const peaks = []; // zusammenhängende Läufe über der Obergrenze: Index und Wert des Höchstpunkts
  if (clip) p.vals.forEach((v, i) => { if (v == null || v <= hi) return; const l = peaks[peaks.length - 1]; if (l && l.end === i - 1) { l.end = i; if (v > l.v) { l.v = v; l.i = i; } } else peaks.push({ i, v, end: i }); });
  const big = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : p.decimals ?? 1 });
  const segsOf = (vals) => {
    const segs = []; let cur = [];
    vals.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(`${g.x(i).toFixed(1)},${y(v).toFixed(1)}`); });
    if (cur.length) segs.push(cur);
    return segs;
  };
  const cx = h != null ? g.x(h) : 0, hv = h != null ? p.vals[h] : null;
  const title = hv != null ? `${p.label}: ${fnum(hv, p.decimals ?? 1)}` : p.label;
  let lx = 6 + title.length * 6.4 + 16; // Legende der zusätzlichen Linien hinter dem Titel
  return (
    <svg viewBox={`0 0 ${W} ${PANEL_H}`} className="chart panel" role="img" aria-label={`${p.label}: Verlauf mit Schwellenlinie${clip ? `, Achse bis ${big(hi)} begrenzt` : ''}`} {...handlers}>
      <text x="6" y="12" fontSize="12" fill="#5a6676">{title}</text>
      {extra.map((e, k) => { const ev = h != null ? e.vals[h] : null, t = `— ${e.label}${ev != null ? `: ${fnum(ev, p.decimals ?? 1)}` : ''}`, x0 = lx; lx += t.length * 6.4 + 12; return <text key={k} x={x0} y="12" fontSize="12" fill={e.color || INK}>{t}</text>; })}
      {lines.map((l, k) => (
        <g key={k}>
          <line x1="0" x2={W} y1={y(l.v)} y2={y(l.v)} stroke={l.color || INK} strokeDasharray="4 3" strokeWidth="1.2" />
          <text x={W - 6} y={y(l.v) + (l.below ? 13 : -4)} fontSize="12" fill={l.color || INK} textAnchor="end">{l.label}</text>
        </g>
      ))}
      {segsOf(p.vals).map((s, k) => <polyline key={k} points={s.join(' ')} fill="none" stroke={p.color || INK} strokeWidth="1.3" />)}
      {peaks.map((k) => { const x = g.x(k.i), right = x > W - 90; return (
        <g key={k.i}>
          <polygon points={`${x},${T - 5} ${x + 5},${T + 3} ${x - 5},${T + 3}`} fill={p.color || INK}><title>{`Abgeschnitten: Höchstwert ${big(k.v)}`}</title></polygon>
          <text x={right ? x - 8 : x + 8} y={T + 3} fontSize="11" fill={p.color || INK} textAnchor={right ? 'end' : 'start'}>bis {big(k.v)}</text>
        </g>
      ); })}
      {extra.map((e, j) => segsOf(e.vals).map((s, k) => <polyline key={`${j}-${k}`} points={s.join(' ')} fill="none" stroke={e.color || INK} strokeWidth="1.3" strokeDasharray={e.dash} />))}
      {h != null && (
        <g pointerEvents="none">
          <line x1={cx} x2={cx} y1={T - 6} y2={B} stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
          {hv != null && <circle cx={cx} cy={y(hv)} r="3.5" fill="#fff" stroke={INK} strokeWidth="2" />}
          {extra.map((e, k) => e.vals[h] != null && <circle key={k} cx={cx} cy={y(e.vals[h])} r="3.5" fill="#fff" stroke={e.color || INK} strokeWidth="2" />)}
        </g>
      )}
    </svg>
  );
}

// onPick(punkt): optionaler Klick auf einen Punkt (Enter/Leertaste bei Tastaturbedienung); marked: ISO-Datum, das dauerhaft markiert bleibt (z. B. der gewählte Rückblick-Tag)
export default function PriceChart({ strip, band = false, overlays = [], mode = 'week', kind = 'line', scale = 'log', ticks = 'year', tip = 'float', priceLabel = 'Index', onPick, marked }) {
  const P = strip.length, [h, setH] = useState(null);
  const bottom = band ? 204 : 236;
  const cand = kind === 'candles' && strip.every((s) => s.o != null && s.h != null && s.l != null);
  const g = useMemo(() => {
    const T = scale === 'log' ? Math.log : (v) => v;
    const lp = strip.map((s) => T(s.p)), lo = Math.min(...(cand ? strip.map((s) => T(s.l)) : lp)), hi = Math.max(...(cand ? strip.map((s) => T(s.h)) : lp));
    const D = Math.max(P - 1, 1); // ein einzelner Balken (z. B. erster Handelstag des Jahres) darf nicht durch 0 teilen
    const x = (i) => (i / D) * W, y = (v) => TOP + (1 - (v - lo) / (hi - lo || 1)) * (bottom - TOP);
    const tk = [];
    if (ticks === 'month') {
      strip.forEach((s, i) => {
        if (i === 0 || s.d.slice(5, 7) !== strip[i - 1].d.slice(5, 7)) { const px = x(i); tk.push({ i, yr: MON[+s.d.slice(5, 7) - 1], a: px < 24 ? 'start' : px > W - 24 ? 'end' : 'middle' }); }
      });
    } else {
      const span = +strip[P - 1].d.slice(0, 4) - +strip[0].d.slice(0, 4), step = span > 40 ? 10 : span > 20 ? 5 : span > 10 ? 2 : 1;
      strip.forEach((s, i) => {
        const yr = +s.d.slice(0, 4);
        if (yr % step === 0 && (i === 0 || +strip[i - 1].d.slice(0, 4) !== yr)) {
          const px = x(i); tk.push({ i, yr, a: px < 24 ? 'start' : px > W - 24 ? 'end' : 'middle' });
        }
      });
    }
    return { lp, x, y, yv: (v) => y(T(v)), cw: W / D + 0.4, bw: Math.max(1.2, (W / D) * 0.62), ticks: tk, pts: lp.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ') };
  }, [strip, P, bottom, cand, scale, ticks]);
  const shapes = useShapes(strip, overlays, mode);

  useEffect(() => setH(null), [strip]);

  const clamp = (n) => Math.max(0, Math.min(P - 1, n));
  const idxOf = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return clamp(Math.round(((e.clientX - r.left) / r.width) * Math.max(P - 1, 1)));
  };
  const pick = (e) => setH(idxOf(e));
  const click = (e) => { if (onPick) onPick(strip[idxOf(e)]); };
  const key = (e) => {
    const step = e.shiftKey ? (mode === 'day' ? 20 : 13) : 1; let n = h ?? P - 1;
    if (e.key === 'ArrowLeft') n -= step; else if (e.key === 'ArrowRight') n += step;
    else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = P - 1;
    else if (onPick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick(strip[n]); return; } else return;
    e.preventDefault(); setH(clamp(n));
  };
  const pointer = { onPointerMove: pick, onPointerDown: pick, onPointerLeave: (e) => e.pointerType === 'mouse' && setH(null) };

  let mi = -1; // gewählter Rückblick-Tag: letzter Punkt mit Datum <= marked (nur wenn im sichtbaren Ausschnitt)
  if (marked && P && marked >= strip[0].d) { let lo = 0, hi = P; while (lo < hi) { const m = (lo + hi) >> 1; if (strip[m].d <= marked) lo = m + 1; else hi = m; } mi = lo - 1; if (mi === P - 1 && marked > strip[P - 1].d && gapDays(strip[P - 1].d, marked) > 7) mi = -1; }
  const s = h != null ? strip[h] : null, cx = s ? g.x(h) : 0;
  const hits = s ? shapes.markers.filter((m) => m.i === h) : [], inSpans = s ? shapes.spans.filter((sp) => h >= sp.i0 && h <= sp.i1) : [];
  const prev = s && h > 0 ? strip[h - 1].p : null, nf = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const chg = prev ? ` (${(s.p / prev - 1 >= 0 ? '+' : '') + fnum((s.p / prev - 1) * 100, 2)} %)` : '';
  return (
    <div className="chartwrap">
      {tip === 'bar' && (
        <div className="infobar" role="status">
          {s ? (
            <>
              <div>
                <b>{dfmt(s.d)}</b> <small>{mode === 'day' ? 'Handelstag' : 'Wochenschluss'}</small> · {mode === 'day' && s.o != null
                  ? `Eröffnung ${nf(s.o)} · Hoch ${nf(s.h)} · Tief ${nf(s.l)} · Schluss ${nf(s.p)}${chg}`
                  : `${priceLabel} ${s.p.toLocaleString('de-DE', { maximumFractionDigits: 0 })}`}
                {band && <> · {s.c != null ? <><i className="dot" style={{ background: COLORS[s.c] }} /> {LABEL[s.c]}</> : 'keine Ampel (zu wenig Daten)'}</>}
              </div>
              {(inSpans.length > 0 || hits.length > 0) && (
                <div className="events">
                  {inSpans.map((sp, k) => <span key={`s${k}`}><i className="dot" style={{ background: sp.color || '#c8402f' }} />{sp.short || sp.title}</span>)}
                  {hits.map((m, k) => <span key={k}><i className="dot" style={{ background: m.color || '#c8402f' }} />{m.title}</span>)}
                </div>
              )}
            </>
          ) : <div className="mute">Mit der Maus über den Chart fahren oder die Pfeiltasten benutzen, dann erscheinen hier die Details. Indikatorwerte stehen im Titel des jeweiligen Fensters.</div>}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className={onPick ? 'chart clickable' : 'chart'} tabIndex={0} role="img"
        aria-label={`${mode === 'day' ? 'Tageschart' : 'Indexverlauf'}${band ? ' mit Ampelfarbe je Woche' : ''}${shapes.markers.length ? ` und ${shapes.markers.length} Markierungen` : ''}. Pfeiltasten wählen ${mode === 'day' ? 'den Tag' : 'die Woche'}, Umschalt+Pfeil springt ${mode === 'day' ? 20 : 13} ${mode === 'day' ? 'Tage' : 'Wochen'}.${onPick ? ' Klick oder Eingabetaste zeigt den Ampel-Stand dieses Datums.' : ''}`}
        {...pointer} onClick={click} onKeyDown={key} onFocus={() => setH((c) => (c == null ? P - 1 : c))} onBlur={() => setH(null)}>
        {shapes.spans.map((sp, k) => <rect key={k} x={g.x(sp.i0) - g.cw / 2} y={TOP} width={g.x(sp.i1) - g.x(sp.i0) + g.cw} height={bottom - TOP} fill={sp.color || '#c8402f'} opacity={sp.opacity ?? 0.14}><title>{sp.title}</title></rect>)}
        <Layer strip={strip} g={g} band={band} cand={cand} />
        {shapes.markers.map((m, k) => (
          m.kind === 'ring'
            ? <circle key={k} cx={g.x(m.i)} cy={g.y(g.lp[m.i])} r="10" fill="none" stroke={m.color || '#c8402f'} strokeWidth="2.5"><title>{m.title}</title></circle>
            : m.kind === 'up' || m.kind === 'down'
              ? <polygon key={k} points={m.kind === 'up' ? `${g.x(m.i)},${g.y(g.lp[m.i]) - 8} ${g.x(m.i) + 7},${g.y(g.lp[m.i]) + 5} ${g.x(m.i) - 7},${g.y(g.lp[m.i]) + 5}` : `${g.x(m.i)},${g.y(g.lp[m.i]) + 8} ${g.x(m.i) + 7},${g.y(g.lp[m.i]) - 5} ${g.x(m.i) - 7},${g.y(g.lp[m.i]) - 5}`} fill={m.color || '#a15c07'} stroke="#fff" strokeWidth="1.2"><title>{m.title}</title></polygon>
            : m.kind === 'diamond'
              ? <polygon key={k} points={`${g.x(m.i)},${g.y(g.lp[m.i]) - 7} ${g.x(m.i) + 7},${g.y(g.lp[m.i])} ${g.x(m.i)},${g.y(g.lp[m.i]) + 7} ${g.x(m.i) - 7},${g.y(g.lp[m.i])}`} fill={m.hollow ? '#fff' : m.color || '#1d5fa8'} stroke={m.color || '#1d5fa8'} strokeWidth="2"><title>{m.title}</title></polygon>
              : <circle key={k} cx={g.x(m.i)} cy={g.y(g.lp[m.i])} r="4" fill={m.color || '#c8402f'} stroke="#fff" strokeWidth="1.2"><title>{m.title}</title></circle>
        ))}
        {mi >= 0 && (
          <g pointerEvents="none">
            <line x1={g.x(mi)} x2={g.x(mi)} y1={TOP} y2={band ? GRID_BOTTOM : bottom} stroke="#1d5fa8" strokeWidth="2.5" />
            <polygon points={`${g.x(mi) - 6},${TOP} ${g.x(mi) + 6},${TOP} ${g.x(mi)},${TOP + 9}`} fill="#1d5fa8" />
            {band && <rect x={g.x(mi) - Math.max(g.cw, 4) / 2} y={BAND_Y - 2} width={Math.max(g.cw, 4)} height={BAND_H + 4} fill="none" stroke="#1d5fa8" strokeWidth="2.5" />}
          </g>
        )}
        {s && (
          <g pointerEvents="none">
            <line x1={cx} x2={cx} y1={TOP} y2={band ? GRID_BOTTOM : bottom} stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
            {band && <rect x={cx - Math.max(g.cw, 3) / 2} y={BAND_Y - 1} width={Math.max(g.cw, 3)} height={BAND_H + 2} fill="none" stroke={INK} strokeWidth="2" />}
            <circle cx={cx} cy={g.y(g.lp[h])} r="4.5" fill="#fff" stroke={INK} strokeWidth="2" />
          </g>
        )}
      </svg>
      {shapes.panels.map((p) => <Panel key={p.id} p={p} g={g} h={h} handlers={pointer} />)}
      {s && tip !== 'bar' && (
        <div className="tip" role="status" style={{ left: `${(cx / W) * 100}%`, transform: cx < W / 2 ? 'translateX(14px)' : 'translateX(calc(-100% - 14px))' }}>
          <b>{dfmt(s.d)}</b> <small>{mode === 'day' ? 'Handelstag' : 'Wochenschluss'}</small>
          {mode === 'day' && s.o != null
            ? <><span>Eröffnung {nf(s.o)} · Hoch {nf(s.h)} · Tief {nf(s.l)}</span><span>Schluss {nf(s.p)}{chg}</span></>
            : <span>{priceLabel} {s.p.toLocaleString('de-DE', { maximumFractionDigits: 0 })}</span>}
          {band && <span>{s.c != null ? <><i className="dot" style={{ background: COLORS[s.c] }} /> {LABEL[s.c]}</> : 'keine Ampel (zu wenig Daten)'}</span>}
          {shapes.panels.map((p) => (
            <span key={p.id}>
              {p.vals[h] != null && <>{p.label}: {fnum(p.vals[h], p.decimals ?? 1)}</>}
              {p.extra.map((e, k) => e.vals[h] != null && <span key={k}>{e.label}: {fnum(e.vals[h], p.decimals ?? 1)}</span>)}
            </span>
          ))}
          {inSpans.map((sp, k) => <span key={`s${k}`}>{sp.short || sp.title}</span>)}
          {hits.map((m, k) => <span key={k}>{m.title}</span>)}
          {onPick && s.c != null && <small>Klick: Ampel-Stand dieses Tages ansehen</small>}
        </div>
      )}
    </div>
  );
}
