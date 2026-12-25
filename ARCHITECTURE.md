# Architektur

Statische React-App ohne Backend. Der Core verwaltet die Spiele. Die Spielmodule enthalten Regeln und Masken.

```
src/
  core/        Session-Modell, GameDefinition, Auswertung, Statistik, Migrationen, Backup-Logik (ohne React/Dexie-Zugriff)
  games/       registry.ts, tichu/, skull-king/, wizard/, custom/ (rules.ts, Setup, RoundEntry, Scoreboard, Tests)
  data/        Dexie-Datenbank und atomare Schreibvorgänge
  features/    Startseite mit Verlauf, Spielauswahl, Spielansicht, Rundeneingabe, Statistik, Einstellungen mit Spielern und Backup
  components/  gemeinsame UI-Bausteine; ui/ enthält die Komponenten von shadcn/ui auf Base UI
tests/         simulator.ts als unabhängige Gegenprobe, e2e/ mit Playwright gegen den Produktions-Build
scripts/       serve.mjs: Auslieferung wie Netlify
```

Abhängigkeiten zeigen in eine Richtung: `features → data → core` und `features → games → core`. `data` bekommt die Spiele über `games/registry.ts`.

## Session und Regelversion

Eine Session speichert `id`, `gameId`, `rulesVersion`, `schemaVersion`, Zeitstempel, `status`, `players`, `config` und `rounds`. `config` und `rounds` sind in der Hülle `unknown`. `openSession` sucht das Spiel anhand von `gameId` **und** `rulesVersion`, prüft beides mit dessen Zod-Schemas und berechnet erst dann die Punkte.

| Ergebnis von `openSession` | Bedeutung | Verhalten |
| --- | --- | --- |
| `ok` | Regelwerk bekannt, Daten gültig | spielbar |
| `unsupported` | Spiel oder Regelversion unbekannt | lesbares Archiv, exportierbar |
| `invalid` | Regelwerk bekannt, Daten ungültig | Fehleranzeige; ein Import wird abgelehnt |

Die App berechnet Punkte immer aus den Runden und speichert sie nie.

## GameDefinition

`GameDefinition<Config, Round>` in `src/core/game.ts` beschreibt ein Spiel. `src/games/registry.ts` listet alle Spiele auf.

`inlineEntry` legt fest, wo die laufende Runde eingetragen wird: bei Tichu direkt auf der Punktetafel, bei Skull King und Wizard auf einer eigenen Seite. Die Tafel erhält die Maske als `currentRound`. Korrekturen früherer Runden laufen bei allen Spielen über `/spiel/:id/runde/:n`.

`edition` ist eine Frage, die `/neu/:gameId` vor dem ersten Spiel stellt. `src/data/editions.ts` merkt sich die Antwort im `localStorage`, die Einstellungen zeigen sie unter `/einstellungen/spiele` an. Das Spiel übernimmt sie beim Start in die `config`; laufende Spiele ändern sich darum nie. Die Antwort ist nicht Teil des Backups.

Skull King und Wizard teilen sich die Bausteine für Spielstart, Ansagen und Punktetafel (`player-list-form`, `bid-tricks` und `score-table` in `src/components/`); das freie Spiel nutzt Spielstart und Tafel mit. Sie kennen keine Regel; Punkte und Grenzen kommen vom Spiel.

Drei Angaben beschreiben, worin das freie Spiel (`custom`) abweicht: `titleOf` liefert den Namen vom Tisch, `lowestWins` dreht die Rangliste um, und `endsManually` macht das Beenden von Hand zu einem gültigen Resultat. `groupOf` fasst Spiele für Verlauf und Statistik zusammen, freie Spiele nach ihrem Namen.

Ein neues Spiel braucht einen Ordner unter `src/games/`, eine `GameDefinition` und einen Eintrag in der Registry.

## Spieler und Statistik

Jedes Spiel speichert seine Spieler mit Namen und einer eigenen ID. Über mehrere Spiele hinweg ist jemand am Namen erkennbar (`nameKey`, ohne Gross- und Kleinschreibung). So gehören auch importierte und alte Spiele dazu, ohne dass IDs in `config` und `rounds` ändern müssten.

Die Tabelle `players` enthält nur die Namen, die der Spielstart vorschlägt. Neue Spiele und Importe ergänzen sie. Umbenennen ändert den Eintrag und alle Spiele in einer Transaktion; gibt es den neuen Namen schon, verlangt es eine Bestätigung und scheitert, wenn beide im selben Spiel vorkommen. Entfernen löscht nur den Vorschlag.

`src/core/statistics.ts` berechnet die Statistik bei jedem Aufruf aus den beendeten Spielen. Vorzeitig beendete zählen nicht. Trefferquoten kommen aus `getPredictions` des Spiels.

## Persistenz

Dexie-Datenbank `board-game-counter`:

- `sessions`: die Spiele.
- `undo`: bis zu 20 frühere Stände je Spiel.
- `drafts`: die angefangene Runde je Spiel.
- `players`: die Namen der Spielerverwaltung (seit Datenbankversion 2, beim Update aus den Spielen gefüllt).

`undo` und `drafts` sind nicht Teil des Backups. `addRound` verlangt die erwartete Rundenzahl und lehnt eine schon eingetragene Runde ab.

Seiten lesen über `useSaved` (`src/features/use-saved.ts`), Schreibvorgänge laufen über `access` (`src/data/db.ts`). Telefone kappen die Verbindung zur Datenbank im Hintergrund. `liveQuery` verschluckt die daraus folgenden Fehler, und die Seite bliebe leer. `access` bricht deshalb nach 2 Sekunden ab, verbindet sich neu und versucht es noch einmal; Sentry erhält den Grund. Nur Import und Umbenennen laufen ohne Frist, weil sie bei vielen Spielen länger dauern.

Es gibt zwei Arten von Migrationen: Dexie-Versionen für Tabellen und Indizes (`src/data/db.ts`) und `schemaVersion` für den Inhalt (`src/core/migrations.ts`). Letztere laufen beim Lesen und beim Import.

## Backup

Die Datei enthält `format`, `formatVersion`, `exportedAt`, die Namen der Spielerverwaltung und alle Sessions samt eigener Schema- und Regelversion. Dateien der Version 1 kennen die Namen nicht; der Import nimmt sie aus den Spielen. Der Import prüft Grösse, JSON, Hülle und Spieldaten, zeigt eine Vorschau und schreibt in einer Transaktion.

- Zusammenführen überschreibt nie: Gleiche Spiele werden übersprungen, abweichende Fassungen derselben ID als Kopie angelegt oder auf Wunsch ausgelassen.
- Ersetzen verlangt eine zweite Bestätigung.
- Ein Fehler in der Datei bricht den ganzen Import ab.

## Hosting

GitHub Pages liefert die App unter `/boardgame-counter/` aus. Pfade im Code gehen von `import.meta.env.BASE_URL` aus. `404.html` ist eine Kopie von `index.html` und beantwortet Direktaufrufe. Die CSP aus `netlify.toml` gilt nur auf Netlify und in den E2E-Tests.

## Fehlermeldungen

`src/sentry.ts` meldet Fehler an das Projekt `boardgame-counter` der Sentry-Organisation `personal-hak`: Abstürze, unbehandelte Fehler und gescheiterte Schreibvorgänge. Eigene Meldungen wie «Das Spiel ist beendet.» und ein voller Speicher werden nicht gemeldet. Fehler ohne Netz warten in der IndexedDB `sentry-offline`.

Aktiv ist Sentry nur im Build für GitHub Pages; Adresse und Commit setzt `.github/workflows/pages.yml`; die Version kommt aus `package.json`. Klicks werden nicht aufgezeichnet, weil die Beschriftungen Spielernamen enthalten. Fehlertexte dürfen darum ebenfalls keine Namen enthalten.

`build:pages` veröffentlicht die Source Maps mit. Sentry lädt sie von der Website, deshalb braucht es kein Token.

## Offline und Updates

Workbox legt alle Dateien des Builds in den Precache; Navigationen fallen auf `index.html` zurück. Eine neue Version wartet, bis der Nutzer «Aktualisieren» wählt.
