// Export der wöchentlichen Score-Reihe der Aktien-Ampel als CSV oder JSON (npm run export:score)
// Rechnet mit derselben Konfiguration und Engine wie die Seite (Bestätigungsregel, Veröffentlichungsverzug, Sicherheitsregel inklusive).
// Optionen (nach "--"): --json, --excel, --confirm N, --info, --out <pfad>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cfgBase from '../src/ampel/aktien.js';
import { rate } from '../src/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'public', cfgBase.dataFile);

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const k = args.indexOf(n); return k >= 0 ? args[k + 1] : undefined; };
const json = flag('--json'), excel = flag('--excel'), withInfo = flag('--info');
const confirm = opt('--confirm') !== undefined ? Number(opt('--confirm')) : cfgBase.score.confirm;
if (!Number.isInteger(confirm) || confirm < 1) { console.error('--confirm erwartet eine ganze Zahl ab 1.'); process.exit(1); }
if (json && excel) { console.error('--excel gilt nur für CSV, nicht zusammen mit --json.'); process.exit(1); }
const out = path.resolve(ROOT, opt('--out') || path.join('export', `ampel-score.${json ? 'json' : 'csv'}`));

if (!fs.existsSync(SRC)) { console.error(`${path.relative(ROOT, SRC)} fehlt. Zuerst "npm run fetch" ausführen.`); process.exit(1); }
const data = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const cfg = { ...cfgBase, score: { ...cfgBase.score, confirm } };

// Spalten je Indikator ergeben sich aus der Konfiguration; Info-Indikatoren nur mit --info
const inds = cfg.indicators.filter((i) => withInfo || !i.info);
const refs = cfg.refs.map(([k]) => k);
const price = Object.fromEntries(refs.map((k) => [k, new Map(data.prices[k] || [])]));
const r4 = (x) => +x.toFixed(4);

const rows = [];
for (const [date] of data.prices[refs[0]]) {
  const ev = rate(cfg, data.series, date);
  if (!ev) continue; // zu wenige Reihen vorhanden, die Ampel rechnet hier noch nicht
  const by = Object.fromEntries(ev.rows.map((r) => [r.i.id, r]));
  const row = { date };
  for (const k of refs) row[k.toLowerCase()] = price[k].has(date) ? r4(price[k].get(date)) : null;
  Object.assign(row, {
    score: r4(ev.score), color_raw: ev.raw, color: ev.overall, pending: ev.pending ? 1 : 0,
    weight: r4(ev.rows.filter((r) => !r.i.info).reduce((s, r) => s + r.i.w, 0)),
  });
  for (const i of inds) row[`lv_${i.id}`] = by[i.id] ? by[i.id].lv : null;
  for (const i of inds) row[`v_${i.id}`] = by[i.id] ? r4(by[i.id].v) : null;
  rows.push(row);
}
if (!rows.length) { console.error('Keine Wochen mit Score gefunden.'); process.exit(1); }

let text;
if (json) {
  const meta = {
    created: new Date().toISOString(), dataUpdated: data.updated,
    score: { yellow: cfg.score.yellow, red: cfg.score.red, confirm },
    colors: ['Grün', 'Gelb', 'Rot'],
    indicators: inds.map(({ id, name, info, w, dir, t, lag }) => ({ id, name, info: !!info, w: info ? 0 : w, dir, t, lag: lag || 0 })),
    note: 'Eine Zeile je Wochenschluss. color = Farbe mit Bestätigungsregel (wie die Ampel), color_raw = Farbe allein dieser Woche. Werte so, wie sie am Datum bekannt waren. NFCI-Werte werden revidiert, Kurse ohne Dividenden.',
  };
  text = JSON.stringify({ meta, rows }, null, 1);
} else {
  const sep = excel ? ';' : ',';
  const cell = (v) => (v === null || v === undefined ? '' : excel && typeof v === 'number' ? String(v).replace('.', ',') : String(v));
  const cols = Object.keys(rows[0]);
  text = (excel ? '﻿' : '') + [cols.join(sep), ...rows.map((r) => cols.map((c) => cell(r[c])).join(sep))].join('\r\n') + '\r\n';
}

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, text);
const n = [0, 1, 2].map((c) => rows.filter((r) => r.color === c).length);
console.log(`${rows.length} Wochen (${rows[0].date} bis ${rows.at(-1).date}), Bestätigung ${confirm} Wo.: Grün ${n[0]}, Gelb ${n[1]}, Rot ${n[2]}`);
console.log(`Geschrieben: ${path.relative(ROOT, out)}`);
