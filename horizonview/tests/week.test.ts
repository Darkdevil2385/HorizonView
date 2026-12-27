import { createServer, type Server } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WEEKDAYS } from '../src/lib/timers';
import { buildWeek, checkWeek, clockText, copyDay, current, drawn, FULL, gaps, ideas, isWeekId, minuteOf, moved, nextStep, readWeek, resized, weekId, type Block, type WeekPlan } from '../src/lib/week';
import { Api } from './api';

const id = 'climate.bad';
const b = (day: number, from: string, to: string, level?: number): Block => ({ day, from: minuteOf(from)!, to: minuteOf(to, true)!, ...(level === undefined ? {} : { level }) });
const plan = (raw: unknown): WeekPlan => {
	const checked = checkWeek(raw);
	if ('error' in checked) throw new Error(checked.error);
	return checked.plan;
};
/** Spielt eine Woche in Home Assistant durch und schreibt mit, was geschaltet wird */
function runWeek(a: any, state = 'heat'): string[] {
	const out: string[] = [];
	WEEKDAYS.forEach((weekday) => {
		for (const trigger of [...a.triggers].sort((x: any, y: any) => x.at.localeCompare(y.at))) {
			const holds = (c: any): boolean => (c.condition === 'not' ? !c.conditions.some(holds) : c.condition === 'state' ? state === c.state : c.condition === 'trigger' ? c.id === trigger.id : c.weekday.includes(weekday));
			if (!a.conditions.every(holds)) continue;
			const hits = a.actions[0].choose.filter((x: any) => x.conditions.every(holds));
			// Zwei Treffer hießen, dass der zweite nie an die Reihe käme
			expect(hits.length).toBeLessThan(2);
			for (const s of hits[0]?.sequence ?? []) out.push(`${weekday} ${trigger.id} ${s.action.split('.')[1]}${s.data ? ` ${Object.values(s.data)}` : ''}`);
		}
	});
	return out;
}

describe('Wochenplan: Eingaben', () => {
	it('nimmt nur Geräte und Zeiten, die passen', () => {
		const error = (raw: unknown) => (checkWeek(raw) as { error?: string }).error;
		expect(error({ entity_id: 'lock.tuer', blocks: [b(0, '06:00', '08:00')] })).toMatch(/keinen Wochenplan/);
		expect(error({ entity_id: 'cover.tor', blocks: [b(0, '06:00', '08:00')] })).toMatch(/keinen Wochenplan/);
		expect(error({ entity_id: id, blocks: [] })).toMatch(/mindestens eine/);
		expect(error({ entity_id: id, blocks: [b(0, '06:00', '08:00')] })).toMatch(/Temperatur/);
		expect(error({ entity_id: id, blocks: [b(0, '08:00', '06:00', 20)] })).toMatch(/Uhrzeit/);
		expect(error({ entity_id: id, blocks: [{ day: 7, from: 0, to: 60, level: 20 }] })).toMatch(/Uhrzeit/);
		expect(error({ entity_id: id, blocks: [b(0, '06:00', '08:00', 20), b(0, '07:00', '09:00', 21)] })).toMatch(/überschneiden/);
		expect(error({ entity_id: 'switch.a', blocks: [0, 1, 2, 3, 4, 5, 6].map((d) => b(d, '00:00', '00:00')) })).toMatch(/nie schalten/);
		expect(error({ entity_id: 'switch.a', blocks: Array(200).fill(b(0, '06:00', '08:00')) })).toMatch(/zu viele/);
	});
	it('lässt Unbekanntes weg und füllt Fehlendes', () => {
		expect(plan({ entity_id: id, blocks: [{ ...b(0, '06:00', '08:00', 21.04), böse: 1 }], x: 2 })).toEqual({ entity_id: id, blocks: [b(0, '06:00', '08:00', 21)], rest: 17 });
		expect(plan({ entity_id: id, blocks: [b(0, '06:00', '08:00', 21)], rest: 'off', mode: '{{ x }}' })).toMatchObject({ rest: 'off', mode: 'heat' });
		expect(plan({ entity_id: 'switch.a', blocks: [b(0, '06:00', '08:00', 50)], rest: 5 })).toEqual({ entity_id: 'switch.a', blocks: [b(0, '06:00', '08:00')] });
	});
	it('Kennung bleibt je Gerät gleich', () => {
		expect(weekId(id)).toBe('horizon_week_climate_bad');
		expect([weekId('input_boolean.a'), 'horizon_week_lock_a', 'horizon_week_climate_../x', 'horizon_timer_1'].map(isWeekId)).toEqual([true, false, false, false]);
	});
	it('fertige Pläne sind gültig', () => {
		for (const [kind, entity] of [['climate', id], ['light', 'light.a'], ['switch', 'switch.a']] as const) for (const x of ideas(kind)) expect(checkWeek({ entity_id: entity, blocks: x.blocks }), x.name).toHaveProperty('plan');
	});
});

describe('Wochenplan: eine Woche in Home Assistant', () => {
	it('Heizung: hoch, runter und ohne Umweg von einer Zeit in die nächste', () => {
		const a = buildWeek(plan({ entity_id: id, rest: 16, blocks: [b(0, '06:00', '08:00', 21), b(0, '08:00', '10:00', 19), b(5, '06:00', '08:00', 21)] }), 'Bad');
		expect(runWeek(a)).toEqual(['mon 06:00 set_temperature 21', 'mon 08:00 set_temperature 19', 'mon 10:00 set_temperature 16', 'sat 06:00 set_temperature 21', 'sat 08:00 set_temperature 16']);
		expect(runWeek(a, 'off')).toEqual([]);
	});
	it('Heizung dazwischen aus: schaltet auch wieder ein', () => {
		const a = buildWeek(plan({ entity_id: id, rest: 'off', mode: 'cool', blocks: [b(2, '12:00', '18:00', 24)] }), 'Klima');
		expect(runWeek(a, 'off')).toEqual(['wed 12:00 set_hvac_mode cool', 'wed 12:00 set_temperature 24', 'wed 18:00 set_hvac_mode off']);
	});
	it('über Mitternacht und von Sonntag auf Montag bleibt es an', () => {
		const a = buildWeek(plan({ entity_id: 'light.a', blocks: [b(6, '22:00', '00:00', 30), b(0, '00:00', '01:30', 30), b(0, '22:00', '00:00'), b(1, '00:00', '01:00', 10)] }), 'Licht');
		expect(runWeek(a)).toEqual(['mon 01:30 turn_off', 'mon 22:00 turn_on', 'tue 00:00 turn_on 10', 'tue 01:00 turn_off', 'sun 22:00 turn_on 30']);
	});
	it('liest zurück und merkt Änderungen von Hand', () => {
		const p = plan({ entity_id: id, blocks: ideas('climate')[0].blocks });
		const a = JSON.parse(JSON.stringify(buildWeek(p, 'Bad')));
		expect(readWeek(a)).toEqual({ plan: p, edited: false });
		expect(readWeek({ ...a, triggers: [] })?.edited).toBe(true);
		expect(readWeek({ alias: 'fremd' })).toBeUndefined();
	});
	it('jetzt und als Nächstes', () => {
		const p = plan({ entity_id: id, blocks: [b(4, '06:00', '08:00', 21)] });
		const friday = (h: number) => new Date(2026, 0, 2, h);
		expect([current(p, friday(7))?.level, current(p, friday(8))]).toEqual([21, undefined]);
		expect(nextStep(p, friday(7))).toMatchObject({ on: false, when: friday(8) });
		expect(nextStep(p, friday(8))).toMatchObject({ on: true, level: 21, when: new Date(2026, 0, 9, 6) });
	});
});

describe('Wochenplan: zeichnen', () => {
	const list = [b(0, '06:00', '08:00'), b(0, '10:00', '12:00'), b(1, '06:00', '07:00')];
	it('Lücken eines Tages', () => {
		expect(gaps(list, 0).map((g) => g.map(clockText))).toEqual([['00:00', '06:00'], ['08:00', '10:00'], ['12:00', '24:00']]);
		expect(gaps(list, 3)).toEqual([[0, FULL]]);
	});
	it('neu, verschoben und gezogen bleibt immer frei von anderen Zeiten', () => {
		expect(drawn(list, 0, 500, 900)).toEqual({ from: 500, to: 600 });
		expect(drawn(list, 0, 590, 100)).toEqual({ from: 480, to: 590 });
		expect(drawn(list, 0, 400, 900)).toBeUndefined();
		expect(moved(list, list[0], 7 * 60)).toBe(7 * 60);
		expect(moved(list, list[0], 9 * 60)).toBe(8 * 60);
		expect(moved(list, list[0], 11.5 * 60)).toBe(12 * 60);
		expect(moved(list, list[0], 5000)).toBe(22 * 60);
		expect(resized(list, list[0], 'to', 700, 15)).toBe(600);
		expect(resized(list, list[0], 'to', 100, 15)).toBe(375);
		expect(resized(list, list[1], 'from', 0, 15)).toBe(480);
	});
	it('Tag übertragen ersetzt, was dort stand', () => {
		const next = copyDay(list, 0, [0, 1, 6]);
		expect(next.map((x) => [x.day, clockText(x.from)])).toEqual([[0, '06:00'], [0, '10:00'], [1, '06:00'], [1, '10:00'], [6, '06:00'], [6, '10:00']]);
		expect(checkWeek({ entity_id: 'switch.a', blocks: next })).toHaveProperty('plan');
	});
	it('Uhrzeit aus dem Eingabefeld', () => {
		expect([minuteOf('07:30'), minuteOf('00:00'), minuteOf('00:00', true), minuteOf('')]).toEqual([450, 0, 1440, undefined]);
	});
});

describe('Wochenplan: Server', () => {
	let hass: Server;
	let api: Api;
	const calls: [string, string, any][] = [];
	beforeAll(async () => {
		hass = createServer(async (req, res) => {
			let text = '';
			for await (const part of req) text += part;
			calls.push([req.method!, req.url!, text ? JSON.parse(text) : undefined]);
			res.setHeader('content-type', 'application/json');
			res.end(JSON.stringify({ result: 'ok' }));
		});
		await new Promise<void>((r) => hass.listen(0, '127.0.0.1', r));
		api = await Api.start(mkdtempSync(join(tmpdir(), 'hv-')), `http://127.0.0.1:${(hass.address() as any).port}`);
	});
	afterAll(() => (hass.close(), api.stop()));
	const put = (entity_id: string) => api.call('weeks', 'PUT', { plan: { entity_id, blocks: [b(0, '06:00', '08:00', 21)] }, name: 'Bad' });
	it('legt an und löscht nur Eigenes', async () => {
		expect(await (await put(id)).json()).toEqual({ id: 'horizon_week_climate_bad' });
		expect(calls.at(-1)).toEqual(['POST', '/api/config/automation/config/horizon_week_climate_bad', expect.objectContaining({ alias: 'Wochenplan Bad' })]);
		const before = calls.length;
		expect((await put('lock.haustuer')).status).toBe(400);
		expect((await api.call('weeks/heizung', 'DELETE')).status).toBe(405);
		expect(calls.length).toBe(before);
		expect((await api.call('weeks/horizon_week_climate_bad', 'DELETE')).status).toBe(200);
	});
});
