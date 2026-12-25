# Punktezähler

App: https://sparclex.github.io/boardgame-counter/

Zählt Punkte für **Tichu**, **Skull King** (Karten bis 13 oder bis 14), **Wizard** (auch mit Sonderkarten) und jedes andere Spiel mit Punkten auf dem Telefon, auch ohne Netz. Dazu kommen Spielerverwaltung und Statistik. Die Spiele liegen auf dem Gerät und lassen sich als JSON-Datei exportieren und importieren.

## Entwickeln

Node 22.18, 24.11 oder ab 26. Dev-Server, Build, Tests, Lint und Format laufen über [Vite+](https://viteplus.dev/); die Konfiguration steht in `vite.config.ts`.

```sh
npm ci
npm run dev
```

| Befehl | Zweck |
| --- | --- |
| `npm run typecheck` | TypeScript |
| `npm run lint` | Oxlint, inklusive Typen und Modulgrenzen |
| `npm run format` | formatiert den Code mit Oxfmt |
| `npx vp check` | Format, Lint und Typen in einem Schritt |
| `npm run test` | Unit- und Datenbanktests |
| `npm run build` | statischer Build nach `dist/` |
| `npm run build:pages` | Build für GitHub Pages unter `/boardgame-counter/` |
| `npm run test:e2e` | baut und testet in Chromium und WebKit |
| `npm run verify` | alle Prüfungen nacheinander |
| `npm run serve` | liefert `dist/` wie Netlify aus |

Vor dem ersten E2E-Lauf: `npx playwright install --with-deps chromium webkit`. Die Tests legen Screenshots aller Bildschirme in `test-results/screens/` ab. Wie sich Änderungen von Hand prüfen lassen, steht in [AGENTS.md](AGENTS.md).

## Dokumente

- [FACTSHEET.md](FACTSHEET.md): verbindliche Spezifikation
- [docs/RULES.md](docs/RULES.md): Regeln, Quellen, Beispielrechnungen
- [CHANGELOG.md](CHANGELOG.md): Änderungen je Version
- [ARCHITECTURE.md](ARCHITECTURE.md), [PRD.md](PRD.md), [TASKS.md](TASKS.md)

## Release-Checkliste

- [ ] `npm ci`, danach `npm run verify` erfolgreich
- [ ] Wertung geändert? Neue `rulesVersion`, alte bleibt registriert
- [ ] Datenform geändert? `SCHEMA_VERSION` erhöht, Migration und Test ergänzt
- [ ] Version erhöht, siehe unten
- [ ] iPhone (Safari) und Android (Chrome) von Hand: installieren, Flugmodus, neu starten, eine Runde eintragen, Backup exportieren und importieren
- [ ] Freigabe für das Deployment liegt vor
- [ ] GitHub Pages: Push auf `main` im Remote `github` veröffentlicht die App (`.github/workflows/pages.yml`); Workflow grün, Direktaufruf von `/boardgame-counter/einstellungen` funktioniert
- [ ] Update von der vorigen Version: Hinweis «Neue Version verfügbar» erscheint, Spiele bleiben erhalten

## Version veröffentlichen

Die Nummer steht nur in `package.json`. Die Einstellungen zeigen sie an, Sentry ordnet Fehler damit zu (`boardgame-counter@0.2.0+<Commit>`).

1. Nummer nach [SemVer](https://semver.org/lang/de/) wählen: `patch` für Fehler, `minor` für Funktionen, `major`, wenn alte Spiele oder Backups nicht mehr lesbar sind.
2. `CHANGELOG.md` um einen Abschnitt `## <Version> (<Datum>)` ergänzen und `npm version <patch|minor|major> --no-git-tag-version` ausführen. Ein Test vergleicht beide Nummern.
3. Committen und den Commit mit `git tag v<Version>` markieren.
4. Nach Freigabe: `git push github main v<Version>`.
