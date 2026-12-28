# Mit und ohne YAML

[English](../en/yaml.md) · **Deutsch** · [Inhalt](README.md)

**Du brauchst kein YAML.** Jede Karte und jede Einstellung hat ein Formular im Browser. Wenn du YAML schon benutzt, kannst du es an diesen Stellen weiter verwenden:

| Ich habe … | So kommt es in HorizonView |
|---|---|
| eine Karte aus Home Assistant oder HACS | **Karte hinzufügen → Karte aus Home Assistant** |
| ein Dashboard aus dem alten Horizon (`dashboard….yaml`) | Einstellungen → **Dashboards und Benutzer** → **Übernehmen aus Datei oder altem Horizon** |
| ein gesichertes HorizonView-Dashboard (`.json` oder `.yaml`) | an derselben Stelle |

Normale Dashboards aus Home Assistant lassen sich nicht als Ganzes übernehmen, ihre Karten aber einzeln.

## Karten aus Home Assistant und HACS

1. **Karte hinzufügen → Karte aus Home Assistant** und die Karte auswählen.
2. Unter **Formular** stellst du sie wie in Home Assistant ein.
3. Oder du wechselst auf **YAML** und fügst ein, was du schon hast:

```yaml
type: entities
title: Wohnzimmer
entities:
  - light.stehlampe
  - climate.wohnzimmer
```

Karten aus HACS müssen in Home Assistant schon installiert sein. Beim ersten Mal lädt eine solche Karte etwas länger.

## Dashboards als YAML

Einstellungen → **Dashboards und Benutzer** → **Als YAML ansehen und speichern** zeigt jedes Dashboard als Text in einem großen Fenster: links alle Seiten und Karten zum Hinspringen, in der Mitte der Text, rechts die Prüfung.

![Ein Dashboard als YAML](../images/de/yaml.webp)

### Datei speichern und ändern

- **Datei speichern** legt es als `.yaml` auf deinem Computer ab, **Alle … Dashboards speichern** jedes in einer eigenen Datei.
- Oben wählst du das Dashboard. Jedes lässt sich ändern, ohne vorher dorthin zu wechseln. **Speichern** gilt sofort, bei einem anderen Dashboard nimmt **Zurücknehmen** es wieder zurück.
- **Erst ansehen** zeigt beim offenen Dashboard das Ergebnis, bevor **Fertig** es speichert.
- **Datei einlesen** ersetzt den Text durch eine Datei von deinem Computer. Darunter steht, welche Karten neu sind oder wegfallen, und ob du die falsche Datei erwischt hast.
- Tablets und Wandgeräte, auf denen das Dashboard offen ist, zeigen die Änderung nach spätestens 20 Sekunden von selbst.
- **Übernehmen aus Datei oder altem Horizon** liest die Datei wieder ein, als neues Dashboard.
- Sieh die Datei durch, bevor du sie weitergibst. Darin stehen die Namen deiner Geräte und eingetragene Passwörter, zum Beispiel vom Gäste-WLAN.

### Fehler finden und korrigieren

![Fehler mit Zeile und Korrektur](../images/de/yaml-error.webp)

- **Fehler** erscheinen beim Tippen mit Zeile und Erklärung, zum Beispiel ein fehlendes Leerzeichen, eine falsche Einrückung oder eine doppelte Kennung. Solange einer da ist, lässt sich der Text nicht übernehmen.
- **Korrigieren** zeigt vorher, was sich ändert. **Alle korrigieren** erledigt die eindeutigen Stellen auf einmal, ähnliche Gerätenamen bestätigst du immer selbst. Strg+Z nimmt es zurück.

![Hinweise mit Vorschlägen](../images/de/yaml-hint.webp)

- **Hinweise** nennen, was sich zwar übernehmen lässt, aber wohl nicht gemeint war: Geräte, die Home Assistant nicht kennt, oder eine Karte, die es nicht gibt.

## Sichern

- Einstellungen → **Sichern, Sprache und Code** → **Als Datei sichern** lädt das Dashboard als JSON herunter. Eigene Bilder sind darin nicht enthalten.
- Die Backups von Home Assistant enthalten alle Dashboards und Bilder, wenn HorizonView dabei ausgewählt ist.
- **Frühere Stände** hebt die letzten 15 Fassungen auf.

## Eigenes CSS und JavaScript

Für Fortgeschrittene, erscheint mit **Alles** in der Übersicht der Einstellungen:

- **Eigenes CSS** für eine einzelne Karte steht in ihrem Reiter **Aussehen**.
- **Eigenes Design** für die Auswahl: [Eigene Designs mit CSS](design.md) erklärt jeden Wert.
- **Eigener Code** unter Einstellungen → **Sichern, Sprache und Code** gilt überall. Damit meldest du auch eigene Karten an:

```js
horizonview.registerCard({ element: 'meine-karte', name: 'Meine Karte', fields: [{ key: 'entity', type: 'entity', label: 'Gerät' }] });
```

Geht danach etwas nicht mehr, öffne die Adresse mit `?safe=1` am Ende. Dann bleibt eigener Code aus.

Weiter mit [Eigene Designs mit CSS](design.md)
