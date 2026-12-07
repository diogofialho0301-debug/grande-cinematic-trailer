# Sektor Null – spielbarer Prototyp

Taktischer 5-gegen-5-Shooter, als Browser-Prototyp gegen Bots spielbar.

Das vollständige Design-Dokument liegt in [`docs/GDD.md`](docs/GDD.md). Es enthält Regeln, Charaktere, Waffen, die Karte, die Oberfläche, den Technik-Plan, Annahmen und offene Punkte.

## Starten

Der Prototyp ist eine statische Webseite ohne Build-Schritt. Weil er ES-Module nutzt, muss er über einen lokalen Webserver laufen. Ein Doppelklick auf `index.html` funktioniert nicht.

```bash
cd sektor-null/game
python3 -m http.server 8000
# dann im Browser öffnen: http://localhost:8000
```

Alternativ: `npx serve sektor-null/game`

- **Browser:** Aktueller Chrome, Edge oder Firefox mit Grafikbeschleunigung.
- **Internet:** Three.js wird beim ersten Laden von `cdn.jsdelivr.net` geholt, dafür ist eine Internetverbindung nötig.
- **Grafikqualität:** „Niedrig“ ist für Laptops gedacht, „Hoch“ schaltet die Umgebungsverdeckung ein.

## Erste Schritte

1. Unter **Spielen** einen Modus wählen. Für den Anfang eignen sich *Training* oder *Schnelles Spiel*.
2. Einen **Operator** wählen und **Partie starten** klicken.
3. In der Kaufphase mit **B** kaufen.
4. Als Angreifer den Kern zu **A** oder **B** bringen und dort **F** halten. Als Verteidiger den platzierten Kern finden und **F** halten.
5. Mit **T** das Team steuern, zum Beispiel mit „Wir gehen A“ oder „Sparrunde“.

| Taste | Aktion |
|---|---|
| W A S D | Bewegen |
| Maus | Zielen und schießen |
| Rechtsklick | Zielfernrohr |
| Leertaste | Springen |
| V | Ducken |
| Umschalt | Gehen (leise) |
| R | Nachladen |
| 1 / 2 / 3 | Waffe und Granate wählen |
| G | Granate werfen |
| C / Q / E / X | Fähigkeiten |
| B | Kaufmenü |
| Tab | Punktetafel |
| T | Schnellkommunikation |
| Z | Markieren |
| Esc | Pause |

Alle Tasten sind im Menü unter **Steuerung** frei belegbar. Controller werden unterstützt.

## Projektstruktur

```
sektor-null/
  README.md           diese Datei
  docs/GDD.md         Game-Design-Dokument
  game/
    index.html        Bildschirme und HUD
    css/game.css      Gestaltung
    js/config.js      alle Spielwerte (Modi, Wirtschaft, Waffen, Operatoren, Bots)
    js/map.js         Karte als Raster, Zielorte, Wegfindung
    js/physics.js     Kollision und Strahltests
    js/actors.js      Bewegung, Waffen, Treffer, Kauf
    js/abilities.js   Fähigkeiten und Granaten
    js/game.js        Runden, Kern, Wirtschaft, Wahrnehmung
    js/bots.js        Team-KI und Bot-Verhalten
    js/world.js       3D-Welt
    js/models.js      Operatoren, Waffen, Kern
    js/textures.js    prozedurale PBR-Texturen
    js/fx.js          Effekte
    js/render.js      Renderer und Nachbearbeitung
    js/audio.js       Raumklang (synthetisch)
    js/ui.js          HUD, Menüs, Kaufmenü, Tafel, Ergebnis
    js/input.js       Tastatur, Maus, Controller
    js/settings.js    Einstellungen und Tastenbelegung
    js/main.js        Einstieg und Bildschleife
```

Die Spiellogik (`config`, `map`, `physics`, `actors`, `abilities`, `game`, `bots`) braucht keine Grafik. Sie lässt sich in Node.js ohne Browser simulieren, zum Beispiel für Balancing-Tests.

## Umgesetzt

- Bewegung mit Laufen, Gehen, Ducken, Springen, Stufen und Gegenlenken.
- Präzises Schießen:
  - 6 Waffen mit festen Rückstoßmustern.
  - Keine Zufallsstreuung im Stand.
  - Trefferzonen, Schadensabfall, Durchschuss, Westen.
- 5 Granatentypen sowie 5 Operatoren mit je 4 Fähigkeiten (C/Q/E/X) und ultimativen Punkten.
- Rundenablauf:
  - Kaufphase, Energiekern tragen, fallen lassen, aufheben, platzieren und entschärfen (mit Zwischenstand).
  - Zünder.
  - Partie bis 13 mit Seitenwechsel nach 12 und Verlängerung.
- Wirtschaft mit Siegprämie, steigendem Verlustbonus, Abschussprämie, Team-Kaufplan, „Waffe anfordern“ und Verkaufen.
- Bots:
  - 3 Schwierigkeiten und Teamplanung.
  - Faire Wahrnehmung: Sicht, Gehör und Aufdeckung, kein Durch-Wände-Sehen.
  - Rotation, Nachkontrolle und Fähigkeiten.
- Modi: Rangliste (lokale Prototyp-Wertung), Locker, Schnelles Spiel, Einzelne Runde, Training.
- Karte „Talsperre“ mit 2 Zielorten und 3 Wegen.
- Komplettes HUD, Minikarte, Kaufmenü, Punktetafel, Pause, Ergebnis, Schnellkommunikation, Markieren, Zuschauen nach dem Tod.
- Barrierefreiheit:
  - Tastenbelegung, Empfindlichkeit, Sichtfeld.
  - Gegnerfarbe für Farbschwächen, Fadenkreuz, Textgröße.
  - Untertitel, sichtbare Geräusche, „Bewegung reduzieren“, Umschalten statt Halten, Controller.

## Noch nicht umgesetzt

- **Kein Online-Mehrspieler.** Es gibt keine Server, kein Matchmaking, keine Konten und keine echte Online-Rangliste.
- **Kein Anti-Cheat.** Er existiert nur als Konzept im Design-Dokument.
- Waffen fallen nicht zu Boden. Türen, Zerstörung, Wiederholungen und Killcam fehlen.
- Grafik, Figuren, Animationen und Ton sind **prozedurale Platzhalter**. Es gibt keine professionellen Modelle, Sprachaufnahmen oder Musik.
- Die zwei weiteren Karten („Hochofen“, „Nordkai“) sind nur beschrieben.
- Shop, Kosmetik, Profil, Freunde und Steam-Anbindung fehlen.

## Bekannte Grenzen

- Die Leistung hängt stark von der Grafikkarte ab. Bei Rucklern die Qualität „Niedrig“ wählen.
- Zeigersperre: Klick ins Bild fängt die Maus, Esc öffnet die Pause.
- Die Prototyp-Wertung wird nur im lokalen Browser-Speicher abgelegt.
