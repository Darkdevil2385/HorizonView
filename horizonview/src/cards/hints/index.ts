import { KINDS } from '$lib/hints/find';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { hintsOf } from './logic';
import { hints } from '$lib/hints/hints.svelte';
import { ha } from '$lib/ha/ha.svelte';

export default {
	type: 'hints',
	name: 'Hinweise',
	icon: 'mdi:bell-ring-outline',
	help: 'Was gerade wichtig ist: offenes Tor, fertige Wäsche, schwache Batterien. Mit passendem Knopf.',
	group: 'Übersicht',
	words: 'meldungen benachrichtigungen warnung wichtig offen fertig batterie störung',
	component: Card,
	hidden: (c) => c.empty === 'hide' && !hintsOf(hints.list, c).length && !(c.notices !== false && ha.notices.length),
	create: () => ({}),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Hinweise' },
		{ key: 'empty', label: 'Wenn nichts ist', type: 'select', options: [['', '„Alles in Ordnung“ zeigen'], ['hide', 'Karte ausblenden']] },
		{ key: 'only', label: 'Nur diese zeigen', hint: 'Ohne Auswahl alle. Welche es überhaupt gibt, stellst du in den Einstellungen unter „Hinweise“ ein.', type: 'chips', options: KINDS },
		{ key: 'notices', label: 'Meldungen aus Home Assistant', type: 'toggle', on: true },
		{ key: 'limit', label: 'Höchstens anzeigen', type: 'number', min: 1, max: 20 }
	]
} satisfies CardDef as CardDef;
