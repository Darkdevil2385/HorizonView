import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { nameOf } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { cardsOf } from '$lib/layout/free';
import { here, nameOfDevice } from '../device';
import { dayStart } from '../price/logic';
import type { Sums } from '../usage/logic';
import { daysOf, metersOf, priceNow, tariffOf, toCent } from './bill.svelte';
import { addTo, consumerIcon, findConsumers, gridShare, idsOf, isPowerUnit, kwhOf, mixPrice, type Stat } from './consumers';
import energy from './index';

/** Angaben fürs ganze Haus. Sie heißen wie bei der Karte „Energiefluss“, damit sie sich übernehmen lassen. */
const HOUSE = ['solar', 'solarMore', 'gridIn', 'gridOut', 'home', 'battery', 'batterySign', 'solarToday', 'homeToday', 'gridToday', 'outToday', 'chargedToday', 'usedToday', 'costToday', 'price', 'feed', 'priceNow', 'meters'];
export const houseFields = (...keys: string[]) => energy.fields.filter((f) => keys.includes(f.key)).map((f) => ({ ...f, advanced: true }));

const isPower = (id: unknown) => typeof id === 'string' && isPowerUnit(String(ha.get(id)?.attributes.unit_of_measurement ?? ''));
/** Von einer Karte „Energiefluss“ auf diesem Dashboard, sonst aus dem Energie-Dashboard oder geraten */
export function findHouse(): Config {
	const card = app.dash?.views.flatMap(cardsOf).find((c) => c.type === 'energy' && (c.config.solar || c.config.gridIn || c.config.meters));
	const from = card ? card.config : energy.create!();
	return structuredClone($state.snapshot(Object.fromEntries(Object.entries(from).filter(([key, v]) => HOUSE.includes(key) && v !== '' && v !== undefined && (card || from.meters || isPower(v)))))) as Config;
}
/** Sensoren, die fürs ganze Haus stehen. Eine Wallbox im Fenster des Energieflusses bleibt ein Gerät. */
export const houseIds = (house: Config): string[] => [...Object.entries(house).filter(([key]) => HOUSE.includes(key) && key !== 'meters').flatMap(([, v]) => v), ...Object.values(house.meters ?? {}).flat(), ...Object.values(metersOf(house))].filter((v): v is string => typeof v === 'string' && v.includes('.'));
export function findAll(): { house: Config; devices: Config[] } {
	const house = findHouse();
	return { house, devices: findConsumers(here(), ha.energy, houseIds(house)) };
}

export function labelOf(c: Config): string {
	if (c.name) return c.name;
	const device = ha.devices.get(ha.registry.get(c.entity)?.device_id ?? '');
	return nameOfDevice(device) || nameOf(ha.get(c.entity), c.entity);
}
export const iconFor = (c: Config): string => c.icon || consumerIcon(`${labelOf(c)} ${c.entity}`);
/** Leistung gerade, in Watt */
export function wattsNow(c: Config): number | undefined {
	const id = c.power || (isPower(c.entity) ? c.entity : undefined);
	const value = ha.watts(id);
	return value === undefined ? undefined : Math.max(0, value);
}

/** Verbrauch und Kosten je Gerät, nach Tagen und bei kurzen Zeiträumen auch nach Stunden */
export interface Amount {
	days: Sums;
	hours: Sums;
	cost: Sums;
}
const empty = (): Amount => ({ days: new Map(), hours: new Map(), cost: new Map() });
type Rows = Record<string, Stat[]>;
const cache = new Map<string, { at: number; data: Promise<Rows> }>();
/** Karten mit denselben Geräten teilen sich den Abruf */
export function stats(ids: string[], period: 'day' | 'hour' | '5minute', from: number, to?: number): Promise<Rows> {
	const list = [...new Set(ids)].sort();
	const key = `${period}|${from}|${to ?? ''}|${list.join()}`;
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < (period === '5minute' ? 4 : 25) * 60_000) return hit.data;
	const data = ha.send<Rows>({ type: 'recorder/statistics_during_period', start_time: new Date(from).toISOString(), ...(to && { end_time: new Date(to).toISOString() }), statistic_ids: list, period, types: ['change', 'mean'], units: { energy: 'kWh', power: 'W' } });
	data.catch(() => cache.delete(key));
	if (cache.size > 40) cache.clear();
	cache.set(key, { at: Date.now(), data });
	return data;
}
const hourOf = (time: number) => {
	const d = new Date(time);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).getTime();
};

/**
 * `fine`: ab hier stündlich, davor täglich. Stündlich stimmen die Kosten auch, wenn sich der Strompreis im Lauf des Tages ändert.
 * `own`: Strom vom eigenen Dach kostet nichts (`free`) oder die Vergütung, die dafür entgeht (`feed`).
 */
export async function amounts(items: Config[], config: Config, from: number, to: number, fine: number): Promise<Map<string, Amount>> {
	const now = Date.now();
	const today = dayStart(now);
	const tariff = tariffOf(config);
	const priceId = tariff.price === undefined ? metersOf(config).price : undefined;
	const ids = [...items.flatMap(idsOf), ...(priceId ? [priceId] : [])];
	if (!items.length) return new Map();
	const parts: { hours: number; rows: Promise<Rows>; until: number }[] = [];
	const past = Math.min(to, today);
	if (from < Math.min(fine, past)) parts.push({ hours: 24, rows: stats(ids, 'day', from, Math.min(fine, past)), until: Math.min(fine, past) });
	if (fine < past) parts.push({ hours: 1, rows: stats(ids, 'hour', Math.max(from, fine), past), until: past });
	// Die Statistik hinkt bis zu einer Stunde hinterher, heute zählen die fünf Minuten
	if (to > today) parts.push({ hours: 1 / 12, rows: stats(ids, '5minute', today), until: to });
	const shares = config.own ? await daysOf(config, from, to).catch(() => new Map()) : new Map();
	const loaded = await Promise.all(parts.map((p) => p.rows));
	const factor = priceId ? toCent(priceId) : 1;
	const prices = loaded.map((raw) => new Map((raw[priceId ?? ''] ?? []).map((r) => [r.start, (r.mean ?? 0) * factor])));
	const known = prices.flatMap((p) => [...p.values()]);
	const usual = tariff.price ?? (known.length ? known.reduce((a, b) => a + b, 0) / known.length : priceNow(config));
	return new Map(
		items.map((item) => {
			const out = empty();
			loaded.forEach((raw, i) => {
				const { hours, until } = parts[i];
				for (const id of idsOf(item))
					for (const row of raw[id] ?? []) {
						const value = row.start < until ? kwhOf(row, hours) : undefined;
						if (value === undefined) continue;
						// Tageswerte beginnen bei der Zeitumstellung eine Stunde daneben
						const day = dayStart(row.start + (hours === 24 ? 12 * 3_600_000 : 0));
						addTo(out.days, day, value);
						if (hours < 24) addTo(out.hours, hourOf(row.start), value);
						const price = mixPrice(tariff.price ?? prices[i].get(row.start) ?? usual, gridShare(shares.get(day)), config.own, tariff.feed);
						if (price !== undefined) addTo(out.cost, hours < 24 ? hourOf(row.start) : day, (value * price) / 100);
					}
			});
			return [item.entity, out];
		})
	);
}
/** Währung des Preissensors */
export const currencyOf = (config: Config): string => config.currency || String(ha.get(metersOf(config).price)?.attributes.unit_of_measurement ?? '').match(/^(€|EUR|\$|USD|£|GBP|CHF|kr|SEK|NOK|DKK|PLN|zł)/)?.[1] || '€';
export const itemsOf = (config: Config): Config[] => ((config.devices ?? []) as Config[]).filter((c) => c.entity);
