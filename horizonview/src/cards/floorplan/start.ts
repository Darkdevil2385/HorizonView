/** Ein Anfang ohne Zeichnen: Aus den Bereichen in Home Assistant wird ein Grundriss, den man nur noch zurechtzieht */
import type { HassEntity } from 'home-assistant-js-websocket';
import type { Area, EntityEntry } from '$lib/ha/ha.svelte';
import { domainOf } from '$lib/ha/format';
import { newId } from '$lib/layout/tree';
import { floorOf, OUTSIDE } from '../house/logic';
import { roomEntities } from '../room/logic';
import { boundsOf, inside, middle, nearWall, onGrid, OPENINGS, rect, touches, wallsOf, type Box, type Floor, type Opening, type PlanRoom, type Point, type Thing } from './plan';

type Get = (id: string) => HassEntity | undefined;
type Registry = Map<string, EntityEntry>;

/** Wohnzimmer sind größer als Bäder. Angaben in Quadratmetern. */
export const sizeOf = (name: string) => (/wohn|living|lounge/i.test(name) ? 28 : /flur|diele|gang|treppe|hall|corridor|stairs/i.test(name) ? 8 : /wc|toilet|abstell|kammer|storage|closet/i.test(name) ? 4 : /bad(?!en)|bath|dusch|hauswirt|wasch|laundry|utility/i.test(name) ? 9 : /küche|kueche|kitchen|büro|buero|arbeit|office/i.test(name) ? 13 : 16);

/** Räume lückenlos in ein Haus legen: immer an der längeren Seite teilen, bis jeder seinen Platz hat */
export function pack<T extends { size: number }>(list: T[], box: Box): (T & { box: Box })[] {
	if (!list.length) return [];
	if (list.length === 1) return [{ ...list[0], box }];
	const all = list.reduce((sum, r) => sum + r.size, 0);
	let [cut, best, sum] = [1, Infinity, 0];
	list.slice(0, -1).forEach((r, i) => {
		sum += r.size;
		if (Math.abs(sum - all / 2) < best) [cut, best] = [i + 1, Math.abs(sum - all / 2)];
	});
	const share = list.slice(0, cut).reduce((s, r) => s + r.size, 0) / all;
	const wide = box.w >= box.h;
	const at = onGrid((wide ? box.w : box.h) * share);
	const [one, two] = wide ? [{ ...box, w: at }, { ...box, x: box.x + at, w: box.w - at }] : [{ ...box, h: at }, { ...box, y: box.y + at, h: box.h - at }];
	return [...pack(list.slice(0, cut), one), ...pack(list.slice(cut), two)];
}

const FLOORS = { down: 'Erdgeschoss', up: 'Obergeschoss', roof: 'Dachgeschoss' } as const;
const tidyName = (id: string) => id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
/** Stockwerke aus Home Assistant, sonst nach dem Namen des Raums */
export function floorsOf(areas: Area[], registry: Registry, t: (s: string) => string): { name: string; areas: Area[] }[] {
	const list = areas.filter((a) => !OUTSIDE.test(a.name) && roomEntities(a.area_id, registry).length);
	const known = list.some((a) => a.floor_id);
	const out = new Map<string, Area[]>();
	for (const a of list) {
		const name = known ? (a.floor_id ? tidyName(a.floor_id) : t('Weitere Räume')) : list.length < 6 ? t('Erdgeschoss') : t(FLOORS[floorOf(a.name)]);
		out.set(name, [...(out.get(name) ?? []), a]);
	}
	const order = (name: string) => [/keller|basement|untergeschoss|cellar/i, /erd|ground|first/i, /ober|upper|1|second/i, /dach|attic|2/i].findIndex((r) => r.test(name)) + 1 || 9;
	return [...out].map(([name, areas]) => ({ name, areas })).sort((a, b) => order(a.name) - order(b.name));
}

/** Stellen für Geräte, gleichmäßig im Raum verteilt und mit Abstand zur Beschriftung in der Mitte */
export function spread(points: Point[], n: number): Point[] {
	const b = boundsOf(points);
	const [cx, cy] = middle(points);
	const cols = Math.max(1, Math.min(n, Math.round(b.w / 110)));
	const found: Point[] = [];
	for (let row = 0; found.length < n && row < 8; row++) {
		// Erst über, dann unter dem Namen, dann weiter außen
		const y = cy + (row % 2 ? 1 : -1) * Math.min(b.h * 0.42, b.h * (0.27 + Math.floor(row / 2) * 0.1));
		const count = Math.min(cols, n - found.length);
		for (let i = 0; i < count; i++) {
			const p: Point = [Math.round(b.x + (b.w * (i + 1)) / (count + 1)), Math.round(y)];
			found.push(inside(p, points) ? p : [Math.round(cx), Math.round(cy)]);
		}
	}
	return found;
}
const THINGS = ['light', 'climate', 'media_player', 'fan', 'lock', 'vacuum', 'camera'];
/** Geräte eines Raums, die noch nicht auf dem Plan stehen */
export function missing(floors: Floor[], room: PlanRoom, registry: Registry, domains = THINGS, most = 6): string[] {
	const placed = new Set(floors.flatMap((f) => f.things.map((x) => x.entity)));
	return room.area ? roomEntities(room.area, registry).filter((id) => domains.includes(domainOf(id)) && !placed.has(id)).slice(0, most) : [];
}
export function placeAll(floor: Floor, floors: Floor[], registry: Registry): Thing[] {
	return floor.rooms.flatMap((r) => {
		const ids = missing(floors, r, registry);
		return spread(r.points, ids.length).map(([x, y], i) => ({ id: newId(), entity: ids[i], x, y }));
	});
}

const CONTACT = ['window', 'door', 'opening', 'garage_door'];
const GATE = ['garage', 'gate'];
/** Kontakte und Rollos eines Raums, die noch zu keinem Fenster gehören */
export function loose(floors: Floor[], room: PlanRoom, registry: Registry, get: Get): { contacts: string[]; covers: string[] } {
	const used = new Set(floors.flatMap((f) => f.openings.flatMap((o) => [o.entity, o.cover])));
	const ids = room.area ? roomEntities(room.area, registry).filter((id) => !used.has(id)) : [];
	const cls = (id: string) => String(get(id)?.attributes.device_class ?? '');
	return { contacts: ids.filter((id) => domainOf(id) === 'binary_sensor' && CONTACT.includes(cls(id))), covers: ids.filter((id) => domainOf(id) === 'cover' && !GATE.includes(cls(id))) };
}
/** Fenster eines Raums an seine Außenwände legen, jedes mit Kontakt und Rollo, soweit vorhanden */
export function windowsFor(floor: Floor, floors: Floor[], room: PlanRoom, registry: Registry, get: Get): Opening[] {
	const { contacts, covers } = loose(floors, room, registry, get);
	const door = (id?: string) => Boolean(id && get(id)?.attributes.device_class === 'door');
	const [doors, panes] = [contacts.filter(door), contacts.filter((id) => !door(id))];
	const wanted: Pick<Opening, 'kind' | 'entity' | 'cover'>[] = [
		...Array.from({ length: Math.min(4, Math.max(panes.length, covers.length)) }, (_, i) => ({ kind: 'window' as const, ...(panes[i] && { entity: panes[i] }), ...(covers[i] && { cover: covers[i] }) })),
		...doors.slice(0, 2).map((entity) => ({ kind: 'door' as const, entity }))
	];
	// Die längste Außenwand zuerst, je Fenster eineinhalb Meter
	const walls = wallsOf(floor.rooms).filter((w) => w.outer && touches(room, w)).map((w) => ({ ...w, long: Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), room: 0, n: 0 })).sort((a, b) => b.long - a.long);
	walls.forEach((w) => (w.room = Math.max(1, Math.floor(w.long / 170))));
	const homes = wanted.map(() => {
		const w = walls.find((w) => w.n < w.room);
		if (w) w.n++;
		return w;
	});
	const done = new Map<object, number>();
	return wanted.flatMap((o, i) => {
		const w = homes[i];
		if (!w) return [];
		const k = (done.get(w) ?? 0) + 1;
		done.set(w, k);
		const len = Math.min(OPENINGS[o.kind].len, onGrid(w.long * 0.7));
		const share = k / (w.n + 1);
		const at = nearWall([room], [w.a[0] + (w.b[0] - w.a[0]) * share, w.a[1] + (w.b[1] - w.a[1]) * share], len);
		return at ? [{ id: newId(), ...o, x: at.x, y: at.y, a: at.a, len }] : [];
	});
}

export const newFloor = (name: string): Floor => ({ id: newId(), name, rooms: [], openings: [], things: [] });
export function startPlan(areas: Area[], registry: Registry, get: Get, t: (s: string) => string): Floor[] {
	const floors = floorsOf(areas, registry, t).map(({ name, areas }) => {
		const list = areas.slice(0, 14).map((a) => ({ area: a.area_id, size: sizeOf(a.name) }));
		const all = list.reduce((sum, r) => sum + r.size, 0) * 10_000;
		// Etwas breiter als tief, so passt es auf die meisten Karten
		const w = onGrid(Math.sqrt(all * 1.5));
		const rooms = pack(list, { x: 0, y: 0, w, h: onGrid(all / (w || 1)) }).map(({ area, box }) => ({ id: newId(), area, points: rect(box.x, box.y, box.w, box.h) }));
		return { ...newFloor(name), rooms };
	});
	if (!floors.length) return [{ ...newFloor(t('Erdgeschoss')), rooms: [{ id: newId(), name: t('Wohnzimmer'), points: rect(0, 0, 500, 400) }] }];
	for (const f of floors) {
		for (const r of f.rooms) f.openings.push(...windowsFor(f, floors, r, registry, get));
		f.things = placeAll(f, floors, registry);
	}
	return floors;
}
