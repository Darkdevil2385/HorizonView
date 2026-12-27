import type { CardDef } from '../types';
import type { Config } from '$lib/types';
import { first } from '../find';
import Editor from './Editor.svelte';
import { isFree } from './parts';
import Pick from './Pick.svelte';
import Card from './Card.svelte';
import More from './More.svelte';

const sky = (c: Config) => Boolean(c.sky);
/** Diese Felder gelten nur für die feste Anordnung */
const set = (when: (c: Config) => boolean = () => true) => (c: Config) => !isFree(c) && when(c);
const cast = (...kinds: string[]) => (c: Config) => !isFree(c) && kinds.includes(c.forecast ?? 'daily');

export default {
	type: 'weather',
	name: 'Wetter',
	icon: 'mdi:weather-partly-cloudy',
	help: 'Temperatur, Uhrzeit und Vorhersage',
	group: 'Übersicht',
	words: 'uhr zeit datum vorhersage regen temperatur pollen allergie luftqualität feinstaub uv unwetter warnung',
	component: Card,
	more: More,
	stage: isFree,
	create: () => ({ entity: first('weather') ?? '', forecast: 'daily', days: 5 }),
	suggest: (id, domain) => (domain === 'weather' ? { entity: id, forecast: 'daily', days: 5 } : undefined),
	fields: [
		{ key: 'entity', label: 'Wetterdienst', type: 'entity', domains: ['weather'] },
		{ key: 'free', label: 'Gestaltung', hint: 'Antippen wählt eine Vorlage. Bei allen außer „Standard“ lässt sich jedes Teil verschieben, vergrößern und entfernen.', type: 'custom', component: Editor, look: true },
		{ key: 'sky', label: 'Hintergrund nach Wetterlage', hint: 'Himmel mit Sonne, Wolken, Regen, Schnee oder Gewitter, passend zur Tageszeit', type: 'select', options: [['', 'Aus'], ['live', 'Bewegtes Bild'], ['still', 'Stehendes Bild']] },
		{ key: 'dim', label: 'Bild abdunkeln', hint: 'Mehr macht die Schrift besser lesbar.', type: 'number', min: 0, max: 60, start: 10, step: 5, unit: '%', when: sky },
		{ key: 'forecast', label: 'Vorhersage', type: 'select', options: [['daily', 'Tage'], ['hourly', 'Stunden'], ['both', 'Stunden und Tage'], ['none', 'Keine']], when: set() },
		{ key: 'hours', label: 'Anzahl Stunden', type: 'number', min: 3, max: 24, start: 6, when: cast('hourly', 'both') },
		{ key: 'days', label: 'Anzahl Tage', type: 'number', min: 1, max: 10, start: 5, when: cast('daily', 'both') },
		{ key: 'low', label: 'Tiefstwerte in der Vorhersage', type: 'toggle', on: true, when: cast('daily', 'both') },
		{ key: 'risk', label: 'Regenrisiko in der Vorhersage', type: 'toggle', on: true, when: set((c) => c.forecast !== 'none') },
		{ key: 'symbol', label: 'Wettersymbol zeigen', type: 'toggle', on: true, when: set() },
		{ key: 'state', label: 'Wetterlage als Text zeigen', type: 'toggle', on: true, when: set() },
		{ key: 'range', label: 'Höchst- und Tiefstwert von heute zeigen', type: 'toggle', when: set() },
		{ key: 'clock', label: 'Uhrzeit zeigen', type: 'toggle', on: true, when: set() },
		{ key: 'date', label: 'Datum zeigen', type: 'toggle', on: true, when: set((c) => c.clock !== false) },
		// Ohne Uhr war das Datum bisher auch weg, das bleibt die Vorgabe
		{ key: 'date', label: 'Datum zeigen', type: 'toggle', when: set((c) => c.clock === false) },
		{ key: 'details', label: 'Weitere Werte zeigen', type: 'toggle', on: true, when: set() },
		{ key: 'values', label: 'Welche Werte', hint: 'Die Zahl zeigt die Reihenfolge. Was dein Wetterdienst nicht liefert, bleibt weg.', type: 'custom', component: Pick, when: set((c) => c.details !== false) },
		{ key: 'names', label: 'Werte mit Namen', type: 'toggle', when: set((c) => c.details !== false) },
		{ key: 'blocks', label: 'Zusätzlich zeigen', hint: 'Kommt von Open-Meteo und dem Deutschen Wetterdienst. Dorthin geht dein Standort, auf wenige Kilometer gerundet.', type: 'chips', options: [['warnings', 'Wetterwarnungen'], ['air', 'Luftqualität'], ['pollen', 'Pollen']], when: set() },
		{ key: 'title', label: 'Überschrift', type: 'text', advanced: true, when: set() }
	]
} satisfies CardDef as CardDef;
