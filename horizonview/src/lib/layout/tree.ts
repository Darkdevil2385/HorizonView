import type { Card, Column, Config, Dashboard, Row, View } from '$lib/types';

let counter = 0;
export const newId = () =>
	Date.now().toString(36) + (counter++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 5);

export const card = (type: string, config: Config = {}): Card => ({ id: newId(), type, config });
export const column = (cards: Card[] = [], width = 1): Column => ({ id: newId(), width, cards });
export const row = (columns: Column[], title?: string): Row => ({ id: newId(), title, columns });
export const view = (name: string, icon: string, rows: Row[] = []): View => ({ id: newId(), name, icon, rows });

export const dashboard = (id: string, name: string, views: View[] = []): Dashboard => ({
	version: 1,
	id,
	name,
	rev: 0,
	look: { mode: 'auto', effects: 'full' },
	views
});

/** Kürzel für Dateien und Adressen: „Küche oben“ → `kueche-oben` */
export function slug(text: string, taken: string[] = []): string {
	const base =
		text
			.toLowerCase()
			.replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!)
			.normalize('NFD')
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 30)
			.replace(/-$/, '') || 'dashboard';
	let out = base;
	for (let i = 2; taken.includes(out); i++) out = `${base}-${i}`;
	return out;
}

/** Karten, die in einem Kartenstapel liegen */
export const inside = (c: Card): Card[] => (c.type === 'stack' && Array.isArray(c.config?.cards) ? (c.config.cards as Card[]) : []);
/** Alle Karten einer Seite, auch die in Stapeln. `cardsOf` kennt nur die, die selbst einen Platz haben. */
export const allCards = (view: View): Card[] => view.rows.flatMap((r) => r.columns).flatMap((c) => c.cards).flatMap((c) => [c, ...inside(c)]);
/** Neue Kennungen für eine Kopie, auch für die Karten darin */
export function renew(c: Card): Card {
	c.id = newId();
	for (const x of inside(c)) x.id = newId();
	return c;
}
/** Wohin eine neue Karte kommt: die Liste einer Spalte oder eines Stapels */
export function listOf(dash: Dashboard, id: string): Card[] | undefined {
	const column = dash.views.flatMap((v) => v.rows).flatMap((r) => r.columns).find((c) => c.id === id);
	if (column) return column.cards;
	const stack = dash.views.flatMap(allCards).find((c) => c.id === id && c.type === 'stack');
	if (!stack) return;
	stack.config.cards ??= [];
	return stack.config.cards;
}

export interface Place {
	view: View;
	row: Row;
	column: Column;
	index: number;
	/** Stapel, in dem die Karte liegt. `column` ist dann nur eine Hülle um seine Liste. */
	stack?: Card;
}

export function findCard(dash: Dashboard, id: string): Place | undefined {
	for (const v of dash.views)
		for (const r of v.rows)
			for (const c of r.columns) {
				const index = c.cards.findIndex((x) => x.id === id);
				if (index >= 0) return { view: v, row: r, column: c, index };
				for (const stack of c.cards) {
					const at = inside(stack).findIndex((x) => x.id === id);
					if (at >= 0) return { view: v, row: r, column: { id: stack.id, width: 1, cards: inside(stack) }, index: at, stack };
				}
			}
}

export function removeCard(dash: Dashboard, id: string): Card | undefined {
	const place = findCard(dash, id);
	return place?.column.cards.splice(place.index, 1)[0];
}

export function duplicateCard(dash: Dashboard, id: string): Card | undefined {
	const place = findCard(dash, id);
	if (!place) return;
	const copy = renew(JSON.parse(JSON.stringify(place.column.cards[place.index])) as Card);
	delete copy.from;
	if (copy.pos) copy.pos.y += copy.pos.h;
	place.column.cards.splice(place.index + 1, 0, copy);
	return copy;
}

/** Karte in einen Stapel legen. Ein Stapel im Stapel ginge beim Wischen durcheinander. */
export function putInside(dash: Dashboard, id: string, stackId: string) {
	const card = findCard(dash, id);
	const list = listOf(dash, stackId);
	if (!card || !list || card.column.cards[card.index].type === 'stack' || card.stack?.id === stackId) return;
	const moved = removeCard(dash, id)!;
	delete moved.pos;
	list.push(moved);
}
/** Aus dem Stapel zurück auf die Seite, gleich dahinter */
export function takeOut(dash: Dashboard, id: string) {
	const from = findCard(dash, id);
	const home = from?.stack && findCard(dash, from.stack.id);
	if (!home) return;
	const moved = removeCard(dash, id)!;
	delete moved.pos;
	delete moved.tab;
	home.column.cards.splice(home.index + 1, 0, moved);
}

/** In eine andere Ansicht: erste Spalte der letzten Zeile, sonst eine neue Zeile */
export function moveToView(dash: Dashboard, id: string, viewId: string) {
	const target = dash.views.find((v) => v.id === viewId);
	if (!target) return;
	const moved = removeCard(dash, id);
	if (!moved) return;
	delete moved.pos;
	const last = target.rows.at(-1)?.columns[0];
	if (last) last.cards.push(moved);
	else target.rows.push(row([column([moved])]));
}

export function move<T>(list: T[], from: number, to: number) {
	if (to < 0 || to >= list.length) return;
	list.splice(to, 0, ...list.splice(from, 1));
}

/** Alle Entitäten einer Einstellung, egal wie tief sie stecken */
export function entitiesIn(value: unknown, out = new Set<string>()): Set<string> {
	if (typeof value === 'string') {
		if (/^[a-z_]+\.[a-z0-9_]+$/.test(value)) out.add(value);
	} else if (value && typeof value === 'object') for (const v of Object.values(value)) entitiesIn(v, out);
	return out;
}
