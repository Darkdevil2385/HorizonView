import type { CardDef } from '../types';
import { first } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';
import { SLOT_NAMES } from './plan';

export default {
	type: 'meals',
	name: 'Essensplan',
	icon: 'mdi:silverware-fork-knife',
	help: 'Was es wann zu essen gibt, direkt am Dashboard eingetragen, mit Zutaten für den Einkaufszettel',
	group: 'Haushalt',
	words: 'essen speiseplan wochenplan kochen mittagessen abendessen frühstück rezept menü gericht familie mealplan',
	component: Card,
	more: More,
	create: () => ({ todo: first('todo') }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Essensplan' },
		{ key: 'slots', label: 'Mahlzeiten', type: 'chips', options: SLOT_NAMES, start: ['dinner'], loose: true },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Liste'], ['today', 'Heute groß'], ['tiles', 'Kacheln']] },
		{ key: 'days', label: 'Wie viele Tage', type: 'number', min: 1, max: 14, start: 7 },
		{ key: 'start', label: 'Beginnt', type: 'select', options: [['', 'Heute'], ['week', 'Am Montag']] },
		{ key: 'todo', label: 'Einkaufszettel', hint: 'Auf diese Liste kommen die Zutaten. Ohne Liste fehlt der Knopf.', type: 'entity', domains: ['todo'] },
		{ key: 'icons', label: 'Bild zum Gericht', type: 'toggle', on: true, advanced: true },
		{ key: 'edit', label: 'Eintragen auf dieser Karte', hint: 'Ausgeschaltet zeigt die Karte den Plan nur an.', type: 'toggle', on: true, advanced: true },
		{ key: 'color', label: 'Farbe', type: 'color', advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
