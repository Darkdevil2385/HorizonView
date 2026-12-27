import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import type { Config } from '$lib/types';
import { INFO } from '../room/logic';
import type { CardDef } from '../types';
import Card from './Card.svelte';
import Editor from './Editor.svelte';
import type { Floor } from './plan';
import { startPlan } from './start';

const several = (c: Config) => ((c.floors ?? []) as Floor[]).length > 1;

export default {
	type: 'floorplan',
	name: 'Grundriss und Raumplaner',
	icon: 'mdi:floor-plan',
	help: 'Dein Zuhause von oben, selbst gezeichnet oder auf einem eigenen Bild: Räume leuchten, Geräte, Möbel und Texte legst du hin, wo du willst',
	group: 'Übersicht',
	words: 'floorplan plan etage stockwerk zimmer räume zeichnen wohnung haus 3d karte raumplaner möbel sofa bett elemente bild foto hochladen einrichten garten',
	component: Card,
	editor: Editor,
	create: () => ({ floors: startPlan(ha.areas, ha.registry, (id) => ha.get(id), t) }),
	fields: [
		{ key: 'title', label: 'Überschrift', type: 'text' },
		{ key: 'view', label: 'Ansicht', type: 'select', options: [['', 'Von oben'], ['tilt', 'Schräg, mit Wänden']] },
		{ key: 'turn', label: 'Drehen', type: 'select', options: [['', 'Nicht'], ['1', 'Nach rechts'], ['2', 'Auf den Kopf'], ['3', 'Nach links']] },
		{ key: 'all', label: 'Alle Stockwerke zeigen', type: 'toggle', when: several },
		{ key: 'tap', label: 'Raum antippen', hint: 'Lange drücken macht jeweils das andere.', type: 'select', options: [['', 'Zeigt alle Geräte'], ['lights', 'Schaltet das Licht'], ['none', 'Nichts']] },
		{ key: 'glow', label: 'Lampen leuchten im Raum', type: 'toggle', on: true },
		{ key: 'tone', label: 'Räume färben nach', type: 'select', options: [['', 'Gar nicht'], ['temp', 'Temperatur'], ['wet', 'Luftfeuchte']] },
		{ key: 'names', label: 'Namen der Räume', type: 'toggle', on: true },
		{ key: 'temps', label: 'Temperatur zeigen', type: 'toggle', on: true },
		{ key: 'wets', label: 'Luftfeuchte zeigen', type: 'toggle' },
		{ key: 'square', label: 'Fläche in m² zeigen', type: 'toggle' },
		{ key: 'info', label: 'Kleine Symbole im Raum', hint: 'Erscheint nur, wenn es im Raum etwas dazu gibt.', type: 'chips', options: INFO.filter(([key]) => key !== 'power'), start: ['motion', 'open'] },
		{ key: 'size', label: 'Größe der Gerätesymbole', type: 'number', min: 50, max: 200, step: 10, start: 100, unit: '%' },
		{ key: 'height', label: 'Höchstens so hoch', hint: 'Bei freier Anordnung bestimmt die Karte die Höhe.', type: 'number', min: 160, max: 1200, step: 20, start: 560, unit: 'px', advanced: true },
		{ key: 'wallColor', label: 'Farbe der Wände', type: 'color', advanced: true },
		{ key: 'floorColor', label: 'Farbe der Böden', type: 'color', advanced: true }
	]
} satisfies CardDef as CardDef;
