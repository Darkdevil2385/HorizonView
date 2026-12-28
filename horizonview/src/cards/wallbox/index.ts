import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import { devicesOf, here } from '../device';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { isWallbox, pick } from './find';
import { modeName } from './logic';
import More from './More.svelte';

const modes = (c: Config) => ((ha.get(c.mode)?.attributes.options ?? []) as string[]).map((o, _, all): [string, string] => [o, modeName(o, all)]);
const PARTS: [string, string][] = [['session', 'Diese Ladung'], ['soc', 'Akku im Auto'], ['left', 'Restladezeit'], ['total', 'Gesamt geladen']];

export default {
	type: 'wallbox',
	name: 'Wallbox',
	icon: 'mdi:ev-station',
	help: 'Laden starten und stoppen, Stromstärke, Lademodus wie Solarladen und was geladen wurde',
	group: 'Energie',
	words: 'günstig laden strompreis preisgrenze zeitplan laden elektroauto ladestation solarladen überschuss go-e goe easee evcc openwb zaptec keba zappi myenergi pulsar peblar ohme tesla wall connector charger strom',
	component: Card,
	more: More,
	pick,
	create: () => pick.find(here())[0]?.config ?? { name: 'Wallbox' },
	suggest: (id) => {
		const device = ha.registry.get(id)?.device_id;
		const home = here();
		const ids = device ? (devicesOf(home).get(device) ?? []) : [];
		return device && ids.length && isWallbox(device, ids, home) ? pick.from(device, ids, home) : undefined;
	},
	fields: [
		{ key: 'name', label: 'Name', type: 'text', placeholder: 'Wallbox' },
		{ key: 'image', label: 'Bild vom Auto', hint: 'Leer: ein Symbol', type: 'image', placeholder: '/local/auto.png' },
		{ key: 'modes', label: 'Lademodi', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', from: modes, start: (c) => modes(c).map((m) => m[0]), when: (c) => Boolean(c.mode) },
		{ key: 'parts', label: 'Das zeigen', hint: 'Es erscheint nur, was deine Wallbox meldet.', type: 'chips', options: PARTS, start: ['session', 'soc', 'left', 'total'] },
		{ key: 'slider', label: 'Regler für die Stromstärke', type: 'toggle', on: true, when: (c) => Boolean(c.limit) },
		{ key: 'plan', label: 'Günstig laden auf der Karte zeigen', hint: 'Einrichten kannst du es im Fenster der Karte. Hier steht dann, wann geladen wird.', type: 'toggle', on: true },
		{ key: 'ask', label: 'Vor dem Starten und Stoppen nachfragen', type: 'toggle' },
		{ key: 'status', label: 'Status der Wallbox', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'charging', label: 'Lädt gerade', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'plug', label: 'Auto angesteckt', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'power', label: 'Ladeleistung', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'session', label: 'Geladen seit dem Anstecken', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'total', label: 'Gesamt geladen', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'limit', label: 'Stromstärke', type: 'entity', domains: ['number', 'input_number'], advanced: true },
		{ key: 'mode', label: 'Lademodus', type: 'entity', domains: ['select', 'input_select'], advanced: true },
		{ key: 'switch', label: 'Schalter zum Laden', hint: 'An heißt: es wird geladen.', type: 'entity', domains: ['switch', 'input_boolean'], advanced: true },
		{ key: 'start', label: 'Laden starten', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'stop', label: 'Laden beenden', type: 'entity', domains: ['button', 'script'], advanced: true },
		{ key: 'hold', label: 'Schalter zum Pausieren', hint: 'An heißt: das Laden macht Pause.', type: 'entity', domains: ['switch'], advanced: true },
		{ key: 'force', label: 'Laden erzwingen (go-e)', type: 'entity', domains: ['select'], advanced: true },
		{ key: 'soc', label: 'Akku im Auto', hint: 'Weiß die Wallbox das nicht, wähle den Akkustand deines Autos.', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'target', label: 'Laden bis', type: 'entity', domains: ['number', 'select'], advanced: true },
		{ key: 'left', label: 'Restladezeit', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'error', label: 'Störung', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'fault', label: 'Störung (an oder aus)', type: 'entity', domains: ['binary_sensor'], advanced: true },
		{ key: 'values', label: 'Weitere Werte', type: 'entities', advanced: true }
	]
} satisfies CardDef as CardDef;
