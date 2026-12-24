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

**Nächste Aufgabe:** App auf einem iPhone und einem Android-Gerät von Hand prüfen (Release-Checkliste in [README.md](README.md)). Push und Deployment brauchen eine Freigabe.

## Testnachweis

24.12.2026, Node 26.15, nach `npm ci`:

| Prüfung | Ergebnis |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | ohne Fehler |
| `npm run test` | 76 von 76 bestanden |
| `npm run test:e2e` | 18 von 18 bestanden (9 Abläufe, je Chromium und WebKit) |
| 8 absichtlich eingebaute Regelfehler | alle von den Unit-Tests erkannt |
| Von Hand per Skript: Header aus `netlify.toml`, Update-Hinweis, Start bei gestopptem Server | in Ordnung, keine Konsolenfehler |

Die E2E-Tests laufen in Desktop-Engines mit emulierten Telefonen. Echte Geräte sind nicht geprüft.

## Offene Punkte

- Das Skull-King-Regelheft nennt keine Kartenzahl für Zusatzrunden; der Tisch gibt sie ein ([docs/RULES.md](docs/RULES.md)).
- `npm audit` meldet 4 moderate Schwachstellen (`minimatch` über `workbox-build`). Sie betreffen nur den Build mit eigenen Dateimustern, nicht die ausgelieferte App. npm bietet als Behebung nur eine ältere Hauptversion von `vite-plugin-pwa` an.
- Das JavaScript-Bündel misst rund 550 kB (170 kB gzip). Vite warnt ab 500 kB; nach dem ersten Laden kommt es aus dem Cache.

## Kostenprotokoll

| Datum | Arbeit | Kosten |
| --- | --- | --- |
| 24.12.2026 | M1 bis M8 | Amp-Guthaben vorher und nachher gleich. Das Modell lief über ein Abonnement; Tokenzahlen dazu liefert die Abfrage nicht. |

Ein Kostenlimit war nicht vorgegeben.
