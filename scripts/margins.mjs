// Automatische Erkennung neuer COMEX-Margin-Änderungen für Gold (GC) und Nachtrag in data/comex/gc-margins.json.
//
// Die CME blockt automatische Abrufe ihrer Webseite, und ihre öffentlichen SPAN-Dateien enden im September 2025. Deshalb:
//  1. Webull (Futures-Margin-Seite, laut robots.txt erlaubt): enthält die Maintenance-Margin je Kontrakt in Dollar (mrLong).
//     Seit 13.01.2026 setzt die CME die Margin als Prozent vom Kontraktwert; Margin / (Schlusskurs × 100 Unzen) ergibt diesen
//     Prozentsatz, gerundet auf 0,5 Prozentpunkte. Weicht er vom letzten bekannten Stand ab, wird eine Änderung eingetragen.
//  2. investingLive-Newsfeed (RSS): Meldungen wie "CME raises margins on COMEX gold" liefern den Tag der Bekanntgabe und einen
//     Beleg-Link. Ohne Treffer gilt der Tag der Erkennung.
// Schlägt eine Quelle fehl, bleibt die Datei unverändert (nur Warnung). MARGIN_AUTO=0 schaltet die Erkennung ab.
import { readFileSync, writeFileSync } from 'node:fs';
import { get } from './lib.mjs';
import { yahooBars } from './daily.mjs';

export const MARGIN_FILE = 'data/comex/gc-margins.json';
const WEBULL = 'https://www.webull.com/futures-margin-rates';
const NEWS = 'https://investinglive.com/feed/';
const UA = { 'User-Agent': 'crash-ampel/0.1 (privates Auswertungs-Skript, ein Abruf pro Tag)' };
const MONTH = 'FGHJKMNQUVXZ'; // Monatskürzel der Futures (Jan. = F ... Dez. = Z)
const STEP = 0.5;            // CME-Sätze liegen bisher auf ganzen oder halben Prozentpunkten
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nyDay = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

// Ein JSON-Objekt ab Position a aus einem Text herauslösen (Klammern zählen, Zeichenketten beachten)
function objectAt(s, a) {
  let depth = 0, str = false;
  for (let k = a; k < s.length; k++) {
    const c = s[k];
    if (str) { if (c === '\\') k++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) return JSON.parse(s.slice(a, k + 1));
  }
  throw new Error('Objekt nicht vollständig');
}

// Webull-Seite: Maintenance-Margin und Kontraktmonat des meistgehandelten Gold-Futures (GCmain)
export function parseWebull(html) {
  const i = html.indexOf('"symbol":"GCmain"');
  if (i < 0) throw new Error('GCmain nicht auf der Webull-Seite gefunden (Seitenaufbau geändert?)');
  const o = objectAt(html, html.lastIndexOf('{"values"', i));
  const mr = +o.values?.mrLong, { month, year, futuresSpecs } = o.futures || {};
  if (futuresSpecs?.code !== 'GC' || !(mr > 0) || !month || !year) throw new Error('Webull-Daten für GC unvollständig');
  return { mr, symbol: `GC${MONTH[month - 1]}${String(year).slice(2)}.CMX`, name: o.futures.name };
}

// Prozentsatz aus Dollar-Margin und Schlusskursen: der Schlusskurs, der am saubersten auf das 0,5-Raster passt
export function levelFrom(mr, closes) {
  const c = closes.map((p) => { const r = (mr / (p * 100)) * 100, l = Math.round(r / STEP) * STEP; return { r, l, off: Math.abs(r - l) }; }).sort((a, b) => a.off - b.off)[0];
  if (!c || c.off > 0.15 || c.l < 2 || c.l > 25) throw new Error(`Margin-Satz nicht eindeutig (${c ? c.r.toFixed(2) : '?'} %)`);
  return c.l;
}

// Newsfeed: Meldungen der letzten Tage über CME-Margin-Änderungen bei Gold
export function parseNews(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const tag = (t) => (it.match(new RegExp(`<${t}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`)) || [])[1]?.trim() || '';
    return { title: tag('title'), link: tag('link'), d: new Date(tag('pubDate')).toISOString().slice(0, 10) };
  }).filter((n) => /\bCME\b/.test(n.title) && /margin/i.test(n.title) && /gold|precious/i.test(n.title));
}

export async function updateMargins({ now = new Date(), file = MARGIN_FILE } = {}) {
  if (process.env.MARGIN_AUTO === '0') return null;
  const text = readFileSync(file, 'utf8'), data = JSON.parse(text), today = nyDay(now);
  const last = [...data.events].sort((a, b) => (a.d < b.d ? -1 : 1)).filter((e) => e.unit === '%').at(-1);
  if (!last) throw new Error('kein Prozent-Stand in der Margin-Liste');

  const w = parseWebull(await (await get(WEBULL, UA)).text());
  const bars = await yahooBars(w.symbol, addDays(today, -10));
  const level = levelFrom(w.mr, bars.slice(-3).map((b) => b[4]));
  console.log(`COMEX Gold-Margin laut Webull: ${w.mr} $ (${w.name}) = ${level} % vom Kontraktwert, bekannt: ${last.to} %`);
  if (level === last.to) return { changed: false, level };

  let news = [];
  try { news = parseNews(await (await get(NEWS, UA)).text()).filter((n) => n.d >= addDays(today, -5) && n.d <= today && n.d > last.d); }
  catch (e) { console.warn('Newsfeed nicht verfügbar:', e.message); }
  const ev = {
    d: news.length ? news.map((n) => n.d).sort()[0] : today, eff: today, kind: level > last.to ? 'up' : 'down', unit: '%', from: last.to, to: level,
    sure: 'auto', note: `automatisch erkannt (Webull-Margin ${w.mr} $ für ${w.name})${news.length ? '' : ', Tag der Bekanntgabe unbekannt'}`,
    src: [WEBULL, ...news.map((n) => n.link)],
  };
  // Als neue Zeile ans Ende von events anhängen, die von Hand gepflegte Formatierung bleibt erhalten
  const end = text.lastIndexOf(']');
  writeFileSync(file, `${text.slice(0, end).trimEnd()},\n    ${JSON.stringify(ev)}\n  ${text.slice(end)}`);
  console.log(`NEU: COMEX Gold-Margin ${last.to} % -> ${level} % (${ev.d}), eingetragen in ${file}`);
  return { changed: true, level, event: ev };
}
