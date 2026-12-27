import { ha } from '$lib/ha/ha.svelte';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import More from './More.svelte';
import { here } from '../device';
import { pick } from './find';
import { detectVehicle, PROFILES } from './profiles';

/** Erst die bekannten Marken, sonst alles, was Kilometer zählt oder eine Reichweite hat */
const known = () => {
	const found = detectVehicle(ha.ids());
	return Object.keys(found).length ? { name: 'Auto', ...found } : undefined;
};

export default {
	type: 'vehicle',
	name: 'Auto',
	icon: 'mdi:car',
	help: 'Akku, Tank, Reichweite, Türen, Laden und Klima',
	group: 'Haushalt',
	words: 'fahrzeug cupra audi vw seat skoda tesla bmw mercedes hyundai kia renault volvo elektroauto laden garage',
	component: Card,
	more: More,
	pick,
	create: () => known() ?? pick.find(here())[0]?.config ?? { name: 'Auto' },
	suggest: (id) => (Object.values(PROFILES).some((p) => p.detect.test(id)) ? known() : pick.find(here()).find((f) => f.device === ha.registry.get(id)?.device_id)?.config),
	fields: [
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'image', label: 'Bild', type: 'image', placeholder: '/local/auto.png' },
		{ key: 'profile', label: 'Marke', hint: 'Diese Marken laufen ohne weitere Angaben. Für alle anderen wählst du oben dein Gerät.', type: 'select', options: [['', 'Automatisch'], ...Object.entries(PROFILES).map(([id, p]): [string, string] => [id, p.name]), ['none', 'Andere Marke']] },
		{ key: 'map', label: 'Standort auf der Karte', hint: 'Das Kartenbild kommt von OpenFreeMap. Der Dienst sieht dabei, welche Gegend gezeigt wird.', type: 'toggle' },
		{ key: 'soc', label: 'Akkustand', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'fuel', label: 'Tankfüllung', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'range', label: 'Reichweite', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'odometer', label: 'Kilometerstand', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'lock', label: 'Schloss', type: 'entity', domains: ['lock', 'binary_sensor'], advanced: true },
		{ key: 'openings', label: 'Türen und Fenster', type: 'entities', domains: ['binary_sensor'], advanced: true },
		{ key: 'plug', label: 'Ladekabel', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'charging', label: 'Ladezustand', type: 'entity', domains: ['sensor', 'binary_sensor'], advanced: true },
		{ key: 'power', label: 'Ladeleistung', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'chargeLeft', label: 'Restladezeit', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'chargeStart', label: 'Laden starten', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'chargeStop', label: 'Laden beenden', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'target', label: 'Ladeziel', type: 'entity', domains: ['number'], advanced: true },
		{ key: 'climate', label: 'Klima-Zustand', type: 'entity', domains: ['sensor', 'binary_sensor'], advanced: true },
		{ key: 'climateStart', label: 'Klima starten', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'climateStop', label: 'Klima beenden', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'climateTemp', label: 'Klima-Temperatur', type: 'entity', domains: ['number'], advanced: true },
		{ key: 'tracker', label: 'Standort', type: 'entity', domains: ['device_tracker', 'person'], advanced: true },
		{ key: 'outside', label: 'Außentemperatur', type: 'entity', domains: ['sensor', 'weather'], advanced: true }
	]
} satisfies CardDef as CardDef;
