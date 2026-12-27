import type { Field } from '$cards/types';
import Kinds from './Kinds.svelte';
import KindsCard from './KindsCard.svelte';

/** Felder für das Aussehen einer Karte, aller Karten und des Hintergrunds */
const COLORS: Field[] = [
	{ key: 'color', label: 'Hintergrundfarbe', type: 'color' },
	{ key: 'alpha', label: 'Deckkraft', hint: '0: ganz ohne Hintergrund, 100: undurchsichtig', type: 'number', min: 0, max: 100, step: 5, unit: '%' },
	{ key: 'text', label: 'Schriftfarbe', hint: 'Automatisch passt sie zur Hintergrundfarbe.', type: 'color' }
];
const ACCENT: Field = { key: 'accent', label: 'Akzentfarbe', hint: 'Für Schalter, Balken und Kurven', type: 'color' };
const EDGE: Field[] = [
	{ key: 'round', label: 'Runde Ecken', hint: '0: eckig', type: 'number', min: 0, max: 60, step: 1, unit: 'px' },
	{ key: 'pad', label: 'Abstand innen', type: 'number', min: 0, max: 50, step: 1, unit: 'px' },
	{ key: 'rimWidth', label: 'Randstärke', hint: '0: kein Rand', type: 'number', min: 0, max: 10, step: 1, unit: 'px' },
	{ key: 'rim', label: 'Randfarbe', type: 'color' }
];
const KIND = { key: 'kind', label: 'Stil', hint: 'Setzt Deckkraft und Rand auf das, was dazu passt. Deine Farben bleiben.', type: 'custom' } as const;
export const designFields: Field[] = [
	{ ...KIND, component: KindsCard },
	...COLORS,
	ACCENT,
	{ key: 'size', label: 'Größe des Inhalts', type: 'number', min: 50, max: 200, step: 5, start: 100, unit: '%' },
	...EDGE,
	{ key: 'image', label: 'Hintergrundbild', type: 'image', placeholder: '/local/foto.jpg', advanced: true },
	{ key: 'css', label: 'Eigenes CSS', hint: 'Für Fortgeschrittene. Gilt nur für diese Karte, z. B. h3 { color: orange }', type: 'text', long: true, advanced: true }
];
export const allCardsFields: Field[] = [{ ...KIND, component: Kinds }, ...COLORS, ACCENT, ...EDGE];
export const wallFields: Field[] = [
	{ key: 'from', label: 'Farbe oben links', type: 'color' },
	{ key: 'to', label: 'Farbe unten rechts', type: 'color' },
	{ key: 'image', label: 'Hintergrundbild', type: 'image', placeholder: '/local/foto.jpg' },
	{ key: 'dim', label: 'Bild abdunkeln', type: 'number', min: 0, max: 90, step: 5, unit: '%', when: (c) => Boolean(c.image) }
];
