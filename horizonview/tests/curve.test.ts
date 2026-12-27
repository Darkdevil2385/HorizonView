import { describe, expect, it } from 'vitest';
import { bands, stageAt, stagesOf } from '../src/cards/gauge/values';
import { barsOf, edges, statsOf, unitFor, valueAt } from '../src/lib/ui/curve';

const H = 3_600_000;
const day = +new Date(2026, 11, 24);
const at = (hour: number, value: number) => ({ time: day + hour * H, value });

describe('Kurve', () => {
	it('weiche Linie geht durch die Messwerte und nie darüber hinaus', () => {
		const p = [at(0, 0), at(1, 10), at(2, 10), at(3, 0)];
		expect(p.map((x) => valueAt(p, x.time, 'smooth')!.value)).toEqual([0, 10, 10, 0]);
		for (let h = 0; h <= 3; h += 0.05) expect(valueAt(p, day + h * H, 'smooth')?.value ?? 0).toBeLessThanOrEqual(10.0001);
		expect(valueAt(p, day + 0.9 * H, 'step')!.value).toBe(0);
	});
	it('mittelt nach Dauer, nicht nach Anzahl der Messwerte', () => {
		expect(statsOf([at(0, 0), at(3, 100)], day + 4 * H)).toEqual({ min: 0, max: 100, mean: 25 });
	});
});

describe('Balken', () => {
	it('stehen an vollen Stunden, Tagen und Monaten', () => {
		const e = edges(day - 23.5 * H, day + 0.5 * H, 'hour');
		expect([e.length, new Date(e[0]).getMinutes(), e.at(-1)! > day]).toEqual([25, 0, true]);
		expect(edges(day - 6.5 * 24 * H, day + 12 * H, 'day').length).toBe(8);
		expect(edges(day + H, day + 2 * H, 'month').map((t) => new Date(t).getDate())).toEqual([1, 1]);
	});
	it('zeigen bei Zählern den Verbrauch, auch wenn der Zähler nachts auf null springt', () => {
		const p = [at(0, 5), at(1, 7), at(2.5, 9), at(3.2, 0.5), at(3.8, 1.5)];
		const bars = barsOf(p, [0, 1, 2, 3, 4].map((h) => day + h * H), 'change', day + 5 * H);
		expect(bars.map((b) => b.value)).toEqual([2, 0, 2, 1.5]);
	});
	it('nehmen aus der Statistik den fertigen Zuwachs', () => {
		const p = [{ ...at(0.5, 9), change: 2 }, { ...at(1.5, 9), change: 3 }];
		expect(barsOf(p, [day, day + 2 * H], 'change', day + 2 * H)[0].value).toBe(5);
	});
	it('werden nicht zu viele', () => {
		expect([unitFor(24), unitFor(168), unitFor(8760), unitFor(8760, 'hour'), unitFor(24, 'day')]).toEqual(['hour', 'day', 'month', 'month', 'day']);
	});
});

describe('Farbstufen der Anzeige', () => {
	const tone = (c: any, v: number) => stageAt(stagesOf(c, 0), v)?.color;
	it('Ampel in beide Richtungen wie bisher', () => {
		expect([-5, 0, 59, 60, 80].map((v) => tone({ warn: 60, bad: 80 }, v))).toEqual(['var(--good)', 'var(--good)', 'var(--good)', 'var(--warn)', 'var(--bad)']);
		expect([-5, 15, 16, 40, 41].map((v) => tone({ warn: 40, bad: 15 }, v))).toEqual(['var(--bad)', 'var(--bad)', 'var(--warn)', 'var(--warn)', 'var(--good)']);
	});
	it('eigene Stufen gehen vor und füllen die Skala', () => {
		const c = { warn: 1, bad: 2, stages: [{ from: 50, color: 'b' }, { from: 0, color: 'a', name: 'Gut' }, {}] };
		expect([tone(c, 10), tone(c, 50), stageAt(stagesOf(c, 0), -1)]).toEqual(['a', 'b', undefined]);
		expect(bands(stagesOf(c, 0), 0, 200)).toEqual([{ color: 'a', a: 0, b: 0.25 }, { color: 'b', a: 0.25, b: 1 }]);
	});
});
