# Anfangen

[English](../en/start.md) · **Deutsch** · [Inhalt](README.md)

## Das brauchst du

- Home Assistant OS oder Supervised
- ein Gerät mit amd64 oder aarch64, z. B. Mini-PC, Home Assistant Green oder Raspberry Pi 4 und 5
- einen Benutzer mit Admin-Rechten zum Einrichten

YAML, HACS oder weitere Integrationen sind nicht nötig. Wer YAML mag, kann es trotzdem nutzen, siehe [Mit und ohne YAML](yaml.md).

## Installieren

1. Öffne in Home Assistant **Einstellungen → Apps** (in älteren Versionen **Add-ons**) und dort den Store.
2. Tippe oben rechts auf die drei Punkte und dann auf **Repositories**.
3. Trage `https://github.com/Darkdevil2385/HorizonView` ein und füge es hinzu.
4. Suche **HorizonView**, installiere und starte es.
5. Schalte **In Seitenleiste anzeigen** ein.

## Der erste Start

![Begrüßung beim ersten Start](../images/de/first.webp)

Oben wählst du die Sprache, darunter womit du anfangen möchtest:

- **Aus meinem Zuhause bauen**: Vier kurze Schritte durch Räume, Seiten, Farben und Namen. Alles Passende ist schon ausgewählt, **Weiter** genügt.
- **Erst mal ansehen**: Ein Beispiel mit erfundenen Geräten. Dort kannst du alles ausprobieren, nichts wird gespeichert oder geschaltet.
- **Leer beginnen**: Eine leere Seite, **Erste Karte hinzufügen** führt gleich zur Auswahl.
- **Gesichertes Dashboard einlesen**: Eine Datei, die du vorher gesichert hast.

> **Tipp:** Ordne deine Geräte vorher in Home Assistant einem Bereich zu, z. B. „Wohnzimmer“. HorizonView baut daraus die Räume.

## Die Oberfläche

![Startseite mit Menü links und Knöpfen oben rechts](../images/de/start.webp)

| Wo | Was |
|---|---|
| Links | Das Menü mit deinen Seiten. Es kann auch rechts, oben oder unten stehen. |
| Oben rechts: Werte | Temperaturen und mehr, du wählst sie selbst aus. |
| Lupe | Suche nach Geräten, Räumen, Seiten und Einstellungen |
| Blitz | Schnellsteuerung mit den wichtigsten Schaltern |
| Stoppuhr | Schneller Timer |
| Glocke | Hinweise. Sie erscheint nur, wenn es etwas gibt. |
| Sonne oder Mond | Hell und dunkel umschalten |
| Stift | Bearbeiten. Ihn sehen nur Admins. |

So sieht dasselbe Dashboard hell aus:

![Startseite im hellen Aussehen](../images/de/start-light.webp)

## Am Handy

<img src="../images/de/phone.webp" width="280" alt="Startseite am Handy"> <img src="../images/de/phone-room.webp" width="280" alt="Räume am Handy">

Am Handy stehen die Karten untereinander, das Menü ist unten. Wischen wechselt die Seite. Du musst dafür nichts einstellen.

**Als App:** Rufst du HorizonView über seine eigene Adresse auf, lässt es sich installieren. Einstellungen → **Anzeige und App** zeigt, was an deinem Gerät geht. Android und PC brauchen dafür eine https-Adresse. Am iPhone und iPad geht es in Safari über „Teilen“ → „Zum Home-Bildschirm“.

**Eigene Adresse:** Trage beim Add-on unter **Konfiguration → Netzwerk** einen Port ein, z. B. `8099`. Danach öffnest du `http://DEIN-HOME-ASSISTANT:8099` und meldest dich einmal mit deinem Home-Assistant-Konto an.

## Aktualisieren

Gibt es eine neue Version, zeigt Home Assistant sie bei den Updates an. Deine Dashboards, Bilder, Übersetzungen und eigener Code bleiben erhalten. Was neu ist, steht beim Add-on unter **Änderungsprotokoll**. Eine Sicherung in Home Assistant vor dem Update schadet nie.

Weiter mit [Bearbeiten](edit.md)
