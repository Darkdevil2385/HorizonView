# Getting started

**English** · [Deutsch](../de/start.md) · [Contents](README.md)

## What you need

- Home Assistant OS or Supervised
- a device with amd64 or aarch64, e.g. a mini PC, Home Assistant Green or Raspberry Pi 4 and 5
- a user with admin rights for the setup

You do not need YAML, HACS or any extra integration. If you like YAML, you can still use it, see [With and without YAML](yaml.md).

## Installation

1. In Home Assistant, open **Settings → Apps** (**Add-ons** in older versions) and go to the store.
2. Tap the three dots at the top right, then **Repositories**.
3. Enter `https://github.com/Darkdevil2385/HorizonView` and add it.
4. Search for **HorizonView**, install it and start it.
5. Turn on **Show in sidebar**.

## The first start

![Welcome screen on first start](../images/en/first.webp)

Choose the language at the top and below it how you want to begin:

- **Build from my home**: Four short steps through rooms, pages, colours and name. Everything suitable is already selected, so **Next** is enough.
- **Just have a look**: An example with made-up devices. You can try everything there, nothing is saved or switched.
- **Start empty**: An empty page, **Add the first card** takes you straight to the selection.
- **Load a saved dashboard**: A file you saved earlier.

> **Tip:** Assign your devices to an area in Home Assistant first, e.g. “Living room”. HorizonView builds the rooms from them.

## The interface

![Start page with the menu on the left and buttons at the top right](../images/en/start.webp)

| Where | What |
|---|---|
| Left | The menu with your pages. It can also be on the right, at the top or at the bottom. |
| Top right: values | Temperatures and more, you choose them yourself. |
| Magnifying glass | Search for devices, rooms, pages and settings |
| Lightning bolt | Quick controls with the most important switches |
| Stopwatch | Quick timer |
| Bell | Hints. It only appears when there is something to report. |
| Sun or moon | Switch between light and dark |
| Pencil | Editing. Only admins see it. |

The same dashboard in light mode:

![Start page in light mode](../images/en/start-light.webp)

## On your phone

<img src="../images/en/phone.webp" width="280" alt="Start page on a phone"> <img src="../images/en/phone-room.webp" width="280" alt="Rooms on a phone">

On a phone, the cards are stacked and the menu is at the bottom. Swiping changes the page. You do not have to set up anything for this.

**As an app:** If you open HorizonView at its own address, you can install it. Settings → **Display and app** shows what your device can do. Android and PCs need an https address. On iPhone and iPad, use Safari: “Share” → “Add to Home Screen”.

**Its own address:** Enter a port for the add-on under **Configuration → Network**, e.g. `8099`. Then open `http://YOUR-HOME-ASSISTANT:8099` and sign in once with your Home Assistant account.

## Updating

When there is a new version, Home Assistant lists it with the updates. Your dashboards, pictures, translations and custom code are kept. What's new is in the add-on under **Changelog**. A Home Assistant backup before updating never hurts.

Next: [Editing](edit.md)
