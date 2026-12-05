import { ampelOverlay } from './ampel-indicator.js';

// Erstanträge auf Arbeitslosenhilfe (Abstand zum 26-Wochen-Tief) aus der Crash-Ampel (Score-Indikator)
export default ampelOverlay('ICSA_REL', {
  label: 'Erstanträge Arbeitslosenhilfe', group: 'Konjunktur', order: 31, color: '#15803d', step: 1, decimals: 1,
  about: '4-Wochen-Schnitt der Erstanträge im Abstand zu seinem 26-Wochen-Tief (Prozent), Schwellen wie in der Ampel.',
  explain: 'Steigen die wöchentlichen Erstanträge deutlich über ihr jüngstes Tief, entlassen Unternehmen mehr Leute, oft ein frühes Zeichen einer Abschwächung. Gezeigt wird der 4-Wochen-Schnitt im Abstand zu seinem 26-Wochen-Tief; Werte zählen ab Veröffentlichung (Donnerstag).',
  sources: [['ICSA bei FRED', 'https://fred.stlouisfed.org/series/ICSA']],
});
