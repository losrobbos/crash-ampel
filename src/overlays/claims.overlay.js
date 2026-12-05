import { ampelOverlay } from './ampel-indicator.js';

// Erstanträge auf Arbeitslosenhilfe (Abstand zum 26-Wochen-Tief) aus der Crash-Ampel (Score-Indikator)
export default ampelOverlay('ICSA_REL', {
  label: 'Erstanträge Arbeitslosenhilfe', group: 'Konjunktur', order: 31, color: '#15803d', step: 1, decimals: 1,
  // Corona 2020: bis +2.455 % (6,1 Mio. Anträge gegen rund 210.000), sonst nie über 72 %; ohne Grenze wäre der Rest der Reihe flach
  axisMax: 100,
  about: '4-Wochen-Schnitt der Erstanträge im Abstand zu seinem 26-Wochen-Tief (Prozent), Schwellen wie in der Ampel.',
  explain: 'Steigen die wöchentlichen Erstanträge deutlich über ihr jüngstes Tief, entlassen Unternehmen mehr Leute, oft ein frühes Zeichen einer Abschwächung. Gezeigt wird der 4-Wochen-Schnitt im Abstand zu seinem 26-Wochen-Tief; Werte zählen ab Veröffentlichung (Donnerstag).',
  sources: [['ICSA bei FRED', 'https://fred.stlouisfed.org/series/ICSA']],
});
