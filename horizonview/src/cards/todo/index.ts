import type { CardDef } from '../types';
import { first } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';

export default {
	type: 'todo',
	name: 'To-do-Liste',
	icon: 'mdi:clipboard-check-outline',
	help: 'Einkaufszettel und Aufgaben, zum Abhaken und Ergänzen',
	group: 'Haushalt',
	words: 'todo aufgaben einkaufsliste einkaufszettel notizen',
	component: Card,
	more: More,
	create: () => ({ entity: first('todo') ?? '' }),
	suggest: (id, domain) => (domain === 'todo' ? { entity: id } : undefined),
	fields: [
		{ key: 'entity', label: 'Liste', type: 'entity', domains: ['todo'] },
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Liste'], ['tiles', 'Große Kacheln']] },
		{ key: 'quick', label: 'Schnell hinzufügen', hint: 'Was du oft brauchst, mit Komma getrennt. Ein Tipp setzt es auf die Liste.', type: 'text', placeholder: 'Milch, Brot, Eier', long: true },
		{ key: 'sort', label: 'Reihenfolge', type: 'select', options: [['', 'Wie in der Liste'], ['due', 'Was zuerst fällig ist'], ['name', 'Alphabetisch']] },
		{ key: 'only', label: 'Welche zeigen', type: 'select', options: [['', 'Alle'], ['today', 'Bis heute fällig'], ['dated', 'Nur mit Datum']] },
		{ key: 'columns', label: 'Nebeneinander', hint: 'Ohne Angabe so viele, wie hinpassen.', type: 'number', min: 1, max: 6 },
		{ key: 'notes', label: 'Notizen zeigen', type: 'toggle' },
		{ key: 'add', label: 'Feld für neue Einträge', type: 'toggle', on: true },
		{ key: 'done', label: 'Erledigte anzeigen', type: 'toggle', on: true },
		{ key: 'clear', label: 'Knopf „Erledigte entfernen“', type: 'toggle', on: true, when: (c) => c.done !== false },
		{ key: 'limit', label: 'Höchstens anzeigen', type: 'number', min: 3, max: 50, advanced: true }
	]
} satisfies CardDef as CardDef;
