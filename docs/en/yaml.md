# With and without YAML

**English** · [Deutsch](../de/yaml.md) · [Contents](README.md)

**You do not need YAML.** Every card and every setting has a form in the browser. If you already use YAML, you can keep using it in these places:

| I have … | How to bring it into HorizonView |
|---|---|
| a card from Home Assistant or HACS | **Add card → Card from Home Assistant** |
| a dashboard from the old Horizon (`dashboard….yaml`) | Settings → **Dashboards and users** → **Import from a file or the old Horizon** |
| a saved HorizonView dashboard (`.json` or `.yaml`) | in the same place |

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

## Dashboards as YAML

Settings → **Dashboards and users** → **View and save as YAML** shows every dashboard as text in a large window: all pages and cards to jump to on the left, the text in the middle, the check on the right.

![A dashboard as YAML](../images/en/yaml.webp)

### Save and change a file

- **Save file** stores it as `.yaml` on your computer, **Save all … dashboards** stores each one in its own file.
- Choose the dashboard at the top. You can change any of them without switching to it first. **Save** takes effect at once, for another dashboard **Take back** undoes it.
- **Preview first** shows the result in the open dashboard before **Done** saves it.
- **Import file** replaces the text with a file from your computer. Below it you see which cards are new or removed, and whether you picked the wrong file.
- Tablets and wall panels that have the dashboard open show the change by themselves within 20 seconds.
- **Import from a file or the old Horizon** reads the file again, as a new dashboard.
- Check the file before you pass it on. It contains the names of your devices and passwords you have entered, for example of the guest Wi-Fi.

### Find and correct errors

![Error with line and correction](../images/en/yaml-error.webp)

- **Errors** appear while you type, with line and explanation, for example a missing space, wrong indentation or a duplicate id. While there is one, the text cannot be applied.
- **Correct** shows beforehand what will change. **Correct all** handles the clear cases at once, you always confirm similar device names yourself. Ctrl+Z takes it back.

![Hints with suggestions](../images/en/yaml-hint.webp)

- **Hints** point out what can be applied but was probably not intended: devices Home Assistant does not know or a card that does not exist.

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
