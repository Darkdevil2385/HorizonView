import type { CardDef } from '../types';
import Card from './Card.svelte';
import { FACTS, FACTS_START } from './facts';
import More from './More.svelte';

export default {
	type: 'sun',
	name: 'Sonne und Mond',
	icon: 'mdi:weather-sunset',
	help: 'Wo die Sonne gerade steht, wie lange es noch hell ist und wie der Mond heute aussieht',
	group: 'Übersicht',
	words: 'sonnenaufgang sonnenuntergang sonnenstand sonnenbogen dämmerung tageslicht mondphase vollmond neumond goldene stunde horizont',
	component: Card,
	more: More,
	create: () => ({}),
	suggest: (_, domain) => (domain === 'sun' ? {} : undefined),
	fields: [
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Sonne und Mond'], ['sun', 'Nur die Sonne'], ['moon', 'Nur der Mond']] },
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'facts', label: 'Darunter zeigen', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', options: FACTS, start: FACTS_START }
	]
} satisfies CardDef as CardDef;
