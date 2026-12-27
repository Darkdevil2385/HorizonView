import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';

export default {
	type: 'map',
	name: 'Landkarte',
	icon: 'mdi:map-outline',
	help: 'Wo sind Personen, Handys und Autos gerade',
	group: 'Übersicht',
	words: 'karte standort gps position map personen tracker',
	component: Card,
	frame: false,
	create: () => ({ entities: find('person'), height: 300 }),
	suggest: (id, domain, a) => (domain === 'person' || (domain === 'device_tracker' && a.latitude !== undefined) ? { entities: [id], height: 300 } : undefined),
	fields: [
		{ key: 'entities', label: 'Personen und Geräte', hint: 'Das Kartenbild kommt von OpenFreeMap. Der Dienst sieht dabei, welche Gegend gezeigt wird.', type: 'entities', domains: ['person', 'device_tracker', 'zone'] },
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'height', label: 'Höhe', type: 'number', min: 160, max: 1000, step: 20, unit: 'px' },
		{ key: 'zoom', label: 'Vergrößerung', hint: 'Klein: ganze Stadt, groß: einzelne Straßen', type: 'number', min: 3, max: 18, advanced: true }
	]
} satisfies CardDef as CardDef;
