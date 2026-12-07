# Sektor Null – Game-Design-Dokument

Arbeitstitel · Stand: Prototyp 0.1 · Sprache: Deutsch

> **Hinweis zur Ehrlichkeit:** In diesem Dokument steht bei jedem Punkt, ob er im Browser-Prototyp **umgesetzt**, **teilweise umgesetzt** oder **geplant** ist. Alles ohne Kennzeichnung ist Design-Absicht. Online-Mehrspieler, Server und Anti-Cheat gibt es **noch nicht**.

---

## 1. Zusammenfassung

**Sektor Null** ist ein taktischer 5-gegen-5-Shooter in der ersten Person. Er verbindet präzises, lernbares Schießen und eine Rundenwirtschaft mit Operatoren, die vier klare Fähigkeiten haben.

- **Ziel:** Die Angreifer platzieren den *Energiekern* an Zielort A oder B. Die Verteidiger verhindern das oder entschärfen den Kern.
- **Partie:** Wer zuerst 13 Runden gewinnt, gewinnt die Partie. Nach Runde 12 wechseln die Seiten. Bei 12:12 folgt eine Verlängerung.
- **Kern des Spiels:**
  - Treffen ist Können: feste Rückstoßmuster und keine Zufallsstreuung im Stand.
  - Information ist Macht: Geräusche, Sicht und Aufklärung.
  - Geld ist Planung: Kaufen, Sparen, Teilkauf.
- **Welt:** Eine stillgelegte Talsperre in den Bergen nach dem „Nullpunkt“-Unglück. Die Stimmung ist nüchtern-industriell: Beton, Stahl und Wasser, mit warmen Lampen und kaltem Tageslicht.
- **Zielgruppe:** Spieler, die taktische Shooter mögen und faire, lesbare Duelle wollen. Bezahlung bringt keine Vorteile.
- **Plattform (Ziel):** PC über Steam, später eventuell Konsole. Der Prototyp läuft im Browser.
- **Geschäftsmodell (Ziel):** Free-to-play mit ausschließlich kosmetischen Käufen.

---

## 2. Game-Design-Dokument

### 2.1 Spielgefühl und Säulen

| Säule | Bedeutung | Umsetzung im Prototyp |
|---|---|---|
| Präzision | Der erste Schuss im Stand trifft exakt. Fehler entstehen durch Bewegung oder Rückstoß, nicht durch Zufall. | **Umgesetzt** |
| Lesbarkeit | Freund und Feind sind sofort erkennbar, Geräusche sind ortbar, Fähigkeiten sind sichtbar und hörbar. | **Umgesetzt** (Leuchtstreifen in Team- oder Gegnerfarbe, HRTF-Ton, Geräusch-Anzeigen) |
| Taktik | Rauch, Blenden, Aufklärung, Rotation, Nachkontrolle. | **Umgesetzt** (Spieler und Bots) |
| Wirtschaft | Jede Runde ist eine Kaufentscheidung. | **Umgesetzt** |
| Fairness | Kosmetik ja, Vorteile nein. Bots nutzen nur faire Informationen. | **Umgesetzt** (Bots), Monetarisierung **geplant** |

### 2.2 Spielmodi

| Modus | Regeln | Stand |
|---|---|---|
| Rangliste | Bis 13, Seitenwechsel nach 12, Verlängerung. Zählt für die Wertung. | **Teilweise:** gegen Bots mit lokaler „Prototyp-Wertung“ (RP im Browser). Echte Online-Rangliste ist **geplant**. |
| Locker | Gleiche Regeln, keine Wertung. | **Umgesetzt** gegen Bots |
| Schnelles Spiel | Bis 5, Wechsel nach 4, 1.200 Startguthaben, kürzere Zeiten. | **Umgesetzt** gegen Bots |
| Einzelne Runde | Eine Runde mit 3.900 Guthaben zum Ausprobieren. | **Umgesetzt** |
| Training | Schießstand mit 6 Zielen (mit und ohne Weste), Statistik, unbegrenzt Munition und Guthaben. | **Umgesetzt** |
| Gegen Bots | Alle oben genannten Modi, 3 Schwierigkeiten. | **Umgesetzt** |
| Zuschauer | Nach dem eigenen Tod Mitspieler beobachten. | **Teilweise.** Zuschauen bei fremden Partien und ein Turnier-Beobachter sind **geplant**. |
| Benutzerdefiniert, Deathmatch, Aufwärmen | | **Geplant** |

### 2.3 Rangsystem (Ziel)

- **Stufen:** Schiefer → Basalt → Granit → Quarz → Obsidian → Kobalt → Nullpunkt. Jede Stufe hat 3 Unterstufen (300 RP pro Stufe).
- **Gewinn:** Sieg und Niederlage bestimmen den Großteil. Die persönliche Leistung macht ±6–8 RP aus, damit Teamspiel wichtiger bleibt als Statistik.
- **Online geplant:**
  - Verdeckte Spielstärke (Glicko-2 oder TrueSkill) und 5 Einstufungspartien.
  - Gruppen nur innerhalb von 2 Stufen.
  - Strafen für Verlassen.
  - Saisonende mit weichem Zurücksetzen.
- **Prototyp:** Wertung lokal im Browser.
  - +22/−18 RP plus Leistungsanteil.
  - Skaliert mit der Bot-Schwierigkeit.

---

## 3. Rundenregeln (exakte Werte des Prototyps)

| Wert | Rangliste/Locker | Schnelles Spiel |
|---|---|---|
| Teamgröße | 5 | 5 |
| Siege zum Partiegewinn | 13 | 5 |
| Seitenwechsel nach Runde | 12 | 4 |
| Kaufphase | 25 s | 15 s |
| Rundenzeit | 100 s | 85 s |
| Platzieren (halten) | 4 s | 4 s |
| Kern-Zeitzünder | 45 s | 40 s |
| Entschärfen (halten) | 7 s, Zwischenstand bei 3,5 s | 7 s, Zwischenstand bei 3,5 s |
| Rundenende-Pause | 6 s | 5 s |
| Startguthaben | 800 | 1.200 |

**Ablauf einer Runde:**

1. **Kaufphase.**
   - Alle stehen hinter Barrieren in ihrer Zone und kaufen.
   - Fähigkeiten sind gesperrt. Ausnahmen sind Fallen und Barrieren, die man aufstellen darf.
2. **Spielphase** mit 100 s.
   - Ein zufälliger Angreifer trägt den Kern.
   - Stirbt der Träger, fällt der Kern zu Boden. Nur Angreifer können ihn aufheben, und sie sehen ihn auf der Karte.
3. **Platzieren.**
   - Der Träger hält im Zielort die Benutzen-Taste 4 s lang und steht dabei still.
   - Das Geräusch ist in 30 m hörbar.
4. **Kern platziert.**
   - Die Rundenzeit wird durch den 45-s-Zünder ersetzt.
   - Der Signalton wird schneller (1 s → 0,5 s → 0,25 s → 0,12 s).
5. **Entschärfen.**
   - Ein Verteidiger hält 7 s lang.
   - Wird er unterbrochen, bleibt der Fortschritt ab 3,5 s erhalten, darunter fällt er auf 0.
   - Das Geräusch ist in 22 m hörbar.

**Siegbedingungen:**

| Ergebnis | Sieger |
|---|---|
| Alle Verteidiger ausgeschaltet | Angreifer |
| Kern gezündet (Explosion tötet alles im Umkreis von 14 m) | Angreifer |
| Alle Angreifer ausgeschaltet, bevor der Kern platziert ist | Verteidiger |
| Zeit abgelaufen ohne Platzierung | Verteidiger |
| Kern entschärft | Verteidiger |

Ist der Kern platziert, gewinnen die Verteidiger nur noch durch Entschärfen. Alle Angreifer auszuschalten reicht dann nicht mehr.

**Seitenwechsel nach Runde 12:** Guthaben (800), Ausrüstung und ultimative Punkte werden zurückgesetzt.

**Verlängerung bei 12:12:**

- Jede Runde gibt jedem Spieler 5.000 Guthaben.
- Nach jeder Runde wechseln die Seiten.
- Es braucht 2 Runden Vorsprung.
- Nach 4 Verlängerungsrunden ohne Vorsprung entscheidet die nächste Runde (Entscheidungsrunde).

### 3.1 Wirtschaft

| Ereignis | Guthaben |
|---|---|
| Rundensieg | +3.000 (an alle) |
| Niederlage | +1.900, +500 pro weitere Niederlage in Folge, max. 2.900 |
| Abschuss | +200 |
| Kern platziert (alle Angreifer, auch bei Niederlage) | +300 |
| Entschärfen (nur der Entschärfer) | +200 |
| Angreifer überlebt eine Niederlage durch Zeitablauf | kein Verlustbonus (verhindert „Waffe retten“ ohne Risiko) |
| Höchstbetrag | 9.000 |

- **Team-Kauf (umgesetzt).**
  - Bots planen pro Runde gemeinsam einen Kauf: Pistolenrunde, Sparrunde, Teilkauf oder Vollkauf. Grundlage sind das Teamguthaben und die Rundensituation.
  - Der Spieler sieht den Plan im Kaufmenü und kann ihn per Schnellkommunikation überstimmen (Sparrunde oder Vollkauf).
  - „Waffe anfordern“ lässt einen reichen Mitspieler einen Falke für dich kaufen.
- **Verkaufen:** Rechtsklick im Kaufmenü, nur innerhalb derselben Kaufphase.
- **Waffen fallen lassen und aufheben** ist **geplant**. Im Prototyp behält man die Waffe nur, wenn man überlebt.

### 3.2 Bewegung und Treffen

| Wert | Prototyp |
|---|---|
| Laufen / Gehen / Ducken | 5,4 / 2,9 / 2,0 m/s (× Waffengewicht) |
| Präzise unter | 1,3 m/s. Darüber wächst die Ungenauigkeit linear. |
| Sprung | 6 m/s nach oben, Schwerkraft 18 m/s², Stufen bis 0,46 m |
| Bremsen | 62 m/s². Gegenlenken stoppt in etwa 0,09 s. |
| Trefferzonen | Kopf (Kugel 0,15 m), Körper (Box), Beine (Box) |
| Westen | fangen 70 % des Schadens ab, bis die Westenpunkte verbraucht sind |
| Durchschuss | durch Holzkisten und Geländer, mit Schadensverlust je nach Material |

Gehen und Ducken sind lautlos. Laufen ist in 26 m hörbar.

---

## 4. Charaktere (Operatoren)

Alle Figuren, Namen, Geschichten und Fähigkeiten sind eigene Erfindungen.

- **C** und **Q** kauft man pro Runde.
- **E** ist die kostenlose Signatur-Fähigkeit mit Aufladezeit.
- **X** ist die ultimative Fähigkeit. Sie braucht Punkte: +1 pro Abschuss, Tod, Platzierung und Entschärfung.

### Vela Kross – Einstieg
- **Hintergrund:** Ehemalige Rettungstaucherin der Talsperre. Seit dem Nullpunkt-Unglück geht sie als Erste durch jede Tür.
- **Aussehen:** Leichte Panzerung, Schub-Rucksack mit zwei Düsen, orange Signalstreifen.
- **Art:** Schnell, direkt, ungeduldig.

| Taste | Fähigkeit | Kosten | Wirkung |
|---|---|---|---|
| C | Blendscheibe | 200, max. 2 | Geworfene Scheibe, blendet alle, die hinsehen. Prallt einmal ab. |
| Q | Schockfeld | 150, max. 1 | Feld (4 m) verlangsamt Gegner 4 s lang um 45 %. Sichtbar und hörbar. |
| E | Sprungmodul | gratis, 25 s | Kurzer Schub (7 m) in Laufrichtung. Laut. |
| X | Überlast | 7 Punkte | 10 s halbe Laufungenauigkeit. Das Sprungmodul lädt bei jedem Abschuss neu. |

**Konter:** Wegschauen bei Blendgeräusch. Schockfeld meiden oder abwarten. Das Sprungmodul verrät sie durch den Lärm.

### Juri Halden – Aufklärung
- **Hintergrund:** Früher Messtechniker im Staudamm. Kennt jede Leitung und jedes Echo im Beton.
- **Aussehen:** Antennen-Rucksack, Bogen-Werfer am Unterarm, grüne Leuchtpunkte.
- **Art:** Ruhig, genau, trockener Humor.

| Taste | Fähigkeit | Kosten | Wirkung |
|---|---|---|---|
| C | Horchwanze | 200, max. 1 | Stolperdraht (6 m), markiert Gegner beim Auslösen 2 s lang. Zerstörbar. |
| Q | Rauchsonde | 100, max. 1 | Kleiner Rauch (3,5 m) für 9 s. |
| E | Echo-Pfeil | gratis, 35 s | Pfeil pulst zweimal und zeigt Gegner in 12 m mit Sichtlinie 1 s lang. |
| X | Weitblick | 8 Punkte | 3 Pulse (45 m) zeigen Gegner 1 s lang auf der Minikarte. Gegner hören die Pulse. |

**Konter:** Draht abschießen. Hinter Deckung ohne Sichtlinie zum Pfeil bleiben.

### Mara Steiner – Kontrolle
- **Hintergrund:** Ingenieurin für Schleusentechnik. Steuert Nebel und Feuer wie früher Wasserstände.
- **Aussehen:** Zwei Kanister am Rücken, Schutzmaske, violette Ventile.
- **Art:** Kühl, planend, spricht in Zeitangaben.

| Taste | Fähigkeit | Kosten | Wirkung |
|---|---|---|---|
| C | Brandkanister | 250, max. 1 | Brandfläche (4 m) für 7 s, 30 Schaden pro Sekunde. |
| Q | Ablenker | 100, max. 1 | Erzeugt 7 s lang falsche Schritte und Schüsse. |
| E | Nebelwerfer | gratis, 2 Ladungen, 40 s | Setzt Rauch (4,5 m, 16 s) auf den Zielpunkt, bis 45 m. |
| X | Schleier | 7 Punkte | Rauchwand (20 m) in Blickrichtung für 14 s. |

**Konter:** Durch Rauch schießen, Feuer umgehen. Der Ablenker ist an fehlenden Treffern erkennbar.

### Okan Brand – Absicherung
- **Hintergrund:** Hat den Werksschutz geleitet, bis es kein Werk mehr gab. Hält Positionen, die andere aufgeben.
- **Aussehen:** Schwere Schulterplatte, Barriere-Generator am Gürtel, türkise Lampen.
- **Art:** Geduldig, beschützend, wenige Worte.

| Taste | Fähigkeit | Kosten | Wirkung |
|---|---|---|---|
| C | Sperrdraht | 150, max. 2 | Stolperdraht: verlangsamt um 45 % und zeigt den Gegner 3 s lang. |
| Q | Feldverband | 150, max. 1 | Heilt dich oder einen Verbündeten im Blick um 50 über 4 s. |
| E | Stahlbarriere | gratis, 45 s | Wand (5 × 3 m, 600 Leben) für 30 s. |
| X | Bollwerk | 7 Punkte | Zone (8 m) für 8 s: Verbündete darin nehmen 35 % weniger Schaden. |

**Konter:** Barriere zerschießen oder umgehen. Drähte vor dem Betreten suchen.

### Nia Sorel – Flexibel
- **Hintergrund:** Kurierin zwischen den Sektoren. Kann alles ein bisschen und improvisiert den Rest.
- **Aussehen:** Kapuze, Gürteltaschen, gelbe Leuchtstreifen, Störsender-Antenne.
- **Art:** Neugierig, frech, anpassungsfähig.

| Taste | Fähigkeit | Kosten | Wirkung |
|---|---|---|---|
| C | Splitterladung | 250, max. 1 | Sprengladung (5 m), bis 80 Schaden. |
| Q | Rauchkapsel | 100, max. 2 | Geworfener Rauch (4 m) für 12 s. |
| E | Ortungsimpuls | gratis, 40 s | Zeigt Gegner in 15 m mit Sichtlinie 1,5 s lang. |
| X | Störsender | 8 Punkte | 8 s lang: Gegner in 22 m können keine Fähigkeiten nutzen, ihre Minikarte ist gestört. |

**Konter:** Abstand halten, Störsender-Kuppel verlassen.

**Stand:** Alle 20 Fähigkeiten sind **umgesetzt**. Die Bots nutzen sie über eine Planung pro Runde.
**Platzhalter:** Die 3D-Figuren sind einfache prozedurale Modelle. Sprachaufnahmen, Animationen und eine Figurengalerie sind **geplant**.

---

## 5. Waffen und Granaten

Alle Waffen sind eigene Entwürfe ohne Vorbilder aus bestehenden Spielen. Der Schaden fällt mit der Entfernung ab; die Spalte zeigt die Werte bei 0 m, der ersten und der zweiten Abfallstufe.

| Waffe | Klasse | Preis | Schaden (Entfernung) | Kopf | Beine | Schuss/s | Magazin | Reserve | Nachladen | Durchschlag | Tempo | Stärke |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Funke | Pistole | gratis | 26 / 22 ab 18 m / 17 ab 35 m | ×3 | ×0,8 | 6,5 | 12 | 48 | 1,5 s | 0,4 | 100 % | Präzise beim ersten Schuss |
| Riegel | Schwere Pistole | 600 | 48 / 42 ab 20 m / 34 ab 40 m | ×3,2 | ×0,8 | 2,4 | 7 | 21 | 2,0 s | 0,8 | 100 % | Kopftreffer tötet ohne Weste |
| Wespe | Maschinenpistole | 1.500 | 25 / 21 ab 15 m / 17 ab 30 m | ×2,6 | ×0,8 | 13 | 30 | 90 | 2,1 s | 0,5 | 105 % | Treffsicher im Laufen |
| Brecher | Schrotflinte | 1.700 | 9 Kugeln × 15 / 10 ab 8 m / 5 ab 15 m | ×2 | ×0,8 | 1,1 | 6 | 18 | 2,6 s | 0,2 | 98 % | Festes Schrotmuster, kein Zufall |
| Falke | Sturmgewehr | 2.900 | 36 / 32 ab 30 m / 29 ab 50 m | ×4 | ×0,8 | 9,8 | 25 | 75 | 2,4 s | 1,6 | 94 % | Allrounder, Kopftreffer tötet mit leichter Weste |
| Lanze | Präzisionsgewehr | 4.600 | 145 / 140 ab 60 m | ×2 | ×0,85 | 0,75 | 5 | 15 | 3,4 s | 2,6 | 86 % | Ein Oberkörpertreffer reicht fast immer, Zielfernrohr 2,6× |

**Rückstoß:**

- Jede automatische Waffe hat ein festes Muster pro Schuss: zuerst nach oben, dann nach links und rechts.
- Das Muster erholt sich nach einer Feuerpause.
- Im Training sieht man es an der Wand (Einschusslöcher).

**Ungenauigkeit:**

- Sie entsteht nur durch Laufgeschwindigkeit, Sprung oder unvergrößertes Zielfernrohr.
- Im Stand gibt es **keine Zufallsstreuung**.

**Westen:**

| Weste | Preis | Punkte |
|---|---|---|
| Leicht | 400 | 25 |
| Schwer | 1.000 | 50 |

Beide fangen 70 % des Schadens ab.

**Granaten:** höchstens 3 insgesamt.

| Granate | Preis | Max. | Wirkung |
|---|---|---|---|
| Rauchgranate | 300 | 1 | Rauch 4,8 m für 17 s, blockiert Sicht (auch für Bots) |
| Blendgranate | 250 | 2 | Bis 2,6 s blind, abhängig von Blickwinkel und Abstand |
| Splittergranate | 300 | 1 | 6,5 m Radius, bis 98 Schaden, Deckung schützt |
| Brandgranate | 450 | 1 | Fläche 4 m für 7 s, 32 Schaden pro Sekunde |
| Lärmgranate | 150 | 1 | 7 s falsche Schussgeräusche |

**Stand:** **Umgesetzt** mit prozeduralen Platzhalter-Modellen und synthetischen Geräuschen. Echte Modelle, Animationen und aufgenommene Sounds sind **geplant**.

---

## 6. Karte „Talsperre“ (umgesetzt) und zwei weitere Karten (beschrieben)

### 6.1 Talsperre – Skizze (1 Zeichen = 2 × 2 m, Norden oben)

```
############################################
###############dddddddddddddd###############   d = Verteidiger-Zone (Spawn)
########.......dddddddddddddd.......########
########.......ddcddddddddcdd.......########
########.......dddddddddddddd.......########
########.......dddddddddddddd.......########
##33321........#####....#####.......wwwwww##   1/2/3 = Podest (0,4/0,8/1,2 m)
##33321........#####....#####.......wwwwww##   w = Wasserbecken mit Geländer
##.............#####....#####.............##
##....tt.....C.#####....#####....CC.....c.##   t = Turbine, C = Container
##....tt.....C.#####....#####....CC.......##   c = Holzkiste (durchschießbar)
##p............#####....#####.c..CC.......##   p = Pfeiler
##........tt..p#####....#####....CC.......##
##........tt...#####....#####........CC...##   A = Turbinenhalle (Spalten 5–13, Zeilen 12–17)
##.c...........#............#........CC...##   B = Schleusenhof (Spalten 29–36, Zeilen 9–16)
##..........c..#.C.......p..#..c......2333##
##.......c........C..................12333##   ← Verbindungsgang A–Mitte–B
##................C..cc...............2333##
######..#######..........C...########..#w###   ← „Tor A“ und „Tor B“
######..########..p......C..#########..#w###
###......#######..........C.#######.....w###
###......#######11..........#######.....w###
###....CC##########......##########.....w###
###......##########......##########CC...w###
###......##########......##########.....w###   linker Gang = A-Zufahrt
###......##########c.....##########.....w###   Mitte = Leitstand-Gang
###......##########......##########.....w###   rechter Gang = B-Zufahrt am Kanal
#######..##########......##########.....w###
#######..##########..##..##########.....w###   ← „Knick“ (A-Zufahrt)
#######..##########..##..##########.....w###
###.....c##########......##########..c..w###
###......##########......##########.....w###
###.c....##########.....c##########.....w###
###......##########......##########.....w###
###......##########......##########.....w###
###............####......####............###
###............####......####............###
###...........aaaaaaaaaaaaaaaa...........###   a = Angreifer-Zone (Spawn)
###...........aaaaaaaaaaaaaaaa...........###
###...........aaaaaaaaaaaaaaaa...........###
##############aacaaaaaaaaaacaa##############
##############aaaaaaaaaaaaaaaa##############
##############aaaaaaaaaaaaaaaa##############
############################################
```

### 6.2 Routen und Laufzeiten (Laufen 5,4 m/s, gemessen auf dem Wegnetz)

| Route | Weg | Zeit ca. |
|---|---|---|
| Angreifer → A über A-Zufahrt und Knick | ~62 m | 11–12 s |
| Angreifer → B über Kanal-Zufahrt | ~63 m | 11–12 s |
| Angreifer → Mitte → Verbindungsgang | ~49 m bis zur Gangmitte | 9 s |
| Verteidiger → A | ~38 m | 7 s |
| Verteidiger → B | ~31 m | 6 s |
| Rotation A ↔ B (über Verbindungsgang) | ~52 m | 10 s |

**Designabsicht:**

- Verteidiger sind etwa 5 s früher am Zielort und sollen Positionen einnehmen können. Zu B sind sie etwas schneller, dafür ist A als Zielort leichter zu halten.
- Angreifer gewinnen Zeit durch Rauch und Druck über die Mitte, weil die Mitte beide Zielorte bedroht.
- Die Container in der Mitte unterbrechen die lange Sichtlinie A↔B.
- Die Tore A und B zwingen Angreifer, über enge Eingänge zu kommen. Dort wirken Rauch und Blendung.

### 6.3 Zielorte

- **A – Turbinenhalle:** Metallboden (laute Schritte), zwei Turbinen als harte Deckung, Podest im Westen als Höhenvorteil. Platzierorte hinter den Turbinen. Verteidiger kommen aus dem Norden und über den Verbindungsgang.
- **B – Schleusenhof:** Container-Reihe in der Mitte, Wasserbecken mit durchschießbarem Geländer, Podest im Osten. Platzierorte zwischen den Containern. Nachkontrolle von Norden und vom Kanal aus möglich.

### 6.4 Weitere Karten (nur beschrieben, **nicht gebaut**)

**„Hochofen“ – Stahlwerk, 2 Zielorte, vertikal**

- **Aufbau:**
  - A liegt in der Gießhalle mit einer Kranbahn als zweiter Ebene.
  - B liegt im Schrottlager mit verschiebbaren Containerstapeln.
  - Die Mitte ist ein Förderbandtunnel, der beide Zielorte unterläuft.
- **Besonderheit:** Durchschussbare Blechwände machen Durchschüsse zum Kernthema.
- **Laufzeiten:** Angreifer 15 s zu A, 12 s zu B. Verteidiger 8 s zu A und B.

**„Nordkai“ – Containerhafen bei Nacht, 2 Zielorte, offen**

- **Aufbau:**
  - A liegt auf einem Frachtschiff (Deck und Laderaum).
  - B liegt an der Zollhalle.
  - Lange Sichtlinien über das Kai werden durch Kranlichter in Kegeln beleuchtet.
- **Besonderheit:** Dunkle Zonen belohnen Aufklärungsfähigkeiten. Taschenlampen sind geplant.
- **Laufzeiten:** Etwa 14 s für Angreifer und 8 s für Verteidiger zu beiden Zielorten.

---

## 7. Benutzeroberfläche und Steuerung

### 7.1 Bildschirme (Stand)

| Bildschirm | Inhalt | Stand |
|---|---|---|
| Hauptmenü | Logo, Wertung, Spielen, Einstellungen, Steuerung, „Was ist umgesetzt?“ | **Umgesetzt** |
| Modus-Auswahl | 5 Modi, Bot-Schwierigkeit, Grafikqualität | **Umgesetzt** |
| Charakterwahl | 5 Operatoren, Rolle, Geschichte, alle 4 Fähigkeiten mit Kosten, 3D-Vorschau | **Umgesetzt** |
| Kaufmenü | Kategorien, Preise, Werte, Empfehlungen, Team-Guthaben und -Plan, Waffe anfordern, Verkaufen per Rechtsklick | **Umgesetzt** |
| HUD | Teamstatus mit Lebensbalken, Punktestand, Timer (Kern-Timer nach Platzierung), Leben, Weste, Munition, Waffenplätze, Granaten, Fähigkeiten mit Ladung und Aufladung, ultimative Punkte, Minikarte, Abschussliste, Treffer-Marker (Kopf/Abschuss), Schadensrichtung, Geräusch-Anzeigen, Ziel-Markierungen (A/B/Kern mit Entfernung), Fortschrittsbalken Platzieren/Entschärfen mit Zwischenstand, Hinweise, Banner, Untertitel | **Umgesetzt** |
| Punktetafel (Tab) | Wertung, Abschüsse, Tode, Vorlagen, Schaden, Kopfquote, erste Abschüsse, Platzierungen und Entschärfungen, Guthaben (nur eigenes Team) | **Umgesetzt** |
| Pause | Weiterspielen, Einstellungen, Partie verlassen | **Umgesetzt** |
| Ergebnis | Sieg/Niederlage, Rundenverlauf, Statistik, Wertungsänderung | **Umgesetzt** |
| Freunde, Gruppe, Shop, Spielerprofil, Wiederholungen | | **Geplant** |

### 7.2 Standard-Steuerung (alle Tasten frei belegbar)

| Aktion | Taste | Controller |
|---|---|---|
| Bewegen | W A S D | linker Stick |
| Zielen / Schießen | Maus / Linksklick | rechter Stick / RT |
| Zielfernrohr | Rechtsklick | LT |
| Springen / Ducken / Gehen | Leertaste / V / Umschalt | A / B |
| Nachladen | R | X |
| Benutzen (Kern) | F (halten) | Y |
| Hauptwaffe / Pistole / Granate wählen | 1 / 2 / 3, Mausrad | – |
| Granate werfen | G | Steuerkreuz links |
| Fähigkeiten | C, Q, E, X | Steuerkreuz hoch (C), LB (Q), RB (E), Steuerkreuz runter (X) |
| Kaufmenü | B | Steuerkreuz rechts |
| Punktetafel | Tab (halten) | Select |
| Schnellkommunikation | T, dann 1–6 | – |
| Markieren | Z | – |
| Pause | Esc | Start |

Ducken liegt auf V statt Strg, weil Strg+W im Browser den Tab schließt. In der Steam-Version wird es Strg sein.

### 7.3 Barrierefreiheit (umgesetzt)

- Alle Tasten neu belegbar, Halten oder Umschalten für Ducken und Gehen, Controller-Unterstützung.
- Maus- und Controller-Empfindlichkeit, Sichtfeld 70–110°.
- Gegnerfarbe für Farbschwächen: Rot, Gelb oder Magenta. Wirkt auf Figuren, Minikarte und HUD.
- Fadenkreuz in Farbe und Größe einstellbar.
- Textgröße 85–135 %, Größe der Minikarte, Minikarte drehend oder fest.
- Untertitel für wichtige Geräusche (Platzieren, Entschärfen) und sichtbare Geräusch-Anzeigen. Gezeigt werden Richtung und Art der gegnerischen Geräusche.
- „Bewegung reduzieren“ schaltet Kamerawackeln, Neigen und Waffenschwanken ab.
- Getrennte Lautstärken für Gesamt, Effekte und Musik.

**Geplant:** Vorlesen der Menüs, Mono-Ton, hoher Kontrast für das ganze HUD, Sprach-zu-Text für Sprachchat.

---

## 8. Technischer Plan

### 8.1 Prototyp (vorhanden)

- **Technik:**
  - Browser, Three.js 0.160 als ES-Module, kein Build-Schritt.
  - Spiellogik in reinem JavaScript, ohne Grafikabhängigkeit. Sie läuft auch ohne Grafik in Node.js, was für Simulationen und Balancing genutzt wird.
- **Grafik:**
  - Physikalisch basierte Materialien mit prozeduralen Texturen (Farbe, Normalen, Rauheit).
  - Himmel mit Umgebungslicht, ACES-Tonwerte, weiche Schatten.
  - Umgebungsverdeckung (GTAO, Stufe „Hoch“), Bloom, SMAA.
  - Eigene Kamera für die Waffe in der Hand.
- **Ton:** Web Audio mit HRTF-Raumklang. Alle Klänge werden synthetisch erzeugt (keine Samples). Entfernte Schüsse klingen dumpfer.
- **Module:**

| Modul | Aufgabe |
|---|---|
| `config` | Werte |
| `map` | Raster, Zielorte, Wegfindung (A*) |
| `physics` | AABB-Kollision, Strahltests |
| `actors` | Bewegung, Waffen, Treffer |
| `abilities` | Fähigkeiten und Granaten |
| `game` | Runden, Wirtschaft, Kern, Wahrnehmung |
| `bots` | Team-KI und Einzel-KI |
| `world` / `models` / `fx` / `render` | Grafik |
| `audio` | Ton |
| `ui` / `input` / `settings` / `main` | Oberfläche, Eingabe, Einstellungen, Einstieg |

### 8.2 Bots (umgesetzt)

**Team-KI:**

- **Angriff:**
  - Plant pro Runde den Zielort, gewichtet nach Erfolg in früheren Runden.
  - Setzt optional einen Flankierer ein.
  - Ablauf: sammeln, dann mit Rauch und Blenden ausführen, dann nach dem Platzieren Positionen halten.
- **Verteidigung:**
  - Verteilt die Spieler auf Positionen (A, B, Mitte).
  - Rotiert nur bei bestätigtem Druck: mehrere gesehene Gegner oder mehrere bekannte nahe Gegner.
  - Nachkontrolle mit Fähigkeiten nach einer Platzierung.
- **Wissen:** Nur faire Informationen:
  - eigene Sicht in einem Sichtkegel mit Sichtlinie (Rauch blockiert),
  - Gehör (Reichweiten wie beim Spieler, ungenaue Position),
  - Aufdeckungen durch Fähigkeiten.
- **Gemeinsam:** Das Team teilt Wissen wie über Funk.

**Einzel-KI:**

- **Zielen:** Reaktionszeit, Zielfehler, der mit der Zeit kleiner wird, begrenzte Drehgeschwindigkeit.
- **Schießen:** Rückstoßausgleich je nach Stufe, Feuerstöße, Gegenlenken zum Anhalten vor dem Schuss, Vorzielen auf bekannte Ecken.
- **Verhalten:** Rückzug zum Nachladen, Ausweichen bei Hängenbleiben.

**Schwierigkeiten:**

| Stufe | Reaktion | Zielfehler | Kopfanteil |
|---|---|---|---|
| Leicht | 0,6 s | 4,5° | 10 % |
| Normal | 0,38 s | 2,4° | 30 % |
| Schwer | 0,24 s | 1,3° | 45 % |

**Simulation:** In 50 Bot-gegen-Bot-Runden (Stufe „Normal“) gewannen die Angreifer 49 % der Runden. Die ersten Abschüsse waren mit 29 zu 28 ausgeglichen, und kein Bot blieb hängen.

### 8.3 Ziel-Technik für die Steam-Version (geplant)

- **Engine:** **Unreal Engine 5.**
  - Nanite und Lumen für glaubwürdige Beton- und Stahlwelten.
  - Gameplay Ability System für Fähigkeiten.
  - Bewährte Netzwerk-Replikation, Steam-Online-Subsystem.
  - Alternative ist Unity HDRP mit Netcode, das wäre aber mehr Eigenarbeit beim Netzwerk.
- **Inhalte:**
  - Eigene Modelle (Blender, Substance), lizenzierte Bibliotheken (z. B. Quixel/Fab, Mixamo für erste Animationen).
  - Ton: eigene Aufnahmen und Foley.
  - **Keine** übernommenen Inhalte aus anderen Spielen.
- **Netzwerk (geplant):**
  - Server-autoritativ mit 128 Ticks/s. Der Client sagt Bewegung voraus und gleicht ab.
  - Treffer werden auf dem Server mit Zeitrückrechnung geprüft (Lag-Ausgleich, max. 200 ms).
  - Dedizierte Server in Regionen (EU, NA, …).
  - Matchmaking-Dienst mit Spielstärke und Ping. Wiederverbinden nach Abbruch.
  - Verlassen-Strafen. Wiederholungsdateien als Eingabe- und Zustandsaufzeichnung.
- **Anti-Cheat (geplant, im Prototyp nicht vorhanden):**
  - Server-Autorität ist die Grundlage: Der Client entscheidet nichts über Treffer oder Guthaben.
  - Gegner werden nur übertragen, wenn sie potenziell sichtbar sind (Sichtbarkeits-Filter gegen Wallhacks).
  - Kernel-naher Schutz über eine etablierte Lösung (z. B. Easy Anti-Cheat oder BattlEye, beide für Steam nutzbar).
  - Statistische Auffälligkeiten (Zielverhalten, Reaktionszeiten) werden auf dem Server ausgewertet.
  - Meldesystem mit Prüfung.
- **Datenschutz:** DSGVO-konform, minimale Datenspeicherung, Altersfreigabe (USK) einplanen.

### 8.4 Ton-Plan (geplant)

- Jede Waffe hat eine eigene Klangsignatur mit Nah- und Fernklang und Hall je nach Raum (Halle oder Gang).
- Schritte sind je nach Boden unterschiedlich (Beton, Blech, Wasser) und beim Gehen leiser. Das Prinzip ist im Prototyp umgesetzt.
- Fähigkeiten haben gut unterscheidbare Ansagen. Operator-Sprachzeilen gibt es für Sicht, Abschuss und Fähigkeit.
- Die Musik ist zurückhaltend: Menü, Rundenbeginn und die letzten 10 s. In Duellen gibt es keine Musik.

### 8.5 Monetarisierung (geplant, nur Kosmetik)

- Waffen-Designs, Operator-Outfits, Anhänger, Sprays, Kartenrahmen.
- Saison-Pass mit kostenlosem und kostenpflichtigem Pfad.
- **Kein** Vorteil durch Geld, keine Lootboxen mit Zufall (feste Preise, direkt sichtbarer Inhalt).
- Alle Operatoren lassen sich kostenlos durch Spielen freischalten.

### 8.6 Qualitätssicherung und Balancing

- **Automatisch (vorhanden):**
  - Kopflose Bot-Simulation in Node.js: Siegquote pro Seite, erste Abschüsse, festhängende Bots.
  - Browser-Test mit Playwright (Menü, Kauf, Runde, Zuschauen, Ergebnis), ohne Laufzeitfehler.
- **Kennzahlen (Ziel):**
  - Angriffs- und Verteidigungs-Rundenquote zwischen 45–55 % pro Zielort.
  - Wahlrate pro Operator 10–30 %.
  - Keine Waffe über 45 % aller Abschüsse bei Vollkauf.
  - Durchschnittliche Zeit bis zum Tod im Bereich 250–500 ms.
- **Checkliste vor jeder Version:**
  - Alle Modi bis zum Ergebnis spielen.
  - Seitenwechsel und Verlängerung erzwingen.
  - Kern fallen lassen, aufheben, platzieren und entschärfen (mit Zwischenstand).
  - Jede Fähigkeit einmal einsetzen.
  - Tastenbelegung und Farbschwäche-Modus prüfen.
  - 60 FPS auf der Ziel-Hardware.
- **Geplant:**
  - Telemetrie (Todespositionen als Heatmap, Kaufverhalten).
  - Closed Beta über Steam Playtest.

---

## 9. Annahmen und offene Entscheidungen

**Getroffene Annahmen:**

1. Der Prototyp läuft im Browser, damit er sofort und ohne Installation spielbar ist. Die finale Version wird mit UE5 gebaut.
2. Rundenzeiten und Wirtschaftswerte sind an bewährte Genre-Konventionen angelehnt, aber eigene Werte. Sie werden durch Tests weiter abgestimmt.
3. Die Westen fangen pauschal 70 % ab. Das ist einfacher zu lesen als Durchschlagsklassen.
4. Ult-Punkte gibt es auch für den eigenen Tod. Das ist ein Aufholmechanismus für schwächere Spieler.
5. Im Prototyp gibt es kein Friendly Fire, und Waffen fallen nicht zu Boden.
6. Ducken liegt im Browser auf V (siehe 7.2).
7. Grafik ist im Prototyp prozedural (keine heruntergeladenen Modelle). Echter Fotorealismus braucht UE5 und professionelle Assets.

**Offene Entscheidungen:**

- Endgültiger Name und Markenprüfung. „Sektor Null“ ist ein Arbeitstitel.
- Free-to-play oder günstiger Kaufpreis mit Kosmetik?
- Sollen Operatoren pro Team nur einmal wählbar sein? Im Prototyp hat jedes Team je 1 von jedem.
- Wie viele Operatoren zum Start: 5 oder 8–10?
- Ranglisten-Gruppengrößen (Solo, Duo, 5er-Gruppe) und Strafsystem.
- Server-Tickrate 64 oder 128 (Kostenfrage).
- Plattformen jenseits von PC.
- Budget für 3D-Modelle, Animation und Ton (größter Kostenblock nach dem Netzwerk).

---

## 10./11. Prototyp und Startanleitung

Der spielbare Prototyp liegt in `sektor-null/game/`. Die Startanleitung steht in `sektor-null/README.md`.

## 12. Umgesetzt und fehlend

Diese Liste steht auch in `README.md` und im Spiel unter „Was ist umgesetzt?“.

### Tatsächlich umgesetzt (im Browser spielbar)

- Bewegung: Laufen, Gehen, Ducken, Springen, Stufen, Kollision, Gegenlenken.
- Schießen:
  - 6 Waffen, feste Rückstoßmuster, Ungenauigkeit nur bei Bewegung.
  - Trefferzonen, Schadensabfall, Durchschuss, Westen.
  - Nachladen, Waffenwechsel, Zielfernrohr.
- 5 Granatentypen.
- 5 Operatoren mit 20 Fähigkeiten und ultimativen Punkten.
- Kompletter Rundenablauf:
  - Kaufphase mit Barrieren, Kern tragen, fallen lassen, aufheben, platzieren und entschärfen (mit Zwischenstand).
  - Zünder, Explosion, alle Siegbedingungen.
- Partie: Seitenwechsel, Verlängerung mit Entscheidungsrunde, Ergebnis.
- Wirtschaft: Prämien, Verlustbonus-Serie, Team-Kaufplan, Waffe anfordern, Verkaufen.
- Bots mit 3 Stufen, Teamplanung, fairer Wahrnehmung, Fähigkeitseinsatz und Reaktion auf Befehle des Spielers.
- 5 Modi: Rangliste mit lokaler Wertung, Locker, Schnell, Einzelrunde, Training mit Statistik.
- Karte „Talsperre“ mit 2 Zielorten, 3 Wegen, Verbindungsgang, Beschilderung.
- Vollständiges HUD, Kaufmenü, Punktetafel, Pause, Ergebnis, Schnellkommunikation, Markieren, Zuschauen nach dem Tod.
- Einstellungen und Barrierefreiheit wie in 7.3 beschrieben. Sie werden im Browser gespeichert.
- Raumklang, synthetische Geräusche, ruhige Menümusik.
- Grafik: PBR, Schatten, Umgebungsverdeckung, Bloom, Kantenglättung, 3 Qualitätsstufen.

### Fehlt noch (geplant)

- **Online-Mehrspieler, Server, Matchmaking, Konten, echte Rangliste** – nicht vorhanden.
- **Anti-Cheat** – nicht vorhanden, nur als Plan (8.3).
- Waffen fallen lassen und aufheben, Türen, Zerstörung.
- Zuschauermodus für fremde Partien, Wiederholungen, Killcam.
- Professionelle 3D-Figuren, Animationen (aktuell einfache Gelenkfiguren), Waffenmodelle, Sprachausgabe, aufgenommene Sounds, Musik.
- Karten „Hochofen“ und „Nordkai“.
- Shop, Kosmetik, Saison-Pass, Profil, Freunde, Gruppen.
- Steam-Anbindung (Erfolge, Overlay, Workshop), Lokalisierung in weitere Sprachen.
- Vorlesefunktion, Mono-Ton, Kontrastmodus.
