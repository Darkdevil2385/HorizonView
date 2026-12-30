import { SOUNDS } from '$lib/shared/sound';
import { shared } from '$lib/shared/shared.svelte';
import { ha } from '$lib/ha/ha.svelte';
import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';
import Receiver from './Receiver.svelte';
import { samples } from './samples';

export default {
	type: 'timer',
	name: 'Timer',
	icon: 'mdi:timer-outline',
	help: 'Küchentimer für alle Geräte im Haus, mit Ton und Nachricht ans Handy',
	group: 'Haushalt',
	words: 'küchentimer eieruhr kurzzeitwecker wecker stoppuhr kochen backen countdown',
	component: Card,
	more: More,
	hidden: (c) => c.empty === 'hide' && !(c.own !== false && shared.seen(c).length) && !((c.entities ?? []) as string[]).some((id) => ['active', 'paused'].includes(ha.get(id)?.state ?? '')),
	create: () => ({ presets: samples(), entities: find('timer').slice(0, 4) }),
	suggest: (id, domain) => (domain === 'timer' ? { entities: [id], own: false } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Timer' },
		{
			key: 'presets', label: 'Schnellwahl', hint: 'Antippen startet den Timer sofort.', type: 'list', item: 'Timer', when: (c) => c.own !== false,
			fields: [
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'minutes', label: 'Minuten', type: 'number', min: 0, max: 1439, start: 0 },
				{ key: 'seconds', label: 'Sekunden', type: 'number', min: 0, max: 59, start: 0, step: 5 },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'color', label: 'Farbe', type: 'color' }
			],
			create: () => ({ minutes: 5 })
		},
		{ key: 'view', label: 'Laufende Timer', type: 'select', options: [['', 'Als Ringe'], ['list', 'Als Liste'], ['bars', 'Als Balken']] },
		{ key: 'sound', label: 'Ton', hint: 'Gilt für das ganze Dashboard. Klingeln kann ein Gerät erst, wenn darauf einmal getippt wurde.', type: 'select', options: SOUNDS },
		{ key: 'volume', label: 'Lautstärke', type: 'number', min: 5, max: 100, start: 70, step: 5, unit: '%', when: (c) => c.sound !== 'none' },
		{ key: 'ring', label: 'So lange klingeln', type: 'number', min: 5, max: 600, start: 60, step: 5, unit: 's', when: (c) => c.sound !== 'none', advanced: true },
		{ key: 'notify', label: 'Nachricht ans Handy', hint: 'Kommt auch an, wenn kein Dashboard offen ist.', type: 'custom', component: Receiver, when: (c) => c.own !== false },
		{ key: 'custom', label: 'Eigene Dauer eingeben', type: 'toggle', on: true, when: (c) => c.own !== false, advanced: true },
		{ key: 'entities', label: 'Timer aus Home Assistant', hint: 'Diese kannst du auch in Automationen verwenden.', type: 'entities', domains: ['timer'], advanced: true },
		{ key: 'own', label: 'Timer von HorizonView zeigen', type: 'toggle', on: true, advanced: true },
		{ key: 'voice', label: 'Gesprochene Timer zeigen', hint: 'Die du einem Sprachgerät von Home Assistant ansagst. Klingeln tut das Gerät selbst.', type: 'toggle', on: true, when: (c) => c.own !== false && find('timer_list').length > 0, advanced: true },
		{ key: 'plus', label: 'Verlängern um', type: 'number', min: 1, max: 60, start: 1, unit: 'min', advanced: true },
		{ key: 'empty', label: 'Wenn nichts läuft', type: 'select', options: [['', 'Schnellwahl zeigen'], ['hide', 'Karte ausblenden']], advanced: true },
		{ key: 'color', label: 'Farbe', type: 'color', advanced: true }
	]
} satisfies CardDef as CardDef;
