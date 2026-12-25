# Board Game Counter – Factsheet v1.0
Stand: 17.12.2026 | Status: verbindliche MVP-Spezifikation

## Produkt
Mobile-first, installierbare, vollständig offline nutzbare Board-Game-Punktezähler-PWA. MVP unterstützt **Tichu** und **Skull King**; **Wizard** kam am 24.12.2026 dazu, ein frei benanntes Spiel, Spielerverwaltung und Statistik am 25.12.2026. Weitere Spiele später als separate, intern registrierte Spielmodule. Kein Backend, keine Accounts, keine Cloud-Synchronisation, keine Store-Veröffentlichung im MVP.

## Technologiestack
React + TypeScript + Vite+ (Vite 8, Vitest, Oxlint, Oxfmt); Tailwind CSS und Komponenten von shadcn/ui auf Base UI; Dexie/IndexedDB; Zod; Playwright; vite-plugin-pwa/Workbox; Git/GitHub; statisches Netlify-Hosting (`npm run build`, `dist`); Sentry für Fehlermeldungen (seit 25.12.2026). Optional später Capacitor. Hermes Agent + DeepSeek V4.1 Flash als Entwicklungsworkflow.

## Architekturentscheidung
**Modularer Monolith, keine externe Plugin-Plattform.** Gemeinsamer Core für Spielkatalog, Sessions, Spieler, Persistenz, Backup, Navigation und UI; pro Spiel ein eigenständiges Modul für Regeln, Konfiguration, Eingabemaske, Validierung, Wertung und Spielende.

Ordner:
- `src/core/`: GameDefinition-Contract, GameRegistry, Session-IDs, Persistenzschnittstelle, Shared UI-Modelle.
- `src/games/tichu/`: Tichu-Scoring, Schema, Setup, RoundEntry, Scoreboard, Tests.
- `src/games/skull-king/`: Skull-King-Scoring, Schema, Setup, RoundEntry, Scoreboard, Tests.
- `src/games/wizard/`: Wizard-Scoring, Schema, Setup, RoundEntry, Scoreboard, Tests.
- `src/games/custom/`: frei benanntes Spiel ohne eigene Regeln.
- `src/features/`: Katalog, Statistik, Spielerverwaltung, Sessions, Verlauf, Backup/Import/Export.
- `src/data/`: Dexie, Schema-Migrationen, atomare Transaktionen.
- `src/components/ui/`: Design-System.
- `tests/e2e/`: reale Nutzerabläufe.

`GameDefinition<Config,Round>` bietet mindestens `id`, `name`, `rulesVersion`, `configSchema`, `roundSchema`, `createInitialConfig`, `validateRound`, `scoreRound`, `calculateTotals`, `getGameStatus` und zugehörige React-Screens. Kein `any`-basiertes unvalidiertes Payload; in der Speicherung kann das spielspezifische Payload `unknown` sein und wird anhand `gameId` und `rulesVersion` validiert. Registrierung explizit in einer Map; kein Runtime-Code-Loading.

Session: `id`, `gameId`, `rulesVersion`, `schemaVersion`, `createdAt`, `updatedAt`, `status`, `players`, `config`, `rounds`. Teamzuordnung nur in Tichu-Konfiguration; Skull King wertet pro Spieler. Kumulierte Punkte werden aus Runden abgeleitet. Rundenkorrekturen lösen vollständige Neuberechnung aus. Spielregel-Version pro Session fixieren, damit Updates alte Resultate nicht stillschweigend verändern.

## Gemeinsame MVP-Funktionen
- Spielauswahl (Tichu, Skull King, Wizard oder ein anderes Spiel) mit Suche, als Galerie oder Liste; neue Session, Session fortsetzen, abgeschlossene Sessions und Verlauf, filterbar nach Spiel und Spieler.
- Spielername und Spieleinstellungen; spielabhängige Eingabemasken und Punktetafeln.
- Runde hinzufügen, ändern, letzte Änderung rückgängig, Spiel beenden, Löschung bestätigen.
- Spielerverwaltung in den Einstellungen: hinzufügen, umbenennen, zusammenführen, entfernen; bekannte Namen beim Spielstart antippen. Personen sind über alle Spiele am Namen erkennbar.
- Statistik beendeter Spiele: Siege, Serien, Rekorde und Trefferquote der Ansagen.
- Version der App in den Einstellungen; Versionen nach SemVer mit `CHANGELOG.md`.
- Offline-first, lokale Speicherung nach jeder Aktion, sichtbare Fehlerbehandlung.
- **Pflicht: versionierter JSON-Export/Import sämtlicher Spiele, Spieler, Konfigurationen, Runden und Regelversionen.** Zod-Validierung, Dateigrössenlimit, Importvorschau, atomarer Import, Zusammenführen ohne stilles Überschreiben, optional explizit bestätigtes Ersetzen, Test auf Export/Import-Roundtrip. Unbekannte Spiel-IDs oder Regelversionen nicht stillschweigend verwerfen; sicheren Fehler oder lesbare Archivansicht vorsehen.
- PWA-Manifest, Icons, Offline-Service-Worker, sichere Update-Aktivierung.

## Tichu (Viererspiel, Fata Morgana)
- Genau 4 Spieler in 2 Teams, je 2 Spieler; Zielwert standardmässig 1000, optional konfigurierbar.
- Normale Kartenpunkte: 5er +5, 10er +10, Könige +10, Drache +25, Phönix -25; zusammen 100. Team A kann -25 bis 125 Kartenpunkte haben, Team B = 100 - Team A.
- Kleines Tichu ±100, grosses Tichu ±200 je ansagendem Spieler; erfolgreich nur wenn genau dieser Spieler zuerst ausging.
- Doppelsieg: Erste zwei Ausspieler im selben Team => 200:0 statt Kartenwertung; Ansageboni zusätzlich.
- Erfassung: normale Kartenpunkte oder Doppelsieg, Ansagen pro Spieler, erster ausgeschiedener Spieler, automatische Gesamtergebnisse.
- Bei gleichzeitiger Zielerreichung höhere Gesamtpunktzahl entscheidet; Gleichstand führt zur Fortsetzung.
- Tests: normale/negative Kartenpunkte, Ansagen beider Teams, Doppelsieg, Korrekturen, Gleichstand.
Quelle: https://fatamorgana.ch/media/pages/fatamorgana/tichu/english-rules/ee9126a1b5-1703236359/tichu_e.pdf

## Skull King (klassische Wertung, Karten bis 14 oder bis 13)
Die App fragt einmal, wie hoch die Karten gehen; die Wahl steht danach in den Einstellungen. Die folgenden Punkte gelten für Karten bis 14 (Grandpa Beck). Die Abweichungen bei Karten bis 13 (Schmidt) stehen in [docs/RULES.md](docs/RULES.md).
- 2–8 Spieler, Einzelwertung. 10 Runden; normalerweise 1 bis 10 Karten/Runde, bei 8 Spielern in Runde 9 und 10 nur 8 Karten pro Person laut Regeln.
- Pro Spieler und Runde: Stichansage `bid`, tatsächlich gewonnene Stiche `tricksWon`, optionale regelkonforme Bonusereignisse.
- Ansage > 0 und exakt erfüllt: 20 × Ansage plus zulässige Boni.
- Ansage > 0 und verfehlt: −10 × |Ansage − Stiche|; keine Boni.
- Ansage 0, tatsächlich 0: +10 × Kartenanzahl der Runde.
- Ansage 0, tatsächlich > 0: −10 × Kartenanzahl der Runde.
- Klassische Boni nur bei erfüllter Ansage: gefangene 14er in Gelb/Grün/Violett je +10, schwarze 14 +20; Meerjungfrau durch Pirat +20; Pirat durch Skull King +30; Skull King durch Meerjungfrau +40. Bonusereignisse müssen anhand der offiziellen Regelinterpretation erfasst werden; nicht aus blossen Stichzahlen ableitbar.
- Summe tatsächlich gewonnener Stiche aller Spieler muss der Rundenzahl entsprechen (bei klassischer Partie ohne Kraken); Eingabe entsprechend validieren. Für Bonus-Events keine nicht verifizierten Automatikannahmen.
- Nach Runde 10 gewinnt die höchste Gesamtpunktzahl; Gleichstände als Gleichstand darstellen, sofern Regeln keinen Tie-Break vorgeben.
- MVP **ohne** Rascal Scoring, Loot, Kraken, White Whale, Erweiterungskarten und optionale Piratenfähigkeiten. Diese Editionen/Varianten später explizit als getrennte Rulesets unterstützen; niemals klassische und andere Wertungen mischen.
- Tests: korrekte/verfehlte Ansage, Nullansage, Bonus nur bei Treffer, mehrere Spieler, 8-Spieler-Sonderfall, 10-Runden-Ende, negative Werte.
Primärquelle: https://www.grandpabecksgames.com/pages/skull-king
Regeltext zur überprüften klassischen Wertung: https://pointster.app/games/skull-king (19.11.2026)
Regeln für Karten bis 13 (Schmidt Spiele): https://www.schmidtspiele.de/files/Produkte/7/75024%20-%20Skull%20King/75024_Skull_King_DE_FR_IT_GB.pdf

## Wizard (Amigo)
Die App fragt einmal, ob mit den Sonderkarten der Jubiläumseditionen gespielt wird; die Wahl steht danach in den Einstellungen.
- 3–6 Spieler, Einzelwertung. 60 Karten: 20 Runden zu dritt, 15 zu viert, 12 zu fünft, 10 zu sechst; in Runde n je n Karten.
- Ansage exakt erfüllt: 20 + 10 × Stiche. Verfehlt: −10 × |Ansage − Stiche|.
- Mit Sonderkarten: Ein Stich mit Bombe gehört niemandem und wird nicht erfasst; die Wolke liegt bei höchstens einer Person und ändert die Ansage des Stichgewinners um +1 oder −1.
- Gleichstand an der Spitze: mehrere Gewinner.
- Ohne die Varianten des Regelhefts (Plus/minus Eins usw.).
Quellen und Einzelheiten: [docs/RULES.md](docs/RULES.md)

## Anderes Spiel
- 2–20 Spieler, Einzelwertung. Der Tisch gibt den Namen ein und ob die meisten oder die wenigsten Punkte gewinnen.
- Je Runde eine ganze Zahl je Spieler, auch negativ. Das Spiel endet, wenn der Tisch es beendet.

## UI/UX
- Start: Spiel wählen (Tichu/Skull King/Wizard/anderes Spiel), laufende Sessions, Historie.
- Spielsetup und Rundeneingabe sind spielabhängig, gemeinsame Navigation/Buttons/Dialogs.
- Tichu: Team-Scoreboard und schnelle Kartenpunkte-/Ansage-Eingabe.
- Skull King: tabellarisches 10-Runden-Scoreboard mit Spielern, Ansagen, tatsächlichen Stichen und Bonus-Ereignissen; mobile horizontale Ansicht ohne winzige Touch-Ziele.
- Touch-Ziele ≥44 CSS-Pixel, hoher Kontrast, Dark-Mode-fähig, grosse Zahlen, einhändig, reduzierte Animationen und Accessibility.

## Qualität und Release
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:e2e`, `npm run build` erfolgreich (Scripts im Projekt anlegen).
- Mindestens je ein kompletter Tichu- und Skull-King-Spielablauf E2E; Offline-Neustart, Korrektur/Undo, Import/Export mit gemischten Spielen.
- Import unbekannter Regeln darf keine gespeicherten Sessions zerstören.
- iOS Safari und Android Chrome manuell testen; Playwright Screenshots bei mobilen Viewports.
- Statisches Hosting auf Netlify mit SPA-Rewrite; keine API-Keys im Client. Ausnahme ist die öffentliche Sentry-Adresse (DSN), mit der sich nur Fehler melden lassen. Meldungen enthalten keine Spielernamen.

## Später, nicht MVP
Weitere Spiele mit eigenen Regeln, Cloud-Sync, Multiplayer, optionale Skull-King-Regelvarianten, App-Store-Distribution mit Capacitor. Keine Generalisierung zu einem No-Code-Regel-Editor, keine Plugin-Marketplace-Infrastruktur.

## Entscheidung zur Skull-King-Ausgabe
Beide Ausgaben sind wählbar (24.12.2026). Die Regelwerke dürfen nicht gemischt werden.
