import { ha } from '$lib/ha/ha.svelte';
import { money, number, stateText } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { dayStart } from '../price/logic';
import type { Meters } from './prefs';
import { SvelteMap } from 'svelte/reactivity';
import { factsOf, findFacts } from './facts';
import { billOf, METERS, mixDay, perDay, pricePerDay, spanOf, type Bill, type Day, type Meter, type Row, type Span } from './money';

const FACT: Record<Meter, string> = { solar: 'Erzeugung heute', home: 'Verbrauch heute', gridIn: 'Bezug heute', gridOut: 'Einspeisung heute', batteryIn: 'Geladen heute', batteryOut: 'Entladen heute', cost: 'Kosten heute', price: 'Strompreis' };
const KEY: Record<Meter, string> = { solar: 'solarToday', home: 'homeToday', gridIn: 'gridToday', gridOut: 'outToday', batteryIn: 'chargedToday', batteryOut: 'usedToday', cost: 'costToday', price: 'priceNow' };
/** Eigene Angaben gehen vor, dann die Werte im Fenster, dann was bei den Geräten zu finden ist */
export function metersOf(config: Config): Partial<Record<Meter, string>> {
	const facts = [...factsOf(config, ha.registry), ...findFacts(config, ha.registry)];
	return Object.fromEntries(METERS.map((m) => [m, config[KEY[m]] || facts.find((f) => f.name === FACT[m] && ha.get(f.entity))?.entity]).filter(([, id]) => id));
}

const unit = (id?: string) => String(ha.get(id)?.attributes.unit_of_measurement ?? '');
const toKwh = (id?: string) => ({ Wh: 0.001, MWh: 1000 })[unit(id)] ?? 1;
export const toCent = (id?: string) => (/ct|cent|¢|öre/i.test(unit(id)) ? 1 : /mwh/i.test(unit(id)) ? 0.1 : 100);
const optional = (v: unknown) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
export const tariffOf = (config: Config) => ({ price: optional(config.price), feed: optional(config.feed) });

/** Preis je kWh in Cent, gerade jetzt */
export function priceNow(config: Config, id = metersOf(config).price): number | undefined {
	const live = ha.num(id);
	return live === undefined ? optional(config.price) : live * toCent(id);
}
/** Zuwachs heute je Zähler in kWh. Die Zähler des Energie-Dashboards laufen meist immer weiter und sagen selbst nicht, was heute war. */
const grown = new SvelteMap<string, number>();
/** Diese Werte stehen auch im Energie-Dashboard */
const COUNTED = ['solar', 'home', 'gridIn', 'gridOut', 'batteryIn', 'batteryOut'] as const;
const allMeters = (config: Config) => Object.values((config.meters ?? {}) as Meters).flat().filter(Boolean) as string[];
/** Hält die Zähler einer Karte aktuell. Ohne übernommenes Energie-Dashboard passiert nichts. */
export function watchMeters(config: () => Config) {
	const key = $derived(allMeters(config()).join());
	$effect(() => {
		if (!key) return;
		const ids = key.split(',');
		const load = async () => {
			const raw = await ha.send<Record<string, { change?: number | null }[]>>({ type: 'recorder/statistics_during_period', start_time: new Date(dayStart(Date.now())).toISOString(), statistic_ids: ids, period: '5minute', types: ['change'], units: { energy: 'kWh' } }).catch(() => undefined);
			if (raw) for (const id of ids) grown.set(id, (raw[id] ?? []).reduce((sum, r) => sum + (r.change ?? 0), 0));
		};
		void load();
		const timer = setInterval(load, 5 * 60_000);
		return () => clearInterval(timer);
	});
}
/** Heutige Werte aus den Zählern des Energie-Dashboards */
const counted = (config: Config): Day => (config.meters ? mixDay(config.meters as Meters, (id) => grown.get(id)) : {});

/** „12,4 kWh“ für heute: eigener Sensor zuerst, sonst aus dem Zähler */
export function dayText(config: Config, meter: 'solar' | 'home' | 'gridIn' | 'gridOut'): string {
	const own = ha.get(config[KEY[meter]]);
	if (own) return stateText(own);
	const value = counted(config)[meter];
	return value === undefined ? '' : `${number(value, 1)} kWh`;
}

/** Der laufende Tag direkt aus den Sensoren */
export function dayNow(config: Config): Day {
	const ids = metersOf(config);
	const day: Day = {};
	for (const m of METERS) {
		const value = ha.num(ids[m]);
		if (value !== undefined) day[m] = m === 'cost' ? value : m === 'price' ? value * toCent(ids.price) : value * toKwh(ids[m]);
	}
	const meters = counted(config);
	for (const m of COUNTED) if (meters[m] !== undefined && !config[KEY[m]]) day[m] = meters[m];
	return day;
}
export const today = (config: Config): Bill => billOf([dayNow(config)], tariffOf(config));
export const past = async (config: Config, span: Span, now: Date): Promise<Bill> => billOf([...(await daysOf(config, ...spanOf(span, now))).values()], tariffOf(config));
/** Frühere Tage aus der Langzeitstatistik, die Home Assistant für immer aufhebt */
export async function daysOf(config: Config, start: number, end: number): Promise<Map<number, Day>> {
	const ids = metersOf(config);
	if (!Object.keys(ids).length && !allMeters(config).length) return new Map();
	// Einen Tag früher: Erst am Übergang zeigt sich, ob ein Zähler jeden Tag neu beginnt
	const raw = await ha.send<Record<string, Row[]>>({
		type: 'recorder/statistics_during_period', start_time: new Date(dayStart(start, -1)).toISOString(), end_time: new Date(end).toISOString(),
		statistic_ids: [...new Set([...Object.values(ids), ...allMeters(config)])], period: 'hour', types: ['state', 'mean'], units: { energy: 'kWh' }
	});
	const maps = METERS.flatMap((m) => (ids[m] && raw[ids[m]!]?.length ? [[m, m === 'price' ? pricePerDay(raw[ids[m]!], toCent(ids.price)) : perDay(raw[ids[m]!])] as const] : []));
	const meters = new Map(allMeters(config).map((id) => [id, perDay(raw[id] ?? [])]));
	const days = new Set([...maps.map(([, map]) => map), ...meters.values()].flatMap((map) => [...map.keys()]).filter((d) => d >= start && d < end));
	return new Map(
		[...days].map((d) => {
			const day = Object.fromEntries(maps.map(([m, map]) => [m, map.get(d)])) as Day;
			const mixed = config.meters ? mixDay(config.meters as Meters, (id) => meters.get(id)?.get(d)) : {};
			for (const m of COUNTED) if (mixed[m] !== undefined && !config[KEY[m]]) day[m] = mixed[m];
			return [d, day] as const;
		})
	);
}

export function show(key: keyof Bill, value: number | undefined, config: Config): string {
	if (value === undefined) return '–';
	if (key === 'autarky' || key === 'own') return `${value} %`;
	if (key === 'gridIn' || key === 'solar') return `${number(value, 1)} kWh`;
	const ids = metersOf(config);
	return money(value, unit(ids.cost) || unit(ids.price).split('/')[0]);
}
