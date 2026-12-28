import { mkdtempSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Api } from './api';
import { cheapestParts, isPriceUnit } from '../src/cards/price/logic';
import { checkCharge, commandOf, fresh, held, HOUR, lookOf, statusOf, step, windows, type ChargePlan, type Look, type Saved } from '../src/lib/charge/charge';

const box = { id: 'sensor_box', control: { kind: 'press', start: 'button.an', stop: 'button.aus' }, status: 'sensor.box' };
const plan = (part: object): ChargePlan => {
	const checked = checkCharge({ ...box, ...part });
	if ('error' in checked) throw new Error(checked.error);
	return checked.plan;
};
const day = (d: number, h: number, m = 0) => new Date(2026, 5, d, h, m).getTime();
/** Preise je Stunde ab Mitternacht am 1. Juni */
const prices = (list: number[]) => list.map((price, h) => ({ start: day(1, h), end: day(1, h + 1), price }));
/** Lässt den Plan laufen. Die Wallbox gehorcht, solange `obeys` nichts anderes sagt. */
function run(saved: Saved, from: number, to: number, look: Partial<Look> & { price?: number }, o: { obeys?: boolean; priceAt?: (t: number) => number; charging?: boolean } = {}) {
	let charging = o.charging ?? false;
	const log: [string, string][] = [];
	const spans: [number, number][] = [];
	let last;
	for (let t = from; t < to; t += 60_000) {
		const slots = look.slots ?? [];
		const now: Look = { phase: charging ? 'charge' : 'wait', slots, price: o.priceAt?.(t) ?? slots.find((s) => s.start <= t && t < s.end)?.price, ...(look.phase ? { phase: look.phase } : {}) };
		last = step(saved, now, t);
		saved = last.saved;
		if (last.send) {
			log.push([last.send, new Date(t).toTimeString().slice(0, 5)]);
			if (o.obeys !== false) charging = last.send === 'start';
		}
		if (charging) spans.length && spans.at(-1)![1] === t ? (spans.at(-1)![1] = t + 60_000) : spans.push([t, t + 60_000]);
	}
	return { saved, log, last: last!, hours: spans.reduce((sum, [a, b]) => sum + b - a, 0) / HOUR };
}

describe('Günstig laden: Prüfen', () => {
	it('lässt nur Bekanntes durch', () => {
		expect(checkCharge({ ...box, kind: 'price', source: 'sensor', entity: 'sensor.preis', below: '19.999', fremd: 1 })).toEqual({ plan: { ...box, kind: 'price', source: 'sensor', entity: 'sensor.preis', below: 20 } });
		const wrong = (x: object) => checkCharge({ ...box, kind: 'price', source: 'tibber', below: 20, ...x });
		for (const x of [{ id: '../x' }, { control: { kind: 'press', start: 'lock.tuer', stop: 'button.b' } }, { control: { kind: 'switch', entity: 'cover.tor' } }, { control: { kind: 'shell' } }, { below: '' }, { below: 9999 }, { source: 'sensor' }, { kind: 'time', from: '25:00', to: '06:00' }, { kind: 'time', from: '06:00', to: '06:00' }, { kind: 'cheap', hours: 0, until: '07:00' }, { kind: 'cheap', hours: 3 }]) expect(wrong(x), JSON.stringify(x)).toHaveProperty('error');
	});
	it('kennt den Befehl jeder Bauart', () => {
		expect(commandOf({ kind: 'press', start: 'button.a', stop: 'script.b' }, 'stop')).toEqual(['script.turn_on', { entity_id: 'script.b' }]);
		expect(commandOf({ kind: 'switch', entity: 'switch.pause', flip: true }, 'start')).toEqual(['switch.turn_off', { entity_id: 'switch.pause' }]);
		expect(commandOf({ kind: 'select', entity: 'select.modus', on: 'now', off: 'pv' }, 'stop')).toEqual(['select.select_option', { entity_id: 'select.modus', option: 'pv' }]);
		expect(commandOf({ kind: 'easee', device: 'abcdef123456' }, 'start')).toEqual(['easee.action_command', { device_id: 'abcdef123456', action_command: 'resume' }]);
	});
	it('erkennt Preise an der Einheit', () => {
		expect(['EUR/kWh', '€/kWh', 'ct/kWh', 'EUR/MWh', 'SEK/kWh'].every(isPriceUnit)).toBe(true);
		expect(['EUR', 'kWh', 'W', undefined].some(isPriceUnit)).toBe(false);
	});
});

describe('Günstig laden: Preisgrenze', () => {
	const p = plan({ kind: 'price', source: 'tibber', below: 20 });
	const slots = prices([30, 30, 18, 20, 25, 19, 40]);
	it('startet und stoppt an der Grenze', () => {
		const r = run(fresh(p, true), day(1, 0), day(1, 7), { slots });
		expect(r.log).toEqual([['start', '02:00'], ['stop', '04:00'], ['start', '05:00'], ['stop', '06:00']]);
	});
	it('startet auch, wenn das Auto erst später kommt', () => {
		const free = run(fresh(p, true), day(1, 0), day(1, 2, 30), { slots, phase: 'free' });
		expect([free.log, free.last.why]).toEqual([[], 'free']);
		expect(run(free.saved, day(1, 2, 30), day(1, 3), { slots }).log).toEqual([['start', '02:30']]);
	});
	it('hält an, was beim Anstecken von selbst losläuft', () => {
		expect(run(fresh(p, true), day(1, 0), day(1, 1), { slots }, { charging: true }).log).toEqual([['stop', '00:00']]);
	});
	it('lässt ohne Preis alles, wie es ist', () => {
		const r = run(fresh(p, true), day(1, 0), day(1, 1), {}, { charging: true });
		expect([r.log, r.last.why]).toEqual([[], 'none']);
	});
	it('gibt beim Starten nach drei Versuchen auf', () => {
		const r = run(fresh(p, true), day(1, 2), day(1, 4), { slots }, { obeys: false });
		expect(r.log.map((x) => x[1])).toEqual(['02:00', '02:03', '02:06']);
		expect(statusOf(r.last, { phase: 'wait', slots }).stuck).toBe(true);
	});
	it('überstimmt niemanden, der im günstigen Fenster selbst stoppt', () => {
		const r = run(fresh(p, true), day(1, 2), day(1, 2, 30), { slots });
		expect(run(r.saved, day(1, 2, 30), day(1, 4), { slots }).log).toEqual([]);
	});
});

describe('Günstig laden: Feste Zeit', () => {
	it('geht über Mitternacht', () => {
		const p = plan({ kind: 'time', from: '22:00', to: '02:00' });
		expect(run(fresh(p, true), day(1, 20), day(2, 4), {}).log).toEqual([['start', '22:00'], ['stop', '02:00']]);
	});
	it('zählt eine Nacht zum Tag, an dem sie beginnt', () => {
		// Der 1. Juni 2026 ist ein Montag
		const p = plan({ kind: 'time', from: '22:00', to: '02:00', days: [0] });
		expect(windows(p, day(2, 1))[0]).toEqual([day(1, 22), day(2, 2)]);
		expect(windows(p, day(2, 3))[0]).toEqual([day(8, 22), day(9, 2)]);
	});
});

describe('Günstig laden: Günstigste Stunden', () => {
	const night = [30, 28, 20, 10, 11, 25, 9, 40];
	it('lädt am Stück und so lange wie gewünscht', () => {
		const p = plan({ kind: 'cheap', source: 'tibber', hours: 2, until: '08:00' });
		const r = run(fresh(p, true), day(1, 0), day(1, 8), { slots: prices(night) });
		expect(r.log).toEqual([['start', '03:00'], ['stop', expect.stringMatching(/^05:0/)]]);
		expect(r.hours).toBeCloseTo(2, 1);
		expect(r.last.why).toBe('done');
	});
	it('nimmt auf Wunsch die günstigsten Abschnitte', () => {
		const p = plan({ kind: 'cheap', source: 'tibber', hours: 2, until: '08:00', split: true });
		const r = run(fresh(p, true), day(1, 0), day(1, 8), { slots: prices(night) });
		expect(r.log.map(([what, at]) => what + at.slice(0, 2))).toEqual(['start03', 'stop04', 'start06', 'stop07']);
		expect(cheapestParts(prices(night), 2.5 * HOUR, day(1, 0), day(1, 8))).toEqual([[day(1, 3), day(1, 4, 30)], [day(1, 6), day(1, 7)]]);
	});
	it('wird auch fertig, wenn das Auto spät kommt', () => {
		const p = plan({ kind: 'cheap', source: 'tibber', hours: 4, until: '08:00' });
		expect(run(fresh(p, true), day(1, 5), day(1, 8), { slots: prices(night) }).log[0]).toEqual(['start', '05:00']);
	});
	it('wartet auf die Preise von morgen, aber nicht zu lange', () => {
		const p = plan({ kind: 'cheap', source: 'tibber', hours: 3, until: '08:00' });
		const slots = prices(night.slice(0, 3));
		const early = run(fresh(p, true), day(1, 0), day(1, 1), { slots });
		expect([early.log, early.last.why]).toEqual([[], 'later']);
		expect(run(early.saved, day(1, 1), day(1, 8), { slots }).log[0]).toEqual(['start', '05:00']);
	});
	it('weiß nach einem Neustart, wie viel schon geladen ist', () => {
		const p = plan({ kind: 'cheap', source: 'tibber', hours: 2, until: '08:00' });
		const slots = prices(night);
		const half = run(fresh(p, true), day(1, 0), day(1, 4), { slots });
		const back = run(JSON.parse(JSON.stringify(half.saved)), day(1, 4, 2), day(1, 8), { slots }, { charging: true });
		expect(back.log).toHaveLength(1);
		expect(back.log[0]).toEqual(['stop', expect.stringMatching(/^05:0/)]);
	});
});

describe('Günstig laden: von Hand', () => {
	const p = plan({ kind: 'price', source: 'tibber', below: 20 });
	const slots = prices(Array(24).fill(30));
	it('„Jetzt laden“ gilt bis zum Abstecken', () => {
		const r = run(held(fresh(p, true), 'charge', day(1, 1)), day(1, 1), day(1, 6), { slots });
		expect([r.log, r.last.why]).toEqual([[['start', '01:00']], 'charge']);
		const free = run(r.saved, day(1, 6), day(1, 6, 5), { slots, phase: 'free' });
		expect(free.saved.hold).toBeUndefined();
		expect(run(free.saved, day(1, 7), day(1, 8), { slots }, { charging: true }).log).toEqual([['stop', '07:00']]);
	});
	it('nimmt nach dem Zurücknehmen den Plan wieder auf', () => {
		const r = run(held(fresh(p, true), 'charge', day(1, 1)), day(1, 1), day(1, 2), { slots });
		expect(run(held(r.saved, undefined, day(1, 2)), day(1, 2), day(1, 3), { slots }, { charging: true }).log).toEqual([['stop', '02:00']]);
	});
	it('vergisst einen Eingriff nach einem Tag', () => {
		expect(step(held(fresh(p, true), 'stop', day(1, 1)), { phase: 'wait', slots, price: 30 }, day(2, 2)).saved.hold).toBeUndefined();
	});
});

describe('Günstig laden: was die Wallbox meldet', () => {
	const get = (all: Record<string, [string, string?]>) => (id: string | undefined) => (id && all[id] ? { state: all[id][0], attributes: { unit_of_measurement: all[id][1] } } : undefined);
	it('liest Zustand und Preis', () => {
		const p = plan({ kind: 'price', source: 'sensor', entity: 'sensor.preis', below: 20, power: 'sensor.kw' });
		const look = (all: Record<string, [string, string?]>) => lookOf(p, get(all), day(1, 1));
		expect(look({ 'sensor.box': ['Available'], 'sensor.preis': ['0.1998', 'EUR/kWh'] })).toMatchObject({ phase: 'free', price: expect.closeTo(19.98) });
		expect(look({ 'sensor.box': ['Preparing'], 'sensor.preis': ['24', 'ct/kWh'] })).toMatchObject({ phase: 'wait', price: 24 });
		expect(look({ 'sensor.box': ['SuspendedEVSE'], 'sensor.preis': ['unavailable'] })).toMatchObject({ phase: 'pause', price: undefined });
		expect(look({ 'sensor.box': ['ready'], 'sensor.kw': ['7.4', 'kW'] }).phase).toBe('charge');
		expect(look({}).phase).toBe('gone');
	});
	it('nimmt den Schalter, wenn es sonst nichts gibt', () => {
		const p = plan({ status: undefined, control: { kind: 'switch', entity: 'switch.dose' }, kind: 'time', from: '01:00', to: '02:00' });
		expect(['on', 'off', 'unavailable'].map((s) => lookOf(p, get({ 'switch.dose': [s] }), 0).phase)).toEqual(['charge', 'wait', 'gone']);
	});
});

describe('Günstig laden: Server', () => {
	let hass: Server;
	let api: Api;
	let dir: string;
	const calls: [string, unknown][] = [];
	const state: Record<string, string> = { 'sensor.box': 'Preparing', 'sensor.preis': '0.35' };
	let refuse = false;
	const url = () => `http://127.0.0.1:${(hass.address() as any).port}`;
	beforeAll(async () => {
		hass = createServer(async (req, res) => {
			let text = '';
			for await (const part of req) text += part;
			const path = req.url!.replace('/api/', '');
			res.setHeader('content-type', 'application/json');
			if (path.startsWith('states/')) {
				const id = path.slice(7);
				if (!state[id]) return void res.writeHead(404).end('{}');
				return void res.end(JSON.stringify({ state: state[id], attributes: { unit_of_measurement: 'EUR/kWh' } }));
			}
			if (path === 'config') return void res.end(JSON.stringify({ time_zone: 'Europe/Berlin' }));
			calls.push([path, text ? JSON.parse(text) : undefined]);
			if (refuse) return void res.writeHead(500).end('{"message":"kaputt"}');
			if (path.startsWith('services/tibber')) {
				const start = new Date().setMinutes(0, 0, 0);
				return void res.end(JSON.stringify({ service_response: { prices: { Haus: Array.from({ length: 30 }, (_, i) => ({ start_time: new Date(start + i * HOUR).toISOString(), price: i ? 0.4 : 0.1 })) } } }));
			}
			if (path.startsWith('services/button')) state['sensor.box'] = JSON.parse(text).entity_id === 'button.an' ? 'Charging' : 'SuspendedEVSE';
			res.end('[]');
		});
		await new Promise<void>((r) => hass.listen(0, '127.0.0.1', r));
		dir = mkdtempSync(join(tmpdir(), 'hv-'));
		api = await Api.start(dir, url());
	});
	afterAll(() => (hass.close(), api.stop()));
	const price = { ...box, kind: 'price', source: 'sensor', entity: 'sensor.preis', below: 20 };
	const put = async (path: string, body: unknown) => (await api.call(path, 'PUT', body)).json();

	it('schaltet nach dem Preis und merkt sich den Plan', async () => {
		expect((await put('charge', { plan: price, on: true })).plans).toMatchObject([{ on: true, phase: 'wait', why: 'out', price: 35 }]);
		expect(calls).toEqual([]);
		state['sensor.preis'] = '0.15';
		await api.charger.tick();
		expect(calls.splice(0)).toEqual([['services/button/press', { entity_id: 'button.an' }]]);
		await api.charger.tick();
		expect(calls).toEqual([]);
		expect((await (await api.call('charge', 'GET')).json()).plans).toMatchObject([{ phase: 'charge', why: 'in' }]);
		expect(JSON.parse(readFileSync(join(dir, 'data/charge.json'), 'utf8'))).toMatchObject([{ plan: price, on: true, seen: true }]);
		state['sensor.preis'] = '0.35';
		await api.charger.tick();
		expect(calls.splice(0)).toEqual([['services/button/press', { entity_id: 'button.aus' }]]);
	});
	it('lässt jeden „Jetzt laden“ drücken, aber nur Admins planen', async () => {
		api.admin = false;
		expect((await put('charge/sensor_box', { hold: 'charge' })).plans).toMatchObject([{ hold: 'charge', why: 'charge' }]);
		expect(calls.splice(0)).toEqual([['services/button/press', { entity_id: 'button.an' }]]);
		expect((await api.call('charge', 'PUT', { plan: price, on: false })).status).toBe(403);
		expect((await api.call('charge/sensor_box', 'DELETE')).status).toBe(403);
		expect((await api.call('charge/sensor_fremd', 'PUT', { hold: 'charge' })).status).toBe(404);
		expect((await put('charge/sensor_box', {})).plans[0].hold).toBeUndefined();
		expect(calls.splice(0)).toEqual([['services/button/press', { entity_id: 'button.aus' }]]);
		api.admin = true;
	});
	it('meldet, wenn Home Assistant ablehnt, und versucht es weiter', async () => {
		refuse = true;
		const { plans } = await put('charge/sensor_box', { hold: 'charge' });
		expect(plans[0].error).toContain('kaputt');
		expect(JSON.parse(readFileSync(join(dir, 'data/charge.json'), 'utf8'))[0].tries).toBe(0);
		refuse = false;
		calls.length = 0;
		await put('charge/sensor_box', {});
	});
	it('gibt das Laden beim Ausschalten wieder frei', async () => {
		state['sensor.box'] = 'SuspendedEVSE';
		expect((await put('charge', { plan: price, on: false })).plans).toMatchObject([{ on: false }]);
		expect(calls.splice(0)).toEqual([['services/button/press', { entity_id: 'button.an' }]]);
		await api.charger.tick();
		expect(calls).toEqual([]);
	});
	it('holt Preise von Tibber nur einmal', async () => {
		state['sensor.box'] = 'Preparing';
		const { plans } = await put('charge', { plan: { ...box, kind: 'price', source: 'tibber', below: 20 }, on: true });
		expect(plans[0]).toMatchObject({ why: 'in', price: 10 });
		await api.charger.tick();
		expect(calls.splice(0).map((c) => c[0])).toEqual(['services/tibber/get_prices?return_response', 'services/button/press']);
	});
	it('läuft nach einem Neustart weiter und lässt sich löschen', async () => {
		const again = await Api.start(dir, url());
		await again.charger.tick();
		expect((await (await again.call('charge', 'GET')).json()).plans).toMatchObject([{ on: true, phase: 'charge' }]);
		again.stop();
		expect(await (await api.call('charge/sensor_box', 'DELETE')).json()).toEqual({ plans: [] });
		expect((await api.call('charge', 'PUT', { plan: { ...price, control: { kind: 'press', start: 'lock.tuer', stop: 'button.b' } }, on: true })).status).toBe(400);
	});
	it('sagt ohne eigene Anmeldung ehrlich, dass es nicht geht', async () => {
		const bare = await Api.start(mkdtempSync(join(tmpdir(), 'hv-')), '');
		expect(await (await bare.call('charge', 'GET')).json()).toEqual({ plans: [], off: true });
		expect((await bare.call('charge', 'PUT', { plan: price, on: true })).status).toBe(400);
		bare.stop();
	});
});
