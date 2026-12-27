import type { Config } from '$lib/types';

/**
 * Namensmuster der Auto-Integrationen. `{x}` ist der Name des Autos, z. B. `cupra_leon`.
 * Was in der Karte selbst eingetragen ist, hat Vorrang.
 */
interface Profile {
	name: string;
	detect: RegExp;
	map: Record<string, string>;
	openings: string[];
}

const DOORS = ['door_front_left', 'door_front_right', 'door_rear_left', 'door_rear_right', 'hood', 'trunk', 'window_front_left', 'window_front_right', 'window_rear_left', 'window_rear_right'];

export const PROFILES: Record<string, Profile> = {
	weconnect: {
		name: 'Cupra / Seat / VW',
		detect: /^binary_sensor\.(.+)_door_lock_status$/,
		map: {
			lock: 'binary_sensor.{x}_door_lock_status', tracker: 'device_tracker.{x}_tracker', odometer: 'sensor.{x}_odometer_in_kilometers', soc: 'sensor.{x}_state_of_charge',
			target: 'number.{x}_target_state_of_charge', range: 'sensor.{x}_range_in_kilometers', plug: 'binary_sensor.{x}_plug_connection_state', charging: 'sensor.{x}_charging_state',
			power: 'sensor.{x}_charge_power', chargeLeft: 'sensor.{x}_remaining_charging_time', chargeStart: 'button.{x}_start_charging', chargeStop: 'button.{x}_stop_charging',
			climate: 'sensor.{x}_climatisation_state', climateStart: 'button.{x}_start_climate', climateStop: 'button.{x}_stop_climate', climateTemp: 'number.{x}_target_climate_temperature',
			climateLeft: 'sensor.{x}_remaining_climatisation_time', heatFront: 'binary_sensor.{x}_front_window_heating_state', heatRear: 'binary_sensor.{x}_rear_window_heating_state', climateUnlock: 'binary_sensor.{x}_climatisation_at_unlock',
			maxCurrent: 'sensor.{x}_max_charge_current_ac', chargeSpeed: 'button.{x}_toggle_ac_charge_speed', online: 'binary_sensor.{x}_car_is_online'
		},
		openings: DOORS.map((d) => `binary_sensor.{x}_${d}_open_status`)
	},
	audi: {
		name: 'Audi',
		detect: /^lock\.(.+)_door_lock$/,
		map: {
			lock: 'lock.{x}_door_lock', tracker: 'device_tracker.{x}_position', odometer: 'sensor.{x}_mileage', fuel: 'sensor.{x}_tank_level', soc: 'sensor.{x}_state_of_charge',
			range: 'sensor.{x}_secondary_engine_range', plug: 'binary_sensor.{x}_plug_state', charging: 'sensor.{x}_charging_state', power: 'sensor.{x}_charging_power',
			chargeLeft: 'sensor.{x}_remaining_charge_time', climate: 'sensor.{x}_climatisation_state', climateLeft: 'sensor.{x}_remaining_climatisation_time'
		},
		openings: ['left_front_door', 'right_front_door', 'left_rear_door', 'right_rear_door', 'hood', 'trunk', 'left_front_window', 'right_front_window', 'left_rear_window', 'right_rear_window'].map((d) => `binary_sensor.{x}_${d}`)
	}
};

/** Autos im System. Bei mehreren gewinnt das, dessen Name am besten zum Kartennamen passt. */
export function detectVehicle(ids: string[], profileId?: string, hint = ''): Config {
	const has = new Set(ids);
	const words = hint.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
	for (const [id, p] of Object.entries(PROFILES)) {
		if (profileId && profileId !== id) continue;
		const names = ids.map((e) => p.detect.exec(e)?.[1]).filter((n): n is string => Boolean(n));
		const score = (n: string) => words.filter((w) => n.includes(w)).length;
		const best = names.sort((a, b) => score(b) - score(a))[0];
		if (!best) continue;
		const real = (pattern: string) => pattern.replace('{x}', best);
		const found = Object.fromEntries(Object.entries(p.map).map(([k, v]) => [k, real(v)]).filter(([, v]) => has.has(v)));
		return { ...found, openings: p.openings.map(real).filter((e) => has.has(e)) };
	}
	return {};
}

/** Gefundene Sensoren, ergänzt um das, was in der Karte eingetragen ist */
export function vehicleConfig(config: Config, ids: string[]): Config {
	const found = config.profile === 'none' ? {} : detectVehicle(ids, config.profile || undefined, config.name);
	return { ...found, ...Object.fromEntries(Object.entries(config).filter(([, v]) => v !== '' && v !== undefined && !(Array.isArray(v) && !v.length))) };
}
export const chargingNow = (state = '') => /^(charging|charge_in_progress|laden|lädt|on)/i.test(state);
export const climateNow = (state = '') => state !== '' && !/^(off|aus|unavailable|unknown|not|inactive)/i.test(state);
