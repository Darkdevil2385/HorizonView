/** Rechnen mit Räumen, Wänden und Öffnungen. Alle Maße in Zentimetern, y zeigt nach unten. */
import type { Action } from '$lib/types';

export type Point = [x: number, y: number];
export type Ground = 'wood' | 'tiles' | 'stone' | 'grass';

export interface PlanRoom {
	id: string;
	/** Bereich aus Home Assistant */
	area?: string;
	name?: string;
	points: Point[];
	color?: string;
	ground?: Ground;
	lights?: string[];
	temperature?: string;
	humidity?: string;
	action?: Action;
}
export interface Opening {
	id: string;
	kind: 'window' | 'door' | 'gate' | 'gap';
	/** Mitte und Richtung der Wand in Grad */
	x: number;
	y: number;
	a: number;
	len: number;
	/** Kontakt, Schloss oder Tor */
	entity?: string;
	cover?: string;
	/** Anschlag auf der anderen Seite, öffnet zur anderen Seite */
	flip?: boolean;
	swap?: boolean;
}
export interface Thing {
	id: string;
	entity?: string;
	x: number;
	y: number;
	/** Leer: Symbol, bei Sensoren der Wert */
	show?: 'icon' | 'name' | 'both' | 'all' | 'text' | 'label' | 'picture';
	name?: string;
	icon?: string;
	color?: string;
	size?: number;
	/** `false`: kein Lichtschein */
	glow?: boolean;
	/** So weit reicht der Lichtschein, in Zentimetern */
	reach?: number;
	action?: Action;
	/** Bleibt stehen, auch wenn der Raum darunter wandert */
	fixed?: boolean;
}
/** Frei aufgelegt, ohne einen Raum zu brauchen. `x` und `y` sind die Mitte. */
export interface Item {
	id: string;
	kind: 'furniture' | 'text' | 'area' | 'image';
	x: number;
	y: number;
	w: number;
	/** Bei Text die Schriftgröße */
	h: number;
	/** Drehung in Grad */
	a?: number;
	/** Möbel siehe `furniture.ts`, bei Flächen `round` für einen Kreis */
	shape?: string;
	color?: string;
	/** Gerät dazu: Das Element leuchtet, wenn es an ist */
	entity?: string;
	onColor?: string;
	/** Deckkraft in Prozent */
	fade?: number;
	text?: string;
	bold?: boolean;
	/** Text auf einem Schild */
	back?: boolean;
	/** Fläche: runde Ecken, `line: false` ohne Rand */
	r?: number;
	line?: boolean;
	src?: string;
	/** Anderes Bild, wenn das Gerät an ist */
	onSrc?: string;
	name?: string;
	action?: Action;
	fixed?: boolean;
}
export interface Backdrop {
	src: string;
	x: number;
	y: number;
	w: number;
	/** Höhe zu Breite, steht fest, sobald das Bild geladen ist */
	ratio?: number;
	fade?: number;
	/** Auch auf der Karte zeigen */
	keep?: boolean;
	/** Vierteldrehungen im Uhrzeigersinn */
	turn?: number;
}
export interface Floor {
	id: string;
	name: string;
	rooms: PlanRoom[];
	openings: Opening[];
	things: Thing[];
	items?: Item[];
	image?: Backdrop;
}
export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export const GRID = 10;
/** Kleinste Seite eines Raums */
export const LEAST = 50;
export const OPENINGS: Record<Opening['kind'], { name: string; icon: string; len: number }> = {
	window: { name: 'Fenster', icon: 'mdi:window-closed-variant', len: 120 },
	door: { name: 'Tür', icon: 'mdi:door', len: 90 },
	gate: { name: 'Tor', icon: 'mdi:garage', len: 250 },
	gap: { name: 'Durchgang', icon: 'mdi:arrow-expand-horizontal', len: 120 }
};

export const onGrid = (v: number, grid = GRID) => Math.round(v / grid) * grid;
export const rect = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const next = <T>(list: T[], i: number) => list[(i + 1) % list.length];
const prev = <T>(list: T[], i: number) => list[(i - 1 + list.length) % list.length];
const same = (a: Point, b: Point, by = 1) => Math.hypot(a[0] - b[0], a[1] - b[1]) < by;

export function boundsOf(points: Point[]): Box {
	if (!points.length) return { x: 0, y: 0, w: 0, h: 0 };
	const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
	const [x, y] = [Math.min(...xs), Math.min(...ys)];
	return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
/** Fläche in Quadratmetern */
export const areaOf = (points: Point[]) => Math.abs(points.reduce((sum, p, i) => sum + p[0] * next(points, i)[1] - next(points, i)[0] * p[1], 0)) / 20_000;
export function inside([x, y]: Point, points: Point[]): boolean {
	let hit = false;
	points.forEach(([ax, ay], i) => {
		const [bx, by] = next(points, i);
		if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
	});
	return hit;
}
/** Nächster Punkt auf einer Strecke und der Abstand dorthin */
export function onLine([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): { x: number; y: number; t: number; far: number } {
	const [dx, dy] = [bx - ax, by - ay];
	const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
	const at = { x: ax + t * dx, y: ay + t * dy };
	return { ...at, t, far: Math.hypot(x - at.x, y - at.y) };
}
const toEdge = (p: Point, points: Point[]) => Math.min(...points.map((a, i) => onLine(p, a, next(points, i)).far));

/** Platz für die Beschriftung: möglichst weit weg von allen Wänden und von `avoid`, auch bei Räumen über Eck */
export function middle(points: Point[], avoid: Point[] = []): Point {
	const b = boundsOf(points);
	let best: Point = [b.x + b.w / 2, b.y + b.h / 2];
	// Schrift ist breiter als hoch, deshalb zählt der Abstand nach oben und unten doppelt
	const room = (p: Point) => (inside(p, points) ? Math.min(toEdge(p, points), ...avoid.map((a) => Math.hypot((a[0] - p[0]) / 2, a[1] - p[1]))) : -1);
	const start = room(best);
	if (points.length <= 4 && start >= 0 && !avoid.some((a) => Math.hypot((a[0] - best[0]) / 2, a[1] - best[1]) < 70)) return best;
	let far = start < 0 ? -1 : start + 5;
	for (let i = 1; i < 16; i++)
		for (let k = 1; k < 16; k++) {
			const p: Point = [b.x + (b.w * i) / 16, b.y + (b.h * k) / 16];
			const d = room(p);
			if (d > far + 1) [best, far] = [p, d];
		}
	return best;
}

/** Doppelte Punkte und solche mitten auf einer geraden Wand fallen weg */
export function tidy(points: Point[]): Point[] {
	let list = points.filter((p, i) => !same(p, next(points, i)));
	list = list.filter((p, i) => {
		const [a, b] = [prev(list, i), next(list, i)];
		return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 60;
	});
	return list.length > 2 ? list : points;
}
/** Eine Wand verschieben, die Nachbarwände werden länger oder kürzer */
export function moveEdge(points: Point[], i: number, dx: number, dy: number): Point[] {
	const [a, b] = [points[i], next(points, i)];
	const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
	const [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
	const by = dx * nx + dy * ny;
	return points.map((p, k) => (k === i || k === (i + 1) % points.length ? [Math.round(p[0] + nx * by), Math.round(p[1] + ny * by)] : p));
}
/** Eine Ecke verschieben. `square`: Rechte Winkel bleiben, die Nachbarecken gehen mit. */
export function moveCorner(points: Point[], i: number, to: Point, square = true): Point[] {
	const from = points[i];
	const out = points.map((p) => [...p] as Point);
	out[i] = [Math.round(to[0]), Math.round(to[1])];
	if (square)
		for (const k of [(i + 1) % points.length, (i - 1 + points.length) % points.length]) {
			if (Math.abs(points[k][0] - from[0]) < 1) out[k][0] = out[i][0];
			else if (Math.abs(points[k][1] - from[1]) < 1) out[k][1] = out[i][1];
		}
	return out;
}
/** Eine Ecke ausschneiden: Aus dem Rechteck wird ein Raum über Eck */
export function notch(points: Point[], i: number): Point[] {
	const [a, p, b] = [prev(points, i), points[i], next(points, i)];
	const part = (q: Point): Point => {
		const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
		const cut = Math.max(GRID * 2, onGrid(long * 0.4)) / (long || 1);
		return [Math.round(p[0] + (q[0] - p[0]) * cut), Math.round(p[1] + (q[1] - p[1]) * cut)];
	};
	const [one, two] = [part(a), part(b)];
	return [...points.slice(0, i), one, [one[0] + two[0] - p[0], one[1] + two[1] - p[1]], two, ...points.slice(i + 1)];
}
/** Ecke entfernen. Ein Raum hat mindestens drei. */
export const dropCorner = (points: Point[], i: number): Point[] => (points.length > 3 ? points.filter((_, k) => k !== i) : points);
/** Neue Ecke in der Mitte einer Wand */
export const addCorner = (points: Point[], i: number): Point[] => {
	const [a, b] = [points[i], next(points, i)];
	return [...points.slice(0, i + 1), [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)], ...points.slice(i + 1)];
};
/** Den ganzen Raum auf ein Maß bringen, links oben bleibt stehen */
export function resizeRoom(points: Point[], w: number, h: number): Point[] {
	const b = boundsOf(points);
	return points.map(([x, y]) => [Math.round(b.x + ((x - b.x) * w) / (b.w || 1)), Math.round(b.y + ((y - b.y) * h) / (b.h || 1))]);
}

/** Alle Wände eines Stockwerks, für jeden Raum einzeln */
const edges = (rooms: PlanRoom[]) => rooms.flatMap((r) => r.points.map((p, i) => ({ room: r.id, a: p, b: next(r.points, i) })));
const angleOf = (a: Point, b: Point) => ((Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 1800) / Math.PI) / 10 + 360) % 180);
export interface Spot {
	x: number;
	y: number;
	a: number;
	/** Länge der Wand */
	long: number;
	far: number;
}
/** Nächste Wand. Die Öffnung bleibt ganz auf ihr, wenn sie lang genug ist. */
export function nearWall(rooms: PlanRoom[], p: Point, len = 0): Spot | undefined {
	let best: Spot | undefined;
	for (const { a, b } of edges(rooms)) {
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (long < 20) continue;
		const at = onLine(p, a, b);
		if (best && at.far >= best.far - 0.5) continue;
		const room = Math.min(0.5, len / 2 / long);
		const t = Math.min(1 - room, Math.max(room, at.t));
		best = { x: Math.round(a[0] + t * (b[0] - a[0])), y: Math.round(a[1] + t * (b[1] - a[1])), a: angleOf(a, b), long, far: at.far };
	}
	return best;
}
export const roomAt = (rooms: PlanRoom[], p: Point) => rooms.filter((r) => inside(p, r.points)).sort((a, b) => areaOf(a.points) - areaOf(b.points))[0];
/** Räume, an deren Wand die Öffnung sitzt */
const touching = (rooms: PlanRoom[], o: Opening) => rooms.filter((r) => toEdge([o.x, o.y], r.points) < 6);

/** Alles, was im Raum steht: Geräte und freie Elemente */
const standing = (floor: Floor): (Thing | Item)[] => [...floor.things, ...(floor.items ?? [])];
/** Raum verschieben, mit allem, was darin steht und nur zu ihm gehört */
export function moveRoom(floor: Floor, id: string, dx: number, dy: number) {
	const room = floor.rooms.find((r) => r.id === id);
	if (!room || (!dx && !dy)) return;
	for (const o of floor.openings) {
		const at = touching(floor.rooms, o);
		if (at.length === 1 && at[0] === room) ((o.x += dx), (o.y += dy));
	}
	for (const x of standing(floor)) if (!x.fixed && roomAt(floor.rooms, [x.x, x.y]) === room) ((x.x += dx), (x.y += dy));
	room.points = room.points.map(([x, y]) => [x + dx, y + dy]);
}
/** Neue Form. Fenster und Türen, die nur zu diesem Raum gehören, bleiben an seiner Wand. */
export function reshape(floor: Floor, id: string, points: Point[]) {
	const room = floor.rooms.find((r) => r.id === id);
	if (!room) return;
	const own = floor.openings.filter((o) => touching(floor.rooms, o).some((r) => r === room));
	const others = floor.rooms.filter((r) => r !== room);
	room.points = points;
	for (const o of own) {
		if (touching(others, o).length) continue;
		const to = nearWall([room], [o.x, o.y], o.len);
		if (to) Object.assign(o, { x: to.x, y: to.y, a: to.a });
	}
}

/**
 * Eine Wand verschieben und alles mitnehmen, was an ihr hängt: die Räume auf der anderen Seite, Fenster und Türen.
 * Zurück kommen die Räume, die sich geändert haben.
 */
export function moveWall(floor: Floor, id: string, i: number, dx: number, dy: number): PlanRoom[] {
	const own = floor.rooms.find((r) => r.id === id);
	if (!own) return [];
	const [a, b] = [own.points[i], next(own.points, i)];
	const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
	const [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
	const by = -dx * uy + dy * ux;
	const [mx, my] = [Math.round(-uy * by), Math.round(ux * by)];
	const place = ([x, y]: Point) => ({ along: (x - a[0]) * ux + (y - a[1]) * uy, off: (y - a[1]) * ux - (x - a[0]) * uy });
	// Alle Kanten auf dieser Geraden, die lückenlos zusammenhängen
	const line = floor.rooms.flatMap((r) => {
		const points = r === own ? r.points : tidy(r.points);
		return points.flatMap((p, k) => {
			const [s, e] = [place(p), place(next(points, k))];
			return Math.abs(s.off) < 3 && Math.abs(e.off) < 3 ? [{ r, points, k, from: Math.min(s.along, e.along), to: Math.max(s.along, e.along) }] : [];
		});
	});
	const moved = new Set(line.filter((l) => l.r === own && l.k === i));
	for (let size = 0; size !== moved.size; ) {
		size = moved.size;
		for (const l of line) if (!moved.has(l) && [...moved].some((m) => Math.min(m.to, l.to) - Math.max(m.from, l.from) > 5)) moved.add(l);
	}
	for (const o of floor.openings) {
		const at = place([o.x, o.y]);
		if (Math.abs(at.off) < 6 && Math.abs(Math.sin((o.a * Math.PI) / 180) * ux - Math.cos((o.a * Math.PI) / 180) * uy) < 0.05 && [...moved].some((m) => at.along > m.from && at.along < m.to)) ((o.x += mx), (o.y += my));
	}
	const changed = [...new Set([...moved].map((m) => m.r))];
	for (const r of changed) {
		const mine = [...moved].filter((m) => m.r === r);
		const corners = new Set(mine.flatMap((m) => [m.k, (m.k + 1) % m.points.length]));
		r.points = mine[0].points.map(([x, y], k) => (corners.has(k) ? [x + mx, y + my] : [x, y]));
	}
	for (const o of floor.openings) {
		if (touching(floor.rooms, o).length) continue;
		const to = nearWall(changed, [o.x, o.y], o.len);
		if (to) Object.assign(o, { x: to.x, y: to.y, a: to.a });
	}
	return changed;
}

export interface Wall {
	a: Point;
	b: Point;
	/** Außenwand: nur auf einer Seite ein Raum */
	outer: boolean;
}
/**
 * Wände zum Zeichnen: Wo zwei Räume aneinanderstoßen, steht nur eine, und in Öffnungen steht keine.
 * Dafür liegen alle Kanten derselben Geraden auf einem Strahl und werden dort Stück für Stück gezählt.
 */
export function wallsOf(rooms: PlanRoom[], openings: Opening[] = []): Wall[] {
	interface Ray { ux: number; uy: number; off: number; cuts: [from: number, to: number][] }
	const rays: Ray[] = [];
	for (const { a, b } of edges(rooms)) {
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (long < 1) continue;
		let [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
		if (ux < -0.001 || (Math.abs(ux) <= 0.001 && uy < 0)) [ux, uy] = [-ux, -uy];
		const off = a[1] * ux - a[0] * uy;
		let ray = rays.find((r) => Math.abs(r.ux * uy - r.uy * ux) < 0.01 && Math.abs(r.off - off) < 3);
		if (!ray) rays.push((ray = { ux, uy, off, cuts: [] }));
		const [from, to] = [a[0] * ray.ux + a[1] * ray.uy, b[0] * ray.ux + b[1] * ray.uy];
		ray.cuts.push([Math.min(from, to), Math.max(from, to)]);
	}
	return rays.flatMap(({ ux, uy, off, cuts }) => {
		const holes = openings.flatMap((o): [number, number][] => {
			const [dx, dy] = [Math.cos((o.a * Math.PI) / 180), Math.sin((o.a * Math.PI) / 180)];
			if (Math.abs(dx * uy - dy * ux) > 0.02 || Math.abs(o.y * ux - o.x * uy - off) > 6) return [];
			const at = o.x * ux + o.y * uy;
			return [[at - o.len / 2, at + o.len / 2]];
		});
		const marks = [...new Set([...cuts, ...holes].flat().map((v) => Math.round(v * 10) / 10))].sort((x, y) => x - y);
		const out: (Wall & { to: number })[] = [];
		for (let i = 1; i < marks.length; i++) {
			const [from, to] = [marks[i - 1], marks[i]];
			const mid = (from + to) / 2;
			const count = cuts.filter(([p, q]) => p < mid && q > mid).length;
			if (!count || to - from < 0.5 || holes.some(([p, q]) => p < mid && q > mid)) continue;
			const last = out.at(-1);
			const point = (s: number): Point => [s * ux - off * uy, s * uy + off * ux];
			if (last && last.outer === (count === 1) && Math.abs(last.to - from) < 0.5) Object.assign(last, { b: point(to), to });
			else out.push({ a: point(from), b: point(to), outer: count === 1, to });
		}
		return out.map(({ a, b, outer }) => ({ a, b, outer }));
	});
}
/** Gehört die Wand zu diesem Raum? */
export const touches = (room: PlanRoom, w: Wall) => toEdge([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], room.points) < 3;
/** Enden einer Öffnung */
export function ends(o: Pick<Opening, 'x' | 'y' | 'a' | 'len'>): [Point, Point] {
	const [dx, dy] = [(Math.cos((o.a * Math.PI) / 180) * o.len) / 2, (Math.sin((o.a * Math.PI) / 180) * o.len) / 2];
	return [[o.x - dx, o.y - dy], [o.x + dx, o.y + dy]];
}
/** Türblatt: Angel und Ende, `open` von 0 bis 1 */
export function leaf(o: Opening, open: number): [Point, Point] {
	const [p, q] = ends(o);
	const [hinge, tip] = o.flip ? [q, p] : [p, q];
	const turn = open * 80 * (Math.PI / 180) * (o.flip ? 1 : -1) * (o.swap ? -1 : 1);
	const [dx, dy] = [tip[0] - hinge[0], tip[1] - hinge[1]];
	return [hinge, [hinge[0] + dx * Math.cos(turn) - dy * Math.sin(turn), hinge[1] + dx * Math.sin(turn) + dy * Math.cos(turn)]];
}

/**
 * Kanten rasten an den Kanten anderer Räume ein, sonst am Raster.
 * `values`: Kanten, die sich gerade bewegen. Zurück kommt, um wie viel verschoben wird.
 */
export function snapBy(values: number[], lines: number[], reach: number, grid = GRID): number {
	let best: number | undefined;
	for (const v of values) for (const l of lines) if (Math.abs(l - v) <= reach && (best === undefined || Math.abs(l - v) < Math.abs(best))) best = l - v;
	return best ?? (values.length ? onGrid(values[0], grid) - values[0] : 0);
}
export const linesOf = (rooms: PlanRoom[], without?: string): { x: number[]; y: number[] } => {
	const points = rooms.filter((r) => r.id !== without).flatMap((r) => r.points);
	return { x: [...new Set(points.map((p) => p[0]))], y: [...new Set(points.map((p) => p[1]))] };
};

/** Raum löschen. Was in ihm steht, geht mit, außer es ist festgestellt. */
export function dropRoom(floor: Floor, id: string) {
	const room = floor.rooms.find((r) => r.id === id);
	const stays = (x: Thing | Item) => x.fixed || roomAt(floor.rooms, [x.x, x.y]) !== room;
	floor.things = floor.things.filter(stays);
	if (floor.items) floor.items = floor.items.filter(stays);
	floor.rooms = floor.rooms.filter((x) => x !== room);
	floor.openings = floor.openings.filter((o) => (nearWall(floor.rooms, [o.x, o.y])?.far ?? 99) < 6);
}

/** Was von einem Gerät zu sehen ist */
export function lookOf(x: Thing): { symbol: boolean; picture: boolean; name: boolean; value: boolean } {
	const show = x.show ?? (!x.icon && x.entity?.startsWith('sensor.') ? 'text' : 'icon');
	const value = ['both', 'all', 'text'].includes(show);
	return { symbol: show !== 'text' && show !== 'label', picture: show === 'picture', name: show === 'name' || show === 'all' || show === 'label' || (value && !x.entity), value: value && Boolean(x.entity) };
}

// ---------- Freie Elemente ----------
const spin = ([x, y]: Point, a = 0): Point => {
	const [s, c] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
	return [x * c - y * s, x * s + y * c];
};
/** Breite eines Textes, gut geschätzt */
export const wideOf = (text: string, size: number) => Math.max(size, [...text].reduce((sum, c) => sum + (/[il.,:;|!' ]/.test(c) ? 0.32 : /[mwMWA-ZÄÖÜ%€]/.test(c) ? 0.74 : 0.57), 0) * size);
const VALUE = /\{(?:wert|value)\}/i;
export const asksValue = (x: Item) => x.kind === 'text' || VALUE.test(x.text ?? '');
/** `{wert}` steht für den Wert des Geräts, sonst kommt er ans Ende */
export const textOf = (x: Item, value = '') => (VALUE.test(x.text ?? '') ? x.text!.replace(VALUE, () => value) : [x.text, x.kind === 'text' ? value : ''].filter(Boolean).join(' '));
/** Größe zum Anfassen, bei Text aus dem Inhalt */
export const sizeAt = (x: Item, value = ''): { w: number; h: number } => (x.kind === 'text' ? { w: wideOf(textOf(x, value), x.h) + x.h * 0.7, h: x.h * 1.44 } : { w: x.w, h: x.h });
/** Ecken im Uhrzeigersinn ab links oben */
export function cornersOf(x: Pick<Item, 'x' | 'y' | 'a'>, { w, h }: { w: number; h: number }): Point[] {
	return rect(-w / 2, -h / 2, w, h).map((p) => spin(p, x.a)).map(([px, py]) => [x.x + px, x.y + py]);
}
/** An einer Ecke ziehen: Die Ecke gegenüber bleibt liegen. `keep`: Verhältnis behalten */
export function resizeItem(x: Item, corner: number, to: Point, keep = false, least = 10): Pick<Item, 'x' | 'y' | 'w' | 'h'> {
	const far = cornersOf(x, x)[(corner + 2) % 4];
	const [dx, dy] = spin([to[0] - far[0], to[1] - far[1]], -(x.a ?? 0));
	const [sx, sy] = [corner === 0 || corner === 3 ? -1 : 1, corner < 2 ? -1 : 1];
	let [w, h] = [Math.max(least, onGrid(dx * sx, 5)), Math.max(least, onGrid(dy * sy, 5))];
	if (keep) {
		const by = Math.max(w / x.w, h / x.h, least / Math.min(x.w, x.h));
		[w, h] = [Math.round(x.w * by), Math.round(x.h * by)];
	}
	const [mx, my] = spin([(sx * w) / 2, (sy * h) / 2], x.a);
	return { x: Math.round(far[0] + mx), y: Math.round(far[1] + my), w, h };
}
/** Winkel vom Element zum Finger, der Griff sitzt oben */
export const angleTo = (x: Pick<Item, 'x' | 'y'>, [px, py]: Point, step = 15) => (onGrid((Math.atan2(py - x.y, px - x.x) * 180) / Math.PI + 90, step) + 360) % 360;

/** Platz des Bildes, auch wenn es gedreht ist */
export function imageBox(i: Backdrop): Box {
	const [w, h] = [i.w, i.w * (i.ratio ?? 1)];
	if (!((i.turn ?? 0) % 2)) return { x: i.x, y: i.y, w, h };
	return { x: i.x + (w - h) / 2, y: i.y + (h - w) / 2, w: h, h: w };
}
/** Bild an eine Stelle legen, `w` ist die sichtbare Breite */
export function imageAt(i: Backdrop, at: Pick<Box, 'x' | 'y' | 'w'>, turn = i.turn ?? 0): Pick<Backdrop, 'x' | 'y' | 'w' | 'turn'> {
	const ratio = i.ratio ?? 1;
	const flat = !(turn % 2);
	const w = flat ? at.w : at.w / ratio;
	const [wide, high] = flat ? [w, w * ratio] : [w * ratio, w];
	return { x: Math.round(at.x + (wide - w) / 2), y: Math.round(at.y + (high - w * ratio) / 2), w: Math.round(w), turn: turn || undefined };
}
export const imageTurn = (i: Backdrop) => (i.turn ? `rotate(${i.turn * 90} ${i.x + i.w / 2} ${i.y + (i.w * (i.ratio ?? 1)) / 2})` : undefined);

/** Fläche, die ein Stockwerk braucht */
export function frameOf(floor: Pick<Floor, 'rooms' | 'openings' | 'things' | 'items' | 'image'>): Box {
	const b = floor.image?.keep && floor.image.ratio ? imageBox(floor.image) : undefined;
	const image = b ? rect(b.x, b.y, b.w, b.h) : [];
	const points = [...floor.rooms.flatMap((r) => r.points), ...image, ...(floor.items ?? []).flatMap((x) => cornersOf(x, sizeAt(x))), ...floor.things.map((x) => [x.x, x.y] as Point)];
	return points.length ? boundsOf(points) : { x: 0, y: 0, w: 1000, h: 700 };
}

/** Grundriss um Vierteldrehungen im Uhrzeigersinn gedreht */
export function turned(floor: Floor, quarters: number): Floor {
	const n = ((Math.round(quarters) % 4) + 4) % 4;
	if (!n) return floor;
	const turn = ([x, y]: Point): Point => (n === 1 ? [-y, x] : n === 2 ? [-x, -y] : [y, -x]);
	const at = <T extends { x: number; y: number }>(o: T): T => {
		const [x, y] = turn([o.x, o.y]);
		return { ...o, x, y };
	};
	const spun = <T extends { x: number; y: number; a?: number }>(o: T): T => ({ ...at(o), a: ((o.a ?? 0) + n * 90) % 360 });
	let image = floor.image;
	if (image) {
		const [w, h] = [image.w, image.w * (image.ratio ?? 1)];
		const [cx, cy] = turn([image.x + w / 2, image.y + h / 2]);
		image = { ...image, x: cx - w / 2, y: cy - h / 2, turn: ((image.turn ?? 0) + n) % 4 };
	}
	return { ...floor, image, rooms: floor.rooms.map((r) => ({ ...r, points: r.points.map(turn) })), openings: floor.openings.map(spun), things: floor.things.map(at), items: floor.items?.map(spun) };
}
/** Länge zum Lesen: 4,20 m */
export const meters = (cm: number, locale?: string) => `${(cm / 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 })} m`;
