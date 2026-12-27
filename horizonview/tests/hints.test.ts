import { expect, it, vi } from 'vitest';
import { findHints, works, type Done, type HintConfig, type Home } from '../src/lib/hints/find';
import { hintsOf } from '../src/cards/hints/logic';

vi.hoisted(() => {
	Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
});
const now = new Date(2026, 11, 25, 18, 0);
type Dev = [id: string, state: string | number, attributes?: Record<string, unknown>, minutes?: number, entry?: Record<string, unknown>];
const home = (list: Dev[], more: Partial<Home> = {}): Home => {
	const entries = new Map(list.map(([id, , , , entry]) => [id, { entity_id: id, ...entry }]));
	return {
		all: list.map(([entity_id, state, attributes = {}, minutes = 60]) => ({ entity_id, state: String(state), attributes: { friendly_name: entity_id.split('.')[1], ...attributes }, last_changed: new Date(now.getTime() - minutes * 60_000).toISOString() }) as any),
		entry: (id) => entries.get(id) as any,
		now,
		done: [],
		...more
	};
};
const titles = (h: Home, c?: HintConfig) => findHints(h, c).map((x) => x.title);
const window_ = { device_class: 'window' };

it('meldet Rauch sofort und ganz oben', () => {
	const h = home([['cover.tor', 'open', { device_class: 'garage' }], ['binary_sensor.rauch', 'on', { device_class: 'smoke' }, 0], ['binary_sensor.leck', 'off', { device_class: 'moisture' }], ['alarm_control_panel.haus', 'triggered', {}, 0]]);
	expect(findHints(h).map((x) => [x.title, x.level])).toEqual([['Rauch erkannt', 'bad'], ['Alarm ausgelöst', 'bad'], ['tor ist offen', 'warn']]);
	expect(titles(h, { show: false })).toEqual([]);
	expect(titles(h, { safety: false, gate: false })).toEqual([]);
});
it('meldet Tore und Türen erst nach der eingestellten Zeit', () => {
	const h = home([['cover.tor', 'open', { device_class: 'garage', supported_features: 3 }, 12, { device_id: 'a' }], ['binary_sensor.tor', 'on', { device_class: 'garage_door' }, 12, { device_id: 'a' }], ['cover.rollo', 'open', { device_class: 'shutter' }], ['binary_sensor.tuer', 'on', { device_class: 'door' }, 12]]);
	expect(titles(h)).toEqual(['tuer ist offen']);
	const [gate] = findHints(h, { gateMinutes: 10, door: false });
	expect(gate).toMatchObject({ title: 'tor ist offen', button: { call: [['cover.close_cover', {}, { entity_id: 'cover.tor' }]] } });
	expect(gate.button!.confirm).toBeTruthy();
	expect(findHints(h, { gateMinutes: 0 }).filter((x) => x.kind === 'gate').length).toBe(1);
	expect(findHints(home([['cover.tor', 'open', { device_class: 'gate', supported_features: 1 }]]))[0].button).toBeUndefined();
});
it('Schlösser nur auf Wunsch', () => {
	const h = home([['lock.haus', 'unlocked']]);
	expect(titles(h)).toEqual([]);
	expect(findHints(h, { lock: true })[0].button!.call![0][0]).toBe('lock.lock');
});
it('Heizung zählt nur, wenn sie wirklich heizt und das Fenster im selben Raum offen ist', () => {
	const heat = { hvac_action: 'heating', temperature: 21, current_temperature: 19 };
	const room = (attributes: object, state = 'heat', area = 'bad', minutes = 9): Dev[] => [['climate.bad', state, attributes as any, 60, { area_id: 'bad' }], ['binary_sensor.f', 'on', window_, minutes, { area_id: area }]];
	const [hint] = findHints(home(room(heat)));
	expect(hint).toMatchObject({ kind: 'heat', ids: ['binary_sensor.f', 'climate.bad'], button: { pause: ['climate.bad', 'heat'] } });
	expect(titles(home(room(heat, 'heat', 'flur')))).toEqual([]);
	expect(titles(home(room(heat, 'heat', 'bad', 2)))).toEqual([]);
	expect(titles(home(room({ temperature: 18, current_temperature: 26 })))).toEqual([]);
	expect(works({ state: 'cool', attributes: { temperature: 22, current_temperature: 26 } } as any)).toBe('cool');
	expect(works({ state: 'off', attributes: { hvac_action: 'heating' } } as any)).toBeUndefined();
});
it('erinnert an die pausierte Heizung, sobald das Fenster zu ist', () => {
	const done: Done[] = [{ id: 'pause:climate.bad', stamp: 'heat', at: 5 }];
	const list = (open: string): Dev[] => [['climate.bad', 'off', {}, 3, { area_id: 'bad' }], ['binary_sensor.f', open, window_, 9, { area_id: 'bad' }]];
	expect(titles(home(list('on'), { done }))).toEqual([]);
	expect(findHints(home(list('off'), { done }))[0].button!.call).toEqual([['climate.set_hvac_mode', { hvac_mode: 'heat' }, { entity_id: 'climate.bad' }]]);
	expect(titles(home(list('off')))).toEqual([]);
});
it('offene Fenster bei Regen', () => {
	const list: Dev[] = [['weather.a', 'sunny'], ['weather.b', 'pouring'], ['binary_sensor.f', 'on', window_], ['binary_sensor.g', 'on', window_]];
	expect(titles(home(list))).toEqual([]);
	expect(titles(home(list, { weather: 'weather.b' }))).toEqual(['Es regnet, 2 Fenster sind offen']);
});
it('fertige Geräte einmal, auch mit mehreren Sensoren', () => {
	const list: Dev[] = [['sensor.waschmaschine_betriebszustand', 'finished', {}, 10], ['sensor.waschmaschine_programm', 'finished', {}, 10], ['sensor.trockner_status', 'run'], ['sensor.dishwasher_state', 'end', {}, 3000], ['sensor.drucker', 'finished']];
	expect(titles(home(list))).toEqual(['Waschmaschine ist fertig']);
	expect(titles(home(list, { names: new Map([['sensor.waschmaschine_betriebszustand', 'Keller']]) }))).toEqual(['Keller ist fertig']);
});
it('Müll am Abend davor und am Morgen, einmal erledigt gilt für beides', () => {
	const at = (h: number, days: number, day = 25) => ({ ...home([]), now: new Date(2026, 11, day, h), pickups: [{ name: 'Papier', days }, { name: 'Bio', days: 5 }] });
	expect(titles(at(15, 1))).toEqual([]);
	expect(titles(at(15, 1), { wasteFrom: '12:00' })).toEqual(['Morgen: Papier']);
	const [evening] = findHints(at(18, 1));
	expect(titles(at(7, 0, 26))).toEqual(['Heute: Papier']);
	expect(titles({ ...at(7, 0, 26), done: [{ ...evening, at: 0 }] })).toEqual([]);
});
it('schwache Batterien ohne alles, was sich auflädt', () => {
	const B = { device_class: 'battery', unit_of_measurement: '%' };
	const list: Dev[] = [
		['sensor.fenster_batterie', 8, B, 60, { device_id: 'f' }], ['binary_sensor.fenster_schwach', 'on', { device_class: 'battery' }, 60, { device_id: 'f' }], ['sensor.melder', 12, B],
		['sensor.handy', 3, B, 60, { platform: 'mobile_app' }], ['sensor.speicher', 0, B, 60, { device_id: 's' }], ['sensor.speicher_leistung', 100, { device_class: 'power' }, 60, { device_id: 's' }],
		['sensor.robo', 5, B, 60, { device_id: 'r' }], ['vacuum.robo', 'docked', {}, 60, { device_id: 'r' }], ['sensor.weg', 'unavailable', B], ['sensor.voll', 80, B]
	];
	const [hint, ...rest] = findHints(home(list), { todo: 'todo.liste' });
	expect(rest).toEqual([]);
	expect(hint).toMatchObject({ title: '2 Batterien schwach', text: 'fenster 8\u00a0%, melder 12\u00a0%', ids: ['sensor.fenster_batterie', 'sensor.melder'] });
	expect(hint.button!.call!.length).toBe(2);
	expect(findHints(home(list))[0].button).toBeUndefined();
	expect(titles(home(list), { batteryBelow: 10 })).toEqual(['Batterie schwach']);
	expect(titles(home(list), { hide: ['sensor.melder', 'sensor.fenster_batterie', 'binary_sensor.fenster_schwach'] })).toEqual([]);
	// Sinkt der Wert weiter, bleibt es erledigt. Eine neue Batterie meldet sich.
	const done = [{ id: hint.id, stamp: hint.stamp, at: 0 }];
	expect(titles(home(list.map((d) => (d[0] === 'sensor.melder' ? ['sensor.melder', 9, B] : d) as Dev), { done }))).toEqual([]);
	expect(titles(home([...list, ['sensor.neu', 4, B]], { done }))).toEqual(['3 Batterien schwach']);
});
it('Störungen je Gerät einmal', () => {
	const P = { device_class: 'problem' };
	const list: Dev[] = [['vacuum.robo', 'error', { error: 'Rad blockiert' }, 0, { device_id: 'r' }], ['binary_sensor.robo', 'on', P, 60, { device_id: 'r' }], ['binary_sensor.kurz', 'on', P, 1], ['binary_sensor.platte', 'on', P]];
	expect(findHints(home(list)).map((h) => [h.title, h.text])).toEqual([['robo braucht Hilfe', 'Rad blockiert'], ['Störung', 'platte']]);
});
it('Updates nur für Admins und nur auf Wunsch', () => {
	const list: Dev[] = [['update.a', 'on', { latest_version: '2' }]];
	expect(titles(home(list, { admin: true }))).toEqual([]);
	expect(titles(home(list), { update: true })).toEqual([]);
	expect(titles(home(list, { admin: true }), { update: true })).toEqual(['Ein Update ist da']);
});
it('eigene Hinweise mit Bedingung, Dauer und Knopf', () => {
	const list: Dev[] = [['switch.herd', 'on', {}, 30], ['sensor.co2', 1500, {}, 0]];
	const c: HintConfig = { own: [{ entity: 'switch.herd', minutes: 20, text: 'Herd noch an', urgent: true, button: 'Aus', action: { type: 'toggle' } }, { entity: 'sensor.co2', above: 1200 }, { entity: 'switch.weg' }, {}] };
	const [herd, co2, ...rest] = findHints(home(list), c);
	expect(rest).toEqual([]);
	expect(herd).toMatchObject({ title: 'Herd noch an', level: 'bad', button: { label: 'Aus', action: { type: 'toggle' } } });
	expect([co2.title, co2.button]).toEqual(['co2', undefined]);
	expect(titles(home([['switch.herd', 'on', {}, 5]]), c)).toEqual([]);
	expect(titles(home([['switch.herd', 'off', {}, 50]]), c)).toEqual([]);
});
it('Erledigtes kommt erst beim nächsten Vorfall wieder', () => {
	const open = (minutes: number): Dev[] => [['binary_sensor.tuer', 'on', { device_class: 'door' }, minutes]];
	const [h] = findHints(home(open(60)));
	const done = [{ id: h.id, stamp: h.stamp, at: 0 }];
	expect(titles(home(open(60), { done }))).toEqual([]);
	expect(titles(home(open(30), { done }))).toEqual(['tuer ist offen']);
});
it('Karte zeigt nur gewählte Arten, versteckte Geräte fehlen', () => {
	const list = findHints(home([['binary_sensor.t', 'on', { device_class: 'door' }], ['binary_sensor.r', 'on', { device_class: 'smoke' }], ['binary_sensor.x', 'on', { device_class: 'smoke' }, 60, { hidden_by: 'user' }]]));
	expect(hintsOf(list, { only: ['door'] }).length).toBe(1);
	expect(hintsOf(list, {}).length).toBe(2);
});
