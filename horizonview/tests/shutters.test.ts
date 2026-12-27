import { mkdtempSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildShutter, checkPlan, clockOf, fromTimes, isShutterId, nextMove, readShutter, shutterId, timeOn, type Move, type Plan, type What } from '../src/lib/shutters';
import { WEEKDAYS } from '../src/lib/timers';
import { Api } from './api';

const id = 'cover.bad';
const plan = (open?: Move, close?: Move, more: Partial<Plan> = {}) => ({ entity_id: id, ...(open ? { open } : {}), ...(close ? { close } : {}), ...more }) as Plan;
const made = (raw: Plan) => {
	const checked = checkPlan(raw);
	if ('error' in checked) throw new Error(checked.error);
	return buildShutter(checked.plan, 'Bad');
};
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Spielt einen Tag in Home Assistant durch: welche Auslöser kommen, welche Bedingungen gelten, was fährt */
function runDay(automation: any, day: Date, sun: Partial<Record<'sunrise' | 'sunset', string>>): string[] {
	const weekday = WEEKDAYS[(day.getDay() + 6) % 7];
	const at = (event: 'sunrise' | 'sunset', offset: number) => (sun[event] ? minutes(sun[event]) + offset / 60 : undefined);
	const holds = (c: any, now: number, trigger: string): boolean => {
		if (c.condition === 'or') return c.conditions.some((x: any) => holds(x, now, trigger));
		if (c.condition === 'and') return c.conditions.every((x: any) => holds(x, now, trigger));
		if (c.condition === 'not') return !c.conditions.some((x: any) => holds(x, now, trigger));
		if (c.condition === 'trigger') return [c.id].flat().includes(trigger);
		if (c.condition === 'sun') {
			const passed = at(c.after, c.after_offset);
			return passed !== undefined && now >= passed;
		}
		if (c.condition === 'time') return (!c.weekday || c.weekday.includes(weekday)) && (!c.after || now >= minutes(c.after)) && (!c.before || now < minutes(c.before));
		throw new Error(c.condition);
	};
	const out: string[] = [];
	for (const t of automation.triggers) {
		const now = t.trigger === 'time' ? minutes(t.at) : at(t.event, t.offset);
		if (now === undefined || !automation.conditions.every((c: any) => holds(c, now, t.id))) continue;
		const chosen = automation.actions[0].choose.find((x: any) => x.conditions.every((c: any) => holds(c, now, t.id)));
		out.push(`${chosen.sequence.at(-1).action} ${String(Math.floor(now / 60)).padStart(2, '0')}:${String(now % 60).padStart(2, '0')}`);
	}
	return [...new Set(out)];
}
const FRIDAY = new Date(2026, 0, 2);
const SATURDAY = new Date(2026, 0, 3);

describe('Rollo-Zeiten: Eingaben', () => {
	it.each([
		['kein Rollo', { entity_id: 'lock.tuer', open: { by: 'time', at: '07:00' } }],
		['Vorlage in der Kennung', { entity_id: "cover.a'}}", open: { by: 'time', at: '07:00' } }],
		['nichts gewählt', { entity_id: id }],
		['Uhrzeit fehlt', plan({ by: 'time' })],
		['Uhrzeit 24:00', plan({ by: 'time', at: '24:00' })],
		['Vorlage als Wochenende', plan({ by: 'time', at: '07:00', weekend: '{{ 1 }}' })],
		['Spätestens vor Nicht vor', plan({ by: 'sun', from: '08:00', to: '07:00' })],
		['Wochenende nach Spätestens', plan({ by: 'sun', to: '08:00', weekend: '09:00' })],
		['gleiche Uhrzeit', plan({ by: 'time', at: '07:00' }, { by: 'time', at: '07:00' })],
		['gar nichts', null]
	])('lehnt ab: %s', (_, raw) => expect(checkPlan(raw)).toHaveProperty('error'));

	it('übernimmt nur bekannte Felder', () => {
		const raw = { ...plan({ by: 'sun', shift: 9999, position: 100, extra: 1 } as Move, { by: 'time', at: '21:00', from: '10:00', position: 20 }), window: 'light.x', actions: [] };
		expect(checkPlan(raw)).toEqual({ plan: { entity_id: id, open: { by: 'sun', shift: 240 }, close: { by: 'time', at: '21:00', position: 20 } } });
	});
	it('je Rollo gibt es genau eine Kennung', () => {
		expect(shutterId(id)).toBe('horizon_shutter_bad');
		expect([shutterId(id), 'rollo_auf', 'horizon_shutter_', 'horizon_shutter_../x', 'horizon_timer_1'].map(isShutterId)).toEqual([true, false, false, false, false]);
	});
});

describe('Rollo-Zeiten: ein Tag in Home Assistant', () => {
	it('feste Uhrzeit, am Wochenende später', () => {
		const a = made(plan({ by: 'time', at: '07:00', weekend: '09:00' }, { by: 'time', at: '21:30', weekend: 'off' }));
		expect(runDay(a, FRIDAY, {})).toEqual(['cover.open_cover 07:00', 'cover.close_cover 21:30']);
		expect(runDay(a, SATURDAY, {})).toEqual(['cover.open_cover 09:00']);
	});
	const cases: [string, Move, string | undefined, string | undefined, string | undefined][] = [
		['Sonne im Rahmen', { by: 'sun', from: '06:30', to: '08:00' }, '07:10', '07:10', '07:10'],
		['Sonne zu früh', { by: 'sun', from: '06:30', to: '08:00' }, '05:00', '06:30', '06:30'],
		['Sonne zu spät', { by: 'sun', from: '06:30', to: '08:00' }, '08:20', '08:00', '08:00'],
		['Versatz', { by: 'sun', shift: 30, from: '06:30' }, '06:15', '06:45', '06:45'],
		['Wochenende länger schlafen', { by: 'sun', from: '06:30', to: '10:00', weekend: '09:00' }, '05:00', '06:30', '09:00'],
		['nur werktags', { by: 'sun', weekend: 'off' }, '07:10', '07:10', undefined],
		['Sonne geht nicht auf', { by: 'sun', to: '10:00' }, undefined, '10:00', '10:00'],
		['genau auf der Grenze', { by: 'sun', from: '07:00', to: '08:00' }, '07:00', '07:00', '07:00']
	];
	it.each(cases)('%s: fährt genau einmal, und die Anzeige sagt dasselbe', (_, move, sunrise, friday, saturday) => {
		const a = made(plan(move));
		const rising = sunrise ? new Date(2026, 0, 2, Number(sunrise.slice(0, 2)), Number(sunrise.slice(3))) : undefined;
		for (const [day, want] of [[FRIDAY, friday], [SATURDAY, saturday]] as const) {
			expect(runDay(a, day, { sunrise })).toEqual(want ? [`cover.open_cover ${want}`] : []);
			const said = timeOn(move, 'open', day, { rising });
			expect(said && clockOf(said)).toBe(want);
		}
	});
	it('Schließen wartet auf ein offenes Fenster, Öffnen nicht', () => {
		const a = made(plan({ by: 'time', at: '07:00' }, { by: 'time', at: '21:00', position: 10 }, { window: 'binary_sensor.fenster' }));
		const [open, close] = a.actions[0].choose as any[];
		expect(open.sequence).toEqual([{ action: 'cover.open_cover', target: { entity_id: id } }]);
		expect(close.sequence[0].then[0]).toMatchObject({ wait_for_trigger: [{ entity_id: 'binary_sensor.fenster', to: 'off' }], continue_on_timeout: false });
		expect(close.sequence[1]).toEqual({ action: 'cover.set_cover_position', target: { entity_id: id }, data: { position: 10 } });
		expect(a.mode).toBe('restart');
	});
	it('liest zurück und merkt Änderungen von Hand', () => {
		const a = made(plan({ by: 'sun', shift: 15, from: '06:30' }, { by: 'time', at: '21:00' }));
		expect(readShutter(JSON.parse(JSON.stringify(a)))).toEqual({ plan: plan({ by: 'sun', shift: 15, from: '06:30' }, { by: 'time', at: '21:00' }), edited: false });
		expect(readShutter({ ...a, triggers: [] })?.edited).toBe(true);
		expect(readShutter({ alias: 'fremd' })).toBeUndefined();
	});
	it('nächste Fahrt, auch über freie Tage', () => {
		const p = plan({ by: 'time', at: '07:00', weekend: 'off' }, undefined);
		expect(nextMove(p, new Date(2026, 0, 2, 12), {})).toEqual({ what: 'open' as What, at: new Date(2026, 0, 5, 7) });
		expect(nextMove(fromTimes(id, '07:15', '21:30'), new Date(2026, 0, 2, 12), {})).toEqual({ what: 'close', at: new Date(2026, 0, 2, 21, 30) });
	});
});

describe('Rollo-Zeiten: Server', () => {
	let hass: Server;
	let api: Api;
	const calls: [string, string, any][] = [];
	beforeAll(async () => {
		hass = createServer(async (req, res) => {
			let text = '';
			for await (const part of req) text += part;
			calls.push([req.method!, req.url!, text ? JSON.parse(text) : undefined]);
			res.setHeader('content-type', 'application/json');
			if (req.url === '/api/states/cover.weg') res.statusCode = 404;
			res.end(JSON.stringify(req.url === '/api/states/cover.tor' ? { attributes: { device_class: 'garage' } } : { result: 'ok' }));
		});
		await new Promise<void>((r) => hass.listen(0, '127.0.0.1', r));
		api = await Api.start(mkdtempSync(join(tmpdir(), 'hv-')), `http://127.0.0.1:${(hass.address() as any).port}`);
	});
	afterAll(() => (hass.close(), api.stop()));
	const put = (entity_id: string) => api.call('shutters', 'PUT', { plan: fromTimes(entity_id, '07:00', '21:00'), name: 'Bad' });

	it('legt an und löscht nur Eigenes', async () => {
		expect(await (await put(id)).json()).toEqual({ id: 'horizon_shutter_bad' });
		expect(calls.at(-1)).toEqual(['POST', '/api/config/automation/config/horizon_shutter_bad', expect.objectContaining({ alias: 'Rollo-Zeiten Bad' })]);
		const before = calls.length;
		expect((await api.call('shutters/rollo_auf', 'DELETE')).status).toBe(405);
		expect(calls.length).toBe(before);
		expect((await api.call('shutters/horizon_shutter_bad', 'DELETE')).status).toBe(200);
	});
	it('kein Tor, nichts Unbekanntes, nur Admins', async () => {
		const posted = () => calls.filter(([method]) => method === 'POST').length;
		const before = posted();
		expect((await put('cover.tor')).status).toBe(400);
		expect((await put('cover.weg')).status).toBe(502);
		expect((await put('lock.tuer')).status).toBe(400);
		api.admin = false;
		expect((await put(id)).status).toBe(403);
		api.admin = true;
		expect(posted()).toBe(before);
	});
});
