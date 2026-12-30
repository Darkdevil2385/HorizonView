# Bedienen

[English](../en/use.md) · **Deutsch** · [Inhalt](README.md)

## Schnell finden: die Suche

<img src="../images/de/search.webp" width="420" alt="Suche">

Die Lupe oben rechts, am PC auch Strg+K oder die Taste `/`. Sie findet Geräte, Räume, Seiten, Szenen und Einstellungen und versteht auch „offene Fenster“ oder „Licht Küche“. Lampen und Rollos schaltest du gleich im Ergebnis.

## Schnellsteuerung

<img src="../images/de/quick.webp" width="420" alt="Schnellsteuerung">

Der Blitz oben rechts. Auf Handy und Tablet ziehst du sie auch vom oberen Rand herunter. Unter **Anpassen** wählst du die Schalter aus, für alle oder nur für dich.

## Fenster der Geräte

<img src="../images/de/window-light.webp" width="380" alt="Fenster einer Lampe"> <img src="../images/de/window-climate.webp" width="380" alt="Fenster einer Heizung">

Tippe auf eine Karte oder halte sie gedrückt, dann öffnet sich das Fenster des Geräts. Dort stehen alle Regler, Zeitpläne und der Wochenplan.

![Fenster des Saugroboters](../images/de/window-vacuum.webp)

![Fenster des Wetters](../images/de/window-weather.webp)

![Fenster der Energie](../images/de/window-energy.webp)

## Hinweise

<img src="../images/de/notices.webp" width="420" alt="Hinweise">

HorizonView erkennt selbst, was gerade wichtig ist: Tor offen, Fenster offen bei laufender Heizung, Wäsche fertig, Batterie schwach, Müll morgen. Es steht unter der Glocke.

- Der Knopf erledigt es gleich, z. B. **Schließen**.
- Der Haken heißt „Erledigt“ und gilt auf allen Geräten.
- **Kameras** meldet auf Wunsch, wenn eine Kamera eine Person, ein Paket, ein Fahrzeug, ein Tier oder Bewegung erkennt oder jemand klingelt. **Ansehen** öffnet das Livebild. Einschalten unter Einstellungen → **Hinweise** → **Kameras**, dort wählst du auch, was und welche Kameras gemeldet werden.
- **Meldungen aus Home Assistant** wie eine fehlgeschlagene Anmeldung erklärt HorizonView in einfachen Worten. Steht dazu etwas im Protokoll, öffnet ein Tippen darauf das Protokoll an der passenden Stelle. Das Protokoll findest du auch über die Suche. Sehen können es nur Administratoren.
- Was gemeldet wird, stellst du unter Einstellungen → **Hinweise** ein.

![Protokoll an der passenden Stelle](../images/de/log.webp)

Hinweise erscheinen nur im Dashboard. Sie ersetzen keinen Rauch- oder Einbruchalarm.

## Schneller Timer

<img src="../images/de/timer.webp" width="420" alt="Timer">

Die Stoppuhr oben rechts. Eine Zeit antippen startet sofort, der Timer läuft auf allen Geräten gleichzeitig. Eigene Zeiten, Ton und eine Nachricht ans Handy stellst du unter Einstellungen → **Kopfzeile und Menü** ein.

Sagst du einem Sprachgerät von Home Assistant einen Timer an, erscheint er hier ebenfalls, zu erkennen am sprechenden Kopf (im Bild „Kartoffeln“). Du kannst ihn anhalten, verlängern und beenden. Klingeln tut dann das Sprachgerät. Abschalten: **Gesprochene Timer zeigen**.

## Szenen und Abläufe

<img src="../images/de/flows.webp" width="420" alt="Szenen und Abläufe">

Einstellungen → **Schnellsteuerung und Abläufe** → **Szenen und Abläufe öffnen**.

- Eine **Szene** stellt mehrere Geräte auf einmal ein.
- Ein **Ablauf** macht das von selbst: nach Uhrzeit, nach der Sonne, durch ein Gerät oder wenn jemand kommt oder geht.

Die fertigen Vorschläge sind schon mit deinen Geräten ausgefüllt. Beides liegt in Home Assistant und läuft auch, wenn kein Dashboard offen ist. Schlösser aufschließen, Tore öffnen und die Alarmanlage ausschalten geht hier absichtlich nicht.

## Zeiten und Pläne

| Was | Wo |
|---|---|
| Lampe oder Steckdose zu einer Uhrzeit schalten | Fenster des Geräts → **Neuer Zeitplan** |
| Heizung oder Licht über die ganze Woche | Karte **Wochenplan** oder Fenster des Geräts → Stift |
| Rollos nach Uhrzeit oder Sonne | Uhr auf der Karte **Rollos** → **Zeiten einstellen** |

HorizonView legt dafür Automationen in Home Assistant an. Das kann nur ein Admin.

## Durchsagen

<img src="../images/de/announce.webp" width="420" alt="Durchsage">

Schalte sie zuerst unter Einstellungen → **Durchsagen** ein. Danach schickst du aus der Schnellsteuerung einen Satz an alle anderen Bildschirme. Er erscheint groß und wird mit der Sprachausgabe von Home Assistant vorgelesen.

## Mit dem Haus reden

<img src="../images/de/assist-fly.webp" width="720" alt="Der Lichtschweif fliegt über das Dashboard">

<img src="../images/de/assist.webp" width="420" alt="Gespräch mit dem Assistenten">

Schalte unter Einstellungen → **Sprachassistent** den Assistenten ein. Ein Lichtschweif fliegt dann über dein Dashboard. Darunter bleibt alles bedienbar. Lieber ein Hund, ein Tiger, ein Hirsch oder eine Eule statt der Katze? Das wählst du unter **Gestalt**.

1. Tippe auf den leuchtenden Knopf in der Ecke. Der Schweif fliegt zum Fenster, und daraus entsteht die Katze oder das Tier deiner Wahl.
2. Schreib einen Satz oder tippe auf das Mikrofon, z. B. „Mach das Licht in der Küche an“.
3. Schließe das Fenster, und es geht als Schweif weiter.

**Fünf Tiere zur Auswahl**

<img src="../images/de/assist-animals.webp" width="720" alt="Katze, Hund, Tiger, Hirsch und Eule auf dem Gesprächsfenster">

**Dein eigenes Bild statt eines Tiers**

<img src="../images/de/assist-image.webp" width="420" alt="Ein eigenes Bild sitzt auf dem Gesprächsfenster">

1. Wähle unter **Gestalt** den Eintrag **Eigenes Bild**.
2. Lade ein Bild hoch, z. B. dein Haustier, ein Maskottchen oder ein Logo.
3. Hat das Bild einen Hintergrund, stellst du dein Motiv gleich frei: **Von selbst finden**, **Hintergrund weg** oder mit dem Pinsel. Dann auf **Fertig**.

Mit **Aussehen** zeigst du das Bild in seinen Farben oder nur als Lichtpunkte. Größe, Höhe auf der Kante und **Spiegeln** stehen darunter.

Du brauchst für die Gespräche einen Sprachassistenten in Home Assistant. Er schaltet nur, was du dort für ihn freigegeben hast.

**Kein Mikrofon zu sehen?** Browser geben es nur über eine https-Adresse frei. Am Wandgerät geht es mit der [Linux-App](linux-app.md) ab 0.3.5. Sonst wählst du in den Einstellungen ein Sprachgerät aus Home Assistant, das zuhört. Schreiben geht immer.

**Er hört dich nicht?** Kommt beim Zuhören etwa fünf Sekunden lang nur Stille an, steht im Gesprächsfenster ein Hinweis. Meist ist dann kein Mikrofon angeschlossen oder es ist ausgeschaltet. Viele Wandgeräte haben nur einen Eingang dafür. Kommt Ton an, aber keine Sprache, sprich etwas lauter oder näher am Gerät.

Weiter mit [Alle Einstellungen](settings.md)
