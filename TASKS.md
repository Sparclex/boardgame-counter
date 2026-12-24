# Aufgaben und Stand

Nach jedem Schritt nachführen. Akzeptanzkriterien: [PRD.md](PRD.md).

- [x] M1 Repository geprüft, Regeln im Original gelesen, Dokumente angelegt
- [x] M2 Session-Modell, GameDefinition, Registry, Regelversionen
- [x] M3 Tichu
- [x] M4 Skull King
- [x] M5 Dexie, Migrationen, Backup
- [x] M6 Oberfläche
- [x] M7 PWA, Netlify-Konfiguration, E2E, Accessibility, Screenshots
- [x] M8 Gesamtprüfung, README, Release-Checkliste
- [x] M9 Startseite neu, eigene Spielauswahl, Backup in den Einstellungen
- [x] M10 Prüfwerkzeug: Netlify-Server, Simulator, Orb-Setup, Beispieldaten
- [x] M11 Titelbilder der Spiele statt Icons
- [x] M12 Tichu: laufende Runde immer auf der Punktetafel, frühere Runden antippen zum Korrigieren
- [x] M13 Öffentliches GitHub-Repository und Veröffentlichung auf GitHub Pages

**Nächste Aufgabe:** App auf einem iPhone und einem Android-Gerät von Hand prüfen (Release-Checkliste in [README.md](README.md)). Die App liegt unter https://sparclex.github.io/boardgame-counter/. Weitere Pushes und Deployments brauchen eine Freigabe.

## Testnachweis

24.12.2026, Node 26.15, `npm run verify` mit dem Stand von M12. Die Einrichtung über `.agents/setup` nach gelöschtem `node_modules` und gelöschten Browsern wurde mit M10 geprüft.

| Prüfung | Ergebnis |
| --- | --- |
| Typecheck, Lint, Build | ohne Fehler |
| Unit-Tests | 84 von 84 bestanden |
| E2E gegen den Release-Build mit Netlify-Headern | 40 von 40 bestanden (Chromium und WebKit) |
| Gegenprobe durch `tests/simulator.ts` | 2100 Skull-King-Partien (2 bis 8 Spieler) und 20 000 Tichu-Runden ohne Abweichung; zusätzlich 4 Partien über die Oberfläche |
| Absichtlich eingebaute Fehler | 8 von den Unit-Tests, 11 von den E2E-Tests erkannt |

Dabei gefunden und behoben:

- Ein Export über 5 MB (ab rund 180 Partien zu acht) liess sich nicht mehr importieren. Grenze jetzt 50 MB, Datei rund dreimal kleiner.
- Ein zweites Tab konnte eine eben eingetragene Runde überschreiben.
- Ein Doppeltipp startete zwei Spiele oder machte zwei Schritte rückgängig.
- Speicherfehler erschienen doppelt.

Die E2E-Tests laufen in Desktop-Engines mit emulierten Telefonen. Echte Geräte sind nicht geprüft; dafür gibt es das Portal `release`.

## Offene Punkte

- Die Titelbilder (`src/games/*/cover.webp`) sind Ausschnitte der Schachtelbilder von [Fata Morgana](https://fatamorgana.ch/fatamorgana/tichu) und [Grandpa Beck's Games](https://www.grandpabecksgames.com/products/skull-king%C2%AE). Sie sind urheberrechtlich geschützt; die Erlaubnis der Verlage ist noch zu klären.
- Das Skull-King-Regelheft nennt keine Kartenzahl für Zusatzrunden; der Tisch gibt sie ein ([docs/RULES.md](docs/RULES.md)).
- `npm audit` meldet 4 moderate Schwachstellen (`minimatch` über `workbox-build`). Sie betreffen nur den Build mit eigenen Dateimustern, nicht die ausgelieferte App. npm bietet als Behebung nur eine ältere Hauptversion von `vite-plugin-pwa` an.
- Das JavaScript-Bündel misst rund 556 kB (174 kB gzip). Vite warnt ab 500 kB; nach dem ersten Laden kommt es aus dem Cache.

## Kostenprotokoll

| Datum | Arbeit | Kosten |
| --- | --- | --- |
| 24.12.2026 | M1 bis M8 | Amp-Guthaben vorher und nachher gleich. Das Modell lief über ein Abonnement; Tokenzahlen dazu liefert die Abfrage nicht. |
| 24.12.2026 | M9 bis M13 | nicht messbar, siehe oben |

Ein Kostenlimit war nicht vorgegeben.
