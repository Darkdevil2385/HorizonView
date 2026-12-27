import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import { here } from '../device';
import { pick } from './find';
import { lineFields } from '../graph/lines';
import Card from './Card.svelte';
import More from './More.svelte';

const graph = (c: Config) => c.view === 'graph';

const detect = (): Config => pick.find(here())[0]?.config ?? { switch: '', queries: '', blocked: '', percent: '', speed: '', switches: [] };

export default {
	type: 'adguard',
	name: 'AdGuard und Pi-hole',
	icon: 'mdi:shield-check-outline',
	help: 'Werbeblocker: Schutz schalten und Statistik',
	group: 'Sicherheit',
	words: 'werbung dns blocker pihole pi-hole',
	component: Card,
	more: More,
	pick,
	create: detect,
	suggest: (id) => (/adguard|pi_?hole/.test(id) ? detect() : undefined),
	fields: [
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Balken'], ['ring', 'Ring'], ['graph', 'Verlauf'], ['tiles', 'Kacheln']] },
		{ key: 'curveQueries', label: 'Kurve: Abfragen', type: 'toggle', on: true, when: graph },
		{ key: 'colorQueries', label: 'Farbe der Abfragen', type: 'color', when: (c) => graph(c) && c.curveQueries !== false },
		{ key: 'curveBlocked', label: 'Kurve: Blockiert', type: 'toggle', on: true, when: graph },
		{ key: 'colorBlocked', label: 'Farbe von Blockiert', type: 'color', when: (c) => graph(c) && c.curveBlocked !== false },
		{ key: 'curvePercent', label: 'Kurve: Anteil in Prozent', type: 'toggle', when: graph },
		{ key: 'colorPercent', label: 'Farbe des Anteils', type: 'color', when: (c) => graph(c) && c.curvePercent === true },
		{ key: 'curves', label: 'Weitere Kurven', hint: 'Beliebige Sensoren, z. B. die Antwortzeit.', type: 'list', item: 'Kurve', when: graph, fields: lineFields },
		{ key: 'scale', label: 'Skala', hint: 'Einzeln siehst du jede Kurve in ihrer echten Form, gemeinsam den Größenunterschied.', type: 'select', options: [['', 'Jede Kurve einzeln'], ['shared', 'Gemeinsam']], when: graph },
		{ key: 'side', label: 'Platz der Werte', type: 'select', options: [['', 'Rechts vom Verlauf'], ['left', 'Links vom Verlauf']], when: graph },
		{ key: 'hours', label: 'Zeitraum', type: 'number', min: 1, max: 168, start: 24, unit: 'h', when: graph },
		{ key: 'share', label: 'Anteil groß zeigen', type: 'toggle', on: true, when: (c) => !c.view || graph(c) },
		{ key: 'values', label: 'Zahlen zeigen', hint: 'Abfragen, Blockiert und Antwortzeit', type: 'toggle', on: true },
		{ key: 'link', label: 'Zeile „Filter und Dienste“ zeigen', type: 'toggle', on: true },
		{ key: 'switch', label: 'Schutz-Schalter', type: 'entity', domains: ['switch'] },
		{ key: 'percent', label: 'Anteil blockiert', type: 'entity', domains: ['sensor'] },
		{ key: 'queries', label: 'Anzahl Abfragen', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'blocked', label: 'Anzahl blockiert', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'speed', label: 'Antwortzeit', type: 'entity', domains: ['sensor'], advanced: true },
		{ key: 'switches', label: 'Weitere Schalter', type: 'entities', domains: ['switch'], advanced: true },
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'AdGuard', advanced: true }
	]
} satisfies CardDef as CardDef;
