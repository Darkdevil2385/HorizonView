# Eigene Designs mit CSS

[English](../en/design.md) · **Deutsch** · [Inhalt](README.md)

Für Farben, Hintergrund und Schrift brauchst du kein CSS, das geht alles unter [Aussehen](settings.md#aussehen). Mit CSS legst du ein eigenes Design an, das wie Aurora oder Ozean in der Auswahl steht, oder änderst Einzelheiten, für die es keinen Schalter gibt.

## Wo kommt das CSS hin?

| Für | Ort |
|---|---|
| alle Dashboards und eigene Designs | Einstellungen → **Sichern, Sprache und Code** → **Eigener Code** → **CSS** |
| eine einzelne Karte | Karte antippen → **Aussehen** → **Eigenes CSS** |

Beides erscheint, wenn **Alles** statt **Einfach** gewählt ist. **Eigener Code** gilt nach **Speichern** und **Neu laden**. Das CSS einer Karte siehst du sofort.

> **Etwas geht nicht mehr?** Öffne die Adresse mit `?safe=1` am Ende. Dann bleibt eigener Code aus, und du kannst ihn korrigieren.

## Ein eigenes Design anlegen

1. Öffne **Eigener Code** → **CSS** und tippe auf **Vorlage für ein eigenes Design einfügen**. Oder kopiere dieses Beispiel:

```css
/* Farben für dunkel */
:root[data-design="kirschbluete"] {
	--design-name: "Kirschblüte";
	--w-bg: #1d1020;
	--w-left: #5b2350;
	--w-right: #2c1f55;
	--w-bottom: #4a1f33;
	--w-accent: #ff9ecb;
	--w-dots: #ffd1e6 #ff9ecb #b28cff;
}

/* Farben für hell */
:root[data-design="kirschbluete"].light {
	--w-bg: #fdf0f6;
	--w-left: #ffd0e4;
	--w-right: #e3d6ff;
	--w-bottom: #ffe3d2;
	--w-accent: #a3275f;
}
```

2. **Speichern**, dann **Neu laden**.
3. Einstellungen → **Aussehen** → **Fertige Designs**: Dein Design steht jetzt am Ende der Liste.

![Eigenes Design in der Auswahl](../images/de/design-own.webp)

Der Teil in Anführungszeichen hinter `data-design` ist der Kurzname, nur Kleinbuchstaben, Ziffern und Bindestriche. Für jedes weitere Design nimmst du einen anderen.

### Was macht welche Zeile?

| Zeile | Wirkung |
|---|---|
| `--design-name` | Name in der Auswahl |
| `--w-bg` | Grundfarbe. Daraus entstehen auch Fenster, Listen und Menüs. |
| `--w-left` | Farbschein oben links |
| `--w-right` | Farbschein rechts |
| `--w-bottom` | Farbschein unten |
| `--w-accent` | Akzentfarbe für Schalter, Balken, Kurven und die offene Seite im Menü |
| `--w-dots` | drei Farben für die Lichtpunkte und die Punkte in der Auswahl |

- Farben schreibst du als `#rrggbb`. Namen wie `red` gehen hier nicht.
- Nötig ist nur `--w-bg`. Was fehlt, leitet HorizonView passend ab, auch die ganze helle Fassung.
- Nimm für dunkel eine dunkle Grundfarbe und eine helle Akzentfarbe, für hell umgekehrt. Sonst wird die Schrift schlecht lesbar.

### Ein mitgeliefertes Design ändern

Mit seinem Kurznamen änderst du nur, was du hinschreibst. Es gibt `aurora`, `ozean`, `wald`, `lavendel`, `abendrot` und `graphit`:

```css
:root[data-design="ozean"] {
	--w-accent: #ffd166;
}
```

## Weitere Werte

Diese Werte kannst du in dieselben Blöcke schreiben. Dann gelten sie nur für dein Design. In einem Block `:root { … }` gelten sie für das Standarddesign.

| Wert | Wirkung | Standard dunkel |
|---|---|---|
| `--fg` | Schrift | `#fff` |
| `--dim` | leise Schrift, z. B. Beschriftungen | `#e5e3eec4` |
| `--accent` | Akzentfarbe | `#83ead1` |
| `--on-accent` | Schrift auf der Akzentfarbe | `#172531` |
| `--panel-0` | Fläche der Karten | `#ffffff10` |
| `--box` | Felder und Knöpfe in Karten | `#ffffff16` |
| `--hover` | Knopf unter dem Mauszeiger | `#ffffff24` |
| `--line` | Rand der Karten und Trennlinien | `#ffffff1c` |
| `--rail` | deckende Fläche, z. B. in Karten aus Home Assistant | `#252b3a` |
| `--sheet` | Fenster und Auswahllisten | `#2b2c3bf5` |
| `--lit` | Kachel eines eingeschalteten Geräts | heller Verlauf |
| `--lit-fg`, `--lit-dim` | Schrift darauf | `#242633`, `#555669` |
| `--good`, `--warn`, `--bad` | gut, Achtung, schlecht | `#5fdc9c`, `#ffc45c`, `#ff7d7d` |
| `--hot`, `--cold` | warm und kalt | `#ffae60`, `#86cfff` |
| `--round` | Rundung der Karten | `23px` |
| `--gap` | Abstand zwischen Karten | je nach Breite 12 bis 17 px |
| `--pad` | Abstand innen | je nach Breite 14 bis 19 px |
| `--shadow-0` | Schatten der Karten | weich |
| `--font` | Schrift, sie muss auf dem Gerät vorhanden sein | Manrope |

Der erste Block gilt auch im Hellen, solange im Block mit `.light` nichts anderes steht. Änderst du Schrift oder Flächen, gib sie deshalb in beiden an. Was du unter **Aussehen** einstellst, geht deinem CSS vor.

Beispiel: eckigere Karten mit festem Abstand, nur in deinem Design:

```css
:root[data-design="kirschbluete"] {
	--round: 10px;
	--gap: 8px;
}
```

## Einzelne Teile ansprechen

| Auswahl | Trifft |
|---|---|
| `:root` | das ganze Dashboard |
| `:root.light` | nur im Hellen |
| `:root:not(.light)` | nur im Dunkeln |
| `:root[data-design="wald"]` | nur mit diesem Design |
| `body::before` | den Hintergrund hinter allem |
| `[data-card="weather"]` | jede Wetter-Karte, Kurznamen siehe unten |
| `main .glass` | alle Karten |
| `nav.side` | das Menü an der Seite, oben oder unten |
| `nav.dock` | die Leiste am Handy |
| `:root main header h1` | die Überschrift oben |

Andere Klassen im Quelltext der Seite können sich mit jeder Version ändern. Bleib bei dieser Liste, dann übersteht dein CSS Updates.

Bleibt eine Zeile ohne Wirkung, schreibe `!important` vor das Semikolon.

Beispiele:

```css
/* Wetter-Karte mit blauer Fläche, nur im Dunkeln */
:root:not(.light) [data-card="weather"] {
	--panel: #1b4f7acc;
}

/* eigener Verlauf als Hintergrund, nur im Dunkeln */
:root:not(.light) body::before {
	background: linear-gradient(160deg, #0b1026, #31174a);
}

/* Überschrift größer */
:root main header h1 {
	font-size: 40px;
}
```

## CSS für eine einzelne Karte

Im Feld **Eigenes CSS** einer Karte schreibst du ohne Auswahl davor, es gilt nur für diese Karte:

```css
--accent: #ffb36b;
border-radius: 6px;
h3 { color: orange; }
```

## Kurznamen der Karten

| Karte | `data-card` |
|---|---|
| 3D-Drucker | `printer` |
| AdGuard und Pi-hole | `adguard` |
| Alarmanlage | `alarm` |
| Anzeige | `gauge` |
| Auto | `vehicle` |
| Beleuchtung | `lights` |
| Bild | `picture` |
| Countdown und Geburtstage | `countdown` |
| Eigene Karte | `custom` |
| Energiefluss | `energy` |
| Essensplan | `meals` |
| Garten | `garden` |
| Gäste-WLAN | `guest` |
| Gerade wichtig | `now` |
| Gerät | `device` |
| Grundriss und Raumplaner | `floorplan` |
| Hausansicht | `house` |
| Haushaltsgerät | `appliance` |
| Heizungsanlage | `heating` |
| Hinweise | `hints` |
| Kalender | `calendar` |
| Kameras | `cameras` |
| Karte aus Home Assistant | `lovelace` |
| Kartenstapel | `stack` |
| Kinderaufgaben | `chores` |
| Klima | `climate` |
| Knöpfe | `buttons` |
| Kosten je Gerät | `costs` |
| Landkarte | `map` |
| Lichtpunkte | `particles` |
| Liste | `list` |
| Logbuch | `logbook` |
| Medien | `media` |
| Morgen-Checkliste | `routine` |
| Müllabfuhr | `waste` |
| Musik in mehreren Räumen | `multiroom` |
| Personen | `presence` |
| Pinnwand | `notes` |
| Raum | `room` |
| Raumluft | `air` |
| Regenradar | `radar` |
| Rollos | `covers` |
| Saugroboter | `vacuum` |
| Server und Netzwerk | `network` |
| Sonne und Mond | `sun` |
| Status-Leiste | `status` |
| Strompreis | `price` |
| Stromverteilung | `split` |
| Stundenplan | `timetable` |
| Szenen | `scenes` |
| Text | `text` |
| Timer | `timer` |
| To-do-Liste | `todo` |
| Uhr | `clock` |
| Verbrauch | `usage` |
| Verlauf | `graph` |
| Wallbox | `wallbox` |
| Wartung | `maintenance` |
| Webseite | `web` |
| Wetter | `weather` |
| Wochenplan | `week` |
| Zeitbalken | `timeline` |

## Dein Design weitergeben

- **Mit CSS**: Kopiere deine beiden Blöcke. Andere fügen sie bei sich unter **Eigener Code** ein.
- **Ohne CSS**: **Design als Datei sichern** unter **Aussehen**. Eigene Designs aus CSS kommen nicht mit in diese Datei.

Füge CSS von anderen nur ein, wenn du es verstehst oder der Person vertraust.

Weiter mit [Übersetzen](translate.md)
