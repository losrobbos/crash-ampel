import { ampelOverlay } from './ampel-indicator.js';

// VIX-Zeitstruktur (VIX / VIX3M) aus der Crash-Ampel (Info-Indikator)
export default ampelOverlay('VIX_TS', {
  label: 'VIX-Inversion (VIX / VIX3M)', group: 'Markt', order: 12, color: '#4338ca', step: 0.01,
  about: 'VIX geteilt durch den 3-Monats-VIX: über 1 zahlt der Markt mehr für kurzfristigen Schutz (Panik). Ab Ende 2007.',
  explain: 'Normalerweise ist der VIX niedriger als der 3-Monats-VIX. Kehrt sich das um (Wert über 1), zahlt der Markt für kurzfristigen Schutz mehr als für längerfristigen, ein Zeichen akuter Angst. Die Schwelle 0,95 für Gelb ist ein ungeprüfter Startwert aus der Ampel.',
  sources: [['VIXCLS bei FRED', 'https://fred.stlouisfed.org/series/VIXCLS'], ['VXVCLS bei FRED', 'https://fred.stlouisfed.org/series/VXVCLS']],
});
