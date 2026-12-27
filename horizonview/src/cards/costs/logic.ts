import type { Config } from '$lib/types';
import type { Amount } from '../energy/consumers.svelte';
import { parentOf } from '../energy/consumers';
import { periodOf, sum, viewOf, type Span, type View } from '../usage/logic';

export interface Entry {
	item: Config;
	/** Platz in der Liste der Einstellungen, daran hängt die Farbe */
	index: number;
	kwh?: number;
	cost?: number;
	/** Gegenüber dem Zeitraum davor in Prozent */
	change?: number;
	/** Anteil an allen Geräten, 0 bis 1 */
	share?: number;
	/** Steckt hinter einem anderen Gerät und zählt in der Summe nicht noch einmal */
	inside?: string;
	view: View;
}
const total = (list: Entry[], key: 'kwh' | 'cost') => {
	const all = list.filter((e) => !e.inside).map((e) => e[key]).filter((v) => v !== undefined);
	return all.length ? all.reduce((a, b) => a + b, 0) : undefined;
};
/** Eine Zeile je Gerät, das teuerste zuerst */
export function rank(items: Config[], got: Map<string, Amount>, span: Span, now: number, back = 0): { list: Entry[]; kwh?: number; cost?: number } {
	const [start, end] = periodOf(span, now, back);
	const list = items.map((item, index): Entry => {
		const a = got.get(item.entity);
		const view = viewOf(a?.days ?? new Map(), a?.hours ?? new Map(), span, now, back, 'before');
		const kwh = view.total;
		return { item, index, view, kwh, cost: a ? sum(a.cost, start, end) : undefined, change: view.before && kwh !== undefined ? Math.round((kwh / view.before - 1) * 100) : undefined, inside: parentOf(item, items)?.entity };
	});
	const [kwh, cost] = [total(list, 'kwh'), total(list, 'cost')];
	const by = (e: Entry) => (cost ? (e.cost ?? 0) : (e.kwh ?? 0));
	const whole = cost || kwh;
	return { list: list.map((e) => ({ ...e, share: whole ? by(e) / whole : undefined })).sort((a, b) => by(b) - by(a) || a.index - b.index), kwh, cost };
}
/** Ab wann stündlich gerechnet wird und wie weit die Daten zurückreichen müssen */
export function reach(span: Span, now: number, back = 0): { from: number; to: number; fine: number } {
	const [start, to] = periodOf(span, now, back);
	const [from] = periodOf(span, now, back + 1);
	return { from, to, fine: span === 'year' ? Infinity : span === 'day' ? from : start };
}
/** Was gezeigt wird und was unter „weitere“ fällt */
export function cut(list: Entry[], max: number, zero = false): { shown: Entry[]; rest: Entry[] } {
	const useful = zero ? list : list.filter((e) => (e.kwh ?? 0) >= 0.005);
	return { shown: useful.slice(0, max), rest: useful.slice(max) };
}
/** Kreisstücke für den Ring, Umfang 100. Zwischen den Stücken bleibt ein Spalt. */
export function ringOf(parts: { key: string; value: number; color: string }[], gap = 1): { key: string; color: string; from: number; length: number }[] {
	const list = parts.filter((p) => p.value > 0);
	const all = list.reduce((a, p) => a + p.value, 0);
	let at = 0;
	return list.map((p) => {
		const part = (p.value / all) * 100;
		const out = { key: p.key, color: p.color, from: at, length: Math.max(0.3, part - (list.length > 1 ? gap : 0)) };
		at += part;
		return out;
	});
}
/** Kosten im Jahr für etwas, das immer läuft */
export const yearly = (watts: number, cent: number) => (watts * 8.76 * cent) / 100;
