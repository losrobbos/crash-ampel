import { useEffect, useMemo, useState } from 'react';
import { COLORS, LABEL, fredUrl, rate, backtest } from './engine.js';
import { idxAt } from './chart/utils.js';
import PriceChart from './chart/PriceChart.jsx';

const fmt = (x, d = 2) => x.toFixed(d).replace('.', ',');
const pct = (x) => fmt(x * 100, 1) + ' %';
const dfmt = (d) => d.split('-').reverse().join('.');
const RANGES = [[0, 'Alles'], [30, '30 J.'], [20, '20 J.'], [10, '10 J.'], [5, '5 J.']];

const f1 = (x) => String(x).replace('.', ',');
const bandText = ({ dir, t: [a, b] }) =>
  dir > 0 ? [`unter ${f1(a)}`, `${f1(a)} bis ${f1(b)}`, `ab ${f1(b)}`] : [`über ${f1(a)}`, `${f1(b)} bis ${f1(a)}`, `unter ${f1(b)}`];

// Einordnung: Farbskala mit Marker beim aktuellen Wert plus Schwellen als Text
function Scale({ i, v }) {
  const [min, max] = i.scale, lo = Math.min(...i.t), hi = Math.max(...i.t), edges = [min, lo, hi, max];
  const p = (x) => Math.max(0, Math.min(100, ((x - min) / (max - min)) * 100));
  const cols = i.dir > 0 ? [0, 1, 2] : [2, 1, 0], b = bandText(i);
  return (
    <div className="scale">
      <div className="track" role="img" aria-label={`Aktueller Wert ${fmt(v)} auf der Farbskala`}>
        <div className="seg">
          {cols.map((c, k) => <span key={k} style={{ left: `${p(edges[k])}%`, width: `${p(edges[k + 1]) - p(edges[k])}%`, background: COLORS[c] }} />)}
        </div>
        <em style={{ left: `${p(v)}%` }} />
      </div>
      <div className="ticks">{[lo, hi].map((x) => <span key={x} style={{ left: `${p(x)}%` }}>{f1(x)}</span>)}</div>
      <ul>{[0, 1, 2].map((c) => <li key={c}><i className="dot" style={{ background: COLORS[c] }} />{LABEL[c]}: {b[c]}{i.unit}</li>)}</ul>
      {i.rise && <p className="sub">Gelb auch bei einem Anstieg um ≥ {f1(i.rise)} in 4 Wochen</p>}
    </div>
  );
}

// ---- Datenbasis (alles aus data.json) ----
const ds = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(2, 4)}`;
const num0 = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 0 });

function Icon({ n }) {
  const p = {
    sliders: <><path d="M4 7h16M4 12h16M4 17h16" /><circle cx="9" cy="7" r="2" fill="#fff" /><circle cx="15" cy="12" r="2" fill="#fff" /><circle cx="8" cy="17" r="2" fill="#fff" /></>,
    table: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M9 10v9" /></>,
    link: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  }[n];
  return <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">{p}</svg>;
}

// CLAIMS-BEGIN
const CLAIMS_WEEKS = 26;
const claimsView = (raw) => {
  const n = raw.length;
  const avg = raw.map((_, k) => { const w = raw.slice(Math.max(0, k - 3), k + 1); return w.reduce((a, [, v]) => a + v, 0) / w.length; });
  const from = Math.max(3, n - CLAIMS_WEEKS); // gleiches Fenster wie REL_WEEKS in scripts/aktien.mjs
  let m = from; for (let k = from; k < n; k++) if (avg[k] < avg[m]) m = k;
  const start = Math.max(Math.min(m, n - 4), n - 10);
  return { avg, m, rel: (avg[n - 1] / avg[m] - 1) * 100, rows: raw.slice(start).map(([d, v], j) => ({ k: start + j, d, v })) };
};
// CLAIMS-END

function Spark({ s, i }) {
  const pts = s.slice(-52), vs = pts.map((p) => p[1]), W = 260, H = 56;
  const lo = Math.min(...vs, ...i.t), hi = Math.max(...vs, ...i.t);
  const x = (k) => (k / (pts.length - 1)) * W, y = (v) => 4 + (1 - (v - lo) / (hi - lo || 1)) * (H - 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="spark" role="img" aria-label="Verlauf der letzten 52 Wochen mit Gelb- und Rot-Schwelle">
      {i.t.map((t, k) => <line key={k} x1="0" x2={W} y1={y(t)} y2={y(t)} stroke={COLORS[k + 1]} strokeDasharray="3 3" />)}
      <polyline points={vs.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke="#1b2430" strokeWidth="1.5" />
      <circle cx={x(vs.length - 1)} cy={y(vs[vs.length - 1])} r="3" fill="#1b2430" />
    </svg>
  );
}

function Claims({ raw }) {
  const { avg, m, rel, rows } = claimsView(raw);
  return (
    <>
      <table className="mini">
        <thead><tr><th>Woche bis</th><th>Anträge</th><th>4-Wo.-Schnitt</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.k} className={r.k === m ? 'lo' : ''}><td>{ds(r.d)}</td><td>{num0(r.v)}</td><td>{num0(avg[r.k])}</td></tr>)}</tbody>
      </table>
      <p className="sub">Markiert: Tief des 4-Wochen-Schnitts der letzten 26 Wochen ({num0(avg[m])}, Woche bis {ds(raw[m][0])}). Aktuell liegt der Schnitt {fmt(rel, 1)} % darüber.</p>
    </>
  );
}

function RecProb({ s, mm }) {
  const n = s.length, rows = s.slice(-6).map(([d, v], k) => ({ d, v, m: mm[n - 6 + k] ? mm[n - 6 + k][1] : null })).reverse();
  return (
    <>
      <table className="mini">
        <thead><tr><th>Datum</th><th>Ø Spread 10J−3M</th><th>Wahrsch.</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.d}><td>{ds(r.d)}</td><td>{r.m != null ? fmt(r.m) + ' Pp.' : '–'}</td><td>{fmt(r.v, 1)} %</td></tr>)}</tbody>
      </table>
      <p className="sub">Formel: Φ(−0,5333 − 0,6330 × Spread). Der Spread (T10Y3M) ist der Durchschnitt des laufenden Monats bis zum Stichtag. Die New York Fed nutzt vermutlich eine leicht andere Dreimonatsrate, daher sind Abweichungen vom offiziellen Wert von bis zu etwa einem Prozentpunkt möglich.</p>
    </>
  );
}

// Minimale Datenbasis je Indikator: Verlauf, letzte Werte, Spanne der letzten 52 Wochen
function Basis({ i, series }) {
  const s = series[i.id] || [];
  if (s.length < 2) return null;
  const yr = s.slice(-52).map((p) => p[1]);
  return (
    <>
      <Spark s={s} i={i} />
      <p className="sub">Letzte 52 Wochen, gestrichelt: Gelb- und Rot-Schwelle.</p>
      {i.basis === 'claims' && series[i.raw] ? <Claims raw={series[i.raw]} /> : i.basis === 'recprob' && series[i.raw] ? <RecProb s={s} mm={series[i.raw]} /> : (
        <>
          <table className="mini">
            <thead><tr><th>Datum</th><th>Wert</th></tr></thead>
            <tbody>{s.slice(-6).reverse().map(([d, v]) => <tr key={d}><td>{ds(d)}</td><td>{fmt(v)}{i.unit}</td></tr>)}</tbody>
          </table>
          <p className="sub">Spanne der letzten 52 Wochen: {fmt(Math.min(...yr))} bis {fmt(Math.max(...yr))}{i.unit}</p>
        </>
      )}
    </>
  );
}

function Light({ c }) {
  return (
    <div className="light" role="img" aria-label={LABEL[c]}>
      {[2, 1, 0].map((k) => <i key={k} style={k === c ? { background: COLORS[k], boxShadow: `0 0 36px ${COLORS[k]}` } : undefined} />)}
    </div>
  );
}

function Group({ label, items, value, onChange }) {
  return (
    <div role="group" aria-label={label}>
      {items.map(([k, n]) => <button key={k} aria-pressed={value === k} onClick={() => onChange(k)}>{n}</button>)}
    </div>
  );
}

export default function AmpelPage({ cfg }) {
  const [data, setData] = useState(null), [err, setErr] = useState(false), [ref, setRef] = useState(cfg.refs[0][0]), [range, setRange] = useState(20), [asOf, setAsOf] = useState(null); // asOf: gewählter Rückblick-Tag (ISO) oder null = aktueller Stand
  useEffect(() => {
    fetch(import.meta.env.BASE_URL + cfg.dataFile).then((r) => { if (!r.ok) throw 0; return r.json(); }).then(setData).catch(() => setErr(true));
  }, [cfg.dataFile]);
  const today = data ? data.updated.slice(0, 10) : null;
  const live = useMemo(() => data && rate(cfg, data.series, today), [data, cfg, today]);
  // Rückblick: dieselbe Auswertung wie im Backtest, nur für den gewählten Tag; Reihen werden auf diesen Tag gekürzt (Datenbasis, Verlauf)
  const past = useMemo(() => (data && asOf ? rate(cfg, data.series, asOf) : null), [data, cfg, asOf]);
  const series = useMemo(() => (data && asOf ? Object.fromEntries(Object.entries(data.series).map(([k, v]) => [k, v.slice(0, idxAt(v, asOf) + 1)])) : data && data.series), [data, asOf]);
  const now = asOf && past ? past : live;
  const pick = (pt) => { if (pt && pt.c != null) setAsOf(bt && pt.d === bt.strip.at(-1).d ? null : pt.d); }; // Klick auf den letzten Punkt = aktueller Stand
  const bt = useMemo(() => data && backtest(cfg, data.prices[ref], data.series), [data, ref, cfg]);
  const view = useMemo(() => {
    if (!bt || !range) return bt && bt.strip;
    const c = new Date(bt.strip.at(-1).d + 'T00:00:00Z'); c.setUTCFullYear(c.getUTCFullYear() - range);
    const iso = c.toISOString().slice(0, 10);
    return bt.strip.filter((s) => s.d >= iso);
  }, [bt, range]);

  const lvs = now ? Object.fromEntries(now.rows.map((r) => [r.i.id, r.lv])) : {}, alertOn = !!(cfg.alert && now && cfg.alert.when(lvs)); // Sonderhinweis, gilt auch im Rückblick
  const scoreRows = now ? now.rows.filter((r) => !r.i.info) : [], infoRows = now ? now.rows.filter((r) => r.i.info) : [];

  if (err) return <main><p className="msg">Noch keine Daten. Lokal <code>npm run fetch</code> ausführen (erzeugt <code>public/{cfg.dataFile}</code>) und neu laden.</p></main>;
  if (data && !live) return <main><p className="msg">Die geladenen Daten sind veraltet oder unvollständig. Bitte <code>npm run fetch</code> erneut ausführen.</p></main>;
  if (!data) return <main><p className="msg">Lade Daten …</p></main>;

  const card = ({ i, v, trend, lv, date }) => {
          const eps = Math.abs(i.t[1] - i.t[0]) * 0.1, worse = trend * i.dir;
          return (
            <article key={i.id}>
              <span className="dot" style={{ background: COLORS[lv] }} title={LABEL[lv]} />
              <h2>{i.name}</h2>
              <p className="sub">{i.sub}</p>
              <p className="val">{fmt(v)}<small>{i.unit}</small></p>
              <p className="sub">{Math.abs(trend) < eps ? '→ stabil' : worse > 0 ? '↗ Belastung steigt' : '↘ Belastung sinkt'} (4 Wochen) · Stand {date}</p>
              <details><summary><Icon n="sliders" />Schwellenwerte</summary><Scale i={i} v={v} /></details>
              <details><summary><Icon n="table" />Datenbasis</summary><Basis i={i} series={series} /></details>
              <a href={i.link ? i.link[1] : fredUrl(i.fred || i.id)} target="_blank" rel="noreferrer"><Icon n="link" />{i.link ? i.link[0] : 'Datenreihe bei FRED'}</a>
            </article>
          );
  };

  return (
    <main>
      {asOf && (
        <div className="asof" role="status">
          <span className="when">Rückblick: <b>{dfmt(asOf)}</b></span>
          <span className="now"><i className="dot" style={{ background: COLORS[now.overall] }} /> {cfg.verdicts[now.overall]} · Score {fmt(now.score)}{now.pending && <> · Entwarnung ausstehend</>}</span>
          <span className="mini-dots" aria-label="Einzelne Indikatoren">{now.rows.map((r) => <i key={r.i.id} className={`dot${r.i.info ? ' info' : ''}`} style={{ background: COLORS[r.lv] }} title={`${r.i.name}: ${LABEL[r.lv]}${r.i.info ? ' (nur Info)' : ''}`} />)}</span>
          <span className="acts">
            <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Indikatoren ansehen ↑</button>
            <button className="primary" onClick={() => setAsOf(null)}>Zurück zum aktuellen Stand</button>
          </span>
        </div>
      )}
      <header>
        <Light c={now.overall} />
        <div>
          <h1>{cfg.verdicts[now.overall]}</h1>
          <p>Gewichteter Score {fmt(now.score)} von 2,00 · {asOf ? <>Rückblick auf den {dfmt(asOf)}</> : <>Datenstand {today}</>}</p>
          {now.pending && <p className="pending"><i className="dot" style={{ background: COLORS[now.raw] }} /> Entwarnung steht aus: Allein diese Woche wäre die Ampel {LABEL[now.raw]}. Sie wechselt erst, wenn die bessere Farbe {cfg.score.confirm} Wochen in Folge vorliegt.</p>}
        </div>
      </header>

      {alertOn && (
        <aside className="alert" role="note">
          <b>{cfg.alert.title}</b>
          <p>{cfg.alert.text(lvs)}</p>
        </aside>
      )}

      <section className="cards">{scoreRows.map(card)}</section>

      {infoRows.length > 0 && (
        <section>
          <h2>Zusätzliche Indikatoren</h2>
          <p className="sub">Nur zur Information: Diese Werte fließen nicht in Score, Gesamt-Ampel und Backtest ein.</p>
          <div className="cards info">{infoRows.map(card)}</div>
        </section>
      )}

      <section>
        <div className="bar">
          <h2>Backtest</h2>
          <div className="groups">
            <Group label="Referenzindex" items={cfg.refs} value={ref} onChange={setRef} />
            <Group label="Zeitraum" items={RANGES} value={range} onChange={setRange} />
          </div>
        </div>
        <p className="sub">Tipp: Auf einen Punkt im Chart klicken, um oben die Ampel und alle Indikatoren zu diesem Datum zu sehen.</p>
        <PriceChart strip={view} band onPick={pick} marked={asOf} />
        <table>
          <caption>Auswertung über den gesamten Zeitraum (unabhängig vom Chart-Ausschnitt)</caption>
          <thead><tr><th>Ampel</th><th>Wochen</th><th>Ø Ertrag 26 Wo.</th><th>Ø Tiefpunkt 26 Wo.</th><th>Anteil mit ≥ 10 % Rückgang</th></tr></thead>
          <tbody>
            {bt.B.map((b, c) => (
              <tr key={c}>
                <td><span className="dot" style={{ background: COLORS[c] }} /> {LABEL[c]}</td>
                {b ? <><td>{b.n}</td><td>{pct(b.r)}</td><td>{pct(b.w)}</td><td>{pct(b.d)}</td></> : <td colSpan="4">keine Daten</td>}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="sub">{cfg.backtestNote}</p>
      </section>
    </main>
  );
}
