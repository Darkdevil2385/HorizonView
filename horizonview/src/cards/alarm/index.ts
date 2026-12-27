import { armModes, MODES } from '$lib/entity/alarm';
import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import { first } from '../find';
import Card from './Card.svelte';

const modes = (c: Config) => armModes(ha.get(c.entity), MODES.map((m) => m[1])).map((m): [string, string] => [m[1], m[2]]);

export default {
	type: 'alarm',
	name: 'Alarmanlage',
	icon: 'mdi:shield-home-outline',
	help: 'Scharf und unscharf schalten, mit Tastenfeld für den Code',
	group: 'Sicherheit',
	words: 'alarm sicherheit code tastenfeld scharf',
	component: Card,
	create: () => ({ entity: first('alarm_control_panel') ?? '' }),
	suggest: (id, domain) => (domain === 'alarm_control_panel' ? { entity: id } : undefined),
	fields: [
		{ key: 'entity', label: 'Alarmanlage', type: 'entity', domains: ['alarm_control_panel'] },
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'sensors', label: 'Fenster und Türen', hint: 'Was offen ist, steht auf der Karte, bevor du scharf schaltest.', type: 'entities', domains: ['binary_sensor', 'cover', 'lock'] },
		{ key: 'ask', label: 'Nachfragen, wenn etwas offen ist', type: 'toggle', on: true, when: (c) => c.sensors?.length > 0 },
		{ key: 'modes', label: 'Arten zum Scharfschalten', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', from: modes, start: (c) => armModes(ha.get(c.entity)).map((m) => m[1]) },
		{ key: 'keys', label: 'Tastenfeld', type: 'select', options: [['', 'Immer zeigen'], ['later', 'Erst beim Schalten']] },
		{ key: 'since', label: 'Seit wann zeigen', type: 'toggle' },
		{ key: 'by', label: 'Zeigen, wer geschaltet hat', hint: 'Nur wenn die Anlage das meldet.', type: 'toggle' },
		{ key: 'history', label: 'Letzte Ereignisse zeigen', type: 'toggle' }
	]
} satisfies CardDef as CardDef;
