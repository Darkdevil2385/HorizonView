import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';

export default {
	type: 'calendar',
	name: 'Kalender',
	icon: 'mdi:calendar',
	help: 'Termine von heute, der Woche oder als Monat',
	group: 'Übersicht',
	words: 'termine familie monat woche',
	component: Card,
	more: More,
	create: () => ({ view: 'today', calendars: find('calendar').slice(0, 4).map((entity) => ({ entity })) }),
	suggest: (id, domain) => (domain === 'calendar' ? { view: 'agenda', calendars: [{ entity: id }] } : undefined),
	fields: [
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['today', 'Heute'], ['week', 'Woche'], ['agenda', 'Liste'], ['month', 'Monat']] },
		{ key: 'week', label: 'Tage der Woche', hint: 'Automatisch zeigt Montag bis Sonntag, wenn der Platz reicht, sonst Montag bis Freitag. Stehen die Tage untereinander, sind es fünf ab heute.', type: 'select', options: [['', 'Automatisch'], ['5', 'Mo – Fr'], ['7', 'Mo – So'], ['3t', '3 Tage ab heute'], ['5t', '5 Tage ab heute'], ['7t', '7 Tage ab heute']], when: (c) => c.view === 'week' },
		{
			key: 'calendars',
			label: 'Kalender',
			type: 'list',
			item: 'Kalender',
			hint: 'Steht ein Termin bei einer Person und im Familienkalender, bekommt er die Farbe der Person.',
			fields: [
				{ key: 'entity', label: 'Kalender', type: 'entity', domains: ['calendar'] },
				{ key: 'color', label: 'Farbe', type: 'color' }
			]
		},
		{ key: 'days', label: 'Tage in der Liste', type: 'number', min: 2, max: 31, when: (c) => c.view === 'agenda' },
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Termine', when: (c) => c.view !== 'month' && c.view !== 'week' }
	]
} satisfies CardDef as CardDef;
