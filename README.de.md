# HorizonView

[English](README.md) · **Deutsch**

Dashboard für Home Assistant, das du im Browser gestaltest, mit und ohne YAML.

![Startseite von HorizonView](docs/images/de/start.webp)

- **Sofort startklar:** beginnt mit einem fertigen Dashboard aus deinen Räumen und Geräten
- **Über 50 Karten** zum Auswählen, Ziehen und Einstellen, dazu deine Karten aus Home Assistant und HACS
- **Passt überall:** Handy, Tablet und Wand, hell und dunkel, Deutsch, Englisch und [jede Sprache, die du dazunimmst](docs/de/translate.md)
- **[Eigene Linux-App](docs/de/linux-app.md)** für einen Bildschirm an der Wand

| | |
|---|---|
| ![Energie](docs/images/de/page-energy.webp) | ![Haus](docs/images/de/page-house.webp) |

[![Auge aus Lichtpunkten](docs/images/fx/clip-hero.webp)](docs/de/effects.md)

[Lichtpunkte und bewegte Effekte](docs/de/effects.md): Bilder, Texte und eigene Fotos aus leuchtenden Punkten, als Karte oder Bildschirmschoner

*Alle Bilder zeigen erfundene Geräte, Namen und Werte.*

## Installieren

1. Home Assistant → **Einstellungen → Apps** (in älteren Versionen **Add-ons**) → Store → drei Punkte → **Repositories**
2. `https://github.com/Darkdevil2385/HorizonView` hinzufügen
3. **HorizonView** auswählen, installieren und starten

Nötig ist Home Assistant OS oder Supervised auf einem Gerät mit amd64 oder aarch64.

## Leitfaden

Der [Leitfaden](docs/de/README.md) zeigt alles mit Bildern:

[Anfangen](docs/de/start.md) · [Bearbeiten](docs/de/edit.md) · [Alle Karten](docs/de/cards.md) · [Lichtpunkte und bewegte Effekte](docs/de/effects.md) · [Bedienen](docs/de/use.md) · [Alle Einstellungen](docs/de/settings.md) · [Tablet an der Wand](docs/de/wall.md) · [Linux-App](docs/de/linux-app.md) · [Mit und ohne YAML](docs/de/yaml.md) · [Eigene Designs mit CSS](docs/de/design.md) · [Übersetzen](docs/de/translate.md) · [Hilfe](docs/de/help.md)

## Dein Gerät wird nicht erkannt?

In HorizonView macht **Hilfe → Mein Gerät wird nicht erkannt → Gerät melden** eine Datei ohne Messwerte, Namen und Adressen. Häng sie an eine [neue Meldung](https://github.com/Darkdevil2385/HorizonView/issues/new/choose). HorizonView verschickt nichts von selbst.

## Du sprichst noch eine Sprache?

In HorizonView übersetzt du unter **Einstellungen → Sichern, Sprache und Code → Andere Sprache übersetzen** alles direkt im Browser und reichst es für alle ein. [So geht es](docs/de/translate.md)

## Selbst bauen

```
cd horizonview
npm install
npm run addon
```

Danach liegt das fertige Add-on in `addon-horizonview`. `npm test` startet die Prüfungen, `npm run dev` die Entwicklung.

## Lizenz und Dienste

HorizonView steht unter der [MIT-Lizenz](LICENSE). Die Lizenzen der enthaltenen Teile stehen in den Einstellungen unter **Lizenzen**.

Einige Karten holen Daten bei anderen Diensten, die eigene Regeln haben. TMDB, Open-Meteo und RainViewer sind ohne Vertrag nur für den privaten, nicht kommerziellen Gebrauch frei. Für Film- und Serienbilder trägst du einen eigenen kostenlosen Schlüssel ein. Dieses Produkt nutzt die TMDB-API, ist aber nicht von TMDB geprüft oder zertifiziert.

HorizonView gehört nicht zu Home Assistant oder einem der genannten Hersteller. Namen und Marken gehören ihren Inhabern.
