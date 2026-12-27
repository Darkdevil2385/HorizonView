# Mit und ohne YAML

[English](../en/yaml.md) · **Deutsch** · [Inhalt](README.md)

**Du brauchst kein YAML.** Jede Karte und jede Einstellung hat ein Formular im Browser. Wenn du YAML schon benutzt, kannst du es an diesen Stellen weiter verwenden:

| Ich habe … | So kommt es in HorizonView |
|---|---|
| eine Karte aus Home Assistant oder HACS | **Karte hinzufügen → Karte aus Home Assistant** |
| ein Dashboard aus dem alten Horizon (`dashboard….yaml`) | Einstellungen → **Dashboards und Benutzer** → **Übernehmen aus Datei oder altem Horizon** |
| ein gesichertes HorizonView-Dashboard (`.json`) | an derselben Stelle |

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
