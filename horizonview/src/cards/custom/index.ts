import type { CardDef } from '../types';
import Card from './Card.svelte';

/** Hülle für Karten aus eigenem Code. `kind` sagt, welche; Felder und Name stehen in `$lib/custom.svelte`. */
export default {
	type: 'custom',
	name: 'Eigene Karte',
	icon: 'mdi:code-tags',
	help: 'Aus deinem eigenen Code',
	group: 'Freies',
	component: Card,
	frame: false,
	fields: []
} satisfies CardDef as CardDef;
