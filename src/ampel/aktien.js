// Konfiguration der Aktien-Crash-Ampel: Indikatoren, Schwellen, Gewichte, Texte
import { text, more } from './aktien.guide.js';

// confirm: Entwarnung erst nach so vielen Wochen in Folge (die Ampel zeigt die schlechteste Farbe dieser Wochen); 1 = aus
const SCORE = { yellow: 0.5, red: 1.2, minWeight: 0.5, confirm: 2 };
const de = (x) => String(x).replace('.', ',');

export default {
  id: 'aktien',
  navLabel: 'Ampel',
  dataFile: 'data-aktien.json',
  verdicts: ['Ruhige Lage', 'Erhöhte Vorsicht', 'Warnlage'],
  score: SCORE,
  // Sicherheitsregel: NFCI und HY-Spread gleichzeitig rot = mindestens Gelb
  floor: (lv) => (lv.NFCI === 2 && lv.BAMLH0A0HYM2 === 2 ? 1 : 0),
  // Sonderhinweis (kein Teil des Scores): erscheint über den Karten, wenn die Nachrichtenlage ungewöhnlich unsicher ist, auch bei grüner Ampel
  alert: {
    when: (lv) => lv.EPU_REL === 2,
    title: 'Bedrohungslage erhöht',
    text: (lv) => `Die Zeitungs-Unsicherheit (EPU) liegt mindestens doppelt so hoch wie sonst${lv.VIX_TS === 2 ? ', und der Optionsmarkt bestätigt es (VIX über VIX3M)' : ''}. Das trifft auf politische Schocks wie die Zollankündigungen 2025 zu, kam bei Corona 2020 aber erst nach dem Kurssturz. Finanzindikatoren und Ampel können in so einer Lage noch ruhig sein. Das ist ein Hinweis, kein Verkaufssignal.`,
  },
  refs: [['SPX', 'S&P 500'], ['NDX', 'NASDAQ 100']],
  backtestNote: "Die Ampel wird für jede Woche mit den damals verfügbaren Reihen berechnet, einschließlich der Bestätigungsregel; NFCI, St. Louis Stressindex und Erstanträge zählen erst ab ihrem Veröffentlichungstag; fehlende Reihen werden herausgerechnet (der HY-Spread ist bei FRED nur für wenige Jahre abrufbar). Die 26-Wochen-Fenster überlappen, die Zahlen sind keine unabhängigen Beobachtungen. NFCI-Werte werden nachträglich revidiert und sind im Rückblick leicht zu gut. Kursdaten: Yahoo Finance, ohne Dividenden.",
  // dir 1: höher = schlechter, -1: niedriger = schlechter; t = [Gelb ab, Rot ab]; w = Gewicht; scale = Anzeigebereich
  // lag = Veröffentlichungsverzug in Tagen: Ein Wert zählt erst ab Datum + lag (NFCI: Wochenwert zum Freitag, erscheint am Mittwoch danach; St. Louis: Donnerstag danach; Erstanträge: Woche bis Samstag, erscheint am Donnerstag danach)
  indicators: [
  { id: 'NFCI', lag: 5, scale: [-1, 1], name: 'NFCI', sub: 'Finanzbedingungen (Chicago Fed)', w: 0.25, dir: 1, t: [-0.3, 0], rise: 0.15, unit: '' },
  { id: 'STLFSI4', lag: 6, scale: [-1.5, 3], name: 'St. Louis Stressindex', sub: 'Finanzstress (St. Louis Fed)', w: 0.1, dir: 1, t: [0, 1], unit: '' },
  // Info-Indikator: Die Inversion kommt oft Jahre vor dem Markthoch (z. B. 2019 und 2022 rund 145 bis 156 Wochen davor) und färbte den Score bei intaktem Bullenmarkt gelb. Die Ampel soll akute Risiken zeigen.
  { id: 'T10Y3M', info: true, scale: [-1.5, 3.5], name: 'Zinskurve 10J − 3M', sub: 'Negativ = invertiert (mittelfristiges Rezessionsrisiko)', dir: -1, t: [0.5, 0], unit: ' Pp.' },
  { id: 'BAMLH0A0HYM2', scale: [2, 8], name: 'High-Yield-Spread', sub: 'Risikoaufschlag Unternehmensanleihen', w: 0.15, dir: 1, t: [4, 5.5], unit: ' Pp.' },
  { id: 'VIXCLS', scale: [10, 40], name: 'VIX', sub: 'Erwartete Schwankung S&P 500', w: 0.15, dir: 1, t: [20, 30], unit: '' },
  // VIX-Dauerstress: Ø der Tageswerte über 65 Handelstage. Ergänzt den aktuellen VIX (ersetzen brachte im Backtest nichts). Über 30 lag historisch eher nahe am Tief, die Farbe bleibt trotzdem rot (Ampel ist dann meist ohnehin rot).
  { id: 'VIX_MA65', fred: 'VIXCLS', scale: [10, 35], name: 'VIX-Dauerstress', sub: 'Ø VIX der letzten 3 Monate (65 Handelstage)', w: 0.15, dir: 1, t: [20, 25], unit: '' },
  { id: 'ICSA_REL', lag: 5, scale: [0, 50], fred: 'ICSA', basis: 'claims', raw: 'ICSA', name: 'Erstanträge Arbeitslosenhilfe', sub: '4-Wochen-Schnitt über 26-Wochen-Tief', w: 0.15, dir: 1, t: [10, 25], unit: ' %' },
  // Info-Indikator (info: true): wird angezeigt, zählt aber nicht in Score, Gesamt-Ampel und Backtest. Ist eine Umrechnung des Zinskurven-Abstands, daher nicht doppelt im Score.
  { id: 'REC_PROB', info: true, basis: 'recprob', raw: 'T10Y3M_MM', link: ['Modell bei der New York Fed (PDF)', 'https://www.newyorkfed.org/medialibrary/media/research/capital_markets/Prob_Rec.pdf'], scale: [0, 70], name: 'Rezessionswahrscheinlichkeit', sub: '12 Monate voraus (Modell der New York Fed)', dir: 1, t: [20, 30], unit: ' %' },
  // Info-Indikator: Nachrichten-Unsicherheit (Baker/Bloom/Davis). Seit 1990 war bei Werten ab 2,0 das Risiko eines Rückgangs von ≥ 10 % in 13 Wochen gut doppelt so hoch wie sonst. Schwelle 1,5 ist ein ungeprüfter Startwert.
  { id: 'EPU_REL', info: true, fred: 'USEPUINDXD', scale: [0.5, 3], name: 'Nachrichten-Unsicherheit (EPU)', sub: '2-Wochen-Schnitt im Verhältnis zum 26-Wochen-Median', dir: 1, t: [1.5, 2], unit: ' ×' },
  // Info-Indikator: VIX im Verhältnis zum 3-Monats-VIX. Über 1 = der Markt zahlt für kurzfristigen Schutz mehr als für langfristigen (Panik). Schwelle 0,95 ist ein ungeprüfter Startwert.
  { id: 'VIX_TS', info: true, fred: 'VXVCLS', scale: [0.7, 1.3], name: 'VIX-Zeitstruktur', sub: 'VIX geteilt durch VIX3M (über 1 = Inversion)', dir: 1, t: [0.95, 1], unit: '' },
  ],
  guide: {
    lead: "So liest du die Ampel: was die sechs Score-Indikatoren und die zusätzlichen Info-Indikatoren messen, warum sie für den Aktienmarkt zählen und wie die Gesamtfarbe entsteht. Die Ampel ist ein Orientierungswerkzeug und keine Prognose.",
    how: {
      intro: "Jeder Indikator bekommt eine Farbe, die als Punkte zählt (Grün 0, Gelb 1, Rot 2). Daraus wird ein gewichteter Durchschnitt, der Score, gebildet. Fehlt eine Reihe, wird sie herausgerechnet und die übrigen Gewichte werden neu verteilt.",
      bullets: [`**Grün** bei einem Score unter ${de(SCORE.yellow)}, **Gelb** bis ${de(SCORE.red)}, darüber **Rot**.`, `**Bestätigung:** Die Ampel zeigt die schlechteste Farbe der letzten ${SCORE.confirm} Wochen. Verschlechtert sich die Lage, springt sie sofort um; eine Entwarnung gibt es erst, wenn die bessere Farbe ${SCORE.confirm} Wochen in Folge vorliegt. Ohne diese Regel sprang die Ampel in längeren Gelb-Phasen oft für eine einzige Woche auf Grün (z. B. August 2022, Anfang März 2023), meist weil nur der VIX knapp unter 20 fiel. Steht eine Entwarnung aus, steht das unter der Überschrift.`, "**Sicherheitsregel:** Sind NFCI und High-Yield-Spread gleichzeitig rot, ist die Gesamt-Ampel mindestens Gelb, auch wenn die übrigen Indikatoren ruhig sind.", "**Info-Indikatoren** (Zinskurve, Rezessionswahrscheinlichkeit, Nachrichten-Unsicherheit und VIX-Zeitstruktur) werden mit Farbe und Trend angezeigt, zählen aber nicht in Score, Gesamt-Ampel und Backtest.", "**Hinweis „Bedrohungslage erhöht“:** Liegt die Nachrichten-Unsicherheit (EPU) mindestens doppelt so hoch wie sonst, erscheint ein Hinweis über den Karten, auch bei grüner Ampel. Er ändert die Farbe nicht und ist kein Verkaufssignal.", "**Trend-Pfeil:** Auf den Karten zeigt er die Entwicklung der letzten vier Wochen. Eine Verschlechterung ist oft wichtiger als der absolute Wert."],
    },
    limits: ["Die Ampel zeigt erhöhte Risikolagen, sie sagt keinen Crash voraus. Auch Rot-Phasen enden oft ohne größeren Rückgang.", "Viele Indikatoren sind eher bestätigend als vorlaufend. Die Zinskurve ist ein echter Frühindikator, kommt aber oft Jahre vor einem Marktrückgang und steht deshalb nur als Info daneben. Schnelle Kurs- und Volatilitätskorrekturen ohne Finanzstress (etwa Ende 2018 oder Anfang 2022) erfasst die Ampel erst spät oder gar nicht: Bei gut 40 % der Wochen vor einem Rückgang von mindestens 10 % innerhalb von 13 Wochen war sie seit 1990 grün. Politische Schocks wie die Zölle 2025 zeigt die Nachrichten-Unsicherheit früh, Pandemie-Panik 2020 kam darin erst nach dem Kurssturz, und Ende 2018 (Zinswende der Fed) zeigt sie gar nichts.", "FRED-Werte wie der NFCI werden revidiert. Rückblickende Auswertungen sehen dadurch besser aus, als die Ampel in Echtzeit war.", "Schwellen und Gewichte sind Startwerte und stehen in src/ampel/aktien.js. Diese Seite liest sie von dort, sie bleibt also automatisch aktuell."],
    text,
    more,
  },
};
