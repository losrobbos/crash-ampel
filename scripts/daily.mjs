// Tagesdaten (Open, High, Low, Close) für S&P 500 und NASDAQ 100 plus tägliche Indikatorreihen für die Signal-Seite.
//
// Strategie: Die lange Historie wird EINMAL geladen (npm run daily:seed) und als Seed ins Repository eingecheckt (data/seed/).
// Bei jedem normalen Lauf (npm run fetch) wird nur ein kurzes Fenster seit dem letzten Seed-Tag nachgeladen und in den Seed
// eingemischt; das Ergebnis landet als public/data-daily.json (wie die anderen Datendateien nicht im Repository).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { fredRaw, get } from './lib.mjs';

const SEED_DIR = process.env.DAILY_SEED_DIR || 'data/seed';
// Gold: Yahoo liefert für den Future GC=F erst ab 29.08.2000 Tageswerte; ein früheres Startdatum beantwortet Yahoo mit Fehler 400
const INDEX = { SPX: { sym: '^GSPC', from: '1970-01-01' }, NDX: { sym: '^NDX', from: '1985-01-01' }, GOLD: { sym: 'GC=F', from: '2000-08-01' } };
const DAILY_SERIES = ['VIXCLS', 'T10Y3M', 'USREC', 'CPIAUCNS', 'CPILFENS']; // FRED-Reihen (VIX und Zinsabstand täglich, NBER-Rezessionen und Verbraucherpreise [Gesamt und Kern, nicht saisonbereinigt] monatlich): klein und stabil, werden bei jedem Lauf komplett geholt
const MARGIN_FILE = 'data/comex/gc-margins.json'; // von Hand gepflegte COMEX-Margin-Änderungen für Gold (siehe Datei)
const OVERLAP_DAYS = 14;  // so viele Tage vor dem letzten Seed-Tag wird erneut geladen (korrigiert vorläufige Werte)
const MAX_DIFF = 0.01;    // weicht ein Schlusskurs im Überlappungsfenster um mehr als 1 % vom Seed ab, wird nicht eingemischt
const sleep = (ms) => (process.env.DAILY_TEST ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
const r2 = (x) => Math.round(x * 100) / 100;
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const gapDays = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
const pct = (x) => (x * 100).toFixed(1).replace('.', ',') + ' %';

// --- Yahoo: Tagesbalken in Zeitfenstern von 10 Jahren (vermeidet gröbere Intervalle bei sehr langen Zeiträumen)
const parse = (json) => {
  const res = json?.chart?.result?.[0];
  if (!res || !res.timestamp) return []; // Zeitraum ohne Handelstage
  const q = res.indicators.quote[0], off = res.meta?.gmtoffset ?? 0; // Zeitzonen-Versatz der Börse (New York)
  return res.timestamp
    .map((t, i) => [new Date((t + off) * 1000).toISOString().slice(0, 10), q.open[i], q.high[i], q.low[i], q.close[i]])
    .filter((r) => r.slice(1).every((v) => Number.isFinite(v) && v > 0))
    .map(([d, ...p]) => [d, ...p.map(r2)]);
};
async function chunk(sym, p1, p2) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?period1=${p1}&period2=${p2}&interval=1d&events=history`;
  let err;
  for (let a = 1; a <= 3; a++) {
    try { return parse(await (await get(url)).json()); } catch (e) { err = e; await sleep(a * 1500); }
  }
  throw err;
}
export async function yahooBars(sym, fromIso, toTs = Math.floor(Date.now() / 1000) + 86400) {
  const all = new Map();
  for (let t1 = Date.parse(fromIso + 'T00:00:00Z') / 1000; t1 < toTs;) {
    const t2 = Math.min(toTs, Date.UTC(new Date(t1 * 1000).getUTCFullYear() + 10, 0, 1) / 1000);
    for (const r of await chunk(sym, t1, t2 + 86400)) all.set(r[0], r); // 1 Tag Überlappung, Duplikate fallen hier heraus
    t1 = t2; await sleep(300);
  }
  const rows = [...all.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (rows.length >= 50) { // Plausibilität: wirklich Tageswerte? (Mediane der Abstände in Tagen)
    const gaps = rows.slice(1).map((r, i) => gapDays(rows[i][0], r[0])).sort((a, b) => a - b);
    if (gaps[gaps.length >> 1] > 4) throw new Error(`Yahoo lieferte keine Tageswerte für ${sym} (Median-Abstand ${gaps[gaps.length >> 1]} Tage)`);
  }
  return rows;
}

// Den letzten Balken verwerfen, wenn er der heutige Handelstag in New York ist und die Börse noch nicht lange geschlossen hat
export function dropPartial(rows, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`, min = +p.hour * 60 + +p.minute;
  return rows.length && rows[rows.length - 1][0] === day && min < 16 * 60 + 30 ? rows.slice(0, -1) : rows;
}

// Prüft und repariert Balken: Hoch/Tief müssen Eröffnung und Schluss einschließen; meldet Lücken und extreme Sprünge
export function clean(rows) {
  const warnings = []; let repaired = 0;
  const out = rows.map(([d, o, h, l, c]) => { const hh = Math.max(h, o, c), ll = Math.min(l, o, c); if (hh !== h || ll !== l) repaired++; return [d, o, hh, ll, c]; });
  const gaps = [], jumps = [];
  for (let i = 1; i < out.length; i++) {
    const g = gapDays(out[i - 1][0], out[i][0]), m = out[i][4] / out[i - 1][4] - 1;
    if (g > 10) gaps.push(`${out[i - 1][0]} bis ${out[i][0]}`);
    if (Math.abs(m) > 0.12) jumps.push(`${out[i][0]} (${pct(m)})`);
  }
  if (repaired) warnings.push(`${repaired} Balken: Hoch/Tief an Eröffnung/Schluss angepasst`);
  if (gaps.length) warnings.push(`Lücken über 10 Tage (${gaps.length}): ${gaps.slice(0, 5).join('; ')}`);
  if (jumps.length) warnings.push(`Tagesbewegungen über 12 % (${jumps.length}, teils echt, z. B. 1987/2020): ${jumps.slice(0, 6).join('; ')}`);
  // Ab wann gibt es echte Tagesschwankung? (davor oft Open = High = Low = Close)
  let ohlcFrom = null;
  for (let i = 0; i + 20 <= out.length && !ohlcFrom; i++) if (out.slice(i, i + 20).filter((r) => (r[2] - r[3]) / r[4] > 1e-4).length >= 18) ohlcFrom = out[i][0];
  return { rows: out, warnings, ohlcFrom };
}

export const merge = (base, fresh) => [...new Map([...base, ...fresh].map((r) => [r[0], r])).values()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
// Weicht die Quelle im Überlappungsfenster zu stark vom Seed ab, werden die neuen Daten nicht übernommen
export function overlapGuard(base, fresh) {
  const byDate = new Map(base.map((r) => [r[0], r])); let n = 0;
  for (const r of fresh) {
    const b = byDate.get(r[0]); if (!b) continue; n++;
    const diff = Math.abs(r[4] / b[4] - 1);
    if (diff > MAX_DIFF) throw new Error(`Quelle weicht vom Seed ab: ${r[0]} Schluss ${b[4]} (Seed) gegen ${r[4]} (neu), ${pct(diff)}`);
  }
  return n;
}

const encode = (rows) => ({ d: rows.map((r) => r[0]), o: rows.map((r) => r[1]), h: rows.map((r) => r[2]), l: rows.map((r) => r[3]), c: rows.map((r) => r[4]) });
const decode = (s) => s.d.map((d, i) => [d, s.o[i], s.h[i], s.l[i], s.c[i]]);
const seedFile = (k) => `${SEED_DIR}/${k.toLowerCase()}-daily.json`;

// --- Einmalig: komplette Historie laden und als Seed ablegen
export async function seed({ force = false, now = new Date() } = {}) {
  mkdirSync(SEED_DIR, { recursive: true });
  for (const [k, cfg] of Object.entries(INDEX)) {
    if (existsSync(seedFile(k)) && !force) { console.log(`${k}: Seed ${seedFile(k)} existiert schon (mit --force überschreiben)`); continue; }
    const { rows, warnings, ohlcFrom } = clean(dropPartial(await yahooBars(cfg.sym, cfg.from), now));
    const json = JSON.stringify({ symbol: cfg.sym, created: now.toISOString(), from: rows[0][0], to: rows.at(-1)[0], rows: rows.length, ohlcFrom, ...encode(rows) });
    writeFileSync(seedFile(k), json);
    console.log(`\n${k} (${cfg.sym}): ${rows.length} Handelstage, ${rows[0][0]} bis ${rows.at(-1)[0]}, echte OHLC-Werte ab ${ohlcFrom ?? 'unbekannt'}`);
    console.log(`  Datei ${seedFile(k)}: ${(json.length / 1024).toFixed(0)} KB (komprimiert etwa ${(gzipSync(json).length / 1024).toFixed(0)} KB)`);
    warnings.forEach((w) => console.log('  Hinweis:', w));
  }
  console.log('\nFertig. Seed bitte prüfen und einchecken: git add data/seed && git commit');
}

// Leitzins-Ziel: DFEDTAR (festes Ziel, bis 15.12.2008) und DFEDTARU (Obergrenze der Zielspanne, ab 16.12.2008), zusammengefügt
// und auf die Änderungstage verdichtet: [[Datum, Zielwert ab diesem Tag], ...]. FRED fügt beide Reihen bewusst nicht selbst zusammen.
export function combineTarget(old, upper) {
  const rows = [...old.filter(([d]) => d <= '2008-12-15'), ...upper.filter(([d]) => d >= '2008-12-16')].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const out = []; let prev = null;
  for (const [d, v] of rows) if (v !== prev) { out.push([d, v]); prev = v; }
  return out;
}
// Effektiver Leitzins (DFF) kommt 7 Tage die Woche; nur Wochentage behalten spart etwa ein Drittel Platz
export const weekdaysOnly = (rows) => rows.filter(([d]) => { const w = new Date(d + 'T00:00:00Z').getUTCDay(); return w > 0 && w < 6; });

// --- Liquidität (alle Werte in Mrd. USD, außer Realzins in Prozent)
// M2SL: US-Geldmenge M2 (monatlich). DFII10: Realzins 10-jähriger TIPS (täglich).
// NETLIQ: Fed-Nettoliquidität = Fed-Bilanz (WALCL) − Konto des Finanzministeriums (WTREGEN) − Reverse Repo (RRPONTSYD), wöchentlich.
// CB_GLOBAL: Bilanzsummen Fed + EZB (ECBASSETSW, in USD) + BoJ (JPNASSETS, in USD), Monatsende: [Datum, Summe, Fed, EZB, BoJ].
const asOf = (s, d) => { let lo = 0, hi = s.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m][0] <= d) { r = s[m][1]; lo = m + 1; } else hi = m - 1; } return r; };
export function netLiquidity(walcl, tga, rrp) {
  // WALCL und WTREGEN in Mio. USD, RRPONTSYD in Mrd. USD; vor 2003 gibt es keine RRP-Reihe (damals ohne Bedeutung, zählt als 0)
  return walcl.map(([d, v]) => { const t = asOf(tga, d); return t == null ? null : [d, Math.round((v - t - (asOf(rrp, d) ?? 0) * 1000) / 1000)]; }).filter(Boolean);
}
export function cbGlobal(walcl, ecb, boj, usdPerEur, jpyPerUsd) {
  // EZB in Mio. EUR, BoJ in 100 Mio. JPY (Monatswert mit Datum Monatsanfang), Fed in Mio. USD
  const out = [];
  for (const [m, bv] of boj) {
    const eom = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).toISOString().slice(0, 10);
    const f = asOf(walcl, eom), e = asOf(ecb, eom), fx1 = asOf(usdPerEur, eom), fx2 = asOf(jpyPerUsd, eom);
    if (f == null || e == null || !fx1 || !fx2 || m < walcl[0][0].slice(0, 7) + '-01') continue;
    const fed = f / 1000, ez = (e / 1000) * fx1, bj = (bv * 0.1) / fx2;
    out.push([eom, Math.round(fed + ez + bj), Math.round(fed), Math.round(ez), Math.round(bj)]);
  }
  return out;
}
async function liquidity() {
  const s = {};
  for (const id of ['M2SL', 'WALCL', 'WTREGEN', 'RRPONTSYD', 'ECBASSETSW', 'JPNASSETS', 'DEXUSEU', 'DEXJPUS', 'DFII10']) s[id] = await fredRaw(id);
  const out = { M2SL: s.M2SL, DFII10: s.DFII10, NETLIQ: netLiquidity(s.WALCL, s.WTREGEN, s.RRPONTSYD), CB_GLOBAL: cbGlobal(s.WALCL, s.ECBASSETSW, s.JPNASSETS, s.DEXUSEU, s.DEXJPUS) };
  console.log('Liquidität: M2', out.M2SL.length, '| Realzins', out.DFII10.length, '| Nettoliquidität', out.NETLIQ.length, '| Notenbank-Bilanzen', out.CB_GLOBAL.length);
  return out;
}

// --- Normaler Lauf: Seed laden, kurzes Fenster nachladen, einmischen
export async function fetchDaily({ now = new Date() } = {}) {
  const out = { source: 'Yahoo Finance (OHLC), FRED (Reihen)', index: {}, series: {} };
  for (const [k, cfg] of Object.entries(INDEX)) {
    if (!existsSync(seedFile(k))) { console.warn(`WARNUNG ${k}: Seed fehlt (${seedFile(k)}), wird übersprungen. Einmalig ausführen: npm run daily:seed`); continue; }
    const s = JSON.parse(readFileSync(seedFile(k), 'utf8')), base = decode(s);
    let rows = base, stale = false, staleReason = null;
    try {
      const fresh = dropPartial(await yahooBars(cfg.sym, addDays(base.at(-1)[0], -OVERLAP_DAYS)), now);
      overlapGuard(base, fresh);
      rows = merge(base, fresh);
    } catch (e) { stale = true; staleReason = e.message; console.warn(`WARNUNG ${k}: nur Seed bis ${base.at(-1)[0]} verwendet: ${e.message}`); }
    const c = clean(rows);
    out.index[k] = { symbol: cfg.sym, rows: c.rows.length, first: c.rows[0][0], last: c.rows.at(-1)[0], ohlcFrom: c.ohlcFrom, stale, staleReason, warnings: c.warnings.length, ...encode(c.rows) };
    console.log(`${k}: ${c.rows.length} Tage bis ${c.rows.at(-1)[0]}${stale ? ' (nur Seed!)' : ''}`);
  }
  if (!Object.keys(out.index).length) throw new Error('Kein Seed vorhanden. Einmalig ausführen: npm run daily:seed');
  for (const id of DAILY_SERIES) { out.series[id] = await fredRaw(id); console.log('FRED', id, out.series[id].length); }
  out.series.DFF = weekdaysOnly(await fredRaw('DFF'));
  out.series.FEDTARGET = combineTarget(await fredRaw('DFEDTAR'), await fredRaw('DFEDTARU'));
  console.log('FRED DFF', out.series.DFF.length, '| Leitzins-Ziel (Änderungstage)', out.series.FEDTARGET.length);
  try { Object.assign(out.series, await liquidity()); } catch (e) { console.warn('WARNUNG Liquiditätsreihen:', e.message); }
  // Keine FRED-Reihe, sondern Ereignisse ({ d, eff, kind, unit, from, to, ... }); fehlt die Datei, ist das Overlay gesperrt
  if (existsSync(MARGIN_FILE)) {
    out.series.COMEX_GC_MARGIN = JSON.parse(readFileSync(MARGIN_FILE, 'utf8')).events.sort((a, b) => (a.d < b.d ? -1 : 1));
    console.log('COMEX Gold-Margins (Ereignisse)', out.series.COMEX_GC_MARGIN.length);
  } else console.warn(`WARNUNG: ${MARGIN_FILE} fehlt, COMEX-Margin-Overlay nicht verfügbar`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--seed')) await seed({ force: args.includes('--force') });
  else console.log('Einmalig die Historie laden: npm run daily:seed   (bestehende Seeds mit --force überschreiben)');
}
