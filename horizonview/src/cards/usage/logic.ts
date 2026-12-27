import type { HassEntity } from 'home-assistant-js-websocket';
import type { EntityEntry } from '$lib/ha/ha.svelte';
import { domainOf } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { dayStart } from '../price/logic';

/** Verbrauch aus Zählern: Zeiträume, Vergleich, Kosten und Hochrechnung. Nur Rechnen, ohne Home Assistant. */

export type Kind = 'power' | 'water' | 'gas' | 'heat' | 'other';
export type Span = 'day' | 'week' | 'month' | 'year';
/** Beginn des Tages oder der Stunde → Zuwachs */
export type Sums = Map<number, number>;
export const KINDS: Record<Kind, { name: string; icon: string; color: string }> = {
	power: { name: 'Strom', icon: 'mdi:flash', color: '#e8a33d' },
	water: { name: 'Wasser', icon: 'mdi:water', color: '#3f9bf0' },
	gas: { name: 'Gas', icon: 'mdi:fire', color: '#f0743a' },
	heat: { name: 'Heizung', icon: 'mdi:radiator', color: '#e2566f' },
	other: { name: 'Zähler', icon: 'mdi:counter', color: '#8b7bf0' }
};
export const kindOf = (m: Config): Kind => (m.kind in KINDS ? m.kind : 'other');
export const SPANS: [Span, string][] = [['day', 'Tag'], ['week', 'Woche'], ['month', 'Monat'], ['year', 'Jahr']];

const DAY = 86_400_000;
const date = (time: number) => new Date(time);
/** `back`: 0 läuft gerade, 1 der Zeitraum davor … */
export function periodOf(span: Span, now: number, back = 0): [start: number, end: number] {
	const d = date(now);
	const [y, m] = [d.getFullYear(), d.getMonth()];
	if (span === 'day') return [dayStart(now, -back), dayStart(now, 1 - back)];
	if (span === 'week') {
		const monday = -((d.getDay() + 6) % 7) - back * 7;
		return [dayStart(now, monday), dayStart(now, monday + 7)];
	}
	return span === 'month' ? [new Date(y, m - back, 1).getTime(), new Date(y, m - back + 1, 1).getTime()] : [new Date(y - back, 0, 1).getTime(), new Date(y - back + 1, 0, 1).getTime()];
}
/** Derselbe Zeitraum ein Jahr früher. Tage und Wochen rücken 52 Wochen zurück, damit die Wochentage passen. */
export function yearBefore(span: Span, start: number): [number, number] {
	const d = date(start);
	if (span === 'day') return [dayStart(start, -364), dayStart(start, -363)];
	if (span === 'week') return [dayStart(start, -364), dayStart(start, -357)];
	return span === 'month' ? [new Date(d.getFullYear() - 1, d.getMonth(), 1).getTime(), new Date(d.getFullYear() - 1, d.getMonth() + 1, 1).getTime()] : [new Date(d.getFullYear() - 1, 0, 1).getTime(), d.getTime()];
}

export function sum(sums: Sums, from: number, to: number): number | undefined {
	let total: number | undefined;
	for (const [at, value] of sums) if (at >= from && at < to) total = (total ?? 0) + value;
	return total;
}
/** Die Stücke eines Zeitraums: Stunden, Tage oder Monate */
export function pieces(span: Span, start: number, end: number): [number, number][] {
	const out: [number, number][] = [];
	for (let at = start; at < end; ) {
		const d = date(at);
		// Über den Kalender, sonst fehlt an Tagen mit Zeitumstellung eine Stunde
		const next = span === 'day' ? at + 3_600_000 : span === 'year' ? new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() : dayStart(at, 1);
		out.push([at, next]);
		at = next;
	}
	return out;
}

/** Bis hierhin zählt der Vergleich: gleich viele ganze Tage und derselbe Teil des laufenden Tages */
export function same(sums: Sums, hours: Sums, span: Span, start: number, now: number, ref: [number, number]): number | undefined {
	if (span === 'day') {
		const until = now - start;
		if (hours.size && [...hours.keys()].some((at) => at >= ref[0] && at < ref[1])) {
			let total = 0;
			for (const [at, value] of hours) if (at >= ref[0] && at < ref[1]) total += value * Math.min(1, Math.max(0, (ref[0] + until - at) / 3_600_000));
			return total;
		}
		const all = sum(sums, ...ref);
		return all === undefined ? undefined : all * Math.min(1, until / DAY);
	}
	const today = dayStart(now);
	const [a, b] = [date(ref[0]), date(now)];
	// Im Jahr zählt das Datum, sonst der wievielte Tag. Der 31. in einem kurzen Monat zählt bis zu dessen Ende.
	const sameDay = span === 'year' ? new Date(a.getFullYear(), b.getMonth(), b.getDate()).getTime() : dayStart(ref[0], Math.round((today - start) / DAY));
	const cut = Math.min(sameDay, ref[1]);
	const whole = sum(sums, ref[0], cut);
	const part = cut < ref[1] ? (sums.get(cut) ?? 0) * ((now - today) / DAY) : 0;
	return whole === undefined && !part ? undefined : (whole ?? 0) + part;
}

export interface View {
	start: number;
	end: number;
	running: boolean;
	total?: number;
	/** Verbrauch im Vergleichszeitraum, beim laufenden nur bis zum gleichen Punkt */
	before?: number;
	/** Gegen wen verglichen wird */
	against?: 'before' | 'year';
	bars: { start: number; end: number; value?: number; before?: number; future: boolean }[];
	/** Hochrechnung bis zum Ende */
	expected?: number;
}
/** `versus`: ohne Angabe Vorjahr, wenn es eins gibt, bei Monat und Jahr. Sonst der Zeitraum davor. */
export function viewOf(days: Sums, hours: Sums, span: Span, now: number, back: number, versus?: string): View {
	const [start, end] = periodOf(span, now, back);
	const running = end > now;
	const first = Math.min(...days.keys());
	const full = (ref: [number, number]) => first <= ref[0] || (first < ref[0] + DAY && span === 'day');
	const prior = periodOf(span, now, back + 1);
	const year = yearBefore(span, start);
	const choice: 'before' | 'year' = versus === 'before' || versus === 'year' ? versus : (span === 'month' || span === 'year') && full(year) ? 'year' : 'before';
	const ref = choice === 'year' ? year : prior;
	const usable = full(ref);
	const detail = span === 'day' ? hours : days;
	const old = usable ? pieces(span, ...ref) : [];
	const bars = pieces(span, start, end).map(([from, to], i) => ({ start: from, end: to, value: from <= now ? sum(detail, from, to) : undefined, before: old[i] && sum(detail, ...old[i]), future: from > now }));
	const total = span === 'day' ? (sum(hours, start, end) ?? days.get(start)) : sum(days, start, end);
	const before = !usable ? undefined : running ? same(days, hours, span, start, now, ref) : sum(days, ...ref);

	let expected: number | undefined;
	if (running && total !== undefined && (span === 'month' || span === 'year')) {
		const last = full(year) ? { all: sum(days, ...year), part: same(days, hours, span, start, now, year) } : undefined;
		const gone = (now - start) / (end - start);
		// Mit dem Vorjahr stimmt auch die Jahreszeit. Ohne genügt es nur für den Monat, und erst nach ein paar Tagen.
		if (last?.all && last.part && last.part / last.all > 0.03) expected = total + (last.all - last.part) * Math.min(3, Math.max(0.33, total / last.part));
		else if (span === 'month' && gone > 0.15) expected = total / gone;
	}
	return { start, end, running, total, before, against: before === undefined ? undefined : choice, bars, expected };
}

const num = (v: unknown) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
/** Verbrauch und Grundgebühr in Euro. `amount` in der Einheit des Zählers. */
export function costOf(m: Config, amount: number | undefined, unit: string, from: number, to: number): number | undefined {
	const kind = kindOf(m);
	const cubic = num(m.cubic);
	const cent = num(m.price);
	const perUnit = kind === 'water' ? cubic : cent === undefined ? undefined : (cent / 100) * (kind === 'gas' && unit === 'm³' ? (num(m.factor) ?? 10.5) : 1);
	const base = num(m.base);
	if (amount === undefined || (perUnit === undefined && base === undefined)) return undefined;
	let fee = 0;
	if (base) for (const [a, b] of pieces('year', new Date(date(from).getFullYear(), date(from).getMonth(), 1).getTime(), to)) fee += (base * Math.max(0, Math.min(b, to) - Math.max(a, from))) / (b - a);
	return amount * (perUnit ?? 0) + fee;
}

/** Diese Einheiten rechnet Home Assistant um, alle anderen bleiben, wie der Zähler sie meldet */
export const unitFor = (unit: string) => (/^(L|mL|m³)$/.test(unit) ? 'm³' : /^(Wh|kWh|MWh)$/.test(unit) ? 'kWh' : unit);
/** Wenig Wasser liest sich in Litern besser */
export function shown(value: number, unit: string, kind: Kind): { value: number; unit: string; digits: number } {
	if (unit === 'm³' && kind === 'water' && Math.abs(value) < 2) return { value: value * 1000, unit: 'L', digits: 0 };
	return { value, unit, digits: Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2 };
}

const TOTAL = /haus|gesamt|total|haupt|main|zähler|zaehler|meter|household|import|bezug|consum|verbrauch/i;
const PART = /wasch|wash|spül|spuel|dish|trockner|dryer|sauger|vacuum|kaffee|coffee|steckdose|plug|socket|solar|pv|batter|akku|einspeis|export|feed|return|wallbox|charg|garten|gestern|yesterday|letzte|last|kosten|cost/i;
/** Fängt immer wieder bei null an. Geht auch, der durchlaufende Zähler ist aber besser. */
const RESETS = /heute|today|täglich|taeglich|daily|monat|month|woche|week|jahr|year/i;
/** Zähler fürs ganze Haus. Wasser und Gas immer, Strom nur, wenn der Name eindeutig ist. */
export function findMeters(all: HassEntity[], entry: (id: string) => EntityEntry | undefined, prefs?: Record<string, any>): Config[] {
	const out: Config[] = [];
	const add = (kind: Kind, entity: string) => {
		if (out.some((m) => m.entity === entity)) return;
		// Zwei Stromzähler, etwa Tag- und Nachttarif, brauchen einen Namen
		const twin = out.some((m) => m.kind === kind);
		out.push({ kind, entity, ...(twin && { name: String(all.find((e) => e.entity_id === entity)?.attributes.friendly_name ?? entity) }) });
	};
	const known = new Set(all.map((e) => e.entity_id));
	// Wer das Energie-Dashboard eingerichtet hat, hat die richtigen schon ausgesucht
	for (const s of (prefs?.energy_sources ?? []) as Record<string, any>[]) {
		const kind = ({ grid: 'power', gas: 'gas', water: 'water' } as const)[s.type as 'grid'];
		const ids = [s.stat_energy_from, ...((s.flow_from ?? []) as Record<string, any>[]).map((f) => f.stat_energy_from)];
		if (kind) for (const id of ids) if (known.has(id)) add(kind, id);
	}
	for (const [kind, cls] of [['power', 'energy'], ['water', 'water'], ['gas', 'gas']] as const) {
		if (out.some((m) => m.kind === kind)) continue;
		const fit = all.filter((e) => domainOf(e.entity_id) === 'sensor' && e.attributes.device_class === cls && String(e.attributes.state_class ?? '').startsWith('total') && !entry(e.entity_id)?.hidden_by);
		const words = (e: HassEntity) => `${e.entity_id} ${e.attributes.friendly_name ?? ''}`;
		const whole = fit.filter((e) => !PART.test(words(e)));
		const best = [whole.filter((e) => !RESETS.test(words(e))), whole].map((list) => list.find((e) => TOTAL.test(words(e))) ?? (kind === 'power' ? undefined : list[0])).find(Boolean);
		if (best) add(kind, best.entity_id);
	}
	return out;
}
