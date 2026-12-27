import type { Config } from '$lib/types';
import { devicesOf, fill, nameOfDevice, type Home, type Pick, type Roles } from '../device';

const FAR = /^(km|mi)$/;
/** Felder der Auto-Karte und woran man sie erkennt, egal bei welcher Marke */
export const ROLES: Roles = {
	soc: { in: ['sensor'], unit: /^%$/, is: [/(^|_)(state_of_charge|charge_state_battery_level|battery_charge_level|ev_battery_level|battery_level|battery_soc|soc|ladezustand|akkustand|batteriestand)$/, /(^|_)(battery|batterie|akku)$/], class: ['battery'], not: /12v|12_v|aux|tire|tyre|reifen|target|ziel|limit|min(_|$)|usable|key|arrival/ },
	fuel: { in: ['sensor'], unit: /^%$/, is: [/fuel_level|tank_level|remaining_fuel_percent|tankfullstand|tankinhalt|(^|_)(fuel|tank)(_|$)/] },
	range: { in: ['sensor'], unit: FAR, is: [/(^|_)(charge_state_battery_range|battery_autonomy|distance_to_empty_battery|electric_range|range_electric|ev_range|elektrische_reichweite)$/, /(^|_)(total_range|remaining_range|remaining_range_total|driving_range|range|reichweite|gesamtreichweite)$/, /range|reichweite|autonomy|distance_to_empty/], not: /ideal|arrival|added/ },
	odometer: { in: ['sensor'], unit: FAR, is: [/odometer|mileage|kilometerstand|total_driving_distance|gesamtkilometer/], not: /service|average|trip/ },
	lock: { in: ['lock', 'binary_sensor'], is: [/(^|_)(vehicle_state_locked|door_lock|lock|locked|doors|schloss|turschloss|verriegelung)$/], class: ['lock'], any: ['lock'], not: /latch|charge|cable|kabel|trunk|tank/ },
	openings: { in: ['binary_sensor'], class: ['door', 'window', 'opening'], many: true, not: /charge|ladeklappe|lid_lock/ },
	plug: { in: ['binary_sensor'], is: [/charge_cable|charging_connection|plug|kabel|(^|_)cable/], class: ['plug'] },
	charging: { in: ['sensor', 'binary_sensor'], is: [/(^|_)(charging_state|charging_status|charge_state|charger_status|ladestatus|ladezustand_status)$/, /(^|_)(charging|laden|ladt)$/], class: ['battery_charging'], not: /limit|schedul|trip|heater/ },
	power: { in: ['sensor'], unit: /^k?W$/, is: [/charg\w*power|ladeleistung/], not: /max|admissible|status/ },
	chargeLeft: { in: ['sensor'], is: [/remaining_charging_time|charging_remaining_time|minutes_to_full|time_to_full|estimated_charging_time|charging_time_remaining|remaining_charge_time|restladezeit|verbleibende_ladezeit|charging_end_time/] },
	chargeStart: { in: ['button'], is: [/start_charg|charge_start|charging_start|laden_starten/] },
	chargeStop: { in: ['button'], is: [/stop_charg|charge_stop|charging_stop|laden_(beenden|stoppen)/] },
	target: { in: ['number'], is: [/target_state_of_charge|charge_limit|target_battery|target_soc|charging_target|ladeziel|ladelimit/], not: /current|min$|ampere/ },
	climate: { in: ['sensor', 'binary_sensor'], is: [/climati[sz]ation_state|climati[sz]ation_status|hvac_status|is_preconditioning|preconditioning|air_conditioning(_state)?$|klimatisierung(_status)?$/], not: /left|unlock|time|temp/ },
	climateStart: { in: ['button'], is: [/start_(climat|air_cond|precond)|(climati[sz]ation|climate|hvac|preconditioning)_start|activate_air_conditioning|klima\w*_starten/] },
	climateStop: { in: ['button'], is: [/stop_(climat|air_cond|precond)|(climati[sz]ation|climate|hvac|preconditioning)_stop|deactivate_air_conditioning|klima\w*_(beenden|stoppen)/] },
	climateTemp: { in: ['number'], unit: /^°/, is: [/climat|target_temp|zieltemperatur|klima/] },
	tracker: { in: ['device_tracker'], is: [/(^|_)(location|position|tracker|standort)$/], any: ['device_tracker'], not: /route|destination/ },
	outside: { in: ['sensor'], unit: /^°/, is: [/outside_temp|outdoor_temp|exterior_temp|aussentemperatur|external_temp/] }
};

const from = (device: string, ids: string[], home: Home): Config => ({ name: nameOfDevice(home.device(device)) || 'Auto', profile: 'none', ...fill(ROLES, ids, home) });
export const pick: Pick = {
	keys: ['name', 'profile', ...Object.keys(ROLES)],
	from,
	find: (home) =>
		[...devicesOf(home)].flatMap(([device, ids]) => {
			const config = from(device, ids, home);
			// Ein Kilometerstand oder eine Reichweite mit Akku oder Tank: Das hat nur ein Fahrzeug
			return config.odometer || (config.range && (config.soc || config.fuel)) ? [{ device, name: config.name, config }] : [];
		})
};
