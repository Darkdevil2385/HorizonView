import { GROUPS, MODES } from '$lib/entity/climate';
import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import { first } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';
import Remember from './Remember.svelte';

const modes = (c: Config) => ((ha.get(c.entity)?.attributes.hvac_modes ?? []) as string[]).map((m): [string, string] => [m, MODES[m]?.[0] ?? m]);
const groups = (c: Config) => GROUPS.filter((g) => (ha.get(c.entity)?.attributes[g.list]?.length ?? 0) > 1).map((g): [string, string] => [g.key, g.name]);

export default {
	type: 'climate',
	name: 'Klima',
	icon: 'mdi:thermostat',
	help: 'Heizung oder Klimaanlage mit Drehregler, eigener Schnellwahl und Verlauf',
	group: 'Steuern',
	words: 'heizung thermostat klimaanlage temperatur kühlen',
	component: Card,
	more: More,
	create: () => ({ entity: first('climate') ?? '' }),
	suggest: (id, domain) => (domain === 'climate' ? { entity: id } : undefined),
	fields: [
		{ key: 'entity', label: 'Heizung oder Klimaanlage', type: 'entity', domains: ['climate'] },
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'view', label: 'Temperatur einstellen mit', type: 'select', options: [['', 'Drehregler'], ['buttons', 'Plus und Minus'], ['slider', 'Schieberegler']] },
		{ key: 'modes', label: 'Betriebsarten', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', from: modes, start: (c) => modes(c).map((m) => m[0]) },
		{ key: 'remember', label: 'Schnellwahl', hint: 'Stelle die Klimaanlage so ein, wie du sie öfter brauchst, z. B. für die Nacht. Dann hier merken.', type: 'custom', component: Remember },
		{
			key: 'quick', label: 'Gemerkte Einstellungen', type: 'list', item: 'Schnellwahl',
			fields: [
				{ key: 'name', label: 'Name', type: 'text', placeholder: 'z. B. Nacht' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'color', label: 'Farbe', type: 'color' },
				{ key: 'mode', label: 'Betriebsart', type: 'select', options: [['', 'Nicht ändern'], ['off', 'Aus'], ['heat', 'Heizen'], ['cool', 'Kühlen'], ['heat_cool', 'Automatik (Heizen und Kühlen)'], ['auto', 'Automatik'], ['dry', 'Trocknen'], ['fan_only', 'Lüften']] },
				{ key: 'temperature', label: 'Temperatur', type: 'number', min: 5, max: 35, step: 0.5, unit: '°C', hint: 'Leer: nicht ändern', when: (c) => c.mode !== 'off' },
				...GROUPS.map((g) => ({ key: g.key, label: g.name, type: 'text' as const, hint: 'Leer: nicht ändern', advanced: true }))
			]
		},
		{ key: 'extras', label: 'Lüfter und Programme zeigen', type: 'toggle', on: true },
		{ key: 'groups', label: 'Davon zeigen', type: 'chips', from: groups, start: GROUPS.map((g) => g.key), when: (c) => c.extras !== false },
		{ key: 'trend', label: 'Temperaturverlauf zeigen', type: 'toggle' },
		{ key: 'sensor', label: 'Sensor für den Verlauf', hint: 'Leer: wird am selben Gerät gesucht', type: 'entity', domains: ['sensor'], class: 'temperature', when: (c) => c.trend === true },
		{ key: 'hours', label: 'Zeitraum', type: 'number', min: 1, max: 720, start: 24, unit: 'h', when: (c) => c.trend === true },
		{ key: 'values', label: 'Weitere Werte', hint: 'z. B. der Stromverbrauch von heute', type: 'entities', domains: ['sensor', 'binary_sensor'], advanced: true },
		{ key: 'humidity', label: 'Sensor für Luftfeuchte', type: 'entity', domains: ['sensor'], class: 'humidity', advanced: true },
		{ key: 'outdoor', label: 'Sensor für draußen', type: 'entity', domains: ['sensor'], class: 'temperature', advanced: true },
		{ key: 'window', label: 'Fensterkontakt', hint: 'Steht das Fenster offen, zeigt die Karte es an.', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'linked', label: 'Geräte am selben Außengerät', hint: 'Sie wechseln mit, weil ein Außengerät nicht gleichzeitig heizen und kühlen kann.', type: 'entities', domains: ['climate'], advanced: true },
		{ key: 'min', label: 'Kälteste Einstellung', hint: 'Leer: was das Gerät erlaubt', type: 'number', min: 5, max: 35, step: 0.5, unit: '°C', advanced: true },
		{ key: 'max', label: 'Wärmste Einstellung', hint: 'Leer: was das Gerät erlaubt', type: 'number', min: 5, max: 35, step: 0.5, unit: '°C', advanced: true },
		{ key: 'step', label: 'Schritt beim Verstellen', hint: 'Leer: was das Gerät vorgibt', type: 'number', min: 0.1, max: 5, step: 0.1, unit: '°C', advanced: true },
		{ key: 'names', label: 'Namen unter den Betriebsarten', type: 'toggle', on: true, advanced: true },
		{ key: 'icon', label: 'Symbol', type: 'icon', advanced: true }
	]
} satisfies CardDef as CardDef;
