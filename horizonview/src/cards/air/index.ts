import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import { airHome, airNow } from './air.svelte';
import Card from './Card.svelte';
import { findRooms, wantsAir } from './logic';
import More from './More.svelte';

const auto = (c: Config) => !c.rooms?.length;

export default {
	type: 'air',
	name: 'Raumluft',
	icon: 'mdi:home-thermometer-outline',
	help: 'Feuchte, CO₂ und Temperatur je Raum, mit Ampel, Schimmelwarnung und Rat zum Lüften. Findet die Räume selbst.',
	group: 'Übersicht',
	words: 'luftqualität co2 feuchtigkeit lüften schimmel temperatur klima ampel feinstaub luftfeuchte humidity air',
	component: Card,
	more: More,
	hidden: (c) => c.empty === 'hide' && !airNow(c).some(wantsAir),
	create: () => ({}),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Raumluft' },
		{ key: 'only', label: 'Welche Räume', hint: 'Ohne Auswahl alle, die gefunden wurden. Die Zahl ist die Reihenfolge.', type: 'chips', from: () => findRooms(airHome()).map((r) => [r.key, r.name]), when: auto },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Kacheln'], ['list', 'Liste'], ['faces', 'Gesichter']] },
		{ key: 'show', label: 'Das zeigen', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', options: [['temperature', 'Temperatur'], ['humidity', 'Feuchte'], ['co2', 'CO₂'], ['pm', 'Feinstaub'], ['voc', 'Ausdünstungen'], ['wall', 'Feuchte an der Wand']], start: ['temperature', 'humidity', 'co2', 'pm'] },
		{ key: 'advice', label: 'Rat zum Lüften', type: 'toggle', on: true },
		{ key: 'empty', label: 'Wenn niemand lüften muss', type: 'select', options: [['', 'Karte trotzdem zeigen'], ['hide', 'Karte ausblenden']] },
		{ key: 'worst', label: 'Schlechteste Luft zuerst', type: 'toggle' },
		{ key: 'walls', label: 'Außenwände', hint: 'Für die Schimmelwarnung. An schlecht gedämmten Wänden wird es schneller feucht.', type: 'select', options: [['', 'Normal'], ['good', 'Gut gedämmt'], ['old', 'Altbau ohne Dämmung']] },
		{ key: 'humFrom', label: 'Trocken unter', type: 'number', min: 10, max: 60, start: 40, step: 5, unit: '%', advanced: true },
		{ key: 'humTo', label: 'Feucht über', type: 'number', min: 40, max: 90, start: 60, step: 5, unit: '%', advanced: true },
		{ key: 'co2From', label: 'Verbraucht ab', hint: 'Rot wird es beim Doppelten.', type: 'number', min: 600, max: 2000, start: 1000, step: 50, unit: 'ppm', advanced: true },
		{ key: 'outTemp', label: 'Temperatur draußen', hint: 'Leer: vom Wetterdienst', type: 'entity', domains: ['sensor'], class: 'temperature', advanced: true },
		{ key: 'outHum', label: 'Feuchte draußen', hint: 'Leer: vom Wetterdienst', type: 'entity', domains: ['sensor'], class: 'humidity', advanced: true },
		{
			key: 'rooms', label: 'Räume selbst zusammenstellen', hint: 'Nur nötig, wenn die Suche nicht passt. Dann zählen nur diese.', type: 'list', item: 'Raum', advanced: true,
			fields: [
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'temperature', label: 'Temperatur', type: 'entity', domains: ['sensor', 'climate'] },
				{ key: 'humidity', label: 'Feuchte', type: 'entity', domains: ['sensor', 'climate'] },
				{ key: 'co2', label: 'CO₂', type: 'entity', domains: ['sensor'] },
				{ key: 'pm', label: 'Feinstaub', type: 'entity', domains: ['sensor'] },
				{ key: 'windows', label: 'Fenster', type: 'entities', domains: ['binary_sensor', 'cover'] }
			]
		}
	]
} satisfies CardDef as CardDef;
