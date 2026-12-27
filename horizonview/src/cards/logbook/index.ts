import type { CardDef } from '../types';
import { find } from '../find';
import { ha } from '$lib/ha/ha.svelte';
import Card from './Card.svelte';

const DOORS = ['door', 'window', 'garage_door', 'opening', 'motion', 'occupancy'];
export default {
	type: 'logbook',
	name: 'Logbuch',
	icon: 'mdi:history',
	help: 'Wann ging welche Tür auf, wer hat was geschaltet',
	group: 'Übersicht',
	words: 'aktivität verlauf ereignisse protokoll history',
	component: Card,
	create: () => ({ entities: [...find('lock'), ...find('binary_sensor').filter((id) => DOORS.includes(ha.get(id)?.attributes.device_class ?? ''))].slice(0, 6), hours: 24 }),
	suggest: (id, domain) => (['lock', 'binary_sensor', 'cover', 'person'].includes(domain) ? { entities: [id], hours: 24 } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'entities', label: 'Geräte', type: 'entities' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Liste'], ['timeline', 'Zeitstrahl'], ['last', 'Nur das Letzte je Gerät']] },
		{ key: 'hours', label: 'Zeitraum', type: 'number', min: 1, max: 168, start: 24, unit: 'h' },
		{ key: 'onlyOn', label: 'Nur wenn etwas an- oder aufgeht', hint: 'Lässt „Aus“, „Zu“ und „Verriegelt“ weg.', type: 'toggle' },
		{ key: 'cause', label: 'Zeigen, wer oder was es war', hint: 'z. B. eine Automation oder eine Person. Nur wenn Home Assistant es weiß.', type: 'toggle', on: true },
		{ key: 'time', label: 'Zeitangabe', type: 'select', options: [['', 'vor 5 Min'], ['clock', 'Uhrzeit']], when: (c) => c.view !== 'timeline' },
		{ key: 'limit', label: 'Höchstens anzeigen', type: 'number', min: 1, max: 200, start: 60 },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
