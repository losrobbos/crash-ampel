import { COLORS, LABEL, fredUrl } from './engine.js';
import { OVERLAYS } from './overlays/index.js';

const f = (x) => String(x).replace('.', ',');
// Schwellenbereiche je Farbe direkt aus der Konfiguration, damit Anleitung und Ampel nie auseinanderlaufen
const bands = ({ dir, t: [a, b] }) =>
  dir > 0 ? [`unter ${f(a)}`, `${f(a)} bis ${f(b)}`, `ab ${f(b)}`] : [`über ${f(a)}`, `${f(b)} bis ${f(a)}`, `unter ${f(b)}`];
const B = (s) => s.split('**').map((t, k) => (k % 2 ? <b key={k}>{t}</b> : t));
const WORDS = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];

const REF_NAME = { GOLD: 'Gold', SPX: 'S&P 500', NDX: 'NASDAQ 100' };

// Karte eines Ampel-Indikators (Schwellen und Gewicht direkt aus der Konfiguration)
function Indicator({ i, t }) {
  const b = bands(i);
  return (
    <article className="ind">
      <h3>{i.name} <small>{i.sub}</small></h3>
      <p><span className="tag">{t.kat}</span><span className="tag">{t.timing}</span><span className="tag">{i.info ? 'nur informativ, nicht im Score' : `Gewicht ${Math.round(i.w * 100)} %`}</span></p>
      <div className="chips" aria-label="Schwellenwerte">
        {[0, 1, 2].map((c) => <span key={c} className="chip"><i className="dot" style={{ background: COLORS[c] }} />{LABEL[c]}: {b[c]}{i.unit}</span>)}
        {i.rise && <span className="chip"><i className="dot" style={{ background: COLORS[1] }} />Gelb auch bei Anstieg ≥ {f(i.rise)} in 4 Wochen</span>}
      </div>
      <dl>
        <dt>Was ist das?</dt><dd>{t.was}</dd>
        <dt>Warum ist er wichtig?</dt><dd>{t.warum}</dd>
        <dt>So liest du ihn</dt><dd>{t.lesen}</dd>
      </dl>
      <a href={i.link ? i.link[1] : fredUrl(i.fred || i.id)} target="_blank" rel="noreferrer">{i.link ? i.link[0] : 'Datenreihe bei FRED'}</a>
    </article>
  );
}

export default function Guide({ cfg }) {
  const { lead, how, limits, text: TEXT, more: MORE } = cfg.guide;
  const score = cfg.indicators.filter((i) => !i.info), info = cfg.indicators.filter((i) => i.info);
  const groups = [...new Set(OVERLAYS.map((o) => o.group))];
  return (
    <main className="guide">
      <h1>Anleitung</h1>
      <p className="lead">{lead}</p>

      <h2>So entsteht die Gesamt-Ampel</h2>
      <div className="prose">
        <p>{how.intro}</p>
        <ul>{how.bullets.map((b, k) => <li key={k}>{B(b)}</li>)}</ul>
      </div>

      <h2>Die {WORDS[score.length] || score.length} Score-Indikatoren</h2>
      {score.map((i) => <Indicator key={i.id} i={i} t={TEXT[i.id]} />)}

      <h2>Die {WORDS[info.length] || info.length} Info-Indikatoren</h2>
      <p className="lead">Sie erscheinen mit Farbe und Trend auf der Ampel-Seite, zählen aber nicht in Score, Gesamt-Ampel und Backtest.</p>
      {info.map((i) => <Indicator key={i.id} i={i} t={TEXT[i.id]} />)}

      <h2>Signal-Chart</h2>
      <div className="prose">
        <p>Die Seite <a href="#/signale">Signale</a> zeigt S&amp;P 500 (ab 1970), NASDAQ 100 (ab 1985) oder Gold (Future, ab August 2000): im Überblick als Wochenverlauf, in der Jahresansicht als Tageskerzen. Über „+ Indikatoren“ öffnet sich der Katalog aller Indikatoren, nach Gruppen geordnet, mit Kurzbeschreibung. Das Suchfeld filtert nach Name, Beschreibung oder Reihen-Kürzel (z. B. „zins“, „Gold“, „DFII10“). Treffer im Namen stehen oben, Enter blendet den ersten Treffer ein oder aus. Gewählte Indikatoren stehen als Chips über dem Chart: Ein Klick auf den Chip blendet den Indikator im Chart ein oder aus, das Zahnrad ⚙ öffnet seine Einstellungen, ✕ nimmt ihn aus der Leiste.</p>
        <ul>
          <li><b>Marker</b> stehen am Tag des Ereignisses: Ring = Signal, Punkt = Höhepunkt, ▲ ▼ = Erhöhung oder Senkung.</li>
          <li><b>Schattierungen</b> markieren Zeiträume, etwa Rezessionen oder eine invertierte Zinskurve.</li>
          <li><b>Panels</b> unter dem Chart zeigen den Verlauf des Indikators im selben Zeitausschnitt.</li>
          <li><b>Tabellen</b> unter dem Chart rechnen immer über die gesamte Historie, unabhängig vom gewählten Ausschnitt. Sie zeigen, wie sich der gewählte Kurs nach einem Signal oder in einem Regime entwickelt hat. Die Zeitfenster überlappen und die Fallzahlen sind klein: Das sind Hinweise, keine Statistik.</li>
          <li><b>Kein Blick in die Zukunft:</b> Monatsdaten wie Inflation oder Geldmenge erscheinen erst ab ihrer Veröffentlichung, nicht ab dem Monat, auf den sie sich beziehen.</li>
        </ul>
      </div>
      {groups.map((gr) => (
        <section key={gr} aria-label={gr}>
          <h3 className="grp">{gr}</h3>
          <div className="more">
            {OVERLAYS.filter((o) => o.group === gr).map((o) => (
              <article key={o.id}>
                <h3><i className="dot" style={{ background: o.color }} /> {o.label}</h3>
                {(o.refs || o.defaultOn) && (
                  <p>
                    {o.refs && <span className="tag">nur bei {o.refs.map((r) => REF_NAME[r] || r).join(', ')}</span>}
                    {o.defaultOn && <span className="tag">standardmäßig eingeblendet</span>}
                  </p>
                )}
                <p className="sub">{o.explain || o.about}</p>
                {(o.sources || o.needs.map((n) => [n, fredUrl(n)])).map(([l, u]) => <a key={l} href={u} target="_blank" rel="noreferrer" className="lnk">{o.sources ? l : `${l} bei FRED`}</a>)}
              </article>
            ))}
          </div>
        </section>
      ))}

      <h2>Weitere Indikatoren (noch nicht umgesetzt)</h2>
      <p className="lead">Diese Reihen gelten als aussagekräftig, sind aber weder in der Ampel noch im Signal-Chart eingebaut. Die Links führen zu den Charts und Details.</p>
      <div className="more">
        {MORE.map((m) => (
          <article key={m.name}>
            <h3>{m.name}</h3>
            <p><span className="tag">{m.kat}</span></p>
            <p className="sub">{m.text}</p>
            {(m.links || (m.id ? [[m.id, fredUrl(m.id)]] : [])).map(([l, u]) => <a key={l} href={u} target="_blank" rel="noreferrer" className="lnk">{m.links ? l : 'Bei FRED ansehen'}</a>)}
          </article>
        ))}
      </div>

      <h2>Grenzen</h2>
      <div className="prose"><ul>{limits.map((l, k) => <li key={k}>{l}</li>)}</ul></div>
    </main>
  );
}
