import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';

export default {
	type: 'cameras',
	name: 'Kameras',
	icon: 'mdi:cctv',
	help: 'Kamerabilder und Livebild mit Meldungen bei Bewegung',
	group: 'Sicherheit',
	words: 'nvr protect überwachung türklingel klingel bewegung unifi reolink ring tapo eufy hikvision dahua nest blink frigate paket live livebild webrtc stream',
	component: Card,
	frame: false,
	create: () => ({ cameras: find('camera').filter((id) => !/_map$/.test(id)).slice(0, 4).map((entity) => ({ entity })) }),
	suggest: (id, domain) => (domain === 'camera' ? { cameras: [{ entity: id }] } : undefined),
	fields: [
		{
			key: 'cameras',
			label: 'Kameras',
			type: 'list',
			item: 'Kamera',
			fields: [
				{ key: 'entity', label: 'Kamera', type: 'entity', domains: ['camera'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'sharp', label: 'Schärfere Kamera fürs Fenster', hint: 'Manche Kameras gibt es in Home Assistant mehrfach, z. B. in niedriger und hoher Auflösung. Leer: dieselbe.', type: 'entity', domains: ['camera'], advanced: true },
				{ key: 'live', label: 'Livebild auf der Karte', hint: 'Leer: wie für die ganze Karte eingestellt.', type: 'select', options: [['', 'Wie die Karte'], ['still', 'Standbilder'], ['event', 'Live, wenn etwas erkannt wird'], ['always', 'Immer live']], advanced: true },
				{ key: 'bell', label: 'Klingel', type: 'entity', domains: ['binary_sensor', 'event', 'input_button'], advanced: true },
				{ key: 'motion', label: 'Bewegung', type: 'entity', domains: ['binary_sensor', 'event'], advanced: true },
				{ key: 'person', label: 'Person erkannt', type: 'entity', domains: ['binary_sensor'], advanced: true },
				{ key: 'vehicle', label: 'Fahrzeug erkannt', type: 'entity', domains: ['binary_sensor'], advanced: true },
				{ key: 'animal', label: 'Tier erkannt', type: 'entity', domains: ['binary_sensor'], advanced: true },
				{ key: 'package', label: 'Paket erkannt', type: 'entity', domains: ['binary_sensor', 'event'], advanced: true },
				{ key: 'battery', label: 'Akku der Kamera', hint: 'Erscheint am Bild, sobald er unter 20 % fällt.', type: 'entity', domains: ['sensor'], advanced: true },
				{ key: 'privacy', label: 'Privatsphäre-Schalter', type: 'entity', domains: ['switch', 'input_boolean'], advanced: true },
				{ key: 'recording', label: 'Aufnahmemodus', hint: 'Leer: HorizonView sucht alles hier am Gerät der Kamera.', type: 'entity', domains: ['select', 'input_select'], advanced: true },
				{ key: 'fit', label: 'Bild', type: 'select', options: [['cover', 'Fläche füllen'], ['contain', 'Ganz zeigen']], advanced: true }
			]
		},
		{ key: 'live', label: 'Livebild auf der Karte', hint: 'Beim Antippen läuft das Bild immer live. Auf der Karte braucht es mehr Leistung und leert bei Kameras mit Akku den Akku.', type: 'select', options: [['', 'Standbilder'], ['event', 'Live, wenn etwas erkannt wird'], ['always', 'Immer live']] },
		{ key: 'interval', label: 'Neues Bild alle', type: 'number', min: 2, max: 120, unit: 's' },
		{ key: 'hold', label: 'Klingeln so lange zeigen', hint: 'Gilt für Kameras, die ein Ereignis melden, z. B. Ring und Nest.', type: 'number', min: 5, max: 600, start: 30, unit: 's', advanced: true },
		{ key: 'columns', label: 'Nebeneinander', type: 'number', min: 1, max: 4, advanced: true },
		{ key: 'facts', label: 'Werte darüber', hint: 'z. B. Speicherplatz oder Alarm', type: 'entities', advanced: true },
		{ key: 'title', label: 'Überschrift', type: 'text', advanced: true }
	]
} satisfies CardDef as CardDef;
