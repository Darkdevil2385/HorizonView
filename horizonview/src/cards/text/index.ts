import type { CardDef } from '../types';
import Card from './Card.svelte';

export default {
	type: 'text',
	name: 'Text',
	icon: 'mdi:text',
	help: 'Überschrift oder Notiz',
	group: 'Freies',
	words: 'notiz überschrift template vorlage markdown',
	component: Card,
	create: () => ({ text: '', size: 'normal' }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'text', label: 'Text', hint: 'Für Fortgeschrittene: Vorlagen aus Home Assistant wie {{ states("sensor.x") }} werden ausgewertet.', type: 'text', long: true },
		{ key: 'size', label: 'Größe', type: 'select', options: [['small', 'Klein'], ['normal', 'Normal'], ['large', 'Groß']] },
		{ key: 'align', label: 'Ausrichtung', type: 'select', options: [['left', 'Links'], ['center', 'Mitte'], ['right', 'Rechts']] },
		{ key: 'plain', label: 'Ohne Hintergrund', type: 'toggle' }
	]
} satisfies CardDef as CardDef;
