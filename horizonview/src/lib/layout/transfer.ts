import type { Field } from '$cards/types';
import type { Design } from '$lib/design';
import type { Card, Config, Dashboard } from '$lib/types';
import { cardsOf } from './free';
import { allCards, column, renew, row } from './tree';

/** Aussehen und Karten übertragen: auf andere Karten, als Vorlage, in andere Dashboards */

export interface Template {
	name: string;
	style: Design;
}
/** Mitgelieferte Farben. Sie ändern nur die Farben, Größe und Abstände einer Karte bleiben. */
export const PALETTES: Template[] = [
	{ name: 'Helles Glas', style: { color: '#ffffff', alpha: 70, accent: '#006658' } },
	{ name: 'Dunkles Glas', style: { color: '#101828', alpha: 70, accent: '#83ead1' } },
	{ name: 'Nachtblau', style: { color: '#16233f', alpha: 90, accent: '#6aa8ff' } },
	{ name: 'Waldgrün', style: { color: '#12443c', alpha: 90, accent: '#83ead1' } },
	{ name: 'Beere', style: { color: '#4a2148', alpha: 90, accent: '#e874b4' } },
	{ name: 'Sonne', style: { color: '#ffcf61', alpha: 85, accent: '#7a3e00' } },
	{ name: 'Ohne Hintergrund', style: { alpha: 0 } }
];
const COLOR_KEYS: (keyof Design)[] = ['color', 'alpha', 'text', 'accent', 'rim'];

const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const filled = (d: object) => Object.values(d).some((v) => v !== undefined && v !== '');

/** Nur die Farben tauschen, der Rest des Aussehens bleibt */
export function paint(old: Design | undefined, palette: Design): Design {
	const rest = Object.fromEntries(Object.entries(old ?? {}).filter(([k]) => !COLOR_KEYS.includes(k as keyof Design)));
	return { ...rest, ...palette };
}
/** Neue Vorlage dazu. Gleicher Name ersetzt die alte. */
export const withTemplate = (list: Template[], next: Template): Template[] =>
	[...list.filter((x) => x.name.toLowerCase() !== next.name.toLowerCase()), copy(next)].sort((a, b) => a.name.localeCompare(b.name, 'de'));

/** Einstellungen, die zum Gerät gehören und nicht zur Darstellung: Preise, Messbereiche, Quellen */
const NOT_LOOK = new Set(['min', 'max', 'step', 'from', 'warn', 'bad', 'limit', 'price', 'feed', 'capacity', 'batterySign', 'group', 'source', 'profile', 'vat', 'extra', 'cheap', 'dear', 'grace', 'speed', 'kwh', 'kind', 'tap', 'who', 'ask', 'only', 'onlyOn', 'fixed', 'single', 'wearFrom', 'feasts', 'sound', 'volume', 'ring', 'plus', 'what', 'security', 'hidden', 'within', 'keep', 'own', 'custom']);
/** Felder, die nur bestimmen, wie eine Karte aussieht. Geräte, Namen und Aktionen gehören nie dazu. */
export const lookKeys = (fields: Field[]): string[] => [
	...new Set(fields.filter((f) => !NOT_LOOK.has(f.key) && (f.look || ['select', 'toggle', 'color', 'number'].includes(f.type) || (f.type === 'chips' && Boolean(f.options)))).map((f) => f.key))
];
/** Gleiche Art, bei eigenen Karten auch dieselbe Vorlage */
export const alike = (a: Card, b: Card) => a.type === b.type && (a.type !== 'custom' || a.config.kind === b.config.kind);

export interface What {
	style?: boolean;
	glow?: boolean;
	/** Felder aus `lookKeys`, gelten nur bei gleicher Art */
	keys?: string[];
}
/** Überträgt auf jede Karte aus `ids`. Hat die Vorlage etwas nicht, verschwindet es auch dort. */
export function transferLook(dash: Dashboard, from: Card, ids: string[], what: What) {
	for (const to of dash.views.flatMap(allCards)) {
		if (to.id === from.id || !ids.includes(to.id)) continue;
		if (what.style) {
			if (from.style && filled(from.style)) to.style = copy(from.style);
			else delete to.style;
		}
		if (what.glow) {
			// Bedingungen hängen an Geräten und bleiben, wie sie sind
			const { glow: _g, color: _c, color2: _d, ...rest } = to.frame ?? {};
			const { glow, color, color2 } = from.frame ?? {};
			const next = copy({ ...rest, ...(glow ? { glow, color, color2 } : {}) });
			if (Object.keys(next).length) to.frame = next;
			else delete to.frame;
		}
		if (what.keys && alike(from, to))
			for (const k of what.keys) {
				if (from.config[k] === undefined) delete to.config[k];
				else to.config[k] = copy(from.config[k]);
			}
	}
}

/** Verweise auf Seiten: im anderen Dashboard zählt die Seite mit demselben Namen */
export function linkViews(node: unknown, from: Dashboard, to: Dashboard) {
	if (!node || typeof node !== 'object') return;
	const o = node as Config;
	for (const [key, value] of Object.entries(o)) {
		if (key === 'view' && typeof value === 'string' && !to.views.some((v) => v.id === value)) {
			const name = from.views.find((v) => v.id === value)?.name.trim().toLowerCase();
			const same = name && to.views.find((v) => v.name.trim().toLowerCase() === name);
			if (same) o[key] = same.id;
		} else linkViews(value, from, to);
	}
}
/** Kopie einer Karte ans Ende einer Seite, auch in ein anderes Dashboard. Bei freier Anordnung behält sie ihre Größe. */
export function copyCard(card: Card, from: Dashboard, to: Dashboard, viewId: string): Card | undefined {
	const view = to.views.find((v) => v.id === viewId);
	if (!view) return;
	const next = renew(copy(card));
	delete next.from;
	delete next.tab;
	linkViews(next.config, from, to);
	if (view.free && next.pos) next.pos = { ...next.pos, x: 0, y: Math.max(0, ...cardsOf(view).map((c) => (c.pos ? c.pos.y + c.pos.h : 0))) };
	else delete next.pos;
	const last = view.rows.at(-1)?.columns[0];
	if (last) last.cards.push(next);
	else view.rows.push(row([column([next])]));
	return next;
}
