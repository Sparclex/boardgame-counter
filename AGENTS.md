# Hinweise für Agenten

Offlinefähiger Punktezähler für Tichu und Skull King (Grandpa Beck, klassisch). Verbindlich ist [FACTSHEET.md](FACTSHEET.md); Wertungsdetails stehen in [docs/RULES.md](docs/RULES.md), der Arbeitsstand in [TASKS.md](TASKS.md).

## Befehle

```sh
npm ci
npm run dev
npm run typecheck && npm run lint && npm run test && npm run build
npx playwright install --with-deps chromium webkit   # einmalig
npm run test:e2e                  # baut und testet den Produktions-Build
```

## Regeln

- Spielregeln stehen nur in `src/games/<spiel>/`. `src/core/`, `src/data/` und `src/features/` kennen keine Spielregel und importieren kein Spiel; Ausnahme ist die Registry `src/games/registry.ts`.
- Ändert sich eine Wertung, bekommt das Spiel eine neue `rulesVersion`. Die alte bleibt registriert, damit gespeicherte Spiele ihr Resultat behalten.
- Ändert sich die Form einer Session, `SCHEMA_VERSION` erhöhen und in `src/core/migrations.ts` eine Migration samt Test ergänzen.
- Punkte nie speichern. Sie werden immer aus den Runden berechnet.
- Jede Änderung an Sessions läuft über `src/data/sessions.ts` in einer Dexie-Transaktion.
- Unklare Regel: nicht raten, sondern in `docs/RULES.md` als offen festhalten.
- Kein Backend, keine Secrets, keine Plugin-Plattform, keine Regelvarianten ohne Auftrag.
- Oberfläche auf Deutsch, Schweizer Schreibweise (ss). Touch-Ziele mindestens 44 px.
- `TASKS.md` nach jedem Schritt nachführen. Push und Deployment nur mit Freigabe.
