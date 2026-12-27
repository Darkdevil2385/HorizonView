import { t } from '$lib/i18n';
import { kidFields, kidOptions } from '$lib/family/kids';
import { DAYS } from '$lib/family/tasks';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import More from './More.svelte';

export default {
	type: 'chores',
	name: 'Kinderaufgaben',
	icon: 'mdi:star-circle',
	help: 'Aufgaben für jedes Kind zum Abhaken, auf Wunsch mit Punkten und Belohnungen',
	group: 'Haushalt',
	words: 'kinder aufgaben haushalt punkte belohnung sterne taschengeld putzplan dienste chores familie abhaken',
	component: Card,
	more: More,
	entries: { key: 'kids', min: 210 },
	create: () => ({ kids: [{ name: `${t('Kind')} 1` }], tasks: [{ name: t('Zimmer aufräumen'), points: 5 }, { name: t('Tisch decken'), points: 2 }, { name: t('Müll rausbringen'), points: 3, turn: 'week' }], rewards: [{ name: t('Filmabend aussuchen'), points: 50 }] }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Aufgaben' },
		{ key: 'kids', label: 'Kinder', type: 'list', item: 'Kind', fields: kidFields },
		{
			key: 'tasks', label: 'Aufgaben', type: 'list', item: 'Aufgabe', create: () => ({ points: 1 }),
			fields: [
				{ key: 'name', label: 'Name', type: 'text', placeholder: 'Tisch decken' },
				{ key: 'points', label: 'Punkte', type: 'number', min: 0, max: 100, start: 0 },
				{ key: 'who', label: 'Für wen', hint: 'Ohne Auswahl für alle.', type: 'chips', from: kidOptions, loose: true, when: (_, card) => (card?.kids?.length ?? 0) > 1 },
				{ key: 'turn', label: 'Wer macht es', type: 'select', options: [['', 'Jedes Kind'], ['one', 'Wer zuerst kommt'], ['day', 'Reihum, jeden Tag'], ['week', 'Reihum, jede Woche']], when: (_, card) => (card?.kids?.length ?? 0) > 1 },
				{ key: 'every', label: 'Wie oft', type: 'select', options: [['', 'Täglich'], ['week', 'Einmal pro Woche']] },
				{ key: 'days', label: 'An diesen Tagen', hint: 'Ohne Auswahl jeden Tag.', type: 'chips', options: DAYS, loose: true, when: (c) => c.every !== 'week' },
				{ key: 'icon', label: 'Symbol', type: 'icon', advanced: true }
			]
		},
		{ key: 'points', label: 'Punkte sammeln', type: 'toggle', on: true },
		{ key: 'rewards', label: 'Belohnungen', hint: 'Dafür lassen sich Punkte einlösen. Antippen des Punktestands zeigt sie.', type: 'list', item: 'Belohnung', create: () => ({ points: 20 }), fields: [{ key: 'name', label: 'Name', type: 'text', placeholder: 'Eis essen gehen' }, { key: 'points', label: 'Punkte', type: 'number', min: 1, max: 1000, start: 20 }, { key: 'icon', label: 'Symbol', type: 'icon' }], when: (c) => c.points !== false },
		{ key: 'adult', label: 'Einlösen nur als Admin', hint: 'Kinder haken dann ab, Punkte vergeben und einlösen kann nur ein Administrator.', type: 'toggle', when: (c) => c.points !== false },
		{ key: 'cheer', label: 'Konfetti, wenn alles geschafft ist', type: 'toggle', on: true, advanced: true },
		{ key: 'hideDone', label: 'Erledigtes ausblenden', type: 'toggle', advanced: true },
		{ key: 'board', label: 'Name der Liste', hint: 'Karten mit demselben Namen haken gemeinsam ab. Leer gilt die Überschrift.', type: 'text', advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
