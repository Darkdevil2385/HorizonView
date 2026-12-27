import type { CardDef } from '../types';
import Card from './Card.svelte';

export default {
	type: 'radar',
	name: 'Regenradar',
	icon: 'mdi:weather-pouring',
	help: 'Wo es gerade regnet und wohin der Regen zieht. In Deutschland mit Vorhersage.',
	group: 'Übersicht',
	words: 'regen radar wetter niederschlag schnee gewitter rain dwd rainviewer',
	component: Card,
	frame: false,
	create: () => ({ height: 320 }),
	fields: [
		{ key: 'place', label: 'Ort', hint: 'Leer: dein Zuhause. Kartenbild und Radar kommen aus dem Internet, die Dienste sehen dabei, welche Gegend gezeigt wird.', type: 'entity', domains: ['zone', 'person', 'device_tracker'] },
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'height', label: 'Höhe', type: 'number', min: 160, max: 1000, step: 20, start: 320, unit: 'px' },
		{ key: 'zoom', label: 'Vergrößerung', hint: 'Klein: ganzes Land, groß: deine Umgebung', type: 'number', min: 3, max: 10, start: 7 },
		{ key: 'play', label: 'Von selbst abspielen', type: 'toggle' },
		{ key: 'source', label: 'Quelle', type: 'select', options: [['', 'Von selbst'], ['dwd', 'Deutscher Wetterdienst'], ['rainviewer', 'RainViewer']], advanced: true },
		{ key: 'ahead', label: 'Vorhersage', hint: 'Nur beim Deutschen Wetterdienst', type: 'number', min: 0, max: 105, step: 15, start: 90, unit: 'min', when: (c) => c.source !== 'rainviewer', advanced: true },
		{ key: 'alpha', label: 'Deckkraft', type: 'number', min: 20, max: 100, step: 5, start: 75, unit: '%', advanced: true }
	]
} satisfies CardDef as CardDef;
