import { useEffect, useMemo, useState } from 'react';
import PriceChart from './chart/PriceChart.jsx';
import { OVERLAYS } from './overlays/index.js';

const RANGES = [[0, 'Alles'], [30, '30 J.'], [20, '20 J.'], [10, '10 J.'], [5, '5 J.']];
const KEY = 'crash-ampel:signale:v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* Speicher gesperrt: egal */ } };

const defaults = (o) => Object.fromEntries(o.params.map((q) => [q.key, q.def]));
// Gespeicherte Werte prüfen und in den erlaubten Bereich zwingen
const valid = (o, raw = {}) => Object.fromEntries(o.params.map((q) => {
  const v = raw[q.key];
  if (q.type === 'bool') return [q.key, typeof v === 'boolean' ? v : q.def];
  return [q.key, Number.isFinite(v) ? Math.min(q.max, Math.max(q.min, v)) : q.def];
}));

function Group({ label, items, value, onChange }) {
  return (
    <div role="group" aria-label={label}>
      {items.map(([k, n]) => <button key={k} aria-pressed={value === k} onClick={() => onChange(k)}>{n}</button>)}
    </div>
  );
}

function Param({ q, value, onChange }) {
  const id = `p-${q.key}`;
  if (q.type === 'bool') {
    return <label className="param"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {q.label}</label>;
  }
  const set = (x) => { const n = parseFloat(String(x).replace(',', '.')); if (Number.isFinite(n)) onChange(Math.min(q.max, Math.max(q.min, n))); };
  return (
    <div className="param">
      <label htmlFor={id}>{q.label}</label>
      <input id={id} type="number" min={q.min} max={q.max} step={q.step} value={value} onChange={(e) => set(e.target.value)} />
      <input type="range" aria-label={q.label} min={q.min} max={q.max} step={q.step} value={value} onChange={(e) => set(e.target.value)} />
      {q.presets && <Group label={`${q.label}: Vorgaben`} items={q.presets.map((v) => [v, String(v)])} value={value} onChange={onChange} />}
    </div>
  );
}

function ResultTable({ t }) {
  return (
    <div className="tablewrap">
      <table>
        <caption>{t.title}</caption>
        <thead>
          {t.groups && <tr>{t.groups.map((g, k) => <th key={k} colSpan={g.span} className="grp">{g.label}</th>)}</tr>}
          <tr>{t.columns.map((c, k) => <th key={k}>{c}</th>)}</tr>
        </thead>
        <tbody>{t.rows.length ? t.rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>) : <tr><td colSpan={t.columns.length}>Keine Episode bei dieser Schwelle.</td></tr>}</tbody>
      </table>
      {t.note && <p className="sub">{t.note}</p>}
    </div>
  );
}

// Reine Darstellung (ohne Laden), damit sie sich auch ohne Netzwerk testen lässt
export function SignalView({ data, cfg }) {
  const [saved] = useState(load);
  const [ref, setRef] = useState(cfg.refs.some(([k]) => k === saved.ref) ? saved.ref : cfg.refs[0][0]);
  const [range, setRange] = useState(RANGES.some(([k]) => k === saved.range) ? saved.range : 20);
  const [on, setOn] = useState(() => Object.fromEntries(OVERLAYS.map((o) => [o.id, saved.on && o.id in saved.on ? !!saved.on[o.id] : !!o.defaultOn])));
  const [params, setParams] = useState(() => Object.fromEntries(OVERLAYS.map((o) => [o.id, valid(o, saved.params && saved.params[o.id])])));
  useEffect(() => save({ ref, range, on, params }), [ref, range, on, params]);

  const px = data.prices[ref];
  const missing = (o) => o.needs.filter((n) => !data.series[n]);
  const active = OVERLAYS.filter((o) => on[o.id] && !missing(o).length);
  const results = useMemo(
    () => active.map((o) => ({ o, res: o.compute({ series: data.series, px }, params[o.id]) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, px, on, params],
  );
  const overlays = useMemo(() => results.map(({ o, res }) => ({ id: o.id, label: o.label, ...res })), [results]);
  const strip = useMemo(() => {
    const all = px.map(([d, p]) => ({ d, p }));
    if (!range) return all;
    const c = new Date(all.at(-1).d + 'T00:00:00Z'); c.setUTCFullYear(c.getUTCFullYear() - range);
    const iso = c.toISOString().slice(0, 10);
    return all.filter((s) => s.d >= iso);
  }, [px, range]);

  const groups = [...new Set(OVERLAYS.map((o) => o.group))];
  return (
    <main>
      <div className="bar">
        <h1 className="h1s">Signale im Chart</h1>
        <div className="groups">
          <Group label="Referenzindex" items={cfg.refs} value={ref} onChange={setRef} />
          <Group label="Zeitraum" items={RANGES} value={range} onChange={setRange} />
        </div>
      </div>

      <section aria-label="Indikatoren wählen" className="overlays">
        {groups.map((gr) => (
          <div key={gr} className="ogroup">
            <h2>{gr}</h2>
            {OVERLAYS.filter((o) => o.group === gr).map((o) => {
              const miss = missing(o);
              return (
                <div key={o.id} className="overlay">
                  <label className="toggle">
                    <input type="checkbox" checked={!!on[o.id] && !miss.length} disabled={miss.length > 0} onChange={(e) => setOn({ ...on, [o.id]: e.target.checked })} />
                    <i className="dot" style={{ background: o.color }} /> {o.label}
                  </label>
                  <p className="sub">{o.about}</p>
                  {miss.length > 0 && <p className="sub">Daten fehlen ({miss.join(', ')}). Bitte <code>npm run fetch</code> ausführen.</p>}
                  {on[o.id] && !miss.length && o.params.length > 0 && (
                    <div className="params">
                      {o.params.map((q) => <Param key={q.key} q={q} value={params[o.id][q.key]} onChange={(v) => setParams({ ...params, [o.id]: { ...params[o.id], [q.key]: v } })} />)}
                      <button onClick={() => setParams({ ...params, [o.id]: defaults(o) })}>Zurücksetzen</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </section>

      <PriceChart strip={strip} overlays={overlays} />
      {results.map(({ o, res }) => res.table && <ResultTable key={o.id} t={res.table} />)}
    </main>
  );
}

export default function SignalPage({ cfg }) {
  const [data, setData] = useState(null), [err, setErr] = useState(false);
  useEffect(() => {
    fetch(import.meta.env.BASE_URL + cfg.dataFile).then((r) => { if (!r.ok) throw 0; return r.json(); }).then(setData).catch(() => setErr(true));
  }, [cfg.dataFile]);
  if (err) return <main><p className="msg">Noch keine Daten. Lokal <code>npm run fetch</code> ausführen (erzeugt <code>public/{cfg.dataFile}</code>) und neu laden.</p></main>;
  if (!data) return <main><p className="msg">Lade Daten …</p></main>;
  return <SignalView data={data} cfg={cfg} />;
}
