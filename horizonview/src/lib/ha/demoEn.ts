import { locale } from '$lib/i18n';

/** Namen der Vorschau auf Englisch. Ganze Wörter, längere zuerst; Kennungen sind klein geschrieben und bleiben unberührt. */
const EN: Record<string, string> = {
	// Räume und Orte
	Wohnzimmer: 'Living room', Küche: 'Kitchen', Schlafzimmer: 'Bedroom', Balkon: 'Balcony', Bad: 'Bathroom', Flur: 'Hallway', Büro: 'Office', Terrasse: 'Terrace', Garten: 'Garden', Draußen: 'Outside', Einfahrt: 'Driveway', Keller: 'Basement',
	Erdgeschoss: 'Ground floor', Obergeschoss: 'Upper floor', Zuhause: 'Home', Haus: 'House', Räume: 'Rooms', Raumkarte: 'Room map', 'Aktueller Raum': 'Current room',
	// Geräte
	Deckenlampe: 'Ceiling light', Stehlampe: 'Floor lamp', Küchenlicht: 'Kitchen light', Nachttisch: 'Bedside lamp', Kaffeemaschine: 'Coffee machine', 'Balkon-Steckdose': 'Balcony plug', 'Steckdose Balkon': 'Balcony plug',
	'Rollo Wohnzimmer': 'Living room shutter', 'Rollo Küche': 'Kitchen shutter', Haustür: 'Front door', Garagentor: 'Garage door', 'Fenster Bad': 'Bathroom window', 'Fenster Wohnzimmer': 'Living room window', 'Rauchmelder Flur': 'Hallway smoke detector', Fernseher: 'TV', Waschmaschine: 'Washing machine', Trockner: 'Dryer', Kühlschrank: 'Fridge', Spülmaschine: 'Dishwasher', Wärmepumpe: 'Heat pump',
	Wechselrichter: 'Inverter', Hausakku: 'Home battery', Auto: 'Car', 'E-Auto': 'Electric car', '3D-Drucker': '3D printer', Bürodrucker: 'Office printer', Rasenmäher: 'Lawn mower', Ladestation: 'Charger', Heizung: 'Heating', Warmwasser: 'Hot water', Fernbedienung: 'Remote control', Klingel: 'Doorbell', Wandtablet: 'Wall tablet', Eieruhr: 'Egg timer', Sprachgerät: 'Voice device', Kartoffeln: 'Potatoes',
	'Handy Sam': "Sam's phone", 'Handy Sam Akku': "Sam's phone battery", Aquarium: 'Aquarium', Sonne: 'Sun', Beispiel: 'Example', Elektro: 'Electric',
	// Messwerte
	Temperatur: 'temperature', Außentemperatur: 'Outdoor temperature', Feuchte: 'humidity', Bodenfeuchte: 'soil moisture', Feinstaub: 'particulates', Wasserzähler: 'Water meter', Gaszähler: 'Gas meter', Batterie: 'battery', Bewegung: 'motion', Leistung: 'power', Energie: 'energy', Akku: 'Battery', 'Akku-Stand': 'Battery level', Reichweite: 'Range', Kilometerstand: 'Odometer', Ladekabel: 'Charging cable', Kofferraum: 'Boot',
	Netzbezug: 'Grid import', Einspeisung: 'Grid export', Verbrauch: 'Consumption', 'Solar heute': 'Solar today', 'Verbrauch heute': 'Consumption today', 'Bezug heute': 'Import today', 'Einspeisung heute': 'Export today', Strompreis: 'Electricity price', 'Kosten heute': 'Costs today', Kapazität: 'capacity', 'entladen gesamt': 'discharged in total', 'Entladen gesamt': 'Discharged in total', Modus: 'mode', 'Laden starten': 'Start charging',
	Prozessor: 'Processor', Arbeitsspeicher: 'Memory', Festplatte: 'Disk', Restzeit: 'time left', Aufgabe: 'task', Schicht: 'layer', Schichten: 'layers', Düse: 'nozzle', Druckbett: 'bed', Weiter: 'resume', Abbrechen: 'cancel', Fortschritt: 'Progress', Störung: 'fault', 'Nächster Start': 'next start', 'Gemähte Fläche': 'mown area', Messer: 'blades', Schnitthöhe: 'cutting height', Zeitplan: 'Schedule',
	Kabel: 'cable', Geladen: 'charged', Gesamt: 'total', Stromstärke: 'current', Laden: 'charging', Vorlauf: 'flow', Rücklauf: 'return', Verdichter: 'compressor', Wasserdruck: 'water pressure', Arbeitszahl: 'efficiency', Betriebsart: 'mode', 'Einmal Warmwasser': 'Hot water once', 'Bewässerung Beete': 'Flower bed watering', 'Bewässerung Rasen': 'Lawn watering', Tomaten: 'Tomatoes', Hochbeet: 'Raised bed',
	Programm: 'Programme', Baumwolle: 'Cotton', 'Kurz 15': 'Quick 15', Wolle: 'Wool', Ende: 'end', Kindersicherung: 'Child lock', 'Karte 1': 'Map 1', leise: 'quiet', Art: 'Type', Saugkraft: 'Suction', 'Mopp waschen': 'Wash mop', Fläche: 'Area', 'Staub absaugen': 'Empty dust', Hauptbürste: 'Main brush', Seitenbürste: 'Side brush', Sensoren: 'Sensors', 'Filter zurücksetzen': 'Reset filter', 'Gereinigte Fläche': 'Cleaned area', Dauer: 'Duration', Zuletzt: 'Last time',
	'AdGuard Schutz': 'AdGuard protection', 'AdGuard Filterung': 'AdGuard filtering', 'AdGuard Kindersicherung': 'AdGuard parental control', 'DNS-Abfragen': 'DNS queries', Blockiert: 'Blocked', 'Anteil blockiert': 'Share blocked', Antwortzeit: 'Response time', 'Verfügbare Dienste': 'Available services', 'Gesperrte Dienste': 'Blocked services', 'Eigene Regeln': 'Custom rules', 'Top blockiert': 'Top blocked', 'Soziale Netzwerke': 'Social networks', Spiele: 'Games', Einkaufen: 'Shopping',
	'Garten Aufnahmemodus': 'Garden recording mode', Einkaufszettel: 'Shopping list', 'Automatik an': 'Automatic on', 'Schließen um 22:00': 'Closes at 22:00', 'Router-Firmware': 'Router firmware', 'Kaffee heute': 'Coffees today', 'Blumentopf.gcode': 'Flowerpot.gcode',
	// Musik, Szenen, Kalender
	'Nordlicht Ensemble': 'Northern Light Ensemble', Winterhimmel: 'Winter Sky', 'Guten Morgen': 'Good morning', 'Guten Abend': 'Good evening', 'Gute Nacht': 'Good night', Entspannen: 'Relax', Kino: 'Cinema', Szenen: 'Scenes', Nachtruhe: 'Quiet hours', 'Rollo-Zeiten': 'Shutter times', Wochenplan: 'Weekly schedule',
	Familie: 'Family', Arbeit: 'Work', Abfall: 'Waste', 'Kochen mit Freunden': 'Cooking with friends', Zahnarzt: 'Dentist', 'Oma zu Besuch': 'Grandma visiting', Teamrunde: 'Team meeting', Papier: 'Paper', Restmüll: 'Residual waste', 'Gelber Sack': 'Recycling',
	Milch: 'Milk', Brot: 'Bread', Kaffee: 'Coffee', Vollkorn: 'Wholemeal',
	// Timer, Zettel, Familie
	Nudeln: 'Pasta', Kuchen: 'Cake', Tee: 'Tea', Eier: 'Eggs', 'Paket liegt beim Nachbarn': "Parcel is at the neighbour's", 'Bin um 18 Uhr zurück.\nBitte Ofen vorheizen!': 'Back at 6 pm.\nPlease preheat the oven!', 'Milch ist leer': 'We are out of milk',
	Pfannkuchen: 'Pancakes', Mehl: 'Flour', 'Lachs mit Kartoffeln': 'Salmon with potatoes', Hähnchencurry: 'Chicken curry', Reste: 'Leftovers', Hackfleisch: 'Minced meat', Lasagneplatten: 'Lasagne sheets', Käse: 'Cheese', Brötchen: 'Rolls', Kürbissuppe: 'Pumpkin soup', Kürbis: 'Pumpkin', Sahne: 'Cream', 'Salat mit Ei': 'Salad with egg', Salat: 'Lettuce', 'Essen gehen': 'Eating out',
	'Zimmer aufräumen': 'Tidy your room', 'Tisch decken': 'Set the table', 'Müll rausbringen': 'Take out the rubbish', 'Katze füttern': 'Feed the cat', 'Bad putzen': 'Clean the bathroom', 'Eis essen gehen': 'Go for ice cream', 'Filmabend aussuchen': 'Choose the film',
	Anziehen: 'Get dressed', Frühstücken: 'Have breakfast', 'Zähne putzen': 'Brush teeth', 'Brotdose einpacken': 'Pack lunch box', 'Schuhe und Jacke': 'Shoes and jacket', 'Schlafanzug anziehen': 'Put on pyjamas', 'Ranzen packen': 'Pack school bag', 'Geschichte lesen': 'Read a story',
	Deutsch: 'German', Mathe: 'Maths', Sport: 'PE', Englisch: 'English', Kunst: 'Art', Sachkunde: 'Science', Musik: 'Music', Religion: 'Religion', Informatik: 'Computing', Turnbeutel: 'Gym bag', Malkasten: 'Paint box', 'Die ganze Woche': 'The whole week', 'Essen in Kacheln': 'Meals as tiles', 'Heute gibt es': "Today's meals",
	Zusammen: 'Together', Urlaub: 'Holiday', 'Ab ans Meer': 'Off to the sea', Feste: 'Festivals', 'Zuhause-Gast': 'Home-Guest', 'beispiel;1234': 'example;1234', 'Willkommen!': 'Welcome!', Webseite: 'Website', 'Als Balken': 'As bars',
	// Seiten und Karten
	Licht: 'Lights', Stapel: 'Stacks', Rollos: 'Shutters', 'Ringe und Balken': 'Rings and bars', 'Energie gerade': 'Energy now', 'Heute im Haus': 'Today at home', Kacheln: 'Tiles', Klima: 'Climate', Kameras: 'Cameras', Haushalt: 'Household', Kreise: 'Circles', 'Als Haus': 'As a house', 'Als Geräte': 'As devices', 'Als Ring': 'As a ring', 'Jetzt gerade': 'Right now', Klassisch: 'Classic', 'Luft und Zähler': 'Air and meters', 'Als Liste': 'As a list', 'Dieses Jahr': 'This year', Gesichter: 'Faces', Wetter: 'Weather', Alltag: 'Everyday', Grundriss: 'Floor plan', Vorschau: 'Preview',
	// Assistent
	'Mach das Licht im Wohnzimmer an': 'Turn on the living room light', 'Draußen sind es gerade': 'Outside it is', 'Heute bleibt es freundlich, am Abend kann es etwas regnen.': 'It stays fair today, with a little rain possible this evening.', 'Gerade leuchten:': 'These are on:', 'Es ist kein Licht an.': 'No lights are on.',
	'Das Licht im Wohnzimmer ist an.': 'The living room light is on.', 'Das Licht im Wohnzimmer ist aus.': 'The living room light is off.',
	'Hier in der Vorschau kenne ich nur ein paar Sätze. Mit deinem Home Assistant schalte ich Geräte, stelle Timer und beantworte Fragen.': 'In this preview I only know a few sentences. With your Home Assistant I switch devices, set timers and answer questions.',
	'Falscher Code (in der Vorschau: 1234)': 'Wrong code (in the preview: 1234)', 'Im Demo-Modus nicht verfügbar': 'Not available in demo mode'
};
/** Allein stehend anders als hinter einem Gerätenamen: „Energie“ als Seite, „energy“ als Messwert */
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALL = new RegExp(`(?<![\\p{L}\\d._-])(?:${Object.keys(EN).sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\p{L}\\d_])`, 'gu');
const SVG = 'data:image/svg+xml,';

const text = (s: string): string => {
	if (s.startsWith(SVG)) return SVG + encodeURIComponent(text(decodeURIComponent(s.slice(SVG.length))));
	if (/^[a-z_]+\.[\w]+$/.test(s)) return s;
	return s.replace(ALL, (hit, at: number) => (at === 0 ? upper(EN[hit]) : EN[hit]));
};
/** Übersetzt alle Texte in einem Wert der Vorschau, auch die Namen in Listen und Tabellen */
export function demoWords<T>(value: T): T {
	if (locale().startsWith('de')) return value;
	const walk = (v: unknown): unknown =>
		typeof v === 'string' ? text(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [text(k), walk(x)])) : v;
	return walk(value) as T;
}
