import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OutsideWeather } from '../server/outside';
import { applyLook, needsOutside } from '../src/cards/weather/parts';
import { readValues } from '../src/cards/weather/values';
import { findHints } from '../src/lib/hints/find';
import { airLevel, calm, current, isGermany, pollenLevel, pollenList, readAir, readUv, readWarnings, rough, uvLevel, warnIcon, type Warning } from '../src/lib/outside/outside';
import { when } from '../src/lib/outside/when';
import { Api } from './api';

vi.hoisted(() => {
	Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
});
const feature = (more = {}) => ({ properties: { EVENT: 'SCHWERE STURMBÖEN', SEVERITY: 'Moderate', DESCRIPTION: 'Es  weht. \nSehr.', INSTRUCTION: 'Drin bleiben', ONSET: '2026-12-26T10:00:00Z', EXPIRES: '2026-12-26T20:00:00Z', MSGTYPE: 'Update', ...more } });
const hours = (day: string, n = 24) => Array.from({ length: n }, (_, i) => `${day}T${String(i).padStart(2, '0')}:00`);

it('rundet den Standort auf wenige Kilometer', () => {
	expect([rough(52.51234), rough(13.40567), rough(-0.01), rough(7.99)]).toEqual(['52.50', '13.40', '0.00', '8.00'].map((x, i) => (i === 2 ? expect.stringMatching(/^-?0\.00$/) : x)));
	for (const n of [47.123456, 11.98765]) expect(Math.abs(Number(rough(n)) - n)).toBeLessThanOrEqual(0.025001);
	expect([isGermany(52, 13), isGermany(48.2, 16.4), isGermany(47.3, 8.5, 'CH'), isGermany(47.3, 8.5, 'DE')]).toEqual([true, false, false, true]);
});
it('teilt Pollen, Luft und UV in die amtlichen Stufen ein', () => {
	expect([0, 0.4, 0.6, 10, 11, 69, 70, 299, 300].map((n) => pollenLevel('birch', n))).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4]);
	expect([5, 6, 10, 11, 40].map((n) => pollenLevel('ragweed', n))).toEqual([1, 2, 2, 3, 4]);
	expect([0, 19.9, 20, 59, 99, 100, 400].map(airLevel)).toEqual([0, 0, 1, 2, 4, 5, 5]);
	expect([2.4, 2.5, 6, 8, 11].map(uvLevel)).toEqual([0, 1, 2, 3, 4]);
});
it('bildet Tagesmittel und lässt weg, was fehlt', () => {
	const time = [...hours('2026-04-01'), ...hours('2026-04-02')];
	const data = { current: { european_aqi: 33, pm10: 13, pm2_5: null }, hourly: { time, birch_pollen: [...Array(12).fill(0), ...Array(12).fill(100), ...Array(24).fill(20)], grass_pollen: time.map(() => null), alder_pollen: time.map((_, i) => (i < 24 ? 3 : null)) } };
	expect(readAir(data)).toEqual({ air: { aqi: 33, pm10: 13 }, pollen: { birch: [50, 20], alder: [3] } });
	expect(readAir({})).toEqual({});
	expect([readUv({ daily: { uv_index_max: [1, 2, null] } }), readUv({ daily: { uv_index_max: [null] } }), readUv({})]).toEqual([[1, 2], undefined, undefined]);
	expect(pollenList({ pollen: { alder: [3], birch: [100] } }).map((p) => [p.name, p.level])).toEqual([['Birke', 3], ['Erle', 1]]);
	expect(pollenList({ pollen: { alder: [3], birch: [100] } }, ['alder']).length).toBe(1);
});
it('liest amtliche Warnungen, jede nur einmal', () => {
	const list = readWarnings({ features: [feature(), feature({ SEVERITY: 'Severe' }), feature({ EVENT: 'FROST', SEVERITY: 'Minor', EXPIRES: null }), feature({ EVENT: 'NEBEL', MSGTYPE: 'Cancel' })] });
	expect(list.map((w) => [w.event, w.level])).toEqual([['Schwere Sturmböen', 3], ['Frost', 1]]);
	expect(list[0].text).toBe('Es  weht.\nSehr.');
	expect(calm('STARKES GEWITTER und UV-INDEX')).toBe('Starkes Gewitter und UV-Index');
	// Eine Fehlerseite ist keine Entwarnung
	expect(() => readWarnings({})).toThrow();
	expect(current(list, Date.parse('2026-12-26T21:00:00Z')).map((w) => w.event)).toEqual(['Frost']);
	expect([warnIcon('Schweres Gewitter mit Starkregen'), warnIcon('Tauwetter'), warnIcon('Sonstiges')]).toEqual(['mdi:weather-lightning', 'mdi:water-alert', 'mdi:alert-outline']);
});
it('sagt, wie lange eine Warnung gilt', () => {
	const now = new Date(2026, 11, 26, 12, 0);
	const at = (day: number, h: number) => new Date(2026, 11, day, h).getTime();
	expect([when({ from: at(26, 8), to: at(26, 18) }, now), when({ from: at(27, 8), to: at(27, 18) }, now), when({ from: at(26, 15) }, now), when({}, now)]).toEqual(['Bis 18:00', 'Morgen, 08:00 bis Morgen, 18:00', 'Ab 15:00', 'Gilt jetzt']);
});
it('fragt nur, wenn die Karte etwas davon zeigt', () => {
	expect([{}, { values: ['wind'] }, { values: ['wind', 'aqi'] }, { values: ['aqi'], details: false }, { blocks: ['pollen'] }, { blocks: [] }].map(needsOutside)).toEqual([false, false, true, false, true, false]);
	const c: any = { blocks: ['pollen'] };
	applyLook(c, 'horizon');
	expect(needsOutside(c)).toBe(false);
	c.free.parts.push({ kind: 'value', x: 1, y: 1, size: 12, key: 'birch' });
	expect(needsOutside(c)).toBe(true);
	applyLook(c, 'air');
	expect(needsOutside(c)).toBe(true);
});
it('liefert die Werte für die Wetterkarte mit ihrer Stufe', () => {
	const out = { air: { aqi: 45, pm25: 12.4 }, pollen: { birch: [84], grass: [0] }, uv: [6.4] };
	const read = (keys: string[], o?: any) => readValues(keys, {}, undefined, {}, false, o).map((v) => [v.key, v.value, v.level]);
	expect(read(['pollen', 'birch', 'grass', 'ragweed', 'aqi', 'pm25', 'uvmax', 'warning'], out)).toEqual([['pollen', 'Birke stark', 3], ['birch', 'stark', 3], ['grass', 'keine', 0], ['aqi', 'Mäßig', 2], ['pm25', 12.4, undefined], ['uvmax', 6.4, 2]]);
	expect(read(['pollen', 'aqi', 'warning'])).toEqual([]);
});
it('meldet Unwetter nur auf Wunsch und ab der gewählten Stufe', () => {
	const now = new Date(2026, 11, 26, 12, 0);
	const w = (event: string, level: Warning['level']): Warning => ({ event, level, text: '', advice: '', from: now.getTime() - 1, to: now.getTime() + 3_600_000 });
	const home: any = { all: [], entry: () => undefined, now, done: [], warnings: [w('Frost', 1), w('Sturmböen', 2), w('Orkanböen', 4)] };
	const seen = (c: object, h = home) => findHints(h, c).map((x) => [x.title, x.level]);
	expect(seen({})).toEqual([]);
	expect(seen({ storm: true })).toEqual([['Warnung: Orkanböen', 'bad'], ['Warnung: Sturmböen', 'warn']]);
	expect(seen({ storm: true, stormFrom: '1' }).length).toBe(3);
	expect(seen({ storm: true, stormFrom: '3' }).length).toBe(1);
	const [first] = findHints(home, { storm: true });
	// Verlängert der Wetterdienst nur, bleibt die Warnung erledigt
	expect(seen({ storm: true, stormFrom: '3' }, { ...home, done: [{ id: first.id, stamp: first.stamp, at: 1 }], warnings: [{ ...w('Orkanböen', 4), to: now.getTime() + 9_000_000 }] })).toEqual([]);
});

describe('Abruf', () => {
	let urls: string[];
	let broken: string;
	const home = vi.fn(async () => ({ latitude: 52.5187, longitude: 13.4032, country: 'DE' as string | undefined }));
	beforeEach(() => {
		urls = [];
		broken = '';
		home.mockClear();
		vi.useFakeTimers({ now: Date.parse('2026-12-26T12:00:00Z'), toFake: ['Date'] });
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.stubGlobal('fetch', async (url: URL) => {
			urls.push(String(url));
			if (broken && String(url).includes(broken)) return new Response('kaputt', { status: 500 });
			return Response.json(String(url).includes('dwd') ? { features: [feature()] } : String(url).includes('air') ? { current: { european_aqi: 20 }, hourly: { time: [] } } : { daily: { uv_index_max: [1] } });
		});
	});
	afterEach(() => (vi.unstubAllGlobals(), vi.useRealTimers(), vi.restoreAllMocks()));
	const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);

	it('schickt nur den gerundeten Standort und fragt nicht öfter als nötig', async () => {
		const o = new OutsideWeather();
		const [a, b] = await Promise.all([o.get(home), o.get(home)]);
		expect(a).toMatchObject({ air: { aqi: 20 }, uv: [1], germany: true, warnings: [{ level: 2 }] });
		expect(b).toEqual(a);
		expect(urls.length).toBe(3);
		for (const url of urls) expect(decodeURIComponent(url)).not.toMatch(/52\.51|13\.403/);
		expect(urls.filter((u) => u.includes('latitude=52.50&longitude=13.40')).length).toBe(2);
		expect(decodeURIComponent(urls.find((u) => u.includes('dwd'))!)).toContain('POINT(52.50+13.40)');
		await o.get(home);
		expect(urls.length).toBe(3);
		later(11);
		await o.get(home);
		expect(urls.length).toBe(4);
		later(60);
		await o.get(home);
		expect(urls.length).toBe(6);
	});
	it('behält bei einer Störung den letzten Stand, aber keine alte Entwarnung', async () => {
		const o = new OutsideWeather();
		await o.get(home);
		broken = 'dwd';
		later(11);
		expect((await o.get(home)).warnings?.length).toBe(1);
		await o.get(home);
		expect(urls.length).toBe(4);
		later(55);
		const late = await o.get(home);
		expect([late.warnings, late.air?.aqi]).toEqual([undefined, 20]);
		// Fehler nennen keinen Standort
		expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toMatch(/52\.|13\./);
	});
	it('außerhalb Deutschlands bleibt der Deutsche Wetterdienst ungefragt', async () => {
		home.mockResolvedValueOnce({ latitude: 48.2, longitude: 16.37, country: 'AT' });
		const o = await new OutsideWeather().get(home);
		expect([o.germany, 'warnings' in o, urls.some((u) => u.includes('dwd'))]).toEqual([false, false, false]);
	});
});
it('abgeschaltet fragt der Server niemanden', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'hv-'));
	const api = await Api.start(dir, 'http://127.0.0.1:1');
	try {
		// Home Assistant ist hier nicht erreichbar: Eingeschaltet scheitert es am Standort, abgeschaltet kommt es nicht so weit
		expect((await api.call('outside', 'GET')).status).toBe(502);
		await api.call('settings', 'PUT', { outside: false });
		const res = await api.call('outside', 'GET');
		expect([res.status, await res.json()]).toEqual([200, { off: true }]);
	} finally {
		api.stop();
		await rm(dir, { recursive: true });
	}
});
