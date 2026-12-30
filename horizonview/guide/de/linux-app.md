# Linux-App

[English](../en/linux-app.md) · **Deutsch** · [Inhalt](README.md)

HorizonView Kiosk ist eine eigene App für Bildschirme mit Linux, z. B. ein Mini-PC mit Touch-Monitor an der Wand.

![Gerätemenü der Linux-App](../images/de/kiosk-menu.webp)

- zeigt HorizonView im Vollbild und startet mit dem Gerät
- schaltet den Bildschirm ab, nachts auf Wunsch früher und dunkler
- Die erste Berührung weckt nur und schaltet nichts.
- wacht auf, wenn es klingelt, ein Timer abläuft, ein Alarm kommt oder jemand etwas durchsagt
- lädt nach einem Ausfall von selbst neu
- Bildschirmtastatur, Lautstärke und Tonausgang
- lässt sich vom Handy oder PC aus steuern

## Das brauchst du

- Linux mit grafischer Oberfläche, am besten Debian oder Ubuntu mit GNOME (64 Bit, amd64 oder arm64)
- HorizonView mit eigenem Port, siehe [Tablet an der Wand](wall.md#in-vier-schritten)

Getestet ist die App auf Debian 13 mit GNOME. Den Bildschirm schaltet sie auch unter KDE, X11 und einigen Wayland-Oberflächen ab. Geht das nicht, wird das Bild nur schwarz.

## Einrichten

1. Öffne HorizonView am PC: Einstellungen → **Wandgeräte** → **App auf einem neuen Gerät einrichten**.
2. Kopiere den Befehl.
3. Füge ihn am Linux-Gerät im Terminal ein, angemeldet als der Benutzer, unter dem die Oberfläche läuft. `sudo` ist nicht nötig.

Der Befehl holt die App von deinem HorizonView und den Browser-Kern Electron (etwa 120 MB) von GitHub, prüft ihn und startet die App. Läuft auf dem Gerät schon TouchKio, schalte dort den Autostart aus.

Kennt die App die Adresse noch nicht, fragt sie danach:

![Erster Start der Linux-App](../images/de/kiosk-setup.webp)

Danach meldest du dich einmal mit deinem Home-Assistant-Benutzer an.

## Das Gerätemenü

Tippe **fünfmal schnell in die linke obere Ecke**, oder drücke Strg+Umschalt+K.

| Knopf | Wirkung |
|---|---|
| **Anzeige und Ton** | Abschaltzeit, Helligkeit, Nacht, Lautstärke, Tonausgang |
| **Bildschirm jetzt aus** | Eine Berührung weckt ihn wieder. |
| **Neu laden** | Lädt HorizonView neu |
| **Adresse ändern** | Wenn Home Assistant umgezogen ist |
| **Mit HorizonView verbinden** | Fernsteuerung einschalten |
| **Als Fenster zeigen** | Beendet das Vollbild |
| **Bildschirmtastatur** | Bei Touch, immer oder aus |
| **Abmelden**, **App beenden** | Fragt vorher nach |

![Anzeige und Ton](../images/de/kiosk-display.webp)

Regler erscheinen nur für das, was dein Gerät kann.

## Mit HorizonView verbinden

![Code zum Verbinden](../images/de/kiosk-code.webp)

1. Wähle im Gerätemenü **Mit HorizonView verbinden**. Ein Code erscheint.
2. Gib ihn in HorizonView unter Einstellungen → **Wandgeräte** ein. Das kann nur ein Admin.

Danach steuerst du das Gerät von dort:

<img src="../images/de/settings-kiosks.webp" width="420" alt="Einstellungen Wandgeräte">

Am Gerät ist dafür kein Port offen: Es fragt selbst bei HorizonView nach. Befehle tragen ein Siegel, fremde nimmt es nicht an.

## Updates

Bringt das Add-on eine neue Fassung mit, steht „Update“ am Gerät. **Aktualisieren** spielt sie ein. Startet sie dreimal nicht, kommt die alte von selbst zurück.

## Wenn etwas nicht klappt

![Meldung bei einem Ausfall](../images/de/kiosk-offline.webp)

| Problem | Lösung |
|---|---|
| „HorizonView ist gerade nicht erreichbar“ | Die App macht von selbst weiter, sobald HorizonView antwortet. Stimmt die Adresse nicht mehr, öffne das **Gerätemenü** → **Adresse ändern**. |
| Mikrofon geht nicht | Die App gibt es nur deinem eigenen Dashboard und nur für den [Sprachassistenten](use.md#mit-dem-haus-reden). Nach der ersten Einrichtung starte das Gerät einmal neu. |
| Kein Ton | **Anzeige und Ton** → anderen Tonausgang wählen und **Testton** drücken. Sitzt der Lautsprecher im Monitor, nimm HDMI. |
| Der Bildschirm wird nur schwarz | Die Oberfläche lässt kein Abschalten zu. GNOME, KDE und X11 können es. |
| Sonst etwas | Das Protokoll liegt am Gerät in `~/.config/horizonview-kiosk/log.txt`. |

Entfernen und weitere Befehle stehen in der [Beschreibung der App](../../horizonview-kiosk/README.md).

Weiter mit [Mit und ohne YAML](yaml.md)
