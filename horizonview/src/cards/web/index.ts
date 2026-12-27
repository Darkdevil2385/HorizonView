import type { CardDef } from '../types';
import Card from './Card.svelte';

export default {
	type: 'web',
	name: 'Webseite',
	icon: 'mdi:web',
	help: 'Eine andere Seite einbetten, z. B. Grafana',
	group: 'Freies',
	words: 'iframe internet grafana seite',
	component: Card,
	frame: false,
	create: () => ({ url: '', height: 320 }),
	fields: [
		{ key: 'url', label: 'Adresse', hint: 'Manche Seiten verbieten das Einbetten.', type: 'text', placeholder: 'https://' },
		{ key: 'height', label: 'Höhe', type: 'number', min: 120, max: 1200, step: 20, unit: 'px' }
	]
} satisfies CardDef as CardDef;
