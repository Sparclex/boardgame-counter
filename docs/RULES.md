# Regeln und Quellen

Geprüft am 24.12.2026. Jede Änderung an einer Wertung braucht eine neue `rulesVersion` (siehe [ARCHITECTURE.md](../ARCHITECTURE.md)).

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

Ergänzungen zum Regelblatt:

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

## Skull King: `cards-to-13-or-14.v2`

Die App fragt vor dem ersten Spiel, wie hoch die Karten gehen. Die Antwort bestimmt die ganze Wertung und steht als `highestCard` in der Session. Die beiden Ausgaben werden nie gemischt.

| | Bis 13 (Schmidt) | Bis 14 (Grandpa Beck) |
| --- | --- | --- |
| Spieler | 2 bis 6 | 2 bis 8 |
| Boni für 14er | keine | +10, schwarz +20 |
| Meerjungfrau durch Pirat | kein Bonus | +20 |
| Pirat durch Skull King | +30 | +30 |
| Skull King durch Meerjungfrau | +50 | +40 |
| Tigerin (Scary Mary) als Flucht, vom Skull King gefangen | zählt als Pirat | kein Bonus |
| Zu zweit | ohne Geist | Graybeards Geist |
| Gleichstand nach Runde 10 | Gleichstand | Zusatzrunde |

Stichpunkte, Abzüge und Nullansage sind in beiden Ausgaben gleich. Spiele der Version `grandpa-beck-classic-2024.v1` zählen weiter mit Karten bis 14.

### Karten bis 13

Quelle: [Regelheft von Schmidt Spiele, Artikel 75024](https://www.schmidtspiele.de/files/Produkte/7/75024%20-%20Skull%20King/75024_Skull_King_DE_FR_IT_GB.pdf), deutscher Teil. SHA-256: `aba63f20…5a9c7`.

- Der Kartensatz hat 66 Karten, darunter fünf Piraten und Scary Mary. Der Skull King fängt also höchstens sechs Piraten, aber nie mehr, als andere Spieler mitspielen.
- Das Heft nennt keine Regel für Gleichstand. Die App zeigt ihn als Gleichstand (Vorgabe aus FACTSHEET.md).
- Das Heft nennt keine Sonderregel zu zweit. Alle Stiche gehen darum an die beiden Spieler.

### Karten bis 14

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

#### Prüfung der Rundeneingabe

- Ansage und Stiche liegen zwischen 0 und der Kartenzahl. Die Summe der **Ansagen** ist frei.
- Ab 3 Spielern ist die Summe der Stiche gleich der Kartenzahl. **Zu zweit** darf sie kleiner sein, weil Graybeard Stiche gewinnen kann.
- Bonusgrenzen folgen nur aus dem Kartensatz: drei farbige 14er, eine schwarze 14, zwei Meerjungfrauen, ein Skull King, fünf Piraten und die Tigerin.
- Der Skull King liegt nur in einem Stich. Er fängt also Piraten **oder** wird selbst gefangen, und höchstens ein Spieler erhält dafür Punkte. Ein Stich enthält eine Karte je Hand, deshalb fängt er höchstens so viele Piraten, wie andere Hände mitspielen.
- Eine Meerjungfrau, die den Skull King fängt, gewinnt den Stich. Dann kann nur noch die andere von einem Piraten gefangen werden.
- Ohne Stich gibt es keinen Bonus. Weitere Boni leitet die App nicht ab.

#### Im Regelheft offen

Das Regelheft nennt keine Kartenzahl für Zusatzrunden. Der Tisch gibt sie ein (1 bis 10, mit 8 Spielern bis 8). Alle Spieler spielen mit. Wer das Spiel ohne Zusatzrunde beendet, erhält einen Gleichstand.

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
| Karten bis 13: Runde 4, Ansage 0, 0 Stiche (Regelheft) | 40 |
| Karten bis 13: Ansage 5, 1 Stich (Regelheft) | −40 |
| Karten bis 13: Ansage 1, 1 Stich, Skull King durch Meerjungfrau | 20 + 50 = 70 |

### Nicht enthalten

Rascal-Wertung, Beute (Loot), Krake, Weisser Wal, Piratenfähigkeiten, andere Kartenzahlen, und Erweiterungen.

## Anderes Spiel: `free-points.v1`

Für Spiele ohne eigenes Modul. Die App kennt keine Regel dazu und prüft nur die Form der Eingabe.

- 2 bis 20 Spieler, je Runde eine ganze Zahl von −99 999 bis 99 999. Ein leeres Feld zählt 0.
- Beim Spielstart wählt der Tisch, ob die meisten oder die wenigsten Punkte gewinnen.
- Das Spiel endet erst, wenn der Tisch es beendet. Das gilt als reguläres Ende, nicht als vorzeitiges.
- Gleiche Punkte an der Spitze sind ein Gleichstand.

## Wizard: `amigo-3.0.v1`

Quellen:

1. [Regelheft von Amigo, Artikel 06900](https://blog.amigo-spiele.de/content/ap/rule/06900-DE-AmigoRule.pdf), Version 3.0. SHA-256: `b3d65bbf…6bccaef`. **Massgebend für das Grundspiel.**
2. [25-Jahre-Edition, Artikel 02101](https://blog.amigo-spiele.de/content/ap/rule/02101-DE-AmigoRule.pdf), S. 13–20, sieben Sonderkarten. SHA-256: `2786b8cc…ab93e86`.
3. [30-Jahre-Edition, Artikel 02601](https://blog.amigo-spiele.de/content/ap/rule/02601-DE-AmigoRule.pdf), S. 8–11, zusätzlich Hexe und Vampir. SHA-256: `cadb5096…827a4f8`. Dazu die [Regelfragen von Amigo](https://blog.amigo-spiele.de/2026/03/19/wizard-regel-faq).

| Regel | Umsetzung |
| --- | --- |
| 3 bis 6 Spieler, 20, 15, 12 oder 10 Runden | 60 ÷ Spielerzahl, mit und ohne Sonderkarten |
| In Runde n erhält jeder n Karten | Kartenzahl = Rundennummer |
| Richtige Vorhersage: 20 Punkte und 10 je Stich | auch bei Ansage 0: 20 Punkte |
| Falsche Vorhersage: −10 je Stich Abweichung | |
| Die Summe der Vorhersagen ist frei | nicht geprüft; die Summe der Stiche muss stimmen |
| Gleichstand: mehrere Gewinner | Gleichstand, keine Zusatzrunde |

### Sonderkarten

Vor dem ersten Spiel fragt die App, ob mit Sonderkarten gespielt wird. Die Antwort steht als `specialCards` in der Session. Zwei Karten wirken auf die Zählung, eingetragen wird nur die Wolke:

- **Bombe:** Der Stich gehört niemandem. Die App fragt nicht danach. Mit Sonderkarten dürfen darum bis zu zwei Stiche in der Summe fehlen.
- **Wolke:** Wer ihren Stich gewinnt, ändert seine Ansage um +1 oder −1. Liegt die Bombe im selben Stich, entfällt das. Ob die Änderung am Ende der Runde (25 Jahre) oder sofort (30 Jahre) gilt, spielt für die Punkte keine Rolle.

Die Hexe holt eine Karte aus dem Stich auf die Hand zurück. Bombe und Wolke wirken darum höchstens zweimal je Runde. Die Maske erlaubt die Wolke nur bei einer Person und nur einmal; eine zweite Wirkung durch die Hexe lässt sich nicht eintragen. Alle übrigen Sonderkarten entscheiden nur, wer einen Stich gewinnt.

Die Hefte sagen nicht, ob die Wolke eine Ansage von 0 auf −1 senken darf. Die App lässt nur Ansagen ab 0 zu. Eine Ansage über der Kartenzahl ist möglich.

### Beispielrechnungen

| Fall | Punkte |
| --- | --- |
| Ansage 2, 2 Stiche (Regelheft, Henry) | 40 |
| Ansage 2, 1 Stich (Anya) | −10 |
| Ansage 0, 0 Stiche (Freya) | 20 |
| Ansage 1, 4 Stiche | −30 |
| Ansage 2, durch die Wolke 3, 3 Stiche | 50 |
| Ansage 2, durch die Wolke 1, 2 Stiche | −10 |

### Nicht enthalten

Plus/minus Eins und die übrigen Varianten der Regelhefte, Wizard Extreme und andere Ableger.
