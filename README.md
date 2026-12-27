# HorizonView

**English** · [Deutsch](README.de.md)

A dashboard for Home Assistant that you design in the browser, with or without YAML.

![Start page of HorizonView](docs/images/en/start.webp)

- **Ready right away:** starts with a finished dashboard made from your rooms and devices
- **Over 50 cards** to choose, drag and adjust, plus your cards from Home Assistant and HACS
- **Fits everywhere:** phone, tablet and wall, light and dark, German and English, plus [any language you add](docs/en/translate.md)
- **[Its own Linux app](docs/en/linux-app.md)** for a screen on the wall

| | |
|---|---|
| ![Energy](docs/images/en/page-energy.webp) | ![House](docs/images/en/page-house.webp) |

[![Eye made of light dots](docs/images/fx/clip-hero.webp)](docs/en/effects.md)

[Light dots and moving effects](docs/en/effects.md): pictures, texts and your own photos made of glowing dots, as a card or screensaver

*All pictures show made-up devices, names and values.*

## Installation

1. Home Assistant → **Settings → Apps** (**Add-ons** in older versions) → store → three dots → **Repositories**
2. Add `https://github.com/Darkdevil2385/HorizonView`
3. Choose **HorizonView**, install it and start it

You need Home Assistant OS or Supervised on a device with amd64 or aarch64.

## Guide

The [guide](docs/en/README.md) shows everything with pictures:

[Getting started](docs/en/start.md) · [Editing](docs/en/edit.md) · [All cards](docs/en/cards.md) · [Light dots and moving effects](docs/en/effects.md) · [Everyday use](docs/en/use.md) · [All settings](docs/en/settings.md) · [Tablet on the wall](docs/en/wall.md) · [Linux app](docs/en/linux-app.md) · [With and without YAML](docs/en/yaml.md) · [Your own designs with CSS](docs/en/design.md) · [Translating](docs/en/translate.md) · [Help](docs/en/help.md)

## Device not recognised?

In HorizonView, **Help → My device is not recognised → Report a device** creates a file without readings, names or addresses. Attach it to a [new issue](https://github.com/Darkdevil2385/HorizonView/issues/new/choose). HorizonView never sends anything by itself.

## Speak another language?

In HorizonView, **Settings → Backup, language and code → Translate another language** lets you translate everything in the browser and hand it in for everyone. [How it works](docs/en/translate.md)

## Build it yourself

```
cd horizonview
npm install
npm run addon
```

The finished add-on is then in `addon-horizonview`. `npm test` runs the tests, `npm run dev` starts development.

## Licence and services

HorizonView is released under the [MIT licence](LICENSE). The licences of the included parts are listed in the settings under **Licences**.

Some cards get data from other services with their own terms. Without a contract, TMDB, Open-Meteo and RainViewer are free for private, non-commercial use only. Pictures for films and series need your own free key. This product uses the TMDB API but is not endorsed or certified by TMDB.

HorizonView is not affiliated with Home Assistant or any of the brands mentioned. Names and trademarks belong to their owners.
