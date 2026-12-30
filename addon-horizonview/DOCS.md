# HorizonView

*The English manual follows below the German one.*

## Erste Schritte

1. Add-on starten und **In Seitenleiste anzeigen** einschalten.
2. HorizonView öffnen und wählen, womit du anfangen möchtest:
   - **Aus meinem Zuhause bauen** führt dich in vier Schritten durch Räume, Seiten und Farben. Alles ist schon ausgewählt, „Weiter“ genügt.
   - **Altes Horizon übernehmen** (nur, wenn es eine alte Datei gibt) liest eine bisherige `dashboard….yaml`. Das alte Horizon bleibt unverändert.
   - **Erst mal ansehen** zeigt ein Beispiel mit erfundenen Geräten.
   - **Leer beginnen** öffnet eine leere Seite.

Räume funktionieren am besten, wenn deine Geräte in Home Assistant einem Bereich zugeordnet sind.

## Bearbeiten

Der Stift oben rechts startet das Bearbeiten. Ihn sehen nur Home-Assistant-Admins.

- **Karte hinzufügen**: ein Gerät suchen (z. B. „Stehlampe“) oder eine Kartenart wählen.
- **Karte antippen**: Einstellungen öffnen sich rechts, in vier Reitern: **Inhalt**, **Aussehen**, **Anzeigen wann** und **Mehr**. Ein Punkt am Reiter heißt, dort ist etwas eingestellt. Unter **Mehr** kopierst, verschiebst oder löschst du die Karte und wählst **Einfach** oder **Alles**. „Einfach“ zeigt nur das Wichtigste, der Rest steht unter „Weitere Einstellungen“. Die Wahl gilt für alle Dashboards.
- **Vorschau**: Auf Handy und kleinem Tablet steht die Karte oben im Bereich und zeigt jede Änderung gleich. Das Auge schaltet sie an und aus, auch am PC. Das gilt nur an diesem Gerät.
- **Einen Wert zurücksetzen**: Der gebogene Pfeil neben einem Namen heißt, dass du dort etwas geändert hast. Antippen stellt nur diesen Wert zurück.
- **Suche in der Karte**: Hat eine Karte viele Einstellungen, steht darüber ein Suchfeld.
- **Kopfzeile, Menü oder Hintergrund antippen**: öffnet gleich die passende Einstellung. In der Kopfzeile führt z. B. die Temperatur zu ihrem eigenen Feld. Für den Hintergrund tippst du auf eine freie Stelle oder oben auf **Hintergrund**. Ist gerade eine Karte offen, schließt der erste Tipp sie nur. Am Handy steht **Menü einstellen** unter **Seiten**.
- **Kreuzpfeile**: Karte verschieben, auch in andere Spalten.
- **Neue Zeile**: Aufteilung mit 1 bis 4 Spalten. Die Breite stellst du über der Spalte ein.
- **Frei anordnen** (oben beim Bearbeiten): Karten stehen nicht mehr in Zeilen. Karte ziehen verschiebt sie, der Punkt unten rechts ändert die Größe. Andere Karten machen Platz. Mit **Einrasten** springen Kanten an nahe Nachbarn, die Alt-Taste kehrt das für einmal um. Pfeiltasten verschieben die gewählte Karte um einen Bildpunkt, mit Umschalt ändern sie die Größe. **Lücken schließen** rückt alles zusammen und füllt wieder die ganze Breite. Mit **In Zeilen** geht es zurück. Am Handy stehen die Karten untereinander.
- **In einzelne Karten aufteilen**: steht bei freier Anordnung unter **Mehr** bei einer Karte mit mehreren Knöpfen und lässt sich dort auch zurücknehmen.
- **Seiten**: Seiten anlegen, umbenennen, sortieren oder aus der Leiste nehmen.
- **Hilfe**: Das Fragezeichen oben im Bereich rechts öffnet kurze Hilfen mit Suche.
- **Fertig** speichert. **Verwerfen** stellt den letzten gespeicherten Stand her.

**Eine Einstellung finden**: Die Einstellungen beginnen mit einer Übersicht, darunter steht jeweils, was gerade eingestellt ist. Oben suchst du nach einem Wort, z. B. „Schrift“ oder „dunkel“. Ein Treffer führt genau an die Stelle, sie leuchtet kurz auf. Das farbige Schild sagt, für wen etwas gilt: dieses Dashboard, nur dieses Gerät oder alle Dashboards.

Frühere Stände findest du unter Einstellungen → **Sichern, Sprache und Code**. Die letzten 15 bleiben erhalten.

## Fenster der Karten

Viele Karten öffnen beim Antippen ein Fenster mit weiteren Werten und Einstellungen: Wetter, Energie, Kalender, AdGuard. Bei Klima, Auto, Saugroboter, Listen und Rollos führt ein kleiner Knopf auf der Karte dorthin, bei Lampen der Name der Gruppe.

Im Energie-Fenster stehen Werte, die HorizonView bei deinen Geräten findet, z. B. Akkutemperatur, Wallbox und Stromkosten. Fehlt etwas, trägst du es in den Einstellungen der Karte unter **Werte im Fenster** ein.

Die Einstellung **Nebeneinander** bei Müll, Listen und Personen legt fest, wie viele Einträge in einer Reihe stehen. Mit 2 werden aus vier Tonnen 2 × 2. Bei der Müllabfuhr bestimmst du mit **Wochentag anzeigen**, ab wann statt der Tage der Wochentag erscheint.

Fenster öffnen sich in der Mitte. Unter Einstellungen → Kopfzeile und Menü → **Fenster öffnen sich** gibt es sie auch am rechten Rand.

## Menü und Platz

- Einstellungen → Kopfzeile und Menü → **Platz des Menüs**: links, rechts, oben oder unten. **Form des Menüs** hat acht fertige Formen, jede geht an jedem Platz. Darunter änderst du alles einzeln: **Art des Menüs**, Namen, Größe, Ausrichtung und wie die offene Seite gekennzeichnet ist. Die Form gilt für das ganze Dashboard, jedes Dashboard kann eine andere haben.
- **Unterpunkte**: Stift → **Seiten** → **Neue Gruppe**. Tippe in der Gruppe die Seiten an, die hinein sollen. Oder öffne eine Seite und wähle unter **Steht im Menü unter** eine andere Seite. Es gibt eine Ebene. Löst du eine Gruppe auf, bleiben ihre Seiten erhalten.
- **Unterpunkte öffnen sich** ausgeklappt im Menü oder als Fenster daneben. „Automatisch“ klappt sie im seitlichen Menü mit Text aus und nimmt sonst das Fenster. Mit **Gruppe öffnet gleich ihre erste Seite** sparst du einen Tipp.
- **Hinter einem Knopf** blendet das Menü ganz aus, ein Knopf neben der Kopfzeile holt es hervor. Steht das Menü unten, liegt der Knopf am unteren Rand, dafür bleibt dort ein schmaler Streifen frei.
- **Weitere Knöpfe im Menü** und **Eigene Einträge im Menü** bringen z. B. Uhrzeit, Suche, ein Gerät oder eine Webseite dazu.
- **Menü am Handy**: Leiste unten, nur Symbole oder hinter einem Knopf.
- **Wischen** wechselt am Handy die Seite. **Wischen wechselt die Seite** an derselben Stelle schaltet das überall ein oder ganz aus.
- Stift → **Bildschirm ausfüllen**: Karten gehen bis an den Rand, wenn rechts oder unten Platz frei ist. Bei freier Anordnung ist das von Anfang an eingeschaltet.
- Bei freier Anordnung ziehst du jede Karte am Punkt unten rechts größer oder kleiner. Je weniger Platz, desto knapper der Inhalt: Was nicht mehr hineinpasst, steht weiter im Fenster der Karte.
- **Jeder Eintrag als eigene Karte** in den Einstellungen einer Karte zeigt z. B. jede Person einzeln. Bei freier Anordnung trennt **In einzelne Karten aufteilen** sie ganz. **Karten wieder zusammenfügen** in den Einstellungen einer der Karten nimmt das zurück.
- **Kalender als Woche**: Ansicht **Woche**, darunter Mo – Fr, Mo – So oder automatisch je nach Platz.
- **Geräte anderer Marken**: Bei Auto, Haushaltsgerät, 3D-Drucker, Wallbox, Heizungsanlage, Garten, Netzwerk und Werbeblocker steht in den Einstellungen der Karte oben **Gerät wählen und Sensoren finden**. HorizonView erkennt die Sensoren daran, was sie sind, nicht am Namen. Dein Gerät darf also umbenannt sein oder in einer anderen Sprache laufen. Was fehlt, wählst du darunter selbst.
- **Fernbedienung**: Die Karte **Medien** findet sie selbst bei Android TV, Fire TV (ADB), Apple TV, Samsung, LG, Sony, Philips, Panasonic, Roku, Vizio, Kodi und Sky Q. Nicht jedes Modell kennt jede Taste. **Tasten im Fenster** blendet Sender, Farbtasten oder Zahlen fest ein. Beim Gerät stellst du unter **Weitere Einstellungen** eine andere Fernbedienung ein und legst **Eigene Tasten** an. Für Harmony und Broadlink wählst du dort die Fernbedienung und trägst deine angelernten Befehle ein.
- **Klang bei Sonos und anderen**: Bass, Höhen, Nachtmodus und Mitspieler stehen im Fenster der Karte **Medien**, wenn Home Assistant sie am Lautsprecher anbietet. **Klang und Gruppe im Fenster** schaltet das ab.
- **Gerät melden**: Wird dein Gerät nicht richtig erkannt, macht **Gerät melden** eine Datei für den Entwickler. Du findest es in der Hilfe unter **Mein Gerät wird nicht erkannt** und als **Gerät nicht richtig erkannt?** bei der Gerätewahl. In der Datei stehen Marke, Modell und die Art der Sensoren, aber keine Messwerte, Namen, Räume, Adressen oder Seriennummern. Wörter, die HorizonView nicht kennt, fehlen, bis du sie antippst. **Meldeseite öffnen** führt zum Formular auf GitHub, dort ziehst du die Datei hinein. Die Meldung ist öffentlich, schau die Datei also vorher kurz durch. HorizonView verschickt nichts von selbst.
- **Energie aus Home Assistant**: Hast du dort das Energie-Dashboard eingerichtet, holt **Aus dem Energie-Dashboard übernehmen** Solar, Netz, Akku, Geräte und Preise in die Karte. Neue Energie-Karten machen das von selbst. Die Werte für heute kommen aus den Zählern und sind bis zu fünf Minuten alt.
- **Haushaltsgerät ohne Smart Home**: Eine Steckdose mit Strommessung genügt. Wähle bei **Status** ihren Sensor für die Leistung und bei **Gilt als laufend ab** die passenden Watt. Eine Restzeit gibt es damit nicht.
- **Räume beim Saugroboter**: Dreame, Roborock, Xiaomi, Ecovacs, Eufy und Shark liefern sie meist selbst. Bei anderen Marken erscheinen sie, wenn du in Home Assistant beim Sauger jedem Raum seinen Bereich zugeordnet hast und der Sauger das kann.
- **Verschleiß beim Saugroboter**: Meldet dein Sauger Stunden statt Prozent, rechnet die Karte bei Roborock, Xiaomi und Eufy mit der üblichen Lebensdauer. Bei anderen zeigt sie die Stunden. Unter **Lebensdauer der Teile** gibst du selbst an, wie lange ein neues Teil hält. Fehlt ein Wert ganz, ist der Sensor in Home Assistant oft nur abgeschaltet.
- **AdGuard und Pi-hole**: Ansicht **Balken**, **Ring**, **Verlauf** oder **Kacheln**. Im Verlauf wählst du die Kurven, ihre Farben, die Skala und den Zeitraum.
- **Gerät** und **Knöpfe** haben eine **Form**: **Kachel**, **Schieber-Knopf**, **Pille**, **Schieber-Pille** oder **Großer Wert**. Beim Schieber wischst du über die ganze Fläche: Licht dimmen, Rollo fahren, Lautstärke, Lüfter oder Zahl stellen. Tippen schaltet, Gedrückthalten zeigt die Einzelheiten. Pillen haben für Klima, Rollo und Musik eigene Tasten. Garagentore und Türen haben mit Absicht keinen Schieber. Bei **Knöpfe** kann jeder Knopf unter **Weitere Einstellungen** seine eigene Form bekommen.
- **Kurve im Hintergrund** legt bei Sensoren den Verlauf hinter den Wert, gefüllt oder nur als Linie. Der **Zeitraum** ist frei.
- **Status-Leiste**: kleine Marken wie „3 an“ oder „2 offen“ an jeder Stelle der Seite. Antippen zeigt, welche Geräte gemeint sind. Unter **Eigene Werte** kommen Sensoren, Szenen oder Seiten dazu, auf Wunsch nur solange sie an sind.
- **Kartenstapel**: mehrere Karten auf einem Platz. Du wischst zur Seite oder schaltest über Punkte, Reiter oder Pfeile um. Beim Bearbeiten fügst du neue Karten hinzu oder legst vorhandene derselben Seite hinein. **Mehr** → **Aus dem Stapel nehmen** holt eine Karte wieder heraus. Auf Wunsch blättert der Stapel von selbst weiter oder kehrt nach einer Weile zur ersten Karte zurück. Ausgeblendete Karten überspringt er. Das Aussehen des Stapels gilt für alle Karten darin.
- **Uhr**: **Digital**, **Mit Zeigern**, als **Klappuhr** oder **In Worten** („Es ist halb acht“). Darunter stehen auf Wunsch Datum, Kalenderwoche, Wetter, Sonnenzeiten und der nächste Wecker. Den Wecker liefert die App von Home Assistant am Handy, dort muss der Sensor „Nächster Wecker“ an sein. **Weitere Uhrzeiten** zeigt andere Städte.
- **Zeitbalken**: zeigt, wann ein Gerät an, offen oder zuhause war. **Ein Balken je** Gerät oder Tag, rechts die Dauer oder Anzahl. Messwerte wie Watt zählen ab dem Wert, den du unter **Zählt als an ab** einstellst. Tippe auf einen Balken für die genauen Zeiten.
- **Anzeige**: **Darstellung → Ringe ineinander** zeigt mehrere Sensoren auf einmal, der erste liegt außen.
- **Stil**: Milchglas, Flach, Umriss oder Erhaben, für alle Karten in den Einstellungen unter **Aussehen → Alle Karten** oder je Karte unter **Aussehen**.
- **Timer**: Küchentimer, die auf allen Geräten gleichzeitig laufen. Unter **Schnellwahl** legst du deine üblichen Zeiten an, das Plus stellt eine eigene Dauer. Läuft einer ab, erscheint der Hinweis auf jeder Seite des Dashboards, das eine Timer-Karte hat. Einen Ton erlaubt der Browser erst, wenn auf dem Gerät einmal getippt wurde. Unter **Nachricht ans Handy** meldet sich HorizonView auch ohne offenes Dashboard. Timer, die du einem Sprachgerät von Home Assistant ansagst, erscheinen von selbst mit und lassen sich anhalten, verlängern und beenden. Klingeln tut dabei das Sprachgerät. Abschalten: **Gesprochene Timer zeigen**, in der Karte unter den weiteren Einstellungen und getrennt davon für den Schnelltimer unter **Kopfzeile und Menü**.
- **Countdown und Geburtstage**: eigene Tage, Feste und Termine aus Kalendern. Bei **Geburtstag** trägst du das Datum der Geburt ein, dann steht das Alter dabei. **Vorfreude ab** zeigt einen Balken, der sich bis zum Tag füllt.
- **Pinnwand**: Zettel für alle. Jeder angemeldete Benutzer kann sie lesen, ändern und löschen. Karten mit demselben **Namen der Pinnwand** zeigen dieselben Zettel.
- **Gäste-WLAN**: QR-Code zum Scannen. Der Code entsteht im Browser. Das Passwort steht im Dashboard und in seiner Sicherung, trag deshalb nur das Gäste-WLAN ein. Mit **QR-Code vom Router** geht es ohne Passwort, wenn dein Router ein Bild liefert.
- **Verlauf**: **Darstellung** wählt Linie, Fläche oder Balken. Zähler wie kWh zeigen als Balken den Verbrauch je Stunde, Tag oder Monat. Unter **Auf der Karte umschalten** wählst du Zeiträume, die als Knöpfe erscheinen. Mehr als eine Woche kommt aus der Langzeitstatistik von Home Assistant. Sensoren ohne Statistik zeigen dann nur die letzten Tage.
- **Anzeige**: Bogen, Halbkreis, Balken oder nur die Zahl. Unter **Farbstufen** legst du fest, ab welchem Wert welche Farbe gilt. **Weitere Sensoren** stehen in derselben Karte.
- **Wetter**: **Hintergrund nach Wetterlage** zeigt den Himmel passend zu Wetter und Tageszeit. Darunter wählst du die Werte, sie erscheinen in der Reihenfolge, in der du sie antippst. Auf schwachen Tablets läuft das stehende Bild flüssiger. Mit Effekte „Sparsam“ steht es immer still.
- **Wetter frei gestalten**: Unter **Gestaltung** wählst du eine Vorlage. Danach ziehst du jedes Teil auf dem Bild an seine Stelle, an der Ecke oder mit dem Regler wird es größer. Rosa Linien zeigen, wenn es mit anderen Teilen auf einer Höhe liegt, der Magnet schaltet das ab. **Teil hinzufügen** bringt weitere Werte, Texte, eigene Sensoren und Trennlinien. Mit der Tastatur: Pfeiltasten verschieben, Plus und Minus ändern die Größe, Entf löscht. **Ausrichtung** legt fest, welche Seite stehen bleibt, wenn der Text länger wird, etwa bei „-12°“ statt „7°“.
- **Pollen, Luft und Warnungen**: In der Wetterkarte als eigene Teile oder, bei der festen Anordnung, unter **Zusätzlich zeigen**. Pollen gibt es für Erle, Birke, Gräser, Beifuß und Ambrosia, nur in Europa. Die Stufen von „schwach“ bis „sehr stark“ folgen den Belastungsklassen von MeteoSchweiz für das Tagesmittel. Die Luftqualität ist der europäische Index, unter 20 ist gut. Warnungen kommen vom Deutschen Wetterdienst und nur für Deutschland. Alles gilt für deine Gegend, nicht für dein Haus. Warnungen erscheinen bis zu 20 Minuten später und fehlen, wenn das Internet ausfällt: Verlass dich bei Gefahr nicht allein darauf.
- **Klima**: Für die **Schnellwahl** stellst du die Klimaanlage so ein, wie du sie brauchst, und drückst in den Einstellungen der Karte **Jetzige Einstellung merken**.
- **Raum**: Ansicht **Kachel**, **Foto** oder **Geräteliste**. Unter **Schnelltasten** wählst du Geräte und Szenen, die du direkt auf der Karte schaltest.
- **Rollos**: **Feste Positionen** sind Knöpfe wie 30 % oder 50 %. Beim einzelnen Rollo stehen Aussehen (Rollo, Vorhang, Tor), Fensterkontakt und **Vor dem Öffnen nachfragen**. Die Rückfrage gilt nur auf dieser Karte. Die **Uhr** öffnet die Zeiten, siehe „Rollo-Zeiten“.
- **Personen**: Ansicht **Liste**, **Große Bilder**, **Nur Bilder** oder **Landkarte**. Den Akku findet die Karte selbst, wenn das Handy die App von Home Assistant nutzt. Unter **Bild** lädst du ein eigenes Bild hoch, danach legst du in der runden Schablone fest, welcher Teil zu sehen ist: ziehen verschiebt, Regler, Mausrad oder zwei Finger ändern die Größe. Bleibt etwas frei, wählst du die **Farbe dahinter**. **Ausschnitt wählen** öffnet sie wieder. Das Bild selbst bleibt, wie es ist. Bei Kindern geht es genauso.
- **To-do-Liste**: Unter **Schnell hinzufügen** trägst du mit Komma getrennt ein, was du oft brauchst. Steht ein Eintrag schon abgehakt auf der Liste, wird er wieder geöffnet.
- **Alarmanlage**: Trage **Fenster und Türen** ein, dann siehst du, was noch offen ist. Mit **Tastenfeld: Erst beim Schalten** bleibt die Karte klein.
- **Logbuch**: Ansicht **Liste**, **Zeitstrahl** oder **Nur das Letzte je Gerät**.
- **Szenen**: Mit **Nur zeigen ab** und **bis** erscheint ein Knopf nur zu seiner Zeit.
- **Saugroboter**, Ansicht **Modern**: Tippe die Räume auf der Raumkarte an und starte dann. Liefert dein Sauger keine Lage der Räume, stehen sie als Knöpfe darunter.
- **Saugroboter**: Räume, Einstellungen, Werte und Knöpfe erscheinen in der Reihenfolge, in der du sie antippst. Ist der Sauger kurz nicht erreichbar, zeigt die Karte den letzten Stand. Ein Befehl wartet dann bis zu drei Minuten, dafür muss das Dashboard offen bleiben.
- **Strompreis**: Unter **Beste Zeit für …** trägst du ein, wie lange ein Gerät läuft und bis wann es fertig sein soll. Die Karte schaltet nichts, sie zeigt nur die beste Zeit.
- **Raumluft**: Die Räume kommen aus den Bereichen in Home Assistant, ordne Fühler und Fensterkontakte dort einem Raum zu. Passt die Suche nicht, stellst du die Räume unter **Weitere Einstellungen** selbst zusammen. Der Rat zum Lüften braucht Temperatur und Feuchte von draußen, vom Wetterdienst oder einem eigenen Fühler. Die Feuchte an der Außenwand ist eine Schätzung und ersetzt keine Messung.
- **Verbrauch**: Die Karte braucht Zähler, die immer weiter laufen und von denen Home Assistant eine Langzeitstatistik führt. Das Vorjahr erscheint, sobald ein Jahr aufgezeichnet ist. Bei Gas in m³ rechnet sie mit den kWh je m³ von deiner Rechnung. Kosten sind ein Richtwert mit festem Preis.
- **Energie**, Ansicht **Modern**: Der Ring teilt sich nach der Herkunft des Stroms. Farben, Bewegung und Werte stellst du in der Karte ein.
- **Kosten und Ersparnis** (Energie): Preis und Tageswerte findet HorizonView meist selbst, sonst trägst du sie in der Karte ein. Gespart ist, was nicht aus dem Netz kam, gerechnet mit dem Preis des Tages. Grundpreis und Anschaffung sind nicht enthalten.
- **Lichtpunkte**: Bilder, Texte, Symbole oder die Uhrzeit aus leuchtenden Punkten. Unter **Was soll zu sehen sein?** wählst du einen Bereich, nur der wird gezeigt. **Im Wechsel** spielt mehrere nacheinander. Es gibt sie als eigene Karte, in der Medien-Karte unter **Animation** und im Bildschirmschoner. Bei eigenen Bildern nimmt **Motiv freistellen** den Hintergrund weg. Tippe dort auf dein Motiv oder nimm **Von selbst finden**. Beides lädt dafür ein Programm von jsDelivr und Google aus dem Internet, dein Bild wird nicht hochgeladen. **Hintergrund weg** und der Pinsel gehen ohne Internet. Mit Effekte „Sparsam“ steht das fertige Bild still.
- **Hausansicht**: Räume, Licht, Rollos und Fenster kommen aus den Bereichen in Home Assistant. Antippen zeigt die Geräte des Raums. Mit **Eigenes Bild** legst du Fenster, Tore und Lampen auf ein Foto oder einen Grundriss, ziehen verschiebt sie, die Ecke ändert die Größe.
- **Gerade wichtig**: Findet selbst, was läuft, z. B. Waschmaschine, Musik, Laden, Saugroboter. Läuft nichts, verschwindet die Karte, wenn du es so einstellst.
- **Wallbox**: Laden starten und stoppen, Stromstärke und Lademodi. Solarladen regelt die Wallbox (oder evcc, openWB) selbst, HorizonView schaltet nur den Modus um. Unter „Weitere Einstellungen“ steht jeder Sensor einzeln. Laden nach Strompreis oder Uhrzeit steht unter **Günstig laden**.
- **Heizungsanlage**: für Heizkessel und Wärmepumpe. Verteilt sich die Anlage in Home Assistant auf mehrere Geräte, sammelt die Karte alles ein. Ab welchem Wasserdruck sie warnt, stellst du ein. Für einzelne Heizkörper ist die Karte „Klima“ da.
- **Mähroboter**: Störung, nächster Start und Messer findet die Karte selbst. „Messer wechseln nach“ legt fest, wann sie erinnert, falls dein Mäher keine Grenze kennt.
- **Kameras**: Klingel, Personen, Pakete und Akku sucht die Karte am Gerät der Kamera. Ring und Nest melden nur ein kurzes Ereignis, wie lange es zu sehen ist, stellst du ein.
- **Livebild**: Antippen zeigt die Kamera live, mit Ton und Vollbild. HorizonView nimmt WebRTC (fast ohne Verzögerung) und sonst den Film von Home Assistant (einige Sekunden später, dann steht „leicht verzögert“ am Bild). Tippe darauf, um den Grund zu sehen. Häufig sendet die Kamera in H.265, das zeigt Firefox über WebRTC nicht, Chrome und Edge meistens schon. Dann hilft H.264 in den Einstellungen der Kamera. Auf der Karte wählst du unter „Livebild auf der Karte“: Standbilder, live bei Erkennung oder immer live. Immer live leert bei Kameras mit Akku den Akku. Von unterwegs braucht WebRTC eine direkte Verbindung zu Home Assistant, etwa über VPN, sonst läuft der Film.
- **3D-Drucker**: Erkennt Bambu Lab, OctoPrint, Klipper, Prusa, Creality, Elegoo und Anycubic. **Garten**: Mähroboter, Bewässerung, Bodenfeuchte. **Server und Netzwerk**: Auslastung, Tempo, erreichbare Geräte. **Wartung**: Batterien, Filter, Bürsten und Updates.
- **Musik in mehreren Räumen**: Tippe den Raum an, dessen Musik gelten soll, und nimm andere mit der Kette dazu. Das geht nur unter Lautsprechern desselben Systems, z. B. Sonos.
- **Regenradar**: In Deutschland vom Deutschen Wetterdienst mit Vorhersage. Er antwortet manchmal langsam, dann zeigt RainViewer so lange den jetzigen Regen. Außerhalb Deutschlands gibt es nur die letzte Stunde.
- **Beleuchtung**: Ansicht **Regler** zeigt je Gruppe Helligkeit und Farbkreis, **Liste** alle Lampen untereinander.

- **Sonne und Mond**: Der Standort kommt aus Home Assistant (Einstellungen → System → Allgemein) und verlässt dein Gerät nicht.

## Schnell finden und schalten

- **Suche**: Lupe oben rechts, am PC auch Strg+K oder die Taste `/`. Sie findet Geräte, Räume, Seiten, Szenen und Einstellungen und versteht z. B. „offene Fenster“ oder „Licht Küche“. Lampen und Rollos schaltest du gleich im Ergebnis.
- **Schnellsteuerung**: Blitz oben rechts, auf Handy und Tablet auch vom oberen Rand herunterziehen. Unter **Anpassen** wählst du die Schalter für alle oder nur für dich.
- **Schnelltimer**: Stoppuhr oben rechts. Eine Zeit antippen startet sofort, solange einer läuft, steht die Restzeit im Knopf. Er läuft auf allen Geräten gleichzeitig. Ausblenden, eigene Zeiten, Ton und Nachricht ans Handy: Einstellungen → **Kopfzeile und Menü**. Soll ein Gerät still bleiben, schaltest du das Klingeln dort im Timer-Fenster aus.
- **Kopfzeile**: Einstellungen → **Kopfzeile und Menü**. Wetter, Personen, offene Fenster, eingeschaltete Geräte, Strom, Akku, Alarm, eigene Werte und Uhr, in deiner Reihenfolge.

## Szenen und Abläufe

Einstellungen → **Schnellsteuerung und Abläufe**. Eine Szene stellt mehrere Geräte auf einmal ein, ein Ablauf macht das von selbst: nach Uhrzeit, Sonne, Gerät oder wenn jemand kommt oder geht. Fertige Vorschläge wie „Gute Nacht“ oder „Urlaub“ sind schon mit deinen Geräten ausgefüllt.

Beides wird in Home Assistant gespeichert und läuft auch ohne offenes Dashboard. Anlegen und ändern können es nur Admins. Schlösser aufschließen, Tore öffnen und die Alarmanlage ausschalten geht hier absichtlich nicht. Hast du einen Ablauf in Home Assistant von Hand geändert, weist HorizonView vor dem Speichern darauf hin.

## Aussehen

- **Fertige Designs**: ganz oben unter **Aussehen** in den Einstellungen. Neben dem Standard gibt es Aurora, Ozean, Wald, Lavendel, Abendrot und Graphit, jedes hell und dunkel. Ein Tipp ändert Farben, Hintergrund und Schrift, **Rückgängig** holt das alte zurück. Karten mit eigenem Aussehen bleiben, außer du schaltest sie dazu.
- **Design weitergeben**: **Design als Datei sichern** und **Design laden**. Vorlagen für Karten sind dabei, eigene Bilder und eigenes CSS nicht.
- **Lichtpunkte nach Lage**: Im Bereich **Nach Lage** passt sich das Bild an: Regen, Gewitter, Schnee, Musik, ladendes Auto, viel Sonnenstrom oder Weihnachten.
- **Eine Karte**: Stift → Karte antippen → **Aussehen**. Farbe, Deckkraft, Schrift, Rand, Ecken, Größe des Inhalts und ein Hintergrundbild. **Aussehen zurücksetzen** nimmt alles zurück. Karten mit eigenem Bild, z. B. Media, behalten ihr Bild.
- **Vorlagen**: Oben im Reiter **Aussehen**. **Farbvorlagen** ändern nur die Farben. **Als Vorlage speichern** merkt sich das ganze Aussehen der Karte, danach gibt es die Vorlage in jedem Dashboard.
- **Auf andere Karten übertragen**: Ebenfalls im Reiter **Aussehen**, ganz unten. Karten antippen oder **Diese Seite**, **Gleiche Art**, **Alle Karten** wählen. **Rückgängig** nimmt es in einem Schritt zurück.
- **Auf andere Dashboards übertragen**: Der Knopf steht beim Bearbeiten bei jeder Karte unter **Mehr**, unter **Seiten** bei jeder Seite und in den Einstellungen unter **Dashboards und Benutzer**. Bei einer Karte wählst du, welche Karten in den anderen Dashboards danach genauso sein sollen. Platz und Größe bleiben dort. **Nur Aussehen** lässt auch Geräte und Namen stehen. Lichtpunkte haben einen eigenen Knopf. Gespeichert wird sofort, **Zurücknehmen** macht es rückgängig, solange das Fenster offen ist. Später hilft **Frühere Stände** in den Einstellungen des anderen Dashboards.
- **Einzelne Kopie**: Beim Bearbeiten einer Karte unter **Mehr** → **Auf andere Seite kopieren**. In einem anderen Dashboard ist die Kopie sofort gespeichert. Ein dort offenes Gerät zeigt sie nach dem Neuladen.
- **Alle Karten**: Einstellungen → Aussehen → **Alle Karten**. Was du bei einer einzelnen Karte einstellst, geht vor.
- **Hintergrund und Schrift**: ebenfalls unter Aussehen, je Dashboard. Zu einem dunklen Hintergrund passt „Immer dunkel“.
- **Eigenes CSS** einer Karte gilt nur für sie. Geht etwas schief, öffne die Adresse mit `?safe=1` am Ende.

## Mehrere Geräte

Unter Einstellungen → **Dashboards und Benutzer** legst du z. B. eines für das Wandtablet an. **Neues Dashboard aus meinem Zuhause** führt dich dabei wie beim ersten Start. Jedes Gerät merkt sich seine Wahl. Mit `?dashboard=kuerzel` in der Adresse öffnet es immer ein bestimmtes.

Darunter, bei **Wer sieht welches Dashboard?**, gibst du einem Benutzer ein festes Dashboard. Er bekommt dann nur dieses, auch mit einer anderen Adresse. Mit **Darf ein anderes wählen** ist es nur sein Start-Dashboard. Wer auf **Wählt selbst** steht und kein Admin ist, sucht sich oben rechts eines aus. Admins können immer wechseln. Der Bereich erscheint ab zwei Dashboards. Welche Geräte ein Benutzer in Home Assistant bedienen darf, ändert sich dadurch nicht.

Für Tablets ohne Seitenleiste trägst du unter Konfiguration → Netzwerk einen Port ein und öffnest `http://DEIN-HA:PORT`. Dort meldest du dich einmal mit deinem Home-Assistant-Konto an. Ohne Anmeldung gibt HorizonView dort keine Dashboards heraus.

Wurde ein Gerät umbenannt oder ausgetauscht, steht es in den Einstellungen gleich oben unter **Fehlende Geräte**. Dort ersetzt du es überall auf einmal.

Ist alles zu groß oder zu klein, stellst du das unter Einstellungen → **Größe und Bildschirm** ein. Jedes Dashboard hat seine eigene Größe.

Richtest du ein Dashboard am PC ein und es sieht am Wandmonitor gestreckt aus, wähle Einstellungen → Größe und Bildschirm → **Auf anderen Bildschirmen** → **Automatisch einpassen**. HorizonView misst dann die Fläche des Geräts und füllt sie ganz aus. Ein anderes Seitenverhältnis gleichen die Karten aus, indem sie höchstens um ein Drittel breiter oder höher werden. Sollen sie ihre Form ganz genau behalten, nimm **Zoomen, ganze Seite zeigen**. Alle Karten behalten dann Form und Platz, das ganze Bild wird nur größer oder kleiner. Hat der andere Bildschirm ein anderes Seitenverhältnis, bleibt am Rand etwas frei. **Zoomen, Breite füllen** nutzt immer die volle Breite, dafür musst du unter Umständen nach unten rollen. Unter **Eingerichtet für** wählst du am besten den Wandmonitor aus. Er steht in der Liste, sobald HorizonView einmal auf ihm lief, sonst trägst du seine Größe ein. Dann siehst du beim Bearbeiten genau dessen Bild. Ist eine Seite länger als der Bildschirm, wird sie bei „Automatisch einpassen“ und „ganze Seite zeigen“ bis auf die Hälfte verkleinert, erst danach rollt sie. **Karten ohne Rollbalken** zeigt Listen kleiner, statt sie zu rollen. Mit Zoom ist das an, du kannst es aber je Dashboard umstellen. Am Handy stehen die Karten weiter untereinander.

Läuft es auf einem älteren Tablet zäh, hilft Einstellungen → Größe und Bildschirm → Effekte → Sparsam.

## Zeitpläne

Lampe oder Steckdose antippen, dann **Neuer Zeitplan**. HorizonView legt dafür in Home Assistant eine Automation mit dem Namen „Zeitplan …“ an. Sie schaltet auch, wenn kein Dashboard offen ist.

## Wochenplan

Die Karte **Wochenplan** oder das Fenster einer Heizung, Lampe, Steckdose, eines Schalters oder Ventilators. Der Stift öffnet den Plan.

- **Zeichnen**: Auf eine freie Stelle tippen oder ziehen legt eine Zeit an. Balken verschieben oder am Rand länger ziehen, darunter stehen Uhrzeit und Temperatur oder Helligkeit genau.
- **Übertragen**: Einen Tag auf andere Tage oder den ganzen Plan auf andere Geräte.
- **Dazwischen**: Die Heizung wird abgesenkt oder ausgeschaltet. Beim Absenken bleibt sie aus, wenn du sie selbst ausgeschaltet hast. Licht und Steckdosen gehen dazwischen aus.
- Der Plan schaltet zu den eingezeichneten Uhrzeiten. Verstellst du etwas von Hand, gilt das bis zur nächsten Zeit. Startet Home Assistant genau zu einer Uhrzeit neu, fällt dieses Schalten aus.

Je Gerät entsteht in Home Assistant eine Automation mit dem Namen „Wochenplan …“. Anlegen kann sie nur ein Administrator. Läuft für dasselbe Gerät schon ein Zeitplan, weist HorizonView darauf hin.

## Günstig laden

Wallbox-Karte antippen, dann **Günstig laden** → **Einrichten**. Drei Arten stehen zur Wahl:

- **Preisgrenze**: lädt, solange der Strom höchstens so viel kostet. Der Preis kommt von Tibber oder von einem Sensor in Home Assistant.
- **Günstigste Stunden**: So lange laden und fertig bis zu einer Uhrzeit, den Rest sucht HorizonView aus. Dafür braucht es die Preise der nächsten Stunden, also Tibber oder einen Sensor mit Preisliste, zum Beispiel Nordpool. Reichen die bekannten Preise noch nicht bis zum Ende, wartet der Plan auf die neuen. Kommen keine, lädt er spät genug, dass die Stunden noch passen. **Pausen erlauben** nimmt auch getrennte Stunden.
- **Feste Zeit**: von wann bis wann, auch über Mitternacht und nur an bestimmten Tagen.

Das Add-on schaut alle 30 Sekunden nach und schaltet selbst, auch ohne offenes Dashboard. Einrichten kann es nur ein Admin.

- Steckst du das Auto erst später an, entscheidet der Plan in diesem Moment. Läuft die Wallbox dabei von selbst los und ist der Strom zu teuer, hält er sie an.
- **Laden starten** und **Laden beenden** gehen weiter vor. Das gilt bis zum Abstecken, höchstens einen Tag. **Zurück zum Plan** nimmt es zurück.
- Schaltest du den Plan aus oder löschst ihn, darf die Wallbox wieder laden.
- Steht die Wallbox auf Solarladen, entscheidet sie selbst mit. Für den Plan passt meist schnelles Laden. Kann deine Wallbox nur über den Lademodus gesteuert werden, zum Beispiel mit evcc, wählst du einen Modus zum Laden und einen für die übrige Zeit.
- Nicht gleichzeitig mit einem Ablauf, einem Zeitplan oder der Automatik deines Anbieters benutzen, sonst schalten beide.

## Grundriss und Raumplaner

Die Karte **Grundriss und Raumplaner** zeigt deine Räume von oben oder schräg mit Wänden. Beim Hinzufügen entsteht der Anfang aus deinen Bereichen in Home Assistant, mit Lampen, Fensterkontakten und Rollos. Zurechtziehen musst du ihn selbst, denn wie deine Räume liegen, weiß Home Assistant nicht.

**Grundriss bearbeiten** öffnet die Zeichenfläche:

- **Raum**: Rechteck aufziehen, es rastet an den Nachbarn ein. An Ecken und Wänden ziehen ändert die Form, Breite und Tiefe kannst du auch in Metern eintragen. Mit **Nachbarräume mitziehen** wandert die ganze Wand, mit allen Fenstern und Türen darin.
- **Raum über Eck**: Ecke antippen, **Ecke ausschneiden**. Schräge Wände gehen ohne **Rechte Winkel behalten**.
- **Fenster und Tür**: auf eine Wand tippen. Passende Kontakte und Rollos des Raums sind gleich eingetragen. Unter **Typ** gibt es auch Tor und Durchgang.
- **Geräte**: Alle Geräte und Sensoren aus Home Assistant, mit Suche und Auswahl nach Art. Antippen oder mit der Maus auf den Plan ziehen, auch neben einen Raum. **Zeigen** bestimmt, ob Symbol, Name, Wert oder Bild zu sehen ist.
- **Elemente**: Möbel, Texte, Knöpfe, Werte, Flächen und eigene Bilder. Sie lassen sich frei verschieben, vergrößern, drehen und mit einem Gerät verknüpfen. **Feststellen** schützt vor versehentlichem Verschieben.
- **Bild**: Grundriss, Foto oder Zeichnung hochladen. Ohne Räume ist das Bild selbst der Plan. Du kannst die Räume auch darüber nachzeichnen.
- **Tasten am Rechner**: Pfeile verschieben um 10 cm, mit Umschalt um 1 cm. Entf löscht, das Mausrad vergrößert.

Tippen auf einen Raum zeigt seine Geräte, langes Drücken schaltet sein Licht. Das lässt sich in der Karte umdrehen, und jeder Raum und jedes Gerät kann eine eigene Aktion haben. Lampen ohne eigenen Platz erhellen den ganzen Raum. **Räume färben nach** zeigt Temperatur (blau bis rot) oder Luftfeuchte (grün ist gut).

## Strom je Gerät

Zwei Karten unter **Energie**. **Geräte suchen** in den Einstellungen findet alles, was Strom misst. Am genauesten ist ein Zähler in kWh. Gibt es nur die Leistung in Watt, rechnet HorizonView daraus.

- **Stromverteilung**: links die Quellen, in der Mitte das Haus, rechts die Geräte. Die Werte fürs Haus stehen unter **Weitere Einstellungen** und kommen beim Anlegen aus deiner Karte **Energiefluss**. **Nicht gemessen** ist der Verbrauch, für den es kein Gerät auf der Karte gibt. „Jetzt“ braucht je Gerät einen Sensor für die Leistung.
- **Kosten je Gerät**: ohne festen Preis gilt dein Preissensor. Tag, Woche und Monat rechnet die Karte stundengenau, das Jahr mit dem Durchschnitt je Tag. Unter **Eigener Solarstrom** bestimmst du, ob der Anteil vom Dach etwas kostet. Dieser Anteil gilt für den ganzen Tag, nicht für die einzelne Stunde.
- **Läuft immer mit**: Unter diesen Wert fiel die Leistung in den letzten sieben Tagen kaum.
- **Hängt hinter**: Steckt ein Gerät hinter einer Steckdose, die auch auf der Karte ist, trägst du sie hier ein. Sonst zählt es doppelt.

Die Zahlen kommen aus der Langzeitstatistik von Home Assistant. Ein neuer Sensor zeigt deshalb erst nach und nach Werte.

## Familie

Vier Karten unter **Haushalt**: **Essensplan**, **Kinderaufgaben**, **Stundenplan** und **Morgen-Checkliste**. Gerichte, Haken und Punkte sind auf allen Geräten gleich. Ändern kann sie jeder, der angemeldet ist.

- **Essensplan**: Tag antippen und das Gericht eintragen. Zutaten kommen über **Einkaufen** auf die Einkaufsliste, die du in der Karte unter **Zutaten auf den Einkaufszettel** auswählst.
- **Kinderaufgaben**: Kinder, Aufgaben und Belohnungen stehen in den Einstellungen der Karte. **Wer macht es** lässt eine Aufgabe täglich oder wöchentlich reihum gehen. Ein Tipp auf den Punktestand zeigt Belohnungen, die letzten Tage und was eingelöst wurde. Mit **Einlösen nur als Admin** haken Kinder nur ab.
- **Stundenplan**: Je Kind und Wochentag die Fächer eintragen, die Eingabetaste springt weiter. Nach Schulschluss erscheint der nächste Schultag. Ganztägige Termine aus einem gewählten Kalender zählen als schulfrei.
- **Morgen-Checkliste**: **Fertig sein um** zeigt die verbleibende Zeit. Für den Abend legst du eine zweite Karte mit eigener Überschrift an.

Punkte gehören zum Kind: Heißt es auf mehreren Karten gleich, zählen alle zusammen. Benennst du ein Kind um, beginnt sein Punktestand neu.

## Bereiche auf- und zuklappen

Gib einer Zeile beim Bearbeiten eine Überschrift. Daneben wählst du **Aufklappbar**: anfangs offen, anfangs zu oder nur am Handy anfangs zu. Danach klappt ein Tipp auf die Überschrift den Bereich auf und zu, jedes Gerät merkt sich das für sich. Bei **Frei anordnen** gibt es keine Zeilen und darum auch kein Aufklappen.

## Rollo-Zeiten

Auf der Rollo-Karte die **Uhr** antippen oder das Fenster eines Rollos öffnen, dann **Zeiten einstellen**.

- **Uhrzeit** oder **Sonne**: Bei der Sonne geht das Rollo bei Sonnenaufgang auf und bei Sonnenuntergang zu, auf Wunsch bis zu zwei Stunden davor oder danach. **Nicht vor** und **Spätestens** setzen Grenzen.
- **Am Wochenende**: wie sonst, mit eigener Zeit oder gar nicht.
- **Wie weit**: zum Beispiel nur bis 20 % zu. Nur bei Rollos, die eine Position kennen.
- **Fensterkontakt**: Ist das Fenster beim Schließen offen, wartet das Rollo bis zu acht Stunden, bis es zu ist.
- **Auch für diese Rollos** legt dieselben Zeiten für mehrere Rollos an.

Je Rollo entsteht in Home Assistant eine Automation mit dem Namen „Rollo-Zeiten …“. Anlegen kann sie nur ein Administrator. Garagentore, Tore und Türen sind ausgenommen.

Nutzt du die Integration „Horizon Shutters“, zeigt das Fenster weiter deren Zeiten. **Zeiten in HorizonView übernehmen** legt sie als eigene an und schaltet die Automatik der Integration aus.

## Sichern

Einstellungen → Sichern, Sprache und Code → **Als Datei sichern** lädt das Dashboard herunter. Unter Dashboards und Benutzer → **Übernehmen** liest du die Datei wieder ein, es kommt als neues Dashboard dazu.

Lieber als YAML: Dashboards und Benutzer → **Als YAML ansehen und speichern** öffnet jedes Dashboard als Text in einem großen Fenster. Du kannst ihn kopieren, jedes Dashboard darin ändern und speichern, ohne dorthin zu wechseln, eine Datei einlesen und eines oder alle auf dem Computer speichern. Fehler erscheinen beim Tippen mit Zeile und Erklärung, **Korrigieren** behebt sie, wo es möglich ist. Vor dem Weitergeben durchsehen, denn darin stehen auch eingetragene Passwörter wie das vom Gäste-WLAN.

## Hinweise

HorizonView erkennt selbst, was gerade wichtig ist. Es steht unter der Glocke oben rechts, zusammen mit den Meldungen aus Home Assistant.

- **Was gemeldet wird**: Rauch, Gas, Wasser und Alarm, offene Tore und Türen, offene Fenster bei laufender Heizung im selben Raum oder bei Regen, fertige Waschmaschine und Co., Müllabfuhr, schwache Batterien und Störungen. Auf Wunsch auch schlechte Raumluft, offene Schlösser, Updates und Unwetter in Deutschland.
- **Knopf**: Wo es passt, erledigst du es gleich, zum Beispiel „Schließen“ beim Garagentor. Dabei fragt HorizonView nach.
- **Haken**: Erledigt. Das gilt auf allen Geräten, bis es wieder vorkommt. Andere Geräte merken es nach spätestens fünf Minuten.
- **Kameras** meldet auf Wunsch, wenn eine Kamera eine Person, ein Paket, ein Fahrzeug, ein Tier oder Bewegung erkennt oder jemand klingelt. **Ansehen** öffnet das Livebild. Einschalten unter Einstellungen → **Hinweise** → **Kameras**, dort wählst du auch, was und welche Kameras gemeldet werden.
- **Meldungen aus Home Assistant** wie eine fehlgeschlagene Anmeldung erklärt HorizonView in einfachen Worten. Steht dazu etwas im Protokoll, öffnet ein Tippen darauf das Protokoll an der passenden Stelle. Das Protokoll findest du auch über die Suche. Sehen können es nur Administratoren.
- **Nicht mehr melden**: Hinweis antippen, dann die durchgestrichene Glocke neben dem Gerät.
- **Einstellungen → Hinweise**: Jede Art einzeln an oder aus, mit eigenen Zeiten. Unter **Eigene Hinweise** legst du fest, bei welchem Gerät und Zustand welcher Text und welcher Knopf erscheint.
- **Karte „Hinweise“**: für die Startseite. Mit **Karte ausblenden** erscheint sie nur, wenn es etwas gibt.
- HorizonView zeigt die Hinweise nur im Dashboard. Es schickt nichts aufs Handy und ersetzt keinen Rauch- oder Einbruchalarm.

## Mit dem Haus reden

Unter Einstellungen → **Sprachassistent** schaltest du einen Lichtschweif ein, der über das Dashboard fliegt. Tippst du auf den Knopf in der Ecke, wird er auf dem Gesprächsfenster zu einer sitzenden Katze, und du schreibst oder sprichst mit dem Sprachassistenten deines Home Assistant. Er schaltet nur, was dort für ihn freigegeben ist. Die PIN aus HorizonView fragt er nicht ab.

Das Mikrofon geben Browser nur über https frei. Am Wandgerät geht es mit der Kiosk-App ab 0.3.5, sonst über ein Sprachgerät, das du in den Einstellungen auswählst. Kommt beim Zuhören nur Stille an, sagt dir das Gesprächsfenster, dass wohl kein Mikrofon angeschlossen ist.

## Durchsagen

Schalte sie unter Einstellungen → **Durchsagen** ein und lade die anderen Geräte einmal neu. Danach findest du sie in der Schnellsteuerung und in der Suche, auf Wunsch auch als Knopf in der Kopfzeile oder im Menü. Schreibe einen Satz oder tippe einen fertigen an. Er erscheint groß auf allen anderen Geräten, auf denen HorizonView gerade zu sehen ist, und wird vorgelesen. Wandgeräte mit der Kiosk-App wachen dafür auf.

Vorgelesen wird mit der Sprachausgabe von Home Assistant. Ohne eigene Auswahl nimmt HorizonView Piper, wenn es eingerichtet ist: Das läuft im eigenen Haus. Andere Stimmen, z. B. Google Translate, schicken den Text ins Internet. Gibt es keine Stimme, erscheint nur der Text.

Schicken kann sie jeder, der angemeldet ist. Bei mehreren Dashboards wählst du, wo sie erscheint. Soll ein Gerät still bleiben, schaltest du es dort unter **Anzeige und App** aus. Durchsagen werden nirgends gespeichert. Geräte, die gerade aus sind, bekommen sie nicht nachgereicht.

Erscheint nur der Text, ist oft das Gerät zu leise: Manche Lautsprecher sind bei 50 % kaum zu hören. Bei der Kiosk-App stellst du die Lautstärke unter **Wandgeräte**. Bleibt es ganz still, ist oft der falsche **Tonausgang** gewählt. Er steht an derselben Stelle: Sitzt der Lautsprecher im Monitor, nimm HDMI. Mit **Testton** hörst du sofort, ob es passt.

## Wandgeräte mit der Kiosk-App

Für Bildschirme mit Linux gibt es eine eigene App. Sie zeigt HorizonView im Vollbild, startet mit dem Gerät, lädt nach einem Ausfall von selbst neu und schaltet den Bildschirm ab. Die erste Berührung weckt ihn nur und schaltet nichts. Klingelt es und ist die Kamera beim Wandpanel eingetragen, geht er von selbst an, ebenso bei einem Alarm, einem abgelaufenen Timer oder durch den Bewegungsmelder.

**Neues Gerät einrichten:** HorizonView braucht einen eigenen Port, siehe „Mehrere Geräte“. Öffne Einstellungen → **Wandgeräte** → **App auf einem neuen Gerät einrichten** und kopiere den Befehl. Füge ihn am Gerät im Terminal ein, angemeldet als der Benutzer, unter dem die Oberfläche läuft. Er lädt den Browser-Kern Electron (etwa 120 MB) von GitHub, prüft ihn und braucht kein Passwort. Läuft das Gerät schon mit TouchKio, schalte dort den Autostart aus.

**Verbinden:** Tippe am Gerät fünfmal schnell in die linke obere Ecke und wähle **Mit HorizonView verbinden**. Gib den Code dann in HorizonView unter Einstellungen → **Wandgeräte** ein. Das kann nur ein Admin. Steht dort ein Gerät, das du nicht kennst, lehne es ab.

**Einstellen:** Danach steuerst du dort Bildschirm, Helligkeit, Nachtzeiten, Ton und Tastatur. Regler erscheinen nur für das, was das Gerät kann. Am Gerät selbst geht dasselbe im Menü der linken oberen Ecke.

**Updates:** Bringt das Add-on eine neue Fassung der App mit, steht „Update“ am Gerät. **Aktualisieren** spielt sie ein. Startet sie dreimal nicht, kommt die alte zurück und der Grund steht hier.

Alles, was zwischen Gerät und Add-on läuft, trägt ein Siegel, das niemand sonst erzeugen kann. Fremde Befehle nimmt das Gerät deshalb nicht an.

## Schutz und PIN

Am Anfang ist alles aus. Ein Admin schaltet es unter **Einstellungen → Schutz und PIN** ein.

- **Tippschutz**: HorizonView fragt nach, bevor etwas geschaltet wird. Vorgewählt sind Garage und Tore, Türschlösser und Alarmanlage. Andere Arten und einzelne Geräte wählst du dazu, Ausnahmen auch. Schließen, Absperren und Anhalten bleibt frei, außer du willst es anders.
- **PIN**: 4 bis 8 Ziffern, für Arten von Geräten oder einzelne. Nach der Eingabe gilt sie zwei Minuten weiter, die Zeit ist einstellbar. Sie kann auch vor dem Bearbeiten und vor ganzen Seiten stehen.
- **Bildschirm sperren**: nach einer Pause oder sofort mit dem Schloss in der Kopfzeile. Zum Entsperren hältst du das Schloss gedrückt oder gibst die PIN ein. Ablaufende Timer und Kamera-Fenster erscheinen weiterhin.
- **Nur auf diesen Dashboards**: z. B. nur am Wandtablet. Andere Geräte übernehmen Änderungen, sobald sie die Seite neu laden.
- **PIN vergessen**: In Home Assistant beim Add-on unter **Konfiguration** „PIN entfernen“ einschalten, speichern, neu starten und wieder ausschalten.

Der Schutz gilt für die Bedienung in HorizonView, auch für die meisten Karten aus HACS. Wer Home Assistant selbst öffnet, kann dort weiter alles schalten. Gib dem Wandtablet deshalb am besten einen eigenen Benutzer ohne Admin-Rechte.

## Wandpanel

Unter Einstellungen → Wandpanel stellst du ein, wann das Tablet zur Startseite zurückkehrt, wann es abdunkelt und welche Kamera beim Klingeln groß erscheint. Unter „Weitere Einstellungen“ wählst du einen Taster aus Home Assistant, der alle Panels neu lädt.

**Aufwecken durch** nimmt einen Bewegungsmelder. Solange er jemanden sieht, bleibt der Bildschirm hell. **Bildschirm anlassen** verhindert, dass das Tablet ihn selbst abschaltet. Das erlaubt der Browser nur über eine https-Adresse.

Unter **Kamera zeigen, wenn …** wählst du je Auslöser auch einen **Klingelton**, seine Lautstärke und wie oft er klingelt. Lässt du die Kamera weg, klingelt es nur. Im Browser geht das erst, wenn auf dem Gerät einmal getippt wurde, in der Kiosk-App immer.

### Bildschirmschoner

Trage unter **Einschalten nach** die Sekunden ein, dann erscheinen die übrigen Einstellungen. Mit **Jetzt ansehen** probierst du ihn aus, Tippen beendet ihn.

Fotos kommen von hochgeladenen Bildern, vom Mediaplayer oder aus einem **Ordner aus Home Assistant**. Unterordner zählen mit, höchstens 60 Ordner und 3000 Bilder. **Lichtpunkte statt Fotos** zeigt stattdessen Motive aus leuchtenden Punkten. Ist zusätzlich **Bildschirm abdunkeln** eingestellt, wird auch der Bildschirmschoner nach dieser Zeit dunkel.

## Als App

An seiner eigenen Adresse (Port oder eigene Domain) lässt sich HorizonView auf Handy, Tablet und PC installieren. Einstellungen → **Anzeige und App** zeigt, was am jeweiligen Gerät geht. Android und PC brauchen eine https-Adresse. Am iPhone und iPad geht es in Safari über „Teilen“ → „Zum Home-Bildschirm“. In der Seitenleiste von Home Assistant geht es nicht, weil sich die Adresse dort ändert.

## Leuchten und Sichtbarkeit

Den Leuchtrahmen einer Karte stellst du im Reiter **Aussehen** ein, auch wann er leuchtet. Im Reiter **Anzeigen wann** legst du fest, wann sie überhaupt erscheint, z. B. nur bei offenem Fenster oder nur auf dem Handy.

Eine Bedingung besteht aus einem Gerät und seinem Zustand. Die möglichen Zustände stehen zum Antippen da, mehrere zusammen heißen „oder“. Bei Messwerten wählst du z. B. **Größer als** oder **Zwischen**. Darunter steht, ob die Bedingung gerade zutrifft. Meldet ein Sensor eigene Wörter, erscheinen die der letzten Tage. Andere trägst du unter **Anderer** ein.

Darunter, bei **Zeit und Personen**, erscheint eine Karte nur zu bestimmten Tageszeiten, an bestimmten Wochentagen, wenn jemand oder niemand zuhause ist, oder nur für bestimmte Benutzer. **Das ist kein Schutz**: Die Karte ist nur ausgeblendet. Wer Home Assistant direkt öffnet, kommt trotzdem an das Gerät.

## Karten aus Home Assistant

**Karte hinzufügen → Karte aus Home Assistant** bindet jede Karte ein, die du dort nutzt, auch aus HACS. Sie bringt ihr eigenes Formular mit. Beim ersten Mal lädt sie etwas länger.

## Film- und Serienbilder

Bilder und Schriftzüge zu Filmen und Serien kommen von TMDB. Dafür brauchst du einen kostenlosen Schlüssel: Konto bei themoviedb.org anlegen, dort unter Einstellungen → API einen Schlüssel holen und in HorizonView unter Einstellungen → Sichern, Sprache und Code → Schlüssel für Bilder und Karten eintragen. Der Eintrag erscheint, wenn in der Übersicht **Alles** gewählt ist. Ein Schlüssel von Fanart.tv bringt schönere Schriftzüge, IGDB Bilder zu Spielen, MapTiler eine andere Landkarte. Schlüssel aus dem alten Horizon gelten weiter. Alle bleiben auf deinem Server. Ohne Schlüssel zeigt die Karte Medien das Bild vom Gerät oder die mitgelieferten Hintergründe.

## Eigener Code

Einstellungen → Sichern, Sprache und Code → Eigener Code nimmt CSS und JavaScript auf. Der Punkt erscheint, wenn in der Übersicht **Alles** gewählt ist. Eigene Karten meldest du so an:

```js
horizonview.registerCard({ element: 'meine-karte', name: 'Meine Karte', fields: [{ key: 'entity', type: 'entity', label: 'Gerät' }] });
```

Das Element bekommt `config`, `hass` und `states`. Außerdem gibt es `states`, `subscribe`, `subscribeTemplate`, `callService`, `openEntity`, `action`, `navigate`, `toast` und `theme`. Macht der Code die Seite kaputt, öffne sie mit `?safe=1`.

**Eigenes Design mit CSS**: **Vorlage für ein eigenes Design einfügen** legt den Anfang an. Nach **Speichern** und **Neu laden** steht es unter **Aussehen → Fertige Designs**. Was jeder Wert macht, steht im [Leitfaden](https://github.com/Darkdevil2385/HorizonView/blob/main/docs/de/design.md).

## Bilder

Bei jedem Bildfeld kannst du ein Bild **hochladen** oder ein schon hochgeladenes **auswählen**. Es liegt dann bei HorizonView und ist im Backup des Add-ons dabei. Eine Sicherungsdatei des Dashboards enthält nur die Adresse, nicht das Bild. Bilder lassen sich ohne Anmeldung abrufen, aber nur mit ihrer genauen, zufälligen Adresse.

Du kannst auch eine Adresse eingeben. Dafür legst du das Bild in den Ordner `www` deiner Home-Assistant-Konfiguration. `www/auto.png` heißt in HorizonView `/local/auto.png`.

## Daten

Dashboards liegen als JSON im Datenordner des Add-ons und sind in Home-Assistant-Backups enthalten. Symbole außerhalb der Material-Icons (z. B. `noto:snowflake`) lädt das Add-on einmal von api.iconify.design und behält sie.

Von außen kommen nur dann Daten, wenn du es nutzt: Kartenbilder von openfreemap.org oder MapTiler (Landkarte, Auto-Standort und Regenradar), Radarbilder vom Deutschen Wetterdienst und von rainviewer.com, Pollen, Luftwerte und UV von Open-Meteo.com (CC BY 4.0, Daten von Copernicus CAMS), Wetterwarnungen vom Deutschen Wetterdienst und Bilder von themoviedb.org, fanart.tv und IGDB. Eigener Code und eigene Schlüssel liegen ebenfalls im Datenordner und damit in den Backups.

TMDB, Open-Meteo und RainViewer sind ohne Vertrag nur für den privaten, nicht kommerziellen Gebrauch frei. HorizonView selbst steht unter der MIT-Lizenz. Alle Lizenzen findest du unter Einstellungen → Sichern, Sprache und Code → Über HorizonView.

Für Pollen, Luft und Warnungen fragt das Add-on selbst, nicht dein Tablet oder Handy. Es schickt nur den Standort von Home Assistant, auf fünf Hundertstel Grad gerundet, also bis zu drei Kilometer daneben. Unter **Einstellungen → Sichern, Sprache und Code → Wetterdienste** schaltest du das für das ganze Haus ab. Open-Meteo ist für private Nutzung kostenlos.

## Wenn ein Fehler auftaucht

Geht im Programm etwas schief, erscheint bei Administratoren unten rechts ein kleines Fenster. **Ansehen und melden** zeigt die Meldung. Namen, Geräte und Adressen sind entfernt, und du kannst alles ändern. **Bei GitHub melden** öffnet dort das ausgefüllte Formular. Verschickt wird nichts von selbst.

Abschalten unter **Einstellungen → Sichern, Sprache und Code → Fehlermeldungen**. Dort stehen auch die Fehler seit dem letzten Laden.

## In eine andere Sprache übersetzen

Unter **Einstellungen → Sichern, Sprache und Code → Andere Sprache übersetzen** bringst du HorizonView in jede weitere Sprache. Links steht der vorhandene Text, rechts schreibst du deinen. Gespeichert wird von selbst, und was noch fehlt, erscheint auf Englisch. Platzhalter wie `{n}` müssen erhalten bleiben, sonst steht der Text unter **Prüfen**.

**Für alle einreichen** speichert die Datei und öffnet das Formular bei GitHub. Deine eigenen Texte liegen im Datenordner des Add-ons und bleiben bei Updates erhalten.

---

# HorizonView – English manual

You can switch the language under Settings → Backup, language and code, or on the very first screen. There you can also translate HorizonView into another language.

## Getting started

1. Start the add-on and turn on **Show in sidebar**.
2. Open HorizonView and choose how to begin:
   - **Build from my home** guides you through rooms, pages and colours in four steps. Everything is already selected, just press “Next”.
   - **Import old Horizon** (only if an old file exists) reads a previous `dashboard….yaml`. The old Horizon stays unchanged.
   - **Just have a look** shows an example with made-up devices.
   - **Start empty** opens a blank page.

Rooms work best when your devices are assigned to an area in Home Assistant.

## Editing

The pencil at the top right starts editing. Only Home Assistant admins see it.

- **Add card**: search for a device (e.g. “floor lamp”) or choose a kind of card.
- **Tap a card**: its settings open on the right, in four tabs: **Content**, **Appearance**, **Visibility** and **More**. A dot on a tab means something is set there. Under **More** you copy, move or delete the card and choose **Simple** or **Everything**. “Simple” shows only the essentials, the rest is under “More settings”. The choice applies to all dashboards.
- **Preview**: on a phone or small tablet the card is shown at the top of the panel, with every change at once. The eye turns it on and off, on a computer too. This applies to this device only.
- **Reset one value**: the curved arrow next to a name means you changed something there. A tap resets only that value.
- **Search within a card**: if a card has many settings, there is a search field above them.
- **Tap the header, menu or background**: opens the matching setting right away. In the header, the temperature for example leads to its own field. For the background, tap a free spot or **Background** at the top. If a card is open, the first tap only closes it. On a phone, **Change the menu** is under **Pages**.
- **Arrow cross**: move the card, also into other columns.
- **New row**: a layout with 1 to 4 columns. You set the width above each column.
- **Free layout** (at the top while editing): cards no longer sit in rows. Drag a card to move it, drag the dot at the bottom right to resize it. Other cards make room. With **Snap**, edges jump to nearby neighbours; the Alt key reverses this for one move. Arrow keys move the selected card by one pixel, with Shift they resize it. **Close gaps** pushes everything together and fills the full width again. **In rows** takes you back. On a phone, cards are stacked.
- **Split into single cards**: with the free layout, this is under **More** for a card with several buttons. You can undo it there too.
- **Pages**: create, rename, sort or hide pages.
- **Help**: the question mark at the top of the panel opens short help texts with a search.
- **Done** saves. **Discard** restores the last saved version.

**Finding a setting**: the settings start with an overview that also shows what is currently set. At the top you search for a word, e.g. “font” or “dark”. A result takes you right to the spot, which lights up briefly. The coloured label tells you what a setting applies to: this dashboard, this device only or all dashboards.

You find older versions under Settings → **Backup, language and code**. The last 15 are kept.

## Card windows

Many cards open a window with more values and settings when you tap them: weather, energy, calendar, AdGuard. Climate, car, robot vacuum, lists and blinds have a small button on the card for this, lights use the name of the group.

The energy window shows values HorizonView finds on your devices, e.g. battery temperature, wall box and electricity costs. If something is missing, add it in the card settings under **Values in the window**.

**Side by side** sets how many entries stand in one row, e.g. for waste, lists and people. With 2, four bins become 2 × 2.

Windows open in the centre. Settings → Header and menu → **Windows open** can move them to the right edge.

## Menu and space

- Settings → Header and menu → **Menu position**: left, right, top or bottom. **Menu shape** offers eight ready-made shapes, and each works in every position. Below that you change every detail: **Menu type**, names, size, alignment and how the open page is marked. The shape applies to the whole dashboard, and each dashboard can have a different one.
- **Sub-items**: pencil → **Pages** → **New group**. In the group, tap the pages that belong to it. Or open a page and choose another page under **Appears in the menu under**. There is one level. If you dissolve a group, its pages stay.
- **Sub-items open** unfolded in the menu or as a window next to it. “Automatic” unfolds them in a side menu with text and uses the window otherwise. **A group opens its first page right away** saves you a tap.
- **Behind a button** hides the menu completely, and a button next to the header brings it up. With the menu at the bottom, the button sits at the bottom edge, where a narrow strip stays free.
- **More buttons in the menu** and **Your own menu entries** add e.g. the time, search, a device or a web page.
- **Menu on phones**: bar at the bottom, icons only or behind a button.
- **Swiping** changes the page on a phone. **Swiping changes the page** in the same place turns this on everywhere or off completely.
- Pencil → **Fill the screen**: cards extend to the edge if there is free space on the right or at the bottom. With the free layout this is on from the start.
- With the free layout, the less space a card has, the more compact its content becomes. What no longer fits is still in the card's window.
- **Each entry as its own card** shows, for example, every person separately. With the free layout, **Split into single cards** separates them completely. The settings of one of the cards let you merge them again.

## Notes on single cards

- **Calendar**: view **Week**, with Mon – Fri, Mon – Sun or automatic depending on space.
- **Devices of other brands**: for cars, appliances, 3D printers, wallboxes, heating systems, gardens, networks and ad blockers, the card settings start with **Choose a device and find its sensors**. HorizonView recognises sensors by what they are, not by their name, so your device may be renamed or run in another language. Choose whatever is missing below.
- **Remote**: the **Media** card finds it by itself for Android TV, Fire TV (ADB), Apple TV, Samsung, LG, Sony, Philips, Panasonic, Roku, Vizio, Kodi and Sky Q. Not every model knows every button. **Buttons in the window** keeps channels, colour buttons or numbers visible. Under **More settings** of the device you choose another remote and add **Own buttons**. For Harmony and Broadlink choose the remote there and enter your learned commands.
- **Sound on Sonos and others**: bass, treble, night mode and grouping appear in the window of the **Media** card if Home Assistant offers them for the speaker. **Sound and group in the window** turns this off.
- **Report a device**: if your device is not recognised correctly, **Report a device** creates a file for the developer. You find it in the help under **My device is not recognised** and as **Device not recognised correctly?** when choosing a device. The file contains brand, model and the kind of sensors, but no readings, names, rooms, addresses or serial numbers. Words HorizonView does not know are left out until you tap them. **Open report page** leads to the form on GitHub, drop the file in there. The report is public, so have a quick look at the file first. HorizonView never sends anything by itself.
- **Energy from Home Assistant**: if you set up the energy dashboard there, **Take over from the energy dashboard** brings solar, grid, battery, devices and prices into the card. New energy cards do this by themselves. Today's values come from the meters and are up to five minutes old.
- **Appliance without smart home**: a plug that measures power is enough. Choose its power sensor under **Status** and set **Counts as running from** to a suitable number of watts. There is no time left in this case.
- **Rooms of the robot vacuum**: Dreame, Roborock, Xiaomi, Ecovacs, Eufy and Shark usually report them. For other brands they appear once you have assigned the areas to the vacuum in Home Assistant, if the vacuum supports it.
- **Wear of the robot vacuum**: if your vacuum reports hours instead of percent, the card converts them for Roborock, Xiaomi and Eufy using the usual lifetime. For others it shows the hours. Under **Lifetime of the parts** you set how long a new part lasts. If a value is missing altogether, its sensor is often just disabled in Home Assistant.
- **AdGuard and Pi-hole**: view **Bar**, **Ring**, **History** or **Tiles**. In the history you choose the lines, their colours, the scale and the period.
- **History**: **Display** offers line, area or bars. Meters such as kWh show the consumption per hour, day or month as bars. **Switch on the card** adds buttons for different periods. More than a week comes from the long-term statistics in Home Assistant. Sensors without statistics only show the last few days.
- **Gauge**: arc, half circle, bar or just the number. **Colour levels** set which colour applies from which value. **More sensors** appear in the same card.
- **Weather**: **Background follows the weather** shows a sky that matches the weather and time of day. Below it you choose the values, they appear in the order you tap them. On weak tablets the still picture runs more smoothly. With effects set to “Reduced” it never moves.
- **Weather, free layout**: pick a template under **Layout**, then drag every part into place on the picture of the card. Pull the corner or use the slider to make it larger. **Add part** brings more values, texts, your own sensors and divider lines. **Alignment** decides which side stays put when the text gets longer.
- **Pollen, air and warnings**: available as parts of the weather card or, with the fixed layout, under **Also show**. Pollen covers alder, birch, grasses, mugwort and ragweed, in Europe only. The levels follow the MeteoSwiss classes for the daily mean. Air quality is the European index, below 20 is good. Warnings come from the German Weather Service, for Germany only. Everything applies to your area, not to your house. Warnings can appear up to 20 minutes late and are missing when the internet is down: do not rely on them alone.
- **Climate**: for a **Quick preset**, set the air conditioner the way you need it and press **Remember current settings** in the card settings.
- **Room**: view **Tile**, **Photo** or **Device list**. **Quick buttons** are devices and scenes you switch directly on the card.
- **Blinds**: **Fixed positions** are buttons such as 30 % or 50 %. Each blind has its own appearance (blind, curtain, gate), window contact and **Ask before opening**. The question only applies on this card.
- **People**: view **List**, **Large pictures**, **Pictures only** or **Map**. The card finds the battery level itself if the phone uses the Home Assistant app.
- **To-do list**: under **Quick add**, enter what you often need, separated by commas. If an entry is already on the list as completed, it is reopened.
- **Alarm system**: add **Windows and doors** to see what is still open. With **Keypad** set to “Only when switching”, the card stays small.
- **Logbook**: view **List**, **Timeline** or **Only the latest per device**.
- **Scenes**: with **Only show from** and **until**, a button appears only at its time.
- **Robot vacuum**, view **Modern**: tap the rooms on the map, then start. If your vacuum does not report where the rooms are, they appear as buttons below. Rooms, settings, values and buttons appear in the order you tap them. If the vacuum is briefly unavailable, the card shows its last state. A command then waits up to three minutes, and the dashboard has to stay open for that.
- **Electricity price**: under **Best time for …** you enter how long a device runs and when it should be finished. The card switches nothing, it only shows the best time.
- **Room air**: the rooms come from the areas in Home Assistant, assign sensors and window contacts to a room there. If the search does not fit, put the rooms together yourself under **More settings**. The airing advice needs temperature and humidity from outside, from the weather service or a sensor of your own. The humidity at the outer wall is an estimate and does not replace a measurement.
- **Consumption**: the card needs meters that keep counting up and for which Home Assistant keeps long-term statistics. Last year appears once a year has been recorded. For gas in m³ it uses the kWh per m³ from your bill. Costs are a guide with a fixed price.
- **Energy**, view **Modern**: the ring is divided by where the electricity comes from. You set colours, movement and values in the card.
- **Cost and savings** (energy): HorizonView usually finds the price and daily values itself, otherwise you enter them in the card. Saved is whatever did not come from the grid, calculated with the price of the day. The base fee and purchase costs are not included.
- **Light dots**: pictures, texts, icons or the time made of glowing dots. Under **What should be shown?** you choose one section, only that is shown. **In turn** plays several one after another. Available as a card of its own, in the media card under **Animation** and in the screensaver. For your own pictures, **Cut out subject** removes the background. Tap your subject there or use **Find it for me**. Both load a program from jsDelivr and Google over the internet for this, your picture is not uploaded. **Remove background** and the brush work without the internet. With effects set to “Reduced” the finished picture stands still.
- **Lighting**: view **Dials** shows brightness and a colour wheel per group, **List** shows all lights below each other.

## Find and switch quickly

- **Search**: magnifier at the top right, on a computer also Ctrl+K or `/`. It finds devices, rooms, pages, scenes and settings and understands e.g. “open windows” or “light kitchen”.
- **Quick controls**: lightning bolt at the top right, or pull down from the top edge on phones and tablets. **Customize** picks the switches for everyone or only for you.
- **Quick timer**: stopwatch at the top right. Tapping a time starts it right away, and while one is running the button shows the time left. It runs on all devices at once. Hide it or set your own times, sound and phone notification: Settings → **Header and menu**. If a device should stay silent, turn off the ringing there in the timer window.
- **Header**: Settings → **Header and menu**. Weather, people, open windows, devices that are on, power, battery, alarm, your own values and clock, in your order.

## Scenes and routines

Settings → **Quick controls and routines**. A scene sets several devices at once, a routine does it by itself: by time, sun, device or when someone arrives or leaves. Ready-made suggestions are already filled in with your devices.

Both are stored in Home Assistant and run without an open dashboard. Only admins can create and change them. Unlocking locks, opening gates and turning off the alarm are deliberately not possible here.

## New cards

- **Floor plan**: your home from above or tilted with walls. It starts from your areas in Home Assistant, **Edit floor plan** opens the drawing area: drag out rooms, tap walls to place windows and doors, drag devices into place. Moving a wall takes the neighbouring rooms along, tapping a corner offers **Cut out corner** for L-shaped rooms, and an uploaded image can serve as a template. Tap a device to switch it, tap a room to see everything in it, long-press a room to switch its light. Rooms can be colored by temperature or humidity.
- **Power distribution**: bands show where the power comes from and which devices and rooms it goes to, right now or for a day, month or year. “Not metered” is what no device on the card measures.
- **Cost per device**: a ranking or ring for day, week, month and year. With a price sensor each hour counts with its own price; the year uses the daily average. Tap a device to see its history and what it always draws.
- For both, **Find devices** in the settings lists everything that meters power. If a device is behind a plug that is also on the card, set **Is behind**, otherwise it counts twice.
- **Meal plan**: tap a day and enter the dish. Earlier dishes are offered to tap, and the ingredients go on your shopping list.
- **Chores for kids**: each child ticks off chores and can collect points for rewards. Chores can take turns or go to whoever comes first. Giving and redeeming points can be limited to administrators.
- **Timetable**: today's or the next school day, or the whole week, with things to bring, alternating weeks and days off from a calendar.
- **Morning checklist**: steps to tick off, with the time left until you leave. It starts over every day.
- Meals, ticks and points are the same on every device. Every signed-in user can change them. Points belong to the child's name, so renaming a child starts its score over.
- **Weekly plan**: draw times for heating, lights, plugs, switches and fans as bars across the week. Tap or drag on a free spot to add a time, drag a bar or its edge to change it, copy a day to others or the whole plan to other devices. Heating is lowered or turned off in between. Each plan is an automation in Home Assistant and also runs without an open dashboard; only an administrator can create it. Manual changes last until the next time in the plan.
- **Sun and moon**: path of the sun, sunrise and sunset, day length, golden hour and moon phase. Calculated on your device from the location set in Home Assistant.
- **Foldable sections**: give a row a heading while editing and choose next to it whether it can be folded and how it starts. Each device remembers what is open.
- **Timer**: kitchen timers that run on all devices at once, with quick picks, own durations, sound and an optional phone notification. The browser only allows sound once the device has been tapped. Timers you ask a Home Assistant voice device for show up by themselves and can be paused, extended and stopped. The voice device does the ringing. To turn this off: **Show spoken timers**, in the card under the further settings and separately for the quick timer under **Header and menu**.
- **Countdown and birthdays**: your own days, holidays and calendar events. For a birthday enter the date of birth to see the age.
- **Pinboard**: notes for everyone, the same on every device. Every signed-in user can read, change and delete them.
- **Guest Wi-Fi**: a QR code to scan, made in the browser. The password is stored in the dashboard and its backup, so use the guest Wi-Fi only.
- **Time bars**: shows when a device was on, open or at home. One bar per device or per day, with the duration or count on the right. Readings such as watts count from the value you set under **Counts as on from**. Tap a bar for the exact times.
- **Gauge**: **Nested rings** shows several sensors at once, the first one is on the outside.
- **Style**: frosted glass, flat, outline or raised, for all cards in the settings or for a single card under its appearance.
- **Card stack**: several cards in one place. Swipe sideways or switch with dots, tabs or arrows. While editing you add new cards or put existing ones from the same page inside. **More** → **Take out of the stack** gets a card back out. If you like, the stack moves on by itself or returns to the first card after a while. It skips hidden cards. The appearance of the stack applies to all cards inside.
- **Clock**: **Digital**, **With hands**, as a **Flip clock** or **In words** (“It is half past seven”). Below it you can show the date, calendar week, weather, sun times and the next alarm. The alarm comes from the Home Assistant app on your phone, where the “Next alarm” sensor must be on. **More times** shows other cities.
- **Device** and **Buttons** have a **Shape**: **Tile**, **Slider button**, **Pill**, **Slider pill** or **Large value**. With a slider you swipe across the whole surface to dim a light, move a shutter or set volume, fan or number. Tapping switches, holding shows the details. Pills have their own keys for climate, shutters and music. Garage doors and gates have no slider on purpose. In **Buttons** each button can get its own shape under **More settings**.
- **Curve in the background** puts the history of a sensor behind its value, filled or as a line. You choose the time range.
- **Status bar**: small chips such as “3 on” or “2 open” anywhere on the page. Tapping shows which devices are meant. Under **Your own values** you add sensors, scenes or pages, if you like only while they are on.
- **House view**: rooms, lights, shutters and windows come from the areas in Home Assistant. With **Your own picture** you place them on a photo or floor plan.
- **Wallbox**: start and stop charging, current and charging modes. Solar charging is controlled by the wallbox (or evcc, openWB); HorizonView only switches the mode.
- **Heating system**: for boilers and heat pumps. If Home Assistant splits the system into several devices, the card gathers everything. For single radiators use the “Climate” card.
- **Robot mower**: the garden card finds faults, next start and blades by itself. “Replace blades after” sets the reminder if your mower has no limit of its own.
- **Cameras**: doorbell, people, packages and battery are found on the camera's device. Ring and Nest only report a short event; you choose how long it stays visible.
- **Live view**: tapping shows the camera live, with sound and full screen. HorizonView uses WebRTC (almost no delay) and otherwise Home Assistant's stream (a few seconds behind, marked “slight delay”). Tap that mark to see the reason. Often the camera sends H.265, which Firefox cannot show over WebRTC, while Chrome and Edge usually can; switching the camera to H.264 helps. For the card, “Live picture on the card” offers still pictures, live on detection or always live. Always live drains battery cameras. Away from home, WebRTC needs a direct connection to Home Assistant, such as a VPN; otherwise the stream is used.
- **Important now**, **3D printer**, **Garden**, **Server and network** and **Maintenance** find most devices by themselves.
- **Multi-room music**: tap the room whose music should play and add others with the chain. This only works between speakers of the same system.
- **Rain radar**: German Weather Service with forecast in Germany, RainViewer elsewhere (past hour only). RainViewer also steps in while the weather service is slow.

## Appearance

- **Ready-made designs**: at the top of **Appearance** in the settings. Besides the standard there are Aurora, Ocean, Forest, Lavender, Afterglow and Graphite, each in light and dark. One tap changes colours, background and font, **Undo** brings the old look back.
- **Share a design**: **Save design as file** and **Load design**. Card templates are included, your own pictures and custom CSS are not.
- **One card**: pencil → tap the card → **Appearance**. Colour, opacity, font, border, corners, content size and a background image. **Reset look** undoes everything. Cards with their own picture, e.g. media, keep it.
- **Templates**: at the top of the **Appearance** tab. **Colour templates** only change the colours. **Save as template** remembers the whole look, and the template is then available in every dashboard.
- **Apply to other cards**: also in the **Appearance** tab, at the very bottom. Tap cards or choose **This page**, **Same kind** or **All cards**. **Undo** reverts it in one step.
- **To another dashboard**: while editing a card, under **More** → **Copy to another page**. In another dashboard the copy is saved immediately. A device that has it open shows the copy after reloading.
- **All cards**: Settings → Appearance → **All cards**. What you set on a single card takes priority.
- **Background and font**: also under Appearance, per dashboard. “Always dark” suits a dark background.
- **Custom CSS** of a card applies only to that card. If something goes wrong, open the address with `?safe=1` at the end.
- **Transfer to other dashboards**: while editing, the button is under **More** for every card, under **Pages** for every page and in the settings under **Dashboards and users**. For a card you choose which cards in the other dashboards should be the same afterwards. Their place and size stay. **Appearance only** also leaves devices and names alone. Light dots have a button of their own. It is saved at once, **Take back** undoes it while the window is open. Later, **Earlier versions** in the settings of the other dashboard help.

## Several devices

Under Settings → **Dashboards and users** you can create one for the wall tablet, for example. **New dashboard from my home** guides you just like the first start. Every device remembers its choice. With `?dashboard=name` in the address it always opens a certain one.

Below that, at **Who sees which dashboard?**, you give a user a fixed dashboard. They then only get this one, even with a different address. With **May choose another one** it is only their start dashboard. Anyone set to **Chooses freely** who is not an admin picks one at the top right. Admins can always switch. The section appears once there are two dashboards. It does not change which devices a user may control in Home Assistant.

For tablets without the sidebar, enter a port under Configuration → Network and open `http://YOUR-HA:PORT`. Sign in there once with your Home Assistant account. Without signing in, HorizonView does not hand out any dashboards there.

If a device was renamed or replaced, it is listed right at the top of the settings under **Missing devices**. You can replace it everywhere at once.

If everything is too large or too small, change it under Settings → **Size and screen**. Every dashboard has its own size.

If you set up a dashboard on the PC and it looks stretched on the wall monitor, choose Settings → Size and screen → **On other screens** → **Fit automatically**. HorizonView then measures the area of the device and fills it completely. The cards make up for a different aspect ratio by becoming at most a third wider or taller. If they should keep their exact shape, use **Zoom, show the whole page**. All cards then keep their shape and place, the whole picture just becomes larger or smaller. If the other screen has a different aspect ratio, some space stays free at the edge. **Zoom, fill the width** always uses the full width, but you may have to scroll down. Under **Designed for**, it is best to select the wall monitor. It is listed once HorizonView has run on it, otherwise enter its size. You then see exactly its picture while editing. If a page is longer than the screen, “Fit automatically” and “show the whole page” shrink it down to half its size at most, only then does it scroll. **Cards without scrollbars** shows lists smaller instead of scrolling them. With zoom this is on, but you can change it per dashboard. On a phone, cards are still stacked.

If it feels slow on an older tablet, Settings → Size and screen → Effects → Reduced helps.

## Schedules

Tap a light or socket, then **New schedule**. HorizonView creates an automation in Home Assistant whose name starts with “Zeitplan”. It also works when no dashboard is open.

## Cheap charging

Tap the wallbox card, then **Cheap charging** → **Set up**. There are three ways:

- **Price limit**: charges as long as power costs no more than your limit. The price comes from Tibber or a sensor in Home Assistant.
- **Cheapest hours**: how long to charge and when the car has to be ready, HorizonView finds the hours. This needs the prices of the coming hours, so Tibber or a sensor with a price list such as Nordpool. If the known prices do not reach far enough yet, the plan waits for the new ones, and starts in time if none arrive. **Allow breaks** also uses separate hours.
- **Fixed time**: from and until, also past midnight and only on certain days.

The add-on checks every 30 seconds and switches by itself, even when no dashboard is open. Only an admin can set it up.

- **Start charging** and **Stop charging** take priority until you unplug, one day at most. **Back to the plan** undoes that.
- If you turn the plan off or delete it, the wallbox may charge again.
- If the wallbox is set to solar charging, it also decides for itself. Fast charging usually suits the plan. If your wallbox can only be controlled by its charging mode, for example with evcc, choose one mode for charging and one for the rest of the time.
- Do not combine it with a routine, a schedule or the automatic charging of your provider, otherwise both will switch.

## Shutter times

Tap the **clock** on the shutter card or open the window of a shutter, then **Set times**. Shutters follow a time or the sun, with **Not before** and **At the latest** as limits and their own weekend times. With a window contact, closing waits up to eight hours for an open window. HorizonView creates one automation per shutter in Home Assistant, its name starts with “Rollo-Zeiten”. Only administrators can create them; garage doors, gates and doors are excluded.

If you use the integration “Horizon Shutters”, its times stay as they are until you choose **Take over times in HorizonView**.

## Backup

Settings → Backup, language and code → **Save as file** downloads the dashboard. Under Dashboards and users → **Import** you read the file again, it is added as a new dashboard.

As YAML: Dashboards and users → **View and save as YAML** opens every dashboard as text in a large window. You can copy it, change and save any dashboard without switching to it, read a file and save one or all on your computer. Errors appear while you type, with line and explanation, and **Correct** fixes them where possible. Check it before you pass it on, it also contains passwords you have entered, such as the guest Wi-Fi.

## Hints

HorizonView recognises on its own what matters right now. You find it under the bell at the top right, together with the notifications from Home Assistant.

- **What is reported**: smoke, gas, water and alarm, open gates and doors, open windows while the same room is heated or while it rains, finished washing machine and others, waste collection, low batteries and problems. On request also bad room air, unlocked locks, updates and severe weather in Germany.
- **Button**: where it fits you can deal with it right away, for example “Close” for the garage door. HorizonView asks first.
- **Tick**: done. This applies on all devices until it happens again. Other devices notice within five minutes.
- **Cameras** can report when a camera detects a person, a package, a vehicle, an animal or motion, or when someone rings. **View** opens the live picture. Turn it on under Settings → **Hints** → **Cameras**, where you also choose what and which cameras are reported.
- **Notifications from Home Assistant** such as a failed sign-in are explained in plain words. If the log has more on it, tapping the notification opens the log at the matching entry. You can also find the log through the search. Only administrators can see it.
- **Stop reporting**: tap the hint, then the crossed-out bell next to the device.
- **Settings → Hints**: every kind on or off, with your own times. Under **Own hints** you decide for which device and state which text and button appear.
- **Card “Hints”**: for the start page. With **Hide the card** it only appears when there is something.
- HorizonView shows hints only in the dashboard. It sends nothing to your phone and does not replace a smoke or burglar alarm.

## Talk to your home

Under Settings → **Voice assistant** you turn on a trail of light that flies over the dashboard. Tap the button in the corner and it turns into a cat sitting on the chat window, and you write or talk to the voice assistant of your Home Assistant. It only switches what is exposed to it there. It does not ask for the HorizonView PIN.

Browsers only allow the microphone over https. On a wall device it works with the kiosk app from 0.3.5, otherwise with a voice device you choose in the settings. If only silence arrives while listening, the chat window tells you that there is probably no microphone connected.

## Announcements

Turn them on under Settings → **Announcements** and reload the other devices once. After that you find them in the quick controls and in the search, and if you like as a button in the header or the menu. Write a sentence or tap a ready-made one. It appears large on all other devices where HorizonView is currently visible and is read aloud. Wall devices with the kiosk app wake up for it.

The text-to-speech of Home Assistant reads it aloud. Without a choice of your own, HorizonView uses Piper if it is set up, because it runs in your own home. Other voices, such as Google Translate, send the text to the internet. If there is no voice, only the text appears.

Anyone signed in can send them. With several dashboards you choose where it appears. If a device should stay silent, turn it off there under **Display and app**. Announcements are not stored anywhere. Devices that are off do not get them later.

If only the text appears, the device is often too quiet: some speakers can hardly be heard at 50 %. With the kiosk app you set the volume under **Wall devices**. If there is no sound at all, the wrong **sound output** is often selected. You find it in the same place: if the speaker is in the monitor, choose HDMI. **Test sound** tells you right away whether it fits.

## Wall devices with the kiosk app

There is a separate app for screens running Linux. It shows HorizonView in full screen, starts with the device, reloads by itself after an outage and turns the screen off. The first tap only wakes it and switches nothing. If someone rings and the camera is set up at the wall panel, it turns on by itself, and also for an alarm, a finished timer or through the motion sensor.

**Set up a new device:** HorizonView needs its own port, see “Several devices”. Open Settings → **Wall devices** → **Set up the app on a new device** and copy the command. Paste it into the terminal on the device, signed in as the user who runs the desktop. It downloads the browser core Electron (about 120 MB) from GitHub, verifies it and needs no password. If the device already runs TouchKio, turn off its autostart.

**Connect:** On the device, tap the top left corner five times quickly and choose **Connect to HorizonView**. Then enter the code in HorizonView under Settings → **Wall devices**. Only an admin can do this. If a device is listed that you do not know, decline it.

**Adjust:** After that you control screen, brightness, night times, sound and keyboard there. Controls only appear for what the device can do. On the device itself, the menu in the top left corner offers the same.

**Updates:** If the add-on brings a new version of the app, the device shows “Update”. **Update** installs it. If it fails to start three times, the old one returns and the reason is shown here.

Everything between device and add-on carries a seal nobody else can create. The device therefore does not accept foreign commands.

## Protection and PIN

Everything is off at first. An admin turns it on under **Settings → Protection and PIN**.

- **Tap protection**: HorizonView asks before anything is switched. Garage and gates, door locks and the alarm are preselected. Add other kinds or single devices, and exceptions too. Closing, locking and stopping stay free unless you want otherwise.
- **PIN**: 4 to 8 digits, for kinds of devices or single ones. After entering it, it stays valid for two minutes, which you can change. It can also guard editing and whole pages.
- **Lock the screen**: after a while or right away with the padlock in the header. Hold the padlock to unlock, or enter the PIN. Timers that run out and camera windows still show up.
- **Only on these dashboards**: e.g. only on the wall tablet. Other devices pick up changes as soon as they reload the page.
- **Forgot the PIN**: in Home Assistant, open the add-on's **Configuration**, turn on “Remove PIN”, save, restart and turn it off again.

This protects the controls in HorizonView, including most cards from HACS. Anyone opening Home Assistant itself can still switch everything there. So it is best to give the wall tablet its own user without admin rights.

## Wall panel

Settings → Wall panel sets when the tablet returns to the start page, when it dims and which camera opens large when the doorbell rings. Under “More settings” you choose a button from Home Assistant that reloads all panels.

**Wake by** takes a motion sensor. As long as it sees someone, the screen stays bright. **Keep screen on** stops the tablet from switching it off. The browser only allows this over an https address.

At **Show camera when …** you can also choose a **ringtone** for each trigger, its volume and how often it rings. If you leave out the camera, it only rings. In a browser this only works after the device has been tapped once, in the kiosk app always.

### Screensaver

Enter the seconds under **Start after**, then the other settings appear. **View now** lets you try it, a tap ends it.

Photos come from uploaded images, from the media player or from a **Folder from Home Assistant**. Subfolders are included, up to 60 folders and 3000 images. **Light dots instead of photos** shows motifs made of glowing dots instead. If the screen is also set to dim, the screensaver dims after that time too.

## As an app

At its own address (port or own domain) HorizonView can be installed on phones, tablets and PCs. Settings → **Display and app** shows what is possible on each device. Android and PC need an https address. On iPhone and iPad, use Safari: “Share” → “Add to Home Screen”. It does not work in the Home Assistant sidebar, because the address changes there.

## Glow and visibility

You set the glowing frame of a card in the **Appearance** tab, including when it glows. In the **Visibility** tab you set when it appears at all, e.g. only when a window is open or only on a phone.

A condition consists of a device and its state. The possible states are there to tap, several together mean “or”. For measured values you choose, for example, **Greater than** or **Between**. Below, you see whether the condition is currently met. If a sensor reports its own words, those of the last few days appear. Enter others under **Other**.

Below that, at **Time and people**, a card appears only at certain times or weekdays, when someone or nobody is home, or only for certain users. **This is not protection**: the card is only hidden. Anyone who opens Home Assistant directly can still reach the device.

## Cards from Home Assistant

**Add card → Card from Home Assistant** embeds any card you use there, including those from HACS. It brings its own form. The first time takes a little longer to load.

## Film and series pictures

Pictures and logos for films and series come from TMDB. You need a free key: create an account at themoviedb.org, get a key there under Settings → API and enter it in HorizonView under Settings → Backup, language and code → Keys for pictures and maps. It appears when **Everything** is selected in the overview. A key from Fanart.tv adds nicer logos, IGDB pictures for games, MapTiler a different map. Keys from the old Horizon stay valid. All of them stay on your server. Without a key the media card shows the picture from the device or the included backgrounds.

## Custom code

Settings → Backup, language and code → Custom code accepts CSS and JavaScript. It appears when **Everything** is selected in the overview. You register your own cards like this:

```js
horizonview.registerCard({ element: 'my-card', name: 'My card', fields: [{ key: 'entity', type: 'entity', label: 'Device' }] });
```

The element receives `config`, `hass` and `states`. There are also `states`, `subscribe`, `subscribeTemplate`, `callService`, `openEntity`, `action`, `navigate`, `toast` and `theme`. If the code breaks the page, open it with `?safe=1`.

**Your own design with CSS**: **Insert a template for your own design** gives you a start. After **Save** and **Reload** it is listed under **Appearance → Ready-made designs**. The [guide](https://github.com/Darkdevil2385/HorizonView/blob/main/docs/en/design.md) explains every value.

## Images

In every image field you can **upload** an image or **choose** one already uploaded. It is then stored with HorizonView and included in the add-on backup. A dashboard file only contains the address, not the image. Images can be opened without signing in, but only with their exact, random address.

You can also enter an address. To do so, put the image into the `www` folder of your Home Assistant configuration. `www/car.png` becomes `/local/car.png` in HorizonView.

## Data

Dashboards are stored as JSON in the add-on's data folder and are included in Home Assistant backups. Icons outside the Material icons (e.g. `noto:snowflake`) are loaded once from api.iconify.design and kept.

Data only comes from outside if you use it: map images from openfreemap.org or MapTiler (map, car location and rain radar), radar images from the German Weather Service and rainviewer.com, pollen, air values and UV from Open-Meteo.com (CC BY 4.0, data by Copernicus CAMS), weather warnings from the German Weather Service and pictures from themoviedb.org, fanart.tv and IGDB. Custom code and your own keys are also in the data folder and therefore in the backups.

For pollen, air and warnings the add-on asks, not your tablet or phone. It only sends the location of Home Assistant, rounded to five hundredths of a degree, so up to three kilometres off. Switch it off for the whole house under **Settings → Backup, language and code → Weather services**. Open-Meteo is free for private use.

## Floor plan and room planner

The card **Floor plan and room planner** shows your home from above or at an angle. Start with your rooms from Home Assistant, your own picture or an empty area. **Edit floor plan** opens the drawing area:

- **Room**, **Windows**, **Door**: draw rooms as rectangles and place windows and doors on a wall.
- **Devices**: all devices and sensors from Home Assistant, with search and a filter by type. Tap one or drag it onto the plan, even outside a room. **Show** decides whether you see icon, name, value or picture.
- **Elements**: furniture, texts, buttons, values, areas and your own pictures. Move, resize and rotate them, link them to a device or lock them in place.
- **Picture**: upload a floor plan, photo or drawing. Without rooms, the picture itself is the plan.

## If an error appears

If something goes wrong in the program, administrators see a small window at the bottom right. **View and report** shows the report. Names, devices and addresses have been removed, and you can change everything. **Report on GitHub** opens the form there, already filled in. Nothing is sent automatically. You can turn the window off under **Settings → Backup, language and code → Error messages**.

## Translating into another language

**Settings → Backup, language and code → Translate another language** brings HorizonView into any other language. The existing text is on the left, and you write yours on the right. Everything is saved automatically, and anything missing appears in English. Keep placeholders such as `{n}`, otherwise the text is listed under **Check**.

**Submit for everyone** saves the file and opens the form on GitHub. Your own texts are kept in the add-on's data folder and survive updates.
