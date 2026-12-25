# Produktanforderungen (MVP)

Quelle: [FACTSHEET.md](FACTSHEET.md).

| Nr. | Akzeptanzkriterium | Nachweis |
| --- | --- | --- |
| A1 | Drei Spiele und ein frei benanntes stehen mit Namen zur Wahl, ohne gespeicherte Spiele direkt auf der Startseite; Spiele lassen sich fortsetzen, beenden und nach Bestätigung löschen | E2E |
| A1a | Die Spielauswahl lässt sich durchsuchen und als Galerie oder Liste anzeigen; die App merkt sich die Ansicht | E2E |
| A1b | Der Verlauf lässt sich nach Spiel und Spielernamen filtern | E2E |
| A2 | Tichu wertet die Beispiele aus `docs/RULES.md` richtig | Vitest, E2E |
| A3 | Skull King wertet die Beispiele aus `docs/RULES.md` richtig, inklusive Runde 9/10 mit 8 Spielern | Vitest, E2E |
| A3a | Skull King fragt einmal, ob die Karten bis 13 oder 14 gehen; eine spätere Änderung in den Einstellungen gilt nur für neue Spiele | Vitest, E2E |
| A3b | Wizard wertet die Beispiele aus `docs/RULES.md` richtig, endet je nach Spielerzahl nach 10 bis 20 Runden und kennt die Wolke der Jubiläumseditionen, wählbar bei einer Person je Runde | Vitest, E2E |
| A3c | Bei Skull King beginnen Ansagen und Stiche bei 0 | E2E |
| A3d | Ein anderes Spiel lässt sich benennen und wertet die meisten oder die wenigsten Punkte als Sieg | Vitest, E2E |
| A3e | Spieler lassen sich in den Einstellungen hinzufügen, umbenennen, zusammenführen und entfernen; Umbenennen wirkt auch auf gespeicherte Spiele | Vitest, E2E |
| A3f | Die Statistik zeigt Siege, Serien, Rekorde und Trefferquoten beendeter Spiele, gesamthaft und je Spiel | Vitest, E2E |
| A3g | Die Einstellungen zeigen die Version aus `package.json`; `CHANGELOG.md` beschreibt sie | Vitest, E2E |
| A4 | Eine korrigierte Runde rechnet alle Punkte neu; Rückgängig stellt den vorigen Stand her | Vitest, E2E |
| A5 | Jede Aktion ist sofort gespeichert; Neuladen verliert nichts, auch keine angefangene Runde | E2E |
| A5a | Bricht die Verbindung zur Datenbank ab oder antwortet sie nicht, verbindet sich die App neu; die Seite bleibt nie ohne Hinweis leer | E2E |
| A6 | Export und Import aller Spiele sind verlustfrei; Unbekanntes bleibt als Archiv erhalten | Vitest, E2E |
| A7 | Zusammenführen überschreibt nichts; Ersetzen verlangt eine Bestätigung; fehlerhafte Dateien ändern nichts | Vitest, E2E |
| A8 | Nach dem ersten Laden startet die App ohne Netz | E2E |
| A9 | Touch-Ziele ≥ 44 px, keine axe-Verstösse (WCAG A/AA), Hell- und Dunkelmodus, reduzierte Animationen | E2E, Screenshots |
| A10 | Statischer Build für Netlify mit SPA-Rewrite | Build, `netlify.toml` |
