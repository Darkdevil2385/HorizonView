# Editing

**English** · [Deutsch](../de/edit.md) · [Contents](README.md)

The pencil at the top right starts editing.

![Dashboard while editing](../images/en/edit.webp)

| Button | What it does |
|---|---|
| Curved arrows at the bottom | Undo and redo |
| **Pages** | Create, rename and sort pages |
| **Settings** | Appearance, menu and everything else |
| **Close** | Ends editing. If you changed something, the button is called **Discard** and takes the changes back. |
| **Done** | Saves. Nothing is saved before that. |

## Adding a card

![Card picker](../images/en/add.webp)

Tap **Add card**. Then type a device at the top, e.g. “floor lamp”, or choose a card below. The previews already show your devices. Every card is listed under [All cards](cards.md).

## Adjusting a card

Tap the card while editing. Four tabs open on the right.

**Content:** Which devices and values the card shows, and in which view.

![Content tab](../images/en/card-content.webp)

**Appearance:** Colours, style, opacity, font, border, corners, content size, background picture and glowing frame. **Save as template** remembers the look for other cards.

![Appearance tab](../images/en/card-look.webp)

**Visibility:** The card only appears in a certain state, at a time of day, on certain days, depending on who is home, or only on phones. This only hides the card, it does not protect it.

![Visibility tab](../images/en/card-when.webp)

**More:** Copy, delete, move to another page or transfer to other dashboards.

![More tab](../images/en/card-more.webp)

> **Too much at once?** Under **More** and in the settings you choose between **Simple** and **Everything**. “Simple” shows only what matters most.

## Arranging cards

At the top there are two modes while editing:

- **In rows**: Cards sit in rows with one to four columns and fill the space by themselves. Drag a card by the crossed arrows, set the width above the column. A row with a heading can be made collapsible.
- **Free layout**: Drag cards anywhere. The dot at the bottom right changes the size, **Snap** aligns cards with each other, **Close gaps** moves everything together.

**Fill the screen** uses all the space, e.g. on a wall.

## Pages and menu

![List of pages](../images/en/pages.webp)

Under **Pages** you create new pages, change name, icon and order, and combine several into a group. You design the menu itself under Settings → **Header and menu**, where you find eight ready-made shapes.

## Room planner: draw a floor plan or use your own picture

![Drawing area of the room planner](../images/en/floorplan-editor.webp)

Add the **Floor plan and room planner** card and tap **Edit floor plan**. There are three ways to start:

- **From my rooms**: the areas from Home Assistant are already there, you just adjust them.
- **With your own picture**: a plan, a photo or a drawing is the plan. You don't need any rooms.
- **With an empty area**: you draw everything yourself.

| Tool | What it does |
|---|---|
| **Room** | draw rooms as rectangles |
| **Windows**, **Door** | place windows and doors on a wall |
| **Devices** | place any device or sensor from Home Assistant, with search and a filter by type |
| **Elements** | place furniture, texts, buttons, values, areas and your own pictures |
| **Picture** | upload your own picture, move, resize and rotate it |

Tapping puts something in the middle, with the mouse you drag it straight to its spot. Everything goes anywhere, even outside a room.

![Your own picture with devices and elements](../images/en/floorplan-own.webp)

- **Show** decides what you see of a device: icon, name, value or picture. Cameras show their picture by default.
- Selected elements have handles for resizing and rotating.
- **Lock in place** protects against moving something by accident.
- If you link a piece of furniture to a device, it lights up when the device is on, and tapping switches it.

## If something goes wrong

- The curved arrow undoes the last step.
- The curved arrow next to a setting resets only that value.
- Settings → **Backup, language and code** → **Show earlier versions** brings back one of the last 15 versions.

Next: [All cards](cards.md)
