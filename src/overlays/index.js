// Plug & Play: jede Datei src/overlays/<name>.overlay.js mit default-Export wird automatisch registriert.
//
// Vertrag eines Overlays:
// {
//   id, label, group, order, defaultOn, color,      // Anzeige und Reihenfolge
//   about,                                          // Kurzbeschreibung (ein Satz)
//   explain?, sources?: [[label, url]],             // Anleitung: Erklärung (2–3 Sätze) und Quellen-Links (ohne sources: FRED-Links aus needs)
//   needs: ['VIXCLS_MAX'],                          // Datenreihen in data-daily.json (ergänzt um die Wochenreihen aus data-aktien.json), ohne sie ist das Overlay gesperrt
//   refs?: ['GOLD'],                                // optional: nur bei diesen Kursen der Signal-Seite sichtbar (ohne refs: bei allen)
//   params: [{ key, label, min, max, step, def, presets? }, { key, label, type: 'bool', def }],
//   compute({ series, px }, params) -> {
//     markers?: [{ d, kind: 'ring' | 'dot', color?, title }],       // Marker an einer Woche (Datum d, ISO)
//     spans?:   [{ from, to, color?, title }],                      // schattierter Zeitraum
//     panel?:   { label, series: [[d, v]], lines?: [{ v, label, color?, below? }], min?, max?, color?, decimals? }, // Linie unter dem Chart (max: Achse oben begrenzen, Ausreißer werden markiert)
//     table?:   { title, note?, groups?: [{ label, span }], columns: [..], rows: [[..]] },
//   }
// }
// compute läuft immer über die GESAMTE Historie; der Chart schneidet nur den sichtbaren Ausschnitt zu.
// Indikatoren der Crash-Ampel werden mit ampelOverlay() aus ampel-indicator.js gebaut (Schwellen und Verzug aus src/ampel/aktien.js).
const mods = import.meta.glob('./*.overlay.js', { eager: true });
export const OVERLAYS = Object.values(mods).map((m) => m.default).sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
