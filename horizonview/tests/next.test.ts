import { mkdtempSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { HassEntity } from 'home-assistant-js-websocket';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { autoRooms, floorOf, movePart, plan, readRoom, sizePart, VIEW } from '../src/cards/house/logic';
import { findJobs } from '../src/cards/maintenance/logic';
import { joins, leaderOf, together } from '../src/cards/multiroom/logic';
import { findNetwork, levelOf, reaches } from '../src/cards/network/logic';
import { findRunning } from '../src/cards/now/logic';
import { findPrinters, printState } from '../src/cards/printer/logic';
import { CORNERS, dwdShots, latest, nearest, nextToLoad, rainviewerShots, sourceFor } from '../src/cards/radar/logic';
import { buildFlow, buildScene, capture, checkFlow, checkScene, IDEAS, readFlow, readScene } from '../src/lib/flows';
import { activeOnes, openOnes } from '../src/lib/head';
import { applyDesign, cleanLook, designFile, DESIGNS, isDesign, leavesOut, readDesign } from '../src/lib/layout/designs';
import { card, column, dashboard, row, view } from '../src/lib/layout/tree';
import { dress, situationOf } from '../src/lib/particles/live';
import { guarded } from '../src/lib/safe';
import { isTime } from '../src/lib/when';
import { Api } from './api';

vi.hoisted(() => {
	const g = globalThis as any;
	Object.defineProperty(g, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
	g.matchMedia = () => ({ matches: false, addEventListener() {} });
	g.location ??= { search: '', pathname: '/', origin: 'http://x', hash: '' };
});

const E = (entity_id: string, state: string | number, attributes: Record<string, unknown> = {}) => ({ entity_id, state: String(state), attributes, last_changed: '2026-12-01T10:00:00Z', last_updated: '2026-12-01T10:00:00Z' }) as unknown as HassEntity;
const none = () => undefined;
const at = (text: string) => new Date(text);

describe('Zeit und Personen', () => {
	it('Tageszeiten, auch über Mitternacht', () => {
		expect(isTime({ parts: ['morning'] }, { now: at('2026-12-21T06:00') })).toBe(true);
		expect(isTime({ parts: ['morning'] }, { now: at('2026-12-21T12:00') })).toBe(false);
		expect(isTime({ parts: ['night'] }, { now: at('2026-12-21T01:00') })).toBe(true);
	});
	it('Freitagnacht reicht in den Samstag', () => {
		const w = { from: '22:00', to: '03:00', days: ['fri'] };
		expect(isTime(w, { now: at('2026-12-26T01:00') })).toBe(true);
		expect(isTime(w, { now: at('2026-12-27T01:00') })).toBe(false);
	});
	it('Anwesenheit und Benutzer', () => {
		const now = at('2026-12-21T06:00');
		expect(isTime({ who: 'away' }, { now, persons: ['home', 'not_home'] })).toBe(false);
		expect(isTime({ who: 'away' }, { now, persons: ['Arbeit'] })).toBe(true);
		expect(isTime({ users: ['1'] }, { now, user: '2' })).toBe(false);
	});
});

describe('Designs', () => {
	const look = { mode: 'light', accent: '#112233', scale: 80, wall: { from: '#000000', to: '#111111', image: 'hv/media/a.jpg' }, card: { color: '#ffffff', alpha: 500, css: 'x{}', image: 'hv/media/b.jpg' } } as any;
	it('Datei hin und zurück ohne Bilder, CSS und Geräteangaben', () => {
		const back = readDesign(designFile('Meins', look, [{ name: 'A', style: { color: '#abcdef', css: 'body{}' } }]));
		expect(back).toEqual({ name: 'Meins', look: { mode: 'light', accent: '#112233', wall: { from: '#000000', to: '#111111' }, card: { color: '#ffffff', alpha: 100 } }, templates: [{ name: 'A', style: { color: '#abcdef' } }] });
		expect(leavesOut(look)).toBe(true);
	});
	it('fremde Dateien und unerlaubte Werte', () => {
		expect(() => readDesign('{')).toThrow();
		expect(() => readDesign('{"type":"anderes"}')).toThrow();
		expect(cleanLook({ accent: 'red;} body{', font: 'constructor', mode: 'x' } as any)).toEqual({});
	});
	it('jedes fertige Design übersteht die Prüfung und wird erkannt', () => {
		for (const d of DESIGNS) {
			const dash = dashboard('a', 'A', [view('S', '', [row([column([card('text', {})])])])]);
			dash.views[0].rows[0].columns[0].cards[0].style = { color: '#123456' };
			dash.look.scale = 80;
			applyDesign(dash, d.look);
			expect(cleanLook(dash.look), d.name).toMatchObject(d.look);
			expect(isDesign(dash.look, d)).toBe(true);
			expect(dash.look.scale).toBe(80);
			expect(dash.views[0].rows[0].columns[0].cards[0].style).toBeTruthy();
			applyDesign(dash, d.look, true);
			expect(dash.views[0].rows[0].columns[0].cards[0].style).toBeUndefined();
		}
	});
});

describe('Szenen und Abläufe', () => {
	it('Szene wird geprüft, gebaut und wieder gelesen', () => {
		const checked = checkScene({ name: ' Kino ', entities: { 'light.a': { state: 'on', brightness: 40 } } });
		if ('error' in checked) throw new Error(checked.error);
		expect(readScene(buildScene(checked.scene))).toMatchObject({ name: 'Kino', entities: { 'light.a': { state: 'on', brightness: 40 } } });
		expect('error' in checkScene({ name: 'X', entities: { 'lock.a': { state: 'unlocked' } } })).toBe(true);
		expect(capture(E('light.a', 'unavailable'))).toBeUndefined();
	});
	it('Ablauf hin und zurück, Änderung von Hand fällt auf', () => {
		const checked = checkFlow({ name: 'Nacht', starts: [{ type: 'time', at: '23:00' }], steps: [{ type: 'device', to: 'off', entities: ['light.a'] }] });
		if ('error' in checked) throw new Error(checked.error);
		const made = JSON.parse(JSON.stringify(buildFlow(checked.flow)));
		expect(readFlow(made)?.edited).toBe(false);
		made.actions = [];
		expect(readFlow(made)?.edited).toBe(true);
	});
	it('Vorlagen im Text und unpassende Geräte werden abgelehnt', () => {
		expect('error' in checkFlow({ name: 'A', steps: [{ type: 'notify', text: '{{ states }}' }] })).toBe(true);
		expect('error' in checkFlow({ name: 'A', steps: [{ type: 'device', to: 'on', entities: ['lock.a'] }] })).toBe(true);
	});
	it('jeder Vorschlag ist gültig, ohne Geräte gibt es keinen', () => {
		const full = { lights: ['light.a', 'light.b'], shutters: ['cover.a'], media: ['media_player.a'], climates: ['climate.a'], locks: ['lock.a'] };
		for (const idea of IDEAS) {
			const made = idea.make(full)!;
			expect('error' in ('scene' in made ? checkScene({ ...made.scene, name: 'X' }) : checkFlow({ ...made.flow, name: 'X' })), idea.id).toBe(false);
		}
		expect(IDEAS.filter((i) => i.make({ lights: [], shutters: [], media: [], climates: [], locks: [] })).map((i) => i.id)).toEqual([]);
	});
});

describe('Kopfzeile und Lichtpunkte', () => {
	it('offene und eingeschaltete Geräte', () => {
		const all = [E('binary_sensor.f', 'on', { device_class: 'window' }), E('cover.r', 'open', { device_class: 'shutter' }), E('cover.g', 'open', { device_class: 'garage' }), E('light.a', 'on'), E('light.gruppe', 'on', { entity_id: ['light.a'] })];
		expect(openOnes(all, none)).toEqual(['binary_sensor.f', 'cover.g']);
		expect(activeOnes(all, none)).toEqual(['light.a']);
	});
	it('Lage nach gewählter Reihenfolge', () => {
		const home = { all: [E('weather.a', 'rainy'), E('media_player.a', 'playing', { media_artist: 'B' })], now: at('2026-06-01T12:00') };
		expect(situationOf(home)).toBe('rain');
		expect(situationOf(home, { order: ['music', 'rain'] })).toBe('music');
		expect(situationOf({ all: [], now: at('2026-12-24T12:00') })).toBe('christmas');
		expect(situationOf({ all: [], now: at('2026-06-01T12:00') })).toBeUndefined();
	});
	it('eigenes Bild geht vor, ohne Lage bleibt das Motiv', () => {
		expect(dress({} as any, undefined, 'rain')).toMatchObject({ one: { motif: { motif: 'rain' } } });
		expect(dress({} as any, { own: [{ when: 'rain', text: 'Nass' }], tint: false }, 'rain').one).toEqual({ text: { text: 'Nass' } });
		expect(dress({} as any, undefined, undefined).show).toBe('motif');
	});
	it('Schlösser und Tore sind geschützt', () => {
		expect([guarded(E('lock.a', 'locked'), 'lock.a'), guarded(E('cover.g', 'open', { device_class: 'garage' }), 'cover.g'), guarded(E('cover.r', 'open'), 'cover.r')]).toEqual([true, true, false]);
	});
});

describe('Hausansicht', () => {
	const areas = [{ area_id: 'wz', name: 'Wohnzimmer' }, { area_id: 'sz', name: 'Schlafzimmer' }, { area_id: 'g', name: 'Garage' }] as any;
	const registry = new Map([['light.a', 'wz'], ['cover.a', 'wz'], ['light.b', 'sz'], ['light.c', 'g']].map(([entity_id, area_id]) => [entity_id, { entity_id, area_id }])) as any;
	it('verteilt Räume auf Stockwerke und lässt Garage weg', () => {
		expect(autoRooms(areas, registry)).toEqual([{ area: 'wz', floor: 'down' }, { area: 'sz', floor: 'up' }]);
		expect(floorOf('Dachboden')).toBe('roof');
	});
	it('Fenster leuchtet wie die hellste Lampe, Rollo halb zu', () => {
		const all: Record<string, HassEntity> = { 'light.a': E('light.a', 'on', { brightness: 128 }), 'cover.a': E('cover.a', 'open', { current_position: 50 }) };
		expect(readRoom({ area: 'wz' }, areas, registry, (id) => all[id], () => '#fff')).toMatchObject({ on: true, shut: 0.5, color: '#fff' });
	});
	it('alle Fenster liegen im Bild', () => {
		const p = plan(['down', 'down', 'down', 'up', 'up', 'roof'], true, true);
		for (const c of p.cells) expect(c.x >= 0 && c.x + c.w <= VIEW.w && c.y >= 0 && c.y + c.h <= VIEW.ground).toBe(true);
	});
});

describe('Neue Karten', () => {
	it('findet Drucker und ihren Zustand', () => {
		const [p] = findPrinters(['sensor.x1_print_status', 'sensor.x1_print_progress', 'button.x1_pause', 'sensor.anders_progress']);
		expect(p).toMatchObject({ status: 'sensor.x1_print_status', progress: 'sensor.x1_print_progress', pause: 'button.x1_pause' });
		expect([printState(E('sensor.a', 'running')), printState(E('sensor.a', 'unavailable'))]).toEqual(['print', 'gone']);
	});
	it('„Gerade wichtig“ zeigt nur, was läuft', () => {
		const list = findRunning({ all: [E('lawn_mower.a', 'mowing'), E('lawn_mower.b', 'docked'), E('media_player.a', 'playing', { media_title: 'Lied' })], entry: none, now: Date.now() });
		expect(list.map((x) => x.open).sort()).toEqual(['lawn_mower.a', 'media_player.a']);
	});
	it('Wartung: fällig zuerst, Handys nie', () => {
		const pct = { unit_of_measurement: '%' };
		const all = [E('sensor.melder_batterie', 9, { ...pct, device_class: 'battery', friendly_name: 'Melder Batterie' }), E('sensor.handy_akku', 5, { ...pct, device_class: 'battery' }), E('sensor.robo_filter_left', 8, pct), E('sensor.robo_main_brush_left', 80, pct), E('update.a', 'on', { title: 'App', latest_version: '2' }), E('update.b', 'off')];
		const entry = (id: string) => (id === 'sensor.handy_akku' ? { entity_id: id, platform: 'mobile_app' } : undefined) as any;
		expect(findJobs({ all, entry }).map((j) => [j.kind, j.name])).toEqual([['battery', 'Melder'], ['wear', expect.any(String)], ['update', 'App']]);
		expect(findJobs({ all, entry }, { all: true }).filter((j) => !j.due).length).toBe(1);
	});
	it('Netzwerk findet Auslastung und Erreichbarkeit', () => {
		const found = findNetwork([E('sensor.nas_cpu_usage', 20, { unit_of_measurement: '%' }), E('sensor.luftfeuchte', 50, { unit_of_measurement: '%' }), E('binary_sensor.nas', 'on', { device_class: 'connectivity' })]);
		expect(found).toEqual({ load: [{ entity: 'sensor.nas_cpu_usage' }], reach: ['binary_sensor.nas'] });
		expect([levelOf(50), levelOf(80), levelOf(95), levelOf(undefined)]).toEqual(['', 'warn', 'bad', '']);
		expect([reaches(E('device_tracker.a', 'not_home')), reaches(E('binary_sensor.a', 'on')), reaches(undefined)]).toEqual([false, true, undefined]);
	});
	it('Musik: Anführer der Gruppe, nur gleiche Systeme, gemeinsam lauter', () => {
		const f = { supported_features: 524288 };
		const [a, b, c] = [E('media_player.a', 'idle', f), E('media_player.b', 'playing', { ...f, group_members: ['media_player.b'] }), E('media_player.c', 'playing')];
		expect(leaderOf([a, b, c])).toBe(b);
		expect(leaderOf([a, b, c], 'media_player.a')).toBe(a);
		expect([joins(a, b, () => 'sonos'), joins(a, b, (id) => id), joins(b, c, () => 'sonos')]).toEqual([true, false, false]);
		expect(together([{ id: 'a', level: 0.2 }, { id: 'b', level: 0.4 }], 0.6)).toEqual([{ id: 'a', level: 0.3 }, { id: 'b', level: 0.6 }]);
	});
	it('Radar: Quelle nach Ort, Zeiten auf der Viertelstunde', () => {
		expect([sourceFor(52.5, 13.4), sourceFor(40.7, -74)]).toEqual(['dwd', 'rainviewer']);
		const shots = dwdShots(Date.parse('2026-12-25T16:43:00Z'), 90);
		expect(new Date(shots[latest(shots)].time).toISOString()).toBe('2026-12-25T16:30:00.000Z');
		expect(shots.every((s, i) => !i || s.time > shots[i - 1].time)).toBe(true);
		expect(shots.filter((s) => s.ahead).length).toBe(6);
		expect(dwdShots(Date.now(), 0).some((s) => s.ahead)).toBe(false);
		expect(CORNERS[0][0]).toBeCloseTo(5.39, 1);
		expect(CORNERS[0][1]).toBeCloseTo(54.9, 0);
	});
	it('Radar lädt erst nur das gezeigte Bild und nimmt keine fremden Adressen', () => {
		const shots = dwdShots(Date.now());
		expect(nextToLoad(shots, 2, () => false, false)).toBe(shots[2]);
		expect(nextToLoad(shots, 2, (x) => x === shots[2], false)).toBeUndefined();
		expect(nextToLoad(shots, 2, (x) => x === shots[2], true)).toBe(shots[3]);
		expect(nearest(shots, shots[3].time + 60_000)).toBe(3);
		const past = [{ time: 1, path: '/v2/radar/ab12' }, { time: 2, path: '/../x?y' }];
		expect(rainviewerShots({ host: 'https://tilecache.rainviewer.com', radar: { past } }).length).toBe(1);
		expect(rainviewerShots({ host: 'https://boese.example', radar: { past } })).toEqual([]);
	});
});

describe('Hausansicht: eigenes Bild', () => {
	it('Teile bleiben ganz auf dem Bild', () => {
		expect(movePart({ kind: 'window', w: 20, h: 10 }, 95, -5)).toEqual({ x: 80, y: 0 });
		expect(movePart({ kind: 'icon' }, 120, 120)).toEqual({ x: 96, y: 95 });
		expect(sizePart({ kind: 'gate', x: 70, y: 50 }, 80, 0)).toEqual({ w: 30, h: 2 });
	});
});

describe('Server: Szenen und Abläufe', () => {
	let hass: Server;
	let api: Api;
	const calls: [string, string, any][] = [];
	beforeAll(async () => {
		hass = createServer(async (req, res) => {
			let text = '';
			for await (const part of req) text += part;
			calls.push([req.method!, req.url!, text ? JSON.parse(text) : undefined]);
			res.setHeader('content-type', 'application/json');
			res.end(JSON.stringify(req.url === '/api/states/cover.tor' ? { attributes: { device_class: 'garage' } } : { result: 'ok' }));
		});
		await new Promise<void>((r) => hass.listen(0, '127.0.0.1', r));
		api = await Api.start(mkdtempSync(join(tmpdir(), 'hv-')), `http://127.0.0.1:${(hass.address() as any).port}`);
	});
	afterAll(() => (hass.close(), api.stop()));
	const flow = { name: 'Nacht', steps: [{ type: 'device', to: 'off', entities: ['light.a'] }] };
	it('legt unter eigener Kennung an und löscht nur Eigenes', async () => {
		const made = await api.call('flows', 'PUT', { flow });
		expect(made.status).toBe(200);
		const { id } = await made.json();
		expect(calls.at(-1)).toEqual(['POST', `/api/config/automation/config/${id}`, expect.objectContaining({ alias: 'Nacht' })]);
		expect((await api.call('flows/1700000000000', 'DELETE')).status).toBe(400);
		expect((await api.call(`flows/${id}`, 'DELETE')).status).toBe(200);
	});
	it('nur Admins, und kein Tor geht auf', async () => {
		api.admin = false;
		expect((await api.call('scenes', 'PUT', { scene: { name: 'A', entities: { 'light.a': { state: 'on' } } } })).status).toBe(403);
		api.admin = true;
		const before = calls.length;
		expect((await api.call('scenes', 'PUT', { scene: { name: 'A', entities: { 'cover.tor': { state: 'open' } } } })).status).toBe(400);
		expect(calls.slice(before).every(([method]) => method === 'GET')).toBe(true);
	});
});
