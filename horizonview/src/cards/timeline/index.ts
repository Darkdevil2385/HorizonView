import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import { find } from '../find';
import type { CardDef } from '../types';
import Card from './Card.svelte';

const DOORS = ['door', 'window', 'garage_door', 'opening', 'motion', 'occupancy', 'presence'];
const days = (c: Config) => c.view === 'days';

export default {
	type: 'timeline',
	name: 'Zeitbalken',
	icon: 'mdi:chart-timeline',
	help: 'Wann war was an, offen oder zuhause, und wie lange insgesamt',
	group: 'Übersicht',
	words: 'verlauf timeline history dauer laufzeit wie lange offen an balken',
	component: Card,
	create: () => ({ entities: [...find('binary_sensor').filter((id) => DOORS.includes(ha.get(id)?.attributes.device_class ?? '')), ...find('person')].slice(0, 5), hours: 24 }),
	suggest: (id, domain) => (['binary_sensor', 'switch', 'lock', 'person', 'vacuum'].includes(domain) ? { entities: [id], view: 'days' } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'entities', label: 'Geräte', hint: 'Auch Messwerte wie Watt gehen, dann zählt alles über null als an.', type: 'entities' },
		{ key: 'view', label: 'Ein Balken je', type: 'select', options: [['', 'Gerät'], ['days', 'Tag']] },
		{ key: 'hours', label: 'Zeitraum', type: 'number', min: 1, max: 240, start: 24, unit: 'h', when: (c) => !days(c) },
		{ key: 'days', label: 'Tage', hint: 'Home Assistant hebt den Verlauf meist zehn Tage auf.', type: 'number', min: 2, max: 14, start: 7, when: days },
		{ key: 'info', label: 'Rechts zeigen', type: 'select', options: [['', 'Wie lange'], ['count', 'Wie oft'], ['both', 'Wie oft und wie lange'], ['state', 'Jetziger Zustand'], ['none', 'Nichts']] },
		{ key: 'names', label: 'Namen', type: 'select', options: [['', 'Über dem Balken'], ['side', 'Links daneben']] },
		{ key: 'color', label: 'Farbe', hint: 'Für an, offen oder zuhause', type: 'color' },
		{
			key: 'items', label: 'Einzelne Geräte anpassen', hint: 'Je Gerät, das du oben gewählt hast', type: 'list', item: 'Gerät', advanced: true,
			fields: [
				{ key: 'entity', label: 'Gerät', type: 'entity' },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'color', label: 'Farbe', type: 'color' },
				{ key: 'over', label: 'Zählt als an ab', hint: 'Für Messwerte, z. B. 5 bei Watt', type: 'number', min: -100000, max: 100000 }
			]
		},
		{ key: 'colors', label: 'Farbe je Zustand', hint: 'z. B. „Pause“ in Gelb oder „Heizen“ in Rot', type: 'list', item: 'Zustand', say: (c) => c.state || '', fields: [{ key: 'state', label: 'Zustand', type: 'text' }, { key: 'color', label: 'Farbe', type: 'color' }], advanced: true },
		{ key: 'height', label: 'Höhe der Balken', type: 'number', min: 4, max: 60, start: 16, unit: 'px', advanced: true },
		{ key: 'icons', label: 'Symbole zeigen', type: 'toggle', on: true, when: (c) => !days(c), advanced: true },
		{ key: 'axis', label: 'Zeiten unten zeigen', type: 'toggle', on: true, advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
