# Architektur

Die App ist ein modularer Monolith: eine statische React-App ohne Backend. Der Core verwaltet Spiele, ohne ihre Regeln zu kennen. Jedes Spielmodul bringt Regeln und Masken mit.

```
src/
  core/        Session-Modell, GameDefinition, Auswertung, Migrationen, Backup-Logik (ohne React/Dexie-Zugriff)
  games/       registry.ts, tichu/, skull-king/ (rules.ts, Setup, RoundEntry, Scoreboard, Tests)
  data/        Dexie-Datenbank und atomare Schreibvorgänge
  features/    Startseite mit Verlauf, Spielauswahl, Spielansicht, Rundeneingabe, Einstellungen mit Backup
  components/  gemeinsame UI-Bausteine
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

Punkte werden nie gespeichert. Eine Korrektur rechnet deshalb das ganze Spiel neu.

## GameDefinition

`GameDefinition<Config, Round>` in `src/core/game.ts` ist der Vertrag, `src/games/registry.ts` die explizite Liste. Die Registry löscht die Typparameter an genau einer Stelle (`registerGame`). Das ist sicher, weil der Core nur Daten übergibt, die `openSession` mit den Schemas desselben Spiels geprüft hat.

`inlineEntry` legt fest, wo die laufende Runde eingetragen wird: bei Tichu direkt auf der Punktetafel, bei Skull King auf einer eigenen Seite. Die Tafel erhält die Maske als `currentRound` und bestimmt nur deren Platz. Korrekturen früherer Runden laufen bei beiden Spielen über `/spiel/:id/runde/:n`.

Ein neues Spiel braucht einen Ordner unter `src/games/`, eine `GameDefinition` und einen Eintrag in der Registry.

## Persistenz

Dexie-Datenbank `board-game-counter`:

- `sessions`: die Spiele.
- `undo`: bis zu 20 frühere Stände je Spiel.
- `drafts`: die angefangene Runde je Spiel, damit Ansagen einen Neustart überleben.

`undo` und `drafts` sind Arbeitsdaten dieses Geräts und nicht Teil des Backups. Hinzufügen verlangt die erwartete Rundenzahl; ein doppelter Tipp oder ein zweites Tab kann so keine Runde doppelt anlegen.

Es gibt zwei Arten von Migrationen: Dexie-Versionen für Tabellen und Indizes (`src/data/db.ts`) und `schemaVersion` für den Inhalt (`src/core/migrations.ts`). Letztere laufen beim Lesen und beim Import, denn auch alte Backups müssen lesbar bleiben.

## Backup

Die Datei enthält `format`, `formatVersion`, `exportedAt` und alle Sessions samt eigener Schema- und Regelversion. Der Import prüft Grösse, JSON, Hülle und Spieldaten, zeigt eine Vorschau und schreibt in einer Transaktion.

- Zusammenführen überschreibt nie: Gleiche Spiele werden übersprungen, abweichende Fassungen derselben ID als Kopie angelegt oder auf Wunsch ausgelassen.
- Ersetzen verlangt eine zweite Bestätigung.
- Ein Fehler in der Datei bricht den ganzen Import ab.

## Hosting

GitHub Pages liefert die App unter `/boardgame-counter/` aus. Pfade im Code gehen deshalb von `import.meta.env.BASE_URL` aus. Pages kennt keine Rewrites: `404.html` ist eine Kopie von `index.html`, damit Direktaufrufe funktionieren. Eigene Header sind dort nicht möglich; die CSP aus `netlify.toml` gilt nur auf Netlify und in den E2E-Tests.

## Offline und Updates

Workbox legt alle Dateien des Builds in den Precache; Navigationen fallen auf `index.html` zurück. Eine neue Version wartet, bis der Nutzer «Aktualisieren» wählt, und unterbricht so keine Eingabe.
