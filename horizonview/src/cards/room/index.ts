import { ha } from '$lib/ha/ha.svelte';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { INFO, INFO_START } from './logic';

export default {
	type: 'room',
	name: 'Raum',
	icon: 'mdi:floor-plan',
	help: 'Ein Raum mit Licht und Temperatur, auf Wunsch mit Foto, Schnelltasten oder allen Geräten',
	group: 'Übersicht',
	words: 'zimmer bereich wohnzimmer küche',
	component: Card,
	frame: false,
	compact: true,
	create: () => ({ area: ha.areas[0]?.area_id ?? '' }),
	fields: [
		{ key: 'area', label: 'Raum', hint: 'Räume und ihre Geräte kommen aus Home Assistant.', type: 'area' },
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'icon', label: 'Symbol', type: 'icon' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Kachel'], ['photo', 'Foto'], ['list', 'Geräteliste']] },
		{ key: 'image', label: 'Foto', hint: 'Leer: das Bild des Bereichs aus Home Assistant', type: 'image', placeholder: '/local/bild.png', when: (c) => c.view === 'photo' },
		{ key: 'info', label: 'Unter dem Namen zeigen', hint: 'Erscheint nur, wenn es im Raum etwas dazu gibt.', type: 'chips', options: INFO, start: INFO_START },
		{ key: 'power', label: 'Sensor für den Stromverbrauch', type: 'entity', domains: ['sensor'], class: 'power', when: (c) => c.info?.includes('power') },
		{ key: 'icons', label: 'Mit kleinen Symbolen', type: 'toggle' },
		{ key: 'quick', label: 'Schnelltasten', hint: 'Geräte und Szenen, die du direkt auf der Karte schaltest', type: 'entities', domains: ['light', 'switch', 'fan', 'cover', 'scene', 'script', 'button', 'input_button', 'input_boolean', 'media_player', 'climate', 'humidifier'] },
		{ key: 'slider', label: 'Regler für die Helligkeit', type: 'toggle' },
		{ key: 'switch', label: 'Schalter für das Licht', type: 'toggle', on: true },
		{ key: 'sensors', label: 'Temperatur und Luftfeuchte zeigen', type: 'toggle', on: true },
		{ key: 'tap', label: 'Antippen öffnet', type: 'select', options: [['', 'Alle Geräte'], ['view', 'Eine Seite'], ['none', 'Nichts']] },
		{ key: 'target', label: 'Seite', type: 'view', when: (c) => c.tap === 'view' },
		{ key: 'temperature', label: 'Temperatur', hint: 'Leer: wird im Raum gesucht.', type: 'entity', domains: ['sensor'], class: 'temperature', advanced: true },
		{ key: 'humidity', label: 'Luftfeuchte', type: 'entity', domains: ['sensor'], class: 'humidity', advanced: true },
		{ key: 'lights', label: 'Nur diese Lampen', type: 'entities', domains: ['light'], advanced: true },
		{ key: 'entities', label: 'Nur diese Geräte', type: 'entities', advanced: true }
	]
} satisfies CardDef as CardDef;
