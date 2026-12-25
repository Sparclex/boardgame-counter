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
- [x] M14 Texte in App und Dokumenten gekürzt
- [x] M15 Skull King: Frage nach der höchsten Karte (13 oder 14), änderbar in den Einstellungen
- [x] M16 Startseite ohne Spiele zeigt direkt die Spielauswahl
- [x] M17 UI-Bausteine auf shadcn/ui mit Base UI umgestellt, Spielauswahl nur mit Bildern
- [x] M18 Umstellung auf Vite+: Build, Tests, Lint und Format aus einem Paket
- [x] M19 Wizard, wahlweise mit den Sonderkarten der Jubiläumseditionen; Ansagen, Spielstart und Tafel teilen sich Skull King und Wizard
- [x] M20 Wizard: Wolke direkt beim Spieler wählen, Bombe nicht mehr erfassen
- [x] M21 «Aktualisieren» zeigt einen Ladezustand und lädt auch neu, wenn die Seite noch keinen Service Worker hat oder ein anderes Fenster schon aktualisiert hat
- [x] M22 Sentry meldet Fehler der veröffentlichten App, ohne Spielernamen und auch nach einem Spiel ohne Netz
- [x] M23 Leere Seite und blockiertes «Runde speichern» behoben, wenn die Datenbank nicht antwortet; Ursache auf dem Telefon noch über Sentry zu bestätigen
- [x] M24 Spielauswahl mit Suche, Galerie und Liste; Verlauf nach Spiel und Spieler filterbar; Spieleinstellungen als Untermenü; Skull King beginnt bei 0
- [x] M25 Version 0.2.0: Namen in der Galerie, «Sieger» statt «Zuerst» bei Tichu, frei benanntes Spiel, Spielerverwaltung, Statistik, Versionsnummer in den Einstellungen und `CHANGELOG.md`

**Nächste Aufgabe:** App auf einem iPhone und einem Android-Gerät von Hand prüfen (Release-Checkliste in [README.md](README.md)). Die App liegt unter https://sparclex.github.io/boardgame-counter/. Weitere Pushes und Deployments brauchen eine Freigabe.

## Testnachweis

25.12.2026, Node 26.15, alle Prüfungen mit dem Stand von M25, ohne aktives Sentry. Die Einrichtung über `.agents/setup` nach gelöschtem `node_modules` und gelöschten Browsern wurde mit M10 geprüft.

| Prüfung | Ergebnis |
| --- | --- |
| Format, Lint, Typen, Build | ohne Fehler |
| Unit-Tests | 146 von 146 bestanden |
| E2E gegen den Release-Build mit Netlify-Headern | 74 von 74 bestanden (Chromium und WebKit); zwei davon erst nach einer Anpassung ihrer Auswahl, einzeln wiederholt |
| Gegenprobe durch `tests/simulator.ts` | 3600 Skull-King-Partien (Karten bis 14 zu 2 bis 8, Karten bis 13 zu 2 bis 6), 2400 Wizard-Partien (zu 3 bis 6, mit und ohne Sonderkarten) und 20 000 Tichu-Runden ohne Abweichung; zusätzlich 6 Partien über die Oberfläche |
| Absichtlich eingebaute Fehler | 33 von den Unit-Tests (davon 12 für M25), 13 von den E2E-Tests erkannt |

Die E2E-Tests laufen in Desktop-Engines mit emulierten Telefonen. Echte Geräte sind nicht geprüft.

## Offene Punkte

- Die Titelbilder (`src/games/*/cover.webp`) stammen aus einem [Produktbild von Abacusspiele](https://abacusspiele.de/produkt/tichu) (Drachenkarte), dem [Schachtelbild von Schmidt Spiele](https://boardgamebliss.com/products/skull-king) und dem [Schachtelbild von Amigo](https://www.amigo-spiele.de/spiel/wizard). Die Motive sind urheberrechtlich geschützt; die Erlaubnis der Verlage ist noch zu klären.
- Das Skull-King-Regelheft nennt keine Kartenzahl für Zusatzrunden; der Tisch gibt sie ein ([docs/RULES.md](docs/RULES.md)).
- `npm audit` meldet 4 moderate Schwachstellen (`minimatch` über `workbox-build`). Sie betreffen den Build, nicht die ausgelieferte App.
- Das JavaScript-Bündel misst mit Sentry rund 755 kB (245 kB gzip). Vite warnt ab 500 kB.

## Kostenprotokoll

| Datum | Arbeit | Kosten |
| --- | --- | --- |
| 24.12.2026 | M1 bis M8 | über ein Abonnement, Tokenzahlen nicht abrufbar |
| 24.12.2026 | M9 bis M20 | über ein Abonnement, Tokenzahlen nicht abrufbar |
