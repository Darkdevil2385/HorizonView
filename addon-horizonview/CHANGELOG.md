# Changelog

## 1.0.13

### Deutsch

**Neu und geändert**

- **Skyfin-Integration in der Medienkarte**: Melden zwei Integrationen denselben Fernseher, nimmt die Karte jetzt den Player von Skyfin. Er kennt auch Radio, Spotify und Podcasts und liefert den Schriftzug zum Film, falls sonst keiner gefunden wird.

**Behoben**

- **„Karte hinzufügen“ öffnete sich nicht**: Bei manchen Integrationen ist die Kennung eines Geräts eine Zahl statt Text. Dann blieb das Fenster zu und es erschien **e.normalize is not a function**. Solche Kennungen werden jetzt richtig gelesen. Kommt eine einzelne Karte mit einem Gerät nicht zurecht, bleiben alle anderen trotzdem wählbar.

### English

**New and changed**

- **Skyfin integration in the media card**: If two integrations report the same TV, the card now uses the Skyfin player. It also knows radio, Spotify and podcasts and provides the title lettering of a film if none is found elsewhere.

**Fixed**

- **"Add card" did not open**: Some integrations use a number instead of text as the ID of a device. The window then stayed closed and **e.normalize is not a function** appeared. Such IDs are now read correctly. If a single card cannot cope with a device, all other cards can still be chosen.

## 1.0.12

### Deutsch

**Vereinfacht**

- **Meldungen aus Home Assistant verständlich**: Statt „Login attempt failed“ steht unter der Glocke jetzt, was passiert ist: ob der Versuch aus dem Internet oder aus deinem Heimnetz kam, dass er abgewiesen wurde und ob du etwas tun musst. Auch gesperrte Adressen und Integrationen, die nicht starten, werden erklärt.
- **Müllabfuhr**: Alle Tonnen zeigen die Tage bis zur Abholung, etwa **in 3 Tagen**. Auf Wunsch erscheint stattdessen der Wochentag, und du bestimmst mit **Wochentag anzeigen**, ab wann. Als Wort im Kalendereintrag gehen mehrere mit Komma.

**Neu und geändert**

- **Sprachassistent auf dem Dashboard**: Ein funkelnder Lichtschweif fliegt über dein Dashboard. Tippst du auf den Knopf in der Ecke, wird daraus Punkt für Punkt ein Tier, das auf dem Gesprächsfenster sitzt, atmet und blinzelt. Dort schreibst oder sprichst du. Die Antworten kommen vom Sprachassistenten deines Home Assistant. Einschalten unter **Einstellungen → Sprachassistent**, sonst bleibt alles, wie es war.
- **Fünf Tiere oder dein eigenes Bild**: Katze, Hund, Tiger, Hirsch und Eule stehen zur Wahl. Oder du lädst dein Haustier, ein Maskottchen oder ein Logo hoch und stellst es gleich dort frei. Aussehen, Farben, Größe, Tempo, Höhe und wann der Schweif fliegt, stellst du einzeln ein.
- **Sprechen**: Browser geben das Mikrofon nur über https frei. Am Wandgerät mit Linux geht es mit der Kiosk-App ab 0.3.5. Sonst wählst du ein Sprachgerät aus Home Assistant. Schreiben geht überall. Hört das Mikrofon nichts, sagt dir das Fenster, woran es liegen kann.
- **Gesprochene Timer**: Stellst du einen Timer an einem Sprachgerät, erscheint er auch in HorizonView: in der Karte **Timer**, im **Schnelltimer** und in **Gerade wichtig**. Dort kannst du ihn anhalten, verlängern und beenden. Das Sprachgerät muss seine Timer in Home Assistant als Timer-Liste (`timer_list`) führen. Ausschalten kannst du es mit **Gesprochene Timer zeigen**.
- **Direkt ins Protokoll**: Tippe auf eine Meldung aus Home Assistant, und das Protokoll öffnet sich in HorizonView genau an der passenden Stelle. Du findest es auch über die Suche. Sehen können es nur Administratoren.

**Behoben**

- Von zwei gleich benannten Einträgen erschien nur einer: bei Tonnen, Kinderaufgaben, Belohnungen, Morgen-Checkliste und Listen.
- Eine Timer-Karte, die nur Timer aus Home Assistant zeigt und sich sonst ausblendet, blieb leer stehen, wenn anderswo ein HorizonView-Timer lief.
- Auf Englisch heißen die vorgeschlagenen Tonnen der Müllabfuhr jetzt auch englisch.

### English

**Simplified**

- **Home Assistant notifications in plain words**: Instead of “Login attempt failed”, the bell now tells you what happened: whether the attempt came from the internet or your home network, that it was rejected, and whether you need to do anything. Blocked addresses and integrations that do not start are explained too.
- **Waste collection**: All bins show the days until collection, for example **in 3 days**. If you prefer, the weekday appears instead, and **Show the weekday** sets from when. The word in the calendar entry can be several, separated by commas.

**New and changed**

- **Voice assistant on the dashboard**: A sparkling trail of light flies over your dashboard. Tap the button in the corner and, dot by dot, it turns into an animal that sits on the chat window, breathes and blinks. There you write or speak. The answers come from the voice assistant of your Home Assistant. Turn it on under **Settings → Voice assistant**, otherwise everything stays as it was.
- **Five animals or your own picture**: Choose a cat, dog, tiger, stag or owl. Or upload your pet, a mascot or a logo and cut it out right there. Appearance, colours, size, speed, height and when the trail flies can all be set individually.
- **Speaking**: Browsers only allow the microphone over https. On a Linux wall device it works with the kiosk app from 0.3.5. Otherwise choose a voice device from Home Assistant. Writing works everywhere. If the microphone hears nothing, the window tells you what may be wrong.
- **Spoken timers**: Set a timer on a voice device and it also appears in HorizonView: in the **Timer** card, in the **quick timer** and in **Important now**. You can pause, extend and stop it there. The voice device has to keep its timers in Home Assistant as a timer list (`timer_list`). Turn it off with **Show spoken timers**.
- **Straight to the log**: Tap a Home Assistant notification and the log opens inside HorizonView at the matching entry. You can also find it through the search. Only administrators can see it.

**Fixed**

- Of two entries with the same name only one appeared: for bins, chores, rewards, the morning checklist and lists.
- A timer card that only shows timers from Home Assistant and hides itself otherwise stayed visible but empty while a HorizonView timer was running elsewhere.
- In English the suggested waste bins now have English names.

## 1.0.9

### Deutsch

**Neu und geändert**

- **Profilbild frei verschieben**: In der runden Schablone lässt sich das Bild jetzt auch über den Rand hinaus schieben und kleiner machen als der Kreis. Bleibt etwas frei, wählst du die **Farbe dahinter**, sonst ist dort die Farbe der Karte zu sehen. Dicht am Rand und in der Mitte rastet das Bild ein.
- Hast du mit 1.0.8 schon einen Ausschnitt gewählt, sieh ihn dir einmal an und stell ihn bei Bedarf neu ein.

### English

**New and changed**

- **Move profile pictures freely**: In the round template you can now drag the picture beyond the edge and make it smaller than the circle. If part of the circle stays empty, choose the **Color behind it**, otherwise the color of the card shows. Close to the edge and in the middle the picture snaps into place.
- If you already chose a crop with 1.0.8, take a look at it and set it again if needed.

## 1.0.8

### Deutsch

**Behoben**

- **Verzerrte Profilbilder**: Bei Personen zog ein Bild im Hochformat den runden Rahmen in der Ansicht **Große Bilder** auseinander. Der Rahmen bleibt jetzt immer rund, bei jedem Format.

**Neu und geändert**

- **Ausschnitt selbst wählen**: Lädst du bei einer Person oder einem Kind ein Bild hoch, liegt danach eine runde Schablone darüber. Zieh das Bild an seine Stelle und mach es mit dem Regler, dem Mausrad oder zwei Fingern größer oder kleiner. **Fertig** übernimmt den Ausschnitt, **Zurücksetzen** stellt den Anfang wieder her.
- **Jederzeit änderbar**: Mit **Ausschnitt wählen** änderst du ihn später wieder. Dein Bild selbst wird nicht beschnitten. Es geht auch mit dem Bild, das aus Home Assistant kommt.

**Vereinfacht**

- **Bild** steht bei Personen und Kindern jetzt gleich oben und nicht mehr unter **Weitere Einstellungen**.

Du musst nichts neu einrichten.

### English

**Fixed**

- **Distorted profile pictures**: For people, a portrait picture stretched the round frame in the **Large pictures** view. The frame now always stays round, whatever the format.

**New and changed**

- **Choose the crop yourself**: When you upload a picture for a person or a child, a round template is placed over it. Drag the picture into place and make it larger or smaller with the slider, the mouse wheel or two fingers. **Done** applies it, **Reset** goes back to the start.
- **Change it any time**: **Choose the crop** lets you adjust it later. Your picture itself is not cut. It also works with the picture that comes from Home Assistant.

**Simplified**

- **Picture** is now shown right away for people and children instead of under **More settings**.

You do not have to set anything up again.

## 1.0.7

### Deutsch

**Behoben**

- **Energie zeigte „Diese Karte hat einen Fehler“**: Das passierte, wenn sich zwei Geräte aus dem Energie-Dashboard von Home Assistant denselben Leistungssensor teilen, zum Beispiel Heizen und Kühlen einer Klimaanlage. Der Sensor steht jetzt einmal da.
- **Doppelte Einträge**: Steht ein Gerät in einer Karte zweimal, zum Beispiel nach einer Änderung im YAML, zeigt HorizonView es einmal. Vorher brach die ganze Karte ab. Das gilt für alle Karten.

**Neu und geändert**

- **Fehler melden**: Im Bericht steht jetzt auch bei solchen Fehlern der Name des Fehlers.

Du musst nichts neu einrichten.

### English

**Fixed**

- **Energy showed “This card has an error”**: This happened when two devices from the Home Assistant energy dashboard share the same power sensor, for example heating and cooling of an air conditioner. The sensor is now listed once.
- **Duplicate entries**: If a device is listed twice in a card, for example after a change in YAML, HorizonView shows it once. Before, the whole card stopped working. This applies to all cards.

**New and changed**

- **Reporting errors**: The report now includes the name of the error for this kind of problem, too.

You do not have to set anything up again.

## 1.0.6

### Deutsch

**Behoben**

- **Einrichtung blieb bei „Fast fertig“ stehen**: Nach **Dashboard erstellen** passierte nichts, wenn das erste Klimagerät keine Raumtemperatur meldet. Das ist zum Beispiel bei manchen Klimaanlagen und Heizkörperreglern so. Dein Dashboard war schon gespeichert und erscheint nach dem Update von selbst.
- **Fehlende Werte**: Meldet ein Gerät etwas nicht, steht dort jetzt überall ein Strich, statt dass die Anzeige abbricht.

**Neu und geändert**

- **Ein Fehler bleibt an seiner Stelle**: Macht ein Teil der Seite Probleme, zum Beispiel die Kopfzeile, das Menü oder eine Karte, läuft alles andere weiter. Bearbeiten geht auch dann noch.
- **Innen-Temperatur**: Beim ersten Einrichten nimmt HorizonView für **Innen** in der Kopfzeile nur ein Klimagerät, das die Temperatur auch misst.

### English

**Fixed**

- **Setup got stuck on “Almost done”**: Nothing happened after **Create dashboard** if the first climate device does not report a room temperature. This is the case with some air conditioners and radiator valves, for example. Your dashboard was already saved and appears by itself after the update.
- **Missing values**: If a device does not report something, you now see a dash everywhere instead of the display breaking.

**New and changed**

- **An error stays where it is**: If one part of the page has a problem, for example the header, the menu or a card, everything else keeps running. You can still edit, too.
- **Indoor temperature**: During the first setup, HorizonView only uses a climate device for **Inside** in the header if it actually measures the temperature.

## 1.0.5

### Deutsch

**Vereinfacht**

- **Leere Seite**: Ein großer Knopf **Erste Karte hinzufügen** führt gleich zur Auswahl. Bisher musstest du dafür erst eine Zeile mit Spalten anlegen. Außerhalb vom Bearbeiten steht dort **Seite füllen**.
- **Leer beginnen** startet mit **Einfach**, also nur mit den wichtigsten Einstellungen, und zeigt die drei wichtigsten Handgriffe.
- **Ein Name für dasselbe**: Der aufklappbare Bereich heißt jetzt überall **Weitere Einstellungen** (vorher teils „Erweitert“).
- **Hilfe** beginnt mit **Erste Schritte**.
- **Verständlichere Hinweise** bei Energie und bei **Kosten je Gerät**: Du siehst, was du nachsehen sollst und woher der Strompreis kommt.

**Neu und geändert**

- **Kamera-Meldungen**: Auf Wunsch meldet HorizonView, wenn eine Kamera eine Person, ein Paket, ein Fahrzeug, ein Tier oder Bewegung erkennt oder jemand klingelt: unter der Glocke, in der Karte **Hinweise** und kurz auf dem Bildschirm. **Ansehen** öffnet das Livebild. Einschalten unter Einstellungen → **Hinweise** → **Kameras**.
- **Aus meinem Zuhause bauen**: Unter den Personen steht, was gerade läuft, und Szenen ohne Symbol bekommen eines, das zum Namen passt.
- **Strompreis**: Maus oder Finger auf dem Diagramm zeigen Uhrzeit und Preis an dieser Stelle, bei Linie und Balken.

**Behoben**

- **Strompreis**: Mit der Darstellung **Linie** und Preisen je Viertelstunde standen statt der günstigsten Stunden einzelne Striche an der falschen Stelle. Jetzt ist es ein durchgehender Streifen am richtigen Platz.

Deine bisherigen Karten und Dashboards bleiben, wie sie sind.

### English

**Simplified**

- **Empty page**: One large button, **Add the first card**, takes you straight to the selection. Before, you had to create a row with columns first. When you are not editing, the button says **Fill the page**.
- **Start empty** begins with **Simple**, so you only see the most important settings, and shows the three basic steps.
- **One name for the same thing**: The fold-out section is now called **More settings** everywhere (it was “Advanced” in some places).
- **Help** starts with **First steps**.
- **Clearer hints** for energy and for **Cost per device**: You can see what to check and where the electricity price comes from.

**New and changed**

- **Camera messages**: If you want, HorizonView tells you when a camera detects a person, a package, a vehicle, an animal or motion, or when someone rings: under the bell, in the **Hints** card and briefly on screen. **View** opens the live picture. Turn it on under Settings → **Hints** → **Cameras**.
- **Build from my home**: What is running right now is shown below the people, and scenes without an icon get one that fits their name.
- **Electricity price**: Point at the chart to see the time and price there, for lines and bars.

**Fixed**

- **Electricity price**: With the **Line** style and quarter-hourly prices, the cheapest hours showed up as separate strokes in the wrong place. They are one band in the right place now.

Your existing cards and dashboards stay as they are.

## 1.0.4

**Fix für den YAML-Editor / Fix for the YAML editor**

- **Jedes Dashboard im YAML ändern**: Oben im YAML-Fenster wählst du das Dashboard und speicherst es direkt, ohne vorher dorthin zu wechseln. **Zurücknehmen** macht es rückgängig, **Erst ansehen** zeigt beim offenen Dashboard vorher das Ergebnis.
- **Datei einlesen** sagt jetzt, welche Karten neu sind oder wegfallen, und warnt, wenn die Datei zu einem anderen Dashboard gehört oder gar nichts ändert.
- **Änderungen kommen von selbst an**: Offene Tablets und Wandgeräte zeigen ein gespeichertes Dashboard nach spätestens 20 Sekunden, ohne Neuladen.
- **Edit any dashboard as YAML**: choose it at the top of the window and save it without switching to it. **Import file** tells you what changes. Devices that are open show a saved dashboard by themselves within 20 seconds.

## 1.0.3

- **YAML im großen Fenster**: **Als YAML ansehen und speichern** öffnet jetzt ein großes Fenster mit Zeilennummern, Farben, Suche und einer Liste aller Seiten und Karten zum Hinspringen.
- **Fehler finden und korrigieren**: Fehler erscheinen beim Tippen mit Zeile und Erklärung. **Korrigieren** zeigt, was sich ändert, und behebt es, **Alle korrigieren** erledigt die eindeutigen Stellen auf einmal. Auch unbekannte Geräte und Karten werden gemeldet.
- **Datei einlesen**: Eine gespeicherte Datei lässt sich direkt in das offene Dashboard übernehmen, ohne ein zweites anzulegen.
- **YAML in a large window**: line numbers, colours, search and a list of all pages and cards. Errors appear while you type, with line and explanation, and are corrected where possible. **Import file** brings a saved file straight into the open dashboard.

## 1.0.2

- **Dashboards als YAML**: Unter **Dashboards und Benutzer** → **Als YAML ansehen und speichern** siehst du jedes Dashboard als Text, kannst es kopieren, ändern und auf dem Computer speichern, auf Wunsch alle auf einmal. **Übernehmen aus Datei** liest die Dateien wieder ein.
- **Dashboards as YAML**: under **Dashboards and users** → **View and save as YAML** you see every dashboard as text and can copy, change and save it on your computer, all at once if you like.
- **Wallbox von Enpal**: Die Karte findet jetzt auch die Knöpfe zum Starten und Stoppen und nimmt immer die echte Ladeleistung.

## 1.0.1

- **Günstig laden**: Im Fenster der Wallbox legst du fest, wann dein Auto lädt: bis zu einem bestimmten Strompreis, in den günstigsten Stunden bis zu einer Uhrzeit oder zu einer festen Zeit. Das Add-on schaltet selbst, auch ohne offenes Dashboard. **Laden starten** geht trotzdem jederzeit. Ohne Plan ändert sich nichts.
- **Cheap charging**: in the window of the wallbox you decide when your car charges: up to a certain electricity price, in the cheapest hours before a set time, or at a fixed time. The add-on switches by itself, even when no dashboard is open.
- Wallboxen mit OCPP zeigen „Verbunden, wartet“ statt „Bereit“, wenn das Auto gerade angesteckt wurde.

## 1.0.0

Die erste Version für alle, mit [Leitfaden auf GitHub](https://github.com/Darkdevil2385/HorizonView/blob/main/docs/de/README.md) auf Deutsch und Englisch. / The first public version, with a [guide on GitHub](https://github.com/Darkdevil2385/HorizonView/blob/main/docs/en/README.md) in German and English.

- **Eigene Designs mit CSS**: Unter **Eigener Code** fügst du eine Vorlage ein und änderst die Farben. Danach steht dein Design neben Aurora und Ozean in der Auswahl. Der Leitfaden erklärt jeden Wert.
- **Your own designs with CSS**: insert a template under **Custom code** and change the colours. Your design is then listed next to Aurora and Ocean.

## 0.9.76

- **Neue Designs**: Aurora, Ozean, Wald, Lavendel, Abendrot und Graphit ersetzen die bisherigen. Jedes hat eine eigene helle und dunkle Fassung und wechselt mit Hell und Dunkel mit. Das Standarddesign bleibt, wie es ist.
- **Alles passt dazu**: Hintergrund, Karten, Fenster, Schalter, die Medien-Karte und die Lichtpunkte nehmen die Farben des Designs an. Eigene Farben gehen weiter vor.
- **Geführter Start**: Auch dort wählst du jetzt eins dieser Designs, mit Vorschau auf der ganzen Seite.
- Wer eins der alten Designs benutzt, behält sein Aussehen, bis ein neues gewählt wird.

## 0.9.75

- **Andere Sprachen**: Unter **Sichern, Sprache und Code** übersetzt du HorizonView direkt im Browser in jede weitere Sprache. Links steht der vorhandene Text, rechts deiner. Gespeichert wird von selbst, was fehlt, erscheint auf Englisch.
- **Wörter aus Home Assistant**: Was Home Assistant schon übersetzt hat, ist in einer neuen Sprache gleich eingetragen. Zustände, die HorizonView nicht kennt, heißen jetzt in jeder Sprache wie in Home Assistant, auch auf Deutsch.
- **Für alle einreichen**: speichert deine Übersetzung als Datei und öffnet das passende Formular bei GitHub.
- **Datum und Zahlen** richten sich von selbst nach der gewählten Sprache.

## 0.9.74

- **Raumplaner**: Die Grundriss-Karte kann jetzt viel mehr. Fang mit deinen Räumen, einem eigenen Bild oder einer leeren Fläche an.
- **Alle Geräte frei platzieren**: Jedes Gerät und jeder Sensor aus Home Assistant lässt sich auf den Plan ziehen, auch ohne Raum. Zu sehen ist wahlweise Symbol, Name, Wert oder Bild, Kameras zeigen ihr Bild.
- **Elemente**: Möbel, Texte, Knöpfe, Werte, Flächen und eigene Bilder. Du kannst sie verschieben, vergrößern, drehen, feststellen und mit einem Gerät verknüpfen.
- **Fehlerfenster**: Geht etwas schief, sehen Administratoren ein kleines Fenster und können den Fehler bei GitHub melden. Persönliche Angaben sind entfernt, verschickt wird nichts von selbst. Abschaltbar unter **Sichern, Sprache und Code**.

## 0.9.73

- **Leitfaden mit Bildern**: Installieren, Bearbeiten, alle Karten, alle Einstellungen, Wandtablet und Linux-App, auf Deutsch und Englisch. Er gehört zur Projektseite bei GitHub.
- **Vorschau auf Englisch**: Die erfundenen Geräte heißen jetzt auch englisch, und die beiden Kameras zeigen gezeichnete Bilder.
- **Englische Texte**: Die Lüfterstufe „Auto“ hieß bei der Klimaanlage „Car“.
- **Durchsage**: Der Knopf zum Abschicken heißt jetzt „Jetzt durchsagen“.
- **Port**: Der Vorschlag in der Konfiguration ist jetzt 8099. Den bisherigen Vorschlag 5060 sperren Browser.

## 0.9.72

- **Fehler und Geräte melden**: „Über HorizonView“ führt zur Projektseite auf GitHub, „Gerät melden“ öffnet dort das passende Formular. Verschickt wird nichts von selbst.
- **TMDB-Logo** unter „Über HorizonView“, wie TMDB es verlangt.

## 0.9.71

- **Bereit zur Weitergabe**: Zugangsschlüssel stecken nicht mehr im Programm. Wer HorizonView neu einrichtet, trägt für Film- und Serienbilder einen eigenen kostenlosen Schlüssel ein. Die Karte **Medien** weist darauf hin, der Weg zum Schlüssel steht in den Einstellungen.
- **Neue Hintergründe**: sechs eigens gezeichnete Bilder für den Mediaplayer liegen bei. Eigene Bilder bleiben, wie sie sind.
- **Über HorizonView**: Version und alle Lizenzen stehen in den Einstellungen unter „Sichern, Sprache und Code“.
- **Spielebilder** brauchen nur noch den Schlüssel von IGDB, nicht mehr zusätzlich den von TMDB.

## 0.9.70

- **Neue Karte Grundriss**: dein Zuhause von oben oder schräg wie ein Puppenhaus. Lampen leuchten in ihrer Farbe in den Raum, Fenster, Türen und Tore zeigen, ob sie offen sind, Rollos, wie weit sie zu sind. Gerät antippen schaltet, Raum antippen zeigt alles darin.
- **Selbst zeichnen**: „Grundriss bearbeiten“ öffnet eine große Zeichenfläche, auch am Handy. Der Anfang entsteht aus deinen Räumen in Home Assistant samt Lampen und Fenstern, du ziehst nur noch zurecht. Eine verschobene Wand nimmt die Nachbarräume, Fenster und Türen mit, und Maße kannst du in Metern eintragen.
- **Räume über Eck, mehrere Stockwerke, eigene Vorlage**: Ecken lassen sich ausschneiden, jedes Stockwerk hat seinen Reiter, und über einem hochgeladenen Bild deines Grundrisses kannst du die Räume nachzeichnen.
- **Räume färben**: auf Wunsch nach Temperatur oder Luftfeuchte. Böden, Farben, Symbole, Größen und Drehung sind einzeln einstellbar.

## 0.9.69

- **Kalender mit den richtigen Farben**: Steht ein Termin bei einer Person und auch im Familienkalender, bekommt er jetzt die Farbe der Person. Bisher gewann mal der eine, mal der andere. Termine, die bei mehreren Personen stehen, behalten die Farbe des Familienkalenders.
- **Farben leichter zu unterscheiden**: Ein Kalender ohne eigene Farbe bekommt keine mehr, die einer von dir gewählten ähnelt.

## 0.9.68

- **Unten wieder Rand**: Bei wenig Platz rutschte der Inhalt mancher Karten bis an die untere Kante, etwa beim Abfall am Wandgerät. Jetzt behält jede Karte ihren Rand und zeigt ihren Inhalt dafür etwas knapper.
- **Abfall-Karte**: Die Überschrift bleibt länger stehen, wenn die Karte niedrig ist.

## 0.9.67

- **Neue Karte Stromverteilung**: zeigt als Bänder, woher der Strom kommt und in welche Geräte er fließt, gerade jetzt, heute, im Monat oder im Jahr. Auf Wunsch stehen die Räume dazwischen. Was kein Gerät misst, erscheint als eigenes Band.
- **Neue Karte Kosten je Gerät**: Rangliste oder Ring mit dem teuersten Gerät zuerst, für Tag, Woche, Monat und Jahr und mit Vergleich zum Zeitraum davor. Mit einem Preissensor wie Tibber rechnet sie jede Stunde mit ihrem Preis. Eigener Solarstrom zählt auf Wunsch als kostenlos.
- **Was immer mitläuft**: Tippst du ein Gerät an, siehst du seinen Verlauf und bei Geräten mit Leistungssensor, was sie dauernd ziehen und was das im Jahr kostet.
- **Geräte suchen**: Beide Karten finden Steckdosen, Klimageräte, Wallbox und andere Geräte mit Strommessung selbst. Mehrere Zähler eines Geräts, etwa für Heizen und Kühlen, zählen zusammen. Die Werte fürs ganze Haus kommen aus deiner Karte „Energiefluss“.

## 0.9.66

- **Neue Karte Essensplan**: Tag antippen, Gericht eintragen, fertig. Frühere Gerichte stehen zum Antippen bereit, und „Überrasch mich“ sucht eines aus, das länger nicht dran war. Zutaten merkt sich die Karte und setzt sie auf Wunsch auf den Einkaufszettel. Zwei Tage tauschen geht auch.
- **Neue Karte Kinderaufgaben**: Jedes Kind hakt seine Aufgaben ab und sammelt auf Wunsch Punkte für Belohnungen. Aufgaben gelten täglich, an bestimmten Tagen oder einmal pro Woche, wechseln reihum oder gehören dem, der zuerst kommt. Punkte vergeben und einlösen lässt sich auf Administratoren beschränken.
- **Neue Karte Stundenplan**: zeigt den heutigen oder nächsten Schultag, wann Schluss ist und was in den Ranzen muss, oder die ganze Woche. Woche A und B im Wechsel und Ferien aus einem Kalender kennt sie auch.
- **Neue Karte Morgen-Checkliste**: Anziehen, Zähne putzen, Ranzen packen, mit der Zeit bis zum Losgehen. Jeden Tag beginnt sie von vorn.
- Du findest alle vier beim Hinzufügen unter **Haushalt**. Gerichte, Haken und Punkte sind auf allen Geräten gleich und bleiben auf deinem Home Assistant.

## 0.9.65

- **Neue Karte Wochenplan**: Zeiten für Heizung, Licht, Steckdosen, Schalter und Ventilatoren zeichnest du mit dem Finger als Balken über die Woche. Einen Tag überträgst du mit einem Tipp auf andere, und derselbe Plan passt auch für mehrere Geräte. Wer nicht bei null anfangen will, nimmt einen fertigen Plan. Den Wochenplan findest du auch im Fenster des Geräts.
- **Dazwischen absenken oder ausschalten**: Bei der Heizung bestimmst du, was zwischen den Zeiten gilt. Geschaltet wird in Home Assistant, also auch ohne offenes Dashboard.
- **Neue Karte Sonne und Mond**: Weg der Sonne über den Tag, Auf- und Untergang, Tageslänge, goldene Stunde und der Mond, wie er heute aussieht. Antippen zeigt auch die nächsten Tage. Gerechnet wird auf deinem Gerät, es wird nichts abgefragt.
- **Bereiche auf- und zuklappen**: Gib einer Zeile beim Bearbeiten eine Überschrift und stelle daneben ein, ob sie sich aufklappen lässt. Anfangs offen, zu oder nur am Handy zu. Jedes Gerät merkt sich für sich, was offen ist.

## 0.9.64

- **Schnelltimer oben rechts**: Auf die Stoppuhr tippen, Zeit antippen, läuft. Solange einer läuft, steht die Restzeit im Knopf. Eigene Dauer und ein Name gehen auch, und der Timer läuft auf allen Geräten gleichzeitig.
- **Ausblenden und anpassen**: Unter **Einstellungen → Kopfzeile und Menü** schaltest du den Knopf aus oder legst eigene Zeiten, Klingelton, Lautstärke und eine Nachricht ans Handy fest. Auf Wunsch steht er auch im Menü.
- Wandgeräte mit dunklem Bildschirm bekommen Timer von anderen Geräten jetzt ebenfalls mit und gehen zum Klingeln an. Pünktlich klappt das mit der Kiosk-App 0.3.4 aus diesem Update, vorher konnte es bis zu einer Minute dauern.

## 0.9.63

- **Kiosk-App als Fenster**: Verkleinert erscheint sie jetzt in der Mitte des Bildschirms. Vorher lag ihre Titelleiste unter der Leiste von GNOME und ließ sich kaum greifen. Auf kleinen Bildschirmen ist das Fenster passend kleiner. Das steckt in der Kiosk-App 0.3.3.

## 0.9.62

- **Tonausgang wählen**: Hat ein Wandgerät mehrere Ausgänge, z. B. HDMI und USB, wählst du ihn jetzt unter **Einstellungen → Wandgeräte** oder am Gerät unter „Anzeige und Ton“. Der Umweg über den Linux-Desktop entfällt.
- **Testton**: Ein Knopf spielt am Wandgerät einen Gong. So hörst du sofort, ob Ausgang und Lautstärke stimmen. Ein dunkler Bildschirm geht dafür an.
- Beides braucht die Kiosk-App 0.3.2, sie steckt in diesem Update.

## 0.9.61

- **Ton über HDMI am Wandgerät**: Mit dem dunklen Bildschirm verschwindet auch sein Lautsprecher. Durchsagen und Klingelton warten nach dem Aufwecken jetzt, bis man sie wirklich hört. Der Text erscheint weiter sofort.
- **Lautstärke im Dunkeln**: Der Regler unter „Wandgeräte“ zeigte und stellte bei dunklem Bildschirm eine andere Tonkarte. Jetzt gilt er immer für den richtigen Ausgang. Beides braucht die Kiosk-App 0.3.1, sie steckt in diesem Update.

## 0.9.60

- **Behoben**: Der erste Gong oder Klingelton nach dem Laden der Seite konnte stumm bleiben.

## 0.9.59

- **Durchsagen**: Einen Satz schreiben oder antippen, er erscheint groß auf allen anderen Bildschirmen und wird vorgelesen. Vorlesen übernimmt die Sprachausgabe von Home Assistant, am liebsten eine im eigenen Haus wie Piper. Dunkle Wandgeräte wachen dabei auf.
- Ton davor, Lautstärke, Stimme, Dauer, fertige Sätze und eine Zeit ohne Ton sind einstellbar, ebenso auf welchem Dashboard die Durchsage erscheint. Einzelne Geräte lassen sich stumm schalten. Am Anfang ist alles aus: **Einstellungen → Durchsagen**.
- **Klingelton zur Kamera**: Beim Wandpanel bekommt jeder Auslöser auf Wunsch einen Ton, z. B. eine Türklingel. Ohne Kamera klingelt es nur. Antippen beendet das Klingeln.

## 0.9.58

- **Neuer Bereich „Wandgeräte“** in den Einstellungen für Bildschirme mit der Kiosk-App (Linux). Von Handy oder PC aus stellst du ein: Bildschirm an und aus, wann er ausgeht, Helligkeit, eigene Werte für die Nacht, Lautstärke, Tastatur, Vollbild oder Fenster. Neu laden und Neustarten geht auch.
- **Verbinden mit Code**: Am Gerät „Mit HorizonView verbinden“ antippen und den sechsstelligen Code in den Einstellungen eingeben. Das kann nur ein Admin.
- **Updates für die App kommen mit dem Add-on**, ein Knopf spielt sie ein. Startet eine neue Fassung nicht, läuft von selbst wieder die alte.
- **Neue Geräte richtet ein einziger Befehl ein**, er steht im selben Bereich.
- **Klingel, Alarm, Timer und Bewegungsmelder wecken den Bildschirm** am Wandgerät, auch wenn er ganz aus ist.

## 0.9.57

- **Das Menü kann links, rechts, oben und unten jetzt dasselbe.** „Klappt auf“ geht auch oben und unten: Es wächst nach unten oder oben und zeigt die Unterpunkte in einer eigenen Zeile. Unterpunkte lassen sich dort auch in der Leiste ausklappen.
- **Der Menüknopf richtet sich nach dem Platz**: Unten steht er am unteren Rand, und das Menü kommt von links, rechts, oben oder unten hervor, auch am Handy.
- **Fertige Formen behalten den gewählten Platz.** Die Bilder zeigen jede Form dort, wo dein Menü steht.
- Oben und unten rollt das Mausrad durch lange Menüs. Die Namen der weiteren Knöpfe sind auch dort zu sehen, solange der Platz reicht.

## 0.9.56

- **Menü in acht Formen**: schwebende Leiste, breit mit Text, schmal zum Ausklappen, Menüknopf, am Seitenrand, einzelne Knöpfe, Reiter oben oder Dock unten. Antippen übernimmt eine Form, danach lassen sich Platz, Art, Größe, Ausrichtung, Namen und das Kennzeichen der offenen Seite einzeln ändern.
- **Unterpunkte**: Seiten lassen sich in Gruppen zusammenfassen oder unter eine andere Seite stellen. Das Menü klappt sie auf, im Menü selbst oder als Fenster daneben.
- **Mehr im Menü**: Uhrzeit, Suche, Schnellsteuerung, Meldungen, Hell und Dunkel, Dashboard wechseln, Bildschirm sperren und eigene Einträge, z. B. für ein Gerät oder eine Webseite.
- **Am Handy** wahlweise die Leiste mit Namen, nur mit Symbolen oder ein Menüknopf.
- Alles steht unter **Einstellungen → Kopfzeile und Menü**, die Gruppen unter **Seiten**. Dein jetziges Menü bleibt, bis du etwas änderst.

## 0.9.55

- **Tippschutz**: fragt nach, bevor Garagentor, Türschloss, Alarmanlage oder etwas anderes nach Wahl geschaltet wird. Schließen, Absperren und Anhalten geht weiter ohne Nachfrage.
- **PIN**: statt der Nachfrage lässt sich eine PIN verlangen, nach Geräteart oder einzeln, auf Wunsch auch zum Bearbeiten und für ganze Seiten. Der Server speichert nur eine Prüfsumme und bremst zu viele falsche Versuche.
- **Bildschirm sperren**: nach einer Pause oder mit dem Schloss in der Kopfzeile, z. B. zum Abwischen. Entsperrt wird durch langes Drücken oder mit der PIN.
- **Alles ist zuerst aus.** Ein Admin schaltet es unter **Einstellungen → Schutz und PIN** ein, für alle oder nur für einzelne Dashboards.
- PIN vergessen? In der **Konfiguration des Add-ons** gibt es den Schalter „PIN entfernen“.

## 0.9.54

- **Neue Karte Raumluft**: Feuchte, CO₂, Temperatur und Feinstaub je Raum, mit Ampel. Sie findet die Räume selbst und sagt, ob Lüften gerade hilft. Dafür vergleicht sie, wie viel Wasser drinnen und draußen wirklich in der Luft ist. Droht an kühlen Außenwänden Schimmel, warnt sie. Als Kacheln, Liste oder Gesichter, Grenzwerte und Räume sind einstellbar.
- **Neue Karte Verbrauch**: Wasser, Gas, Strom und Heizung für Tag, Woche, Monat und Jahr, mit Balken und Vergleich zum Vorjahr oder zum Zeitraum davor. Mit Preis und Grundgebühr zeigt sie die Kosten, für Monat und Jahr auch den voraussichtlichen Verbrauch.
- **Schlechte Raumluft als Hinweis** in der Glocke, auf Wunsch unter **Einstellungen → Hinweise → Schlechte Raumluft**.

## 0.9.53

- **Pollen, Luftqualität und Wetterwarnungen**: drei neue Teile für die Wetterkarte, frei platzierbar wie alle anderen oder in der festen Anordnung unter **Zusätzlich zeigen**. Dazu neue Werte wie Feinstaub, Ozon und der höchste UV-Index des Tages, und die Vorlage **Luft und Pollen**.
- Im Fenster der Wetterkarte stehen Pollen für drei Tage und Warnungen mit Beschreibung und Rat.
- **Unwetter als Hinweis**: amtliche Warnungen in der Glocke, auf Wunsch unter **Einstellungen → Hinweise → Unwetter**. Die Stufe ist wählbar.
- Die Daten kommen von Open-Meteo und dem Deutschen Wetterdienst, ohne Konto und Zusatz. Dein Standort geht auf wenige Kilometer gerundet dorthin, und nur, wenn du etwas davon nutzt. Abschalten für das ganze Haus: **Einstellungen → Sichern, Sprache und Code → Wetterdienste**.

## 0.9.52

- **Wetterkarte frei gestalten**: Temperatur, Symbol, Uhrzeit, Datum, Vorhersage und Werte lassen sich einzeln verschieben und beliebig vergrößern, direkt auf dem Bild der Karte. Jedes Teil hat eigene Schriftstärke, Farbe und Ausrichtung. Eigene Texte, eigene Sensoren und Trennlinien kommen dazu.
- **Sechs Vorlagen**: „Horizon“ und „Kachel“ sehen aus wie im alten Horizon, dazu „Riesige Zahl“, „Große Uhr“, „Woche“ und „Schmal“. Deine eigene Anordnung bleibt gemerkt, wenn du eine andere ausprobierst.
- Schriftart und Schatten hinter der Schrift sind wählbar. Alles wächst mit der Größe der Karte mit.
- Bestehende Wetterkarten bleiben unverändert, bis du eine Vorlage antippst.

## 0.9.51

- **Neue Karte Timer**: Küchentimer für alle Geräte im Haus. Schnellwahl zum Antippen oder eigene Dauer, als Ringe, Liste oder Balken, mit Pause und Verlängern. Läuft er ab, erscheint auf jeder Seite ein Hinweis mit Ton, auf Wunsch kommt auch eine Nachricht aufs Handy. Timer aus Home Assistant gehen ebenfalls.
- **Neue Karte Countdown und Geburtstage**: Tage bis Urlaub, Geburtstag oder Fest, dazu „Tage seit“. Feste wie Ostern und Muttertag rechnet die Karte selbst aus, Geburtstage findet sie auch in deinen Kalendern.
- **Neue Karte Pinnwand**: Zettel direkt am Dashboard schreiben, auf allen Geräten gleich. Mit Farben, Anheften und Ablaufdatum.
- **Neue Karte Gäste-WLAN**: QR-Code zum Verbinden, mit Schalter für das Gäste-WLAN. Auch für Links und Texte.
- **Gerade wichtig** zeigt jetzt auch die Timer von HorizonView.

## 0.9.50

- **Stil für Karten**: Milchglas, Flach, Umriss oder Erhaben. Für alle Karten unter **Einstellungen → Aussehen → Alle Karten**, für eine einzelne unter **Aussehen**. Deine Farben bleiben dabei.
- **Zwei neue fertige Designs**: Relief und Feine Linien.
- **Ringe ineinander**: Die Karte **Anzeige** zeigt bis zu acht Werte als Ringe, mit Namen und Werten daneben. In der Mitte steht der erste Wert, der Durchschnitt oder ein Symbol.
- **Neue Karte Zeitbalken**: Wann war was an, offen oder zuhause, und wie lange insgesamt. Ein Balken je Gerät oder je Tag, auch für Messwerte wie Watt und mit eigenen Farben je Zustand.
- Bestehende Karten bleiben, wie sie sind.

## 0.9.49

- **Neue Karte Kartenstapel**: Mehrere Karten teilen sich einen Platz. Umschalten durch Wischen, mit Punkten, Reitern oder Pfeilen, auf Wunsch auch von selbst. Vorhandene Karten derselben Seite lassen sich hineinlegen und wieder herausnehmen.
- **Neue Karte Uhr**: digital, mit Zeigern, als Klappuhr oder in Worten. Dazu Datum, Kalenderwoche, Wetter, Sonnenzeiten, nächster Wecker und Uhrzeiten anderer Städte.

## 0.9.48

- **Schieber-Knopf**: Die ganze Kachel ist der Regler. Wischen dimmt, fährt das Rollo oder stellt die Lautstärke, Tippen schaltet.
- **Pillen**: schmale, runde Form für Licht, Klima, Rollo und Musik, mit passenden Tasten direkt daneben.
- **Großer Wert und Kurve im Hintergrund**: Sensoren zeigen ihren Verlauf hinter der Zahl, gefüllt oder als Linie.
- **Neue Karte Status-Leiste**: Lichter an, Fenster offen, Personen, Schlösser und eigene Werte als kleine Marken, frei auf der Seite. Antippen zeigt, was gemeint ist.
- **Kopfzeile**: kann jetzt auch eingeschaltete Lichter und offene Schlösser zählen.
- Alles steht in den Karten **Gerät** und **Knöpfe** unter **Form**. Bestehende Karten bleiben, wie sie sind.

## 0.9.47

- **Livebild gibt nicht mehr zu früh auf**: Das direkte Bild über WebRTC hatte nur 8 Sekunden Zeit und war danach 10 Minuten gesperrt. Jetzt läuft nach kurzer Zeit der Film an, WebRTC verbindet sich im Hintergrund weiter und löst ihn ohne Lücke ab.
- **Warum verzögert?** Steht „leicht verzögert“ am Bild, tippe darauf: HorizonView sagt dir, woran es liegt, zum Beispiel am Videoformat der Kamera. Firefox kann H.265 nicht über WebRTC zeigen, Chrome und Edge meistens schon.
- **Film startet in Chrome und Edge schneller**: Der eingebaute Abspieler dieser Browser brach am Anfang ab. Jetzt nehmen alle denselben wie Home Assistant.

## 0.9.46

- **Livebild fast ohne Verzögerung**: Kameras laufen jetzt über WebRTC, sobald Home Assistant und die Kamera es können. Klappt das nicht, springt der bisherige Film ein, und bis ein Bild da ist, siehst du Standbilder.
- **Ton und Vollbild**: Beide Knöpfe stehen im Kamerafenster und im Fenster beim Klingeln. Das Kamerafenster ist jetzt größer.
- **Livebild auf der Karte**: Standbilder wie bisher, live nur bei Klingel oder Bewegung, oder immer live. Für alle Kameras der Karte oder einzeln.
- **Schärfere Kamera fürs Fenster**: Auf der Karte die kleine Auflösung, beim Antippen die große.
- **Verbindet sich selbst neu**, wenn das Bild abreißt oder einfriert. Sieht niemand hin, pausiert es, auch beim Bildschirmschoner.

## 0.9.45

- **Neue Karte „Wallbox“**: Laden starten und stoppen, Stromstärke, Lademodi wie Solarladen und was geladen wurde. Für go-e, Easee, evcc, openWB, Wallbox, Zaptec, KEBA, myenergi, Peblar, Ohme, Tesla und andere.
- **Neue Karte „Heizungsanlage“**: Vorlauf, Rücklauf, Warmwasser, Wasserdruck, Betriebsart und Störungen von Heizkessel oder Wärmepumpe, dazu „Einmal Warmwasser“. Für Viessmann, Vaillant, Daikin, Mitsubishi, Wolf, Luxtronik, OpenTherm und andere.
- **Mähroboter**: Die Garten-Karte zeigt Störung, nächsten Start, Fortschritt und wann die Messer dran sind. Antippen öffnet ein Fenster mit Zeitplan, Schnitthöhe, Zonen und allem, was dein Mäher noch kann. Für Husqvarna, Gardena, Worx, Mammotion, Navimow und andere.
- **Netzwerk füllt sich selbst**: Router, NAS oder Server wählen, fertig. Für FRITZ!Box, UniFi, Synology, QNAP, Proxmox und andere.
- **3D-Drucker**: Creality, Elegoo und Anycubic, auch Harzdrucker mit UV-Lampe und Harztank.
- **Kameras**: Klingel, Pakete und schwacher Akku am Bild. Mehr Marken, darunter Ring, Nest, Eufy, Dahua und Hikvision.

## 0.9.44

- **Saugroboter anderer Marken**: Die Karte kennt jetzt auch Eufy, Shark, Roomba, Tapo, Samsung und Tuya, und bei Roborock, Xiaomi und Ecovacs deutlich mehr Werte, Einstellungen und Knöpfe.
- **Räume einzeln starten** geht nun auch bei Ecovacs, Eufy und Shark, ohne sie erst in Home Assistant zuzuordnen.
- **Verschleiß in Stunden**: Manche Sauger melden Stunden statt Prozent. Die Karte rechnet sie um. Passt die Lebensdauer nicht, stellst du sie je Teil selbst ein.
- **Mehr Teile und Meldungen**: Staubbeutel, Sieb und Bürste der Station, Ladekontakte, voller Staubbehälter und Störungen der Station.
- **Nur passende Knöpfe**: Kann dein Sauger etwas nicht, zum Beispiel „Suchen“, fehlt der Knopf.

## 0.9.43

- **Rollo-Zeiten für alle**: Rollos, Jalousien und Vorhänge fahren jetzt nach Uhrzeit oder nach der Sonne, ohne zusätzliche Integration. Tippe auf der Rollo-Karte auf die Uhr oder öffne das Fenster eines Rollos.
- **So, wie du es brauchst**: „Nicht vor“ und „Spätestens“ als Grenzen für die Sonne, eigene Zeiten am Wochenende, auf Wunsch nur teilweise auf oder zu. Einmal eingestellt, gilt es auf Wunsch für mehrere Rollos.
- **Fensterkontakt**: Steht das Fenster oder die Terrassentür offen, wartet das Schließen, bis zu ist.
- **Tore und Türen** bewegt HorizonView nie von selbst.
- Zeiten aus der Integration „Horizon Shutters“ bleiben, wie sie sind. Wer möchte, übernimmt sie mit einem Knopf.

## 0.9.42

- **Fernbedienung für viele Fernseher**: Neben Android TV und Fire TV jetzt auch Apple TV, Samsung, LG, Sony, Philips, Panasonic, Roku, Vizio, Kodi und Sky Q. Die Medien-Karte findet sie selbst.
- **Mehr Tasten**: Im Fenster gibt es Info, Programm, Eingang, Sender, Farbtasten und Zahlen, je nachdem, was dein Gerät kann. Was du oft brauchst, blendest du unter „Tasten im Fenster“ fest ein.
- **Eigene Tasten**: Taste ersetzen oder dazunehmen, z. B. für Netflix. Sie schickt einen Befehl oder startet ein Skript. Damit gehen auch Harmony und Broadlink.
- **Sonos und andere Lautsprecher**: Bass, Höhen, Nachtmodus und Sprache verbessern, Lautsprecher zusammenschalten, bei Sonos auch ein Schlaftimer.
- **Lauter und leiser** geht jetzt auch bei Fernsehern, die ihre Lautstärke nicht verraten.

## 0.9.41

- **Gerät melden**: Erkennt eine Karte dein Gerät nicht richtig, macht HorizonView daraus eine Datei für den Entwickler, ohne private Daten. Du findest es bei „Gerät wählen und Sensoren finden“ und in der Hilfe unter „Mein Gerät wird nicht erkannt“.
- **Du siehst alles vorher**: Messwerte, Standort, Namen, Räume, Adressen und Seriennummern bleiben draußen. Unbekannte Wörter fehlen, bis du sie freigibst, und jeden Sensor kannst du weglassen. Es wird nichts verschickt.

## 0.9.40

- **Geräte anderer Marken**: HorizonView erkennt Sensoren jetzt daran, was sie sind, und nicht mehr nur am Namen. Dein Gerät darf umbenannt sein oder in einer anderen Sprache laufen.
- **Gerät wählen und Sensoren finden**: Bei Auto, Haushaltsgerät, 3D-Drucker und Werbeblocker wählst du nur noch dein Gerät, die Karte sucht sich den Rest.
- **Energie-Dashboard übernehmen**: Die Energie-Karte holt Solar, Netz, Akku, Geräte und Preise aus Home Assistant, egal von welcher Marke. Mehrere Solaranlagen zählen zusammen.
- **Haushaltsgerät**: versteht auch Miele, LG und Samsung. Ohne smartes Gerät genügt eine Steckdose mit Strommessung.
- **Auto**: Auch Marken wie Tesla, Renault oder Volvo. Reichweite und Kilometerstand gehen auch in Meilen.
- **Saugroboter**: Werte, Karte und Räume auch bei Roborock und Ecovacs.
- **Kameras**: Bewegung, Personen, Fahrzeuge und Tiere auch bei Reolink und Frigate.
- **AdGuard**: Die Karte kann auch Pi-hole.
- Deine Karten bleiben, wie sie sind.

## 0.9.39

- **Ruhigeres Bild**: Hinter jeder Karte lief eine Unschärfe, die man bei einem farbigen Hintergrund gar nicht sieht. Sie konnte neben bewegten Karten, z. B. dem Wetter, flackern. Jetzt läuft sie nur noch, wenn du ein eigenes Hintergrundbild hast. Das entlastet auch Wandtablets.
- **Einstellungen öffnen**: Die Karten daneben ordnen sich einmal neu, statt bei jedem Zwischenschritt.
- **Lange Namen** werden sauber mit Trennstrich getrennt, z. B. „Kaffeema-schine“ statt „Kaffeemaschi ne“. Namen unter Szenen dürfen zwei Zeilen haben.
- **Bearbeiten in Zeilen**: Die Knöpfe zum Verschieben, Kopieren und Löschen erscheinen mit der Maus erst beim Zeigen und verdecken nicht mehr Uhr und Überschrift.
- **Logbuch und To-do-Liste** nutzen die ganze Höhe der Karte.

## 0.9.38

- **Kopfzeile, Menü und Hintergrund antippen**: Beim Bearbeiten öffnet sich gleich die passende Einstellung. In der Kopfzeile führt jeder Wert zu seinem eigenen Feld, z. B. die Temperatur zum Wetterdienst.
- **Hintergrund** gibt es beim Bearbeiten auch als Knopf über den Karten, **Menü einstellen** unter „Seiten“.

## 0.9.37

- **Karten bearbeiten mit Reitern**: Inhalt, Aussehen, Anzeigen wann und Mehr statt einer langen Liste. Ein Punkt zeigt, wo schon etwas eingestellt ist.
- **Vorschau beim Ändern**: Auf Handy und kleinem Tablet steht die Karte oben und zeigt jede Änderung gleich. Das Auge schaltet sie an und aus.
- **Einzelne Werte zurücksetzen**: Ein gebogener Pfeil steht neben allem, was du geändert hast. Antippen stellt nur diesen Wert zurück. Das gibt es auch in den Einstellungen des Dashboards.
- **Suche in der Karte**: Bei Karten mit vielen Einstellungen, z. B. Energie, findest du das Richtige über ein Suchfeld.
- **Anzeigen wann** sagt dir, ob die Karte für dich gerade zu sehen oder ausgeblendet wäre.
- Deine Karten bleiben, wie sie sind.

## 0.9.36

- **Einstellungen mit Übersicht**: Statt einer langen Seite gibt es Bereiche wie „Aussehen“, „Kopfzeile und Menü“ oder „Bildschirmschoner“. Darunter steht gleich, was gerade eingestellt ist.
- **Einstellung suchen**: Oben ein Wort wie „Schrift“ oder „dunkel“ eintippen. Der Treffer führt genau an die Stelle, sie leuchtet kurz auf. Die Suche findet auch, was bei „Einfach“ ausgeblendet ist. Die Lupe auf dem Dashboard findet Einstellungen ebenfalls.
- **Schild an jedem Bereich**: Es sagt, ob etwas für dieses Dashboard, nur für dieses Gerät oder für alle gilt.
- **Wandpanel und Bildschirmschoner** stehen jetzt auch unter „Einfach“. Wetter und Thermostat der Kopfzeile stehen bei der Kopfzeile.
- **Hilfe** öffnet die passende Stelle in den Einstellungen.
- Deine Einstellungen bleiben, wie sie sind. Nur ihr Platz ist neu.

## 0.9.35

- **Regenradar**: Beim Abspielen springt es nicht mehr zwischen zwei Bildern, wenn der Wetterdienst langsam ist. Es läuft mit RainViewer weiter, bis die Vorhersage geladen ist.
- **Regenradar**: Beim Auffrischen bleibt das alte Bild stehen, bis das neue da ist.
- **Hausansicht mit eigenem Bild**: Teile bleiben beim Ziehen ganz auf dem Bild, der Griff an der Ecke ist für Finger größer, und mit den Pfeiltasten geht es genau.

## 0.9.34

- **Hausansicht**: Dein Haus als lebendiges Bild. Fenster leuchten, Rollos fahren, das Tor geht auf, draußen ist dein Wetter. Auch mit eigenem Foto oder Grundriss.
- **Gerade wichtig**: Eine Karte, die nur zeigt, was läuft: Waschmaschine, Musik, Laden, Roboter, Drucker.
- **Suche** über die Lupe, Strg+K oder `/`. Versteht auch „offene Fenster“ und schaltet direkt im Ergebnis.
- **Schnellsteuerung** über den Blitz oder vom oberen Rand herunterziehen. Für alle oder nur für dich.
- **Kopfzeile frei wählbar**: Personen, offene Fenster, Strom, Akku, Alarm, eigene Werte und mehr.
- **Szenen und Abläufe** ohne YAML, mit fertigen Vorschlägen wie „Gute Nacht“ und „Urlaub“. Gespeichert wird in Home Assistant. Tore und Schlösser gehen dabei nie von selbst auf.
- **Karten nach Uhrzeit, Wochentag, Anwesenheit und Benutzer** zeigen. Das blendet nur aus, es ist kein Schutz.
- **Neun fertige Designs** und das eigene Design als Datei zum Sichern und Weitergeben.
- **Lichtpunkte nach Lage**: Regen, Schnee, Musik, Sonnenstrom, Weihnachten.
- **Sechs weitere Karten**: 3D-Drucker, Garten, Server und Netzwerk, Wartung, Regenradar, Musik in mehreren Räumen.

## 0.9.33

- **Hinweise**: HorizonView erkennt selbst, was gerade wichtig ist, und zeigt es unter der Glocke: Tor oder Tür offen, Fenster offen bei laufender Heizung oder bei Regen, Wäsche fertig, Müll morgen, schwache Batterien, Störungen.
- **Passender Knopf** gleich dabei: Tor schließen (mit Nachfrage), Heizung pausieren, leere Batterien auf eine To-do-Liste setzen. Ist das Fenster wieder zu, erinnert HorizonView ans Einschalten.
- **Erledigt** gilt auf allen Geräten. Ein Gerät lässt sich auch dauerhaft stumm schalten.
- **Rauch, Wasser und Alarm** öffnen sich sofort, auch aus dem Bildschirmschoner.
- **Eigene Hinweise**: Gerät, Bedingung, Dauer, Text und Knopf frei wählbar.
- **Neue Karte „Hinweise“**, auf Wunsch nur sichtbar, wenn es etwas gibt. Auch auf dem Bildschirmschoner möglich.
- Alles einzeln abschaltbar unter Einstellungen → Hinweise, auch auf andere Dashboards übertragbar.

## 0.9.32

- **Auf andere Dashboards übertragen**: Einmal einrichten, überall haben. Der Knopf steht unten bei jeder Karte, bei jeder Seite und in den Einstellungen.
- **Karte**: gleicht die passende Karte in Wall, Tablet und anderen an, ganz oder nur im Aussehen. Ihr Platz und ihre Größe bleiben. Fehlt sie dort, wird sie neu angelegt.
- **Lichtpunkte**: eigenes Bild, Farben und Bewegung einzeln übertragen, auch in den Bildschirmschoner des anderen Dashboards.
- **Seite**: ersetzt dort die Seite mit demselben Namen oder kommt als neue dazu.
- **Einstellungen**: Farben, Hintergrund, Wandpanel und Bildschirmschoner, einzeln wählbar. Größe und Bildschirm bleiben je Dashboard.
- **Zurücknehmen** macht die letzte Übertragung rückgängig.

## 0.9.31

- **Eigene Fotos viel deutlicher**: Die Lichtpunkte zeigen jetzt auch in dunklen Flächen Zeichnung, z. B. bei schwarzem Fell. Augen, Schnauze und Pfoten sind zu erkennen, nicht nur der Umriss.
- **Auf das Motiv tippen**: Beim Freistellen reicht ein Tipp auf das, was du zeigen willst. Das geht mit jedem Gegenstand und schneidet genauer aus. Noch einmal woanders tippen nimmt mehr dazu.
- **Farbverlauf über das ganze Motiv**: Schmale Bilder zeigen jetzt alle drei Farben.
- **Mehr Platz genutzt**: In hohen Karten wird ein schmales Motiv größer.
- Eigene Bilder bestehen jetzt aus 8000 feineren Punkten, einstellbar bis 15000. Schwache Geräte zeichnen von selbst weniger.
- Tipp: Hast du ein Bild schon freigestellt, lohnt es sich, das einmal neu zu machen.

## 0.9.30

- **Lichtpunkte klar getrennt**: Motiv, eigenes Bild, Text, Symbol und Uhrzeit haben jetzt je einen eigenen Bereich. Zu sehen ist nur der gewählte, ein eigenes Bild wechselt sich nicht mehr mit etwas anderem ab.
- **Im Wechsel**: Wer mehrere nacheinander möchte, stellt sie in diesem Bereich zusammen. Die Vorschau zeigt, welcher Eintrag gerade läuft.
- Beim Umschalten bleibt der Inhalt der anderen Bereiche erhalten.
- Hattest du ein eigenes Bild zusammen mit anderen Motiven, zeigt die Animation jetzt nur noch das Bild.
- Lässt sich ein Bild kurz nicht laden, versucht es die Animation nach 15 Sekunden noch einmal.

## 0.9.29

- **Eigene Motive aus Lichtpunkten**: Die Animation der Medien-Karte zeigt jetzt, was du willst: eigene Bilder, Texte, Symbole, die Uhrzeit oder sechs fertige Motive. Mehrere laufen nacheinander.
- **Motiv freistellen**: Der Hintergrund eines Fotos verschwindet auf Knopfdruck, von Hand mit dem Pinsel oder automatisch. „Motiv erkennen“ lädt dafür ein Programm aus dem Internet, dein Bild bleibt auf dem Gerät.
- **So entsteht das Bild**: Lichtkugel, Wirbel, Lichtregen, Lichtstrahl, Galaxie, Wellen oder Urknall. Danach zerstreut es sich, zerfällt wie Sand, verweht, verschwindet im schwarzen Loch, verglimmt oder verwandelt sich ins nächste Motiv.
- **Echtes Foto am Ende**: Auf Wunsch werden die Lichtpunkte zu deinem Foto.
- **Farben**: sechs Farbwelten oder drei eigene Farben, vier Richtungen, eigene Bilder auch in echten Farben.
- **Neue Karte „Lichtpunkte“** für jede Seite, z. B. als Kopfzeile. Im **Bildschirmschoner** ersetzt sie auf Wunsch die Fotos.
- **Flüssiger**: Die Grafikkarte zeichnet die Punkte. Ist die Karte nicht zu sehen, ruht die Animation.

## 0.9.28

- **Medien-Karte bleibt nicht mehr leer**: Ist der Verstärker für Home Assistant nicht erreichbar, z. B. nach einem Routerwechsel, zeigt die Karte trotzdem, was am Fernseher läuft. Nur wenn er wirklich ausgeschaltet ist, steht dort „Aus“.

## 0.9.27

- **Medien-Karte im neuen Kino-Design**: großes Bild, großer Titel, Anzeige für Wiedergabe oder Pause, Laufzeit über die ganze Breite und runde Knöpfe. Neu sind Spulen und eine **Fernbedienung** direkt in der Karte, wenn das Gerät eine hat.
- **Pause wird richtig angezeigt**: Android TV Remote meldet bei WOW, MagentaTV und anderen nur die offene App, nie ob sie läuft oder pausiert. Ist der Stick auch über **Android Debug Bridge** eingebunden, holt sich die Karte das von dort. Ohne ADB zeigt der Knopf „Abspielen oder Pause“.
- **Titel vom Stick**: Apps wie waipu verraten ihren Titel nur dem Stick selbst. Die Karte liest ihn über ADB aus. Abschaltbar unter **Erweitert**.
- **Hintergrund wählbar**: Bilder im Wechsel, ein Bild, die neue **Animation** oder ganz ohne Bilder. Filmbilder und Cover lassen sich extra abschalten.
- **Umschaltknöpfe oben rechts entfernt**: Die Karte zeigt nur, was wirklich läuft. Andere Geräte wählst du im Fenster beim Antippen.
- **Streaming-Buttons leuchten alle gleich**: Läuft die App, atmet der Rahmen in Pink. Eine eigene Farbe oder ein anderer Rahmen je Button gilt weiter.

## 0.9.26

- **Medien-Karte neu gestaltet**: Bei Musik steht das Cover vorn und der Hintergrund nimmt seine Farben an, bei Filmen und Serien steht der Schriftzug groß im Bild. Knöpfe und Laufzeit übernehmen die Farbe aus dem Bild.
- **Mehr Angaben**: Bewertung, Jahr, Genre, Altersfreigabe, Bildformat wie Dolby Vision oder HDR10 und die Uhrzeit, zu der der Film vorbei ist. Radio ist als **Live** gekennzeichnet. Ist nur eine App offen, zeigt die Karte ihr Logo und seit wann das Gerät an ist.
- **Mehr steuern**: In Film und Lied springen, Zufall, Wiederholen, Lautstärke als Schieber, ein- und ausschalten. Es erscheint nur, was das Gerät wirklich kann.
- **Neues Fenster beim Antippen**: Handlung, großes Bild, Quelle, Klangprogramm des Verstärkers und alle Geräte. Dort wählst du auch, welches Gerät die Karte zeigt.
- **Bleibt nach Pause stehen**: Bisher sprang die Karte nach einem Tipp auf Pause oft zu einem anderen Gerät.
- **Alles einzeln einstellbar**: Unter **Was die Karte zeigt** schaltest du jeden Teil ab. Zum Ein- und Ausschalten kannst du eigene Skripte eintragen.

## 0.9.25

- **Behoben: Kalender flackerte beim Weiterklicken**. In manchen Größen sprang die Wochenansicht ständig zwischen Liste und nebeneinander hin und her und ließ sich nicht mehr bedienen. Der Saugroboter hätte denselben Fehler haben können und ist mit behoben.
- **Kalender zeigt immer gleich viele Tage**: Stehen die Tage untereinander, sind es fünf ab heute, und die Pfeile blättern um fünf Tage weiter. Bisher waren es erst wenige und nach dem Weiterklicken sieben.
- **Tage selbst festlegen**: Unter **Tage der Woche** gibt es neu 3, 5 oder 7 Tage ab heute, zusätzlich zu Mo – Fr und Mo – So.

## 0.9.24

- **Automatisch einpassen**: Neu unter Einstellungen → **Auf anderen Bildschirmen**. Das Dashboard misst die Fläche des Geräts und füllt sie von selbst ganz aus. Die Karten bleiben, wo sie sind, und werden nur so viel breiter oder höher, wie das andere Seitenverhältnis verlangt.
- **Bildschirme auswählen statt eintippen**: Deine Geräte melden HorizonView ihre Bildschirmgröße. Am PC wählst du z. B. das Wandtablet aus und richtest das Dashboard genau dafür ein.

## 0.9.23

- **Karten behalten ihre Größe**: Mit Zoom bleiben Breite und Höhe der Karten fest, auch wenn unten eine neue dazukommt. Wird die Seite dadurch zu lang, holt **Zoomen, ganze Seite zeigen** sie von selbst ins Bild.
- **Karten ohne Rollbalken**: Passt eine Liste nicht in ihre Karte, wird sie kleiner gezeigt. Mit Zoom ist das an, sonst schaltest du es je Dashboard in den Einstellungen ein. Nur sehr lange Listen wie das Logbuch lassen sich weiter rollen.
- **Behoben**: Der Rollbalken lag in manchen Karten auf den Werten.

## 0.9.22

- **Zoom für andere Bildschirme**: Unter Einstellungen → **Auf anderen Bildschirmen** wählst du, ob sich die Karten ausbreiten oder das ganze Dashboard gezoomt wird. Mit Zoom behalten alle Karten Form und Platz, z. B. am PC eingerichtet und am Wandmonitor angezeigt.
- Beim Bearbeiten mit Zoom schrumpft das ganze Bild neben dem offenen Bereich, statt die Karten zusammenzudrücken.

## 0.9.21

- **Dashboard je Benutzer**: Unter Einstellungen → **Wer sieht welches Dashboard?** gibst du jedem Benutzer von Home Assistant ein festes Dashboard, z. B. dem Wandtablet „Wall“. Er sieht dann nur dieses. Auf Wunsch darf er trotzdem wechseln.
- **Dashboard wählen ohne Admin**: Wer kein festes Dashboard hat, sucht sich oben rechts selbst eines aus. Mehr kann er nicht ändern.

## 0.9.20

- **Englische Anleitung**: Sie steht in der Dokumentation unter der deutschen.
- **Behoben**: Die Müll-Karte zeigte einen Fehler, solange eine neue Tonne noch keinen Namen hatte.
- **Sicherer am eigenen Port**: Die Landkarte von MapTiler gibt es nur noch nach der Anmeldung, damit niemand dein Kontingent verbraucht. Abgelaufene Anmeldungen fragt HorizonView nicht mehr bei Home Assistant nach.

## 0.9.19

- **To-do-Liste**: neue Ansicht **Große Kacheln**. **Schnell hinzufügen** setzt oft gebrauchte Einträge mit einem Tipp auf die Liste. Dazu Reihenfolge nach Fälligkeit oder Alphabet, nur bis heute Fälliges, mehrere Spalten und Notizen.
- **Alarmanlage**: zeigt offene Fenster und Türen und fragt vor dem Scharfschalten nach. Das Tastenfeld kann erst beim Schalten erscheinen. Du wählst die Arten zum Scharfschalten und siehst auf Wunsch, seit wann, von wem und die letzten Ereignisse.
- **Logbuch**: neue Ansichten **Zeitstrahl** und **Nur das Letzte je Gerät**. Es zeigt, welche Automation oder Person es war, und auf Wunsch die Uhrzeit oder nur, wenn etwas an- oder aufgeht.
- **Szenen**: neue Ansichten **Kacheln** (auch mit Foto) und **Liste**. Neu sind eine Rückfrage vor dem Starten, Knöpfe nur zu bestimmten Uhrzeiten und das Hervorheben der zuletzt gestarteten Szene.

## 0.9.18

- **Raum**: neue Ansichten **Foto** (eigenes Bild oder das des Bereichs) und **Geräteliste**. Du wählst, was unter dem Namen steht, z. B. offene Fenster, Bewegung, Rollos, Heizung, Musik oder Stromverbrauch. Dazu Schnelltasten für Geräte und Szenen und ein Regler für die Helligkeit. Antippen öffnet die Geräte oder eine Seite.
- **Rollos**: Vorhänge und Garagentore haben ein eigenes Bild. Steuern geht per Bild, Schieberegler oder nur mit Knöpfen. Neu sind feste Positionen, die Neigung der Lamellen, ein Fensterkontakt, eine Rückfrage vor dem Öffnen und **Alle anhalten**. Auf Wunsch stehen die Zeiten der Automatik auf der Karte.
- **Personen**: neue Ansichten **Große Bilder**, **Nur Bilder** und **Landkarte**. Du wählst, was zu jeder Person steht, neu sind Akku vom Handy und seit wann. Auf Wunsch erscheinen nur Personen, die zuhause oder unterwegs sind.

## 0.9.17

- **Bildschirmschoner** für Wandtablets: Uhr, Datum, Wetter, laufende Musik und eigene Werte, auf Wunsch vor wechselnden Fotos. Fotos kommen von hochgeladenen Bildern, aus einem Ordner der Medien von Home Assistant oder vom Mediaplayer. Nachts zeigt er auf Wunsch nur eine dunkle Uhr. Einstellungen → **Alles** → **Bildschirmschoner**.
- **Aufwecken durch Bewegung**: Ein Bewegungsmelder beendet Bildschirmschoner und Abdunkeln.
- **Bildschirm anlassen**: Das Tablet schaltet nicht von selbst ab (nur über https).
- **Wischen** wechselt am Handy die Seite. In den Einstellungen gibt es das auch für alle Geräte oder gar nicht.
- **Als App**: HorizonView lässt sich an seiner eigenen Adresse als App mit eigenem Symbol installieren.

## 0.9.16

- **Bedingungen antippen**: Wann eine Karte erscheint, leuchtet oder eine Kamera groß wird, wählst du jetzt durch Antippen, z. B. „Offen“ beim Fenster oder „Größer als 20 °C“. HorizonView kennt die möglichen Zustände und zeigt gleich, ob die Bedingung gerade zutrifft. Bisherige Bedingungen gelten weiter.
- **Alle oder eine**: Bei mehreren Bedingungen für die Sichtbarkeit genügt auf Wunsch eine.
- **Kamera-Fenster** können jetzt auch bei einem Messwert aufgehen, sobald er eine Grenze überschreitet.
- **Hilfe im Programm**: Das Fragezeichen beim Bearbeiten öffnet kurze Hilfen, passend zu dem, was du gerade tust, mit Suche und Tipps zu vielen Karten.
- **Leuchten und Sichtbarkeit** gibt es jetzt auch in der Ansicht „Einfach“.
- **Behoben**: Eine Leuchtbedingung oder Sichtbarkeit mit der Grenze 0 zählt jetzt richtig.

## 0.9.15

- **Karte hinzufügen mit Vorschau**: Jede Karte ist gleich mit deinen eigenen Geräten zu sehen. Zuerst kommen Karten, die zu deinen Geräten passen und noch fehlen. Karten ohne passendes Gerät stehen gesammelt am Ende.
- **Filter** nach Übersicht, Steuern, Medien und mehr.
- **Bilder hochladen**: Überall, wo ein Bild möglich ist (Bild-Karte, Auto, Haushaltsgerät, Personen, Logos, Hintergründe), lädst du es direkt vom Handy oder PC hoch. Große Fotos werden verkleinert. Adressen wie `/local/…` gehen weiterhin.

## 0.9.14

- **Geführter Start**: Räume, Seiten und Farben in vier kurzen Schritten wählen, mit Vorschau der Farben. Alles ist schon vorausgewählt. Neu dabei sind Seiten für Energie, Alarmanlage und Aufgaben, wenn es passende Geräte gibt.
- **Sprache** lässt sich gleich auf der ersten Seite wählen.
- **Altes Horizon übernehmen** erscheint nur noch, wenn eine alte Datei da ist.
- **Einfach oder Alles**: Beim Bearbeiten zeigt „Einfach“ nur das Wichtigste, der Rest steht unter **Weitere Einstellungen**. Neue Nutzer starten damit, bestehende behalten „Alles“.
- **Weiteres Dashboard**: Einstellungen → Dashboards → **Neues Dashboard aus meinem Zuhause** führt genauso durch.
- **Alle Karten** haben jetzt auch eine eigene Akzentfarbe.

## 0.9.13

- **Aussehen übertragen**: Eine Karte gestalten und auf andere übernehmen, einzeln, auf die ganze Seite, auf alle Karten gleicher Art oder auf alle. Wählbar sind Farben und Rand, der Leuchtrahmen und bei gleicher Art auch die Anzeige-Einstellungen.
- **Vorlagen**: Sieben fertige Farbvorlagen, dazu eigene mit Namen. Sie gelten in allen Dashboards und auch unter **Einstellungen → Alle Karten**.
- **Karten kopieren**: Eine fertige Karte lässt sich auf eine andere Seite oder in ein anderes Dashboard kopieren.
- **Lesbarkeit**: Auf dunklen Karten im hellen Design sind Regenwahrscheinlichkeit, „Morgen“ und Warnungen jetzt gut zu lesen, umgekehrt genauso.

## 0.9.12

- **Medien**: Vorbereitet für Radio, Podcast und Spotify aus Skyfin (ab 1.0.5.1). Lied, Interpret und Sender stehen ohne Wiederholung da.
- **Medien**: Öffnest du am Fernseher eine andere App, bleibt ein pausierter Film oder ein Lied aus Skyfin nicht mehr stehen.

## 0.9.11

- **Knöpfe** leuchten nur noch, wenn das Gemeinte wirklich an ist: Knöpfe zum Ausschalten bleiben dunkel. Neu wählbar unter **Leuchten**: Automatisch, Wenn an, Wenn aus oder Nie.
- **Medien**: Der langsame Zoom der Hintergrundbilder läuft ruhiger. Die Unschärfe am Rand wird nur noch einmal je Bild berechnet.
- **Medien**: Läuft etwas in Skyfin oder Jellyfin, zeigt die Karte Titel, Jahr, Genre, Altersfreigabe, Laufzeit und das Bild aus deiner Mediathek, auch in der Pause.

## 0.9.10

- **Skyfin** startet wieder. Die App heißt seit Version 1.0.5 intern anders, die Knöpfe werden beim Update von selbst umgestellt.
- **App-Knöpfe** pulsieren, solange die App startet. Geht sie nicht auf, sagt HorizonView das, statt still zu bleiben.
- **App-Kennung**: Beim Bearbeiten lässt sich die gerade offene App mit einem Tipp übernehmen.

## 0.9.9

- **Auswahllisten** haben jetzt überall das Aussehen von HorizonView: auf den Karten, in den Fenstern und beim Bearbeiten. Am Handy kommen sie als Blatt von unten, mit großen Zeilen zum Antippen.
- Eine Auswahl steht sofort da, auch wenn das Gerät einen Moment zum Antworten braucht.

## 0.9.8

- **Saugroboter**: neue Ansicht **Modern**. Die Raumkarte liegt freigestellt auf der Karte, und du tippst die Räume direkt darauf an. Der Akku ist ein Ring um das Symbol, beim Reinigen zeigt ein Balken den Fortschritt und ein Leuchtpunkt den Sauger.
- **Saugroboter**: Einstellungen wie Saugkraft und Wasser sind jetzt Kacheln, die ganze Fläche öffnet die Auswahl. Auf breiten Karten liegen Raumkarte und Knöpfe nebeneinander, wählbar unter **Karte und Knöpfe**.
- **Saugroboter**: Nach einer Pause heißt der Knopf **Weiter**. Fällt die Verbindung kurz aus, bleiben Raumkarte und Räume stehen.
- Die bisherige Ansicht heißt **Schlicht** und bleibt wählbar.

## 0.9.7

- **Energie**: neue Ansicht **Modern**. Ein leuchtender Ring zeigt, woraus dein Verbrauch gerade gedeckt wird: Solar, Akku oder Netz. Breite Lichtbänder führen zu den Geräten, je mehr Leistung, desto dicker und schneller. Sie passt sich jeder Kartengröße an.
- **Energie**: **Modern** ersetzt die Kreise als Standard. Die alte Ansicht heißt weiter **Kreise** und bleibt wählbar.

## 0.9.6

- **Strompreis**: **Beste Zeit für …** sucht für jedes Gerät die günstigste Zeit, z. B. Spülmaschine 2 Stunden, fertig bis 7 Uhr. Mit dem Verbrauch zeigt die Karte auch, was es dann und was es jetzt kostet.
- **Strompreis**: Balken oder Linie, Tag umschalten, beide Tage zusammen oder die nächsten 24 Stunden
- **Strompreis**: eigene Grenzen und Farben für günstig und teuer, Dauer direkt auf der Karte wählen, weitere Werte wie „Wieder günstig“, Linie für den Durchschnitt, Höhe
- **Strompreis**: Steuer und Aufschlag für Sensoren, die nur den Börsenpreis kennen
- **Energie**: **Kosten und Ersparnis** mit Vergütung und Autarkie für heute, gestern, diesen und letzten Monat und das Jahr, auf der Karte und im Fenster unter **Kosten**. Aussetzer in den Zählern verfälschen die Rechnung nicht.
- **Energie**: eigene Farbe je Quelle in allen Ansichten, Schilder neben der Überschrift und Reihenfolge der Blöcke wählbar, bewegte Leitungen abschaltbar
- **Klima**: Ohne eingetragene Temperatur steht in der Schnellwahl jetzt nichts mehr, vorher sah es nach 21 °C aus

## 0.9.5

- **Klima**: Temperatur mit Drehregler, Plus und Minus oder Schieberegler einstellen
- **Klima**: eigene **Schnellwahl**. Klimaanlage einstellen, **Jetzige Einstellung merken** drücken, fertig ist der Knopf, z. B. für die Nacht. Name, Symbol und Farbe sind wählbar.
- **Klima**: Betriebsarten auswählen und sortieren, Temperaturverlauf auf der Karte, weitere Werte, eigene Grenzen und eigener Schritt, seitliches Schwenken
- **Saugroboter**: Kurze Ausfälle der Verbindung stören nicht mehr. Die Karte zeigt solange den letzten Stand und meldet erst längere Ausfälle.
- **Saugroboter**: Befehle während eines Ausfalls gehen nicht mehr verloren. Sie werden gesendet, sobald der Sauger wieder da ist, höchstens drei Minuten lang, und lassen sich abbrechen.
- **Saugroboter**: Räume, Einstellungen, Werte und Knöpfe der Station auswählen und sortieren, bis zu drei Durchgänge, Höhe der Karte
- **Saugroboter**: Verschleiß auf der Karte, wahlweise immer oder erst, wenn es bald so weit ist. Im Fenster stellst du den Zähler nach dem Wechsel zurück.
- **Saugroboter**: meldet Störungen, leere Tanks und volle Staubbeutel. Das Fenster zeigt, wie oft die Verbindung in den letzten 24 Stunden weg war.

## 0.9.4

- **Verlauf**: Linie, Fläche oder Balken, für die ganze Karte oder je Kurve. Balken je Stunde, Tag oder Monat zeigen bei Zählern (z. B. kWh) den Verbrauch.
- **Verlauf**: Zeitraum bis zu einem Jahr und Knöpfe zum Umschalten direkt auf der Karte
- **Verlauf**: eigene Skala je Kurve, feste Skala, Zahlen an der Skala, Grenzlinien, Linienform und -stärke sowie kleinster, mittlerer und größter Wert
- **Anzeige**: Runder Bogen, Halbkreis, Balken oder nur die Zahl, auch mehrere Sensoren in einer Karte
- **Anzeige**: beliebig viele Farbstufen mit Namen, auf Wunsch alle Farben auf der Skala, kleiner Verlauf darunter, Symbol, Einheit, Nachkommastellen und Stärke

## 0.9.3

- Eigener Port: Dashboards, frühere Stände, die Liste eigener Bilder und eigener Code gibt es jetzt nur noch nach der Anmeldung bei Home Assistant. Angemeldete Geräte wie das Wandtablet merken davon nichts. In der Seitenleiste bleibt alles wie bisher.
- Einstellungen: **Fehlende Geräte** zeigt, was in deinem Dashboard steht, Home Assistant aber nicht kennt. Von dort öffnest du die Karte oder ersetzt das Gerät überall auf einmal.
- AdGuard: Filterlisten von „AdGuard Pro“ schalten jetzt auch über normale Knöpfe, Listen und das Gerätefenster auf dem Weg, den AdGuard annimmt.

## 0.9.2

- AdGuard, Ansicht **Verlauf**: Jede Kurve hat jetzt ihren eigenen Streifen und ihre eigene Skala und sieht damit aus wie im Fenster des Sensors. Wer lieber den Größenunterschied sieht, stellt **Skala** auf „Gemeinsam“.
- Wetter: **Hintergrund nach Wetterlage** mit Sonne, Mond und Sternen, Wolken, Regen, Schnee, Hagel, Nebel, Wind oder Gewitter, passend zu Tag, Dämmerung und Nacht. Bewegt oder als stehendes Bild, die Abdunklung ist einstellbar.
- Wetter: Du wählst, welche Werte in welcher Reihenfolge zu sehen sind, 14 stehen zur Auswahl (z. B. gefühlte Temperatur, Böen, Regenrisiko, Sonnenaufgang).
- Wetter: Vorhersage für Stunden und Tage gleichzeitig, bis 24 Stunden und 10 Tage. Passt nicht alles hinein, lässt sie sich seitlich schieben.
- Wetter: Symbol, Wetterlage, Höchst- und Tiefstwert, Uhrzeit, Datum, Regenrisiko, Namen der Werte und Überschrift einzeln einstellbar

## 0.9.1

- AdGuard, Ansicht **Verlauf**: Prozentwert und Zahlen stehen jetzt untereinander, der Verlauf daneben auf gleicher Höhe. Ob die Werte rechts oder links stehen, stellst du in der Karte ein.
- Alle Verläufe: Der Punkt sitzt genau unter der Maus, auch wenn das Dashboard verkleinert ist, und alle Kurven reichen bis zum rechten Rand.
- Alle Verläufe: Das kleine Fenster mit den Werten liegt vor allen Karten. Große Zahlen stehen ohne Nachkommastelle.

## 0.9.0

- AdGuard, Ansicht **Verlauf**: zeigt jetzt Abfragen und Blockiert als zwei Kurven, mit Namen und Farbe darüber und beim Darüberfahren. Du wählst selbst, welche Kurven zu sehen sind, in welcher Farbe und über welchen Zeitraum. Weitere Sensoren kommen als eigene Kurven dazu.
- AdGuard: Großer Prozentwert, Zahlen und die Zeile „Filter und Dienste“ lassen sich einzeln ausblenden.
- Jede Karte hat jetzt den Bereich **Aussehen dieser Karte**: Hintergrundfarbe, Deckkraft, Schriftfarbe, Akzentfarbe, Größe des Inhalts, runde Ecken, Abstand, Rand, Hintergrundbild und eigenes CSS.
- Einstellungen: eigener **Hintergrund** (zwei Farben oder ein Bild), Aussehen für **Alle Karten** auf einmal und fünf Schriften
- Verlaufskarte: eigene Namen und Farben je Kurve

## 0.8.0

- Frei anordnen: Karten lassen sich jetzt auf den Bildpunkt genau ziehen und in der Größe ändern, statt in Stufen. Beim Ziehen steht die Größe auf der Karte. Pfeiltasten verschieben um einen Bildpunkt, mit Umschalt ändern sie die Größe.
- **Einrasten** oben beim Bearbeiten: Kanten rasten dicht an Nachbarn ein, damit Karten bündig stehen. Lässt sich ausschalten, mit der Alt-Taste auch nur für einmal.
- Eine von Hand verkleinerte Karte bleibt so klein, die Seite zieht sie nicht mehr in die Breite. **Lücken schließen** verteilt alles neu auf den ganzen Bildschirm.
- AdGuard: Wird die Karte kleiner, verschwindet zuerst die untere Reihe. Der Anteil in Prozent bleibt immer stehen.
- AdGuard: neue Ansichten **Ring**, **Verlauf** und **Kacheln** neben dem Balken.
- AdGuard: Filterlisten schalten jetzt über die AdGuard-Integration von Home Assistant, weil „AdGuard Pro“ beim Einschalten einen Fehler meldet. Ob eine Änderung an Listen, Diensten oder Regeln wirklich ankam, wird geprüft und sonst verständlich gemeldet.
- Knöpfe: eigene Aktion **Beim Gedrückthalten**
- Klima: Fensterkontakt und zwei Temperaturen für Geräte, die heizen und kühlen
- Kameras: Im Fenster stehen die letzten Ereignisse, wenn es Melder zur Kamera gibt.
- Dashboards lassen sich als Datei sichern und wieder einlesen.

## 0.7.0

- Aufteilen lässt sich zurücknehmen: In den Einstellungen einer aufgeteilten Karte steht jetzt „Karten wieder zusammenfügen“. Das geht auch mit Karten, die schon vorher aufgeteilt wurden.
- Kalender: neue Ansicht **Woche** mit Montag bis Freitag oder Montag bis Sonntag, auf Wunsch automatisch je nach Platz. Mit den Pfeilen geht es in andere Wochen, am Handy stehen die Tage untereinander.
- Beleuchtung: Jede Gruppe ist eine eigene Karte wie beim Klima, außen der Ring für die Helligkeit, innen der Farbkreis, darunter Farben, Weißton und die einzelnen Lampen. Die alte Darstellung gibt es weiter unter **Ansicht → Liste**.

## 0.6.2

- Frei anordnen: Beim Ändern der Fenstergröße springt nichts mehr. Die Karten wachsen und schrumpfen gleichmäßig mit dem Fenster.
- Alle Karten lassen sich viel kleiner ziehen und zeigen dann nur noch das Wichtigste, AdGuard, Wetter, Personen oder Media zum Beispiel in einer Zeile. Lange Listen rollen in der Karte.
- AdGuard, Klima und Alarmanlage: Tippen auf den Namen öffnet das Fenster mit allen Werten.

## 0.6.1

- Frei anordnen: Beim Bearbeiten sind die Karten jetzt so hoch und breit wie in der normalen Ansicht. Vorher sprangen sie nach „Fertig“ auf eine andere Größe.

## 0.6.0

- Geräte und Karten öffnen sich in einem milchigen Fenster in der Mitte, große Fenster mit zwei Spalten. Wer den Bereich am Rand lieber mag: Einstellungen → **Fenster öffnen sich**.
- Das Menü steht wahlweise links, rechts, oben oder unten, auch nur mit Symbolen: Einstellungen → **Menü**. Am Handy bleibt es unten.
- Frei angeordnete Seiten füllen den Bildschirm: Leerer Platz rechts und unten verschwindet. Abschaltbar je Seite unter Stift → **Bildschirm ausfüllen**, dort auch für Seiten in Zeilen.
- Personen, Müll, Listen, Szenen, Rollos und Lampen: **Jeder Eintrag als eigene Karte**. Bei freier Anordnung lassen sie sich mit „In einzelne Karten aufteilen“ auch getrennt verschieben.
- Rollos lassen sich mit dem Finger hoch- und runterziehen. Sie fahren los, sobald du loslässt.
- Energiefluss: Die Gerätebilder stehen auf durchscheinenden Kacheln wie der Rest des Dashboards

## 0.5.0

- Streaming-Knöpfe leuchten nur, wenn die App auf einem eingeschalteten Gerät wirklich läuft. Sonst ist das Logo grau.
- Jellyfin heißt jetzt Skyfin, mit eigenem Logo und neuer App-Kennung. Vorhandene Dashboards werden beim ersten Start umgestellt, der alte Stand bleibt unter „Frühere Stände“.
- Fenster zu den Karten wie im alten Horizon:
  - Wetter: alle Werte, Tage und Stunden
  - Energie: Überblick, Solar, Netz, Akku, Haus, Wallbox und Kosten, die Wallbox lässt sich dort steuern
  - Licht: ganze Gruppe auf einmal, mit Farbrad, Weißton und „Wie vorher“
  - Klima: Stromverbrauch und verbundene Geräte
  - Rollos: Automatik und Zeiten je Rollo (Integration „Horizon Shutters“)
  - Saugroboter: CleanGenius, Saugkraft, Wasser, Mopp und Station
  - AdGuard: Filterlisten, gesperrte Dienste, eigene Regeln und Statistik
  - Auto: Klima, Laden und Status
  - Kalender: Termine ansehen, eintragen und löschen
  - Listen: umbenennen, Datum, Reihenfolge und löschen
- Auch einzelne Geräte haben mehr Einstellungen, z. B. Timer, Zähler, Textfelder, Ventile, Warmwasser und Türöffner
- Kindersicherung lässt sich auf der Geräte-Karte schalten
- Personen: Ort, Entfernung und Fahrzeit passen jetzt immer in die Karte
- Müll: mehrere Tonnen nebeneinander, z. B. als 2 × 2. Auch Listen und Personen haben die Einstellung „Nebeneinander“.

## 0.4.0

- Mediaplayer: Die Auswahl oben auf der Karte ist weg. Die Karte zeigt von selbst das Gerät, auf dem etwas läuft. Welches sonst zu sehen ist, steht in den Einstellungen unter „Standard-Gerät“.
- Mediaplayer: Hintergrundbilder aus dem alten Horizon sind dabei, im Wechsel oder ein festes Bild. Eigene Bilder lassen sich in den Einstellungen der Karte hochladen, Bilder aus `/share/horizon/media` erscheinen von selbst.
- Mediaplayer: Ist alles aus, steht nur noch „Aus“ auf dem Bild.
- Mediaplayer: neue Einstellungen für Unschärfe, Verstärker, Art des Geräts, App-Logo und technische Werte. Die Übernahme alter Dashboards bringt sie mit.

## 0.3.0

- Freie Anordnung: Jede Karte lässt sich beliebig verschieben und in Breite und Höhe ziehen. Je Seite wählbar unter Stift → **Frei anordnen**, die bisherige Aufteilung ist der Startpunkt.
- Eine Karte mit mehreren Knöpfen lässt sich in einzelne Knöpfe aufteilen
- Text-Karte ohne Hintergrund, z. B. als Überschrift

## 0.2.2

- Alles ist etwas kleiner und kompakter. Die Größe stellst du je Dashboard ein: Einstellungen → Größe.
- Logos von Streaming-Diensten bekommen den Grund, auf dem man sie lesen kann

## 0.2.1

- Schlüssel wie im alten Horizon: Filmbilder gehen sofort, ein eigener Schlüssel ist nicht mehr nötig. Eigene für TMDB, Fanart.tv, IGDB (Spiele) und MapTiler (Landkarte) trägst du in den Einstellungen ein.
- Liegt die alte `configuration.yaml` in der Freigabe `horizon`, übernimmt HorizonView die Schlüssel daraus
- Energiefluss mit denselben Gerätebildern, Leitungen und Akkubalken wie im alten Horizon, in drei Designs. Dazu Tageswerte, Wallbox-Status und Wechselrichter.
- Die Übernahme setzt die Energie-Karte jetzt auf die richtige Ansicht statt auf das Haus
- Das Logo steht nicht mehr in der Navigation
- Einstellungen und Karten-Einstellungen sind breiter, die Leiste unten bleibt daneben frei bedienbar
- Klima: gewählte Knöpfe sind im hellen Modus lesbar, Lüfter und Schwenken auf Deutsch
- Wallbox-Status auf Deutsch, lange Zeiten in Tagen statt Sekunden, bunte Symbole auf leuchtenden Knöpfen wieder sichtbar

## 0.2.0

Alles, was in 0.1.0 noch fehlte.

- Zeitpläne für Lampen und Steckdosen, auch einmalig oder nur für einen Zeitraum. Alte Horizon-Zeitpläne erscheinen von selbst.
- Neue Karten: To-do-Liste, Landkarte, Logbuch, Alarmanlage mit Tastenfeld, Anzeige, Karte aus Home Assistant (auch HACS), eigene Karte
- Wandpanel: zurück zur Startseite, abdunkeln, hell und dunkel nach Uhrzeit oder Gerät, Kamera zeigen bei Klingel oder Bewegung, neu laden aus Home Assistant
- Kameras: Live-Bild und Aufnahmemodus. Bei UniFi Protect werden Sensoren und Schalter von selbst gefunden.
- Energiefluss als Haus oder mit Gerätebildern, dazu Wallbox und Wärmepumpe
- Auto: Standort auf der Karte
- Bild mit Geräten darauf, z. B. für einen Grundriss
- Film- und Serienbilder von TMDB
- Leuchtrahmen und Sichtbarkeit für jede Karte
- Eigenes CSS und JavaScript
- Englische Oberfläche
- Die Übernahme aus dem alten Horizon kennt jetzt alle Karten und die Wandpanel-Einstellungen

## 0.1.0

Erste Version von HorizonView, komplett neu geschrieben.

- 24 Karten, alle im Browser einstellbar
- Einrichtung aus Räumen und Geräten oder Übernahme aus dem alten Horizon
- Bearbeiten mit Ziehen, Rückgängig und früheren Ständen
- Mehrere Dashboards, Wahl je Gerät
