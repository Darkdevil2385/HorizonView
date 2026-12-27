import type { Field } from '$cards/types';
import type { HassEntity } from 'home-assistant-js-websocket';
import { isOn } from './ha/format';
import { isSet, matches, type Rule } from './rules';
import type { Card } from './types';
import { isTime, whenFields, type Moment, type When } from './when';

/** Für jede Karte gleich: Leuchtrahmen und Sichtbarkeit. Steht in `card.frame`, nicht in ihrer Einstellung. */
export interface Frame {
	glow?: 'pulse' | 'run' | 'steady';
	color?: string;
	color2?: string;
	when?: Rule[];
	visible?: Rule[];
	/** `any`: eine Bedingung genügt */
	match?: 'any';
	screen?: 'phone' | 'wide';
	/** Tageszeit, Anwesenheit und Benutzer. Gilt zusätzlich zu `visible`. */
	time?: When;
}

const RULE: Field[] = [
	{ key: 'entity', label: 'Gerät', type: 'entity' },
	{ key: 'is', label: 'Bedingung', type: 'condition', on: true }
];
export const EFFECTS: [string, string][] = [['', 'Keiner'], ['pulse', 'Atmend'], ['run', 'Umlaufend'], ['steady', 'Dauerhaft']];
/** Leuchtrahmen, steht im Editor beim Aussehen */
export const glowFields: Field[] = [
	{ key: 'glow', label: 'Leuchtrahmen', type: 'select', options: EFFECTS },
	{ key: 'color', label: 'Farbe', type: 'color', when: (c) => Boolean(c.glow) },
	{ key: 'color2', label: 'Zweite Farbe', type: 'color', when: (c) => Boolean(c.glow) && c.glow !== 'steady' },
	{ key: 'when', label: 'Leuchtet nur, wenn', hint: 'Eine Bedingung genügt. Ohne Bedingung leuchtet er immer.', type: 'list', item: 'Bedingung', when: (c) => Boolean(c.glow), fields: [...RULE, { key: 'color', label: 'Eigene Farbe dafür', type: 'color' }] }
];
export const visibleFields: Field[] = [
	{ key: 'visible', label: 'Karte nur zeigen, wenn', hint: 'Ohne Bedingung ist sie immer da.', type: 'list', item: 'Bedingung', fields: RULE },
	{ key: 'match', label: 'Es müssen zutreffen', type: 'select', options: [['', 'Alle Bedingungen'], ['any', 'Eine genügt']], when: (c) => c.visible?.length > 1 },
	{ key: 'screen', label: 'Zeigen auf', type: 'select', options: [['', 'Allen'], ['phone', 'Nur Handy'], ['wide', 'Nur groß']] }
];

type Get = (id?: string) => HassEntity | undefined;
/** Eine Bedingung ohne Angabe heißt: Gerät ist an */
const holds = (r: Rule, get: Get) => (isSet(r) ? matches(r, get) : isOn(get(r.entity)) !== Boolean(r.not));

/** Tageszeit und Anwesenheit, im Editor eine eigene Gruppe: `card.frame.time` */
export { whenFields };

export function isVisible(card: Card, get: Get, phone: boolean, moment?: Moment): boolean {
	const f = card.frame;
	if (!f) return true;
	if (f.screen && (f.screen === 'phone') !== phone) return false;
	if (moment && !isTime(f.time, moment)) return false;
	const rules = (f.visible ?? []).filter((r) => r.entity);
	return !rules.length || (f.match === 'any' ? rules.some((r) => holds(r, get)) : rules.every((r) => holds(r, get)));
}

/** Klasse und Farben des Leuchtrahmens, leer wenn er gerade aus ist */
export function glowOf(f: Frame | undefined, get: Get): { class: string; style: string } {
	const rules = (f?.when ?? []).filter((r) => r.entity);
	const hit = rules.find((r) => holds(r, get));
	if (!f?.glow || (rules.length && !hit)) return { class: '', style: '' };
	return glow(f.glow, hit?.color || f.color, f.color2);
}
export const glow = (effect: string | undefined, color?: string, color2?: string) =>
	effect ? { class: `glow ${effect}`, style: `--glow:${color || 'var(--accent)'};--glow2:${color2 || color || 'var(--accent)'}` } : { class: '', style: '' };
