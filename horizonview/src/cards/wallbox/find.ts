import type { Config } from '$lib/types';
import { devicesOf, fill, nameOfDevice, wordsOf, type Home, type Pick, type Roles } from '../device';

const POWER = /^k?W$/;
const ENERGY = /^[kM]?Wh$/;
/** Felder der Wallbox-Karte und woran man sie erkennt: go-e, Easee, evcc, openWB, Wallbox, Zaptec, KEBA, myenergi, Tesla und andere */
export const ROLES: Roles = {
	status: { in: ['sensor'], unit: /^$/, is: [/(^|_)(charger_operation_mode|status_description|cp_state|overall_status|charging_state|charging_status|charger_status|charger_state|ladestatus|ladezustand)$/, /(^|_)(car|car_state|car_status|activity|state_str|vehicle_status)$/, /(^|_)(status|state|zustand)$/], not: /plug|pilot|connection|firmware|error|fault|code|detail|signal|lock|online|battery|wifi|meter/ },
	charging: { in: ['binary_sensor'], is: [/(^|_)(charging|charge_state|charging_state|autoladestatus|ladt|laden)$/], class: ['battery_charging'], not: /allow|schedul/ },
	plug: { in: ['binary_sensor'], is: [/(^|_)(plug|plug_state|connected|vehicle_connected|car_connected|car_0|ev_connected|ladekabel)$/], class: ['plug'], not: /cloud|mqtt|online/ },
	power: { in: ['sensor'], unit: POWER, is: [/(^|_)power\w*_connector_\d+_charging$/, /(^|_)(charging_power|charge_power|chargepower|total_charge_power|charger_power|ladeleistung|nrg_11|total_power_w|total_kw|total_power|power_total)$/, /(^|_)(power|leistung)$/, /power|leistung/], class: ['power'], not: /max|grid|home|house|haus|(^|_)pv|solar|battery|(^|_)fv_|phase|_l[123]$|_l[123]_|power_[123]$|nrg_([789]|10)$|limit|reactive|available|offered|requested/ },
	session: { in: ['sensor'], unit: ENERGY, is: [/(^|_)(session_energy|energy_session|sessionenergy|session_energy_wh|added_energy|total_charge_power_session|charge_added|charge_added_session|actual_kwh|charge_energy)$/, /charged_?energy|since_car_connected|sitzung|geladen/, /(^|_)wh$/], not: /lifetime|green|grid|completed|discharged|last_hour|month|year|_day|solar|(^|_)pv|total_energy|gesamt/ },
	total: { in: ['sensor'], unit: ENERGY, is: [/(^|_)(lifetime_energy|energy_total|total_energy|energy_kwh|signed_meter_value|imported|eto)$/, /charged_total|geladen\w*gesamt|gesamt\w*geladen|zahlerstand/], not: /session|daily|today|heute|grid|home|solar|(^|_)pv|green|month|year/ },
	limit: { in: ['number'], unit: /^A$/, is: [/(^|_)(charge_current_limit|maximum_charging_current|max_charging_current|charger_max_current|maxcurrent|charging_current_max|dynamic_charger_limit|chargecurrent|charge_current|requested_current|ladestrom|amp|intensity)$/, /current|strom|ampere/], not: /min|max_intensity|icp|phase|installation|switch|(^|_)ama$/ },
	mode: { in: ['select'], is: [/(^|_)(charge_mode|chargemode|charging_mode|lademodus|ecosmart|smart_charging|solar_charging)$/, /(^|_)(mode|modus)$/, /(^|_)lmo$/], not: /phase|battery|batterie|led|gpio|cable|unlock|auth|network|buzzer/ },
	switch: { in: ['switch'], is: [/(^|_)(pause_resume|charger_operation_mode|charge|charging|laden|charging_enabled|charge_enabled)$/], not: /schedul|smart|solar|plug/ },
	hold: { in: ['switch'], is: [/(^|_)paused?$/] },
	start: { in: ['button'], is: [/resume_charg|start_charg|charge_start|charging_start|lade(n|vorgang)_starten/] },
	stop: { in: ['button'], is: [/stop_charg|charge_stop|charging_stop|lade(n|vorgang)_(stoppen|beenden)/] },
	force: { in: ['select'], is: [/(^|_)(frc|force_state)$/] },
	soc: { in: ['sensor'], unit: /^%$/, is: [/(^|_)(vehicle_?soc|vehicle_charge|state_of_charge|vehicle_battery|car_soc)$/], not: /limit|min|plan|input/ },
	target: { in: ['number', 'select'], is: [/(^|_)(limit_?soc|soc_limit|target_soc|target_percentage)$/], not: /min|plan/ },
	left: { in: ['sensor'], is: [/charge_?remaining_?duration|remaining_charg\w*_time|charging_time_remaining|restladezeit/] },
	error: { in: ['sensor'], is: [/(^|_)(err|error|charger_error|reason_for_no_current|fault_state|fehler|storung)$/], not: /meter|time/ },
	fault: { in: ['binary_sensor'], is: [/(^|_)(fault|error|fehler|storung)$/], class: ['problem'] }
};
/** Integrationen, die nur Wallboxen kennen. So zählt auch eine, die niemand „Wallbox“ genannt hat. */
const ONLY = new Set(['wallbox', 'easee', 'goecharger', 'goecharger_mqtt', 'goecharger_api2', 'zaptec', 'keba', 'ohme', 'v2c', 'blue_current', 'peblar', 'tesla_wall_connector', 'openwb2mqtt', 'evcc_intg', 'ocpp']);
const WORDS = /wallbox|wall_box|(^| |_)evse|ladestation|ladepunkt|ladesaule|charge_?point|loadpoint|wall_connector|zappi|go_e(charger)?( |_|$)|goe_charger|openwb/;

const from = (device: string, ids: string[], home: Home): Config => {
	const found = fill(ROLES, ids, home);
	const platform = home.entry(ids[0])?.platform;
	return { name: nameOfDevice(home.device(device)) || 'Wallbox', ...found, ...(platform === 'easee' ? { easee: device } : {}) };
};
/** Damit lässt sich etwas anzeigen oder schalten */
const works = (c: Config) => Boolean((c.status || c.plug || c.charging || c.switch) && (c.power || c.session || c.total || c.limit));
export const isWallbox = (device: string, ids: string[], home: Home) => ids.some((id) => ONLY.has(home.entry(id)?.platform ?? '')) || WORDS.test(wordsOf(device, [], home));
export const pick: Pick = {
	keys: ['name', 'easee', 'modes', ...Object.keys(ROLES)],
	from,
	find: (home) =>
		[...devicesOf(home)].flatMap(([device, ids]) => {
			if (!isWallbox(device, ids, home)) return [];
			const config = from(device, ids, home);
			return works(config) ? [{ device, name: config.name, config }] : [];
		})
};
