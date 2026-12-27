import { describe, expect, it } from 'vitest';
import { billOf, perDay, pricePerDay, spanOf, type Row } from '../src/cards/energy/money';
import { averagePrice, cheapestWindow, nextTime, priceFrom, priceLevel, withExtra } from '../src/cards/price/logic';

const H = 3_600_000;
const day = (n: number) => +new Date(2026, 11, n);
const hours = (n: number, list: (number | null)[]): Row[] => list.map((state, i) => ({ start: day(n) + i * H, state }));

describe('Kosten und Ersparnis', () => {
	it('nimmt den höchsten Stand des Tages, auch wenn der Zähler vor Mitternacht neu beginnt', () => {
		expect([...perDay([...hours(1, [1, 5, 9, 0]), ...hours(2, [0.5, 3])])]).toEqual([[day(1), 9], [day(2), 3]]);
	});
	it('lässt Aussetzer mit Millionen kWh weg', () => {
		expect([...perDay([...hours(1, [1, 42_949_672, 9]), ...hours(2, [0.5, null, 3])])]).toEqual([[day(1), 9], [day(2), 3]]);
	});
	it('zählt bei Zählern ohne Neubeginn den Zuwachs', () => {
		expect([...perDay([...hours(1, [30_000, 30_004]), ...hours(2, [30_005, 30_010])])]).toEqual([[day(1), 4], [day(2), 6]]);
	});
	it('mittlerer Preis in Cent', () => expect([...pricePerDay([{ start: day(1), mean: 0.2 }, { start: day(1) + H, mean: 0.4 }], 100)][0][1]).toBeCloseTo(30));
	it('rechnet mit den echten Kosten, wenn es sie gibt', () => {
		const b = billOf([{ home: 15, gridIn: 10, gridOut: 2, solar: 7, cost: 3, price: 99 }], { feed: 8 });
		expect(b.cost).toBe(3);
		expect(b.saving).toBeCloseTo(1.5);
		expect(b.earning).toBeCloseTo(0.16);
		expect([b.autarky, b.own]).toEqual([33, 71]);
	});
	it('mit festem Preis, je Tag und ohne Minus', () => {
		const b = billOf([{ home: 5, gridIn: 6 }, { home: 10, gridIn: 5 }], { price: 40 });
		expect([b.cost, b.saving, b.earning]).toEqual([4.4, 2, undefined]);
	});
	it('ohne Preis keine Beträge', () => expect(billOf([{ home: 10, gridIn: 5 }], {})).toMatchObject({ cost: undefined, saving: undefined, autarky: 50 }));
	it('Zeiträume, auch über den Jahreswechsel', () => {
		expect(spanOf('before', new Date(2027, 0, 5, 12))).toEqual([+new Date(2026, 11, 1), +new Date(2027, 0, 1)]);
		expect(spanOf('yesterday', new Date(2026, 11, 24, 12))).toEqual([day(23), day(24)]);
		expect(spanOf('month', new Date(2026, 11, 24, 12))).toEqual([day(1), day(25)]);
	});
});

describe('Strompreis', () => {
	const slots = [30, 20, 10, 12, 40].map((price, i) => ({ start: day(1) + i * H, end: day(1) + (i + 1) * H, price }));
	it('günstigste Zeit, die rechtzeitig fertig ist', () => {
		expect(cheapestWindow(slots, 2, day(1))!.start).toBe(day(1) + 2 * H);
		expect(cheapestWindow(slots, 2, day(1), day(1) + 3 * H)!.start).toBe(day(1) + H);
		expect(cheapestWindow(slots, 2, day(1), day(1) + H)).toBeUndefined();
	});
	it('Preis bei sofortigem Start', () => {
		expect(priceFrom(slots, 2, day(1))).toBe(25);
		expect(priceFrom(slots, 2, day(1) + 4 * H)).toBeUndefined();
	});
	it('eigene Grenzen, Steuer und Aufschlag', () => {
		expect([10, 25, 40].map((p) => priceLevel(p, slots, { low: 20, high: 35 }))).toEqual(['low', 'mid', 'high']);
		expect(withExtra(slots, 20, 5)[2].price).toBeCloseTo(17);
		expect(averagePrice(slots)).toBeCloseTo(22.4);
		expect(averagePrice([])).toBeUndefined();
	});
	it('nächste Uhrzeit', () => {
		expect(nextTime('07:00', +new Date(2026, 11, 1, 6))).toBe(+new Date(2026, 11, 1, 7));
		expect(nextTime('07:00', +new Date(2026, 11, 1, 8))).toBe(+new Date(2026, 11, 2, 7));
		expect(nextTime('', 0)).toBeUndefined();
	});
});
