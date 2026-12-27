# Hilfe

[English](../en/help.md) · **Deutsch** · [Inhalt](README.md)

Das Fragezeichen in den Einstellungen öffnet kurze Hilfen mit Suche:

<img src="../images/de/help.webp" width="380" alt="Hilfe in HorizonView">

## Häufige Fragen

| Frage | Antwort |
|---|---|
| Ich sehe keinen Stift. | Bearbeiten können nur Admins von Home Assistant. |
| Ein Gerät fehlt. | HorizonView zeigt alles, was Home Assistant kennt. Richte es zuerst dort ein. |
| Räume sind leer. | Ordne die Geräte in Home Assistant einem Bereich zu und lade HorizonView neu. |
| Ein Gerät wurde umbenannt. | Einstellungen → **Fehlende Geräte**. Dort ersetzt du es überall auf einmal. |
| An der Wand sieht es verzerrt aus. | Einstellungen → **Größe und Bildschirm** → **Automatisch einpassen** |
| Das Tablet ist langsam. | Einstellungen → **Größe und Bildschirm** → Effekte **Sparsam** |
| Bilder zu Filmen fehlen. | Dafür brauchst du einen eigenen kostenlosen Schlüssel von TMDB. Trage ihn unter Einstellungen → **Sichern, Sprache und Code** → **Schlüssel für Bilder und Karten** ein. |
| Das Livebild der Kamera kommt verzögert. | Tippe auf „leicht verzögert“, dort steht der Grund. Oft hilft H.264 in den Einstellungen der Kamera. |
| Die Seite geht nach eigenem Code nicht mehr. | Öffne die Adresse mit `?safe=1` am Ende. |
| Ich habe die PIN vergessen. | Siehe [Schutz und PIN](wall.md#schutz-und-pin) |

## Mein Gerät wird nicht erkannt

1. Öffne in HorizonView die Hilfe → **Mein Gerät wird nicht erkannt** → **Gerät melden**.
2. Speichere die Datei. Sie enthält Marke, Modell und die Art der Sensoren, aber keine Messwerte, Namen, Räume, Adressen oder Seriennummern.
3. Schau sie kurz durch und hänge sie an eine [neue Meldung](https://github.com/Darkdevil2385/HorizonView/issues/new/choose). Dafür brauchst du ein Konto bei GitHub, und die Meldung ist öffentlich.

HorizonView verschickt nichts von selbst.

## Welche Daten verlassen mein Zuhause?

Nur, was eine Karte braucht, die du benutzt: Kartenbilder, Regenradar, Pollen und Luftwerte, Wetterwarnungen sowie Bilder zu Filmen und Spielen. Für Pollen und Warnungen geht dein Standort auf wenige Kilometer gerundet an Open-Meteo und den Deutschen Wetterdienst. Einstellungen → **Sichern, Sprache und Code** → **Wetterdienste** schaltet das ab.

## Einen Fehler melden

Geht im Programm etwas schief, erscheint bei Admins ein kleines Fenster:

<img src="../images/de/trouble.webp" width="380" alt="Fenster mit einem Fehler">

1. Tippe auf **Ansehen und melden** und schreibe kurz dazu, was du gemacht hast.
2. Schau die Meldung durch. Namen, Geräte und Adressen sind schon entfernt, du kannst alles ändern.
3. **Bei GitHub melden** öffnet das ausgefüllte Formular. Erst dort schickst du es ab. Dafür brauchst du ein Konto, und die Meldung ist öffentlich.

Das Fenster schaltest du unter Einstellungen → **Sichern, Sprache und Code** → **Fehlermeldungen** ab. Dort stehen auch die letzten Fehler.

Für alles andere: [Neue Meldung](https://github.com/Darkdevil2385/HorizonView/issues/new/choose) auf GitHub. Hilfreich sind die Version (Einstellungen → **Sichern, Sprache und Code**), das Gerät und der Browser.
