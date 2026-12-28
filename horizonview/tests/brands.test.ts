import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cardDef } from '../src/cards';
import { companions, endOf, sightings } from '../src/cards/cameras/logic';
import { here, hoursOf, nearby } from '../src/cards/device';
import { alertOf, bladesOf, pick as mower, ROLES as MOWER } from '../src/cards/garden/mower';
import { pick as heating } from '../src/cards/heating/find';
import { barOf, codeOf, doingOf, heatMode, isPump } from '../src/cards/heating/logic';
import { pick as network, reaches } from '../src/cards/network/logic';
import { findPrinters, printLeft, printState } from '../src/cards/printer/logic';
import { pick as wallbox } from '../src/cards/wallbox/find';
import { commands, kwh, modeName, phaseOf, troubleOf } from '../src/cards/wallbox/logic';
import { namesFor } from '../src/lib/entity/short';
import { ha } from '../src/lib/ha/ha.svelte';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

/** id, fester Schlüssel, Einheit und Klasse, Zustand */
type Line = [id: string, key?: string | null, about?: Record<string, unknown>, state?: string];
interface Fake {
	platform: string;
	name: string;
	model?: string;
	list: Line[];
}
function home(devices: Record<string, Fake>) {
	const lines = Object.entries(devices).flatMap(([device, d]) => d.list.map((l) => ({ device, d, l })));
	ha.update(Object.fromEntries(lines.map(({ l: [id, , attributes = {}, state = '20'] }) => [id, { entity_id: id, state, attributes, last_changed: '', last_updated: '', context: {} }])) as any);
	ha.devices = new Map(Object.entries(devices).map(([id, d]) => [id, { id, name: d.name, model: d.model }]));
	ha.registry = new Map(lines.map(({ device, d, l: [id, key] }) => [id, { entity_id: id, device_id: device, platform: d.platform, translation_key: key ?? null, unique_id: `x_${id.split('.')[1]}` }]));
}
const get = (id: string | undefined) => ha.get(id);
const u = (unit_of_measurement: string, device_class?: string) => ({ unit_of_measurement, ...(device_class ? { device_class } : {}) });
const e = (state: string, attributes: Record<string, unknown> = {}, id = 'sensor.x') => ({ entity_id: id, state, attributes }) as any;
beforeEach(() => home({}));

describe('Mähroboter', () => {
	it('Husqvarna: Störung, Start, Messer, Zeitplan, egal wie er heißt', () => {
		home({ m: { platform: 'husqvarna_automower', name: 'Shaun', list: [['lawn_mower.shaun', null, {}, 'docked'], ['sensor.a', 'battery_percent', u('%', 'battery')], ['sensor.b', 'error', {}, 'no_error'], ['sensor.c', 'restricted_reason', {}, 'week_schedule'], ['sensor.d', 'next_start_timestamp'], ['sensor.e', 'cutting_blade_usage_time', u('h')], ['sensor.e2', 'total_cutting_time', u('h')], ['button.f', 'reset_cutting_blade_usage_time'], ['number.g', 'cutting_height'], ['switch.h', 'enable_schedule'], ['button.i', 'confirm_error']] } });
		expect(mower.find(here())[0].config).toEqual({ mower: 'lawn_mower.shaun', battery: 'sensor.a', error: 'sensor.b', reason: 'sensor.c', next: 'sensor.d', blades: 'sensor.e', bladeReset: 'button.f', height: 'number.g', schedule: 'switch.h', confirm: 'button.i' });
		// Karten von früher kennen nur den Mäher, der Rest kommt trotzdem
		expect(nearby('lawn_mower.shaun', MOWER, { battery: 'sensor.eigen' })).toMatchObject({ battery: 'sensor.eigen', next: 'sensor.d' });
		expect(alertOf(get('sensor.b'), get('sensor.c'))).toEqual({ text: 'Wartet auf den Zeitplan', waits: true });
	});
	it('Worx und Mammotion', () => {
		home({
			w: { platform: 'landroid_cloud', name: 'Worx', list: [['lawn_mower.worx'], ['sensor.w1', 'error'], ['sensor.w2', 'blade_runtime_total', u('h')], ['sensor.w3', 'blade_runtime_current', u('h')], ['sensor.w4', 'rain_delay_remaining', u('h')], ['sensor.w5', 'daily_progress', u('%')], ['button.w6', 'edge_cut'], ['select.w7', 'zone']] },
			m: { platform: 'mammotion', name: 'Luba', list: [['lawn_mower.luba'], ['sensor.m1', 'progress', u('%')], ['sensor.m2', 'blade_used_time', u('h')], ['sensor.m3', 'blade_used_warn_time', u('h')], ['sensor.m4', 'left_time', u('min')], ['sensor.m5', 'self_check', {}, 'lifted']] }
		});
		expect(mower.find(here()).map((f) => f.config)).toMatchObject([{ blades: 'sensor.w3', rain: 'sensor.w4', progress: 'sensor.w5', edge: 'button.w6', zone: 'select.w7' }, { progress: 'sensor.m1', blades: 'sensor.m2', bladeLimit: 'sensor.m3', left: 'sensor.m4', error: 'sensor.m5' }]);
	});
	it('Meldungen: Störung, warten oder nichts', () => {
		expect(alertOf(e('lifted'))).toEqual({ text: 'Wurde hochgehoben' });
		expect(alertOf(e('rain_delay'))).toEqual({ text: 'Wartet nach Regen', waits: true });
		expect(alertOf(e('steering_problem'))).toEqual({ text: 'Steering problem' });
		for (const s of ['no_error', 'normal', 'none', 'unknown', 'unavailable']) expect(alertOf(e(s))).toBeUndefined();
	});
	it('Messer: Prozent nur, wenn jemand weiß, wie lange sie halten', () => {
		expect(bladesOf(e('90', u('h')))).toEqual({ hours: 90 });
		expect(bladesOf(e('90', u('h')), e('100', u('h')))).toEqual({ hours: 90, percent: expect.closeTo(10) });
		expect(bladesOf(e('5400', u('min')), undefined, 180)).toEqual({ hours: 90, percent: 50 });
		expect(bladesOf(e('unavailable', u('h')))).toBeUndefined();
		expect(hoursOf(e('7200', u('s')))).toBe(2);
	});
	it('ein Saugroboter ist kein Mäher, von Hand wählen geht trotzdem', () => {
		home({ v: { platform: 'x', name: 'Mäher', list: [['vacuum.wiese'], ['sensor.wiese_battery', null, u('%', 'battery')]] } });
		expect(mower.find(here())).toEqual([]);
		expect(mower.from('v', ['vacuum.wiese', 'sensor.wiese_battery'], here())).toEqual({ mower: 'vacuum.wiese', battery: 'sensor.wiese_battery' });
	});
});

describe('Wallbox', () => {
	const only = () => wallbox.find(here())[0]?.config;
	it('Enpal: Start, Stopp und Ladeleistung, nicht die angebotene', () => {
		const id = (d: string, x: string) => `${d}.enpal_wallbox_${x}`;
		home({ e: { platform: 'enpal_webparser', name: 'Wallbox', list: [[id('button', 'ladevorgang_starten')], [id('button', 'ladevorgang_stoppen')], [id('button', 'modus_eco_aktivieren')], [id('select', 'mode'), null, {}, 'unknown'], [id('sensor', 'power_connector_1_offered'), null, u('W', 'power')], [id('sensor', 'power_connector_1_charging_requested'), null, u('W', 'power')], [id('sensor', 'power_connector_1_charging_raw'), null, u('W', 'power')], [id('sensor', 'power_connector_1_charging'), null, u('W', 'power'), '2'], [id('sensor', 'energy_connector_1_charged_total'), null, u('kWh', 'energy')], [id('sensor', 'status_connected'), null, {}, '1'], [id('sensor', 'status'), null, {}, 'available'], [id('sensor', 'version_sw'), null, {}, '2.0'], [id('switch', 'charging'), null, {}, 'off']] } });
		expect(only()).toEqual({ name: 'Wallbox', status: id('sensor', 'status'), power: id('sensor', 'power_connector_1_charging'), total: id('sensor', 'energy_connector_1_charged_total'), mode: id('select', 'mode'), switch: id('switch', 'charging'), start: id('button', 'ladevorgang_starten'), stop: id('button', 'ladevorgang_stoppen') });
		expect(phaseOf(only()!, get, 2)).toBe('free');
	});
	it('Easee: pausiert über den eigenen Befehl', () => {
		home({ d1: { platform: 'easee', name: 'Garage', list: [['sensor.g_status', 'easee_status', {}, 'charging'], ['sensor.g_power', 'power', u('kW', 'power'), '7.2'], ['sensor.g_session', 'session_energy', u('kWh', 'energy')], ['sensor.g_life', 'lifetime_energy', u('kWh', 'energy')], ['switch.g_en', 'is_enabled'], ['switch.g_smart', 'smart_charging']] } });
		expect(only()).toEqual({ name: 'Garage', status: 'sensor.g_status', power: 'sensor.g_power', session: 'sensor.g_session', total: 'sensor.g_life', easee: 'd1' });
		expect(commands(only(), get)).toEqual({ start: ['easee.action_command', { device_id: 'd1', action_command: 'resume' }], stop: ['easee.action_command', { device_id: 'd1', action_command: 'pause' }] });
		expect(phaseOf(only(), get, 7200)).toBe('charge');
	});
	it('go-e: Summe der Leistung, gewünschte Stromstärke und „erzwingen“', () => {
		home({ g: { platform: 'goecharger_api2', name: 'go-e', list: [['binary_sensor.car_0', 'car_0', { device_class: 'plug' }, 'on'], ['sensor.car', 'car', {}, 'WaitCar'], ['sensor.n7', 'nrg_7', u('W', 'power')], ['sensor.n11', 'nrg_11', u('W', 'power'), '0'], ['sensor.eto', 'eto', u('kWh', 'energy')], ['sensor.wh', 'wh', u('kWh', 'energy')], ['number.ama', 'ama', u('A')], ['number.amp', 'amp', u('A')], ['select.frc', 'frc', { options: ['0', '1', '2'] }], ['select.lmo', 'lmo', { options: ['3', '4', '5'] }]] } });
		expect(only()).toMatchObject({ plug: 'binary_sensor.car_0', status: 'sensor.car', power: 'sensor.n11', total: 'sensor.eto', session: 'sensor.wh', limit: 'number.amp', force: 'select.frc', mode: 'select.lmo' });
		expect(commands(only(), get)).toEqual({ start: ['select.select_option', { option: '2' }, { entity_id: 'select.frc' }], stop: ['select.select_option', { option: '1' }, { entity_id: 'select.frc' }] });
		expect(phaseOf(only(), get, 0)).toBe('wait');
		expect(modeName('4', ['3', '4', '5'])).toBe('Günstiger Strom');
	});
	it('evcc: Modus der Wallbox, nicht des Hausakkus', () => {
		home({ l: { platform: 'evcc_intg', name: 'evcc Carport', list: [['select.batt', 'batterymode', { options: [] }], ['select.lp_battery', 'battery_mode', {}], ['select.lp', 'mode', { options: ['off', 'pv', 'minpv', 'now'] }, 'pv'], ['binary_sensor.c', 'charging', {}, 'off'], ['binary_sensor.k', 'connected', {}, 'on'], ['sensor.p', 'chargepower', u('W', 'power'), '0'], ['sensor.pv', 'pvpower', u('W', 'power')], ['sensor.s', 'sessionenergy', u('Wh', 'energy')], ['sensor.v', 'vehiclesoc', u('%')], ['number.min', 'mincurrent', u('A')], ['number.max', 'maxcurrent', u('A')], ['sensor.r', 'chargeremainingduration', u('s')], ['number.soc', 'limitsoc', u('%')]] } });
		expect(only()).toMatchObject({ mode: 'select.lp', charging: 'binary_sensor.c', plug: 'binary_sensor.k', power: 'sensor.p', session: 'sensor.s', soc: 'sensor.v', limit: 'number.max', left: 'sensor.r', target: 'number.soc' });
		expect(phaseOf(only(), get, 0)).toBe('wait');
		expect(commands(only(), get)).toEqual({});
	});
	it('Wallbox, Zaptec, Peblar, Tesla, KEBA und v2c', () => {
		home({
			a: { platform: 'wallbox', name: 'Pulsar', list: [['sensor.a1', 'status_description', {}, 'Locked, car connected'], ['sensor.a2', 'charging_power', u('kW', 'power')], ['sensor.a3', 'added_energy', u('kWh', 'energy')], ['sensor.a4', 'added_green_energy', u('kWh', 'energy')], ['number.a5', 'maximum_icp_current', u('A')], ['number.a6', 'maximum_charging_current', u('A')], ['switch.a7', 'pause_resume'], ['select.a8', 'ecosmart']] },
			b: { platform: 'zaptec', name: 'Zaptec', list: [['sensor.b1', 'charger_operation_mode', {}, 'connected_finished'], ['sensor.b2', 'total_charge_power', u('W', 'power')], ['sensor.b3', 'total_charge_power_session', u('kWh', 'energy')], ['number.b4', 'charger_min_current', u('A')], ['number.b5', 'charger_max_current', u('A')], ['switch.b6', 'charger_operation_mode'], ['button.b7', 'stop_charging'], ['button.b8', 'resume_charging']] },
			c: { platform: 'peblar', name: 'Peblar', list: [['sensor.c1', 'cp_state', {}, 'no_ev_connected'], ['sensor.c2', 'power_phase_1', u('W', 'power')], ['switch.c3', 'charge'], ['number.c4', 'charge_current_limit', u('A')], ['select.c5', 'smart_charging'], ['sensor.c6', 'energy_session', u('kWh', 'energy')]] },
			d: { platform: 'tesla_wall_connector', name: 'Wall Connector', list: [['sensor.d1', 'status', {}, 'charging_finished'], ['sensor.d2', 'total_power_w', u('W', 'power')], ['sensor.d3', 'session_energy_wh', u('Wh', 'energy')], ['sensor.d4', 'energy_kwh', u('kWh', 'energy')], ['sensor.d5', 'status_code'], ['binary_sensor.d6', 'vehicle_connected', {}, 'on']] },
			f: { platform: 'keba', name: 'KEBA P30', list: [['binary_sensor.keba_plug', null, { device_class: 'plug' }, 'on'], ['binary_sensor.keba_charging_state', null, {}, 'on'], ['sensor.keba_charging_power', null, u('kW', 'power')], ['sensor.keba_session_energy', null, u('kWh', 'energy')], ['sensor.keba_total_energy', null, u('kWh', 'energy')]] },
			g: { platform: 'v2c', name: 'Trydan', list: [['binary_sensor.g1', 'connected', {}, 'on'], ['sensor.g2', 'charge_power', u('W', 'power')], ['sensor.g3', 'house_power', u('W', 'power')], ['number.g4', 'max_intensity', u('A')], ['number.g5', 'intensity', u('A')], ['switch.g6', 'pause_dynamic'], ['switch.g7', 'paused']] }
		});
		const [a, b, c, d, f, g] = wallbox.find(here()).map((x) => x.config);
		expect(a).toMatchObject({ power: 'sensor.a2', session: 'sensor.a3', limit: 'number.a6', switch: 'switch.a7', mode: 'select.a8' });
		expect(b).toMatchObject({ power: 'sensor.b2', session: 'sensor.b3', limit: 'number.b5', start: 'button.b8', stop: 'button.b7' });
		expect(c).toMatchObject({ switch: 'switch.c3', limit: 'number.c4', mode: 'select.c5', session: 'sensor.c6' });
		expect(c.power).toBeUndefined();
		expect(d).toMatchObject({ status: 'sensor.d1', power: 'sensor.d2', session: 'sensor.d3', total: 'sensor.d4' });
		expect([a, b, c, d, f].map((x) => phaseOf(x, get, 0))).toEqual(['wait', 'done', 'free', 'done', 'charge']);
		expect(commands(f, get, 'keba').stop).toEqual(['keba.disable', {}]);
		// Bei v2c heißt „an“: Pause
		expect(g).toMatchObject({ power: 'sensor.g2', limit: 'number.g5', hold: 'switch.g7' });
		expect(commands(g, get)).toEqual({ start: ['switch.turn_off', {}, { entity_id: 'switch.g7' }], stop: ['switch.turn_on', {}, { entity_id: 'switch.g7' }] });
	});
	it('alle bekannten Zustände landen am richtigen Platz', () => {
		const at = (state: string) => phaseOf({ status: 'sensor.x' }, (id) => (id ? e(state) : undefined));
		const want: Record<string, string[]> = {
			charge: ['charging', 'Charging', 'connected_charging', 'charging_reduced', 'Boosting', 'Discharging'],
			done: ['completed', 'complete', 'finished', 'Completed', 'charging_finished', 'connected_finished'],
			pause: ['paused', 'Paused', 'suspended', 'paused_due_to_equalizer'],
			wait: ['awaiting_start', 'connected_requesting', 'ready_to_charge', 'wait_for_car', 'Waiting for car demand', 'Waiting in queue by Eco-Smart', 'plugged_in', 'pending_approval', 'negotiating', 'awaiting_authorization', 'Scheduled'],
			free: ['disconnected', 'Disconnected', 'not_connected', 'no_ev_connected', 'unplugged', 'idle', 'available'],
			error: ['error', 'Error', 'Fault', 'fault', 'erratic_ev', 'error_overcurrent', 'vehicle_error', 'unknown_error'],
			gone: ['unavailable', 'unknown']
		};
		for (const [phase, states] of Object.entries(want)) expect(states.map((s) => [s, at(s)])).toEqual(states.map((s) => [s, phase]));
	});
	it('Störungen, Energie und was keine Wallbox ist', () => {
		expect(troubleOf({ error: 'sensor.x' }, () => e('no_error'))).toBe('');
		expect(troubleOf({ error: 'sensor.x' }, () => e('phase_fault'))).toBe('Phase fault');
		expect(kwh(e('5400', u('Wh')))).toBe(5.4);
		home({ auto: { platform: 'tesla', name: 'Model 3', list: [['sensor.m_charging_state', 'charging_state', {}, 'charging'], ['sensor.m_power', 'charger_power', u('kW', 'power')]] }, dose: { platform: 'shelly', name: 'Steckdose', list: [['switch.dose'], ['sensor.dose_power', null, u('W', 'power')]] } });
		expect(wallbox.find(here())).toEqual([]);
		expect(cardDef('wallbox')!.suggest!('sensor.dose_power', 'sensor', {})).toBeUndefined();
	});
});

describe('Netzwerk', () => {
	it('Synology: Auslastung, Tempo und Neustart, aber kein Ausschalten', () => {
		home({ n: { platform: 'synology_dsm', name: 'NAS', list: [['sensor.c1', 'cpu_user_load', u('%')], ['sensor.c2', 'cpu_total_load', u('%')], ['sensor.c3', 'memory_real_usage', u('%')], ['sensor.v1', 'volume_percentage_used', u('%')], ['sensor.v2', 'volume_percentage_used', u('%')], ['sensor.up', 'network_up', u('kB/s', 'data_rate')], ['sensor.down', 'network_down', u('kB/s', 'data_rate')], ['sensor.t', null, u('°C', 'temperature')], ['button.r', null, { device_class: 'restart' }], ['button.s', 'shutdown'], ['update.dsm', 'update']] } });
		expect(network.find(here())).toEqual([{ device: 'n', name: 'NAS', config: { title: 'NAS', load: [{ entity: 'sensor.c2', name: 'Prozessor' }, { entity: 'sensor.c3', name: 'Arbeitsspeicher' }, { entity: 'sensor.v1' }, { entity: 'sensor.v2' }], values: ['sensor.down', 'sensor.up', 'sensor.t', 'update.dsm'], buttons: [{ entity: 'button.r', icon: 'mdi:restart' }] } }]);
	});
	it('FRITZ!Box mit Gast-WLAN, das Handy im WLAN bleibt draußen', () => {
		home({
			f: { platform: 'fritz', name: 'FRITZ!Box', list: [['sensor.d', 'kb_s_received', u('kB/s', 'data_rate')], ['sensor.max', 'max_kb_s_received', u('kbit/s', 'data_rate')], ['sensor.u', 'kb_s_sent', u('kB/s', 'data_rate')], ['sensor.ip', 'external_ip'], ['binary_sensor.v', 'is_connected', { device_class: 'connectivity' }, 'on'], ['switch.g', 'wi_fi_guest'], ['switch.m', 'wi_fi_main_5ghz'], ['button.n', 'reconnect']] },
			h: { platform: 'fritz', name: 'Handy', list: [['device_tracker.h'], ['switch.h', 'internet_access']] }
		});
		expect(network.find(here())).toEqual([{ device: 'f', name: 'FRITZ!Box', config: { title: 'FRITZ!Box', values: ['sensor.d', 'sensor.u', 'sensor.ip'], reach: ['binary_sensor.v'], buttons: [{ entity: 'switch.g', icon: 'mdi:wifi-star' }, { entity: 'button.n', icon: 'mdi:restart' }] } }]);
	});
	it('lässt den Gerätenamen weg, solange alles vom selben Gerät stammt', () => {
		home({ f: { platform: 'fritz', name: 'FRITZ!Box 7590', list: [['sensor.d', null, { friendly_name: 'FRITZ!Box 7590 Download' }], ['sensor.u', null, { friendly_name: 'FRITZ!Box 7590 Upload' }]] }, n: { platform: 'x', name: 'NAS', list: [['sensor.n', null, { friendly_name: 'NAS Download' }]] } });
		expect(['sensor.d', 'sensor.u'].map(namesFor(['sensor.d', 'sensor.u']))).toEqual(['Download', 'Upload']);
		expect(['sensor.d', 'sensor.n'].map(namesFor(['sensor.d', 'sensor.n']))).toEqual(['FRITZ!Box 7590 Download', 'NAS Download']);
	});
	it('Proxmox, QNAP und UniFi', () => {
		home({
			p: { platform: 'proxmoxve', name: 'pve', list: [['sensor.p1', 'node_cpu', u('%')], ['sensor.p2', 'node_memory_percentage', u('%')], ['sensor.p3', 'node_status', {}, 'online']] },
			q: { platform: 'qnap', name: 'QNAP', list: [['sensor.q1', 'cpu_usage', u('%')], ['sensor.q2', 'memory_percent_used', u('%')], ['sensor.q3', 'cpu_temp', u('°C', 'temperature')]] },
			s: { platform: 'unifi', name: 'Switch', list: [['sensor.s1', 'device_cpu_utilization', u('%')], ['sensor.s2', 'device_memory_utilization', u('%')], ['sensor.s3', 'device_state', {}, 'connected'], ['sensor.s4', 'device_clients']] }
		});
		expect(network.find(here()).map((x) => x.config.load.length)).toEqual([2, 2, 2]);
		expect(network.find(here())[2].config).toMatchObject({ reach: ['sensor.s3'], values: ['sensor.s4'] });
		expect([reaches(e('connected')), reaches(e('stopped')), reaches(e('unknown'))]).toEqual([true, false, undefined]);
	});
});

describe('Heizungsanlage', () => {
	it('Viessmann: Messwert statt Sollwert', () => {
		home({ v: { platform: 'vicare', name: 'Vitodens', list: [['sensor.v0', 'target_supply_temperature', u('°C')], ['sensor.v1', 'supply_temperature', u('°C')], ['sensor.v2', 'outside_temperature', u('°C')], ['sensor.v3', 'dhw_storage_temperature', u('°C')], ['sensor.v4', 'hotwater_max_temperature', u('°C')], ['sensor.v5', 'burner_modulation', u('%')], ['sensor.v6', 'supply_pressure', u('bar', 'pressure')], ['binary_sensor.v7', 'burner', {}, 'on'], ['binary_sensor.v8', 'device_error', { device_class: 'problem' }, 'off'], ['binary_sensor.v9', 'domestic_hot_water_charging', {}, 'off'], ['button.va', 'deactivate_onetimecharge'], ['button.vb', 'activate_onetimecharge'], ['select.vc', 'dhw_operating_mode'], ['select.vd', 'operating_mode'], ['water_heater.ve']] } });
		const c = heating.find(here())[0].config;
		expect(c).toEqual({ flow: 'sensor.v1', outside: 'sensor.v2', water: 'sensor.v3', modulation: 'sensor.v5', pressure: 'sensor.v6', burner: 'binary_sensor.v7', fault: 'binary_sensor.v8', charging: 'binary_sensor.v9', boost: 'button.vb', mode: 'select.vd', heater: 'water_heater.ve' });
		expect([doingOf(c, get), isPump(c)]).toEqual(['heat', false]);
	});
	it('Vaillant verteilt sich auf mehrere Geräte, eine Karte genügt', () => {
		home({
			h: { platform: 'mypyllant', name: 'Zuhause', list: [['sensor.outdoor_temperature', null, u('°C')], ['sensor.system_water_pressure', null, u('bar', 'pressure')], ['binary_sensor.trouble_codes', null, { device_class: 'problem' }, 'off']] },
			c: { platform: 'mypyllant', name: 'Heizkreis', list: [['sensor.kreis_current_flow_temperature', null, u('°C')], ['sensor.kreis_min_flow_temperature_setpoint', null, u('°C')]] },
			w: { platform: 'mypyllant', name: 'Warmwasser', list: [['water_heater.ww'], ['sensor.ww_tank_temperature', null, u('°C')], ['switch.ww_boost']] },
			x: { platform: 'hue', name: 'Lampe', list: [['light.x']] }
		});
		const found = heating.find(here());
		expect(found).toHaveLength(1);
		expect(found[0].config).toEqual({ outside: 'sensor.outdoor_temperature', pressure: 'sensor.system_water_pressure', fault: 'binary_sensor.trouble_codes', flow: 'sensor.kreis_current_flow_temperature', heater: 'water_heater.ww', water: 'sensor.ww_tank_temperature', boost: 'switch.ww_boost' });
		expect(heating.from('w', ['water_heater.ww'], here())).toEqual(found[0].config);
	});
	it('Daikin in Schreibweise ohne Unterstriche, Mitsubishi und OpenTherm', () => {
		home({ d: { platform: 'daikin_onecta', name: 'Altherma', list: [['sensor.d1', 'leavingWaterTemperature', u('°C')], ['sensor.d2', 'tankTemperature', u('°C')], ['sensor.d3', 'outdoorTemperature', u('°C')], ['water_heater.d4']] } });
		expect(heating.find(here())[0].config).toEqual({ flow: 'sensor.d1', water: 'sensor.d2', outside: 'sensor.d3', heater: 'water_heater.d4' });
		home({ o: { platform: 'opentherm_gw', name: 'OTGW', list: [['binary_sensor.o1', 'flame', {}, 'on'], ['binary_sensor.o2', 'hot_water', {}, 'on'], ['sensor.o3', 'relative_mod_level', u('%')], ['sensor.o4', 'return_water_temperature', u('°C')], ['sensor.o5', 'central_heating_pressure', u('bar')], ['sensor.o6', 'max_relative_mod_level', u('%')], ['button.o7', 'hot_water_push']] } });
		const c = heating.find(here())[0].config;
		expect(c).toEqual({ burner: 'binary_sensor.o1', charging: 'binary_sensor.o2', modulation: 'sensor.o3', back: 'sensor.o4', pressure: 'sensor.o5', boost: 'button.o7' });
		expect(doingOf(c, get)).toBe('water');
	});
	it('was sie gerade tut', () => {
		const at = (phase: string, more: Record<string, string> = {}) => doingOf({ phase: 'phase', ...Object.fromEntries(Object.keys(more).map((k) => [k, k])) }, (id) => (id === 'phase' ? e(phase) : id ? e(more[id]) : undefined));
		expect([at('defrost'), at('heating'), at('domestic_water'), at('evu'), at('ready'), at('heating', { compressor: 'off' }), at('off', { fault: 'on' }), at('unavailable')]).toEqual(['defrost', 'heat', 'water', 'locked', 'ready', 'ready', 'fault', 'gone']);
	});
	it('Meldungen und Druck', () => {
		expect(codeOf({ error: 'a' }, () => e('F.28'))).toBe('F.28');
		expect(codeOf({ error: 'a' }, () => e('0'))).toBe('');
		// Der letzte Fehler bleibt stehen, auch wenn alles wieder läuft
		expect(codeOf({ error: 'a', fault: 'b' }, (id) => (id === 'a' ? e('701') : e('off')))).toBe('');
		expect(barOf(e('1.4', u('bar')))).toBe(1.4);
		expect(barOf(e('140', u('kPa')))).toBeCloseTo(1.4);
		expect([heatMode('dhw_and_heating'), heatMode('Eco Plus')]).toEqual(['Heizen und Warmwasser', 'Eco Plus']);
	});
	it('Klimaanlage und Heizkörper sind keine Heizungsanlage', () => {
		home({ k: { platform: 'tado', name: 'Bad', list: [['climate.bad'], ['sensor.bad_heating', 'heating', u('%')]] }, s: { platform: 'daikin_onecta', name: 'Split', list: [['climate.split'], ['sensor.s1', 'outdoorTemperature', u('°C')]] } });
		expect(heating.find(here())).toEqual([]);
	});
});

describe('3D-Drucker', () => {
	const find = (d: Fake) => (home({ p: d }), findPrinters(ha.ids(), (id) => ha.registry.get(id)?.device_id, (id) => ha.registry.get(id)?.translation_key));
	it('Elegoo mit Harz: zwei Zustände, ein Drucker', () => {
		const found = find({ platform: 'elegoo_printer', name: 'Saturn', list: [['sensor.s_current', 'current_status', {}, 'printing'], ['sensor.s_print', 'print_status', {}, 'lifting'], ['sensor.s_pct', 'percent_complete', u('%')], ['sensor.s_left', 'ticks_remaining', u('ms'), '3600000'], ['sensor.s_uv', 'temp_of_uvled', u('°C')], ['sensor.s_l', 'current_layer'], ['sensor.s_t', 'total_layers'], ['sensor.s_f', 'filename']] });
		expect(found).toHaveLength(1);
		expect(found[0]).toMatchObject({ status: 'sensor.s_print', progress: 'sensor.s_pct', left: 'sensor.s_left', uv: 'sensor.s_uv', layer: 'sensor.s_l', layers: 'sensor.s_t', file: 'sensor.s_f' });
		expect([printState(get('sensor.s_print')), printLeft(get('sensor.s_left'))]).toEqual(['print', 60]);
	});
	it('Creality und Anycubic', () => {
		expect(find({ platform: 'ha_creality_ws', name: 'K1', list: [['sensor.k1', 'print_status', {}, 'processing'], ['sensor.k2', 'print_progress', u('%')], ['sensor.k3', 'print_left_time', u('s'), '600'], ['sensor.k4', 'box_temperature', u('°C')], ['button.k5', 'pause_print'], ['light.k6', 'light'], ['image.k7', 'current_print_preview'], ['camera.k8', 'printer_camera']] })[0]).toEqual({ status: 'sensor.k1', progress: 'sensor.k2', left: 'sensor.k3', chamber: 'sensor.k4', pause: 'button.k5', light: 'light.k6', picture: 'image.k7', camera: 'camera.k8' });
		expect(find({ platform: 'anycubic_cloud', name: 'Kobra', list: [['sensor.a1', 'current_status', {}, 'busy'], ['sensor.a2', 'job_state'], ['sensor.a3', 'job_progress', u('%')], ['sensor.a4', 'job_time_remaining', u('min')], ['sensor.a5', 'job_name'], ['sensor.a6', 'curr_hotbed_temp', u('°C')], ['button.a7', 'cancel_print']] })).toMatchObject([{ status: 'sensor.a1', progress: 'sensor.a3', left: 'sensor.a4', file: 'sensor.a5', bed: 'sensor.a6', stop: 'button.a7' }]);
	});
	it('OctoPrint mit Schlüssel „status“, die Waschmaschine bleibt eine Waschmaschine', () => {
		expect(find({ platform: 'octoprint', name: 'Octo', list: [['sensor.o1', 'status', {}, 'printing_sd'], ['sensor.octoprint_job_percentage', null, u('%')], ['sensor.octoprint_actual_tool0_temp', null, u('°C')]] })).toHaveLength(1);
		expect(find({ platform: 'miele', name: 'Wama', list: [['sensor.w', 'status'], ['sensor.w_progress', 'progress', u('%')]] })).toEqual([]);
		expect(printState(e('offline'))).toBe('gone');
	});
});

describe('Kameras', () => {
	it('Ring, Eufy, Dahua, Reolink', () => {
		home({
			r: { platform: 'ring', name: 'Tür', list: [['camera.tuer', 'live_view'], ['event.t1', 'ding'], ['event.t2', 'motion'], ['sensor.tuer_battery', null, u('%', 'battery')]] },
			y: { platform: 'eufy_security', name: 'Hof', list: [['camera.hof'], ['binary_sensor.hof_persondetected'], ['binary_sensor.hof_motiondetected'], ['binary_sensor.hof_ringing'], ['binary_sensor.hof_packagedelivered']] },
			d: { platform: 'dahua', name: 'Weg', list: [['camera.weg'], ['binary_sensor.weg_motion_alarm'], ['binary_sensor.weg_smart_motion_human'], ['binary_sensor.weg_button_pressed']] },
			o: { platform: 'reolink', name: 'Tor', list: [['camera.tor'], ['binary_sensor.o1', 'visitor'], ['binary_sensor.o2', 'package'], ['binary_sensor.o3', 'crossline_person'], ['binary_sensor.o4', 'person']] }
		});
		expect(companions('camera.tuer', ha.registry)).toEqual({ bell: 'event.t1', motion: 'event.t2', battery: 'sensor.tuer_battery' });
		expect(companions('camera.hof', ha.registry)).toEqual({ person: 'binary_sensor.hof_persondetected', motion: 'binary_sensor.hof_motiondetected', bell: 'binary_sensor.hof_ringing', package: 'binary_sensor.hof_packagedelivered' });
		expect(companions('camera.weg', ha.registry)).toEqual({ motion: 'binary_sensor.weg_motion_alarm', person: 'binary_sensor.weg_smart_motion_human', bell: 'binary_sensor.weg_button_pressed' });
		expect(companions('camera.tor', ha.registry)).toEqual({ bell: 'binary_sensor.o1', package: 'binary_sensor.o2', person: 'binary_sensor.o4' });
	});
	it('ein Ereignis gilt eine Weile und sagt, was es war', () => {
		const at = '2026-01-05T10:00:00Z';
		const now = Date.parse(at);
		const states: Record<string, any> = { b: e(at, { event_type: 'ring' }, 'event.b'), m: e(at, { event_type: 'camera_person' }, 'event.m'), p: e('on', {}, 'binary_sensor.p'), never: e('unknown', {}, 'event.never') };
		const see = (c: any, later: number, hold?: number) => sightings(c, (id) => states[id ?? ''], now + later * 1000, hold);
		expect(see({ bell: 'b', motion: 'm' }, 10)).toEqual(['bell', 'person']);
		expect(see({ bell: 'b', motion: 'm' }, 31)).toEqual([]);
		expect(see({ bell: 'b' }, 31, 60)).toEqual(['bell']);
		expect(see({ bell: 'never', vehicle: 'p' }, 0)).toEqual(['vehicle']);
		expect(endOf(states.p)).toBeUndefined();
	});
});
