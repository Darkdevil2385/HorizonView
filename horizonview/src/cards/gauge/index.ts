import type { Config } from '$lib/types';
import type { CardDef, Field } from '../types';
import Card from './Card.svelte';

const far = { min: -100000, max: 100000 };
const domains = ['sensor', 'number', 'input_number'];
const meter = (c: Config) => c.view !== 'number';
const rings = (c: Config) => c.view === 'rings';
const several = (c: Config) => Boolean(c.items?.length);
const stages: Field = {
	key: 'stages', label: 'Farbstufen', hint: 'Jede Farbe gilt ab ihrem Wert bis zur nächsten.', type: 'list', item: 'Stufe',
	fields: [{ key: 'from', label: 'Ab Wert', type: 'number', ...far }, { key: 'color', label: 'Farbe', type: 'color' }, { key: 'name', label: 'Name', hint: 'z. B. „Gut“, steht unter dem Wert', type: 'text' }]
};
const plain = (c: Config) => !c.stages?.length;

export default {
	type: 'gauge',
	name: 'Anzeige',
	icon: 'mdi:gauge',
	help: 'Messwerte als Bogen, Ringe, Balken oder große Zahl, mit eigenen Farbstufen',
	group: 'Übersicht',
	words: 'gauge ringe kreise ring tacho messwert sensor prozent balken zahl füllstand',
	component: Card,
	compact: true,
	create: () => ({ entity: '', min: 0, max: 100 }),
	suggest: (id, domain, a) => (domain === 'sensor' && a.unit_of_measurement ? { entity: id, min: 0, max: 100 } : undefined),
	fields: [
		{ key: 'entity', label: 'Sensor', type: 'entity', domains },
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'view', label: 'Darstellung', type: 'select', options: [['', 'Runder Bogen'], ['half', 'Halbkreis'], ['bar', 'Balken'], ['number', 'Nur Zahl'], ['rings', 'Ringe ineinander']] },
		{ key: 'min', label: 'Kleinster Wert', type: 'number', start: 0, ...far, when: meter },
		{ key: 'max', label: 'Größter Wert', type: 'number', start: 100, ...far, when: meter },
		{
			key: 'items', label: 'Weitere Sensoren', hint: 'Was du hier leer lässt, gilt wie bei der Karte.', type: 'list', item: 'Sensor',
			fields: [
				{ key: 'entity', label: 'Sensor', type: 'entity', domains },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'min', label: 'Kleinster Wert', type: 'number', ...far },
				{ key: 'max', label: 'Größter Wert', type: 'number', ...far },
				{ key: 'color', label: 'Farbe', type: 'color' },
				{ ...stages, advanced: true },
				{ key: 'digits', label: 'Nachkommastellen', type: 'number', min: 0, max: 4, advanced: true },
				{ key: 'unit', label: 'Einheit', type: 'text', advanced: true }
			]
		},
		{ key: 'center', label: 'In der Mitte', type: 'select', options: [['', 'Erster Wert'], ['mean', 'Durchschnitt'], ['icon', 'Symbol'], ['none', 'Nichts']], when: rings },
		{ key: 'legend', label: 'Namen und Werte daneben', type: 'toggle', on: true, when: rings },
		{ key: 'columns', label: 'Spalten', hint: 'Leer: so viele, wie passen', type: 'number', min: 1, max: 6, when: (c) => several(c) && !rings(c) },
		stages,
		{ key: 'band', label: 'Alle Farben zeigen', hint: 'Die Skala zeigt jede Stufe, ein Punkt den Wert.', type: 'toggle', when: (c) => meter(c) && !rings(c) && (Boolean(c.stages?.length) || (c.warn !== undefined && c.bad !== undefined)) },
		{ key: 'trend', label: 'Kleiner Verlauf darunter', type: 'toggle', when: (c) => !rings(c) },
		{ key: 'hours', label: 'Zeitraum', type: 'number', min: 1, max: 720, start: 24, unit: 'h', when: (c) => c.trend === true && !rings(c) },
		{ key: 'title', label: 'Überschrift', type: 'text', advanced: true },
		{ key: 'color', label: 'Farbe', hint: 'Gilt, wo keine Stufe eine Farbe vorgibt.', type: 'color', advanced: true },
		{ key: 'warn', label: 'Gelb ab', type: 'number', ...far, when: plain, advanced: true },
		{ key: 'bad', label: 'Rot ab', hint: 'Kleiner als „Gelb ab“: dann ist ein niedriger Wert schlecht.', type: 'number', ...far, when: plain, advanced: true },
		{ key: 'scale', label: 'Kleinsten und größten Wert anschreiben', type: 'toggle', when: (c) => meter(c) && !rings(c), advanced: true },
		{ key: 'width', label: 'Stärke', type: 'number', min: 4, max: 30, start: 15, unit: 'px', when: meter, advanced: true },
		{ key: 'digits', label: 'Nachkommastellen', hint: 'Leer: passend zum Wert', type: 'number', min: 0, max: 4, advanced: true },
		{ key: 'unit', label: 'Einheit', hint: 'Leer: die des Sensors', type: 'text', advanced: true },
		{ key: 'icon', label: 'Symbol', type: 'icon', advanced: true },
		{ key: 'icons', label: 'Symbole der Sensoren zeigen', type: 'toggle', advanced: true },
		{ key: 'names', label: 'Namen zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
