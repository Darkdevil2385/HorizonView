import type { CardDef } from '../types';
import Card from './Card.svelte';
import { buttonFields } from './fields';
import { SHAPES } from './shape';

export default {
	type: 'buttons',
	name: 'Knöpfe',
	icon: 'mdi:view-grid-outline',
	help: 'Mehrere Geräte, Szenen, Apps oder Seiten als Kacheln',
	group: 'Steuern',
	words: 'pille bubble mushroom slider schieber button raster kacheln schalter streaming apps navigation',
	component: Card,
	frame: false,
	create: () => ({ columns: 2, buttons: [] }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'columns', label: 'Nebeneinander', type: 'number', min: 1, max: 8 },
		{ key: 'view', label: 'Form', hint: 'Beim Schieber wischst du über den ganzen Knopf. Pillen haben für Klima, Rollo und Musik eigene Tasten.', type: 'select', options: SHAPES },
		{ key: 'buttons', label: 'Knöpfe', type: 'list', item: 'Knopf', fields: buttonFields }
	]
} satisfies CardDef as CardDef;
