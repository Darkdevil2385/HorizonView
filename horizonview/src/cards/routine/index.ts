import { app } from '$lib/app.svelte';
import { kidFields, kidOptions } from '$lib/family/kids';
import { DAYS, onDay } from '$lib/family/tasks';
import { t } from '$lib/i18n';
import type { CardDef } from '../types';
import Card from './Card.svelte';

export default {
	type: 'routine',
	name: 'Morgen-Checkliste',
	icon: 'mdi:format-list-checks',
	help: 'Anziehen, Zähne putzen, Ranzen packen: jeden Tag neu zum Abhaken, mit der Zeit bis zum Losgehen',
	group: 'Haushalt',
	words: 'morgen abend routine checkliste kinder schule losgehen anziehen zähne countdown ablauf familie',
	component: Card,
	hidden: (c) => Boolean(c.hide) && !onDay(c.days, app.now),
	create: () => ({ kids: [{ name: `${t('Kind')} 1` }], until: '07:40', days: ['0', '1', '2', '3', '4'], steps: ['Anziehen', 'Frühstücken', 'Zähne putzen', 'Brotdose einpacken', 'Schuhe und Jacke'].map((name) => ({ name: t(name) })) }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Guten Morgen' },
		{ key: 'kids', label: 'Kinder', type: 'list', item: 'Kind', fields: kidFields },
		{
			key: 'steps', label: 'Schritte', type: 'list', item: 'Schritt',
			fields: [
				{ key: 'name', label: 'Name', type: 'text', placeholder: 'Zähne putzen' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'who', label: 'Für wen', hint: 'Ohne Auswahl für alle.', type: 'chips', from: kidOptions, loose: true, when: (_, card) => (card?.kids?.length ?? 0) > 1 },
				{ key: 'days', label: 'An diesen Tagen', hint: 'Ohne Auswahl jeden Tag.', type: 'chips', options: DAYS, loose: true }
			]
		},
		{ key: 'until', label: 'Fertig sein um', hint: 'Davor zählt die Karte die Zeit herunter.', type: 'time' },
		{ key: 'lead', label: 'Herunterzählen ab', type: 'number', min: 5, max: 180, step: 5, start: 45, unit: 'Min vorher', when: (c) => Boolean(c.until) },
		{ key: 'days', label: 'Nur an diesen Tagen', type: 'chips', options: DAYS, loose: true },
		{ key: 'hide', label: 'An anderen Tagen ausblenden', type: 'toggle', when: (c) => Boolean(c.days?.length) },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Große Bilder'], ['list', 'Liste']] },
		{ key: 'points', label: 'Punkte je Schritt', hint: 'Zählen zu den Punkten der Karte „Kinderaufgaben“, wenn das Kind dort genauso heißt.', type: 'number', min: 0, max: 20, start: 0, advanced: true },
		{ key: 'cheer', label: 'Konfetti, wenn alles geschafft ist', type: 'toggle', on: true, advanced: true },
		{ key: 'board', label: 'Name der Liste', hint: 'Karten mit demselben Namen haken gemeinsam ab. Leer gilt die Überschrift.', type: 'text', advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
