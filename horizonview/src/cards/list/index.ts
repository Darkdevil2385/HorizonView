import type { CardDef } from '../types';
import Card from './Card.svelte';

export default {
	type: 'list',
	name: 'Liste',
	icon: 'mdi:format-list-bulleted',
	help: 'Mehrere Geräte oder Werte untereinander',
	group: 'Steuern',
	words: 'entitäten sensoren werte türen fenster batterien',
	component: Card,
	entries: { key: 'items', min: 210, own: true },
	create: () => ({ items: [] }),
	suggest: (id, domain) => (domain === 'sensor' || domain === 'binary_sensor' ? { items: [{ entity: id }] } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{
			key: 'items',
			label: 'Geräte',
			type: 'list',
			item: 'Gerät',
			fields: [
				{ key: 'entity', label: 'Gerät', type: 'entity' },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' }
			]
		},
		{ key: 'columns', label: 'Nebeneinander', type: 'number', min: 1, max: 4, start: 1 },
		{ key: 'onlyActive', label: 'Nur zeigen, was an oder offen ist', type: 'toggle' }
	]
} satisfies CardDef as CardDef;
