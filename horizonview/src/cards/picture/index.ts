import type { CardDef } from '../types';
import Card from './Card.svelte';
import Editor from './Editor.svelte';

export default {
	type: 'picture',
	name: 'Bild',
	icon: 'mdi:image-outline',
	help: 'Ein Foto oder Grundriss, auf Wunsch mit Geräten darauf',
	group: 'Freies',
	words: 'foto image grafik grundriss punkte picture elements plan',
	component: Card,
	editor: Editor,
	frame: false,
	create: () => ({ image: '', height: 220 }),
	suggest: (id, domain) => (domain === 'image' ? { entity: id, height: 220 } : undefined),
	fields: [
		{ key: 'image', label: 'Bild', type: 'image', placeholder: '/local/foto.jpg' },
		{ key: 'entity', label: 'Oder Bild eines Geräts', type: 'entity', domains: ['image', 'person', 'media_player'] },
		{ key: 'title', label: 'Beschriftung', type: 'text' },
		{
			key: 'points',
			label: 'Geräte auf dem Bild',
			hint: 'z. B. Lampen auf einem Grundriss',
			type: 'list',
			item: 'Punkt',
			create: () => ({ x: 50, y: 50 }),
			fields: [
				{ key: 'entity', label: 'Gerät', type: 'entity' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'show', label: 'Zeigen', type: 'select', options: [['icon', 'Symbol'], ['both', 'Beides'], ['text', 'Wert']] },
				{ key: 'name', label: 'Name', type: 'text', advanced: true },
				{ key: 'action', label: 'Beim Tippen', type: 'action', advanced: true },
				{ key: 'color', label: 'Farbe, wenn an', type: 'color', advanced: true },
				{ key: 'x', label: 'Von links', type: 'number', min: 0, max: 100, unit: '%', advanced: true },
				{ key: 'y', label: 'Von oben', type: 'number', min: 0, max: 100, unit: '%', advanced: true }
			]
		},
		{ key: 'action', label: 'Beim Tippen', type: 'action' },
		{ key: 'height', label: 'Höhe', type: 'number', min: 80, max: 900, step: 10, unit: 'px' },
		{ key: 'fit', label: 'Ausschnitt', type: 'select', options: [['cover', 'Fläche füllen'], ['contain', 'Ganz zeigen']], advanced: true }
	]
} satisfies CardDef as CardDef;
