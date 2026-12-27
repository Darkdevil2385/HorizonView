import type { CardDef } from '../types';
import Card from './Card.svelte';

/** Platzhalter aus der Übernahme: `kind` ist der alte Typ, `original` die alte Einstellung */
export default {
	type: 'legacy',
	name: 'Aus altem Horizon',
	icon: 'mdi:puzzle-outline',
	help: 'Noch nicht unterstützte Karte aus der Übernahme',
	group: 'Freies',
	component: Card,
	fields: []
} satisfies CardDef as CardDef;
