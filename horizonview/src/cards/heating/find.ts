import type { Config } from '$lib/types';
import { devicesOf, fill, nameOfDevice, wordsOf, type Found, type Home, type Pick, type Roles } from '../device';

const DEGREE = /^°/;
const NOTARGET = /target|setpoint|soll|desired|(^|_)(min|max)(_|$)|_(min|max)imum|curve|hysteres|limit/;
/** Heizkessel und Wärmepumpen: Viessmann, Vaillant, Daikin, Luxtronik, Mitsubishi, Wolf, Intergas, OpenTherm und andere */
export const ROLES: Roles = {
	outside: { in: ['sensor'], unit: DEGREE, is: [/(^|_)(outside|outdoor|aussen)_?temp\w*$|aussentemperatur/], not: NOTARGET },
	flow: { in: ['sensor'], unit: DEGREE, is: [/(^|_)(boiler_supply_temperature|supply_temperature|leaving_?water_?temperature|system_flow_temperature|current_flow_temperature|flow_out_temperature|flow_temperature|vorlauftemperatur|vorlauf)$/, /vorlauf|(^|_)(supply|flow)_temp/, /(^|_)boiler_temperature$/], not: new RegExp(`${NOTARGET.source}|return|rucklauf|dhw|hot_?water|solar|warmwasser`) },
	back: { in: ['sensor'], unit: DEGREE, is: [/(^|_)(return_temperature|return_water_temperature|flow_in_temperature|rucklauftemperatur|rucklauf)$/, /rucklauf|(^|_)return_/], not: new RegExp(`${NOTARGET.source}|dhw|hot_?water`) },
	water: { in: ['sensor'], unit: DEGREE, is: [/(^|_)(dhw_storage_temperature|tank_?temperature|dhw_temperature|hot_water_temperature(_1)?|tap_temperature|warmwassertemperatur|warmwasser)$/, /(dhw|warmwasser|hot_?water|tank|speicher)\w*temp/], not: new RegExp(`${NOTARGET.source}|_out_|solar|outdoor|heating_cylinder|mixing`) },
	heater: { in: ['water_heater'], any: ['water_heater'] },
	burner: { in: ['binary_sensor'], is: [/(^|_)(burner|flame|is_burning|brenner|flamme)$/], not: /fault|gas_/ },
	compressor: { in: ['binary_sensor'], is: [/(^|_)(compressor|kompressor|verdichter)$/] },
	phase: { in: ['sensor'], unit: /^$/, is: [/(^|_)(compressor_phase|active_mode|betriebszustand|heating_state|operation_status)$/, /(^|_)status$/, /(^|_)(operating_mode|boiler_operating_phase)$/], not: /photovoltaic|ess_|ventilation|wifi|online|firmware/ },
	modulation: { in: ['sensor'], unit: /^%$/, is: [/(^|_)(burner_modulation|compressor_modulation|relative_mod_level|demand_percentage|modulation|modulationsgrad)$/], not: /max|min/ },
	pressure: { in: ['sensor'], unit: /^(m|h|k)?(bar|Pa)$|^psi$/, is: [/(^|_)(supply_pressure|central_heating_pressure|system_water_pressure|water_pressure|heater_pressure|anlagendruck|wasserdruck|heizungsdruck)$/], class: ['pressure'], not: /gas|suction|inlet|outlet|compressor|air|atmos/ },
	fault: { in: ['binary_sensor'], is: [/(^|_)(device_error|fault|fault_indication|alarm|trouble_codes|is_in_error_state|isinerrorstate|storung|fehler)$/], class: ['problem'], not: /condensation|window|gas_fault|air_pressure/ },
	error: { in: ['sensor'], is: [/(^|_)(error_?code|fault_code|error_reason|oem_fault_code|fehlercode|storungscode)$/], not: /gateway/ },
	mode: { in: ['select'], is: [/(^|_)(operating_mode|operation_mode|heating_mode|betriebsart|betriebsmodus)$/], not: /dhw|warmwasser|hot_water|gpio|led|cooling|ventilation/ },
	boost: { in: ['button', 'switch'], is: [/(^|_)(activate_onetimecharge|hot_water_push|one_time_charge|one_?time_?hot_?water|boost|boost_switch|warmwasser_einmalig\w*)$/], not: /deactivate|ventilation|legionel/ },
	charging: { in: ['binary_sensor'], is: [/(^|_)(domestic_hot_water_charging|one_time_charge|dhw_active|hot_water|warmwasserbereitung)$/] },
	pump: { in: ['binary_sensor'], is: [/(^|_)(circulation_pump|heating_circulating_pump|heating_circulation_pump|is_pumping|heizkreispumpe|umwalzpumpe)$/], not: /dhw|solar/ },
	cop: { in: ['sensor'], is: [/(^|_)(cop_total|cop|scop|spf_total|cop_heating|spf_heating|jahresarbeitszahl|arbeitszahl)$/] },
	today: { in: ['sensor'], unit: /^[kM]?Wh$|^m³$/, is: [/(consum\w*|verbrauch\w*)_\w*(today|currentday|current_day|heute)$|daily_heating_energy_consumed/] },
	climate: { in: ['climate'], any: ['climate'] }
};

/** Diese Integrationen verteilen eine Heizung auf viele Geräte: Gerät, Heizkreis, Warmwasser. Hier gehört alles zusammen. */
const SPLIT = new Set(['vicare', 'mypyllant', 'luxtronik2', 'luxtronik', 'daikin_onecta', 'melcloud', 'melcloudhome', 'opentherm_gw', 'wolflink', 'incomfort', 'myuplink', 'nibe_heatpump', 'stiebel_eltron', 'stiebel_eltron_isg', 'ebusd', 'ariston', 'bosch', 'aquarea', 'heishamon', 'ems-esp', 'idm_heatpump']);
const WORDS = /heizung(?!s?steckdose)|heizkessel|heizanlage|warmepumpe|waermepumpe|heat_?pump|(^| |_)boiler|gastherme|(^| |_)therme|vitodens|vitocal|ecotec|arotec|altherma|luxtronik|ems_esp|warmwasser|water_heater/;

const groupOf = (device: string, ids: string[], home: Home) => {
	const e = home.entry(ids[0]);
	return e?.platform && SPLIT.has(e.platform) ? `${e.platform}:${e.config_entry_id ?? ''}` : device;
};
const plant = (c: Config) => ['flow', 'back', 'water', 'heater', 'burner', 'compressor', 'pressure', 'modulation', 'phase'].filter((key) => c[key]).length;

/** Alle Entitäten, die zur selben Heizung gehören, auch wenn sie auf mehrere Geräte verteilt sind */
export function wholeOf(device: string, ids: string[], home: Home): string[] {
	const group = groupOf(device, ids, home);
	return group === device ? ids : [...devicesOf(home)].filter(([d, list]) => groupOf(d, list, home) === group).flatMap(([, list]) => list);
}
export const pick: Pick = {
	keys: ['title', ...Object.keys(ROLES)],
	from: (device, ids, home) => fill(ROLES, wholeOf(device, ids, home), home),
	find: (home) => {
		const groups = new Map<string, { device: string; ids: string[]; best: number }>();
		for (const [device, ids] of devicesOf(home)) {
			const key = groupOf(device, ids, home);
			if (key === device && !WORDS.test(wordsOf(device, [], home)) && !ids.some((id) => id.startsWith('water_heater.'))) continue;
			const old = groups.get(key);
			const worth = plant(fill(ROLES, ids, home));
			groups.set(key, { device: old && old.best >= worth ? old.device : device, ids: [...(old?.ids ?? []), ...ids], best: Math.max(worth, old?.best ?? 0) });
		}
		return [...groups.values()].flatMap(({ device, ids }): Found[] => {
			const config = fill(ROLES, ids, home);
			return config.heater || plant(config) >= 2 ? [{ device, name: nameOfDevice(home.device(device)), config }] : [];
		});
	}
};
