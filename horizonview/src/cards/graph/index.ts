import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { lineFields } from './lines';
import Spans from './Spans.svelte';

const bars = (c: Config) => c.view === 'bars' || ((c.lines ?? []) as Config[]).some((l) => l.view === 'bars');
const far = { min: -1_000_000, max: 1_000_000 };

export default {
	type: 'graph',
	name: 'Verlauf',
	icon: 'mdi:chart-line',
	help: 'Werte von einer Stunde bis zu einem Jahr als Linie, Fläche oder Balken',
	group: 'Übersicht',
	words: 'diagramm graph chart statistik temperatur kurve balken verbrauch',
	component: Card,
	create: () => ({ entities: [], hours: 24 }),
	suggest: (id, domain, a) => (domain === 'sensor' && a.unit_of_measurement ? { entities: [id], hours: 24 } : undefined),
	fields: [
		{ key: 'entities', label: 'Sensoren', hint: 'Bis zu vier. Mit verschiedenen Einheiten stelle die Skala auf „Je Kurve“.', type: 'entities', domains: ['sensor', 'number', 'input_number'] },
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'view', label: 'Darstellung', type: 'select', options: [['', 'Automatisch'], ['line', 'Linie'], ['area', 'Fläche'], ['bars', 'Balken']] },
		{ key: 'unit', label: 'Ein Balken je', type: 'select', when: bars, options: [['', 'Passend zum Zeitraum'], ['hour', 'Stunde'], ['day', 'Tag'], ['month', 'Monat']] },
		{ key: 'calc', label: 'Balken zeigen', hint: 'Automatisch: bei Zählern (z. B. kWh) den Verbrauch, sonst den Mittelwert', type: 'select', when: bars, options: [['', 'Automatisch'], ['change', 'Verbrauch'], ['mean', 'Mittelwert'], ['max', 'Größter Wert'], ['min', 'Kleinster Wert']] },
		{ key: 'hours', label: 'Zeitraum', hint: '168 ist eine Woche, 720 sind 30 Tage. Ab mehr als einer Woche kommen die Werte aus der Langzeitstatistik.', type: 'number', min: 1, max: 8760, unit: 'h' },
		{ key: 'spans', label: 'Auf der Karte umschalten', hint: 'Diese Zeiträume stehen als Knöpfe über der Kurve.', type: 'custom', component: Spans },
		{ key: 'info', label: 'Unter der Kurve', type: 'select', options: [['', 'Namen'], ['values', 'Namen und aktuelle Werte'], ['stats', 'Kleinster, mittlerer und größter Wert'], ['none', 'Nichts']] },
		{ key: 'scale', label: 'Skala', type: 'select', options: [['', 'Gemeinsam'], ['own', 'Je Kurve']] },
		{ key: 'numbers', label: 'Zahlen an der Skala', type: 'toggle' },
		{ key: 'lines', label: 'Einzelne Kurven anpassen', hint: 'Je Sensor, den du oben gewählt hast', type: 'list', item: 'Kurve', fields: [...lineFields, { key: 'view', label: 'Darstellung', type: 'select', options: [['', 'Wie die Karte'], ['line', 'Linie'], ['area', 'Fläche'], ['bars', 'Balken']] }], advanced: true },
		{ key: 'limits', label: 'Grenzlinien', hint: 'z. B. bei 60 % Luftfeuchte', type: 'list', item: 'Grenze', when: (c) => c.scale !== 'own', advanced: true, fields: [{ key: 'value', label: 'Wert', type: 'number', ...far }, { key: 'name', label: 'Name', type: 'text' }, { key: 'color', label: 'Farbe', type: 'color' }] },
		{ key: 'shape', label: 'Linienform', type: 'select', options: [['', 'Gerade'], ['smooth', 'Weich'], ['step', 'Stufen']], advanced: true },
		{ key: 'stroke', label: 'Linienstärke', type: 'number', min: 1, max: 6, step: 0.5, start: 2, unit: 'px', advanced: true },
		{ key: 'min', label: 'Skala beginnt bei', hint: 'Leer: passend zu den Werten', type: 'number', ...far, when: (c) => c.scale !== 'own', advanced: true },
		{ key: 'max', label: 'Skala endet bei', hint: 'Leer: passend zu den Werten', type: 'number', ...far, when: (c) => c.scale !== 'own', advanced: true },
		{ key: 'now', label: 'Aktuellen Wert oben zeigen', hint: 'Nur bei einem Sensor', type: 'toggle', on: true, advanced: true },
		{ key: 'axis', label: 'Zeiten unten zeigen', type: 'toggle', on: true, advanced: true },
		{ key: 'height', label: 'Höhe', type: 'number', min: 60, max: 400, step: 10, start: 120, unit: 'px', advanced: true }
	]
} satisfies CardDef as CardDef;
