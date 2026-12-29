import type { CardDef } from '../types';
import { ha } from '$lib/ha/ha.svelte';
import { find } from '../find';
import Card from './Card.svelte';

export default {
	type: 'presence',
	name: 'Personen',
	icon: 'mdi:account-group',
	help: 'Wer ist zuhause, wer ist wie weit weg, als Liste, mit großen Bildern oder auf der Landkarte',
	group: 'Übersicht',
	words: 'anwesenheit familie zuhause tracker handy',
	component: Card,
	entries: { key: 'persons', min: 150 },
	create: () => ({ persons: find('person').map((entity) => ({ entity })) }),
	suggest: (id, domain) => (domain === 'person' || domain === 'device_tracker' ? { persons: [{ entity: id }] } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Personen' },
		{
			key: 'persons',
			label: 'Personen',
			type: 'list',
			item: 'Person',
			fields: [
				{ key: 'entity', label: 'Person oder Handy', type: 'entity', domains: ['person', 'device_tracker'] },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'image', label: 'Bild', hint: 'Leer: das Bild aus Home Assistant', type: 'image', crop: 'crop', from: (c) => ha.get(c.entity)?.attributes.entity_picture, placeholder: '/local/bild.png' },
				{ key: 'color', label: 'Farbiger Ring', type: 'color' },
				{ key: 'battery', label: 'Akku vom Handy', hint: 'Leer: wird am Handy der Person gesucht', type: 'entity', domains: ['sensor'], class: 'battery', advanced: true },
				{ key: 'route', label: 'Sensor für die Fahrzeit', hint: 'z. B. Waze oder HERE. Ohne Sensor wird geschätzt.', type: 'entity', domains: ['sensor'], advanced: true }
			]
		},
		{ key: 'view', label: 'Ansicht', hint: 'Das Bild der Landkarte kommt aus dem Internet. Der Dienst sieht dabei, welche Gegend gezeigt wird.', type: 'select', options: [['', 'Liste'], ['big', 'Große Bilder'], ['small', 'Nur Bilder'], ['map', 'Landkarte']] },
		{ key: 'show', label: 'Zu jeder Person zeigen', type: 'chips', options: [['place', 'Ort'], ['km', 'Entfernung'], ['time', 'Fahrzeit'], ['since', 'Seit wann'], ['battery', 'Akku vom Handy']], start: ['place', 'km', 'time'], when: (c) => c.view !== 'small' && c.view !== 'map' },
		{ key: 'who', label: 'Wen zeigen', type: 'select', options: [['', 'Alle'], ['home', 'Zuhause'], ['away', 'Unterwegs']], when: (c) => !c.single },
		{ key: 'first', label: 'Wer zuhause ist, steht vorn', type: 'toggle', when: (c) => !c.single },
		{ key: 'dimAway', label: 'Wer weg ist, wird grau', type: 'toggle' },
		{ key: 'columns', label: 'Nebeneinander', hint: 'Ohne Angabe so viele, wie hinpassen.', type: 'number', min: 1, max: 6 },
		{ key: 'zone', label: 'Zuhause ist', type: 'entity', domains: ['zone'], advanced: true },
		{ key: 'speed', label: 'Angenommene Geschwindigkeit', type: 'number', min: 10, max: 130, step: 5, unit: 'km/h', advanced: true }
	]
} satisfies CardDef as CardDef;
