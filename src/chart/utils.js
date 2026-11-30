// Kleine Helfer für Chart und Overlays
export const dfmt = (d) => d.split('-').reverse().join('.');
export const fnum = (x, d = 0) => x.toFixed(d).replace('.', ',');
export const pct = (x) => fnum(x * 100, 1) + ' %';

// Wochenschlüssel (Freitag der Woche): Reihen mit leicht abweichenden Wochentagen landen in derselben Woche
export const weekKey = (iso) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7));
  return d.toISOString().slice(0, 10);
};

// Vorwärts-Kennzahlen ab Wochenindex i: Rendite nach n Wochen und schlimmster Rückgang innerhalb von H Wochen
export function forward(px, i, steps = [13, 26, 52], H = 26) {
  const base = px[i][1], r = steps.map((n) => (i + n < px.length ? px[i + n][1] / base - 1 : null));
  let w = null;
  if (i + H < px.length) { w = 0; for (let k = 1; k <= H; k++) w = Math.min(w, px[i + k][1] / base - 1); }
  return { r, w };
}
