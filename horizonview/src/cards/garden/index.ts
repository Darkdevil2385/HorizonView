import { ha } from '$lib/ha/ha.svelte';
import { find, first } from '../find';
import type { CardDef, Field } from '../types';
import Card from './Card.svelte';
import More from './More.svelte';
import { pick } from './mower';

export const WATER = /bewaesser|bewässer|sprinkler|irrigation|water_?valve|garten.?ventil|rasenspreng|tropf/i;
const soil = () => find('sensor').filter((id) => ha.get(id)?.attributes.device_class === 'moisture' || (/boden|soil|pflanz|plant/.test(id) && ha.get(id)?.attributes.unit_of_measurement === '%'));
const MOWER_PARTS: [string, string][] = [['alert', 'Störungen'], ['next', 'Nächster Start'], ['progress', 'Fortschritt'], ['blades', 'Messer']];
const OWN: [key: string, label: string, domains: string[]][] = [
	['battery', 'Akku des Mähroboters', ['sensor']], ['error', 'Störung des Mähroboters', ['sensor']], ['next', 'Nächster Start', ['sensor', 'input_datetime']], ['progress', 'Fortschritt', ['sensor']], ['area', 'Gemähte Fläche', ['sensor']],
	['blades', 'Laufzeit der Messer', ['sensor']], ['bladeReset', 'Messer zurücksetzen', ['button', 'script']], ['zone', 'Zone', ['select', 'input_select']], ['height', 'Schnitthöhe', ['number']], ['schedule', 'Zeitplan an oder aus', ['switch', 'input_boolean']]
];
export default {
	type: 'garden',
	name: 'Garten',
	icon: 'mdi:sprout-outline',
	help: 'Mähroboter mit Störungen, Messern und Zeitplan, Bewässerung und wie feucht die Erde ist',
	group: 'Haushalt',
	words: 'mähroboter rasen bewässerung ventil pflanze bodenfeuchte gardena husqvarna worx landroid mammotion navimow segway messer garden mower water',
	component: Card,
	more: More,
	pick,
	create: () => ({ mower: first('lawn_mower') ?? '', water: [...find('valve'), ...find('switch', WATER)].slice(0, 6), soil: soil().slice(0, 6) }),
	suggest: (id, domain) => (domain === 'lawn_mower' ? { mower: id } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Garten' },
		{ key: 'mower', label: 'Mähroboter', type: 'entity', domains: ['lawn_mower', 'vacuum'] },
		{ key: 'show', label: 'Vom Mähroboter zeigen', hint: 'Es erscheint nur, was dein Mähroboter meldet.', type: 'chips', options: MOWER_PARTS, start: MOWER_PARTS.map((p) => p[0]), when: (c) => Boolean(c.mower) },
		{ key: 'bladeLife', label: 'Messer wechseln nach', hint: 'Leer: was dein Mähroboter vorgibt. Kennt er keine Grenze, zählt die Karte nur die Stunden.', type: 'number', min: 5, max: 1000, step: 5, unit: 'h', when: (c) => Boolean(c.mower) },
		{ key: 'water', label: 'Bewässerung', hint: 'Ventile oder Schalter', type: 'entities', domains: ['valve', 'switch', 'input_boolean'] },
		{ key: 'soil', label: 'Bodenfeuchte', type: 'entities', domains: ['sensor'] },
		{ key: 'dry', label: 'Zu trocken unter', type: 'number', min: 1, max: 99, start: 25, unit: '%', when: (c) => Boolean(c.soil?.length) },
		{ key: 'values', label: 'Weitere Werte', hint: 'z. B. Regen heute oder Füllstand der Zisterne', type: 'entities' },
		{ key: 'ask', label: 'Vor dem Bewässern nachfragen', type: 'toggle', advanced: true },
		...OWN.map(([key, label, domains]): Field => ({ key, label, hint: 'Leer: wird am Mähroboter gesucht.', type: 'entity', domains, when: (c) => Boolean(c.mower), advanced: true }))
	]
} satisfies CardDef as CardDef;
