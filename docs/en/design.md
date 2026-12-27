# Your own designs with CSS

**English** · [Deutsch](../de/design.md) · [Contents](README.md)

You don't need CSS for colours, background and font, all of that is under [Appearance](settings.md#appearance). With CSS you create a design of your own that is listed next to Aurora or Ocean, or change details that have no switch.

## Where does the CSS go?

| For | Place |
|---|---|
| all dashboards and your own designs | Settings → **Backup, language and code** → **Custom code** → **CSS** |
| a single card | tap the card → **Appearance** → **Custom CSS** |

Both appear when **Everything** is selected instead of **Simple**. **Custom code** applies after **Save** and **Reload**. You see the CSS of a card right away.

> **Something stopped working?** Open the address with `?safe=1` at the end. Custom code then stays off and you can correct it.

## Creating your own design

1. Open **Custom code** → **CSS** and tap **Insert a template for your own design**. Or copy this example:

```css
/* colours for dark */
:root[data-design="cherry"] {
	--design-name: "Cherry blossom";
	--w-bg: #1d1020;
	--w-left: #5b2350;
	--w-right: #2c1f55;
	--w-bottom: #4a1f33;
	--w-accent: #ff9ecb;
	--w-dots: #ffd1e6 #ff9ecb #b28cff;
}

/* colours for light */
:root[data-design="cherry"].light {
	--w-bg: #fdf0f6;
	--w-left: #ffd0e4;
	--w-right: #e3d6ff;
	--w-bottom: #ffe3d2;
	--w-accent: #a3275f;
}
```

2. **Save**, then **Reload**.
3. Settings → **Appearance** → **Ready-made designs**: your design is now at the end of the list.

![Your own design in the selection](../images/en/design-own.webp)

The part in quotation marks after `data-design` is the short name, lower-case letters, digits and hyphens only. Use a different one for each further design.

### What does each line do?

| Line | Effect |
|---|---|
| `--design-name` | name in the selection |
| `--w-bg` | base colour. Windows, lists and menus are made from it too. |
| `--w-left` | glow at the top left |
| `--w-right` | glow on the right |
| `--w-bottom` | glow at the bottom |
| `--w-accent` | accent colour for switches, bars, curves and the open page in the menu |
| `--w-dots` | three colours for the light dots and the dots in the selection |

- Write colours as `#rrggbb`. Names such as `red` don't work here.
- Only `--w-bg` is required. HorizonView derives whatever is missing, even the whole light version.
- For dark, use a dark base colour and a light accent colour, for light the other way round. Otherwise the text becomes hard to read.

### Changing an included design

With its short name you change only what you write down. There are `aurora`, `ozean` (Ocean), `wald` (Forest), `lavendel` (Lavender), `abendrot` (Afterglow) and `graphit` (Graphite):

```css
:root[data-design="ozean"] {
	--w-accent: #ffd166;
}
```

## More values

You can write these values into the same blocks. They then apply only to your design. In a block `:root { … }` they apply to the standard design.

| Value | Effect | Standard dark |
|---|---|---|
| `--fg` | text | `#fff` |
| `--dim` | quiet text, e.g. labels | `#e5e3eec4` |
| `--accent` | accent colour | `#83ead1` |
| `--on-accent` | text on the accent colour | `#172531` |
| `--panel-0` | surface of the cards | `#ffffff10` |
| `--box` | fields and buttons in cards | `#ffffff16` |
| `--hover` | button under the pointer | `#ffffff24` |
| `--line` | card borders and dividers | `#ffffff1c` |
| `--rail` | opaque surface, e.g. in cards from Home Assistant | `#252b3a` |
| `--sheet` | windows and selection lists | `#2b2c3bf5` |
| `--lit` | tile of a device that is on | light gradient |
| `--lit-fg`, `--lit-dim` | text on it | `#242633`, `#555669` |
| `--good`, `--warn`, `--bad` | good, attention, bad | `#5fdc9c`, `#ffc45c`, `#ff7d7d` |
| `--hot`, `--cold` | warm and cold | `#ffae60`, `#86cfff` |
| `--round` | rounding of the cards | `23px` |
| `--gap` | space between cards | 12 to 17 px depending on width |
| `--pad` | space inside | 14 to 19 px depending on width |
| `--shadow-0` | shadow of the cards | soft |
| `--font` | font, it must be available on the device | Manrope |

The first block also applies in light mode as long as the block with `.light` says nothing else. If you change text or surfaces, set them in both. Whatever you set under **Appearance** takes priority over your CSS.

Example: squarer cards with a fixed gap, only in your design:

```css
:root[data-design="cherry"] {
	--round: 10px;
	--gap: 8px;
}
```

## Addressing single parts

| Selector | Applies to |
|---|---|
| `:root` | the whole dashboard |
| `:root.light` | only in light mode |
| `:root:not(.light)` | only in dark mode |
| `:root[data-design="wald"]` | only with this design |
| `body::before` | the background behind everything |
| `[data-card="weather"]` | every weather card, short names see below |
| `main .glass` | all cards |
| `nav.side` | the menu at the side, top or bottom |
| `nav.dock` | the bar on the phone |
| `:root main header h1` | the heading at the top |

Other classes in the page source may change with any version. Stick to this list and your CSS survives updates.

If a line has no effect, write `!important` before the semicolon.

Examples:

```css
/* weather card with a blue surface, dark mode only */
:root:not(.light) [data-card="weather"] {
	--panel: #1b4f7acc;
}

/* your own gradient as background, dark mode only */
:root:not(.light) body::before {
	background: linear-gradient(160deg, #0b1026, #31174a);
}

/* larger heading */
:root main header h1 {
	font-size: 40px;
}
```

## CSS for a single card

In the **Custom CSS** field of a card you write without a selector, it applies only to this card:

```css
--accent: #ffb36b;
border-radius: 6px;
h3 { color: orange; }
```

## Short names of the cards

| Card | `data-card` |
|---|---|
| 3D printer | `printer` |
| AdGuard and Pi-hole | `adguard` |
| Alarm system | `alarm` |
| Appliance | `appliance` |
| Blinds | `covers` |
| Buttons | `buttons` |
| Calendar | `calendar` |
| Cameras | `cameras` |
| Car | `vehicle` |
| Card from Home Assistant | `lovelace` |
| Card stack | `stack` |
| Chores for kids | `chores` |
| Climate | `climate` |
| Clock | `clock` |
| Consumption | `usage` |
| Cost per device | `costs` |
| Countdown and birthdays | `countdown` |
| Custom card | `custom` |
| Device | `device` |
| Electricity price | `price` |
| Energy flow | `energy` |
| Floor plan and room planner | `floorplan` |
| Garden | `garden` |
| Gauge | `gauge` |
| Guest Wi-Fi | `guest` |
| Heating system | `heating` |
| Hints | `hints` |
| History | `graph` |
| House view | `house` |
| Important now | `now` |
| Light dots | `particles` |
| Lighting | `lights` |
| List | `list` |
| Logbook | `logbook` |
| Maintenance | `maintenance` |
| Map | `map` |
| Meal plan | `meals` |
| Media | `media` |
| Morning checklist | `routine` |
| Multi-room music | `multiroom` |
| People | `presence` |
| Picture | `picture` |
| Pinboard | `notes` |
| Power distribution | `split` |
| Rain radar | `radar` |
| Robot vacuum | `vacuum` |
| Room | `room` |
| Room air | `air` |
| Scenes | `scenes` |
| Server and network | `network` |
| Status bar | `status` |
| Sun and moon | `sun` |
| Text | `text` |
| Time bars | `timeline` |
| Timer | `timer` |
| Timetable | `timetable` |
| To-do list | `todo` |
| Wallbox | `wallbox` |
| Waste collection | `waste` |
| Weather | `weather` |
| Web page | `web` |
| Weekly plan | `week` |

## Sharing your design

- **With CSS**: copy your two blocks. Others paste them under **Custom code**.
- **Without CSS**: **Save design as file** under **Appearance**. Designs made with CSS are not included in this file.

Only paste CSS from others if you understand it or trust the person.

Next: [Translating](translate.md)
