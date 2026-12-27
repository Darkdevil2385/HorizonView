import { describe, expect, it } from 'vitest';
import { arcs, heightFor, planOf, sidesOf } from '../src/cards/energy/modern';

const all = ['solar', 'grid', 'battery', 'heatpump', 'wallbox'];
describe('Energiefluss Modern', () => {
	it('verteilt auf beide Seiten', () => {
		expect(sidesOf(['solar', 'grid'])).toEqual([['solar'], ['grid']]);
		expect(sidesOf(all)).toEqual([['solar', 'grid'], ['battery', 'heatpump', 'wallbox']]);
	});
	it.each([[320, 372], [320, 150], [469, 200], [470, 140], [700, 290], [1300, 500]])('nichts überlappt oder ragt hinaus: %i × %i', (w, h) => {
		for (const keys of [['grid'], ['solar', 'grid'], ['solar', 'grid', 'battery'], all]) {
			const { spots, cx, cy, r } = planOf(keys, w, h);
			expect(spots).toHaveLength(keys.length);
			expect(cy - r).toBeGreaterThanOrEqual(0);
			for (const s of spots) {
				expect(Math.min(s.x - s.w / 2, s.y - s.h / 2, w - s.x - s.w / 2, h - s.y - s.h / 2)).toBeGreaterThanOrEqual(-0.01);
				expect(s.path).not.toMatch(/NaN/);
				// Abstand der Kachel zum Ring
				const [dx, dy] = [Math.max(0, Math.abs(s.x - cx) - s.w / 2), Math.max(0, Math.abs(s.y - cy) - s.h / 2)];
				expect(Math.hypot(dx, dy)).toBeGreaterThan(r + 5);
				for (const o of spots) if (o !== s) expect(Math.abs(o.x - s.x) >= (o.w + s.w) / 2 || Math.abs(o.y - s.y) >= (o.h + s.h) / 2).toBe(true);
			}
		}
	});
	it('Ring: Anteile füllen den Kreis, winzige fallen weg', () => {
		expect(arcs([['solar', 100], ['grid', 0]])).toEqual([{ key: 'solar', start: 0, length: 100 }]);
		const two = arcs([['solar', 500], ['battery', 5], ['grid', 495]]);
		expect(two.map((a) => a.key)).toEqual(['solar', 'grid']);
		expect(two[1].start + two[1].length).toBeCloseTo(98.4);
		expect(arcs([['solar', 0]])).toEqual([]);
		expect(heightFor(all, 700)).toBe(290);
	});
});
