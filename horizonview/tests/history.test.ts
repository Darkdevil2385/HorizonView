import { expect, it } from 'vitest';
import { valueAt } from '../src/lib/ui/curve';

const points = [{ time: 100, value: 10 }, { time: 200, value: 30 }];
it('liest den Wert dort ab, wo die Maus steht', () => {
	expect([100, 150, 200].map((time) => valueAt(points, time)?.value)).toEqual([10, 20, 30]);
	expect(valueAt(points, 150)?.time).toBe(150);
});
it('erfindet vor dem ersten Messwert nichts und hält danach den letzten', () => {
	expect([valueAt(points, 50), valueAt([], 100), valueAt(points, 300)?.value]).toEqual([undefined, undefined, 30]);
});
