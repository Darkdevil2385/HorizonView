import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import More from './More.svelte';

export default {
	type: 'covers',
	name: 'Rollos',
	icon: 'mdi:window-shutter',
	help: 'Rollos, Vorhänge, Jalousien und Tore mit Position und festen Stufen',
	group: 'Steuern',
	words: 'zeiten uhrzeit automatik sonnenuntergang rolladen vorhang jalousie markise tor garage fenster',
	component: Card,
	entries: { key: 'covers', min: 230 },
	more: More,
	create: () => ({ covers: find('cover').map((entity) => ({ entity })), times: true }),
	suggest: (id, domain) => (domain === 'cover' ? { covers: [{ entity: id }] } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Rollos' },
		{
			key: 'covers',
			label: 'Rollos',
			type: 'list',
			item: 'Rollo',
			fields: [
				{ key: 'entity', label: 'Rollo', type: 'entity', domains: ['cover'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'look', label: 'Aussehen', type: 'select', options: [['', 'Automatisch'], ['shutter', 'Rollo'], ['curtain', 'Vorhang'], ['gate', 'Garage oder Tor']] },
				{ key: 'window', label: 'Fensterkontakt', hint: 'Steht das Fenster offen, zeigt die Karte es an.', type: 'entity', domains: ['binary_sensor'] },
				{ key: 'ask', label: 'Vor dem Öffnen nachfragen', hint: 'Gilt auf dieser Karte, z. B. für das Garagentor.', type: 'toggle' },
				{ key: 'temperature', label: 'Temperatursensor', type: 'entity', domains: ['sensor'], class: 'temperature', advanced: true }
			]
		},
		{ key: 'view', label: 'Steuern mit', type: 'select', options: [['', 'Bild zum Ziehen'], ['slider', 'Schieberegler'], ['buttons', 'Nur Knöpfe']] },
		{ key: 'stops', label: 'Feste Positionen', hint: '0 % ist zu, 100 % ist offen. Nur bei Rollos, die eine Position kennen.', type: 'chips', options: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p): [string, string] => [String(p), `${p} %`]) },
		{ key: 'columns', label: 'Nebeneinander', hint: 'Ohne Angabe so viele, wie hinpassen.', type: 'number', min: 1, max: 6 },
		{ key: 'all', label: 'Knöpfe für alle zusammen', type: 'toggle', on: true },
		{ key: 'times', label: 'Zeiten auf der Karte zeigen', hint: 'Wann die Rollos heute fahren. Einstellen über die Uhr auf der Karte.', type: 'toggle' },
		{ key: 'schedule', label: 'Sensor für die Zeiten', hint: 'Aus der Integration „Horizon Shutters“. Wird von selbst gefunden.', type: 'entity', domains: ['sensor'], advanced: true }
	]
} satisfies CardDef as CardDef;
