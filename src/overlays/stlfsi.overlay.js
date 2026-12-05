import { ampelOverlay } from './ampel-indicator.js';

// St. Louis Fed Financial Stress Index aus der Crash-Ampel (Score-Indikator)
export default ampelOverlay('STLFSI4', {
  group: 'Finanzbedingungen', order: 16, color: '#7c3aed', step: 0.1,
  about: 'Finanzstress-Index der St. Louis Fed (über 0 = erhöhter Stress), Schwellen wie in der Ampel.',
  explain: 'Der Index der St. Louis Fed fasst 18 Wochenreihen aus Zinsen, Spreads und Volatilität zusammen. 0 ist der Normalzustand, deutlich darüber herrscht Stress. Er misst Ähnliches wie der NFCI, ist aber anders aufgebaut, und läuft den Märkten eher hinterher.',
});
