import { ha } from '$lib/ha/ha.svelte';
import { find } from '../find';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { groups } from './logic';

export default {
	type: 'multiroom',
	name: 'Musik in mehreren Räumen',
	icon: 'mdi:speaker-multiple',
	help: 'Lautstärke jedes Raums, Räume zusammenschalten und überall Pause',
	group: 'Medien',
	words: 'multiroom sonos lautsprecher gruppe heos musiccast cast speaker group musik',
	component: Card,
	create: () => {
		const all = find('media_player');
		const able = all.filter((id) => groups(ha.get(id)));
		return able.length ? { players: able.map((entity) => ({ entity })) } : {};
	},
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Musik' },
		{
			key: 'players', label: 'Lautsprecher', hint: 'Zusammen spielen können nur Lautsprecher desselben Systems, z. B. Sonos.', type: 'list', item: 'Lautsprecher',
			fields: [
				{ key: 'entity', label: 'Gerät', type: 'entity', domains: ['media_player'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'max', label: 'Höchste Lautstärke', type: 'number', min: 10, max: 100, step: 5, start: 100, unit: '%' }
			]
		},
		{ key: 'main', label: 'Regler für alle zusammen', type: 'toggle', on: true },
		{ key: 'off', label: 'Ausgeschaltete zeigen', type: 'toggle', on: true },
		{ key: 'join', label: 'Räume zusammenschalten', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
