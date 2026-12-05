# Offene Punkte

Stand: 05.12.2026

## Zu prüfen

- **Margin-Erkennung in GitHub Actions:** Nach dem nächsten Push im Workflow-Protokoll (Schritt `npm run fetch`) nachsehen, ob „COMEX Gold-Margin laut Webull: … % vom Kontraktwert“ erscheint oder eine Warnung. Manche Seiten blocken Rechenzentrums-IPs.
- Webull-Seitenaufbau kann sich ändern (`parseWebull` in `scripts/margins.mjs`).

## Ideen und nächste Schritte

- **Gold-Historie vor 2000:** Monatswerte ab etwa 1950 aus einer freien Quelle ergänzen (FRED hat die London-Preise 2022 entfernt). Wichtig als Testfall der Geldmengen-These (1970er). Tageskerzen gehen damit nicht, nur Überblick und Regime-Tabellen.
- **Liquiditäts-These weiter untersuchen:**
  - Erste Ergebnisse für Gold (2000–2026) widersprechen der einfachen These: nach schrumpfendem M2 bzw. schrumpfenden Notenbank-Bilanzen stieg Gold im Schnitt am stärksten (vor allem Episode 2023), nach steigenden Realzinsen besser als nach fallenden.
  - Regime-Tabellen für S&P 500 und NASDAQ 100 auswerten.
  - Niveau statt Veränderung: Gold / M2 bzw. Kurs / Notenbank-Bilanzen auf lange Sicht.
  - Wirkung mit Zeitverzug (z. B. M2-Wachstum vor 6–12 Monaten).
  - Eigene globale M2 aus EZB-Daten (ECB Data Portal) und weiteren Notenbanken.
- **Noch nicht umgesetzte Indikatoren:** Liste in `src/ampel/aktien.guide.js` (`more`), u. a. ANFCI, NFCI-Teilindizes, 10J−2J, Baa-Spread, SLOOS, Sahm-Regel, Baugenehmigungen, CAPE.
- Dollar-Index (`DTWEXBGS`) als eigenes Thema für Gold.
