import { t } from '$lib/i18n';
import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import { first } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';
import { BUTTONS, can, mapOf, partOf, PARTS, read, roomsFor, SETTINGS, stationOf, VALUES } from './robot.svelte';

/** Nur anbieten, was dieser Sauger hat. Vor der Wahl eines Saugers alles. */
const known = (c: Config, domain: string, list: readonly (readonly [string, string, ...string[]])[]) =>
	list.filter(([key]) => (key === 'locate' ? can(read(c.entity, c.entity), 'locate') : read(c.entity, domain === 'button' ? stationOf(String(c.entity ?? ''), key) : partOf(String(c.entity ?? ''), domain, key)))).map(([key, name]): [string, string] => [key, name]);
const rooms = (c: Config) => (c.entity ? roomsFor(c.entity, read(c.entity, mapOf(c.entity, c.map)), read(c.entity, c.entity)).map((r): [string, string] => [String(r.id), r.name]) : []);

export default {
	type: 'vacuum',
	name: 'Saugroboter',
	icon: 'mdi:robot-vacuum',
	help: 'Räume direkt auf der Karte antippen, Einstellungen und Verschleiß. Überbrückt kurze Ausfälle der Verbindung.',
	group: 'Haushalt',
	words: 'staubsauger sauger wischen dreame roborock ecovacs deebot xiaomi roomba irobot shark eufy tapo switchbot samsung tuya narwal',
	component: Card,
	more: More,
	create: () => ({ entity: first('vacuum') ?? '' }),
	suggest: (id, domain) => (domain === 'vacuum' ? { entity: id } : undefined),
	fields: [
		{ key: 'entity', label: 'Saugroboter', type: 'entity', domains: ['vacuum'] },
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Modern'], ['plain', 'Schlicht']] },
		{ key: 'layout', label: 'Karte und Knöpfe', hint: 'Von selbst: nebeneinander, sobald genug Platz ist', type: 'select', options: [['', 'Von selbst'], ['side', 'Nebeneinander'], ['top', 'Untereinander']], when: (c) => c.view !== 'plain' && c.showMap !== false },
		{ key: 'showMap', label: 'Karte zeigen', type: 'toggle', on: true },
		{ key: 'mapHeight', label: 'Höhe der Karte', type: 'number', min: 80, max: 700, step: 10, start: 340, unit: 'px', when: (c) => c.showMap !== false && c.view !== 'plain' },
		{ key: 'mapHeight', label: 'Höhe der Karte', type: 'number', min: 80, max: 700, step: 10, start: 240, unit: 'px', when: (c) => c.showMap !== false && c.view === 'plain' },
		{ key: 'showRooms', label: 'Räume zeigen', type: 'toggle', on: true },
		{ key: 'rooms', label: 'Diese Räume', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', from: rooms, start: (c) => rooms(c).map((r) => r[0]), when: (c) => c.showRooms !== false },
		{ key: 'repeat', label: 'Anzahl der Durchgänge wählen', hint: 'Erscheint, sobald ein Raum gewählt ist. Geht mit Dreame, Roborock, Xiaomi, Ecovacs und Eufy.', type: 'toggle', when: (c) => c.showRooms !== false },
		{ key: 'settings', label: 'Einstellungen auf der Karte', type: 'chips', from: (c) => known(c, 'select', SETTINGS), start: ['cleaning_mode', 'suction_level', 'mop_pad_humidity', 'cleaning_route'] },
		{ key: 'values', label: 'Werte', hint: 'Ohne Auswahl: beim Reinigen Raum, Fläche, Dauer und Fortschritt', type: 'chips', from: (c) => known(c, 'sensor', VALUES) },
		{ key: 'buttons', label: 'Weitere Knöpfe', type: 'chips', from: (c) => known(c, 'button', BUTTONS) },
		{ key: 'wear', label: 'Verschleiß zeigen', type: 'select', options: [['', 'Wenn es bald so weit ist'], ['always', 'Immer'], ['off', 'Nie']] },
		{ key: 'wearFrom', label: 'Bald heißt ab', type: 'number', min: 1, max: 99, start: 20, unit: '%', when: (c) => !c.wear, advanced: true },
		{ key: 'life', label: 'Lebensdauer der Teile', hint: 'Nur nötig, wenn dein Sauger Stunden statt Prozent meldet und die Anzeige nicht passt. Wie lange ein neues Teil hält, steht in der App des Herstellers.', type: 'list', item: 'Teil', say: (x) => [t(PARTS.find((p) => p[0] === x.part)?.[1] ?? 'Teil'), x.hours ? `${x.hours} h` : ''].filter(Boolean).join(' · '), create: () => ({ part: 'main_brush_left' }), fields: [{ key: 'part', label: 'Teil', type: 'select', options: PARTS.map((p): [string, string] => [p[0], p[1]]) }, { key: 'hours', label: 'Hält neu', type: 'number', min: 1, max: 5000, step: 10, unit: 'h' }], when: (c) => c.wear !== 'off', advanced: true },
		{ key: 'alerts', label: 'Störungen und leere Tanks melden', type: 'toggle', on: true, advanced: true },
		{ key: 'grace', label: 'Ausfälle melden nach', hint: 'Bis dahin zeigt die Karte den letzten Stand.', type: 'number', min: 0, max: 120, start: 5, unit: 'min', advanced: true },
		{ key: 'map', label: 'Karte', hint: 'Wird meist von selbst gefunden.', type: 'entity', domains: ['camera', 'image'], advanced: true },
		{ key: 'icon', label: 'Symbol', type: 'icon', advanced: true }
	]
} satisfies CardDef as CardDef;
