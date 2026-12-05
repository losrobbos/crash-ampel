import { ampelOverlay } from './ampel-indicator.js';

// Rezessionswahrscheinlichkeit nach dem Modell der New York Fed (aus dem Zinsabstand 10J − 3M) aus der Crash-Ampel (Info-Indikator)
export default ampelOverlay('REC_PROB', {
  group: 'Konjunktur', order: 32, color: '#475569', step: 1, decimals: 1,
  about: 'Rezessionswahrscheinlichkeit in 12 Monaten nach dem Modell der New York Fed, aus dem Zinsabstand 10 Jahre − 3 Monate.',
  explain: 'Rechnet den Abstand zwischen zehnjährigen und dreimonatigen Staatsanleihen mit dem Modell der New York Fed in eine Rezessionswahrscheinlichkeit für die nächsten 12 Monate um. Es ist also keine eigene Information neben der Zinskurven-Inversion, nur eine anschaulichere Skala.',
  sources: [['Modell bei der New York Fed (PDF)', 'https://www.newyorkfed.org/medialibrary/media/research/capital_markets/Prob_Rec.pdf'], ['T10Y3M bei FRED', 'https://fred.stlouisfed.org/series/T10Y3M']],
});
