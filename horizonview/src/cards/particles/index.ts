import type { CardDef } from '../types';
import Studio from '$lib/particles/Studio.svelte';
import Card from './Card.svelte';

export default {
	type: 'particles',
	name: 'Lichtpunkte',
	icon: 'mdi:creation-outline',
	help: 'Dein Bild, Text oder Symbol entsteht aus leuchtenden Punkten',
	group: 'Freies',
	words: 'animation partikel logo header banner foto effekt',
	component: Card,
	editor: Studio,
	frame: false,
	create: () => ({ height: 220 }),
	fields: [
		{ key: 'title', label: 'Beschriftung', type: 'text' },
		{ key: 'height', label: 'Höhe', type: 'number', min: 80, max: 900, step: 10, unit: 'px', start: 220 },
		{ key: 'back', label: 'Hintergrund', type: 'select', options: [['', 'Dunkel'], ['none', 'Durchsichtig']] },
		{ key: 'action', label: 'Beim Tippen', hint: 'Ohne Auswahl kommt das nächste Motiv.', type: 'action' }
	]
} satisfies CardDef as CardDef;
