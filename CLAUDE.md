# Crash-Ampel – Hinweise für Claude

Frühwarn-App für Aktien (S&P 500, NASDAQ 100) und Gold: React 18 + Vite, statisch auf GitHub Pages, Daten werktäglich per GitHub Actions. Sprache in UI, Texten, Kommentaren und Commits: **Deutsch**. Offene Themen stehen in [docs/offene-punkte.md](docs/offene-punkte.md).

## Aufbau

- **Seiten** (Hash-Routing in `src/Shell.jsx`): Ampel (`#/`, `src/App.jsx`), Signale (`#/signale`, `src/SignalChart.jsx`), Anleitung (`#/anleitung`, `src/Guide.jsx`).
- **Datenabruf** `npm run fetch` → `scripts/fetch-data.mjs`:
  1. `scripts/margins.mjs` erkennt neue COMEX-Gold-Margin-Änderungen und hängt sie an `data/comex/gc-margins.json` an.
  2. `scripts/aktien.mjs` → `public/data-aktien.json` (Wochendaten für Ampel und Backtest).
  3. `scripts/daily.mjs` → `public/data-daily.json` (Tageskurse SPX/NDX/GOLD aus Seeds + Nachladen, FRED-Reihen, Liquidität, Margin-Liste).
  Jeder Job schreibt seine Datei unabhängig; `public/data*.json` ist nicht im Repo.
- **Score-Export** `npm run export:score` → `scripts/export-score.mjs` (CSV/JSON nach `export/`, nutzt `rate()` aus `src/engine.js`).
- **Seeds** `data/seed/*-daily.json` (eingecheckt): lange Kurshistorie, einmalig per `npm run daily:seed`. Gold = Yahoo `GC=F`, erst ab 29.08.2000 verfügbar.
- **Ampel-Konfiguration** `src/ampel/aktien.js` (Indikatoren, Schwellen, Gewichte, `SCORE`), Texte in `src/ampel/aktien.guide.js`, Berechnung in `src/engine.js`.
- **Overlays** `src/overlays/*.overlay.js` werden per `import.meta.glob` automatisch registriert und erscheinen im Signal-Chart **und** in der Anleitung. Vertrag siehe Kommentar in `src/overlays/index.js`: `needs` (Reihen in data-daily.json), `refs` (optional, z. B. `['GOLD']` = nur bei Gold), `explain`/`sources` (Anleitung), `params`, `compute()` → markers/spans/panel/table.
- **Hilfen** `src/chart/utils.js`: `forward`, `idxAt`, `known` (Veröffentlichungsverzug), `change`, `regimeTable` (Kurs je Indikator-Regime nach 3/12 Monaten).

## Regeln, die sich bewährt haben

- **Kein Blick in die Zukunft:** Monats-/Wochenreihen mit ihrem Veröffentlichungsverzug verschieben (`known(series, LAG)`), Marker am Tag der Bekanntgabe.
- Tabellen rechnen über die gesamte Historie, nicht nur über den Chart-Ausschnitt; überlappende Fenster offen als „Hinweise, keine Statistik“ benennen.
- Neue Datenquellen vor dem Einbau mit einem Testabruf prüfen und robots.txt respektieren. Bekannt: CME-Webseite blockt Skripte (nicht umgehen), CME-SPAN-FTP endet 09/2025, Google News verbietet Abrufe, Webull-Margin-Seite und investingLive-RSS sind erlaubt.
- Globale M2 gibt es bei FRED nicht mehr (China bis 2019, OECD bis 2023); Ersatz ist `CB_GLOBAL` (Fed + EZB + BoJ).
- Fehler beim Abruf einzelner Quellen nur als Warnung behandeln, der Rest der Daten muss trotzdem entstehen.

## Arbeitsweise

- Vor größeren Umbauten erst eine Strategie vorlegen und Freigabe abwarten.
- Prüfen im Browser: `.claude/launch.json` (Konfiguration `dev`, Port 5173). Nach `npm run fetch` die Seite per `location.reload()` neu laden, sonst bleibt die alte Datendatei aktiv. Overlays in Tests nacheinander einschalten (Klicks in einer Schleife überschreiben sich).
- Commits nur auf Anweisung; Nachrichten auf Deutsch mit `feat:`/`fix:`/`docs:`/`chore:`, Betreffzeile plus begründender Text. Auf Wunsch in mehrere thematische Commits teilen.
- README (`README.md`) bei neuen Daten oder Funktionen mitpflegen; die Anleitung aktualisiert sich für Overlays selbst.
