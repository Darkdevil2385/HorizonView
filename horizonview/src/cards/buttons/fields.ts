import { EFFECTS } from '$lib/frame';
import type { Field } from '../types';
import AppId from './AppId.svelte';
import { hasCurve, SHAPES, slides } from './shape';

/** Verlauf hinter dem Wert, auch für die Karte „Gerät“ */
export const curveFields: Field[] = [
	{ key: 'curve', label: 'Kurve im Hintergrund', type: 'select', options: [['', 'Keine'], ['area', 'Gefüllt'], ['line', 'Nur Linie']], when: (c) => hasCurve(c) && !slides(c.view) },
	{ key: 'hours', label: 'Zeitraum', type: 'number', min: 1, max: 720, start: 24, unit: 'h', when: (c) => Boolean(c.curve) && hasCurve(c) && !slides(c.view) }
];
export const buttonFields: Field[] = [
	{ key: 'entity', label: 'Gerät', hint: 'Optional. Ohne Gerät führt der Knopf nur seine Aktion aus.', type: 'entity' },
	{ key: 'name', label: 'Name', type: 'text' },
	{ key: 'icon', label: 'Symbol', type: 'icon' },
	{ key: 'action', label: 'Beim Tippen', type: 'action' },
	{ key: 'view', label: 'Form', type: 'select', options: [['', 'Wie die Karte'], ['tile', SHAPES[0][1]], ...SHAPES.slice(1)], advanced: true, when: (c) => !c.app && !c.image },
	...curveFields.map((f): Field => ({ ...f, advanced: true })),
	{ key: 'hold', label: 'Beim Gedrückthalten', hint: 'Automatisch zeigt es die Einzelheiten des Geräts.', type: 'action', advanced: true },
	{ key: 'image', label: 'Logo statt Symbol', type: 'image', placeholder: '/local/streamlogos/netflix.png', advanced: true },
	{ key: 'player', label: 'App starten auf', hint: 'Fernseher oder Streaming-Stick', type: 'entity', domains: ['media_player'], advanced: true },
	{ key: 'app', label: 'App-Kennung', hint: 'Öffne die App am Fernseher, dann lässt sich ihre Kennung hier übernehmen.', type: 'custom', component: AppId, advanced: true, when: (c) => Boolean(c.player || c.app) },
	{ key: 'script', label: 'App über Skript starten', type: 'entity', domains: ['script'], advanced: true, when: (c) => Boolean(c.app) },
	{ key: 'lit', label: 'Leuchten', hint: 'Automatisch: wenn das Gerät an ist. Knöpfe zum Ausschalten leuchten dann nicht.', type: 'select', options: [['', 'Automatisch'], ['on', 'Wenn an'], ['off', 'Wenn aus'], ['never', 'Nie']], advanced: true, when: (c) => !c.app },
	{ key: 'on', label: 'Statt des Geräts entscheiden', hint: 'Leuchtet, wenn eines davon an ist.', type: 'entities', advanced: true, when: (c) => c.lit !== 'never' && !c.app },
	{ key: 'color', label: 'Farbe, wenn aktiv', hint: 'Buttons für Apps leuchten ohne Angabe in Pink.', type: 'color', advanced: true },
	{ key: 'effect', label: 'Leuchtrahmen, wenn aktiv', type: 'select', options: EFFECTS, advanced: true, when: (c) => !c.app },
	{ key: 'effect', label: 'Leuchtrahmen, wenn aktiv', type: 'select', options: [['', 'Atmend'], ...EFFECTS.filter(([v]) => v && v !== 'pulse'), ['none', 'Keiner']], advanced: true, when: (c) => Boolean(c.app) },
	{ key: 'color2', label: 'Zweite Farbe', type: 'color', advanced: true, when: (c) => Boolean(c.effect) && c.effect !== 'steady' },
	{ key: 'state', label: 'Zustand anzeigen', type: 'toggle', on: true, advanced: true },
	{
		key: 'rules',
		label: 'Farbe nach Wert',
		hint: 'Die erste passende Regel zählt.',
		type: 'list',
		item: 'Regel',
		advanced: true,
		fields: [
			{ key: 'entity', label: 'Sensor', hint: 'Leer: das Gerät des Knopfs', type: 'entity' },
			{ key: 'is', label: 'Bedingung', type: 'condition', own: true },
			{ key: 'color', label: 'Farbe', type: 'color' }
		]
	}
];
