import { describe, expect, it } from 'vitest';
import { CAT } from '$cat';
import { ANIMALS } from '$lib/assist/animals';
import { colorsOf, lightOf } from '$lib/assist/assist';
import { Comet, PATH, Sparks, type Sky } from '$lib/assist/comet';
import { blink, cloudOf, placeOf } from '$lib/assist/luna';
import { SIZE } from '$lib/assist/body';
import { fitOf, glowOf, partOf, SHEET } from '$lib/assist/own';

const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const sky = (more: Partial<Sky> = {}): Sky => ({ w: 1280, h: 800, unit: 80, speed: 300, roam: true, ...more });
const run = (c: Comet, seconds: number, o: Sky, each?: () => void) => {
	for (let i = 0; i < seconds * 60; i++) c.step(1 / 60, o), each?.();
};

describe('Lichtschweif', () => {
	it('zieht hin und her, bleibt fast immer im Bild und lenkt ohne Knick', () => {
		for (const [w, h] of [[1280, 800], [1920, 1080], [390, 800]]) for (const seed of [3, 77, 991]) {
			const [c, o] = [new Comet(seeded(seed)), sky({ w, h, unit: Math.max(46, Math.min(92, Math.min(w, h) * 0.1)), speed: Math.max(130, w * 0.24) })];
			run(c, 5, o);
			let [out, turns, last, before] = [0, 0, 0, [c.x, c.y]];
			let way = 0;
			run(c, 90, o, () => {
				const [dx, dy] = [c.x - before[0], c.y - before[1]];
				const now = Math.atan2(dy, dx);
				if (last) expect(Math.abs(Math.atan2(Math.sin(now - last), Math.cos(now - last)))).toBeLessThan(0.12);
				[last, before] = [now, [c.x, c.y]];
				if (Math.sign(dx) !== way && Math.abs(dx) > 1) [way, turns] = [Math.sign(dx), turns + 1];
				if (c.x < 0 || c.x > w || c.y < 0 || c.y > h) out++;
			});
			expect(turns).toBeGreaterThan(8);
			expect(out / 5400).toBeLessThan(0.06);
		}
	});
	it('fliegt zum Sitzplatz, wird dort zur Gestalt und bricht wieder auf', () => {
		for (const x of [120, 640, 1200]) {
			const c = new Comet(seeded(x));
			run(c, 6, sky());
			run(c, 5.5, sky({ seat: { x, y: 700 } }));
			expect(c.form).toBe(1);
			expect(Math.hypot(c.x - x, c.y - 680)).toBeLessThan(3);
			run(c, 4, sky());
			expect(c.form).toBe(0);
			expect(c.pace).toBeGreaterThan(200);
		}
	});
	it('kennt seine Bahn vom Kopf zurück', () => {
		const c = new Comet(seeded(5));
		run(c, 5, sky());
		const path = new Float32Array(PATH * 2);
		c.path(path, 2);
		expect(path[0]).toBeCloseTo(c.x * 2, 1);
		for (let i = 1; i < PATH; i++) expect(Math.hypot(path[i * 2] - path[i * 2 - 2], path[i * 2 + 1] - path[i * 2 - 1])).toBeLessThan(60);
	});
	it('verlässt das Bild, wenn er nicht fliegen soll, und ist ohne Bewegung gleich da', () => {
		const c = new Comet(seeded(9));
		run(c, 5, sky());
		run(c, 20, sky({ roam: false }));
		expect(c.away).toBe(true);
		c.jump(sky({ seat: { x: 300, y: 700 } }));
		expect([c.form, c.shown, c.away]).toEqual([1, 1, false]);
	});
	it('verliert Funken nur im Flug und nie zu viele', () => {
		const [c, sparks, path] = [new Comet(seeded(4)), new Sparks(200, seeded(8)), new Float32Array(PATH * 2)];
		run(c, 8, sky(), () => (c.path(path), sparks.step(1 / 60, c, path, 80)));
		expect(sparks.count).toBeGreaterThan(150);
		expect(sparks.count).toBeLessThanOrEqual(200);
		expect(sparks.dust.every(Number.isFinite)).toBe(true);
		run(c, 9, sky({ seat: { x: 600, y: 700 } }), () => (c.path(path), sparks.step(1 / 60, c, path, 80)));
		expect(sparks.count).toBe(0);
	});
});

describe('Sitzende Katze', () => {
	it('sitzt mit dem Schwanz auf der Kante und ragt nie aus dem Bild', () => {
		// Fenster rechts und links
		for (const [from, to, x] of [[870, 1260, 1143], [120, 510, 237]]) {
			const p = placeOf({ x, y: 400, from, to }, 80, 1280, CAT);
			expect(p.flip).toBe(false);
			expect(p.x - 64).toBeGreaterThanOrEqual(from);
			expect(p.x + 160).toBeLessThanOrEqual(to);
		}
		// Runder Knopf in der Ecke: rechts liegt der Schwanz andersherum
		expect(placeOf({ x: 1230, y: 700, from: 1200, to: 1260 }, 80, 1280, CAT)).toEqual({ x: 1216, y: 700, flip: true });
		expect(placeOf({ x: 150, y: 700, from: 120, to: 180 }, 80, 1280, CAT)).toEqual({ x: 150, y: 700, flip: false });
	});
	it('streut Punkte nur dorthin, wo das Bild hell ist', () => {
		const [w, h] = [100, 100];
		const cloud = cloudOf({ w, h, body: CAT, light: Uint8Array.from({ length: w * h }, (_, i) => (i % w < 50 ? 200 : 0)) });
		expect(cloud.length % 8).toBe(0);
		expect(cloud.length / 8).toBeGreaterThan(50_000);
		for (let i = 0; i < cloud.length; i += 8) expect(cloud[i]).toBeLessThan((627 - CAT.x) / CAT.px + 0.01);
	});
	it('blinzelt nur kurz', () => {
		const shut = Array.from({ length: 1000 }, (_, i) => blink(i / 50));
		expect(Math.max(...shut)).toBeGreaterThan(0.9);
		expect(shut.filter((v) => v > 0).length).toBeLessThan(80);
	});
	it('leuchtet in Silberblau wie abgestimmt, sonst in den gewählten Farben', () => {
		expect(lightOf(colorsOf({}))).toEqual({});
		const { low } = lightOf(colorsOf({ palette: 'own', color: '#ff0000' }));
		expect(low).toEqual([1, 0, 0]);
	});
});

describe('Eigenes Bild als Gestalt', () => {
	const image = (w: number, h: number, on: (x: number, y: number) => number[]) => Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => on((i >> 2) % w, Math.floor((i >> 2) / w))[i % 4]);
	it('passt jedes Format auf das Blatt und steht auf der Kante', () => {
		for (const [w, h] of [[100, 100], [40, 900], [900, 40], [3, 7]]) {
			const at = fitOf(w, h);
			expect(at.w / at.h).toBeCloseTo(w / h, 5);
			expect(at.x + at.w / 2).toBeCloseTo(SHEET.x, 5);
			expect(at.y + at.h).toBeCloseTo(SHEET.ground, 5);
			expect(Math.min(at.x, at.y)).toBeGreaterThanOrEqual(-1e-6);
			expect(at.x + at.w).toBeLessThanOrEqual(SIZE);
		}
	});
	it('findet das Motiv und erkennt ein Foto ohne Durchsichtiges', () => {
		const cut = image(20, 20, (x, y) => [9, 9, 9, x >= 5 && x < 12 && y >= 3 && y < 18 ? 255 : 0]);
		expect(partOf(cut, 20, 20)).toEqual({ x: 5, y: 3, w: 7, h: 15, clear: true });
		expect(partOf(image(20, 20, () => [9, 9, 9, 255]), 20, 20)).toMatchObject({ x: 0, y: 0, w: 20, h: 20, clear: false });
		expect(partOf(image(20, 20, () => [0, 0, 0, 0]), 20, 20)).toMatchObject({ w: 20, h: 20 });
	});
	it('zeigt auch ein ganz schwarzes Motiv, am Rand am hellsten', () => {
		const glow = glowOf(image(40, 40, (x, y) => [0, 0, 0, x > 9 && x < 30 && y > 9 && y < 30 ? 255 : 0]), 40, 40);
		expect(glow[0]).toBe(0);
		expect(glow[20 * 40 + 20]).toBeGreaterThan(17);
		expect(glow[20 * 40 + 10]).toBeGreaterThan(glow[20 * 40 + 20]);
		expect(cloudOf({ w: 40, h: 40, light: glow, body: CAT }).length).toBeGreaterThan(0);
	});
	it('bleibt mit seiner ganzen Breite auf dem Fenster', () => {
		const [seat, one] = [{ y: 400, from: 700, to: 1100 }, { left: 1, right: 1 }];
		expect(placeOf({ ...seat, x: 1090 }, 80, 1280, one)).toEqual({ x: 1020, y: 400, flip: false });
		expect(placeOf({ ...seat, x: 710 }, 80, 1280, one, true)).toEqual({ x: 780, y: 400, flip: true });
		expect(placeOf({ x: 1270, y: 400, from: 1240, to: 1275 }, 80, 1280, one).x).toBe(1200);
		expect(placeOf({ ...seat, x: 710 }, 80, 1280, CAT, true).x).toBe(860);
	});
});

describe('Mitgelieferte Tiere', () => {
	it('haben Maße, die auf ihr Blatt passen', () => {
		for (const [name, { src, body: b }] of Object.entries({ cat: { src: 'cat', body: CAT }, ...ANIMALS })) {
			expect(src).toContain(name);
			expect(b.x - b.left * b.px).toBeGreaterThan(0);
			expect(b.x + b.right * b.px).toBeLessThan(SIZE + 1);
			expect(b.ground - b.tall * b.px).toBeGreaterThan(-1);
			const [[x1, y1], [x2, y2]] = b.eyes!.at;
			expect(x1 < b.x && b.x < x2 && Math.max(y1, y2) < 520).toBe(true);
			if (b.tail) expect(b.tail.from + b.tail.long).toBeGreaterThan(b.right - 0.12);
		}
	});
	it('drehen sich nur mit langem Schwanz oder Körper in die Ecke', () => {
		const corner = { x: 1230, y: 700, from: 1200, to: 1260 };
		expect(Object.entries(ANIMALS).filter(([, a]) => placeOf(corner, 80, 1280, a.body).flip).map(([n]) => n).sort()).toEqual(['dog', 'stag', 'tiger']);
	});
});
