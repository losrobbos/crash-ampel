import { ampelOverlay } from './ampel-indicator.js';

// VIX-Dauerstress (Ø VIX über 65 Handelstage) aus der Crash-Ampel (Score-Indikator)
export default ampelOverlay('VIX_MA65', {
  group: 'Markt', order: 11, color: '#be185d', step: 0.5, decimals: 1,
  about: 'Durchschnitt des VIX der letzten 3 Monate (65 Handelstage): anhaltende statt kurzer Nervosität, Schwellen wie in der Ampel.',
  explain: 'Der Schnitt der VIX-Schlusskurse über 65 Handelstage zeigt, ob die Nervosität anhält. Seit 1990 war ein Schnitt zwischen 20 und 25 gefährlicher als ein kurzer Ausschlag; Werte über 30 lagen eher schon nahe am Tief. Wochenwerte aus der Ampel.',
  sources: [['VIXCLS bei FRED', 'https://fred.stlouisfed.org/series/VIXCLS']],
});
