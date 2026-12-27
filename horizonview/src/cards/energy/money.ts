import { dayStart } from '../price/logic';
import type { Meters } from './prefs';

/** Woraus sich Kosten und Ersparnis ergeben: Tageszähler, Kosten und Preis */
export const METERS = ['solar', 'home', 'gridIn', 'gridOut', 'batteryIn', 'batteryOut', 'cost', 'price'] as const;
export type Meter = (typeof METERS)[number];
/** Ein Tag: kWh je Zähler, Kosten in der Währung, Preis in Cent je kWh */
export type Day = Partial<Record<Meter, number>>;
export interface Tariff {
	/** Preis und Vergütung in Cent je kWh */
	price?: number;
	feed?: number;
}
export interface Bill {
	cost?: number;
	saving?: number;
	earning?: number;
	/** Anteil des Verbrauchs, der nicht aus dem Netz kam, in Prozent */
	autarky?: number;
	/** Anteil der Erzeugung, der im Haus blieb, in Prozent */
	own?: number;
	gridIn?: number;
	solar?: number;
}

/** Ein Tag aus den Zählern des Energie-Dashboards. Der Verbrauch steht dort nicht, er ergibt sich aus allem anderen. */
export function mixDay(meters: Meters, value: (id: string) => number | undefined): Day {
	const sum = (ids: string[] | undefined) => {
		const all = (ids ?? []).map(value).filter((v) => v !== undefined);
		return all.length ? all.reduce((a, b) => a + b, 0) : undefined;
	};
	const [solar, gridIn, gridOut, out, into] = [sum(meters.solar), sum(meters.gridIn), sum(meters.gridOut), sum(meters.batteryOut), sum(meters.batteryIn)];
	const home = gridIn === undefined ? undefined : Math.max(0, (solar ?? 0) + gridIn - (gridOut ?? 0) + (out ?? 0) - (into ?? 0));
	return Object.fromEntries(Object.entries({ solar, gridIn, gridOut, batteryIn: into, batteryOut: out, home }).filter(([, v]) => v !== undefined));
}

export interface Row {
	start: number;
	state?: number | null;
	mean?: number | null;
}
/** So viel verbraucht kein Haushalt an einem Tag. Höhere Stände sind Aussetzer der Integration. */
const LIMIT = 1000;

/**
 * Verbrauch je Tag aus den stündlichen Zählerständen. Die Summen von Home Assistant taugen dafür nicht:
 * Ein einziger Aussetzer des Zählers bleibt für immer darin, bei Kosten zählt es das Zurücksetzen als Minus.
 * Setzt sich ein Zähler nie zurück, zählt der Zuwachs.
 */
export function perDay(rows: Row[]): Map<number, number> {
	const good = rows.filter((r): r is Row & { state: number } => r.state != null && Number.isFinite(r.state));
	const resets = good.some((r, i) => i > 0 && r.state < good[i - 1].state * 0.9);
	const days = new Map<number, number>();
	let before = good[0]?.state;
	for (const r of good) {
		const day = dayStart(r.start);
		const gain = resets ? r.state : (days.get(day) ?? 0) + r.state - before;
		before = r.state;
		if (Math.abs(gain) <= LIMIT) days.set(day, resets ? Math.max(days.get(day) ?? -Infinity, gain) : gain);
	}
	return days;
}

/** Mittlerer Preis je Tag, umgerechnet mit `factor` in Cent */
export function pricePerDay(rows: Row[], factor: number): Map<number, number> {
	const sums = new Map<number, [number, number]>();
	for (const r of rows) {
		if (r.mean == null) continue;
		const [sum, n] = sums.get(dayStart(r.start)) ?? [0, 0];
		sums.set(dayStart(r.start), [sum + r.mean * factor, n + 1]);
	}
	return new Map([...sums].map(([day, [sum, n]]) => [day, sum / n]));
}

/** Ein Tag nach dem anderen, weil sich der Preis ändert */
export function billOf(days: Day[], tariff: Tariff): Bill {
	const sum: Record<string, number> = {};
	const add = (key: string, value: number | undefined) => value !== undefined && Number.isFinite(value) && (sum[key] = (sum[key] ?? 0) + value);
	for (const d of days) {
		const rate = tariff.price ?? d.price;
		const cost = d.cost ?? (d.gridIn !== undefined && rate !== undefined ? (d.gridIn * rate) / 100 : undefined);
		// Was an dem Tag wirklich je kWh bezahlt wurde, ist genauer als ein Durchschnitt
		const paid = d.cost !== undefined && (d.gridIn ?? 0) >= 1 ? (d.cost / d.gridIn!) * 100 : rate;
		const own = d.home !== undefined && d.gridIn !== undefined ? d.home - d.gridIn : d.solar !== undefined && d.gridOut !== undefined ? d.solar - d.gridOut : undefined;
		add('cost', cost);
		if (own !== undefined && paid !== undefined) add('saving', (Math.max(0, own) * paid) / 100);
		if (tariff.feed !== undefined && d.gridOut !== undefined) add('earning', (d.gridOut * tariff.feed) / 100);
		add('gridIn', d.gridIn);
		add('solar', d.solar);
		// Anteile nur aus Tagen, an denen beide Werte da sind
		if (d.home !== undefined && d.gridIn !== undefined) (add('homeA', d.home), add('gridA', d.gridIn));
		if (d.solar !== undefined && d.gridOut !== undefined) (add('solarB', d.solar), add('outB', d.gridOut));
	}
	const share = (part?: number, whole?: number) => (part === undefined || !whole ? undefined : Math.round(Math.min(1, Math.max(0, 1 - part / whole)) * 100));
	return { cost: sum.cost, saving: sum.saving, earning: sum.earning, autarky: share(sum.gridA, sum.homeA), own: share(sum.outB, sum.solarB), gridIn: sum.gridIn, solar: sum.solar };
}

export type Span = 'today' | 'yesterday' | 'month' | 'before' | 'year';
export const SPANS: [Span, string][] = [['today', 'Heute'], ['yesterday', 'Gestern'], ['month', 'Dieser Monat'], ['before', 'Letzter Monat'], ['year', 'Dieses Jahr']];
export function spanOf(span: Span, now: Date): [start: number, end: number] {
	const [y, m] = [now.getFullYear(), now.getMonth()];
	const today = dayStart(+now);
	if (span === 'yesterday') return [dayStart(today, -1), today];
	if (span === 'before') return [+new Date(y, m - 1, 1), +new Date(y, m, 1)];
	return [span === 'today' ? today : span === 'month' ? +new Date(y, m, 1) : +new Date(y, 0, 1), dayStart(today, 1)];
}
export const PARTS: [keyof Bill, string, string][] = [
	['cost', 'Stromkosten', 'mdi:cash-minus'], ['saving', 'Gespart', 'mdi:piggy-bank-outline'], ['earning', 'Vergütung', 'mdi:cash-plus'],
	['autarky', 'Autarkie', 'mdi:leaf'], ['own', 'Selbst genutzt', 'mdi:solar-power'], ['gridIn', 'Netzbezug', 'mdi:transmission-tower-import'], ['solar', 'Erzeugung', 'mdi:solar-power-variant']
];
