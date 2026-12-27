import type { CardDef } from '../types';
import Card from './Card.svelte';
import Editor from './Editor.svelte';
import { cardsIn, shownIn } from './shown.svelte';

export default {
	type: 'stack',
	name: 'Kartenstapel',
	icon: 'mdi:cards-outline',
	help: 'Mehrere Karten auf einem Platz, zum Durchwischen oder mit Reitern',
	group: 'Freies',
	words: 'swipe wischen karussell tabs reiter swiper stapel blättern tabbed',
	component: Card,
	editor: Editor,
	frame: false,
	create: () => ({ cards: [] }),
	hidden: (c) => cardsIn(c).length > 0 && !shownIn(c).length,
	fields: [
		{ key: 'nav', label: 'Umschalten mit', hint: 'Wischen geht immer.', type: 'select', options: [['', 'Punkte unten'], ['top', 'Punkte oben'], ['tabs', 'Reiter oben'], ['tabsBottom', 'Reiter unten'], ['none', 'Nur Wischen']] },
		{ key: 'arrows', label: 'Pfeile beim Zeigen mit der Maus', type: 'toggle', on: true },
		{ key: 'peek', label: 'Nächste Karte am Rand zeigen', type: 'toggle' },
		{ key: 'every', label: 'Von selbst weiter nach', hint: '0: nie. Nach einer Berührung wartet der Stapel eine halbe Minute.', type: 'number', min: 0, max: 600, start: 0, unit: 's' },
		{ key: 'home', label: 'Zurück zur ersten Karte nach', hint: '0: nie', type: 'number', min: 0, max: 3600, start: 0, unit: 's', when: (c) => !Number(c.every) }
	]
} satisfies CardDef as CardDef;
