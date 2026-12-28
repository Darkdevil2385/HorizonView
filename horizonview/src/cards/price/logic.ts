/** Strompreis-Karte: Preise lesen und das günstigste Zeitfenster finden. Zeiten in ms. */

export interface PriceSlot {
	start: number;
	end: number;
	/** Preis je kWh in Cent */
	price: number;
}

export interface PriceWindow {
	start: number;
	end: number;
	average: number;
}

export type PriceLevel = 'low' | 'mid' | 'high';

export const WINDOW_HOURS = 3;
const QUARTER = 15 * 60_000;
const HOUR = 4 * QUARTER;

const TIME_KEYS = ['start_time', 'start', 'startsAt', 'starts_at', 'time'];
const PRICE_KEYS = ['price', 'total', 'value', 'price_per_kwh', 'price_ct_per_kwh'];

const pick = (entry: Record<string, unknown>, keys: string[]) =>
	keys.map((key) => entry[key]).find((value) => value !== undefined && value !== null);

/** Liste von Preisen in Abschnitte wandeln: sortiert, ohne doppelte und ohne ungültige */
export function toSlots(list: unknown, factor = 100): PriceSlot[] {
	if (!Array.isArray(list)) return [];
	const prices = new Map<number, number>();
	for (const entry of list) {
		if (!entry || typeof entry !== 'object') continue;
		const start = new Date(pick(entry, TIME_KEYS) as string).getTime();
		const raw = pick(entry, PRICE_KEYS);
		const price = Number(raw);
		if (raw === undefined || Number.isNaN(start) || !Number.isFinite(price)) continue;
		prices.set(start, price * ('price_ct_per_kwh' in entry ? 1 : factor));
	}
	const sorted = [...prices].sort((a, b) => a[0] - b[0]);
	let length = HOUR;
	return sorted.map(([start, price], i) => {
		const next = sorted[i + 1]?.[0];
		// Lücken nicht überbrücken: ein Abschnitt dauert höchstens eine Stunde
		if (next !== undefined) length = Math.min(next - start, HOUR);
		return { start, end: start + length, price };
	});
}

/** Antwort von `tibber.get_prices`. Ohne Angabe das erste Zuhause mit Preisen. */
export function tibberSlots(response: unknown, home?: string): PriceSlot[] {
	const prices = (response as { prices?: Record<string, unknown> } | undefined)?.prices ?? {};
	if (home) return toSlots(prices[home]);
	return (
		Object.values(prices)
			.map((list) => toSlots(list))
			.find((slots) => slots.length) ?? []
	);
}

/** Macht aus der Einheit eines Preises Cent je kWh */
export function centFactor(unit: unknown): number {
	const u = String(unit ?? '').toLowerCase();
	return /ct|cent|¢|öre/.test(u) ? 1 : /mwh/.test(u) ? 0.1 : 100;
}
/** Einheit eines Sensors, der nur den Preis von jetzt kennt */
export const isPriceUnit = (unit: unknown) => /^(€|eur|ct|cent|¢|öre|sek|nok|dkk|pln|zł|kč|czk|huf|ron|chf|gbp|£|p|usd|\$|aud|nzd)\s*\/\s*[km]wh$/i.test(String(unit ?? '').trim());

/** Preislisten in den Attributen eines Sensors, z. B. Nordpool, EPEX Spot oder Template-Sensoren */
export function sensorSlots(
	entity: { attributes?: Record<string, unknown> } | undefined
): PriceSlot[] {
	const a = entity?.attributes ?? {};
	const factor = centFactor(a.unit_of_measurement ?? a.unit);
	const parts = [a.raw_today, a.raw_tomorrow, a.today, a.tomorrow, a.prices, a.data];
	return toSlots(
		parts.flatMap((part) => (Array.isArray(part) ? part : [])),
		factor
	);
}

export const slotAt = (slots: PriceSlot[], time: number) =>
	slots.find((slot) => slot.start <= time && time < slot.end);

/**
 * Günstigstes zusammenhängendes Fenster ab `from`. Der laufende Abschnitt zählt nur mit seinem
 * Rest. Bei gleichem Preis gewinnt das frühere Fenster.
 */
export function cheapestWindow(
	slots: PriceSlot[],
	hours: number,
	from: number,
	/** spätestens dann fertig */
	until = Infinity
): PriceWindow | undefined {
	const length = hours * HOUR;
	const ahead = slots
		.filter((slot) => slot.end > from && slot.start < until)
		.map((slot) => ({ ...slot, start: Math.max(slot.start, from), end: Math.min(slot.end, until) }));
	// Das Optimum beginnt oder endet immer an einer Preisgrenze
	const starts = new Set(ahead.flatMap((slot) => [slot.start, slot.end - length]));
	let best: PriceWindow | undefined;
	for (const start of [...starts].sort((a, b) => a - b)) {
		const end = start + length;
		let covered = 0;
		let sum = 0;
		for (const slot of ahead) {
			const part = Math.min(slot.end, end) - Math.max(slot.start, start);
			if (part <= 0) continue;
			covered += part;
			sum += part * slot.price;
		}
		if (covered < length) continue;
		const average = sum / length;
		if (!best || average < best.average - 1e-9) best = { start, end, average };
	}
	return best;
}

/** Die günstigsten Abschnitte, auch mit Pausen dazwischen, zusammen `need` ms lang */
export function cheapestParts(slots: PriceSlot[], need: number, from: number, until: number): [from: number, to: number][] {
	const ahead = slots.filter((s) => s.end > from && s.start < until).map((s) => ({ price: s.price, start: Math.max(s.start, from), end: Math.min(s.end, until) }));
	const taken: [number, number][] = [];
	for (const s of ahead.sort((a, b) => a.price - b.price || a.start - b.start)) {
		if (need <= 0) break;
		const part = Math.min(need, s.end - s.start);
		taken.push([s.start, s.start + part]);
		need -= part;
	}
	return joined(taken);
}
/** Was direkt aneinander liegt, zusammenfassen */
export function joined(parts: [number, number][]): [from: number, to: number][] {
	const out: [number, number][] = [];
	for (const [a, b] of [...parts].sort((x, y) => x[0] - y[0])) {
		const last = out.at(-1);
		if (last && a <= last[1]) last[1] = Math.max(last[1], b);
		else out.push([a, b]);
	}
	return out;
}

/** Eigene Grenzen in Cent: bis `low` günstig, ab `high` teuer */
export interface Limits {
	low?: number;
	high?: number;
}

/** Einordnung nach eigenen Grenzen, sonst im Vergleich zu den übrigen Preisen: unteres, mittleres oder oberes Drittel */
export function priceLevel(price: number, slots: PriceSlot[], limits?: Limits): PriceLevel {
	if (limits?.low !== undefined || limits?.high !== undefined) return price <= (limits.low ?? -Infinity) ? 'low' : price >= (limits.high ?? Infinity) ? 'high' : 'mid';
	const { min, max } = priceRange(slots);
	// Bei fast gleichen Preisen lohnt sich keine Einordnung
	if (max - min < 1) return 'mid';
	const share = (price - min) / (max - min);
	return share <= 1 / 3 ? 'low' : share >= 2 / 3 ? 'high' : 'mid';
}

export function priceRange(slots: PriceSlot[]): { min: number; max: number } {
	const prices = slots.map((slot) => slot.price);
	return prices.length
		? { min: Math.min(...prices), max: Math.max(...prices) }
		: { min: 0, max: 0 };
}

/** Beginn des Tages in Ortszeit, `days` Tage weiter (stimmt auch bei der Zeitumstellung) */
export function dayStart(time: number, days = 0): number {
	const d = new Date(time);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

export const onDay = (slots: PriceSlot[], time: number) => {
	const start = dayStart(time);
	const end = dayStart(time, 1);
	return slots.filter((slot) => slot.start >= start && slot.start < end);
};

/** Dauer aus der Karte: 0,5 bis 12 Stunden in halben Schritten */
export const windowHours = (value: unknown) =>
	Math.min(12, Math.max(0.5, Math.round((Number(value) || WINDOW_HOURS) * 2) / 2));

/** Börsenpreise um Steuer und Aufschlag ergänzen */
export const withExtra = (slots: PriceSlot[], vat: number, extra: number): PriceSlot[] => (vat || extra ? slots.map((s) => ({ ...s, price: s.price * (1 + vat / 100) + extra })) : slots);

/** Nach Dauer gewichtet, weil Abschnitte verschieden lang sein können */
export function averagePrice(slots: PriceSlot[]): number | undefined {
	const length = slots.reduce((sum, s) => sum + s.end - s.start, 0);
	return length ? slots.reduce((sum, s) => sum + s.price * (s.end - s.start), 0) / length : undefined;
}

/** Durchschnitt, wenn man jetzt sofort beginnt. Nur, wenn für die ganze Dauer Preise da sind. */
export function priceFrom(slots: PriceSlot[], hours: number, from: number): number | undefined {
	const end = from + hours * HOUR;
	const parts = slots.filter((s) => s.end > from && s.start < end).map((s) => ({ ...s, start: Math.max(s.start, from), end: Math.min(s.end, end) }));
	return parts.reduce((sum, s) => sum + s.end - s.start, 0) >= end - from ? averagePrice(parts) : undefined;
}

/** Nächster Zeitpunkt für eine Uhrzeit wie „07:00“ */
export function nextTime(time: unknown, now: number): number | undefined {
	const [, h, m] = /^(\d{1,2}):(\d{2})/.exec(String(time ?? '')) ?? [];
	if (h === undefined) return undefined;
	const at = (days: number) => {
		const d = new Date(dayStart(now, days));
		return d.setHours(Number(h), Number(m));
	};
	return at(0) > now ? at(0) : at(1);
}
