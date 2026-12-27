import { expect, it } from 'vitest';
import { ARRIVE, DEPART, MORPH, morph, pick, type Dot, type Pose } from '../src/lib/particles/motion';
import { followEdges, sample, withoutBackground, type Pixels } from '../src/lib/particles/sample';
import { heartOf, SUBJECTS, subjectsIn, withoutSpecks } from '../src/lib/particles/subject';
import { chosen, itemsOf, showOf, type Fx } from '../src/lib/particles/types';

/** Grauer Grund mit einem roten Kasten von 20/10 bis 59/39 */
function picture(alpha = false): Pixels {
	const [width, height] = [80, 50];
	const data = new Uint8ClampedArray(width * height * 4);
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const on = x >= 20 && x < 60 && y >= 10 && y < 40;
			data.set(on ? [220, 40, 30, 255] : [120, 120, 124, alpha ? 0 : 255], (y * width + x) * 4);
		}
	return { data, width, height };
}
const dots: Dot[] = Array.from({ length: 200 }, (_, i) => ({ x: Math.sin(i) * 490, y: Math.cos(i * 3) * 195, z: 0, a: 1, kind: 0, size: 3, phase: i % 6, delay: 0.65 + 512 / 1250, dx: 400 * Math.sin(i * 7), dy: 200 * Math.cos(i * 5), dz: 200 * Math.sin(i), n: (i * 0.618034) % 1, m: (i * 0.75487) % 1, arm: i % 30, noise: Math.sin(i * 7) }));
const home = (d: Dot): Pose => ({ x: d.x, y: d.y, z: d.z, o: 1, f: 1, g: 0 });

it.each(Object.entries(ARRIVE))('%s endet genau im Bild', (_, [seconds, move]) => {
	for (const d of dots) {
		const p = home(d);
		move(d, seconds, p);
		expect(Math.hypot(p.x - d.x, p.y - d.y, p.z - d.z)).toBeLessThan(2);
		expect(p.o).toBeGreaterThan(0.97);
	}
});
it.each(Object.entries(DEPART).filter(([n]) => n !== 'stay'))('%s beginnt im Bild und lässt nichts übrig', (_, [seconds, move]) => {
	for (const d of dots) {
		const [a, b] = [home(d), home(d)];
		move(d, 0, a);
		move(d, seconds + 0.35, b);
		expect(Math.hypot(a.x - d.x, a.y - d.y)).toBeLessThan(2);
		expect(b.o).toBeLessThan(0.05);
	}
});
it('verwandelt ein Bild ins andere', () => {
	const p = home(dots[3]);
	morph(dots[9], dots[3], 0, p);
	expect(p.x).toBeCloseTo(dots[9].x);
	morph(dots[9], dots[3], MORPH, p);
	expect(p.x).toBeCloseTo(dots[3].x);
});
it('mischt, ohne sich zu wiederholen oder stehen zu bleiben', () => {
	for (let r = 0; r < 1; r += 0.05) expect(['stay', 'fall']).not.toContain(pick(DEPART, 'fall', () => r));
});

it('findet das Motiv im Bild und behält seine Farben', () => {
	for (const mode of ['auto', 'edge', 'contrast', 'color'] as const) {
		const got = sample(picture(), { mode, level: 15, count: 500 })!;
		got.box.forEach((v, i) => expect(Math.abs(v - [20, 10, 59, 39][i])).toBeLessThanOrEqual(1));
		expect(got.points.length).toBe(3000);
	}
	const { points } = sample(picture(), { mode: 'color', level: 15, count: 500 })!;
	expect(points[3]).toBeGreaterThan(0.8);
});
it('nimmt beim freigestellten Bild nur das Motiv', () => {
	expect(sample(picture(true), { level: 15, count: 300, cut: true })!.box).toEqual([20, 10, 59, 39]);
	const empty = picture(true);
	empty.data.fill(0);
	expect(sample(empty, { level: 15, count: 300, cut: true })).toBeUndefined();
});
it('entfernt einfarbigen Hintergrund ohne Internet', () => {
	const mask = withoutBackground(picture());
	expect(mask.reduce((a, b) => a + b, 0)).toBe(40 * 30);
	expect([mask[0], mask[25 * 80 + 40]]).toEqual([0, 1]);
});
it('nennt das größte Motiv zuerst und lässt Flecken weg', () => {
	const classes = new Uint8Array(1000);
	classes.fill(8, 100, 500);
	classes.fill(15, 500, 600);
	classes.fill(12, 600, 602);
	expect(subjectsIn({ classes }).map((i) => SUBJECTS[i])).toEqual(['Katze', 'Person']);
	expect([...withoutSpecks(Uint8Array.from([1, 1, 1, 0, 0, 1, 1, 1, 0, 1]), 5, 0.4)]).toEqual([1, 1, 1, 0, 0, 1, 1, 1, 0, 0]);
});
it('zeigt nur den gewählten Bereich', () => {
	expect(itemsOf(undefined)).toEqual([{ motif: 'eye' }]);
	const fx: Fx = { one: { image: { image: 'a.webp' }, motif: { motif: 'home' }, text: { text: 'Hallo' } }, items: [{ motif: 'eye' }, { motif: 'clock' }] };
	expect(itemsOf({ ...fx, show: 'image' })).toEqual([{ image: 'a.webp' }]);
	expect(itemsOf({ ...fx, show: 'motif' })).toEqual([{ motif: 'home' }]);
	expect(itemsOf({ ...fx, show: 'clock' })).toEqual([{ motif: 'clock' }]);
	expect(itemsOf({ ...fx, show: 'mix' })).toEqual(fx.items);
	expect(chosen(fx).length).toBe(4);
});
it('zeigt nichts anderes, solange im Bereich etwas fehlt', () => {
	expect(itemsOf({ show: 'image' })).toEqual([]);
	expect(itemsOf({ show: 'text', one: { text: { text: ' ' } } })).toEqual([]);
});
it('versteht die gemischte Liste aus 0.9.29', () => {
	expect(itemsOf({ items: [{ motif: 'eye' }, { image: 'a.webp' }] })).toEqual([{ image: 'a.webp' }]);
	expect(showOf({ items: [{ text: 'Hallo' }] })).toBe('text');
	expect(itemsOf({ items: [{ motif: 'home' }, { text: 'Hallo' }] }).length).toBe(2);
});
it('zeigt auch in fast schwarzen Flächen Zeichnung', () => {
	// Dunkles Fell mit etwas hellerem Streifen, daneben ein weißer Fleck
	const p = picture(true);
	for (let i = 0; i < 80 * 50; i++) if (p.data[i * 4 + 3]) p.data.set(i % 80 > 50 ? [245, 245, 245] : i % 80 > 33 && i % 80 < 38 ? [34, 34, 34] : [14, 14, 14], i * 4);
	const { points } = sample(p, { level: 15, count: 600, cut: true })!;
	const seen = { fur: [] as number[], stripe: [] as number[], white: [] as number[] };
	for (let i = 0; i < points.length; i += 6) {
		const [x, y] = [Math.round(points[i]), points[i + 1]];
		if (y < 13 || y > 36) continue;
		if (x > 24 && x < 31) seen.fur.push(points[i + 2]);
		if (x > 33 && x < 38) seen.stripe.push(points[i + 2]);
		if (x > 53 && x < 57) seen.white.push(points[i + 2]);
	}
	const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
	expect(seen.fur.length).toBeGreaterThan(5);
	expect(avg(seen.stripe)).toBeGreaterThan(avg(seen.fur) + 0.05);
	expect(avg(seen.white)).toBeGreaterThan(avg(seen.stripe) + 0.2);
});
it('zieht eine grobe Maske an die Kante im Foto', () => {
	const p = picture();
	const rough = new Uint8Array(80 * 50).map((_, i) => (i % 80 >= 18 && i % 80 < 62 && i >= 8 * 80 && i < 42 * 80 ? 1 : 0));
	const wrong = (m: Uint8Array) => m.reduce((n, v, i) => n + (v !== (p.data[i * 4] === 220 ? 1 : 0) ? 1 : 0), 0);
	expect(wrong(followEdges(rough, p, 4))).toBeLessThan(wrong(rough) / 2);
});
it('tippt mitten auf das gefundene Motiv', () => {
	const classes = new Uint8Array(80 * 50).map((_, i) => (i % 80 >= 20 && i % 80 < 60 && i >= 10 * 80 && i < 40 * 80 ? 8 : 0));
	const [x, y] = heartOf({ classes, width: 80, height: 50 }, 8);
	expect(x > 0.4 && x < 0.6 && y > 0.4 && y < 0.6).toBe(true);
});
