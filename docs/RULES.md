# Regeln und Quellen

Geprüft am 24.12.2026. Dieses Dokument legt fest, welche Wertung der Code umsetzt.
Jede Änderung an einer Wertung braucht eine neue `rulesVersion` (siehe [ARCHITECTURE.md](../ARCHITECTURE.md)).

## Tichu: `fata-morgana-2004.v1`

Quelle: [Tichu – game rules, Fata Morgana](https://fatamorgana.ch/media/pages/fatamorgana/tichu/english-rules/ee9126a1b5-1703236359/tichu_e.pdf), «Tichu Nanking (4 players)», S. 1–4.
SHA-256 des geprüften PDF: `ade90cfa…2259b`.

| Regel | Umsetzung |
| --- | --- |
| Zwei Teams zu zwei Spielern | Genau 4 Spieler, Teams A und B |
| König und 10: +10, 5: +5, Drache +25, Phönix −25, zusammen 100 | Eingabe für Team A von −25 bis 125 in 5er-Schritten, Team B = 100 − A |
| Doppelsieg: Beide Partner sind Erster und Zweiter | 200 : 0, die Kartenzählung entfällt |
| Kleines Tichu | +100, wenn genau dieser Spieler zuerst fertig ist, sonst −100 |
| Grosses Tichu | ±200, sonst wie das kleine |
| Ansagen zählen unabhängig von der normalen Wertung | Auch beim Doppelsieg |
| Ziel 1000 Punkte. Erreichen es beide in derselben Runde, gewinnt die höhere Punktzahl | Ziel einstellbar, Standard 1000 |

Festlegungen für Fälle, die das Regelblatt nicht nennt:

- Gleichstand über dem Zielwert: Das Spiel geht weiter (Vorgabe aus FACTSHEET.md).
- Die Punkteliste auf S. 3 nennt den Phönix mit «25». S. 3 oben («counts minus 25 points») und die Summe 100 zeigen, dass −25 gemeint ist.

### Beispielrechnungen

| Runde | Team A | Team B |
| --- | --- | --- |
| Karten 65 : 35, keine Ansage | 65 | 35 |
| Karten −25 : 125 | −25 | 125 |
| Karten 40 : 60; A1 sagt Tichu und ist zuerst fertig | 140 | 60 |
| Karten 70 : 30; A1 sagt Tichu, B1 grosses Tichu; B1 ist zuerst fertig | −30 | 230 |
| Doppelsieg A; A1 zuerst fertig mit grossem Tichu; B2 sagte Tichu | 400 | −100 |
| Doppelsieg A; A2 zuerst fertig; A1 sagte Tichu | 100 | 0 |

## Skull King: `grandpa-beck-classic-2024.v1`

Quellen:

1. [Regelheft (PDF)](https://cdnm.heyzine.com/flip-book/pdf/46b5bd7166a9f579404e175e4990c9d415b4aac7.pdf), verlinkt als «Rulebooks – English» auf der [Verlagsseite](https://www.grandpabecksgames.com/pages/skull-king). Impressum: «©2012, 2021, 2024». SHA-256: `8c79c848…cb24b`. **Massgebend.**
2. FAQ auf der Verlagsseite (Tigerin als Flucht gibt keinen Bonus).
3. [Pointster](https://pointster.app/games/skull-king) als Gegenprobe; stimmt mit dem Regelheft überein.

| Regel | Seite | Umsetzung |
| --- | --- | --- |
| 10 Runden mit 1 bis 10 Karten | 5 | Kartenzahl = Rundennummer |
| 8 Spieler: in Runde 9 und 10 je 8 Karten | 5 | Kartenzahl 8, auch als Faktor der Nullansage |
| Ansage ≥ 1 erfüllt: 20 je Stich | 12 | `20 × Ansage + Boni` |
| Ansage ≥ 1 verfehlt: −10 je Stich Abweichung | 12 | keine Boni |
| Nullansage: ±10 × **ausgeteilte Karten** | 12 | nicht × Rundennummer |
| Boni nur bei erfüllter Ansage | 13 | sonst 0 |
| 14 in Gelb, Grün, Violett: je +10; schwarze 14: +20 | 13 | |
| Je Meerjungfrau durch Pirat +20, je Pirat durch Skull King +30, Skull King durch Meerjungfrau +40 | 13 | Tigerin als Pirat zählt als Pirat (S. 10), als Flucht nicht (FAQ) |
| Gleichstand nach Runde 10: weitere Runde, bis er aufgelöst ist | 11 | Zusatzrunden ab Runde 11 |
| 2 Spieler: Graybeards Geist spielt eine dritte Hand | 15 | siehe unten |

### Prüfung der Rundeneingabe

- Ansage und Stiche liegen zwischen 0 und der Kartenzahl. Die Summe der **Ansagen** ist frei.
- Ab 3 Spielern ist die Summe der Stiche gleich der Kartenzahl. **Zu zweit** darf sie kleiner sein, weil Graybeard Stiche gewinnen kann. FACTSHEET.md nennt diese Ausnahme nicht; das Regelheft geht vor.
- Bonusgrenzen folgen nur aus dem Kartensatz: drei farbige 14er, eine schwarze 14, zwei Meerjungfrauen, ein Skull King, fünf Piraten und die Tigerin.
- Der Skull King liegt nur in einem Stich. Er fängt also Piraten **oder** wird selbst gefangen, und höchstens ein Spieler erhält dafür Punkte. Ein Stich enthält eine Karte je Hand, deshalb fängt er höchstens so viele Piraten, wie andere Hände mitspielen.
- Eine Meerjungfrau, die den Skull King fängt, gewinnt den Stich. Dann kann nur noch die andere von einem Piraten gefangen werden.
- Ohne Stich gibt es keinen Bonus. Weitere Boni leitet die App nicht ab.

### Im Regelheft offen

Das Regelheft nennt keine Kartenzahl für Zusatzrunden. Die App rät nicht: Der Tisch gibt die Zahl ein (1 bis 10, mit 8 Spielern bis 8). Alle Spieler spielen mit, denn das Regelheft beschreibt keine Runde mit weniger Spielern. Wer keine Zusatzrunde spielen will, beendet das Spiel; die App zeigt dann einen Gleichstand.

### Beispielrechnungen

| Fall | Punkte |
| --- | --- |
| Ansage 3, 3 Stiche (Regelheft, Calvin) | 60 |
| Ansage 2, 4 Stiche (Angela) | −20 |
| Runde 7, Ansage 0, 0 Stiche (Kate) | 70 |
| Runde 9, Ansage 0, 2 Stiche (Johnny) | −90 |
| Runde 9 mit 8 Spielern, Ansage 0, 0 Stiche | 80 |
| Ansage 1, 1 Stich, gelbe 14 und Skull King durch Meerjungfrau (Morgan) | 20 + 10 + 40 = 70 |
| Ansage 2, 1 Stich mit gelber 14 (Pointster, Ryan) | −10 |

### Nicht enthalten

Rascal-Wertung, Beute (Loot), Krake, Weisser Wal, Piratenfähigkeiten, andere Kartenzahlen, Erweiterungen und die [Schmidt-Ausgabe](https://www.schmidtspiele.de/files/Produkte/7/75024%20-%20Skull%20King/75024_Skull_King_DE_FR_IT_GB.pdf) (2–6 Spieler, anderer Kartensatz). Sie bräuchten je ein eigenes Regelwerk.
