import { ampelOverlay } from './ampel-indicator.js';

// NFCI der Chicago Fed aus der Crash-Ampel (Score-Indikator)
export default ampelOverlay('NFCI', {
  group: 'Finanzbedingungen', order: 15, color: '#0f766e', step: 0.05,
  about: 'Finanzbedingungen der Chicago Fed (über 0 = angespannter als im Schnitt seit 1971), Schwellen wie in der Ampel.',
  explain: 'Der NFCI bündelt über 100 Messgrößen aus Geld-, Anleihe- und Aktienmärkten. Über 0 sind die Bedingungen angespannter als im Schnitt seit 1971; ein schneller Anstieg zählt wie in der Ampel schon vorher als Gelb. Werte zählen erst ab Veröffentlichung, werden aber nachträglich revidiert.',
});
