# HorizonView Kiosk

*([English below](#english))*

Eigene Linux-App, die HorizonView am Wandgerät im Vollbild zeigt. Die Tests, Quellen und das Installationsskript liegen hier, ausgeliefert wird sie mit dem Add-on (`npm run addon` in `horizonview`).

- Einrichtung am Gerät: Adresse eintragen, die App prüft sie
- Anmeldung bleibt nach Neustart erhalten, eigene Zertifikate lassen sich einmalig bestätigen
- Ausfall, Absturz, leere oder hängende Seite: lädt von selbst neu
- Bildschirmtastatur in der App
- Gerätemenü: fünfmal schnell oben links tippen oder Strg+Umschalt+K
- Bildschirm geht nach einstellbarer Zeit aus, nachts auf Wunsch anders; die Seite ruht dabei
- die erste Berührung weckt nur und schaltet nichts
- Helligkeit (über den Monitor oder als Schleier) und Lautstärke
- fremde Webseiten öffnen daneben mit Zurück-Knopf

Schaltwege: GNOME, wlopm, KDE, X11; sonst wird das Bild nur schwarz.

## Verbindung zu HorizonView

Einmal mit Code verbinden (Gerätemenü → „Mit HorizonView verbinden“, dann in HorizonView Einstellungen → Wandgeräte). Danach fragt die App dauerhaft beim Add-on nach Befehlen, es gibt am Gerät keinen offenen Port. `src/protocol.js` beschreibt das Verfahren und wird auch vom Server benutzt, `src/link.js` ist die Seite des Geräts, `src/update.js` spielt neue Fassungen ein. Startet eine neue Fassung dreimal nicht, holt `start.sh` die alte zurück.

Das Mikrofon bekommt nur das eigene Dashboard, für den Sprachassistenten und nur auf Knopfdruck. Damit Chromium es auch über http freigibt, gilt die eingerichtete Adresse beim Start als sicher (`ownOrigins` in `src/rules.js`). Nach der ersten Einrichtung deshalb einmal neu starten. Kamera und Standort bleiben zu.

## Einrichten

Als der Benutzer, unter dem die Oberfläche läuft, ohne `sudo`:

    bash installieren.sh               # einrichten, noch nichts starten
    bash installieren.sh --autostart   # mit dem Gerät starten
    bash installieren.sh --adresse http://HA:8099/ --starten
    bash installieren.sh --entfernen   # wieder löschen, --alles auch Adresse und Anmeldung

Von Hand: `systemctl --user start horizonview-kiosk`. Protokoll: `~/.config/horizonview-kiosk/log.txt`.

## Prüfprogramm

    bash pruefen.sh

Liest nur aus und schreibt `horizonview-pruefung.txt`. Mit `--test` schaltet es zusätzlich Bildschirm und Helligkeit kurz um und fragt jedes Mal vorher. Der Bericht enthält Modell und System, aber keine Benutzer- und Gerätenamen, Adressen oder Seriennummern.

## Tests

    npm test                       # Regeln und die echte App mit Ersatz-Server
    bash tests/installieren.test.sh  # Einrichten, Update, Rückfall in einem eigenen Ordner
    bash tests/pruefen.test.sh     # Prüfprogramm mit nachgebauten Geräten

## English

A dedicated Linux app that shows HorizonView in full screen on a wall device. It ships with the add-on and is set up from HorizonView: Settings → **Wall devices** → **Set up the app on a new device**. The guide has pictures of every step.

- Setup on the device: enter the address, the app checks it
- The sign-in survives a restart, your own certificates can be confirmed once
- Reloads by itself after an outage, a crash or an empty or frozen page
- On-screen keyboard, brightness, volume and sound output
- Device menu: tap the top left corner five times quickly or press Ctrl+Shift+K
- Turns the screen off after a time you choose, differently at night if you like; the first touch only wakes it
- Turning the screen off works through GNOME, wlopm, KDE and X11; otherwise the picture just goes black

**Connection:** The app asks the add-on for commands, no port is open on the device. If a new version fails to start three times, `start.sh` brings back the old one.

**By hand**, as the user who runs the desktop, without `sudo`:

    bash installieren.sh               # set up, do not start yet
    bash installieren.sh --autostart   # start with the device
    bash installieren.sh --adresse http://HA:8099/ --starten   # set the address and start
    bash installieren.sh --entfernen   # remove, add --alles to delete address and sign-in too

Start it with `systemctl --user start horizonview-kiosk`. The log is in `~/.config/horizonview-kiosk/log.txt`.

`bash pruefen.sh` only reads and writes `horizonview-pruefung.txt`: model and system, but no user or device names, addresses or serial numbers. With `--test` it also switches the screen and brightness briefly and asks each time first.
