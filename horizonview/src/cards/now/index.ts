import type { CardDef } from '../types';
import Card from './Card.svelte';
import { NOW_KINDS, NOW_START } from './logic';
import { runningFor } from './running.svelte';

export default {
	type: 'now',
	name: 'Gerade wichtig',
	icon: 'mdi:run-fast',
	help: 'Zeigt nur, was gerade läuft: Waschmaschine, Musik, Laden, Saugroboter. Läuft nichts, verschwindet die Karte.',
	group: 'Übersicht',
	words: 'aktiv läuft jetzt live status waschmaschine saugroboter laden drucker timer aktuell',
	component: Card,
	hidden: (c) => c.empty !== 'text' && !runningFor(c).length,
	create: () => ({}),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Gerade wichtig' },
		{ key: 'only', label: 'Das zeigen', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', start: NOW_START, options: NOW_KINDS },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Kacheln'], ['list', 'Liste']] },
		{ key: 'empty', label: 'Wenn nichts läuft', type: 'select', options: [['', 'Karte ausblenden'], ['text', '„Alles ruhig“ zeigen']] },
		{ key: 'images', label: 'Bilder zu Musik und Filmen', type: 'toggle', on: true, advanced: true },
		{ key: 'controls', label: 'Knöpfe zum Steuern', type: 'toggle', on: true, advanced: true },
		{
			key: 'own', label: 'Eigene Einträge', hint: 'Erscheinen, solange ihre Bedingung zutrifft.', type: 'list', item: 'Eintrag', advanced: true,
			fields: [
				{ key: 'entity', label: 'Gerät', type: 'entity' },
				{ key: 'is', label: 'Bedingung', type: 'condition', on: true },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'action', label: 'Beim Tippen', type: 'action' }
			]
		},
		{ key: 'hide', label: 'Diese Geräte nie zeigen', type: 'entities', advanced: true }
	]
} satisfies CardDef as CardDef;
