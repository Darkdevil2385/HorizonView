import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cardDef } from '../src/cards';
import { pick as adguard } from '../src/cards/adguard/find';
import { pick as appliance } from '../src/cards/appliance/find';
import { applianceState, running, wattsOf } from '../src/cards/appliance/logic';
import { companions } from '../src/cards/cameras/logic';
import { here, plainKey, takeDevice } from '../src/cards/device';
import { mixDay } from '../src/cards/energy/money';
import { solarOf } from '../src/cards/energy/logic';
import { fromPrefs, takePrefs } from '../src/cards/energy/prefs';
import { pick as vehicle } from '../src/cards/vehicle/find';
import { areaRooms, cleanCall, mapOf, partOf, roomsFor } from '../src/cards/vacuum/robot.svelte';
import { ha } from '../src/lib/ha/ha.svelte';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

/** id, fester Schlüssel, Einheit oder Klasse, Zustand */
type Line = [id: string, key?: string | null, about?: Record<string, unknown>, state?: string];
interface Fake {
	platform: string;
	name: string;
	model?: string;
	list: Line[];
	options?: Record<string, any>;
}
function home(devices: Record<string, Fake>, areas: any[] = []) {
	const lines = Object.entries(devices).flatMap(([device, d]) => d.list.map((l) => ({ device, d, l })));
	ha.update(Object.fromEntries(lines.map(({ l: [id, , attributes = {}, state = '20'] }) => [id, { entity_id: id, state, attributes, last_changed: '', last_updated: '', context: {} }])) as any);
	ha.areas = areas;
	ha.devices = new Map(Object.entries(devices).map(([id, d]) => [id, { id, name: d.name, model: d.model }]));
	ha.registry = new Map(lines.map(({ device, d, l: [id, key] }) => [id, { entity_id: id, device_id: device, platform: d.platform, translation_key: key ?? null, unique_id: `x_${id.split('.')[1]}`, options: id.startsWith('vacuum.') ? d.options : undefined }]));
	ha.energy = undefined;
}
beforeEach(() => home({}));

describe('Haushaltsgeräte', () => {
	it('Miele, umbenannt und auf Französisch: der Schlüssel zählt, nicht der Name', () => {
		home({ m: { platform: 'miele', name: 'Lave-linge', list: [['sensor.lave_linge', 'status', {}, 'in_use'], ['sensor.lave_linge_restant', 'remaining_time', { unit_of_measurement: 'min' }], ['sensor.lave_linge_prog', 'program_id'], ['button.lave_linge_arret', 'stop'], ['switch.lave_linge_marche', 'power']] } });
		const [found] = appliance.find(here());
		expect(found.config).toMatchObject({ name: 'Waschmaschine', state: 'sensor.lave_linge', end: 'sensor.lave_linge_restant', program: 'sensor.lave_linge_prog', stop: 'button.lave_linge_arret', power: 'switch.lave_linge_marche' });
		expect(cardDef('appliance')!.create!()).toEqual(found.config);
	});
	it('Samsung: Zustand der Maschine, nicht der Arbeitsschritt', () => {
		home({ s: { platform: 'smartthings', name: 'Keller', model: 'Dryer DV90', list: [['sensor.keller_job_state', 'dryer_job_state'], ['sensor.keller_x', 'dryer_machine_state'], ['sensor.keller_y', 'completion_time'], ['sensor.keller_p', null, { device_class: 'power', unit_of_measurement: 'W' }]] } });
		expect(appliance.find(here())[0].config).toMatchObject({ name: 'Trockner', state: 'sensor.keller_x', end: 'sensor.keller_y' });
	});
	it('LG und Home Connect', () => {
		home({
			l: { platform: 'lg_thinq', name: 'Washer', list: [['sensor.washer_current_status', 'current_state'], ['sensor.washer_remaining', 'remain']] },
			h: { platform: 'home_connect', name: 'Geschirrspüler', list: [['sensor.gs_door', 'door'], ['sensor.gs_a', 'operation_state'], ['sensor.gs_b', 'program_finish_time'], ['select.gs_c', 'selected_program'], ['button.gs_d', 'pause_program']] }
		});
		expect(appliance.find(here()).map((f) => f.config)).toMatchObject([{ state: 'sensor.washer_current_status', end: 'sensor.washer_remaining' }, { name: 'Geschirrspüler', state: 'sensor.gs_a', end: 'sensor.gs_b', program: 'select.gs_c', pause: 'button.gs_d' }]);
	});
	it('Steckdose mit Strommessung, das echte Gerät steht davor', () => {
		home({
			p: { platform: 'shelly', name: 'Waschmaschine Steckdose', list: [['sensor.plug_power', null, { device_class: 'power', unit_of_measurement: 'W' }, '412'], ['switch.plug', null]] },
			t: { platform: 'miele', name: 'Trockner', list: [['sensor.t', 'status'], ['sensor.t_r', 'remaining_time']] },
			l: { platform: 'hue', name: 'Waschmaschine Licht', list: [['light.wm', null]] }
		});
		expect(appliance.find(here()).map((f) => f.config.state)).toEqual(['sensor.t', 'sensor.plug_power']);
		expect(appliance.find(here())[1].config.power).toBe('switch.plug');
		expect([wattsOf(ha.get('sensor.plug_power')), wattsOf(ha.get('sensor.t'))]).toEqual([412, undefined]);
	});
	it('kennt die Zustände anderer Marken', () => {
		expect(['in_use', 'rinsing', 'spinning', 'run', 'cooling_in_progress'].every(running)).toBe(true);
		expect(['program_ended', 'running_end', 'rinse_hold', 'cook_complete', 'stop', 'online', 'end', 'cleaning_is_done'].some(running)).toBe(false);
		expect([applianceState('waiting_to_start'), applianceState('program_ended')]).toEqual(['Start verzögert', 'Fertig']);
	});
	it('ein anderes Gerät ersetzt alle Sensoren, Eigenes bleibt', () => {
		const c = { state: 'a', end: 'b', image: 'x.png', runFrom: 9 };
		takeDevice(c, { state: 'n' }, appliance.keys);
		expect(c).toEqual({ state: 'n', image: 'x.png', runFrom: 9 });
	});
});

const KM = { unit_of_measurement: 'km', device_class: 'distance' };
const SOC = { unit_of_measurement: '%', device_class: 'battery' };
describe('Autos anderer Marken', () => {
	it('Renault', () => {
		home({ r: { platform: 'renault', name: 'Zoe', list: [['sensor.z1', 'battery_autonomy', KM], ['sensor.z2', null, SOC], ['sensor.z3', 'mileage', KM], ['sensor.z4', 'charge_state'], ['sensor.z5', 'charging_remaining_time'], ['binary_sensor.z6', 'driver_door_status', { device_class: 'door' }], ['binary_sensor.z7', 'hatch_status', { device_class: 'door' }], ['button.z8', 'start_charge'], ['button.z9', 'start_air_conditioner'], ['device_tracker.z', 'location'], ['number.z', 'charge_limit_target']] } });
		expect(vehicle.find(here())[0].config).toEqual({ name: 'Zoe', profile: 'none', soc: 'sensor.z2', range: 'sensor.z1', odometer: 'sensor.z3', charging: 'sensor.z4', chargeLeft: 'sensor.z5', openings: ['binary_sensor.z6', 'binary_sensor.z7'], chargeStart: 'button.z8', climateStart: 'button.z9', tracker: 'device_tracker.z', target: 'number.z' });
	});
	it('Volvo und Tesla, Meilen gehen auch', () => {
		home({
			v: { platform: 'volvo', name: 'EX30', list: [['sensor.v1', 'battery_charge_level', SOC], ['sensor.v0', 'target_battery_charge_level', SOC], ['sensor.v2', 'distance_to_empty_battery', KM], ['sensor.v9', 'distance_to_service', KM], ['sensor.v3', 'odometer', KM], ['lock.v', 'lock'], ['button.v1', 'climatization_start'], ['button.v2', 'climatization_stop']] },
			t: { platform: 'tesla_fleet', name: 'Model 3', list: [['sensor.t0', 'charge_state_usable_battery_level', SOC], ['sensor.t1', 'charge_state_battery_level', SOC], ['sensor.t2', 'charge_state_battery_range', { unit_of_measurement: 'mi' }], ['sensor.t3', 'vehicle_state_odometer', { unit_of_measurement: 'mi' }], ['lock.t0', 'charge_state_charge_port_latch'], ['lock.t1', 'vehicle_state_locked'], ['binary_sensor.t', 'charge_state_conn_charge_cable'], ['sensor.t4', 'charge_state_charging_state'], ['number.t', 'charge_state_charge_limit_soc'], ['device_tracker.t0', 'route'], ['device_tracker.t1', 'location']] }
		});
		const [v, m3] = vehicle.find(here()).map((f) => f.config);
		expect(v).toMatchObject({ soc: 'sensor.v1', range: 'sensor.v2', odometer: 'sensor.v3', lock: 'lock.v', climateStart: 'button.v1', climateStop: 'button.v2' });
		expect(m3).toMatchObject({ soc: 'sensor.t1', range: 'sensor.t2', odometer: 'sensor.t3', lock: 'lock.t1', plug: 'binary_sensor.t', charging: 'sensor.t4', target: 'number.t', tracker: 'device_tracker.t1' });
	});
	it('ein Handy ist kein Auto', () => {
		home({ h: { platform: 'mobile_app', name: 'Handy', list: [['sensor.h', 'battery_level', SOC], ['device_tracker.h', null]] } });
		expect(vehicle.find(here())).toEqual([]);
	});
});

describe('Kameras, Drucker und Werbeblocker', () => {
	it('Reolink und Frigate', () => {
		home({
			r: { platform: 'reolink', name: 'Hof', list: [['camera.hof', 'main'], ['binary_sensor.hof_0', 'crossline_person'], ['binary_sensor.hof_1', 'person'], ['binary_sensor.hof_2', 'pet'], ['binary_sensor.hof_motion', null], ['switch.hof', 'privacy_mode']] },
			f: { platform: 'frigate', name: 'Tor', list: [['camera.tor', null], ['binary_sensor.tor_person_occupancy', null], ['binary_sensor.tor_car_occupancy', null], ['binary_sensor.tor_motion', null]] }
		});
		expect(companions('camera.hof', ha.registry)).toEqual({ person: 'binary_sensor.hof_1', animal: 'binary_sensor.hof_2', motion: 'binary_sensor.hof_motion', privacy: 'switch.hof' });
		expect(companions('camera.tor', ha.registry)).toEqual({ person: 'binary_sensor.tor_person_occupancy', vehicle: 'binary_sensor.tor_car_occupancy', motion: 'binary_sensor.tor_motion' });
	});
	it('Pi-hole und AdGuard', () => {
		home({ p: { platform: 'pi_hole', name: 'Pi-hole', list: [['sensor.a', 'dns_queries_today'], ['sensor.b', 'ads_blocked_today'], ['sensor.c', 'ads_percentage_today'], ['switch.d', null]] } });
		expect(adguard.find(here())[0].config).toMatchObject({ queries: 'sensor.a', blocked: 'sensor.b', percent: 'sensor.c', switch: 'switch.d', switches: [], title: 'Pi-hole' });
		home({ g: { platform: 'adguard', name: 'AdGuard Home', list: [['switch.x', 'filtering'], ['switch.y', 'protection'], ['sensor.a', 'dns_queries'], ['sensor.b', 'dns_queries_blocked'], ['sensor.c', 'dns_queries_blocked_ratio'], ['sensor.d', 'average_processing_speed']] } });
		const c = adguard.find(here())[0].config;
		expect(c).toEqual({ switch: 'switch.y', queries: 'sensor.a', blocked: 'sensor.b', percent: 'sensor.c', speed: 'sensor.d', switches: ['switch.x'] });
	});
	it('AdGuard ohne Geräteliste wie bisher am Namen', () => {
		home({ g: { platform: 'x', name: '', list: [['switch.adguard_home_schutz'], ['switch.adguard_home_filterung'], ['sensor.adguard_home_dns_abfragen'], ['sensor.adguard_home_blockierte_dns_abfragen'], ['sensor.adguard_home_anteil_blockierter_dns_abfragen']] } });
		ha.registry = new Map();
		expect(cardDef('adguard')!.create!()).toMatchObject({ switch: 'switch.adguard_home_schutz', queries: 'sensor.adguard_home_dns_abfragen', blocked: 'sensor.adguard_home_blockierte_dns_abfragen', percent: 'sensor.adguard_home_anteil_blockierter_dns_abfragen', switches: ['switch.adguard_home_filterung'] });
	});
	it('Drucker mit fremden Namen', () => {
		home({ b: { platform: 'bambu_lab', name: 'P1S', list: [['sensor.p_etat', 'print_status'], ['sensor.p_avance', 'print_progress'], ['sensor.p_buse', 'nozzle_temperature']] } });
		expect(cardDef('printer')!.create!()).toMatchObject({ status: 'sensor.p_etat', progress: 'sensor.p_avance', nozzle: 'sensor.p_buse' });
	});
});

describe('Saugroboter', () => {
	const areas = [{ area_id: 'bad', name: 'Bad' }, { area_id: 'ku', name: 'Küche' }, { area_id: 'x', name: 'Ohne Karte' }];
	it('Roborock: Werte, Karte und Räume', () => {
		home({ r: { platform: 'roborock', name: 'S8', options: { vacuum: { area_mapping: { ku: ['1_17'], bad: ['1_16'] } } }, list: [['vacuum.s8', null, { supported_features: 16384 | 8192 }], ['sensor.eg_dock', 'dock_error'], ['sensor.eg_fehler', 'vacuum_error'], ['sensor.eg_flaeche', 'cleaning_area'], ['select.eg_wasser', 'mop_intensity'], ['image.eg_karte', 'map'], ['button.eg_leeren', 'empty_dustbin']] } }, areas);
		expect([partOf('vacuum.s8', 'sensor', 'error'), partOf('vacuum.s8', 'sensor', 'cleaned_area'), partOf('vacuum.s8', 'select', 'mop_pad_humidity'), partOf('vacuum.s8', 'button', 'start_auto_empty'), mapOf('vacuum.s8')]).toEqual(['sensor.eg_fehler', 'sensor.eg_flaeche', 'select.eg_wasser', 'button.eg_leeren', 'image.eg_karte']);
		expect(partOf('vacuum.s8', 'sensor', 'filter_left')).toBe('sensor.s8_filter_left');
		const rooms = roomsFor('vacuum.s8', ha.get('image.eg_karte'), ha.get('vacuum.s8'));
		expect(rooms.map((r) => [r.id, r.name])).toEqual([['bad', 'Bad'], ['ku', 'Küche']]);
		expect(cleanCall('vacuum.s8', ['ku'], 2)).toEqual(['vacuum.clean_area', { cleaning_area_id: ['ku'] }]);
		expect(cleanCall('vacuum.s8', [16], 2)).toEqual(['vacuum.send_command', { command: 'app_segment_clean', params: [{ segments: [16], repeat: 2 }] }]);
	});
	it('Dreame bleibt, wie es war, auch umbenannt', () => {
		home({ d: { platform: 'dreame_vacuum', name: 'X40', list: [['vacuum.rosie', null, { rooms: { EG: [{ id: 3, name: 'Flur' }] }, selected_map: 'EG' }], ['sensor.alt_main_brush_left', 'main_brush_left'], ['camera.rosie_map', 'map']] } }, areas);
		expect(roomsFor('vacuum.rosie', undefined, ha.get('vacuum.rosie'))).toEqual([{ id: 3, name: 'Flur', icon: undefined }]);
		expect(cleanCall('vacuum.rosie', [3], 1)).toEqual(['dreame_vacuum.vacuum_clean_segment', { segments: [3], repeats: 1 }]);
		expect([partOf('vacuum.rosie', 'sensor', 'main_brush_left'), mapOf('vacuum.rosie')]).toEqual(['sensor.alt_main_brush_left', 'camera.rosie_map']);
	});
	it('ohne Zuordnung in Home Assistant keine Räume', () => {
		home({ e: { platform: 'ecovacs', name: 'Deebot', list: [['vacuum.e', null, { supported_features: 16384 }]] } }, areas);
		expect(areaRooms('vacuum.e')).toEqual([]);
	});
});

const W = { unit_of_measurement: 'W', device_class: 'power' };
const K = { unit_of_measurement: 'kWh', device_class: 'energy' };
describe('Energie-Dashboard', () => {
	const houses = () =>
		home({
			s: { platform: 'fronius', name: 'Symo', list: [['sensor.s_kwh', null, K], ['sensor.s_w', null, W]] },
			s2: { platform: 'sma', name: 'SMA', list: [['sensor.sma_kwh', null, K], ['sensor.sma_a', null, W], ['sensor.sma_b', null, W]] },
			g: { platform: 'x', name: 'Zähler', list: [['sensor.in', null, K], ['sensor.out', null, K], ['sensor.netz', null, W], ['sensor.preis']] },
			a: { platform: 'y', name: 'Akku', list: [['sensor.ab', null, K], ['sensor.zu', null, K], ['sensor.akku_w', null, W], ['sensor.akku', null, SOC]] },
			w: { platform: 'z', name: 'Wärmepumpe', list: [['sensor.wp_kwh', null, K], ['sensor.wp_w', null, W]] }
		});
	it('heutige Schreibweise', () => {
		houses();
		const c = fromPrefs({ energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.in', stat_energy_to: 'sensor.out', stat_rate: 'sensor.netz', number_energy_price: 0.3124, number_energy_price_export: 0.0811 }, { type: 'solar', stat_energy_from: 'sensor.s_kwh' }, { type: 'battery', stat_energy_from: 'sensor.ab', stat_energy_to: 'sensor.zu', stat_rate: 'sensor.akku_w' }], device_consumption: [{ stat_consumption: 'sensor.wp_kwh', name: 'Heizung' }] }, here());
		expect(c).toEqual({ solar: 'sensor.s_w', gridIn: 'sensor.netz', battery: 'sensor.akku_w', batterySign: 'discharge', soc: 'sensor.akku', price: 31.24, feed: 8.11, extras: [{ entity: 'sensor.wp_w', name: 'Heizung' }], meters: { solar: ['sensor.s_kwh'], gridIn: ['sensor.in'], gridOut: ['sensor.out'], batteryOut: ['sensor.ab'], batteryIn: ['sensor.zu'] } });
	});
	it('ältere und neue Schreibweise ergeben dasselbe Netz', () => {
		houses();
		const old = fromPrefs({ energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in', entity_energy_price: 'sensor.preis' }], flow_to: [{ stat_energy_to: 'sensor.out', number_energy_price: 0.08 }], power: [{ stat_rate: 'sensor.netz' }] }] }, here());
		expect(old).toEqual({ gridIn: 'sensor.netz', priceNow: 'sensor.preis', feed: 8, meters: { gridIn: ['sensor.in'], gridOut: ['sensor.out'] } });
		const next = fromPrefs({ sources: [{ type: 'meter', resource: 'electricity', stat_energy_from: 'sensor.in', stat_energy_to: 'sensor.out', stat_rate: 'sensor.netz' }, { type: 'meter', resource: 'gas', stat_energy_from: 'sensor.gas' }, { type: 'production', stat_energy_from: 'sensor.s_kwh', stat_rate: 'sensor.s_w' }] }, here());
		expect(next).toMatchObject({ gridIn: 'sensor.netz', solar: 'sensor.s_w', meters: { gridIn: ['sensor.in'], solar: ['sensor.s_kwh'] } });
	});
	it('rät nicht, wenn ein Gerät mehrere Leistungen hat', () => {
		houses();
		const c = fromPrefs({ energy_sources: [{ type: 'solar', stat_energy_from: 'sensor.sma_kwh' }] }, here())!;
		expect([c.solar, c.meters.solar]).toEqual([undefined, ['sensor.sma_kwh']]);
	});
	it('zwei Wechselrichter zählen zusammen', () => {
		houses();
		const c = fromPrefs({ energy_sources: [{ type: 'solar', stat_energy_from: 'sensor.s_kwh' }, { type: 'solar', stat_energy_from: 'sensor.sma_kwh', stat_rate: 'sensor.sma_a' }] }, here())!;
		expect([c.solar, c.solarMore]).toEqual(['sensor.s_w', ['sensor.sma_a']]);
		expect(solarOf(c, () => 300)).toBe(600);
		expect(solarOf({}, () => 1)).toBeUndefined();
	});
	it('ohne Energie-Dashboard nichts', () => {
		expect([fromPrefs(undefined, here()), fromPrefs({ energy_sources: [{ type: 'gas' }] }, here())]).toEqual([undefined, undefined]);
	});
	it('Übernehmen ersetzt die Sensoren und lässt Eigenes stehen', () => {
		const c: Record<string, any> = { view: 'house', solar: 'alt', gridOut: 'alt', feed: 8, price: 30, solarToday: 'mein' };
		takePrefs(c, { gridIn: 'neu', priceNow: 'p' });
		expect(c).toEqual({ view: 'house', feed: 8, solarToday: 'mein', gridIn: 'neu', priceNow: 'p' });
	});
	it('Verbrauch des Tages aus den Zählern', () => {
		const n: Record<string, number> = { s: 10, i: 4, o: 3, a: 2, z: 1 };
		expect(mixDay({ solar: ['s'], gridIn: ['i'], gridOut: ['o'], batteryOut: ['a'], batteryIn: ['z'] }, (id) => n[id])).toMatchObject({ solar: 10, gridIn: 4, gridOut: 3, home: 12 });
		expect(mixDay({ solar: ['fehlt'] }, (id) => n[id])).toEqual({});
	});
});
it('macht aus Namen vergleichbare Schlüssel', () => expect([plainKey('Gerät – Süd 2'), plainKey('Straße')]).toEqual(['gerat_sud_2', 'strasse']));
