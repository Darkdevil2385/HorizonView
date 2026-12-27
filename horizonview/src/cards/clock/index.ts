import type { CardDef } from '../types';
import Card from './Card.svelte';
import { ZONES } from './time';

const has = (key: string) => (c: Record<string, any>) => (c.show ?? ['date']).includes(key);
export default {
	type: 'clock',
	name: 'Uhr',
	icon: 'mdi:clock-outline',
	help: 'Digital, mit Zeigern, als Klappuhr oder in Worten, auf Wunsch mit Datum und Weltzeit',
	group: 'Übersicht',
	words: 'clock zeit uhrzeit datum analog digital weltuhr wecker kalenderwoche flip wortuhr',
	component: Card,
	create: () => ({ show: ['date'] }),
	fields: [
		{ key: 'look', label: 'Art der Uhr', type: 'select', options: [['', 'Digital'], ['analog', 'Mit Zeigern'], ['flip', 'Klappuhr'], ['words', 'In Worten']] },
		{ key: 'show', label: 'Darunter zeigen', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', start: ['date'], options: [['date', 'Datum'], ['week', 'Kalenderwoche'], ['weather', 'Wetter'], ['sun', 'Sonnenaufgang und Sonnenuntergang'], ['alarm', 'Nächster Wecker']] },
		{ key: 'alarm', label: 'Wecker', hint: 'Der Sensor „Nächster Wecker“ aus der App von Home Assistant am Handy', type: 'entity', domains: ['sensor', 'input_datetime'], when: has('alarm') },
		{ key: 'size', label: 'Größe', type: 'select', options: [['small', 'Klein'], ['', 'Normal'], ['large', 'Groß'], ['huge', 'Sehr groß']] },
		{ key: 'seconds', label: 'Sekunden', type: 'toggle', when: (c) => c.look !== 'words' },
		{ key: 'numbers', label: 'Zahlen auf dem Zifferblatt', type: 'select', options: [['', 'Nur Striche'], ['four', '12, 3, 6 und 9'], ['all', 'Alle']], when: (c) => c.look === 'analog' },
		{ key: 'twelve', label: '12 Stunden mit AM und PM', type: 'toggle', when: (c) => !['analog', 'words'].includes(c.look) },
		{ key: 'weight', label: 'Schriftstärke', type: 'select', options: [['thin', 'Dünn'], ['', 'Normal'], ['bold', 'Fett']], when: (c) => c.look !== 'analog' },
		{ key: 'color', label: 'Farbe der Uhr', type: 'color' },
		{ key: 'align', label: 'Ausrichtung', type: 'select', options: [['', 'Mitte'], ['left', 'Links'], ['right', 'Rechts']] },
		{ key: 'plain', label: 'Ohne Hintergrund', type: 'toggle' },
		{ key: 'title', label: 'Überschrift', type: 'text', advanced: true },
		{ key: 'zone', label: 'Zeitzone', type: 'select', options: [['', 'Wie dieses Gerät'], ...ZONES], advanced: true },
		{ key: 'zones', label: 'Weitere Uhrzeiten', hint: 'Zum Beispiel für Familie im Ausland', type: 'list', item: 'Uhrzeit', say: (z) => z.name || ZONES.find(([id]) => id === z.zone)?.[1] || '', create: () => ({ zone: 'America/New_York' }), fields: [{ key: 'zone', label: 'Zeitzone', type: 'select', options: ZONES }, { key: 'name', label: 'Name', type: 'text' }] },
		{ key: 'tap', label: 'Beim Tippen', type: 'action', advanced: true }
	]
} satisfies CardDef as CardDef;
