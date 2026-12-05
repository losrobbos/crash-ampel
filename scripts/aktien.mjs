// Daten-Job der Aktien-Crash-Ampel
import { fred, fredRaw, yahoo, weekly, weeklyMax } from './lib.mjs';
const FRED = ['NFCI', 'STLFSI4', 'BAMLH0A0HYM2', 'ICSA', 'USREC']; // T10Y3M und VIXCLS werden unten separat geholt (Tageswerte)
const INDEX = { SPX: '^GSPC', NDX: '^NDX' };
// REL-BEGIN
// Abstand des 4-Wochen-Schnitts zu seinem 26-Wochen-Tief in Prozent (ab dem 52. Wert, damit der Verlauf wie bisher beginnt)
// Kürzeres Fenster als früher (52): Nach einem Spike wie Corona 2020 klingt das Signal in etwa einem halben statt einem ganzen Jahr ab.
const REL_WEEKS = 26;
const rel = (rows) => {
  const avg = rows.map((_, i) => { const w = rows.slice(Math.max(0, i - 3), i + 1); return w.reduce((s, [, v]) => s + v, 0) / w.length; });
  return rows.map(([d], i) => [d, +((avg[i] / Math.min(...avg.slice(Math.max(0, i - (REL_WEEKS - 1)), i + 1)) - 1) * 100).toFixed(1)]).slice(51);
};
// REL-END

// SENT-BEGIN
// Nachrichten-Unsicherheit (EPU, Zeitungen) und VIX-Zeitstruktur: reine Info-Indikatoren, kein Teil des Scores
const EPU_SHORT = 14, EPU_LONG = 182; // Tage: Kurzfenster (aktueller Schnitt) und Langfenster (Median als "normales" Niveau)
const shiftDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const lastLE = (rows, d) => { let lo = 0, hi = rows.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (rows[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// Je Woche: Ø der letzten 14 Tage des täglichen EPU geteilt durch den Median der letzten 182 Tage (1,0 = normal, 2,0 = doppelt so hoch wie üblich)
export function epuRel(raw) {
  const out = [];
  for (const [d] of weekly(raw)) {
    const hi = lastLE(raw, d) + 1, long = raw.slice(lastLE(raw, shiftDays(d, -EPU_LONG)) + 1, hi), short = raw.slice(lastLE(raw, shiftDays(d, -EPU_SHORT)) + 1, hi);
    if (long.length < 100 || !short.length) continue;
    out.push([d, +(short.reduce((s, [, v]) => s + v, 0) / short.length / median(long.map(([, v]) => v))).toFixed(2)]);
  }
  return out;
}
// VIX geteilt durch VIX3M (Schlusskurse am selben Tag). Über 1 = kurzfristige Angst höher als dreimonatige (Inversion)
export function vixTs(vix, vix3m) {
  const m = new Map(vix);
  return weekly(vix3m.filter(([d]) => m.has(d)).map(([d, v]) => [d, +(m.get(d) / v).toFixed(3)]));
}
// VIX-Dauerstress: Ø der täglichen VIX-Schlusskurse der letzten 65 Handelstage (rund 3 Monate) je Woche.
// Seit 1990 war ein Schnitt zwischen 20 und 25 gefährlicher als ein kurzer Ausschlag: Rückgang ≥ 10 % in 26 Wochen in 30 bis 49 % der Wochen statt 19 %.
export const VIX_AVG_DAYS = 65;
export function vixAvg(raw, weeks, n = VIX_AVG_DAYS) {
  const out = []; let j = -1, sum = 0;
  for (const [d] of weeks) {
    while (j + 1 < raw.length && raw[j + 1][0] <= d) { j++; sum += raw[j][1]; if (j >= n) sum -= raw[j - n][1]; }
    if (j + 1 >= n) out.push([d, +(sum / n).toFixed(2)]);
  }
  return out;
}
// SENT-END

// REC-BEGIN
// Rezessionswahrscheinlichkeit (NY Fed): Probit auf dem Spread 10J minus 3M, Parameter laut NY Fed (Schätzung 1959-2009)
const A = -0.5333, B = -0.633;
const Phi = (z) => { // Normalverteilung, Näherung nach Abramowitz/Stegun 7.1.26 (Fehler < 1e-7)
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + (z < 0 ? -e : e));
};
// Je Woche: Ø der Tageswerte des laufenden Monats bis zum Stichtag (ohne Blick in die Zukunft; die NY Fed nutzt vermutlich eine leicht andere 3-Monats-Rate, Abweichung bis ca. 1 Pp. möglich)
export function recProb(raw, weeks) {
  const mm = [], p = []; let j = 0, mon = '', sum = 0, n = 0;
  for (const [d] of weeks) {
    while (j < raw.length && raw[j][0] <= d) { if (raw[j][0].slice(0, 7) !== mon) { mon = raw[j][0].slice(0, 7); sum = 0; n = 0; } sum += raw[j][1]; n++; j++; }
    const m = sum / n;
    mm.push([d, +m.toFixed(3)]); p.push([d, +(Phi(A + B * m) * 100).toFixed(1)]);
  }
  return { mm, p };
}
// REC-END

export async function fetchAktien() {
  const series = {}, prices = {};
  let spreadRaw, vixRaw;
  await Promise.all([
    // VIX: Wochenschluss für die Ampel, Wochenhoch der Tagesschlusskurse für die Signale im Chart (Spitzen mitten in der Woche)
    (async () => { const raw = vixRaw = await fredRaw('VIXCLS'); series.VIXCLS = weekly(raw); series.VIXCLS_MAX = weeklyMax(raw); console.log('FRED VIXCLS', series.VIXCLS.length); })(),
    (async () => { spreadRaw = await fredRaw('T10Y3M'); series.T10Y3M = weekly(spreadRaw); console.log('FRED T10Y3M', series.T10Y3M.length); })(),
    ...FRED.map(async (id) => { series[id] = await fred(id); console.log('FRED', id, series[id].length); }),
    ...Object.entries(INDEX).map(async ([k, s]) => { prices[k] = await yahoo(s); console.log('Yahoo', k, prices[k].length); }),
  ]);
  series.VIX_MA65 = vixAvg(vixRaw, series.VIXCLS); console.log('VIX-Schnitt 65 Tage', series.VIX_MA65.length);
  const rp = recProb(spreadRaw, series.T10Y3M); series.T10Y3M_MM = rp.mm; series.REC_PROB = rp.p; // Ø Spread und Wahrscheinlichkeit
  // Info-Indikatoren: fehlen sie (Abruf scheitert), rechnet die Ampel ohne sie weiter
  try { series.EPU_REL = epuRel(await fredRaw('USEPUINDXD')); console.log('FRED USEPUINDXD', series.EPU_REL.length); } catch (e) { console.warn('EPU nicht verfügbar:', e.message); }
  try { series.VIX_TS = vixTs(vixRaw, await fredRaw('VXVCLS')); console.log('FRED VXVCLS', series.VIX_TS.length); } catch (e) { console.warn('VIX3M nicht verfügbar:', e.message); }
  series.ICSA_REL = rel(series.ICSA); // Rohwerte (series.ICSA) bleiben für die Anzeige der Datenbasis erhalten
  return { series, prices };
}
