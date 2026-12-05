# Crash-Ampel

Frühwarn-Ampel aus NFCI, St.-Louis-Stressindex, Erstanträgen Arbeitslosenhilfe, HY-Spread, VIX und VIX-Dauerstress, dem Ø VIX über 3 Monate (Zinskurve, Rezessionswahrscheinlichkeit, Nachrichten-Unsicherheit und VIX-Zeitstruktur werden nur informativ angezeigt; bei stark erhöhter Nachrichten-Unsicherheit erscheint der Hinweis „Bedrohungslage erhöht“). Backtest gegen S&P 500 und NASDAQ 100.

    npm install
    npm run fetch   # lädt FRED- und Yahoo-Daten nach public/data-aktien.json und public/data-daily.json
    npm run dev

Veröffentlichung: Repo auf GitHub pushen, unter Settings > Pages die Quelle "GitHub Actions" wählen. Der Workflow holt täglich frische Daten und deployt.
Schwellen und Gewichte stehen in `src/ampel/aktien.js`.

---

# Schritt-für-Schritt-Anleitung

## Voraussetzungen

- **Node.js 20 oder neuer** (prüfen mit `node -v`)
- **Git** (prüfen mit `git --version`)
- Ein **GitHub-Account** (nur für die Veröffentlichung nötig)
- Internetzugang (für FRED und Yahoo Finance)

## Teil A: Lokal starten

1. **ZIP entpacken** und im Terminal in den Ordner `crash-ampel` wechseln:

       cd crash-ampel

   Im Ordner sollten `package.json`, `index.html`, `src/`, `scripts/` und `.github/` liegen.

2. **Abhängigkeiten installieren:**

       npm install

3. **Daten laden:**

       npm run fetch

   Erwartete Ausgabe (Reihenfolge und Zahlen können abweichen):

       FRED NFCI 2700
       FRED T10Y3M 2200
       ...
       Yahoo SPX 3300
       Yahoo NDX 2000

   Danach existieren die Dateien `public/data-aktien.json` (Ampel) und `public/data-daily.json` (Signal-Seite, siehe [Tagesdaten](#tagesdaten-signal-seite)). Jede Datei wird nur geschrieben, wenn ihr eigener Abruf geklappt hat; scheitert einer, wird der andere trotzdem gespeichert.

4. **App starten:**

       npm run dev

   Die Adresse steht im Terminal (meist http://localhost:5173). Dort siehst du die Gesamt-Ampel, die Indikator-Karten und den Backtest.

5. **Daten aktualisieren:** `npm run fetch` erneut ausführen und die Seite neu laden. Der NFCI erscheint nur wöchentlich, es ändert sich also nicht täglich etwas.

## Teil B: Auf GitHub Pages veröffentlichen

Der Workflow `.github/workflows/update.yml` holt die Daten selbst, baut die App und veröffentlicht sie. `public/data-aktien.json` wird deshalb **nicht** eingecheckt (steht in `.gitignore`).

1. **Neues Repository** auf github.com anlegen (leer, ohne README).
2. **Projekt hochladen** (Platzhalter ersetzen):

       git init
       git add .
       git commit -m "Crash-Ampel MVP"
       git branch -M main
       git remote add origin https://github.com/DEIN-NAME/DEIN-REPO.git
       git push -u origin main

3. **Pages aktivieren:** Im Repo auf *Settings → Pages*, bei *Source* **GitHub Actions** wählen.
4. **Workflow starten:** Im Repo auf den Reiter *Actions*, links *Daten aktualisieren und veröffentlichen* wählen, rechts *Run workflow*. (Beim ersten Push läuft er meist schon von selbst.)
5. **Ergebnis prüfen:** Wenn der Lauf grün ist, steht die Adresse im Schritt *deploy*, normalerweise `https://DEIN-NAME.github.io/DEIN-REPO/`.
6. Ab jetzt aktualisiert sich die Seite **werktäglich** automatisch (Cron in der Workflow-Datei).

Hinweis: Bei privaten Repos braucht GitHub Pages einen bezahlten Plan (z. B. GitHub Pro). Die veröffentlichte Seite ist dann trotzdem öffentlich erreichbar.

## Teil C: Anpassen

Alles Wichtige steht in `src/ampel/aktien.js`:

- `t: [gelb, rot]` sind die Schwellen je Indikator
- `dir` gibt die Richtung an (1 = höher ist schlechter, -1 = niedriger ist schlechter)
- `w` ist das Gewicht (Summe muss nicht 1 sein, es wird normiert)
- Gesamtfarbe: Score unter 0,5 grün, bis 1,2 gelb, darüber rot (`SCORE` in `src/ampel/aktien.js`, berechnet in `evaluate`)
- Bestätigung: `SCORE.confirm` (Standard 2) – die Ampel zeigt die schlechteste Farbe der letzten 2 Wochen. Verschlechterung wirkt sofort, Entwarnung erst nach 2 Wochen in Folge (Funktion `rate`). Das verhindert einzelne Grün-Wochen mitten in Gelb-Phasen, etwa wenn nur der VIX knapp unter 20 fällt. `1` schaltet die Regel ab.
- `lag` je Indikator: Veröffentlichungsverzug in Tagen. Ein Wert zählt im Backtest erst ab seinem Erscheinungstag (NFCI 5, St. Louis 6, Erstanträge 5).
- Backtest-Fenster: Parameter `H` (Standard 26 Wochen) in `backtest`

Nach Änderungen im Dev-Modus (`npm run dev`) aktualisiert sich die Seite sofort.

## Tagesdaten (Signal-Seite)

Die Signal-Seite zeigt S&P 500, NASDAQ 100 und Gold als Tageskurse (Eröffnung, Hoch, Tief, Schluss) mit einblendbaren Overlays wie VIX-Spitzen, Zinsinversion, Rezessionen, Leitzins und Inflation. Die Overlays werden über „+ Indikatoren“ aus einem nach Gruppen geordneten, durchsuchbaren Katalog gewählt; gewählte erscheinen als Chips, die per Klick ein- und ausgeblendet werden, mit Einstellungen (⚙) und Entfernen aus der Leiste (✕). Sie liest `public/data-daily.json`, das `scripts/daily.mjs` erzeugt, und zusätzlich die Wochenreihen der Ampel aus `public/data-aktien.json`.

**Prinzip: Seed plus Nachladen.** Die lange Kurshistorie (S&P 500 ab 1970, NASDAQ 100 ab 1985, Gold-Future `GC=F` ab August 2000, früher liefert Yahoo nichts) wird nur einmal geladen und als Seed im Repository abgelegt:

- `data/seed/spx-daily.json`
- `data/seed/ndx-daily.json`
- `data/seed/gold-daily.json`

Fehlt ein Seed, wird dieser Kurs übersprungen (Warnung im Terminal); die übrigen werden trotzdem geschrieben. Gold gibt es nur auf der Signal-Seite, die Ampel und ihr Backtest bleiben bei S&P 500 und NASDAQ 100.

Bei jedem `npm run fetch` lädt das Skript dann nur die Tage seit dem letzten Seed-Tag (plus 14 Tage Überlappung zur Korrektur vorläufiger Werte) und mischt sie ein. Die FRED-Reihen (VIX, Zinsabstand, Rezessionen, Verbraucherpreise, Leitzins) sind klein und werden jedes Mal komplett geholt.

**Seed erstellen oder erneuern:**

    npm run daily:seed                  # legt fehlende Seeds an, vorhandene bleiben unverändert
    node scripts/daily.mjs --seed --force   # überschreibt vorhandene Seeds

Danach die Seeds prüfen und einchecken (`git add data/seed && git commit`), denn der GitHub-Workflow arbeitet nur mit den eingecheckten Seeds. Ein Erneuern ist nur nötig, wenn die Historie fehlerhaft ist oder Yahoo rückwirkend Kurse geändert hat.

**Schutzmechanismen:**

- Ein Balken des laufenden Handelstags wird verworfen, solange die Börse in New York noch nicht seit 16:30 Uhr geschlossen ist.
- Weicht ein Schlusskurs im Überlappungsfenster um mehr als 1 % vom Seed ab, werden die neuen Daten nicht übernommen. Die Seite nutzt dann nur den Seed und zeigt den Hinweis „Tagesdaten nur bis …“; im Terminal erscheint `WARNUNG … nur Seed … verwendet`.
- Hoch/Tief werden bei Bedarf so korrigiert, dass sie Eröffnung und Schluss einschließen. Lücken über 10 Tage und Tagesbewegungen über 12 % werden als Hinweis gemeldet.

**COMEX-Margins (nur bei Gold):** Das Overlay „COMEX-Margins“ markiert Erhöhungen (▲) und Senkungen (▼) der CME-Sicherheitsleistung für den Gold-Future am Tag der Bekanntgabe. Ein Ring zeigt eine Erhöhungsserie (Standard: mindestens 2 Erhöhungen in 30 Handelstagen). Die Daten stehen in `data/comex/gc-margins.json` und werden **von Hand gepflegt**. Die Datei umfasst nur ausgewählte Episoden (2008, 2011, 2013, 2020, 2026) mit Quelle und Sicherheitsgrad je Eintrag. Neue Änderungen erkennt `scripts/margins.mjs` bei jedem `npm run fetch` automatisch:

- **Webull** (Futures-Margin-Seite) liefert die aktuelle Maintenance-Margin des Gold-Futures in Dollar. Geteilt durch den Kontraktwert (Schlusskurs des Kontrakts bei Yahoo × 100 Unzen) ergibt sich der CME-Prozentsatz, gerundet auf 0,5 Prozentpunkte. Weicht er vom letzten Stand in der Liste ab, wird ein Eintrag mit `"sure": "auto"` angehängt.
- **investingLive-Newsfeed** (RSS): Eine passende Meldung („CME raises margins … gold“) liefert den Tag der Bekanntgabe und einen Beleg-Link. Ohne Meldung gilt der Tag der Erkennung.
- Der GitHub-Workflow committet die ergänzte Liste zurück ins Repository (deshalb `contents: write`). Fällt eine Quelle aus, bleibt die Liste unverändert, es erscheint nur eine Warnung. `MARGIN_AUTO=0` schaltet die Erkennung ab.

Grenzen: Die Erkennung funktioniert erst seit der CME-Umstellung auf Prozentsätze (13.01.2026), und sie erkennt eine Änderung erst nach Gültigkeit (meist am Folgetag). Ändert Webull seinen Seitenaufbau, bricht sie mit einer Warnung ab. Die CME-Webseite selbst blockt Skripte, ihre öffentlichen SPAN-Dateien (`ftp.cmegroup.com/span/archive`) enden im September 2025. Von Hand kannst du jederzeit Einträge in `events` ergänzen oder automatisch erkannte korrigieren. Overlays lassen sich generell mit `refs: ['GOLD']` auf bestimmte Kurse beschränken (siehe `src/overlays/index.js`).

**Ampel-Indikatoren (für alle Kurse):** Acht Overlays zeigen die Reihen der Crash-Ampel als Chart: NFCI, St. Louis Stressindex und High-Yield-Spread (Gruppe „Finanzbedingungen“), VIX-Dauerstress, VIX-Inversion (VIX / VIX3M) und Nachrichtenlage (EPU) (Gruppe „Markt“) sowie Erstanträge und Rezessionswahrscheinlichkeit (Gruppe „Konjunktur“). Zinskurve und VIX gab es schon als eigene Overlays. Es werden keine zusätzlichen Daten geladen: Die Werte kommen fertig berechnet aus `data-aktien.json`, Veröffentlichungsverzug, Schwellen und Farbregeln (einschließlich der Anstiegsregel beim NFCI) aus `src/ampel/aktien.js`, die Farben stimmen also Woche für Woche mit der Ampel überein. Jedes Overlay zeigt die Reihe mit Gelb- und Rot-Linie, schattiert Rot-Phasen (Gelb-Phasen optional), markiert den Beginn jeder Rot-Phase und hat eine Regime-Tabelle (Kurs nach 3 und 12 Monaten je Farbe). Die Schwellen lassen sich im Chart verändern, die Ampel selbst bleibt davon unberührt. Bei den Erstanträgen ist die Achse auf 100 % begrenzt (einstellbar, 0 = automatisch): Corona 2020 erreichte +2.455 %, sonst lag die Reihe nie über 72 %. Werte darüber werden am oberen Rand abgeschnitten und mit ▲ und Höchstwert markiert; Info-Leiste, Farben und Tabelle nutzen weiter die echten Werte. Gebaut werden sie mit `ampelOverlay()` aus `src/overlays/ampel-indicator.js`.

**Liquidität (für alle Kurse):** Drei Overlays in der Gruppe „Liquidität“ und der Realzins (Gruppe „Zinsen & Inflation“), alle aus FRED:

- **Geldmenge M2 (USA)** (`M2SL`): Wachstum zum Vorjahr oder Niveau, Schrumpfphasen schattiert.
- **Fed-Nettoliquidität**: Fed-Bilanz (`WALCL`) − Konto des Finanzministeriums (`WTREGEN`) − Reverse Repo (`RRPONTSYD`), wöchentlich.
- **Notenbank-Bilanzen (Fed, EZB, BoJ)**: Summe in Dollar (`WALCL`, `ECBASSETSW`, `JPNASSETS`, umgerechnet mit `DEXUSEU` und `DEXJPUS`). Das ist die frei verfügbare Annäherung an „globale Liquidität“; die globalen M2-Reihen bei FRED wurden 2019 bzw. 2023 eingestellt.
- **Realzins 10 J. (TIPS)** (`DFII10`): kein Liquiditätsmaß, aber der wichtigste Gegenspieler von Gold.

`daily.mjs` berechnet Nettoliquidität und Bilanzsumme vorab (Reihen `NETLIQ`, `CB_GLOBAL`). Jedes Overlay zeigt eine Regime-Tabelle: An jedem Monatsende wird der gewählte Kurs nach dem damals bekannten Indikatorwert eingeordnet (Veröffentlichungsverzug berücksichtigt), danach folgt die Rendite nach 3 und 12 Monaten. Die 12-Monats-Fenster überlappen, die Ergebnisse sind Hinweise, keine Statistik.

**Einstellungen** stehen oben in `scripts/daily.mjs`: `INDEX` (Symbole und Startdaten), `DAILY_SERIES` (FRED-Reihen), `OVERLAP_DAYS` und `MAX_DIFF`. Mit der Umgebungsvariable `DAILY_SEED_DIR` lässt sich ein anderer Seed-Ordner verwenden.

## Score-Export

Die wöchentliche Score-Reihe der Ampel lässt sich als Datei exportieren, etwa um eigene Handelsregeln zu testen:

    npm run export:score

Das Skript `scripts/export-score.mjs` liest `public/data-aktien.json` (vorher `npm run fetch`) und rechnet jede Woche mit derselben Konfiguration und Engine wie die Seite, also mit Bestätigungsregel, Veröffentlichungsverzug und Sicherheitsregel. Ergebnis: `export/ampel-score.csv` (Komma als Trennzeichen, Dezimalpunkt, UTF-8). Der Ordner `export/` ist nicht im Repo.

Optionen nach `--`, z. B. `npm run export:score -- --json --confirm 1`:

| Option | Wirkung |
|---|---|
| `--json` | JSON statt CSV (`export/ampel-score.json`) mit `meta` (Schwellen, Gewichte, Verzug je Indikator) und `rows` |
| `--excel` | CSV für deutsches Excel: Semikolon, Dezimalkomma, Kennung für Umlaute |
| `--confirm N` | andere Bestätigungsregel (1 = aus), ohne die Konfiguration zu ändern |
| `--info` | zusätzlich die Info-Indikatoren (Zinskurve, EPU, VIX-Zeitstruktur …) |
| `--out <pfad>` | anderer Zielort |

Spalten, eine Zeile je Wochenschluss ab 1990:

| Spalte | Inhalt |
|---|---|
| `date` | Wochenschluss |
| `spx`, `ndx` | Schlusskurse S&P 500 und NASDAQ 100 (ohne Dividenden) |
| `score` | gewichteter Score dieser Woche (0 bis 2) |
| `color_raw` | Farbe allein dieser Woche: 0 = Grün, 1 = Gelb, 2 = Rot |
| `color` | Farbe mit Bestätigungsregel, so wie die Ampel sie zeigt |
| `pending` | 1 = Entwarnung steht aus |
| `weight` | Summe der Gewichte der vorhandenen Score-Indikatoren (fehlende Reihen sind herausgerechnet) |
| `lv_<ID>` | Farbe je Indikator, leer wenn die Reihe fehlt |
| `v_<ID>` | Wert je Indikator, so wie er am Datum bekannt war |

Künftige Renditen stehen bewusst nicht in der Datei, damit eine Strategie nicht versehentlich in die Zukunft schaut: Das Signal einer Zeile gilt frühestens ab der Folgewoche. NFCI-Werte werden nachträglich revidiert, die Reihe ist im Rückblick also etwas zu gut.

## Fehlersuche

| Problem | Ursache / Lösung |
|---|---|
| Seite zeigt „Noch keine Daten" | `npm run fetch` ist noch nicht gelaufen oder fehlgeschlagen. Erneut ausführen. |
| Seite zeigt „Daten veraltet oder unvollständig" | Zu wenige Reihen geladen oder die Daten sind alt. `npm run fetch` wiederholen. |
| `fetch` bricht mit `403`/`429` bei Yahoo ab | Yahoo blockt zu viele Anfragen oder die Schnittstelle hat sich geändert. Einige Minuten warten und erneut versuchen, ggf. VPN ausschalten. |
| `fetch` bricht bei FRED ab | Kurzzeitiger Ausfall oder Netzwerk-/Firmenproxy. Später erneut versuchen, die URL `https://fred.stlouisfed.org/graph/fredgraph.csv?id=NFCI` testweise im Browser öffnen. |
| Signal-Seite zeigt „Noch keine Tagesdaten" | `public/data-daily.json` fehlt. `npm run fetch` ausführen; meldet es `Seed fehlt`, vorher einmalig `npm run daily:seed`. |
| `fetch` meldet `WARNUNG … nur Seed … verwendet` | Yahoo war nicht erreichbar oder wich im Überlappungsfenster mehr als 1 % vom Seed ab. Später erneut versuchen; bleibt die Abweichung, Seed mit `node scripts/daily.mjs --seed --force` erneuern. |
| `npm install` meldet Versionsfehler | Node.js ist zu alt. Auf Version 20 oder neuer aktualisieren. |
| Workflow-Lauf ist rot | Im Reiter *Actions* den roten Schritt öffnen. Meist ist es der Daten-Abruf (dann Workflow erneut starten) oder Pages ist noch nicht auf „GitHub Actions" gestellt. |
| Veröffentlichte Seite bleibt weiß | In den Browser-Entwicklertools (F12) die Konsole prüfen. Die App nutzt relative Pfade (`base: './'`), das sollte auch unter `/DEIN-REPO/` funktionieren. |
| Backtest zeigt für eine Farbe „keine Daten" | Kein Zeitraum erreichte diese Farbe mit den aktuellen Schwellen. Schwellen in `src/ampel/aktien.js` anpassen. |

## Hinweis zu den Daten

- FRED liefert den High-Yield-Spread nur noch für wenige Jahre. In älteren Backtest-Phasen fehlt er und wird herausgerechnet.
- Die Kursdaten stammen von einer inoffiziellen Yahoo-Schnittstelle und enthalten keine Dividenden.
- Der NFCI wird nachträglich revidiert. Der Backtest ist dadurch im Rückblick etwas zu optimistisch.
