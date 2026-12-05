import { useEffect, useMemo, useRef, useState } from 'react';
import PriceChart from './chart/PriceChart.jsx';
import { OVERLAYS } from './overlays/index.js';
import { dayStrip, decodeBars, dfmt, fnum, pct, weeklyBars, yearStats } from './chart/utils.js';

// Wählbare Kurse der Signal-Seite (eigene Liste, die Ampel-Seite nutzt cfg.refs mit Wochendaten); angezeigt werden nur Kurse, die in data-daily.json stehen
const REFS = [['SPX', 'S&P 500', 'Index'], ['NDX', 'NASDAQ 100', 'Index'], ['GOLD', 'Gold', 'Kurs']];
const RANGES = [[0, 'Alles'], [30, '30 J.'], [20, '20 J.'], [10, '10 J.'], [5, '5 J.']];
const KEY = 'crash-ampel:signale:v2';
const CATALOG = '__catalog'; // Kennung des Katalog-Fensters (kein Overlay heißt so)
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

// Einstellungsfenster eines Indikators: schwebt unter seinem Chip und belegt keinen Platz im Seitenlayout
function Popover({ o, value, setParam, reset, miss, onClose, right }) {
  const ref = useRef(null);
  useEffect(() => { const r = ref.current; (r.querySelector('input') || r.querySelector('button'))?.focus(); }, []);
  return (
    <div className={`popover${right ? ' right' : ''}`} role="dialog" aria-label={`Einstellungen: ${o.label}`} ref={ref}>
      <div className="phead"><b>{o.label}</b><button className="x" aria-label="Schließen" onClick={onClose}>✕</button></div>
      <p className="sub">{o.about}</p>
      {miss.length > 0 && <p className="sub warn">Daten fehlen ({miss.join(', ')}). Bitte <code>npm run fetch</code> ausführen.</p>}
      {o.params.length > 0 && !miss.length && (
        <div className="params">
          {o.params.map((q) => <Param key={q.key} q={q} value={value[q.key]} onChange={(v) => setParam(q.key, v)} />)}
          <button onClick={reset}>Zurücksetzen</button>
        </div>
      )}
    </div>
  );
}

// Suchtext vereinheitlichen: Kleinschreibung, ohne Akzente (ä → a, é → e), damit „zins“ auch „Zinsen“ und „Erhöhung“ auch „erhohung“ findet
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
// Durchsucht Name, Gruppe, Kurzbeschreibung, Erklärtext und Reihen-Kürzel (z. B. DFII10); alle Wörter müssen vorkommen
const hay = (o) => norm([o.label, o.group, o.about, o.explain, ...o.needs].filter(Boolean).join(' '));
// Rang eines Treffers über den Namen: Zahl der Suchwörter im Namen, Bonus, wenn der Name (oder ein Wort darin) mit dem ersten Suchwort beginnt
const nameRank = (o, words) => {
  const n = norm(o.label);
  const inName = words.filter((w) => n.includes(w)).length;
  if (!inName) return 0;
  const start = n.startsWith(words[0]) ? 2 : n.split(/[\s(),.-]+/).some((t) => t.startsWith(words[0])) ? 1 : 0;
  return inName * 10 + start;
};

// Katalog aller Indikatoren des gewählten Kurses. Ohne Suche nach Gruppen geordnet; mit Suche stehen Treffer im Namen
// vor Treffern, die nur in Beschreibung oder Kürzel vorkommen. Häkchen blendet ein oder aus
function Catalog({ items, on, missing, toggle, onClose }) {
  const ref = useRef(null);
  const [q, setQ] = useState('');
  useEffect(() => { ref.current.querySelector('input')?.focus(); }, []);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const hits = items.filter((o) => { const h = hay(o); return words.every((w) => h.includes(w)); });
  let sections;
  if (searching) {
    const ranked = hits.map((o, i) => ({ o, r: nameRank(o, words), i })).sort((x, y) => y.r - x.r || x.i - y.i);
    sections = [
      ['Treffer im Namen', ranked.filter((x) => x.r > 0).map((x) => x.o)],
      ['Treffer in Beschreibung oder Kürzel', ranked.filter((x) => x.r === 0).map((x) => x.o)],
    ].filter(([, list]) => list.length);
  } else {
    sections = [...new Set(items.map((o) => o.group))].map((gr) => [gr, items.filter((o) => o.group === gr)]);
  }
  const ordered = sections.flatMap(([, list]) => list);
  // Enter blendet den ersten verfügbaren Treffer ein oder aus (in der angezeigten Reihenfolge, also Namenstreffer zuerst)
  const onKey = (e) => {
    if (e.key !== 'Enter') return;
    const first = ordered.find((o) => !missing(o).length);
    if (first) { e.preventDefault(); toggle(first.id); }
  };
  return (
    <div className="popover catalog" role="dialog" aria-label="Indikatoren auswählen" ref={ref}>
      <div className="phead"><b>Indikatoren auswählen</b><button className="x" aria-label="Schließen" onClick={onClose}>✕</button></div>
      <input className="catsearch" type="search" placeholder="Suchen, z. B. Zins, Gold, VIX …" aria-label="Indikatoren durchsuchen"
        value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} />
      <p className="sub" role="status">{searching ? `${hits.length} von ${items.length} Indikatoren` : `${items.length} Indikatoren`}</p>
      {hits.length ? (
        <div className={`catgrid${searching ? ' ranked' : ''}`}>
          {sections.map(([title, list]) => (
            <fieldset key={title}>
              <legend>{title}</legend>
              {list.map((o) => {
                const miss = missing(o);
                return (
                  <label key={o.id} className={`catitem${miss.length ? ' off' : ''}`}>
                    <input type="checkbox" checked={!!on[o.id] && !miss.length} disabled={miss.length > 0} onChange={() => toggle(o.id)} />
                    <span>
                      <span className="catname"><i className="dot" style={{ background: o.color }} />{o.label}{searching && <small className="catgroup">{o.group}</small>}</span>
                      <span className="sub">{miss.length ? `Daten fehlen (${miss.join(', ')}). Bitte npm run fetch ausführen.` : o.about}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ))}
        </div>
      ) : <p className="catempty">Kein Indikator passt zu „{q.trim()}“.</p>}
    </div>
  );
}

// Kennzahlen des gewählten Jahres und die Signale darin
function YearPanel({ year, stats, signals }) {
  const items = [
    ['Jahresrendite', pct(stats.ret)],
    ['Handelstage', String(stats.days)],
    ['Höchststand', `${fnum(stats.hi[1], 0)} (${dfmt(stats.hi[0])})`],
    ['Tiefststand', `${fnum(stats.lo[1], 0)} (${dfmt(stats.lo[0])})`],
    ['Größter Rückgang im Jahr', `${pct(stats.dd)} (Tief am ${dfmt(stats.ddDay)})`],
    ['Bester / schlechtester Tag', stats.best ? `${pct(stats.best[1])} (${dfmt(stats.best[0])}) / ${pct(stats.worst[1])} (${dfmt(stats.worst[0])})` : '–'],
  ];
  return (
    <section aria-label={`Kennzahlen ${year}`}>
      <dl className="yearstats">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="tablewrap">
        <table>
          <caption>Signale in {year}</caption>
          <thead><tr><th>Datum</th><th>Indikator</th><th>Ereignis</th></tr></thead>
          <tbody>{signals.length ? signals.map((s, i) => <tr key={i}><td>{dfmt(s.d)}</td><td>{s.label}</td><td>{s.title}</td></tr>) : <tr><td colSpan="3">Keine Signale in diesem Jahr bei den aktuellen Einstellungen.</td></tr>}</tbody>
        </table>
      </div>
    </section>
  );
}

// Reine Darstellung (ohne Laden), damit sie sich auch ohne Netzwerk testen lässt
export function SignalView({ data }) {
  const refs = REFS.filter(([k]) => data.index[k]);
  const [saved] = useState(load);
  const [ref, setRef] = useState(refs.some(([k]) => k === saved.ref) ? saved.ref : refs[0][0]);
  const [mode, setMode] = useState('overview'); // startet immer im Überblick (wird bewusst nicht gespeichert)
  const [range, setRange] = useState(RANGES.some(([k]) => k === saved.range) ? saved.range : 20);
  const [year, setYear] = useState(Number.isFinite(saved.year) ? saved.year : null);
  const [kind, setKind] = useState(saved.kind === 'line' ? 'line' : 'candles');
  const [tip, setTip] = useState(saved.tip === 'float' ? 'float' : 'bar');
  const [on, setOn] = useState(() => Object.fromEntries(OVERLAYS.map((o) => [o.id, saved.on && o.id in saved.on ? !!saved.on[o.id] : !!o.defaultOn])));
  // In der Chip-Leiste (pin) ist nicht dasselbe wie eingeblendet (on): ein Klick auf den Chip schaltet nur on um,
  // ✕ oder das Häkchen im Katalog nehmen ihn aus der Leiste. Ohne gespeichertes pin (ältere Stände) zählt on
  const [pin, setPin] = useState(() => Object.fromEntries(OVERLAYS.map((o) => {
    const src = saved.pin || saved.on;
    return [o.id, src && o.id in src ? !!src[o.id] : !!o.defaultOn];
  })));
  const [params, setParams] = useState(() => Object.fromEntries(OVERLAYS.map((o) => [o.id, valid(o, saved.params && saved.params[o.id])])));
  useEffect(() => save({ ref, range, year, kind, tip, on, pin, params }), [ref, range, year, kind, tip, on, pin, params]);
  // Geöffnetes Fenster: { id, right } eines Einstellungsfensters oder { id: CATALOG } für den Katalog
  const [open, setOpen] = useState(null);
  const gearRefs = useRef({}); // Auslöser je Fenster (Zahnräder und „+ Indikatoren“), dorthin kehrt der Fokus zurück
  const closeOpen = (back = true) => { const id = open && open.id; setOpen(null); if (back && id) gearRefs.current[id]?.focus(); };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(null); gearRefs.current[open.id]?.focus(); } };
    const onDown = (e) => { if (!e.target.closest('.popover, [aria-haspopup]')) setOpen(null); };
    document.addEventListener('keydown', onKey); document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);
  const toggleOpen = (id, e) => (open && open.id === id ? closeOpen(false) : setOpen({ id, right: e.currentTarget.getBoundingClientRect().left > window.innerWidth / 2 }));
  const toggleOn = (id) => setOn((s) => ({ ...s, [id]: !s[id] }));
  // Katalog-Häkchen: neu in die Leiste nehmen heißt auch einblenden; aus der Leiste nehmen blendet aus
  const togglePin = (id) => { const next = !pin[id]; setPin((s) => ({ ...s, [id]: next })); setOn((s) => ({ ...s, [id]: next })); };
  const unpin = (id) => {
    setPin((s) => ({ ...s, [id]: false })); setOn((s) => ({ ...s, [id]: false }));
    if (open && open.id === id) setOpen(null);
    gearRefs.current[CATALOG]?.focus();
  };

  const idx = data.index[ref], label = refs.find(([k]) => k === ref)[2];
  const bars = useMemo(() => decodeBars(idx), [idx]);
  const closes = useMemo(() => bars.map((b) => [b[0], b[4]]), [bars]);
  const years = useMemo(() => [...new Set(bars.map((b) => +b[0].slice(0, 4)))], [bars]);
  const yr = years.includes(year) ? year : years[years.length - 1];

  const missing = (o) => o.needs.filter((n) => !data.series[n]);
  const avail = OVERLAYS.filter((o) => !o.refs || o.refs.includes(ref)); // Overlays mit refs gibt es nur für diese Kurse (z. B. COMEX-Margins nur bei Gold)
  const inBar = avail.filter((o) => pin[o.id] && !missing(o).length); // Chips in der Leiste
  const active = inBar.filter((o) => on[o.id]); // davon im Chart eingeblendet
  const results = useMemo(
    () => active.map((o) => ({ o, res: o.compute({ series: data.series, px: closes, bars }, params[o.id]) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, ref, bars, closes, on, params],
  );
  const overlays = useMemo(() => results.map(({ o, res }) => ({ id: o.id, label: o.label, ...res })), [results]);

  const weekly = useMemo(() => weeklyBars(bars), [bars]);
  const overview = useMemo(() => {
    if (!range) return weekly;
    const c = new Date(weekly.at(-1).d + 'T00:00:00Z'); c.setUTCFullYear(c.getUTCFullYear() - range);
    const iso = c.toISOString().slice(0, 10);
    return weekly.filter((s) => s.d >= iso);
  }, [weekly, range]);
  const yearBars = useMemo(() => bars.filter((b) => b[0].startsWith(String(yr))), [bars, yr]);
  const yearStrip = useMemo(() => dayStrip(yearBars), [yearBars]);
  const prevClose = useMemo(() => { const p = bars.filter((b) => b[0] < `${yr}-01-01`); return p.length ? p[p.length - 1][4] : null; }, [bars, yr]);
  const stats = useMemo(() => (yearBars.length ? yearStats(yearBars, prevClose) : null), [yearBars, prevClose]);
  const signals = useMemo(
    () => results.flatMap(({ o, res }) => (res.markers || []).filter((m) => m.d.startsWith(String(yr))).map((m) => ({ d: m.d, label: o.label, title: m.title }))).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)),
    [results, yr],
  );
  const ohlcOk = !idx.ohlcFrom || idx.ohlcFrom <= `${yr}-01-01`;
  const yi = years.indexOf(yr);
  return (
    <main>
      <div className="bar">
        <h1 className="h1s">Signale im Chart</h1>
        <div className="groups">
          <Group label="Ansicht" items={[['overview', 'Überblick'], ['year', 'Jahr']]} value={mode} onChange={setMode} />
          <Group label="Kurs" items={refs} value={ref} onChange={setRef} />
          <Group label="Hover-Info" items={[['bar', 'Info-Leiste'], ['float', 'Schwebend']]} value={tip} onChange={setTip} />
        </div>
      </div>
      <div className="viewbar">
        {mode === 'overview'
          ? <Group label="Zeitraum" items={RANGES} value={range} onChange={setRange} />
          : (
            <>
              <button className="step" onClick={() => setYear(years[yi - 1])} disabled={yi <= 0} aria-label="Vorjahr">‹</button>
              <label className="sel">Jahr <select value={yr} onChange={(e) => setYear(+e.target.value)}>{[...years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
              <button className="step" onClick={() => setYear(years[yi + 1])} disabled={yi >= years.length - 1} aria-label="Folgejahr">›</button>
              <Group label="Darstellung" items={[['candles', 'Kerzen'], ['line', 'Linie']]} value={ohlcOk ? kind : 'line'} onChange={setKind} />
            </>
          )}
        {idx.stale && <span className="badge" role="status" title={idx.staleReason}>Tagesdaten nur bis {dfmt(idx.last)}</span>}
      </div>

      <section aria-label="Indikatoren" className="indbar">
        {inBar.map((o) => (
          <div key={o.id} className={`chipwrap${on[o.id] ? '' : ' off'}`} style={{ '--c': o.color }}>
            <button className="chip" aria-pressed={!!on[o.id]} title={`${o.about} (Klick: ${on[o.id] ? 'ausblenden' : 'einblenden'})`} onClick={() => toggleOn(o.id)}>
              <i className="dot" style={{ background: o.color }} />{o.label}
            </button>
            <button className="gear" ref={(el) => { gearRefs.current[o.id] = el; }} aria-label={`Einstellungen: ${o.label}`} aria-haspopup="dialog" aria-expanded={!!open && open.id === o.id} onClick={(e) => toggleOpen(o.id, e)}>⚙</button>
            <button className="rm" aria-label={`${o.label} aus der Leiste entfernen`} title="Aus der Leiste entfernen" onClick={() => unpin(o.id)}>✕</button>
            {open && open.id === o.id && (
              <Popover o={o} miss={[]} right={open.right} value={params[o.id]} onClose={() => closeOpen(true)}
                setParam={(k, v) => setParams({ ...params, [o.id]: { ...params[o.id], [k]: v } })} reset={() => setParams({ ...params, [o.id]: defaults(o) })} />
            )}
          </div>
        ))}
        {!inBar.length && <span className="sub">Keine Indikatoren gewählt.</span>}
        <button className="addbtn" ref={(el) => { gearRefs.current[CATALOG] = el; }} aria-haspopup="dialog" aria-expanded={!!open && open.id === CATALOG} onClick={(e) => toggleOpen(CATALOG, e)}>
          + Indikatoren <small>({inBar.length}/{avail.length})</small>
        </button>
        {open && open.id === CATALOG && <Catalog items={avail} on={pin} missing={missing} toggle={togglePin} onClose={() => closeOpen(true)} />}
      </section>

      {mode === 'overview'
        ? <PriceChart strip={overview} overlays={overlays} mode="week" tip={tip} priceLabel={label} />
        : <PriceChart strip={yearStrip} overlays={overlays} mode="day" kind={ohlcOk ? kind : 'line'} scale="linear" ticks="month" tip={tip} priceLabel={label} />}
      {mode === 'year' && stats && <YearPanel year={yr} stats={stats} signals={signals} />}
      {results.map(({ o, res }) => res.table && <ResultTable key={o.id} t={res.table} />)}
    </main>
  );
}

export default function SignalPage() {
  const [data, setData] = useState(null), [err, setErr] = useState(false);
  useEffect(() => {
    const get = (f) => fetch(import.meta.env.BASE_URL + f).then((r) => { if (!r.ok) throw 0; return r.json(); });
    // Wochenreihen der Ampel (data-aktien.json) ergänzen die Tagesdatei für die Ampel-Overlays; Tagesreihen gleichen Namens haben Vorrang.
    // Fehlt die Ampel-Datei, sind nur diese Overlays gesperrt
    Promise.all([get('data-daily.json'), get('data-aktien.json').catch(() => null)])
      .then(([daily, aktien]) => setData(aktien ? { ...daily, series: { ...aktien.series, ...daily.series } } : daily))
      .catch(() => setErr(true));
  }, []);
  if (err) return <main><p className="msg">Noch keine Tagesdaten. Lokal einmalig <code>npm run daily:seed</code>, danach <code>npm run fetch</code> ausführen (erzeugt <code>public/data-daily.json</code>) und neu laden.</p></main>;
  if (!data) return <main><p className="msg">Lade Daten …</p></main>;
  return <SignalView data={data} />;
}
