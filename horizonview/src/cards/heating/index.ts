import { ha } from '$lib/ha/ha.svelte';
import { here } from '../device';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { pick } from './find';
import More from './More.svelte';

const PARTS: [string, string][] = [['outside', 'Außentemperatur'], ['pressure', 'Wasserdruck'], ['modulation', 'Leistung in Prozent'], ['cop', 'Arbeitszahl'], ['today', 'Verbrauch heute']];

export default {
	type: 'heating',
	name: 'Heizungsanlage',
	icon: 'mdi:water-boiler',
	help: 'Heizkessel oder Wärmepumpe: Vorlauf, Rücklauf, Warmwasser, Betriebsart und Störungen',
	group: 'Haushalt',
	words: 'heizung heizkessel wärmepumpe warmwasser boiler therme vorlauf rücklauf viessmann vicare vaillant bosch buderus daikin altherma luxtronik mitsubishi melcloud wolf tado nibe opentherm stiebel gas störung druck',
	component: Card,
	more: More,
	pick,
	create: () => pick.find(here())[0]?.config ?? {},
	suggest: (id, domain) => {
		if (domain !== 'water_heater') return;
		const device = ha.registry.get(id)?.device_id;
		const home = here();
		return device ? pick.from(device, [id], home) : { heater: id };
	},
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Heizungsanlage' },
		{ key: 'parts', label: 'Das zeigen', hint: 'Es erscheint nur, was deine Heizung meldet.', type: 'chips', options: PARTS, start: PARTS.map((p) => p[0]) },
		{ key: 'low', label: 'Wasserdruck zu niedrig unter', type: 'number', min: 0.3, max: 3, step: 0.1, start: 1, unit: 'bar', when: (c) => Boolean(c.pressure) },
		{ key: 'change', label: 'Warmwasser auf der Karte verstellen', type: 'toggle', on: true, when: (c) => Boolean(c.heater) },
		{ key: 'flow', label: 'Vorlauf', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'back', label: 'Rücklauf', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'water', label: 'Warmwasser-Temperatur', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'heater', label: 'Warmwasser zum Einstellen', type: 'entity', domains: ['water_heater'], advanced: true },
		{ key: 'boost', label: 'Einmal Warmwasser machen', type: 'entity', domains: ['button', 'switch', 'script'], advanced: true },
		{ key: 'charging', label: 'Warmwasser wird gemacht', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'mode', label: 'Betriebsart', type: 'entity', domains: ['select', 'input_select'], advanced: true },
		{ key: 'climate', label: 'Heizkreis', type: 'entity', domains: ['climate'], advanced: true },
		{ key: 'burner', label: 'Brenner', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'compressor', label: 'Verdichter der Wärmepumpe', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'phase', label: 'Betriebszustand', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'modulation', label: 'Leistung in Prozent', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'pressure', label: 'Wasserdruck', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'fault', label: 'Störung (an oder aus)', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'error', label: 'Fehlercode', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'outside', label: 'Außentemperatur', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'pump', label: 'Heizkreispumpe', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'cop', label: 'Arbeitszahl', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'today', label: 'Verbrauch heute', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'values', label: 'Weitere Werte', type: 'entities', advanced: true }
	]
} satisfies CardDef as CardDef;
