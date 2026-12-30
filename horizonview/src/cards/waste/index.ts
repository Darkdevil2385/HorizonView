import { EFFECTS } from '$lib/frame';
import { ha } from '$lib/ha/ha.svelte';
import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import { defaultTypes, WASTE, WEEKDAY } from './logic';

/** Am Namen erkannt oder von der Integration „Waste Collection Schedule“ */
const wasteCalendars = () => find('calendar').filter((id) => WASTE.test(id) || ha.registry.get(id)?.platform === 'waste_collection_schedule');

export default {
	type: 'waste',
	name: 'Müllabfuhr',
	icon: 'mdi:trash-can-outline',
	help: 'Welche Tonne wird wann abgeholt',
	group: 'Haushalt',
	words: 'abfall tonne papier restmüll gelber sack bio',
	component: Card,
	entries: { key: 'types', min: 130, own: true },
	create: () => ({ calendars: wasteCalendars(), types: defaultTypes() }),
	suggest: (id, domain) => (domain === 'calendar' && wasteCalendars().includes(id) ? { calendars: [id], types: defaultTypes() } : undefined),
	fields: [
		{ key: 'calendars', label: 'Kalender der Müllabfuhr', type: 'entities', domains: ['calendar'] },
		{
			key: 'types',
			label: 'Tonnen',
			type: 'list',
			item: 'Tonne',
			fields: [
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'match', label: 'Wort im Kalendereintrag', hint: 'Der Termin zählt, wenn dieses Wort darin vorkommt. Mehrere trennst du mit einem Komma.', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'color', label: 'Farbe', type: 'color' }
			]
		},
		{ key: 'columns', label: 'Nebeneinander', hint: 'Mit 2 stehen vier Tonnen als 2 × 2.', type: 'number', min: 1, max: 4, start: 1 },
		{ key: 'weekday', label: 'Wochentag anzeigen', hint: 'Statt „in 3 Tagen“ steht dann zum Beispiel „Samstag“. Heute und Morgen bleiben.', type: 'select', options: WEEKDAY },
		{ key: 'effect', label: 'Leuchten vor der Abholung', hint: 'Ab zwei Tagen vorher: gelb, dann orange, am Tag selbst rot.', type: 'select', options: EFFECTS },
		{ key: 'until', label: 'Heute gilt bis (Uhrzeit)', type: 'text', placeholder: '10:00', advanced: true },
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Abfall', advanced: true }
	]
} satisfies CardDef as CardDef;
