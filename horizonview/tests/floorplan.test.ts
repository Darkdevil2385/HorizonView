import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
	const g = globalThis as any;
	g.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
	g.matchMedia ??= () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
	g.location ??= { href: 'http://localhost/', search: '', hash: '', pathname: '/', origin: 'http://localhost' };
});

import { box, SHAPES } from '../src/cards/floorplan/furniture';
import { angleTo, cornersOf, dropRoom, frameOf, imageAt, imageBox, lookOf, resizeItem, sizeAt, textOf, type Backdrop, type Item } from '../src/cards/floorplan/plan';
import { addCorner, areaOf, boundsOf, ends, inside, leaf, middle, moveCorner, moveEdge, moveRoom, moveWall, nearWall, notch, onLine, rect, reshape, resizeRoom, roomAt, snapBy, tidy, turned, wallsOf, type Floor, type Opening, type PlanRoom, type Point } from '../src/cards/floorplan/plan';
import { floorsOf, missing, pack, spread, startPlan, windowsFor } from '../src/cards/floorplan/start';
import { FLAT, show, TILTED, warmth, windowOf } from '../src/cards/floorplan/view';

const room = (id: string, x: number, y: number, w: number, h: number, rest: Partial<PlanRoom> = {}): PlanRoom => ({ id, points: rect(x, y, w, h), ...rest });
const opening = (rest: Partial<Opening>): Opening => ({ id: 'o', kind: 'window', x: 0, y: 0, a: 0, len: 100, ...rest });
const plan = (rooms: PlanRoom[], openings: Opening[] = [], things: Floor['things'] = []): Floor => ({ id: 'f', name: 'EG', rooms, openings, things });
const L: Point[] = [[0, 0], [600, 0], [600, 200], [300, 200], [300, 500], [0, 500]];
const length = (list: { a: Point; b: Point }[]) => Math.round(list.reduce((n, w) => n + Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1]), 0));

describe('Formen', () => {
	it('rechnet Fläche und Lage', () => {
		expect(areaOf(rect(0, 0, 500, 400))).toBe(20);
		expect(areaOf(L)).toBe(21);
		expect(inside([400, 400], L)).toBe(false);
		expect(inside([100, 400], L)).toBe(true);
		expect(onLine([50, 30], [0, 0], [100, 0])).toMatchObject({ x: 50, y: 0, far: 30 });
	});
	it('beschriftet auch Räume über Eck im Raum und weicht Geräten aus', () => {
		expect(middle(rect(0, 0, 400, 300))).toEqual([200, 150]);
		expect(inside(middle(L), L)).toBe(true);
		const at = middle(rect(0, 0, 400, 300), [[200, 150]]);
		expect(Math.hypot(at[0] - 200, at[1] - 150)).toBeGreaterThan(60);
		expect(inside(at, rect(0, 0, 400, 300))).toBe(true);
	});
	it('verschiebt Kanten und Ecken und behält rechte Winkel', () => {
		expect(moveEdge(rect(0, 0, 400, 300), 1, 50, 999)).toEqual(rect(0, 0, 450, 300));
		expect(moveCorner(rect(0, 0, 400, 300), 2, [500, 350])).toEqual(rect(0, 0, 500, 350));
		expect(moveCorner(rect(0, 0, 400, 300), 2, [500, 350], false)[1]).toEqual([400, 0]);
	});
	it('schneidet eine Ecke aus und räumt wieder auf', () => {
		const cut = notch(rect(0, 0, 500, 500), 2);
		expect(cut).toHaveLength(6);
		expect(areaOf(cut)).toBeCloseTo(21);
		expect(tidy(addCorner(rect(0, 0, 400, 300), 0))).toEqual(rect(0, 0, 400, 300));
		expect(boundsOf(resizeRoom(cut, 600, 400))).toEqual({ x: 0, y: 0, w: 600, h: 400 });
	});
	it('rastet erst an Nachbarn, dann am Raster ein', () => {
		expect(snapBy([397], [400], 11)).toBe(3);
		expect(snapBy([384], [400], 11)).toBe(-4);
		expect(snapBy([], [], 11)).toBe(0);
	});
});

describe('Wände', () => {
	const two = [room('a', 0, 0, 400, 300), room('b', 400, 0, 300, 300)];
	it('zeichnet gemeinsame Wände einmal', () => {
		const walls = wallsOf(two);
		expect(walls.filter((w) => !w.outer)).toHaveLength(1);
		expect(length(walls.filter((w) => !w.outer))).toBe(300);
		expect(length(walls.filter((w) => w.outer))).toBe(2000);
	});
	it('lässt Öffnungen frei', () => {
		expect(length(wallsOf(two, [opening({ x: 200, y: 0, len: 120 })]))).toBe(2180);
		// Tür in der Zwischenwand, die Wand steht senkrecht
		expect(length(wallsOf(two, [opening({ kind: 'door', x: 400, y: 150, a: 90, len: 90 })]).filter((w) => !w.outer))).toBe(210);
		// Eine Öffnung quer zur Wand schneidet nichts weg
		expect(length(wallsOf(two, [opening({ x: 200, y: 0, a: 90 })]))).toBe(2300);
	});
	it('kommt mit schrägen Wänden zurecht', () => {
		const tri: PlanRoom = { id: 't', points: [[0, 0], [300, 0], [0, 400]] };
		expect(length(wallsOf([tri]))).toBe(1200);
		const at = nearWall([tri], [160, 210], 100)!;
		expect(at.far).toBeLessThan(15);
		expect(length(wallsOf([tri], [opening({ x: at.x, y: at.y, a: at.a })]))).toBe(1100);
	});
	it('hält Fenster ganz auf der Wand', () => {
		expect(nearWall(two, [5, 4], 120)).toMatchObject({ a: 0, x: 60, y: 0 });
	});
	it('öffnet Türen in die richtige Richtung', () => {
		const [hinge, tip] = leaf(opening({ kind: 'door', x: 100, y: 0 }), 1);
		expect(hinge).toEqual([50, 0]);
		expect(tip[1]).toBeLessThan(-90);
		expect(leaf(opening({ kind: 'door', x: 100, y: 0, swap: true }), 1)[1][1]).toBeGreaterThan(90);
		expect(leaf(opening({ kind: 'door', x: 100, y: 0, flip: true }), 0)).toEqual([...ends(opening({ x: 100, y: 0 }))].reverse());
	});
});

describe('Umbauen', () => {
	it('nimmt Geräte und eigene Fenster beim Verschieben mit', () => {
		const f = plan([room('a', 0, 0, 400, 300), room('b', 400, 0, 300, 300)], [opening({ id: 'w', x: 200, y: 0 }), opening({ id: 'd', kind: 'door', x: 400, y: 100, a: 90 })], [{ id: 'x', x: 100, y: 100 }, { id: 'y', x: 500, y: 100 }]);
		moveRoom(f, 'a', -50, 20);
		expect(f.openings.map((o) => [o.x, o.y])).toEqual([[150, 20], [400, 100]]);
		expect(f.things.map((x) => x.x)).toEqual([50, 500]);
		expect(boundsOf(f.rooms[0].points)).toMatchObject({ x: -50, y: 20 });
	});
	it('lässt Fenster an der Wand, wenn sich die Form ändert', () => {
		const f = plan([room('a', 0, 0, 400, 300)], [opening({ x: 400, y: 150, a: 90 })]);
		reshape(f, 'a', rect(0, 0, 500, 300));
		expect(f.openings[0]).toMatchObject({ x: 500, y: 150, a: 90 });
	});
	it('verschiebt eine Wand mit allen Nachbarn und Türen', () => {
		// Links ein Raum, rechts zwei übereinander, unten einer, der die Wand nicht berührt
		const f = plan([room('a', 0, 0, 400, 300), room('b', 400, 0, 300, 100), room('c', 400, 100, 300, 200), room('d', 0, 300, 700, 200)], [opening({ kind: 'door', x: 400, y: 200, a: 90 })]);
		const changed = moveWall(f, 'a', 1, 60, 5);
		expect(changed.map((r) => r.id).sort()).toEqual(['a', 'b', 'c']);
		expect(boundsOf(f.rooms[0].points).w).toBe(460);
		expect(boundsOf(f.rooms[2].points)).toEqual({ x: 460, y: 100, w: 240, h: 200 });
		expect(f.openings[0]).toMatchObject({ x: 460, y: 200 });
		expect(boundsOf(f.rooms[3].points).w).toBe(700);
	});
	it('dreht alles gemeinsam', () => {
		const f = plan([room('a', 0, 0, 400, 300)], [opening({ x: 200, y: 0 })], [{ id: 'x', x: 100, y: 50 }]);
		const r = turned(f, 1);
		expect(boundsOf(r.rooms[0].points)).toMatchObject({ w: 300, h: 400 });
		expect(length(wallsOf(r.rooms, r.openings))).toBe(1300);
		expect(roomAt(r.rooms, [r.things[0].x, r.things[0].y])?.id).toBe('a');
		expect(turned(f, 4)).toBe(f);
		expect(f.things[0].x).toBe(100);
	});
});

describe('Anfang aus Home Assistant', () => {
	const areas = [['wohn', 'Wohnzimmer'], ['kueche', 'Küche'], ['bad', 'Bad'], ['garten', 'Garten'], ['leer', 'Lager']].map(([area_id, name]) => ({ area_id, name }));
	const entry = (entity_id: string, area_id: string) => [entity_id, { entity_id, area_id }] as const;
	const registry = new Map([entry('light.decke', 'wohn'), entry('light.steh', 'wohn'), entry('binary_sensor.fenster', 'wohn'), entry('cover.rollo', 'wohn'), entry('light.kueche', 'kueche'), entry('binary_sensor.tuer', 'kueche'), entry('light.bad', 'bad'), entry('light.garten', 'garten')]) as any;
	const cls: Record<string, string> = { 'binary_sensor.fenster': 'window', 'binary_sensor.tuer': 'door', 'cover.rollo': 'shutter' };
	const get = (id: string) => ({ entity_id: id, state: 'off', attributes: { device_class: cls[id] } }) as any;
	const t = (s: string) => s;

	it('legt Räume lückenlos nebeneinander', () => {
		const list = pack([28, 13, 9, 16, 8].map((size) => ({ size })), { x: 0, y: 0, w: 1000, h: 740 });
		expect(Math.round(list.reduce((n, r) => n + r.box.w * r.box.h, 0))).toBe(740_000);
		const inner = wallsOf(list.map((r, i) => ({ id: String(i), points: rect(r.box.x, r.box.y, r.box.w, r.box.h) })));
		expect(length(inner.filter((w) => w.outer))).toBe(3480);
	});
	it('nimmt nur Räume mit Geräten, ohne Garten', () => {
		const [f, ...rest] = startPlan(areas as any, registry, get, t);
		expect(rest).toHaveLength(0);
		expect(f.rooms.map((r) => r.area)).toEqual(['wohn', 'kueche', 'bad']);
		expect(f.things.map((x) => x.entity).sort()).toEqual(['light.bad', 'light.decke', 'light.kueche', 'light.steh']);
		for (const x of f.things) expect(roomAt(f.rooms, [x.x, x.y])?.area).toBe(registry.get(x.entity!).area_id);
	});
	it('setzt Fenster und Rollo zusammen an eine Außenwand', () => {
		const [f] = startPlan(areas as any, registry, get, t);
		expect(f.openings.find((o) => o.kind === 'window')).toMatchObject({ entity: 'binary_sensor.fenster', cover: 'cover.rollo' });
		expect(f.openings.find((o) => o.kind === 'door')).toMatchObject({ entity: 'binary_sensor.tuer' });
		expect(length(wallsOf(f.rooms).filter((w) => w.outer)) - length(wallsOf(f.rooms, f.openings).filter((w) => w.outer))).toBe(f.openings.reduce((n, o) => n + o.len, 0));
		expect(windowsFor(f, [f], f.rooms[0], registry, get)).toHaveLength(0);
		expect(missing([f], f.rooms[0], registry)).toHaveLength(0);
	});
	it('trennt Stockwerke nach Home Assistant', () => {
		const list = areas.map((a, i) => ({ ...a, floor_id: i === 2 ? 'obergeschoss' : 'erdgeschoss' }));
		expect(floorsOf(list as any, registry, t).map((f) => [f.name, f.areas.length])).toEqual([['Erdgeschoss', 2], ['Obergeschoss', 1]]);
	});
	it('fängt ohne Bereiche mit einem Zimmer an', () => {
		const [f] = startPlan([], new Map(), get, t);
		expect(f.rooms).toHaveLength(1);
	});
	it('verteilt Geräte im Raum', () => {
		const at = spread(rect(0, 0, 500, 400), 6);
		expect(new Set(at.map(String)).size).toBe(6);
		expect(at.every((p) => inside(p, rect(0, 0, 500, 400)))).toBe(true);
	});
});

describe('Ansicht', () => {
	it('hebt in der schrägen Ansicht an und passt alles in den Ausschnitt', () => {
		expect(show(FLAT, [10, 20], 50)).toEqual([10, 20]);
		expect(show(TILTED, [0, 0], 100)[1]).toBe(-80);
		const b = windowOf(TILTED, { x: 0, y: 0, w: 900, h: 600 });
		for (const p of [[0, 0], [900, 0], [900, 600], [0, 600]] as Point[]) {
			const [x, y] = show(TILTED, p, 95);
			expect(x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h).toBe(true);
		}
	});
	it('färbt kalt blau und warm rot', () => {
		expect(warmth(10)).toBe('hsl(215 75% 55%)');
		expect(warmth(30)).toBe('hsl(5 75% 55%)');
	});
});

describe('Freie Elemente', () => {
	const item = (rest: Partial<Item>): Item => ({ id: 'i', kind: 'furniture', shape: 'sofa', x: 100, y: 100, w: 200, h: 100, ...rest });
	const round = (p: Point[]) => p.map(([x, y]) => [Math.round(x), Math.round(y)]);
	it('gehen mit dem Raum mit, außer sie sind festgestellt oder liegen woanders', () => {
		const f = plan([room('a', 0, 0, 400, 300)], [], [{ id: 't', x: 50, y: 50 }, { id: 'u', x: 60, y: 60, fixed: true }]);
		f.items = [item({ id: 'in' }), item({ id: 'fest', fixed: true }), item({ id: 'weg', x: 900 })];
		moveRoom(f, 'a', 10, 20);
		expect([...f.things, ...f.items].map((x) => [x.id, x.x, x.y])).toEqual([['t', 60, 70], ['u', 60, 60], ['in', 110, 120], ['fest', 100, 100], ['weg', 900, 100]]);
		dropRoom(f, 'a');
		expect([f.rooms.length, f.things.map((x) => x.id), f.items.map((x) => x.id)]).toEqual([0, ['u'], ['fest', 'weg']]);
	});
	it('drehen sich um ihre Mitte und brauchen ihren Platz auf der Karte', () => {
		expect(round(cornersOf(item({ a: 90 }), item({})))).toEqual([[150, 0], [150, 200], [50, 200], [50, 0]]);
		expect(frameOf({ ...plan([]), items: [item({})] })).toEqual({ x: 0, y: 50, w: 200, h: 100 });
		expect(angleTo({ x: 0, y: 0 }, [100, 0])).toBe(90);
		expect(angleTo({ x: 0, y: 0 }, [-4, -100])).toBe(0);
	});
	it('wachsen an einer Ecke, die gegenüber bleibt liegen', () => {
		expect(resizeItem(item({}), 2, [300, 200])).toEqual({ x: 150, y: 125, w: 300, h: 150 });
		for (const a of [0, 30, 90, 215]) {
			const x = item({ a });
			const bigger = { ...x, ...resizeItem(x, 1, cornersOf(x, { w: 400, h: 300 })[1]) };
			const [was, now] = [cornersOf(x, x)[3], cornersOf(bigger, bigger)[3]];
			expect(Math.hypot(was[0] - now[0], was[1] - now[1])).toBeLessThan(1.5);
		}
		const kept = resizeItem(item({}), 2, [400, 120], true);
		expect(kept.w / kept.h).toBeCloseTo(2);
		expect(resizeItem(item({}), 2, [-500, -500])).toMatchObject({ w: 10, h: 10 });
	});
	it('setzen Werte in den Text, auf Deutsch und Englisch', () => {
		expect(textOf(item({ kind: 'text', text: 'Außen' }), '7 °C')).toBe('Außen 7 °C');
		expect(textOf(item({ kind: 'text', text: '{wert} draußen' }), '7 °C')).toBe('7 °C draußen');
		expect(textOf(item({ kind: 'text', text: '{value} outside' }), '$&')).toBe('$& outside');
		expect(sizeAt(item({ kind: 'text', h: 20, text: 'Lang genug' })).w).toBeGreaterThan(80);
	});
	it('das eigene Bild lässt sich drehen und behält seine Ecke', () => {
		const image: Backdrop = { src: 'x', x: 0, y: 0, w: 1000, ratio: 0.5, keep: true };
		expect(imageBox(image)).toEqual({ x: 0, y: 0, w: 1000, h: 500 });
		const turnedImage = { ...image, ...imageAt(image, { x: 0, y: 0, w: 500 }, 1) };
		expect(imageBox(turnedImage)).toEqual({ x: 0, y: 0, w: 500, h: 1000 });
		// Beim Drehen der Karte bleibt ein Gerät an derselben Stelle des Bildes
		const f: Floor = { ...plan([], [], [{ id: 't', x: 0, y: 0 }]), image, items: [item({ a: 10 })] };
		const t = turned(f, 1);
		const b = imageBox(t.image!);
		expect([t.things[0].x, t.things[0].y].map(Math.abs)).toEqual([0, 0]);
		expect([b.x, b.y, b.w, b.h].map((v) => Math.round(v) || 0)).toEqual([-500, 0, 500, 1000]);
		expect(t.items![0].a).toBe(100);
	});
	it('zeigt Geräte wie gewünscht, Sensoren von selbst als Wert', () => {
		expect(lookOf({ id: '', x: 0, y: 0, entity: 'sensor.a' })).toEqual({ symbol: false, picture: false, name: false, value: true });
		expect(lookOf({ id: '', x: 0, y: 0, entity: 'light.a' })).toEqual({ symbol: true, picture: false, name: false, value: false });
		expect(lookOf({ id: '', x: 0, y: 0, entity: 'light.a', show: 'all' })).toEqual({ symbol: true, picture: false, name: true, value: true });
		expect(lookOf({ id: '', x: 0, y: 0, show: 'text' })).toMatchObject({ name: true, value: false });
	});
	it('jedes Möbel lässt sich in jeder Größe zeichnen', () => {
		expect(Object.keys(SHAPES).length).toBeGreaterThan(35);
		for (const [key, s] of Object.entries(SHAPES))
			for (const [w, h] of [[s.w, s.h], [20, 20], [900, 40]]) for (const p of s.draw(w, h)) expect(p.d, key).not.toMatch(/NaN|undefined|Infinity/);
		expect(box(0, 0, 10, 10)).toBe('M0 0h10v10h-10z');
	});
});
