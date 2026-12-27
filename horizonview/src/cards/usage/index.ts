import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import { findMeters, KINDS, kindOf, SPANS } from './logic';
import More from './More.svelte';

const is = (...kinds: string[]) => (m: Config) => kinds.includes(kindOf(m));
const money = (c: Config) => c.money !== false;

export default {
	type: 'usage',
	name: 'Verbrauch',
	icon: 'mdi:counter',
	help: 'Wasser, Gas und Strom für Tag, Woche, Monat und Jahr, mit Kosten und Vergleich zum Vorjahr',
	group: 'Energie',
	words: 'wasser gas strom zähler wasseruhr gasuhr stromzähler kosten abschlag monat jahr vorjahr vergleich heizung kwh m³ meter usage',
	component: Card,
	more: More,
	create: () => ({ meters: findMeters(ha.all(), (id) => ha.registry.get(id), ha.energy) }),
	suggest: (id, domain, a) => (domain === 'sensor' && ['water', 'gas'].includes(String(a.device_class)) && String(a.state_class ?? '').startsWith('total') ? { meters: [{ kind: a.device_class, entity: id }] } : undefined),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Verbrauch' },
		{
			key: 'meters', label: 'Zähler', hint: 'Ein Sensor, der immer weiter läuft, wie die Wasseruhr im Keller.', type: 'list', item: 'Zähler', create: () => ({ kind: 'water' }), say: (m) => m.name || KINDS[kindOf(m)].name,
			fields: [
				{ key: 'kind', label: 'Art', type: 'select', options: Object.entries(KINDS).map(([key, k]) => [key, k.name]) },
				{ key: 'entity', label: 'Sensor', type: 'entity', domains: ['sensor'] },
				{ key: 'price', label: 'Preis je kWh', hint: 'Bei wechselnden Preisen nimm die Karte „Energiefluss“.', type: 'number', min: 0, max: 200, step: 0.01, unit: 'ct', when: is('power', 'gas', 'heat') },
				{ key: 'factor', label: 'kWh je m³', hint: 'Steht auf der Gasrechnung: Brennwert mal Zustandszahl. Zählt nur, wenn der Zähler m³ meldet.', type: 'number', min: 5, max: 14, step: 0.001, start: 10.5, when: is('gas') },
				{ key: 'cubic', label: 'Preis je m³', hint: 'Frischwasser und Abwasser zusammen', type: 'number', min: 0, max: 50, step: 0.01, unit: '€', when: is('water') },
				{ key: 'base', label: 'Grundgebühr im Monat', type: 'number', min: 0, max: 500, step: 0.01, unit: '€', when: is('power', 'gas', 'heat', 'water') },
				{ key: 'name', label: 'Name', type: 'text' },
				{ key: 'icon', label: 'Symbol', type: 'icon' },
				{ key: 'color', label: 'Farbe', type: 'color' }
			]
		},
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Ein Zähler mit Balken'], ['all', 'Alle Zähler untereinander']] },
		{ key: 'span', label: 'Zeitraum am Anfang', type: 'select', options: [['', 'Monat'], ['day', 'Tag'], ['week', 'Woche'], ['year', 'Jahr']] },
		{ key: 'spans', label: 'Zeiträume zum Umschalten', hint: 'Ohne Auswahl alle', type: 'chips', options: SPANS },
		{ key: 'compare', label: 'Mit früher vergleichen', type: 'toggle', on: true },
		{ key: 'versus', label: 'Vergleichen mit', type: 'select', options: [['', 'Vorjahr, wenn vorhanden'], ['before', 'Zeitraum davor'], ['year', 'Immer dem Vorjahr']], when: (c) => c.compare !== false },
		{ key: 'forecast', label: 'Voraussichtlicher Verbrauch', hint: 'Für Monat und Jahr hochgerechnet, geschätzt aus dem Vorjahr.', type: 'toggle', on: true },
		{ key: 'money', label: 'Kosten zeigen', hint: 'Dafür trägst du beim Zähler einen Preis ein.', type: 'toggle', on: true },
		{ key: 'currency', label: 'Währung', type: 'text', placeholder: '€', when: money, advanced: true }
	]
} satisfies CardDef as CardDef;
