import type { Config } from '$lib/types';
import { houseFields, findAll, labelOf } from '../energy/consumers.svelte';
import Setup from '../energy/Setup.svelte';
import type { CardDef, Field } from '../types';
import Card from './Card.svelte';
import { SPANS } from './spans';

/** Einträge der Geräteliste, gemeinsam mit „Kosten je Gerät“ */
export const deviceFields: Field[] = [
	{ key: 'entity', label: 'Zähler oder Leistung', hint: 'Am besten der Zähler in kWh. Gibt es keinen, geht auch die Leistung in Watt.', type: 'entity', domains: ['sensor'] },
	{ key: 'name', label: 'Name', type: 'text' },
	{ key: 'icon', label: 'Symbol', type: 'icon' },
	{ key: 'color', label: 'Farbe', type: 'color' },
	{ key: 'power', label: 'Leistung gerade', hint: 'In Watt, wenn oben ein Zähler steht', type: 'entity', domains: ['sensor'], class: 'power', advanced: true },
	{ key: 'more', label: 'Weitere Zähler dazu', hint: 'Zum Beispiel, wenn eine Klimaanlage Heizen und Kühlen getrennt zählt.', type: 'entities', domains: ['sensor'], class: 'energy', advanced: true },
	{ key: 'inside', label: 'Hängt hinter', hint: 'Steckt das Gerät hinter einer Steckdose, die auch auf der Karte ist, zählt es sonst doppelt.', type: 'chips', loose: true, from: (c, parent) => ((parent?.devices ?? []) as Config[]).filter((d) => d.entity && d.entity !== c.entity).map((d) => [d.entity, labelOf(d)]), when: (_, parent) => ((parent?.devices ?? []) as Config[]).length > 1, advanced: true }
];

export default {
	type: 'split',
	name: 'Stromverteilung',
	icon: 'mdi:chart-sankey',
	help: 'Woher der Strom kommt und in welche Geräte und Räume er fließt, als Bänder von links nach rechts',
	group: 'Energie',
	words: 'sankey strom fluss verteilung verbraucher geräte räume kwh watt solar netz akku steckdose wohin energie diagramm',
	component: Card,
	editor: Setup,
	create: () => {
		const { house, devices } = findAll();
		return { ...house, devices };
	},
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text', placeholder: 'Stromverteilung' },
		{ key: 'span', label: 'Zeitraum am Anfang', type: 'select', options: SPANS.map(([key, name]) => [key === 'today' ? '' : key, name]) },
		{ key: 'spans', label: 'Zeiträume zum Umschalten', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', options: SPANS, start: ['now', 'today', 'month'] },
		{ key: 'devices', label: 'Geräte', type: 'list', item: 'Gerät', say: labelOf, fields: deviceFields },
		{ key: 'rooms', label: 'Räume dazwischen', hint: 'Fasst die Geräte nach Räumen zusammen. Auf schmalen Karten fallen die Räume weg.', type: 'toggle' },
		{ key: 'values', label: 'Werte zeigen als', type: 'select', options: [['', 'Verbrauch'], ['share', 'Anteil in Prozent'], ['both', 'Beides']] },
		{ key: 'max', label: 'Höchstens so viele Geräte einzeln', hint: 'Kleinere stehen zusammen darunter.', type: 'number', min: 2, max: 30, start: 8 },
		{ key: 'rest', label: 'Nicht gemessenen Verbrauch zeigen', type: 'toggle', on: true },
		{ key: 'motion', label: 'Bewegte Bänder', hint: 'Nur bei „Jetzt“', type: 'toggle', on: true },
		...houseFields('solar', 'solarMore', 'gridIn', 'gridOut', 'home', 'battery', 'batterySign', 'solarToday', 'homeToday', 'gridToday', 'outToday', 'chargedToday', 'usedToday', 'colorSolar', 'colorGrid', 'colorBattery', 'colorHome'),
		{ key: 'limit', label: 'Kleine Werte weglassen unter', type: 'number', min: 0, max: 10, step: 0.1, start: 0.5, unit: '%', advanced: true },
		{ key: 'height', label: 'Mindesthöhe', type: 'number', min: 120, max: 1200, step: 10, unit: 'px', advanced: true },
		{ key: 'head', label: 'Überschrift zeigen', type: 'toggle', on: true, advanced: true }
	]
} satisfies CardDef as CardDef;
