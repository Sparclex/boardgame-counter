# Hinweise für Agenten

Offlinefähiger Punktezähler für Tichu, Skull King (Karten bis 13 von Schmidt oder bis 14 von Grandpa Beck), Wizard (Amigo, mit oder ohne Sonderkarten) und frei benannte Spiele. Verbindlich ist [FACTSHEET.md](FACTSHEET.md); Wertungsdetails stehen in [docs/RULES.md](docs/RULES.md), der Arbeitsstand in [TASKS.md](TASKS.md).

## Befehle

```sh
npm ci
npm run dev
npm run verify                    # Format, Lint, Typen, Unit-Tests, Build, E2E (rund 8 Minuten)
npx vp check --fix                # formatiert und behebt Lint-Fehler
npx playwright install --with-deps chromium webkit   # einmalig; im Orb erledigt es .agents/setup
```

## Änderungen wie ein Nutzer prüfen

- `npm run test:e2e` baut die App und bedient sie in Chromium und WebKit. Ein Ablauf allein: `npm run build && npx playwright test -g 'zwei Tabs' --project mobile-chromium`. Nie zwei Läufe gleichzeitig: Sie teilen sich Port, `dist/` und `test-results/`.
- `npm run serve` liefert `dist/` mit den Headern und Weiterleitungen aus `netlify.toml` aus. Die E2E-Tests nutzen denselben Server; Abstürze, Konsolenfehler und CSP-Verstösse lassen sie scheitern (`tests/e2e/fixtures.ts`).
- Im Orb startet `amp orb services ensure` zwei Portale: `dev` (Live-Reload) und `release` (Build mit Service Worker, auch für echte Telefone). Nach Änderungen: `amp orb service restart release`.
- Spielstände von Hand: `tests/fixtures/demo-backup.json` unter `/einstellungen` importieren, dann z. B. `/spiel/sk-gleichstand` oder `/spiel/sk-vor-letzter-runde` öffnen.
- `tests/simulator.ts` spielt alle Spiele Karte für Karte und zählt unabhängig von `src/`. Ändert sich eine Regel, zuerst dort nach dem Regelheft anpassen, nie Code aus `src/` übernehmen.
- Nach UI-Änderungen die Screenshots in `test-results/screens/` ansehen (hell 412 px, dunkel 320 px). Neue Bildschirme in `tests/e2e/screens.spec.ts` ergänzen.
- Neuer Test: einmal den Fehler einbauen und zeigen, dass der Test scheitert.

## Regeln

- Spielregeln stehen nur in `src/games/<spiel>/`. `src/core/`, `src/data/` und `src/features/` kennen keine Spielregel und importieren kein Spiel; Ausnahme ist die Registry `src/games/registry.ts`.
- Ändert sich eine Wertung, bekommt das Spiel eine neue `rulesVersion`. Die alte bleibt registriert, damit gespeicherte Spiele ihr Resultat behalten.
- Ändert sich die Form einer Session, `SCHEMA_VERSION` erhöhen und in `src/core/migrations.ts` eine Migration samt Test ergänzen.
- Sichtbare Änderung: Eintrag in `CHANGELOG.md` unter der nächsten Version; `package.json` nennt dieselbe Nummer (`tests/version.test.ts`). Ablauf im [README](README.md#version-veröffentlichen).
- Punkte nie speichern. Sie werden immer aus den Runden berechnet.
- Jede Änderung an Sessions läuft über `src/data/sessions.ts` in einer Dexie-Transaktion. Eine Funktion mit mehreren Abfragen nacheinander gehört an deren Ende, sonst schliesst der Browser sie zu früh; `fake-indexeddb` zeigt das nicht, nur die E2E-Tests.
- Unklare Regel: nicht raten, sondern in `docs/RULES.md` als offen festhalten.
- Kein Backend, keine Secrets, keine Plugin-Plattform, keine Regelvarianten ohne Auftrag.
- Vite, Vitest, Oxlint und Oxfmt kommen aus Vite+ (`vite-plus`) und stehen in `vite.config.ts`. Tests importieren aus `vite-plus/test`. Keines der Werkzeuge einzeln installieren.
- UI-Bausteine kommen von shadcn/ui mit Base UI: `npx shadcn@latest add <name>`, Farben über die Variablen in `src/index.css`. Neue Komponenten in `src/components/ui/` auf mindestens 44 px anpassen und unbenutzte löschen.
- Oberfläche auf Deutsch, Schweizer Schreibweise (ss). Touch-Ziele mindestens 44 px.
- `TASKS.md` nach jedem Schritt nachführen. Push und Deployment nur mit Freigabe; ein Push auf `main` im Remote `github` veröffentlicht die App.
