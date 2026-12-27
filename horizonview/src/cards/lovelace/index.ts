import type { CardDef } from '../types';
import Card from './Card.svelte';
import Editor from './Editor.svelte';

export default {
	type: 'lovelace',
	name: 'Karte aus Home Assistant',
	icon: 'mdi:home-assistant',
	help: 'Mushroom, Gauge und jede andere Karte, auch aus HACS',
	group: 'Freies',
	words: 'lovelace hacs mushroom custom yaml',
	component: Card,
	editor: Editor,
	frame: false,
	create: () => ({}),
	fields: []
} satisfies CardDef as CardDef;
