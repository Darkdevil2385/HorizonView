import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { sensorSlots } from './logic';

const isPrice = (id: string) => id.startsWith('sensor.') && sensorSlots(ha.get(id)).length > 3;
const tibber = () => ha.ids().some((id) => ha.registry.get(id)?.platform === 'tibber');
function detect(): Config {
	const entity = ha.ids().find(isPrice);
	return entity ? { source: 'sensor', entity, hours: 3 } : { source: tibber() ? 'tibber' : 'sensor', hours: 3 };
}

export default {
	type: 'price',
	name: 'Strompreis',
	icon: 'mdi:cash-clock',
	help: 'Preise des Tages, die günstigsten Stunden und die beste Zeit für deine Geräte',
	group: 'Energie',
	words: 'tibber nordpool epex awattar börse kosten',
	component: Card,
	create: detect,
	suggest: (id) => (isPrice(id) ? { source: 'sensor', entity: id, hours: 3 } : undefined),
	fields: [
		{ key: 'source', label: 'Preise von', type: 'select', options: [['sensor', 'Sensor (Nordpool, EPEX …)'], ['tibber', 'Tibber']] },
		{ key: 'entity', label: 'Preissensor', type: 'entity', domains: ['sensor'], when: (c) => c.source !== 'tibber' },
		{ key: 'home', label: 'Zuhause bei Tibber', hint: 'Nur bei mehreren nötig.', type: 'text', when: (c) => c.source === 'tibber', advanced: true },
		{ key: 'view', label: 'Darstellung', type: 'select', options: [['', 'Balken'], ['line', 'Linie']] },
		{ key: 'span', label: 'Zeitraum', type: 'select', options: [['', 'Heute und morgen zum Umschalten'], ['both', 'Heute und morgen zusammen'], ['next', 'Die nächsten 24 Stunden']] },
		{ key: 'scale', label: 'Günstig und teuer', type: 'select', options: [['', 'Im Vergleich zum Tag'], ['own', 'Eigene Grenzen']] },
		{ key: 'cheap', label: 'Günstig bis', type: 'number', min: -50, max: 200, step: 0.5, start: 20, unit: 'ct', when: (c) => c.scale === 'own' },
		{ key: 'dear', label: 'Teuer ab', type: 'number', min: -50, max: 200, step: 0.5, start: 35, unit: 'ct', when: (c) => c.scale === 'own' },
		{ key: 'colorLow', label: 'Farbe für günstig', type: 'color', advanced: true },
		{ key: 'colorMid', label: 'Farbe für normal', type: 'color', advanced: true },
		{ key: 'colorHigh', label: 'Farbe für teuer', type: 'color', advanced: true },
		{ key: 'values', label: 'Werte', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', options: [['next', 'Wieder günstig'], ['min', 'Tiefster'], ['average', 'Durchschnitt'], ['max', 'Höchster']] },
		{ key: 'showBest', label: 'Günstigste Stunden zeigen', type: 'toggle', on: true },
		{ key: 'hours', label: 'Günstigste Stunden am Stück', type: 'number', min: 0.5, max: 12, step: 0.5, start: 3, unit: 'h', when: (c) => c.showBest !== false },
		{ key: 'choose', label: 'Dauer auf der Karte wählen', type: 'toggle', when: (c) => c.showBest !== false },
		{
			key: 'plans', label: 'Beste Zeit für …', hint: 'z. B. Spülmaschine, Wäsche oder Auto. HorizonView sucht für jedes die günstigste Zeit.', type: 'list', item: 'Gerät',
			fields: [
				{ key: 'name', label: 'Name', type: 'text', placeholder: 'z. B. Spülmaschine' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'hours', label: 'Läuft so lange', type: 'number', min: 0.25, max: 12, step: 0.25, start: 2, unit: 'h' },
				{ key: 'until', label: 'Fertig bis', hint: 'Leer: egal wann', type: 'time' },
				{ key: 'kwh', label: 'Verbrauch', hint: 'Damit zeigt die Karte, was es kostet.', type: 'number', min: 0.1, max: 100, step: 0.1, unit: 'kWh' }
			],
			create: () => ({ hours: 2 })
		},
		{ key: 'mean', label: 'Linie für den Durchschnitt', type: 'toggle', advanced: true },
		{ key: 'vat', label: 'Steuer dazurechnen', hint: 'Nur für reine Börsenpreise', type: 'number', min: 0, max: 50, step: 0.5, start: 0, unit: '%', advanced: true },
		{ key: 'extra', label: 'Aufschlag je kWh', hint: 'Netzentgelt und Abgaben, wenn der Sensor nur den Börsenpreis kennt', type: 'number', min: 0, max: 100, step: 0.1, unit: 'ct', advanced: true },
		{ key: 'height', label: 'Höhe', type: 'number', min: 50, max: 500, step: 10, start: 110, unit: 'px', advanced: true },
		{ key: 'digits', label: 'Nachkommastellen', type: 'number', min: 0, max: 2, start: 1, advanced: true },
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Strompreis', advanced: true }
	]
} satisfies CardDef as CardDef;
