# In eine andere Sprache übersetzen

[English](../en/translate.md) · **Deutsch** · [Inhalt](README.md)

Deutsch und Englisch gehören fest zu HorizonView. Jede andere Sprache kannst du selbst dazunehmen, direkt im Browser. Das geht nur als Admin von Home Assistant.

![Übersetzen in HorizonView](../images/de/translate.webp)

## Anfangen

1. Einstellungen → **Sichern, Sprache und Code** → **Andere Sprache übersetzen**
2. Wähle deine Sprache. Fehlt sie in der Liste, trage ihr Kürzel ein, zum Beispiel `is` für Isländisch. Rund 300 Wörter wie „Speichern“ oder „Geöffnet“ bringt dein Home Assistant schon mit, sie sind gleich eingetragen.
3. Links steht der vorhandene Text, rechts schreibst du deinen. Gespeichert wird von selbst.
4. **Sprache verwenden** stellt HorizonView auf deine Sprache um.

Du musst nicht alles übersetzen. Was noch fehlt, erscheint auf Englisch. Zuerst kommen die Texte, die jeder auf den Seiten sieht.

## Das hilft dabei

| | |
|---|---|
| **Offen**, **Übersetzt**, **Prüfen** | zeigt nur diese Texte |
| **Alle Bereiche** | schränkt ein, z. B. auf Texte in Karten |
| `{n}`, `{name}` … | Platzhalter, dort steht später ein Wert. Antippen setzt ihn ein. |
| **=** | übernimmt den Text unverändert, z. B. bei Namen |
| **Als Datei sichern**, **Datei einlesen** | zum Weitergeben oder für ein anderes Zuhause |

Fehlt ein Platzhalter, steht der Text unter **Prüfen**. Bis er stimmt, erscheint er auf Englisch.

## Für alle einreichen

1. **Für alle einreichen** → **Datei speichern**
2. **GitHub öffnen** und die Datei in das Feld „Sprachdatei“ ziehen
3. Formular abschicken. Dafür brauchst du ein Konto bei GitHub, und die Meldung ist öffentlich.

In der Datei stehen nur Texte von HorizonView, nichts aus deinem Zuhause. Wer sich mit GitHub auskennt, schickt die Datei als Pull Request für den Ordner [`horizonview/languages`](https://github.com/Darkdevil2385/HorizonView/tree/main/horizonview/languages). Eine Prüfung läuft dort von selbst.

## Gut zu wissen

- Datum, Uhrzeit und Zahlen richten sich von selbst nach der Sprache.
- Eigene Texte gehen den mitgelieferten vor und bleiben bei Updates erhalten.
- Zustände, die HorizonView nicht kennt, etwa Programme einer Waschmaschine, heißen so wie in Home Assistant.
- Namen von Geräten und Räumen kommen aus Home Assistant und werden nicht übersetzt.
- Die Uhr in Worten, die Vorschau, der Leitfaden und die Linux-App gibt es nur auf Deutsch und Englisch.
- Sprachen, die von rechts nach links geschrieben werden, sind noch nicht vorgesehen.

Weiter mit [Hilfe](help.md)
