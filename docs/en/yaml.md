# With and without YAML

**English** · [Deutsch](../de/yaml.md) · [Contents](README.md)

**You do not need YAML.** Every card and every setting has a form in the browser. If you already use YAML, you can keep using it in these places:

| I have … | How to bring it into HorizonView |
|---|---|
| a card from Home Assistant or HACS | **Add card → Card from Home Assistant** |
| a dashboard from the old Horizon (`dashboard….yaml`) | Settings → **Dashboards and users** → **Import from a file or the old Horizon** |
| a saved HorizonView dashboard (`.json`) | in the same place |

Regular Home Assistant dashboards cannot be imported as a whole, but you can add their cards one by one.

## Cards from Home Assistant and HACS

1. **Add card → Card from Home Assistant** and choose the card.
2. Under **Form** you set it up as in Home Assistant.
3. Or switch to **YAML** and paste what you already have:

```yaml
type: entities
title: Living room
entities:
  - light.floor_lamp
  - climate.living_room
```

Cards from HACS must already be installed in Home Assistant. Such a card takes a little longer to load the first time.

## Backups

- Settings → **Backup, language and code** → **Save as file** downloads the dashboard as JSON. It does not contain your own pictures.
- Home Assistant backups contain all dashboards and pictures if HorizonView is selected for them.
- **Earlier versions** keeps the last 15 versions.

## Your own CSS and JavaScript

For advanced users, shown when **Everything** is selected in the settings overview:

- **Custom CSS** for a single card is in its **Appearance** tab.
- **Your own design** for the selection: [Your own designs with CSS](design.md) explains every value.
- **Custom code** under Settings → **Backup, language and code** applies everywhere. You can also use it to register your own cards:

```js
horizonview.registerCard({ element: 'my-card', name: 'My card', fields: [{ key: 'entity', type: 'entity', label: 'Device' }] });
```

If something stops working afterwards, open the address with `?safe=1` at the end. Custom code then stays off.

Next: [Your own designs with CSS](design.md)
