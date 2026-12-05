import { ampelOverlay } from './ampel-indicator.js';

// High-Yield-Spread (ICE BofA, bei FRED nur rund drei Jahre abrufbar) aus der Crash-Ampel (Score-Indikator)
export default ampelOverlay('BAMLH0A0HYM2', {
  group: 'Finanzbedingungen', order: 17, color: '#b45309', step: 0.1,
  about: 'Risikoaufschlag hochverzinslicher US-Unternehmensanleihen (Prozentpunkte), Schwellen wie in der Ampel. Bei FRED nur die letzten Jahre.',
  explain: 'Der Aufschlag, den riskante Unternehmen gegenüber Staatsanleihen zahlen müssen. Steigt er, ziehen sich Kreditgeber zurück, oft bevor Aktien nachgeben. FRED stellt die Reihe nur noch für etwa drei Jahre bereit, Chart und Tabelle reichen daher nicht weit zurück.',
});
