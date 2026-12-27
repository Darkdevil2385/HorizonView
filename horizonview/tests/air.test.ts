import type { HassEntity } from 'home-assistant-js-websocket';
import { expect, it } from 'vitest';
import { atWall, findRooms, measured, outdoorOf, rate, roomsOf, wantsAir, water, type Home } from '../src/cards/air/logic';
import { findHints } from '../src/lib/hints/find';

const E = (id: string, state: string | number, cls = '', attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id: id, state: String(state), attributes: { friendly_name: id.split('.')[1].replaceAll('_', ' '), device_class: cls, ...attributes }, last_changed: '', last_updated: '', context: { id: '', user_id: null, parent_id: null } });
const list = [
	E('sensor.bad_temperatur', 22, 'temperature'), E('sensor.bad_feuchte', 70, 'humidity'), E('binary_sensor.bad_fenster', 'off', 'window'),
	E('sensor.buero_co2', 1500, 'carbon_dioxide'), E('sensor.kuehlschrank_feuchte', 80, 'humidity'), E('sensor.aussen_feuchte', 90, 'humidity'), E('sensor.flur_temperatur', 20, 'temperature'),
	E('climate.kind', 'heat', '', { current_temperature: 21, current_humidity: 50 }), E('sensor.dachboden_feuchte', 55, 'humidity')
];
const AREA: Record<string, string> = { bad: 'bad', flur: 'flur', kuehlschrank: 'kueche', kind: 'kind' };
const home: Home = { all: list, entry: (id) => ({ entity_id: id, area_id: AREA[id.split('.')[1].split('_')[0]], device_id: id.split('.')[1].split('_')[0] }) as any, areas: [{ area_id: 'bad', name: 'Bad' }, { area_id: 'kind', name: 'Kinderzimmer' }] };
const get = (id: string | undefined) => list.find((e) => e.entity_id === id);
const room = { key: 'x', name: 'X', temperature: 't', humidity: 'h', co2: 'c', windows: ['w'] };
const at = (t: number, h: number, c = 600, w = 'off') => (id: string | undefined) => ({ t: E('sensor.t', t, 'temperature'), h: E('sensor.h', h, 'humidity'), c: E('sensor.c', c), w: E('binary_sensor.w', w) })[id ?? ''];

it('findet Räume mit Feuchte oder CO₂ und lässt Kühlschrank, draußen und reine Thermometer weg', () => {
	const rooms = findRooms(home);
	expect(rooms.map((r) => r.name)).toEqual(['Bad', 'buero', 'dachboden', 'Kinderzimmer']);
	expect(rooms[0]).toMatchObject({ temperature: 'sensor.bad_temperatur', humidity: 'sensor.bad_feuchte', windows: ['binary_sensor.bad_fenster'] });
	expect(measured(get('climate.kind'), 'humidity')).toBe(50);
	expect(roomsOf({ only: ['kind', 'bad'] }, home).map((r) => r.key)).toEqual(['kind', 'bad']);
	expect(roomsOf({ rooms: [{ humidity: 'sensor.bad_feuchte' }] }, home).map((r) => r.name)).toEqual(['bad']);
});
it('nimmt im selben Raum den Fühler vor dem Thermostat', () => {
	const all = [E('climate.a', 'heat', '', { current_temperature: 24, current_humidity: 40 }), E('sensor.b', 50, 'humidity'), E('sensor.c', 21, 'temperature')];
	expect(findRooms({ all, entry: (id) => ({ entity_id: id, area_id: 'x' }) as any, areas: [] })[0]).toMatchObject({ humidity: 'sensor.b', temperature: 'sensor.c' });
});
it('rechnet Wasser in der Luft und Feuchte an der Wand', () => {
	expect(water(20, 50)).toBeCloseTo(8.6, 1);
	expect(water(5, 90)).toBeCloseTo(6.1, 1);
	// DIN 4108-2: 20 °C, 50 % und -5 °C draußen ergeben an der ungünstigsten Stelle 12,5 °C und damit gut 80 %
	expect(atWall(20, 50, -5, 0.7)).toBeCloseTo(80.6, 1);
	expect(atWall(20, 50, 28, 0.7)).toBe(50);
});
it('rät nur dann zum Lüften, wenn es hilft', () => {
	const say = (t: number, h: number, c: number, w: string, out: any, conf = {}) => rate(room, at(t, h, c, w), out, conf).say;
	expect(say(21, 50, 700, 'off', { temperature: 10, humidity: 80 })).toBe('good');
	expect(say(21, 50, 1200, 'off', { temperature: 10, humidity: 80 })).toBe('air');
	expect(say(21, 50, 1200, 'on', { temperature: 10, humidity: 80 })).toBe('open');
	expect(say(21, 66, 700, 'off', { temperature: 12, humidity: 80 })).toBe('dryer');
	expect(say(21, 66, 700, 'off', { temperature: 26, humidity: 80 })).toBe('wetter');
	expect(say(21, 66, 700, 'on', { temperature: 26, humidity: 80 })).toBe('wetter');
	expect(say(21, 66, 700, 'off', {})).toBe('damp');
	expect(say(21, 58, 700, 'off', { temperature: -8, humidity: 80 }, { walls: 'old' })).toBe('mould');
	expect(say(21, 30, 700, 'off', { temperature: 10, humidity: 50 })).toBe('dry');
	// Im Sommer darf das Fenster offen bleiben
	expect(say(21, 50, 700, 'on', { temperature: 8, humidity: 60 })).toBe('close');
	expect(say(23, 50, 700, 'on', { temperature: 22, humidity: 50 })).toBe('good');
	expect(rate(room, () => undefined, {}).say).toBe('none');
	expect(rate(room, at(21, 50, 2100), {}).level).toBe(2);
	expect(rate(room, at(21, 50, 1100), {}, { co2From: 1200 }).level).toBe(0);
});
it('rechnet Fahrenheit um und nimmt eigene Fühler vor dem Wetterdienst', () => {
	const f = (id: string | undefined) => (id === 't' ? E('sensor.t', 70, 'temperature', { unit_of_measurement: '°F' }) : at(0, 50)(id));
	expect(rate(room, f, { temperature: 0, humidity: 50 }, {}).wall).toBeCloseTo(atWall(21.1, 50, 0, 0.8), 0);
	const sky = E('weather.a', 'sunny', '', { temperature: 50, temperature_unit: '°F', humidity: 40 });
	const from = (id: string | undefined) => (id === 'weather.a' ? sky : id === 'sensor.o' ? E('sensor.o', 3, 'temperature', { unit_of_measurement: '°C' }) : undefined);
	expect(outdoorOf({}, from, 'weather.a')).toEqual({ temperature: 10, humidity: 40 });
	expect(outdoorOf({ outTemp: 'sensor.o' }, from, 'weather.a')).toEqual({ temperature: 3, humidity: 40 });
});
it('meldet schlechte Luft nur auf Wunsch, Erledigt gilt bis zum nächsten Tag', () => {
	const air = [rate(room, at(21, 50, 1500), {}), rate({ ...room, key: 'y' }, at(21, 50), {})];
	const seen = (c = {}, more = {}) => findHints({ all: [], entry: () => undefined, now: new Date(2026, 11, 27, 9), done: [], air, ...more }, c);
	expect(air.map(wantsAir)).toEqual([true, false]);
	expect(seen()).toEqual([]);
	const [first, ...rest] = seen({ air: true });
	expect([first.id, first.title, rest.length]).toEqual(['air:x', 'X: lüften', 0]);
	const done = [{ id: first.id, stamp: first.stamp, at: 1 }];
	expect(seen({ air: true }, { done })).toEqual([]);
	expect(seen({ air: true }, { done, now: new Date(2026, 11, 28, 9) }).length).toBe(1);
});
