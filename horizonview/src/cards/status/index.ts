import { headFields } from '$lib/head';
import type { Config } from '$lib/types';
import type { CardDef, Field } from '../types';
import Card from './Card.svelte';

const START = ['lights', 'open', 'persons', 'climate', 'weather'];
const wants = (key: string) => (c: Config) => (c.show ?? START).includes(key);
/** Dieselben Felder wie in der Kopfzeile, nur mit eigener Vorauswahl */
const shared = (key: string): Field => ({ ...headFields.find((f) => f.key === key)!, when: wants(key) });

export default {
	type: 'status',
	name: 'Status-Leiste',
	icon: 'mdi:label-multiple-outline',
	help: 'Kleine Marken: Lichter an, Fenster offen, wer zuhause ist und eigene Werte',
	group: 'Übersicht',
	words: 'chips badges mushroom pillen kopfzeile überblick anzahl offen an marken',
	component: Card,
	frame: false,
	compact: true,
	create: () => ({ show: START }),
	fields: [
		{ key: 'show', label: 'Was die Karte zeigt', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', start: START, options: (headFields[0] as Extract<Field, { type: 'chips' }>).options!.filter(([id]) => !['search', 'quick', 'announce'].includes(id)) },
		{
			key: 'values', label: 'Eigene Werte', type: 'list', item: 'Wert', when: wants('values'),
			fields: [
				{ key: 'entity', label: 'Gerät', hint: 'Optional. Ohne Gerät führt die Marke nur ihre Aktion aus.', type: 'entity' },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'action', label: 'Beim Tippen', type: 'action' },
				{ key: 'color', label: 'Farbe, wenn aktiv', type: 'color' },
				{ key: 'state', label: 'Zustand anzeigen', type: 'toggle', on: true },
				{ key: 'only', label: 'Nur zeigen, wenn an oder offen', type: 'toggle', when: (c) => Boolean(c.entity) }
			]
		},
		{ key: 'calm', label: 'Auch zeigen, wenn alles aus oder zu ist', type: 'toggle', on: true, when: (c) => ['lights', 'open', 'locks'].some((x) => wants(x)(c)) },
		{ key: 'look', label: 'Aussehen', type: 'select', options: [['', 'Einzelne Marken'], ['bar', 'Zusammen in einer Leiste'], ['plain', 'Ohne Hintergrund']] },
		{ key: 'align', label: 'Ausrichtung', type: 'select', options: [['', 'Links'], ['center', 'Mitte'], ['right', 'Rechts'], ['spread', 'Verteilt']] },
		{ key: 'size', label: 'Größe', type: 'select', options: [['small', 'Klein'], ['', 'Normal'], ['large', 'Groß']] },
		{ key: 'weather', label: 'Wetter von', hint: 'Leer: wie in der Kopfzeile', type: 'entity', domains: ['weather'], when: wants('weather'), advanced: true },
		{ key: 'climate', label: 'Innentemperatur von', hint: 'Leer: wie in der Kopfzeile', type: 'entity', domains: ['climate'], when: wants('climate'), advanced: true },
		{ ...shared('persons'), advanced: true },
		{ ...shared('power'), advanced: true },
		{ ...shared('soc'), advanced: true },
		{ key: 'hide', label: 'Diese Geräte nicht mitzählen', type: 'entities', when: (c) => ['lights', 'open', 'active', 'locks'].some((x) => wants(x)(c)), advanced: true }
	]
} satisfies CardDef as CardDef;
