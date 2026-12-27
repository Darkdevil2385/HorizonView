import { ha } from '$lib/ha/ha.svelte';
import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';

/** Lampen nach Räumen gruppiert, Rest in einer eigenen Gruppe */
function byRoom() {
	const lamps = find('light');
	const groups = ha.areas
		.map((a) => ({ name: a.name, entities: lamps.filter((id) => ha.area(id) === a.area_id) }))
		.filter((g) => g.entities.length);
	const rest = lamps.filter((id) => !ha.area(id));
	return { groups: rest.length ? [...groups, { name: groups.length ? 'Weitere' : 'Lampen', entities: rest }] : groups };
}

export default {
	type: 'lights',
	name: 'Beleuchtung',
	icon: 'mdi:lightbulb-group-outline',
	help: 'Alle Lampen nach Räumen, mit Drehregler, Farbkreis und „Alle aus“',
	group: 'Steuern',
	words: 'licht lampen lichtgruppen spots steckdosen',
	component: Card,
	entries: { key: 'groups', min: 250, own: true, on: true },
	more: More,
	create: byRoom,
	suggest: (id, domain) => (domain === 'light' ? { groups: [{ name: '', entities: [id] }] } : undefined),
	fields: [
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Regler'], ['list', 'Liste']] },
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Beleuchtung' },
		{
			key: 'groups',
			label: 'Gruppen',
			type: 'list',
			item: 'Gruppe',
			fields: [
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'entities', label: 'Lampen und Steckdosen', type: 'entities', domains: ['light', 'switch'] },
				{ key: 'main', label: 'Lichtgruppe aus Home Assistant', hint: 'Schaltet alle auf einmal statt einzeln.', type: 'entity', domains: ['light'], advanced: true },
				{
					key: 'buttons',
					label: 'Extra-Knöpfe',
					type: 'list',
					item: 'Knopf',
					advanced: true,
					fields: [
						{ key: 'name', label: 'Name', type: 'text' },
						{ key: 'icon', label: 'Symbol', type: 'icon' },
						{ key: 'entity', label: 'Szene oder Skript', type: 'entity', domains: ['script', 'scene', 'button'] }
					]
				}
			]
		}
	]
} satisfies CardDef as CardDef;
