import type { CardDef } from '../types';
import { kidFields } from '$lib/family/kids';
import Card from './Card.svelte';
import Hours from './Hours.svelte';
import Lessons from './Lessons.svelte';

export default {
	type: 'timetable',
	name: 'Stundenplan',
	icon: 'mdi:school-outline',
	help: 'Welche Fächer heute oder morgen dran sind, wann Schluss ist und was in den Ranzen muss',
	group: 'Haushalt',
	words: 'schule stundenplan fächer unterricht kinder ranzen klasse stunde ferien schulschluss timetable',
	component: Card,
	create: () => ({ kids: [{}] }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Stundenplan' },
		{ key: 'kids', label: 'Kinder und ihre Fächer', type: 'list', item: 'Kind', fields: [kidFields[0], { key: 'a', label: 'Fächer', type: 'custom', component: Lessons }, ...kidFields.slice(1)] },
		{ key: 'hours', label: 'Wann die Stunden sind', type: 'custom', component: Hours },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Nächster Schultag'], ['week', 'Ganze Woche']] },
		{ key: 'bring', label: 'Mitbringen', hint: 'z. B. Sport: Turnbeutel. Steht am Schultag und am Nachmittag davor dabei.', type: 'list', item: 'Sache', say: (x) => [x.subject, x.thing].filter(Boolean).join(': '), fields: [{ key: 'subject', label: 'Fach', type: 'text', placeholder: 'Sport' }, { key: 'thing', label: 'Was mitkommt', type: 'text', placeholder: 'Turnbeutel' }] },
		{ key: 'free', label: 'Kalender mit Ferien und Feiertagen', hint: 'Ganztägige Termine darin zählen als schulfrei.', type: 'entities', domains: ['calendar'] },
		{ key: 'match', label: 'Nur Termine mit diesem Wort', hint: 'Mehrere Wörter mit Komma trennen. Leer zeigt alle.', type: 'text', placeholder: 'Ferien', when: (c) => Boolean(c.free?.length), advanced: true },
		{ key: 'ab', label: 'Zwei Wochen im Wechsel', hint: 'Dann hat jedes Kind eine Woche A und eine Woche B.', type: 'toggle', advanced: true },
		{ key: 'first', label: 'Woche A ist', type: 'select', options: [['', 'Ungerade Kalenderwoche'], ['even', 'Gerade Kalenderwoche']], when: (c) => c.ab, advanced: true },
		{ key: 'saturday', label: 'Auch samstags', type: 'toggle', advanced: true },
		{ key: 'colors', label: 'Farben und Symbole der Fächer', type: 'toggle', on: true, advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
