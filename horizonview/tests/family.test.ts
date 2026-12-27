import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { applyFamily, nothing, readFamily, tidyFamily, type Family } from '../src/lib/family/family';
import { Store } from '../server/store';
import { Api } from './api';

const NOW = Date.parse('2026-12-28T12:00Z');
const ok = (f: Family | { error: string }) => {
	if ('error' in f) throw new Error(f.error);
	return f;
};
const run = (changes: object[], from = nothing()) => changes.reduce<Family>((f, c, i) => ok(applyFamily(f, c, NOW + i, `n${i}`)), from);
const tick = (who: string, on = true, more = {}) => ({ do: 'tick', list: 'Aufgaben', task: 'Müll', who, day: '2026-12-28', on, points: 5, ...more });

describe('Familie: Essensplan', () => {
	it('eintragen, ersetzen, tauschen und löschen', () => {
		const meal = (day: string, text: string, items?: string[]) => ({ do: 'meal', day, slot: 'dinner', text, items });
		let f = run([meal('2026-12-28', ' Pizza '), meal('2026-12-28', 'Lasagne', [' Nudeln ', '', 'Käse']), meal('2026-12-29', 'Suppe')]);
		expect(f.meals).toEqual([{ day: '2026-12-28', slot: 'dinner', text: 'Lasagne', items: ['Nudeln', 'Käse'] }, { day: '2026-12-29', slot: 'dinner', text: 'Suppe' }]);
		f = run([{ do: 'swap', day: '2026-12-28', slot: 'dinner', to: '2026-12-29' }], f);
		expect(f.meals.map((m) => [m.day.slice(-2), m.text])).toEqual([['29', 'Lasagne'], ['28', 'Suppe']]);
		f = run([{ do: 'swap', day: '2026-12-28', slot: 'dinner', to: '2026-12-31' }, meal('2026-12-29', '')], f);
		expect(f.meals.map((m) => [m.day.slice(-2), m.text])).toEqual([['31', 'Suppe']]);
	});
	it('lehnt Unsinn ab', () => {
		for (const bad of [null, {}, { do: 'meal', day: '2026-13-01', slot: 'dinner', text: 'x' }, { do: 'meal', day: '2026-12-01', slot: 'x', text: 'x' }, tick('__proto__'), tick(''), tick('Mia', true, { points: -5 }), tick('Mia', true, { points: 1.5 }), tick('Mia', true, { day: 'heute' }), { do: 'points', who: 'Mia', points: 0 }, { do: 'points', who: 'Mia', points: 1e9 }]) expect(applyFamily(nothing(), bad, NOW, 'x'), JSON.stringify(bad)).toHaveProperty('error');
	});
});

describe('Familie: Haken und Punkte', () => {
	it('Punkte gibt es je Haken nur einmal, und sie gehen mit ihm wieder weg', () => {
		const f = run([tick('Mia'), tick('Mia'), tick('Ben')]);
		expect([f.ticks.length, f.scores]).toEqual([2, { Mia: 5, Ben: 5 }]);
		// Inzwischen ist die Aufgabe mehr wert: Zurück gehen die damaligen Punkte
		expect(run([tick('Mia', false, { points: 9 }), tick('Mia', false)], f).scores).toEqual({ Mia: 0, Ben: 5 });
	});
	it('Wer zuerst kommt: nur einer', () => {
		const f = run([tick('Mia', true, { once: true })]);
		expect(applyFamily(f, tick('Ben', true, { once: true }), NOW, 'x')).toEqual({ error: 'Das hat schon jemand erledigt' });
		expect(run([tick('Ben', true, { once: true, list: 'Andere' })], f).ticks).toHaveLength(2);
	});
	it('einlösen nur mit genug Punkten, zurücknehmen geht', () => {
		const f = run([tick('Mia'), { do: 'points', who: 'Mia', name: 'Bonus', points: 10 }, { do: 'points', who: 'Mia', name: 'Kino', points: -12 }]);
		expect([f.scores.Mia, f.entries.map((e) => e.name)]).toEqual([3, ['Kino', 'Bonus']]);
		expect(applyFamily(f, { do: 'points', who: 'Mia', name: 'Eis', points: -4 }, NOW, 'x')).toEqual({ error: 'Dafür reichen die Punkte nicht' });
		expect(run([{ do: 'undo', id: f.entries[0].id }, { do: 'undo', id: 'weg' }], f).scores.Mia).toBe(15);
	});
	it('alte Haken verschwinden, der Punktestand bleibt', () => {
		const f = tidyFamily(run([tick('Mia')]), NOW + 60 * 86_400_000);
		expect([f.ticks, f.scores]).toEqual([[], { Mia: 5 }]);
	});
	it('kaputte Datei zählt als leer', () => {
		for (const raw of [undefined, null, 'x', { meals: 1, ticks: {}, scores: [], entries: null }]) expect(readFamily(raw)).toEqual(nothing());
		expect(readFamily({ scores: { a: 1, b: 'x' } }).scores).toEqual({ a: 1 });
	});
});

describe('Familie: Server', () => {
	let api: Api;
	const dir = mkdtempSync(join(tmpdir(), 'hv-'));
	beforeAll(async () => void (api = await Api.start(dir, '')));
	afterAll(() => api.stop());
	it('merkt sich alles und schickt Gleiches nicht noch einmal', async () => {
		const res = await api.call('family', 'PUT', tick('Mia', true, { day: new Date().toISOString().slice(0, 10) }));
		const f = await res.json();
		expect([res.status, f.scores]).toEqual([200, { Mia: 5 }]);
		expect(await (await api.call(`family?rev=${f.rev}`, 'GET')).json()).toEqual({ rev: f.rev, same: true });
		expect((await (await api.call('family', 'GET')).json()).ticks).toHaveLength(1);
		expect((await api.call('family', 'PUT', { do: 'x' })).status).toBe(400);
		expect((await new Store(join(dir, 'data')).family()).scores).toEqual({ Mia: 5 });
		writeFileSync(join(dir, 'data', 'family.json'), '{kaputt');
		expect(await new Store(join(dir, 'data')).family()).toEqual(nothing());
	});
});
