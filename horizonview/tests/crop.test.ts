import { expect, it } from 'vitest';
import { cropOf, cropStyle, hasGap, MAX, MIDDLE, MIN, moved, sizeOf, snapped, tidy, zoomed, type Crop } from '../src/lib/crop';

/** Wo ein Punkt des Bildes (0 bis 1) im Rahmen liegt */
const place = (c: Crop, ratio: number, u: number, v: number) => {
	const [w, h] = sizeOf(ratio, c.zoom);
	return [0.5 + (u - c.x / 100) * w, 0.5 + (v - c.y / 100) * h];
};
const round = (all: number[]) => all.map((v) => Math.round(v * 1e6) / 1e6);

it('liest auch Unvollständiges und Unsinn', () => {
	expect(cropOf(undefined)).toEqual(MIDDLE);
	expect(cropOf('oben')).toEqual(MIDDLE);
	expect(cropOf({ x: '20', y: 400, zoom: 0 })).toEqual({ x: 20, y: 100, zoom: MIN });
	expect(cropOf({ x: null, zoom: 99 })).toEqual({ x: 50, y: 50, zoom: MAX });
});
it('speichert nur, was vom Üblichen abweicht', () => {
	expect(tidy({ x: 50.01, y: 49.99, zoom: 1.001 })).toBeUndefined();
	expect(tidy({ x: 33.333, y: 50, zoom: 1.256 })).toEqual({ x: 33.3, y: 50, zoom: 1.26 });
});
it('ohne Angaben füllt das Bild den Rahmen mittig', () => {
	expect(cropStyle(MIDDLE, 0.5)).toBe('width:100%;height:200%;left:0%;top:-50%');
	expect(cropStyle({ x: 50, y: 25, zoom: 1 }, 0.5)).toBe('width:100%;height:200%;left:0%;top:0%');
});
it('auch ein quadratisches Bild lässt sich über den Rand hinaus schieben', () => {
	expect(round(place(moved(MIDDLE, 1, 0.1, 0.3), 1, 0, 0))).toEqual([0.1, 0.3]);
	// aber nie ganz aus dem Rahmen
	expect(moved(MIDDLE, 1, 9, -9)).toEqual({ x: 0, y: 100, zoom: 1 });
});
it('das Bild folgt dem Finger genau', () => {
	for (const ratio of [0.6, 1, 1.8])
		for (const zoom of [0.6, 2.2]) {
			const from = { x: 40, y: 55, zoom };
			const [a, b] = place(from, ratio, 0.5, 0.5);
			const [c, d] = place(moved(from, ratio, 0.05, -0.07), ratio, 0.5, 0.5);
			expect(round([c - a, d - b])).toEqual([0.05, -0.07]);
		}
});
it('beim Vergrößern bleibt die Stelle unter dem Finger stehen', () => {
	const from = { x: 30, y: 60, zoom: 1.5 };
	const [w, h] = sizeOf(0.7, from.zoom);
	const spot = [0.3 + (0.3 - 0.5) / w, 0.6 + (0.6 - 0.5) / h] as const;
	for (const zoom of [3, 0.9]) expect(round(place(zoomed(from, 0.7, zoom, [0.3, 0.6]), 0.7, ...spot))).toEqual([0.3, 0.6]);
	expect(zoomed(from, 0.7, 99).zoom).toBe(MAX);
	expect(zoomed(from, 0.7, 0).zoom).toBe(MIN);
});
it('merkt, ob etwas frei bleibt, und behält die Farbe dahinter', () => {
	expect([MIDDLE, { x: 50, y: 25, zoom: 1 }].map((c) => hasGap(c, 0.5))).toEqual([false, false]);
	expect([{ x: 50, y: 20, zoom: 1 }, { x: 50, y: 50, zoom: 0.9 }].map((c) => hasGap(c, 0.5))).toEqual([true, true]);
	const c = cropOf({ x: 50, y: 50, zoom: 1, color: '#102030' });
	expect(tidy(snapped(zoomed(moved(c, 1, 0.2, 0), 1, 2), 1))?.color).toBe('#102030');
	expect(tidy(c)).toEqual(c);
	expect(cropOf({ color: 'url(x)' }).color).toBeUndefined();
});
it('dicht am Rand oder an der Mitte rastet es ein, sonst nicht', () => {
	expect(snapped({ x: 51, y: 49, zoom: 1 }, 1)).toEqual(MIDDLE);
	expect(snapped({ x: 50, y: 26, zoom: 1 }, 0.5)).toEqual({ x: 50, y: 25, zoom: 1 });
	expect(snapped({ x: 50, y: 74, zoom: 1 }, 0.5)).toEqual({ x: 50, y: 75, zoom: 1 });
	expect(snapped({ x: 45, y: 30, zoom: 1 }, 1)).toEqual({ x: 45, y: 30, zoom: 1 });
});
