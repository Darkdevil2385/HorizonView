# Tablet an der Wand

[English](../en/wall.md) · **Deutsch** · [Inhalt](README.md)

Das geht mit jedem Tablet und Browser. Für einen Bildschirm mit Linux gibt es zusätzlich eine [eigene App](linux-app.md).

## In vier Schritten

1. **Port eintragen:** beim Add-on unter **Konfiguration → Netzwerk**, z. B. `8099`. Am Tablet öffnest du dann `http://DEIN-HOME-ASSISTANT:8099`, ganz ohne Seitenleiste.
2. **Eigener Benutzer:** Lege in Home Assistant einen Benutzer ohne Admin-Rechte an und melde das Tablet damit an.
3. **Eigenes Dashboard:** Einstellungen → **Dashboards und Benutzer** → **Neues Dashboard aus meinem Zuhause**. Bei **Wer sieht welches Dashboard?** gibst du es dem Benutzer.
4. **Größe:** Einstellungen → **Größe und Bildschirm** → **Auf anderen Bildschirmen** → **Automatisch einpassen**. Dann kannst du am PC bearbeiten, und es passt an der Wand.

## Wandpanel

<img src="../images/de/settings-wall.webp" width="420" alt="Einstellungen Wandpanel">

- **Zurück zur Startseite nach**: wenn niemand mehr tippt
- **Bildschirm abdunkeln nach**: Eine Berührung macht ihn wieder hell.
- **Aufwecken durch**: z. B. ein Bewegungsmelder
- **Kamera zeigen, wenn …**: Die Türkamera erscheint groß, sobald es klingelt, auf Wunsch mit Klingelton. Im Browser hörst du ihn erst, wenn auf dem Gerät einmal getippt wurde.

## Bildschirmschoner

![Bildschirmschoner mit Uhr und Wetter](../images/de/saver.webp)

Uhr, Datum, Wetter, Musik und Hinweise vor eigenen Fotos oder [Lichtpunkten](effects.md). Fotos lädst du hoch oder nimmst einen Ordner aus den Medien von Home Assistant. Nachts zeigt er auf Wunsch nur eine dunkle Uhr. Mit **Jetzt ansehen** probierst du ihn aus.

## Schutz und PIN

<img src="../images/de/settings-guard.webp" width="420" alt="Einstellungen Schutz und PIN">

- **Tippschutz**: fragt nach, bevor Garage, Schloss oder Alarmanlage geschaltet werden. Andere Geräte wählst du dazu.
- **PIN**: 4 bis 8 Ziffern, für Geräte, ganze Seiten oder das Bearbeiten.
- **Bildschirm sperren**: nach einer Pause oder sofort, z. B. zum Abwischen.
- **PIN vergessen?** In Home Assistant beim Add-on unter **Konfiguration** „PIN entfernen“ einschalten, speichern, neu starten und wieder ausschalten.

> Der Schutz gilt für die Bedienung in HorizonView. Wer Home Assistant selbst öffnet, kann dort weiter alles schalten. Deshalb lohnt sich der eigene Benutzer ohne Admin-Rechte.

Weiter mit [Linux-App](linux-app.md)
