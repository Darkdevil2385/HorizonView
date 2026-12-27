import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { soon } from '../src/cards/vacuum/brands';
import { alertsOf, away, can, cancel, cleanCall, order, outages, partOf, PATIENCE, read, roomsFor, roomsOf, stationOf, waiting, wornOf } from '../src/cards/vacuum/robot.svelte';
import { captureQuick, quickActive } from '../src/lib/entity/climate';
import { ha } from '../src/lib/ha/ha.svelte';

// Beim Laden der Karten fragt das Aussehen den Browser
vi.hoisted(() => {
	const g = globalThis as any;
	g.window ??= g;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const V = 'vacuum.test';
const S = 'select.test_suction_level';
const entity = (entity_id: string, state: string, attributes = {}) => ({ entity_id, state, attributes, last_changed: '', last_updated: '', context: {} }) as any;
const publish = (states: Record<string, string>) => ha.update(Object.fromEntries(Object.entries(states).map(([id, s]) => [id, entity(id, s)])));

describe('Saugroboter bei Aussetzern', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		publish({ [V]: 'docked', [S]: 'strong', 'select.test_leer': 'unavailable' });
	});
	afterEach(() => {
		cancel(V, 'move');
		vi.advanceTimersByTime(5000);
		vi.useRealTimers();
	});
	const lose = () => publish({ [V]: 'unavailable', [S]: 'unavailable', 'select.test_leer': 'unavailable' });
	const back = () => publish({ [V]: 'docked', [S]: 'strong', 'select.test_leer': 'unavailable' });

	it('zeigt den letzten Stand, aber nichts, was schon vorher fehlte', () => {
		lose();
		expect(away(V)).toBe(true);
		expect(read(V, V)?.state).toBe('docked');
		expect(read(V, S)?.state).toBe('strong');
		expect(read(V, 'select.test_leer')).toBeUndefined();
	});
	it('schickt sofort, wenn der Sauger da ist', async () => {
		const run = vi.fn(async () => true);
		await order(V, 'move', 'Start', run);
		expect(run).toHaveBeenCalledOnce();
	});
	it('wartet, schickt genau einmal und Einstellungen vor dem Losfahren', async () => {
		lose();
		const done: string[] = [];
		await order(V, 'move', 'Start', async () => done.push('alt'));
		await order(V, 'move', 'Zur Station', async () => done.push('neu'));
		await order(V, S, 'Stark', async () => done.push('stark'));
		await vi.advanceTimersByTimeAsync(20_000);
		expect(done).toEqual([]);
		back();
		await vi.advanceTimersByTimeAsync(20_000);
		expect(done).toEqual(['stark', 'neu']);
		expect(waiting[V]).toEqual([]);
	});
	it('verwirft nach drei Minuten und auf Wunsch', async () => {
		lose();
		const run = vi.fn(async () => true);
		await order(V, 'move', 'Start', run);
		await vi.advanceTimersByTimeAsync(PATIENCE + 3000);
		expect(waiting[V]).toEqual([]);
		await order(V, 'move', 'Start', run);
		cancel(V, 'move');
		back();
		await vi.advanceTimersByTimeAsync(5000);
		expect(run).not.toHaveBeenCalled();
	});
	it('zählt Aussetzer und ihre Dauer', () => {
		const rows = [{ s: 'docked', lu: 0 }, { s: 'unavailable', lu: 60 }, { s: 'unavailable', lu: 90 }, { s: 'docked', lu: 180 }, { s: 'unavailable', lu: 240 }];
		expect(outages(rows, 300_000)).toEqual({ count: 2, minutes: 3 });
		expect(outages([], 0)).toEqual({ count: 0, minutes: 0 });
	});
});

describe('Saugroboter', () => {
	it('Räume aus der Karte, sonst vom Sauger', () => {
		const robot = entity(V, 'docked', { selected_map: 'Karte 2', rooms: { 'Karte 1': [{ id: 1, name: 'Flur' }], 'Karte 2': [{ id: 3, name: 'Bad' }, { id: 0, name: 'Abstellraum' }] } });
		expect(roomsOf(entity('camera.m', 'idle', { rooms: { 1: { room_id: 7, name: 'Küche', icon: 'mdi:chef-hat' } } }), robot)).toEqual([{ id: 7, name: 'Küche', icon: 'mdi:chef-hat' }]);
		expect(roomsOf(undefined, robot).map((r) => r.id)).toEqual([0, 3]);
		expect(roomsOf(undefined, entity(V, 'docked'))).toEqual([]);
	});
	it('meldet nur, was Aufmerksamkeit braucht', () => {
		const states: Record<string, string> = { error: 'No error', dust_bag_status: 'installed', clean_water_tank_status: 'low_water', low_water_warning: 'no_warning' };
		expect(alertsOf((k) => states[k])).toEqual([{ key: 'clean_water_tank_status', name: 'Frischwasser prüfen' }]);
		expect(alertsOf((k) => (k === 'error' ? 'main_brush' : undefined))).toEqual([{ key: 'error', name: 'Störung', text: 'main_brush' }]);
	});
});

describe('Klima-Schnellwahl', () => {
	const a = { temperature: 19, fan_mode: 'quiet', swing_mode: 'off', fan_modes: [] };
	it('merkt die Einstellung und erkennt sie wieder', () => {
		const q = captureQuick('heat', a);
		expect(q).toEqual({ mode: 'heat', temperature: 19, fan_mode: 'quiet', swing_mode: 'off' });
		expect(quickActive(q, 'heat', a)).toBe(true);
		expect(quickActive(q, 'heat', { ...a, temperature: 20 })).toBe(false);
		expect(quickActive({ mode: 'heat', temperature: 19 }, 'heat', { ...a, fan_mode: 'auto' })).toBe(true);
	});
	it('aus und leer', () => {
		expect(captureQuick('off', a)).toEqual({ mode: 'off' });
		expect(quickActive({ mode: 'off' }, 'off', a)).toBe(true);
		expect(quickActive({}, 'heat', a)).toBe(false);
	});
});

describe('Andere Marken', () => {
	type Line = [id: string, key?: string | null, state?: string, attributes?: Record<string, unknown>];
	function robot(platform: string, list: Line[], model = '') {
		ha.update(Object.fromEntries(list.map(([id, , state = '20', attributes = {}]) => [id, entity(id, state, attributes)])));
		ha.areas = [];
		ha.devices = new Map([['d', { id: 'd', name: 'Sauger', model }]]);
		ha.registry = new Map(list.map(([id, key]) => [id, { entity_id: id, device_id: 'd', platform, translation_key: key ?? null, unique_id: `x_${id.split('.')[1]}` }]));
	}
	const R = 'vacuum.r';
	const worn = (own?: any) => Object.fromEntries(wornOf(R, own).map((w) => [w.key, [w.wear.percent === undefined ? undefined : Math.round(w.wear.percent), w.wear.hours === undefined ? undefined : Math.round(w.wear.hours)]]));
	const unit = (unit_of_measurement: string) => ({ unit_of_measurement });

	it('Roborock: Stunden werden zu Prozent, eigene Lebensdauer geht vor', () => {
		robot('roborock', [[R], ['sensor.a', 'main_brush_time_left', '75', unit('h')], ['sensor.b', 'filter_time_left', '-36000', unit('s')], ['sensor.c', 'side_brush_life', '50', unit('h')], ['sensor.d', 'mop_life_time_left', '40', unit('h')], ['sensor.e', 'cleaning_brush_time_left', '150', unit('h')], ['button.x', 'reset_main_brush_consumable', 'unknown']]);
		expect(worn()).toEqual({ main_brush_left: [25, 75], filter_left: [0, 0], side_brush_left: [75, 150], mop_pad_left: [undefined, 40], dock_brush_left: [50, 150] });
		expect(worn([{ part: 'main_brush_left', hours: 100 }, { part: 'mop_pad_left', hours: 80 }])).toMatchObject({ main_brush_left: [75, 75], mop_pad_left: [50, 40] });
		expect(wornOf(R)[0].reset).toBe('button.x');
	});
	it('Prozent bleiben Prozent, ohne Einheit gibt es keine Aussage', () => {
		robot('ecovacs', [[R], ['sensor.a', 'lifespan_brush', '43', unit('%')], ['sensor.b', 'lifespan_filter', '12']]);
		expect(worn()).toEqual({ main_brush_left: [43, undefined] });
	});
	it('Eufy: Lebensdauer je Modell', () => {
		const list: Line[] = [[R], ['sensor.r_filter_remaining', null, '30', unit('h')]];
		robot('robovac_mqtt', list, 'X10');
		expect(worn().filter_left).toEqual([8, 30]);
		robot('robovac_mqtt', list, 'S1 Pro (T2080A)');
		expect(worn().filter_left).toEqual([50, 30]);
	});
	it('Tapo ohne bekannte Lebensdauer: Stunden, gewarnt wird erst am Ende', () => {
		robot('tplink', [[R], ['sensor.a', 'main_brush_remaining', '90', unit('h')], ['sensor.b', 'last_clean_area', '9'], ['sensor.c', 'clean_area', '4']]);
		expect(worn()).toEqual({ main_brush_left: [undefined, 90] });
		expect([soon({ hours: 90 }, 20), soon({ hours: 8 }, 20), soon({ hours: 90 }, 100), soon({ hours: 8 }, -1), soon({ percent: 20 }, 20), soon({ percent: 21 }, 20)]).toEqual([false, true, true, false, true, false]);
		expect(partOf(R, 'sensor', 'cleaned_area')).toBe('sensor.c');
	});
	it('Werte der letzten Fahrt gelten nicht als die jetzigen', () => {
		robot('xiaomi_miio', [[R], ['sensor.r_last_clean_area', null], ['sensor.r_total_clean_area', null]]);
		expect(ha.get(partOf(R, 'sensor', 'cleaned_area'))).toBeUndefined();
		expect(partOf(R, 'sensor', 'total_cleaned_area')).toBe('sensor.r_total_clean_area');
	});
	it('Räume starten: Ecovacs, Eufy und Shark', () => {
		const rooms = () => roomsFor(R, undefined, ha.get(R)).map((r) => [r.id, r.name]);
		robot('ecovacs', [[R, null, 'docked', { rooms: { wohnzimmer: 4, bad: [0, 7] } }]]);
		expect(rooms()).toEqual([[0, 'Bad'], [7, 'Bad 2'], [4, 'Wohnzimmer']]);
		expect(cleanCall(R, [4, 0], 2)).toEqual(['vacuum.send_command', { command: 'spot_area', params: { rooms: [4, 0], cleanings: 2 } }]);
		robot('robovac_mqtt', [[R, null, 'docked', { rooms: [{ id: 3, name: 'Flur' }, { id: 1 }] }]]);
		expect(rooms()).toEqual([[3, 'Flur']]);
		expect(cleanCall(R, [3], 1)).toEqual(['vacuum.send_command', { command: 'room_clean', params: { room_ids: [3] } }]);
		expect(cleanCall(R, [3], 2)[1]).toMatchObject({ params: { clean_times: 2 } });
		robot('sharkiq', [[R, null, 'docked', { rooms: ['Kitchen', 'Bath'] }]]);
		expect(rooms()).toEqual([['Bath', 'Bath'], ['Kitchen', 'Kitchen']]);
		expect(cleanCall(R, ['Kitchen'], 1)).toEqual(['sharkiq.clean_room', { rooms: ['Kitchen'] }]);
	});
	it('Station: Schalter nur bei Roborock, sonst Knöpfe', () => {
		robot('roborock', [[R], ['switch.a', 'mop_washing', 'off'], ['switch.b', 'dust_emptying', 'off']]);
		expect([stationOf(R, 'self_clean'), stationOf(R, 'start_auto_empty')]).toEqual(['switch.a', 'switch.b']);
		robot('dreame_vacuum', [[R], ['switch.r_self_clean', 'self_clean', 'on'], ['button.r_self_clean', 'self_clean', 'unavailable']]);
		expect(stationOf(R, 'self_clean')).toBe('button.r_self_clean');
	});
	it('zeigt nur Knöpfe, die der Sauger versteht', () => {
		const e = (supported_features?: number) => entity(R, 'docked', { supported_features });
		expect([can(e(8192 | 4), 'pause'), can(e(8192 | 4), 'locate'), can(e(), 'locate')]).toEqual([true, false, true]);
	});
	it('meldet auch über Melder und kennt „kein Fehler“ jeder Marke', () => {
		const on = (key: string) => key === 'bin_full';
		for (const ok of ['ok', 'none', '0', 'No error']) expect(alertsOf((k) => (/error/.test(k) ? ok : undefined))).toEqual([]);
		expect(alertsOf(() => undefined, on)).toEqual([{ key: 'bin_full', name: 'Staubbehälter leeren', flag: true }]);
		expect(alertsOf((k) => (k === 'dock_error' ? 'duct_blockage' : undefined))).toEqual([{ key: 'dock_error', name: 'Station', text: 'duct_blockage' }]);
	});
});
