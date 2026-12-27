import { iso } from '../calendar/events';
import type { CardDef } from '../types';
import { find } from '../find';
import Card from './Card.svelte';
import { FEASTS } from './dates';

const once = (c: Record<string, any>) => !c.kind;

export default {
	type: 'countdown',
	name: 'Countdown und Geburtstage',
	icon: 'mdi:cake-variant',
	help: 'Noch wie viele Tage bis Urlaub, Geburtstag oder Weihnachten',
	group: 'Übersicht',
	words: 'countdown geburtstag jahrestag urlaub feiertage weihnachten ostern tage bis ereignis datum hochzeitstag',
	component: Card,
	create: () => ({ feasts: ['easter', 'christmas', 'silvester'], calendars: find('calendar', /geburt|birthday/) }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Countdown' },
		{
			key: 'days', label: 'Eigene Tage', type: 'list', item: 'Tag', create: () => ({ date: iso(new Date()) }),
			fields: [
				{ key: 'name', label: 'Name', type: 'text', placeholder: 'Urlaub' },
				{ key: 'kind', label: 'Art', type: 'select', options: [['', 'Einmalig'], ['birthday', 'Geburtstag'], ['year', 'Jedes Jahr'], ['since', 'Tage zählen seit']] },
				{ key: 'date', label: 'Datum', hint: 'Beim Geburtstag das Datum der Geburt, dann steht das Alter dabei.', type: 'date' },
				{ key: 'time', label: 'Uhrzeit', type: 'time', when: once },
				{ key: 'age', label: 'Alter oder Jahre zeigen', type: 'toggle', on: true, when: (c) => c.kind === 'birthday' || c.kind === 'year' },
				{ key: 'person', label: 'Bild einer Person', type: 'entity', domains: ['person'] },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'color', label: 'Farbe', type: 'color' },
				{ key: 'image', label: 'Hintergrundbild', hint: 'In den Ansichten „Groß“ und „Kacheln“', type: 'image' },
				{ key: 'from', label: 'Vorfreude ab', hint: 'Zeigt einen Balken, der sich bis zum Tag füllt.', type: 'date', when: once }
			]
		},
		{ key: 'feasts', label: 'Feste und Feiertage', hint: 'Das Datum rechnet die Karte jedes Jahr selbst aus.', type: 'chips', options: FEASTS.map(([id, name]) => [id, name] as [string, string]) },
		{ key: 'calendars', label: 'Aus Kalendern', hint: 'z. B. der Geburtstagskalender deiner Kontakte', type: 'entities', domains: ['calendar'] },
		{ key: 'match', label: 'Nur Termine mit diesem Wort', hint: 'Mehrere Wörter mit Komma trennen. Leer zeigt alle.', type: 'text', placeholder: 'Geburtstag', when: (c) => Boolean(c.calendars?.length) },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Liste'], ['big', 'Groß'], ['tiles', 'Kacheln']] },
		{ key: 'clock', label: 'Stunden und Minuten zeigen', type: 'select', options: [['', 'Nur mit Uhrzeit'], ['always', 'Immer'], ['seconds', 'Mit Sekunden'], ['never', 'Nie']], when: (c) => c.view === 'big' },
		{ key: 'limit', label: 'Höchstens zeigen', type: 'number', min: 1, max: 30, start: 6 },
		{ key: 'within', label: 'So weit vorausschauen', type: 'number', min: 1, max: 366, start: 366, unit: 'Tage', advanced: true },
		{ key: 'keep', label: 'Danach noch zeigen', type: 'number', min: 0, max: 30, start: 0, unit: 'Tage', advanced: true },
		{ key: 'weeks', label: 'Ab vier Wochen in Wochen zählen', type: 'toggle', advanced: true },
		{ key: 'dates', label: 'Datum dazuschreiben', type: 'toggle', on: true, advanced: true },
		{ key: 'color', label: 'Farbe', type: 'color', advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
