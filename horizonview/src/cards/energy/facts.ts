import type { EntityEntry } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';

export type Group = 'solar' | 'grid' | 'battery' | 'home' | 'wallbox' | 'cost';
export interface Fact {
	group: Group;
	entity: string;
	name: string;
}

/** Namen, unter denen Enpal, Tibber und ähnliche Integrationen ihre Werte führen */
const KNOWN: [Group, string, RegExp][] = [
	['solar', 'Erzeugung heute', /(energy_production_total_day|(solar|pv)\w*(today|heute))$/],
	['solar', 'Erzeugung gesamt', /(energy_produced_total_dc|(solar|pv)\w*(energy_total|gesamt))$/],
	['grid', 'Bezug heute', /(grid_import_day|(import|bezug)\w*(today|heute))$/],
	['grid', 'Einspeisung heute', /(grid_export_day|(export|einspeisung)\w*(today|heute))$/],
	['grid', 'Höchste Leistung heute', /_(maximale_leistung|max_power)$/],
	['grid', 'Durchschnitt heute', /_(durchschnittliche_leistung|average_power)$/],
	['grid', 'Verbrauch im Monat', /_(monatlicher_nettoverbrauch|monthly_net_consumption)$/],
	['grid', 'Zählerstand Bezug', /_(zahlerstand_verbrauch|last_meter_consumption)$/],
	['grid', 'Zählerstand Einspeisung', /_(zahlerstand_einspeisung|last_meter_production)$/],
	['battery', 'Geladen heute', /battery_energy_charge_day$/],
	['battery', 'Entladen heute', /battery_energy_discharge_day$/],
	['battery', 'Temperatur', /battery_temperature$/],
	['battery', 'Kapazität', /battery_energy_capacity$/],
	['battery', 'Entladen gesamt', /battery_discharge_lifetime$/],
	['home', 'Verbrauch heute', /(energy_consumption_total_day|(consumption|verbrauch)\w*(today|heute))$/],
	['wallbox', 'Status', /wallbox_status$/],
	['wallbox', 'Lademodus', /wallbox_lademodus$/],
	['wallbox', 'Geladen gesamt', /wallbox_energy\w*charged_total$/],
	['wallbox', 'Laden', /^switch\.\w*wallbox_charging$/],
	['wallbox', 'Modus', /^select\.\w*wallbox_mode$/],
	['wallbox', 'Laden starten', /^button\.\w*wallbox\w*(starten|start_charging)$/],
	['wallbox', 'Laden stoppen', /^button\.\w*wallbox\w*(stoppen|stop_charging)$/],
	['wallbox', 'Eco', /^button\.\w*wallbox\w*eco\w*$/],
	['wallbox', 'Solar', /^button\.\w*wallbox\w*solar\w*$/],
	['wallbox', 'Smart', /^button\.\w*wallbox\w*smart\w*$/],
	['wallbox', 'Voll', /^button\.\w*wallbox\w*full\w*$/],
	['cost', 'Strompreis', /_(strompreis|electricity_price)$/],
	['cost', 'Kosten heute', /_(kumulierte_kosten|accumulated_cost)$/],
	['cost', 'Kosten im Monat', /_(monatliche_kosten|monthly_cost)$/]
];
/** Sammelbecken vieler Geräte: hier zählt nur dasselbe Gerät, nicht dieselbe Integration */
const SHARED = new Set(['template', 'mqtt', 'group', 'integration', 'utility_meter', 'min_max', 'statistics', 'esphome', 'modbus', 'rest', 'homeassistant']);

export function findFacts(config: Config, registry: Map<string, EntityEntry>): Fact[] {
	const known = [config.solar, config.battery, config.gridIn, config.gridOut, config.home, config.wallbox, config.solarToday, config.homeToday, config.gridToday].map((id) => registry.get(id)).filter((e) => e !== undefined);
	const devices = new Set(known.map((e) => e.device_id).filter(Boolean));
	const platforms = new Set(known.map((e) => e.platform).filter((p) => p && !SHARED.has(p)));
	// Den Strompreis kennt der Anbieter, auch wenn keiner seiner Sensoren in der Karte steckt
	platforms.add('tibber');
	const near = [...registry.values()].filter((e) => !e.disabled_by && (devices.has(e.device_id) || platforms.has(e.platform))).map((e) => e.entity_id);
	return KNOWN.flatMap(([group, name, test]) => {
		const entity = near.find((id) => test.test(id));
		return entity ? [{ group, name, entity }] : [];
	});
}

/** Eigene Angaben gehen vor. Ohne sie sucht HorizonView bei den eingestellten Geräten. */
export function factsOf(config: Config, registry: Map<string, EntityEntry>): Fact[] {
	const day: Fact[] = [
		{ group: 'solar', name: 'Erzeugung heute', entity: config.solarToday },
		{ group: 'home', name: 'Verbrauch heute', entity: config.homeToday },
		{ group: 'grid', name: 'Bezug heute', entity: config.gridToday },
		{ group: 'wallbox', name: 'Status', entity: config.wallboxStatus }
	];
	const own = ((config.facts ?? []) as Fact[]).filter((f) => f.entity && f.group);
	const seen = new Set<string>();
	return [...day, ...(own.length ? own : findFacts(config, registry))].filter((f) => f.entity && !seen.has(f.entity) && seen.add(f.entity));
}

/** Woher der Verbrauch gerade kommt, in Watt */
export function origin({ home, grid, battery }: { home?: number; grid?: number; battery?: number }) {
	if (!home || home <= 0) return undefined;
	const fromGrid = Math.min(home, Math.max(0, grid ?? 0));
	const fromBattery = Math.min(home - fromGrid, Math.max(0, -(battery ?? 0)));
	return { solar: home - fromGrid - fromBattery, battery: fromBattery, grid: fromGrid };
}

/** Volle Ladezyklen und Zustand des Akkus */
export function wear(total?: number, capacity?: number, fresh?: number) {
	return { cycles: total && capacity ? Math.round(total / capacity) : undefined, health: capacity && fresh ? Math.min(100, Math.round((capacity / fresh) * 100)) : undefined };
}
