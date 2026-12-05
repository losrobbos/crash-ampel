import { ampelOverlay } from './ampel-indicator.js';

// Nachrichten-Unsicherheit (EPU, Baker/Bloom/Davis) aus der Crash-Ampel (Info-Indikator, löst den Hinweis „Bedrohungslage erhöht“ aus)
export default ampelOverlay('EPU_REL', {
  label: 'Nachrichtenlage (EPU)', group: 'Markt', order: 13, color: '#0369a1', step: 0.05,
  about: 'Zeitungs-Unsicherheit (EPU): 2-Wochen-Schnitt im Verhältnis zum 26-Wochen-Median (2 = doppelt so hoch wie üblich).',
  explain: 'Der Economic Policy Uncertainty Index zählt Zeitungsartikel über wirtschaftspolitische Unsicherheit. Ab dem Doppelten des Üblichen (Rot) zeigt die Ampel den Hinweis „Bedrohungslage erhöht“. Politische Schocks wie die Zölle 2025 erscheinen früh, Corona 2020 erst nach dem Kurssturz.',
  sources: [['USEPUINDXD bei FRED', 'https://fred.stlouisfed.org/series/USEPUINDXD'], ['policyuncertainty.com', 'https://www.policyuncertainty.com/']],
});
