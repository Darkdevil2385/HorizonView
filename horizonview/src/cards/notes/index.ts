import type { CardDef } from '../types';
import Card from './Card.svelte';
import More from './More.svelte';

export default {
	type: 'notes',
	name: 'Pinnwand',
	icon: 'mdi:note-multiple-outline',
	help: 'Zettel für die Familie, auf jedem Gerät gleich und direkt am Dashboard geschrieben',
	group: 'Haushalt',
	words: 'zettel notizen notiz nachricht familie klebezettel merken memo',
	component: Card,
	more: More,
	create: () => ({}),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Pinnwand' },
		{ key: 'board', label: 'Name der Pinnwand', hint: 'Karten mit demselben Namen zeigen dieselben Zettel. Leer ist die gemeinsame Pinnwand.', type: 'text', placeholder: 'z. B. Küche' },
		{ key: 'look', label: 'Aussehen', type: 'select', options: [['', 'Klebezettel'], ['plain', 'Schlicht'], ['list', 'Liste']] },
		{ key: 'font', label: 'Schrift', type: 'select', options: [['', 'Normal'], ['hand', 'Handschrift']] },
		{ key: 'size', label: 'Schriftgröße', type: 'number', min: 11, max: 32, start: 14, unit: 'px' },
		{ key: 'columns', label: 'Spalten', hint: 'Ohne Angabe so viele, wie passen.', type: 'number', min: 1, max: 8 },
		{ key: 'color', label: 'Farbe neuer Zettel', type: 'color', advanced: true },
		{ key: 'days', label: 'Neue Zettel verschwinden nach', hint: '0 heißt: Sie bleiben, bis sie jemand löscht.', type: 'number', min: 0, max: 366, start: 0, unit: 'Tage', advanced: true },
		{ key: 'limit', label: 'Höchstens zeigen', type: 'number', min: 1, max: 60, start: 20, advanced: true },
		{ key: 'by', label: 'Zeigen, von wem', type: 'toggle', on: true, advanced: true },
		{ key: 'when', label: 'Zeigen, seit wann', type: 'toggle', on: true, advanced: true },
		{ key: 'tilt', label: 'Zettel leicht schräg', type: 'toggle', on: true, when: (c) => !c.look, advanced: true },
		{ key: 'add', label: 'Schreiben auf dieser Karte', hint: 'Ausgeschaltet zeigt die Karte die Zettel nur an.', type: 'toggle', on: true, advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
