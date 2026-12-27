import type { Card, Place, View } from '$lib/types';
import { card, newId } from './tree';

/** Freie Anordnung: 48 Spalten, Höhe in Einheiten von 10 px, beides mit Nachkommastellen. Der Abstand zwischen Karten steckt mit drin. */
export const COLS = 48;
export const UNIT = 10;
export const MIN_W = 3;
/** Genauer als ein Bildpunkt, ohne lange Zahlen in der Datei */
export const exact = (n: number) => Math.round(n * 1000) / 1000;
/** Karten, die sich nur durch Rundung berühren, überlappen nicht */
const HAIR = 0.02;

export interface Item {
	id: string;
	pos: Place;
}

const across = (a: Place, b: Place) => a.x < b.x + b.w - HAIR && b.x < a.x + a.w - HAIR;
const overlap = (a: Place, b: Place) => across(a, b) && a.y < b.y + b.h - HAIR && b.y < a.y + a.h - HAIR;
const ordered = <T extends Item>(items: T[]) => [...items].sort((a, b) => a.pos.y - b.pos.y || a.pos.x - b.pos.x);

/** Keine Karte liegt auf einer anderen. `first` bleibt, wo sie ist, die anderen rutschen nach unten. */
export function settle(items: Item[], first?: string): Item[] {
	const done: Item[] = items.filter((i) => i.id === first);
	for (const item of ordered(items.filter((i) => i.id !== first))) {
		const pos = { ...item.pos };
		for (let hit; (hit = done.find((d) => overlap(d.pos, pos))); ) pos.y = exact(hit.pos.y + hit.pos.h);
		done.push({ id: item.id, pos });
	}
	return ordered(done);
}

/** Alles nach oben schieben, bis es anstößt */
export function closeGaps(items: Item[]): Item[] {
	const done: Item[] = [];
	for (const { id, pos } of ordered(items))
		done.push({ id, pos: { ...pos, y: Math.max(0, ...done.filter((d) => across(d.pos, pos)).map((d) => d.pos.y + d.pos.h)) } });
	return ordered(done);
}

/**
 * Leere Spalten am Rand und leere Zeilen oben fallen weg, der Rest füllt die Breite.
 * Eine einzelne schmale Karte bleibt, wie sie ist.
 */
export function fitWidth(items: Item[]): Item[] {
	if (!items.length) return items;
	const left = Math.min(...items.map((i) => i.pos.x));
	const right = Math.max(...items.map((i) => i.pos.x + i.pos.w));
	const top = Math.min(...items.map((i) => i.pos.y));
	const wide = right - left >= COLS * 0.6;
	const at = (x: number) => (wide ? exact(((x - left) * COLS) / (right - left)) : x);
	return items.map(({ id, pos }) => ({ id, pos: { ...pos, x: at(pos.x), w: exact(at(pos.x + pos.w) - at(pos.x)), y: exact(pos.y - top) } }));
}

/**
 * Zeilenhöhe, mit der `rows` Zeilen den Platz füllen. Ohne feste Schwelle, damit beim Ändern der Fenstergröße nichts springt:
 * bis zum 1,6-fachen gestreckt, bis auf 80 % gestaucht. Eine Seite, die ohnehin gerollt wird, behält ihre Höhe.
 */
export function rowHeight(rows: number, space: number, all = false): number {
	if (rows <= 0 || space <= 0) return UNIT;
	const want = space / rows;
	if (want < 8) return Math.min(UNIT, 16 - want);
	return Math.floor(Math.min(want, all ? 40 : 16) * 100) / 100;
}

export const cardsOf = (view: View): Card[] => view.rows.flatMap((r) => r.columns).flatMap((c) => c.cards);

/** Platz aller Karten einer Seite. Neue Karten ohne Platz kommen nebeneinander ans Ende. */
export function arrange(cards: Card[], small: (c: Card) => boolean = () => false): Item[] {
	const items = settle(cards.filter((c) => c.pos).map((c) => ({ id: c.id, pos: { ...c.pos! } })));
	const bottom = Math.max(0, ...items.map((i) => i.pos.y + i.pos.h));
	let [x, y, height] = [0, bottom, 0];
	for (const c of cards.filter((c) => !c.pos)) {
		const [w, h] = small(c) ? [12, 10] : [16, 22];
		if (x + w > COLS) [x, y, height] = [0, y + height, 0];
		items.push({ id: c.id, pos: { x, y, w, h } });
		x += w;
		height = Math.max(height, h);
	}
	return items;
}

/** Kanten rasten an nahen Kanten anderer Karten ein. `reach`: wie nah, in Spalten und Zeilen */
export function snap(pos: Place, others: Place[], mode: { move?: boolean; e?: boolean; s?: boolean }, reach: [number, number] = [1, 2]): Place {
	const near = (value: number, edges: number[], by: number) => edges.reduce<number | undefined>((best, e) => (Math.abs(e - value) <= by && (best === undefined || Math.abs(e - value) < Math.abs(best - value)) ? e : best), undefined);
	const xs = [0, COLS, ...others.flatMap((o) => [o.x, o.x + o.w])];
	const ys = [0, ...others.flatMap((o) => [o.y, o.y + o.h])];
	const out = { ...pos };
	if (mode.move) {
		const top = near(pos.y, ys, reach[1]);
		const end = near(pos.y + pos.h, ys, reach[1]);
		out.y = top ?? (end !== undefined ? end - pos.h : pos.y);
		const left = near(pos.x, xs, reach[0]);
		const right = near(pos.x + pos.w, xs, reach[0]);
		out.x = left ?? (right !== undefined ? right - pos.w : pos.x);
	}
	if (mode.e) out.w = (near(pos.x + pos.w, xs, reach[0]) ?? pos.x + pos.w) - pos.x;
	if (mode.s) out.h = (near(pos.y + pos.h, ys, reach[1]) ?? pos.y + pos.h) - pos.y;
	return clamp(out);
}

export function clamp(p: Place, minH = 2): Place {
	const w = Math.min(COLS, Math.max(MIN_W, p.w));
	return { w: exact(w), h: exact(Math.max(minH, p.h)), x: exact(Math.min(COLS - w, Math.max(0, p.x))), y: exact(Math.max(0, p.y)) };
}

/** Aus einer Karte mit mehreren Einträgen wird je Eintrag eine Karte. `key`: wo die Einträge stehen. Zurück geht es mit `mergeCards`. */
export function splitCard(view: View, id: string, key: string) {
	const home = view.rows.flatMap((r) => r.columns).find((c) => c.cards.some((x) => x.id === id));
	const index = home?.cards.findIndex((x) => x.id === id) ?? -1;
	const old = home?.cards[index];
	if (!home || !old) return;
	const entries = (old.config[key] ?? []) as Record<string, unknown>[];
	const area = old.pos ?? { x: 0, y: 0, w: 24, h: 10 };
	const n = Math.max(1, Math.min(Number(old.config.columns) || 2, entries.length, Math.floor(area.w / 4)));
	const edge = (i: number) => exact(area.x + (i * area.w) / n);
	const h = key === 'buttons' ? 8 : Math.max(8, exact(area.h / Math.ceil(entries.length / n)));
	const { [key]: _entries, ...config } = old.config;
	const { title: _title, ...rest } = config;
	const from = { id: newId(), config, ...(old.pos ? { pos: old.pos } : {}) };
	home.cards.splice(index, 1, ...entries.map((entry, i): Card => ({
		...card(old.type, key === 'buttons' ? { columns: 1, buttons: [entry] } : { ...JSON.parse(JSON.stringify(rest)), columns: 1, single: true, [key]: [entry] }),
		id: newId(),
		from: JSON.parse(JSON.stringify(from)),
		...(old.frame ? { frame: JSON.parse(JSON.stringify(old.frame)) } : {}),
		...(old.style ? { style: JSON.parse(JSON.stringify(old.style)) } : {}),
		pos: { x: edge(i % n), y: exact(area.y + Math.floor(i / n) * h), w: exact(edge((i % n) + 1) - edge(i % n)), h }
	})));
}

/**
 * Karten, die zusammen eine Karte waren. Ohne Merkmal (vor 0.7 aufgeteilt) zählen gleiche Karten mit je einem Eintrag,
 * bei Knöpfen nur solche, die aneinanderstoßen: einzelne Knöpfe legt man auch von Hand an.
 */
export function partsOf(view: View, id: string, key: string): Card[] {
	const all = cardsOf(view);
	const me = all.find((c) => c.id === id);
	if (!me) return [];
	if (me.from) return all.filter((c) => c.type === me.type && c.from?.id === me.from!.id);
	const alike = all.filter((c) => c.type === me.type && !c.from && c.config[key]?.length === 1 && (key === 'buttons' || c.config.single));
	if (!alike.includes(me) || key !== 'buttons') return alike.includes(me) ? alike : [];
	const near = (a?: Place, b?: Place) => a && b && a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
	const found = new Set([me]);
	for (const a of found) for (const b of alike) if (near(a.pos, b.pos)) found.add(b);
	return alike.filter((c) => found.has(c));
}

/** Macht `splitCard` rückgängig: eine Karte mit allen Einträgen, dort, wo die Teile stehen */
export function mergeCards(view: View, id: string, key: string): Card | undefined {
	const parts = partsOf(view, id, key);
	if (parts.length < 2) return;
	const first = parts[0];
	const { [key]: _entry, columns: _columns, ...shared } = first.config;
	const merged: Card = { ...first, config: { ...(first.from?.config ?? (key === 'buttons' ? { columns: 2 } : shared)), [key]: parts.flatMap((c) => c.config[key]) } };
	delete merged.from;
	const spots = parts.flatMap((c) => c.pos ?? []);
	if (spots.length) {
		const [x, y] = [Math.min(...spots.map((p) => p.x)), Math.min(...spots.map((p) => p.y))];
		const box = { x, y, w: Math.max(...spots.map((p) => p.x + p.w)) - x, h: Math.max(...spots.map((p) => p.y + p.h)) - y };
		// Weit verstreut: nicht über die halbe Seite spannen, sondern so groß wie früher
		const close = spots.reduce((sum, p) => sum + p.w * p.h, 0) >= box.w * box.h * 0.6;
		const { w, h } = first.from?.pos ?? { w: 24, h: 20 };
		merged.pos = close ? box : clamp({ ...spots[0], w, h });
	}
	for (const column of view.rows.flatMap((r) => r.columns)) column.cards = column.cards.flatMap((c) => (c.id === first.id ? [merged] : parts.includes(c) ? [] : [c]));
	return merged;
}
