import type { Config } from '$lib/types';
import { findRole, type Home, type Role } from '../device';

/**
 * Liest das Energie-Dashboard von Home Assistant. Wer es eingerichtet hat, hat dort schon alles angegeben, egal von welcher Marke.
 * Home Assistant hat die Schreibweise mehrmals geändert, deshalb gelten hier alte und neue Namen.
 */
export interface Meters {
	solar?: string[];
	gridIn?: string[];
	gridOut?: string[];
	batteryIn?: string[];
	batteryOut?: string[];
}
type Source = Record<string, any>;

const POWER: Role = { in: ['sensor'], unit: /^[kM]?W$/, class: ['power'], not: /max|peak|limit|average|forecast|prognose|apparent|reactive/ };
const SOC: Role = { in: ['sensor'], unit: /^%$/, is: [/state_of_charge|(^|_)soc(_|$)|ladezustand|akkustand|battery_level/], class: ['battery'], not: /min|max|reserve|health|target/ };
const list = (...values: unknown[]) => [...new Set(values.flat(3).filter((v): v is string => typeof v === 'string' && v !== ''))];
const cent = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10_000) / 100 : undefined);

const isGrid = (s: Source) => s.type === 'grid' || (s.type === 'meter' && s.resource === 'electricity');
const isSolar = (s: Source) => s.type === 'solar' || s.type === 'production';
const isBattery = (s: Source) => s.type === 'battery' || s.type === 'storage';

export function fromPrefs(prefs: Record<string, any> | undefined, home: Home): Config | undefined {
	const sources = (prefs?.energy_sources ?? prefs?.sources ?? []) as Source[];
	const [grid, solar, battery] = [isGrid, isSolar, isBattery].map((test) => sources.filter(test));
	if (!grid.length && !solar.length && !battery.length) return undefined;
	const exists = (id: unknown): id is string => typeof id === 'string' && Boolean(home.state(id));
	/** Sensoren am selben Gerät wie der Zähler */
	const mates = (meter: string | undefined) => {
		const device = meter && home.entry(meter)?.device_id;
		return device ? home.ids.filter((id) => home.entry(id)?.device_id === device) : [];
	};
	/** Nur eindeutig: Bei mehreren Leistungen am Gerät wäre es geraten */
	const powerBy = (meter: string | undefined) => {
		const hits = findRole({ ...POWER, many: true }, mates(meter), home);
		return hits.length === 1 ? hits[0] : undefined;
	};
	const rate = (s: Source) => [s.stat_rate, s.power_config?.stat_rate, s.rate_config?.stat_rate, s.power?.[0]?.stat_rate].find(exists);
	const pair = (s: Source, key: string) => [s.power_config?.[key], s.rate_config?.[key], s.power?.[0]?.power_config?.[key]].find(exists);

	const meters: Meters = {
		solar: list(solar.map((s) => s.stat_energy_from)),
		gridIn: list(grid.map((s) => [s.stat_energy_from, (s.flow_from ?? []).map((f: Source) => f.stat_energy_from)].flat())),
		gridOut: list(grid.map((s) => [s.stat_energy_to, (s.flow_to ?? []).map((f: Source) => f.stat_energy_to)].flat())),
		batteryOut: list(battery.map((s) => [s.stat_energy_from, s.stat_energy_to_home, s.stat_energy_to_grid])),
		batteryIn: list(battery.map((s) => [s.stat_energy_to, s.stat_energy_from_solar, s.stat_energy_from_grid]))
	};
	const c: Config = { meters: Object.fromEntries(Object.entries(meters).filter(([, ids]) => ids?.length)) };
	const set = (key: string, value: unknown) => value !== undefined && value !== '' && (c[key] = value);

	const suns = list(solar.map((s) => rate(s) ?? powerBy(s.stat_energy_from)));
	set('solar', suns[0]);
	if (suns.length > 1) c.solarMore = suns.slice(1);

	const main = grid[0];
	if (main) {
		const signed = rate(main);
		set('gridIn', signed ?? pair(main, 'stat_rate_from') ?? powerBy(meters.gridIn?.[0]));
		if (!signed) set('gridOut', pair(main, 'stat_rate_to'));
		const [buy, sell] = [main.flow_from?.[0] ?? main, main.flow_to?.[0] ?? main];
		if (exists(buy.entity_energy_price)) c.priceNow = buy.entity_energy_price;
		else set('price', cent(buy.number_energy_price));
		set('feed', cent(main.flow_to ? sell.number_energy_price : sell.number_energy_price_export));
	}
	const cell = battery[0];
	if (cell) {
		const signed = rate(cell);
		set('battery', signed ?? powerBy(cell.stat_energy_from));
		// So legt es Home Assistant fest: plus heißt entladen
		if (signed) c.batterySign = 'discharge';
		set('soc', exists(cell.stat_soc) ? cell.stat_soc : findRole(SOC, mates(cell.stat_energy_from), home)[0]);
		set('capacity', typeof cell.capacity === 'number' ? cell.capacity : undefined);
	}
	const devices = ((prefs?.device_consumption ?? prefs?.devices ?? []) as Source[]).filter((d) => !d.resource || d.resource === 'electricity');
	const extras = devices
		.map((d) => ({ entity: exists(d.stat_rate) ? d.stat_rate : powerBy(d.stat_consumption), name: d.name as string | undefined }))
		.filter((d) => d.entity)
		// Zwei Zähler am selben Gerät, etwa Heizen und Kühlen, haben nur eine Leistung. Sie steht einmal da und trägt dann ihren eigenen Namen.
		.flatMap((d, i, all) => (all.findIndex((o) => o.entity === d.entity) < i ? [] : [all.filter((o) => o.entity === d.entity).length > 1 ? { entity: d.entity, name: undefined } : d]))
		.slice(0, 8)
		.map((d) => ({ entity: d.entity!, ...(d.name ? { name: d.name } : {}) }));
	if (extras.length) c.extras = extras;
	return c;
}
/** Diese Sensoren gehören zusammen und werden im Ganzen ersetzt. Alles andere bleibt, solange das Energie-Dashboard nichts dazu sagt. */
const TOGETHER = ['solar', 'solarMore', 'gridIn', 'gridOut', 'battery', 'batterySign', 'soc', 'meters'];
export function takePrefs(config: Config, next: Config) {
	for (const key of TOGETHER) delete config[key];
	if (next.priceNow) delete config.price;
	Object.assign(config, next);
}
