import type { CardDef } from '../types';
import { find } from '../find';
import { ha } from '$lib/ha/ha.svelte';
import { nameOf } from '$lib/ha/format';
import Card from './Card.svelte';
import { iconFor } from './logic';

/** Ohne eigenes Symbol in Home Assistant sagt der Name, worum es geht */
function entry(id: string) {
	const icon = ha.get(id)?.attributes.icon ? undefined : iconFor(`${nameOf(ha.get(id), id)} ${id}`);
	return icon ? { entity: id, icon } : { entity: id };
}

export default {
	type: 'scenes',
	name: 'Szenen',
	icon: 'mdi:palette-outline',
	help: 'Szenen und Skripte als runde Knöpfe, farbige Kacheln oder Liste',
	group: 'Steuern',
	words: 'szene skript stimmung kino gute nacht',
	component: Card,
	entries: { key: 'items', min: 90 },
	create: () => ({ items: find('scene').slice(0, 6).map(entry) }),
	suggest: (id, domain) => (domain === 'scene' || domain === 'script' ? { items: [entry(id)] } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Szenen' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Runde Knöpfe'], ['tiles', 'Kacheln'], ['list', 'Liste']] },
		{ key: 'columns', label: 'Nebeneinander', hint: 'Ohne Angabe so viele, wie hinpassen.', type: 'number', min: 1, max: 8 },
		{ key: 'mark', label: 'Zuletzt gestartete hervorheben', type: 'toggle' },
		{
			key: 'items',
			label: 'Szenen',
			type: 'list',
			item: 'Szene',
			fields: [
				{ key: 'entity', label: 'Szene oder Skript', type: 'entity', domains: ['scene', 'script', 'automation', 'button', 'input_button'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'color', label: 'Farbe', type: 'color' },
				{ key: 'image', label: 'Foto', hint: 'Nur in der Ansicht „Kacheln“', type: 'image', placeholder: '/local/bild.png' },
				{ key: 'ask', label: 'Vor dem Starten nachfragen', type: 'toggle' },
				{ key: 'from', label: 'Nur zeigen ab', hint: 'z. B. „Gute Nacht“ erst am Abend. Bei einzelnen Karten ohne Wirkung.', type: 'time' },
				{ key: 'to', label: 'Nur zeigen bis', type: 'time', when: (c) => Boolean(c.from) },
				{ key: 'action', label: 'Andere Aktion', type: 'action', advanced: true }
			]
		}
	]
} satisfies CardDef as CardDef;
