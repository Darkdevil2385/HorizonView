import { ha } from '$lib/ha/ha.svelte';
import { house } from '$lib/house.svelte';
import { first } from '../find';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { findJobs, KINDS, KINDS_START } from './logic';

export default {
	type: 'maintenance',
	name: 'Wartung',
	icon: 'mdi:wrench-clock',
	help: 'Was bald fällig ist: schwache Batterien, Filter, Bürsten und Updates. Findet alles selbst.',
	group: 'Haushalt',
	words: 'batterie akku filter update wechseln verschleiß maintenance service pflege',
	component: Card,
	hidden: (c) => c.empty === 'hide' && !findJobs({ all: house.all, entry: (id) => ha.registry.get(id) }, { ...c, all: false }).length,
	create: () => ({ ...(first('todo') ? { todo: first('todo') } : {}) }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Wartung' },
		{ key: 'show', label: 'Das zeigen', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', options: KINDS, start: KINDS_START },
		{ key: 'battery', label: 'Batterie melden unter', type: 'number', min: 1, max: 99, start: 20, unit: '%' },
		{ key: 'wear', label: 'Filter und Bürsten melden unter', type: 'number', min: 1, max: 99, start: 15, unit: '%' },
		{ key: 'all', label: 'Auch zeigen, was noch gut ist', type: 'toggle' },
		{ key: 'todo', label: 'Auf diese Liste setzen', hint: 'Knopf neben jedem Eintrag', type: 'entity', domains: ['todo'] },
		{ key: 'empty', label: 'Wenn nichts fällig ist', type: 'select', options: [['', '„Alles in Ordnung“ zeigen'], ['hide', 'Karte ausblenden']] },
		{ key: 'max', label: 'Höchstens zeigen', type: 'number', min: 1, max: 60, start: 12, advanced: true },
		{ key: 'hide', label: 'Diese Geräte nie zeigen', type: 'entities', advanced: true }
	]
} satisfies CardDef as CardDef;
