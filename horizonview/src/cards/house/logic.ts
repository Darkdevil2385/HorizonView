import type { HassEntity } from 'home-assistant-js-websocket';
import type { Area, EntityEntry } from '$lib/ha/ha.svelte';
import { domainOf, isGone, isOn, number } from '$lib/ha/format';
import type { Config } from '$lib/types';
import { roomEntities, roomSensor } from '../room/logic';

export type Floor = 'down' | 'up' | 'roof';
/** Zeichenfläche und Maße des Hauses */
export const VIEW = { w: 800, h: 470, ground: 420, storey: 108 };

/** Schlafzimmer, Bad und Kinderzimmer liegen meist oben */
export const floorOf = (name: string): Floor => (/dach|attic|speicher/i.test(name) ? 'roof' : /schlaf|kind|bad(?!en)|büro|buero|arbeit|gäste|gaeste|ober|bed|bath|kid|nursery|office|upstairs/i.test(name) ? 'up' : 'down');
/** Draußen und Nebengebäude haben kein Fenster im Haus */
export const OUTSIDE = /garten|balkon|terrasse|garage|carport|einfahrt|hof|draußen|draussen|außen|aussen|garden|outdoor|yard|patio|driveway|keller|basement/i;
export function autoRooms(areas: Area[], registry: Map<string, EntityEntry>): Config[] {
	const list = areas.filter((a) => !OUTSIDE.test(a.name) && roomEntities(a.area_id, registry).length);
	const count: Record<Floor, number> = { down: 0, up: 0, roof: 0 };
	return list.slice(0, 10).map((a) => {
		let floor = floorOf(a.name);
		// Sechs Fenster nebeneinander würden zu schmal
		if (floor === 'roof' && count.roof > 1) floor = 'up';
		if (count[floor] > 4) floor = floor === 'down' ? 'up' : 'down';
		count[floor]++;
		return { area: a.area_id, floor };
	});
}

const between = (n: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, n)) * 2) / 2;
/** Teil auf dem eigenen Bild an eine Stelle legen (in Prozent). Es bleibt immer ganz auf dem Bild. */
export const movePart = (p: Config, x: number, y: number) =>
	p.kind === 'icon' ? { x: between(x, 4, 96), y: between(y, 5, 95) } : { x: between(x, 0, 100 - (p.w ?? 14)), y: between(y, 0, 100 - (p.h ?? 12)) };
export const sizePart = (p: Config, w: number, h: number) => ({ w: between(w, 2, 100 - (p.x ?? 40)), h: between(h, 2, 100 - (p.y ?? 40)) });

export interface Room {
	name: string;
	/** alles, was beim Antippen erscheint */
	ids: string[];
	lights: string[];
	on: boolean;
	color: string;
	/** Helligkeit 0 bis 1 */
	level: number;
	/** Rollo 0 offen bis 1 zu, `undefined`: keins da */
	shut?: number;
	open: boolean;
	temperature?: string;
}
const OPENING = ['window', 'door', 'opening'];
export function readRoom(c: Config, areas: Area[], registry: Map<string, EntityEntry>, get: (id: string) => HassEntity | undefined, tint: (e: HassEntity) => string): Room {
	const area = areas.find((a) => a.area_id === c.area);
	const found = c.area ? roomEntities(c.area, registry) : [];
	const own = [...(c.lights ?? []), c.cover, c.open].filter(Boolean) as string[];
	const lights: string[] = c.lights?.length ? c.lights : found.filter((id) => domainOf(id) === 'light');
	const lit = lights.map(get).filter((e) => e && !isGone(e) && isOn(e)) as HassEntity[];
	const covers = (c.cover ? [c.cover] : found.filter((id) => domainOf(id) === 'cover')).map(get).filter((e) => !isGone(e) && !['garage', 'gate', 'door'].includes(String(e!.attributes.device_class ?? ''))) as HassEntity[];
	const positions = covers.map((e) => Number(e.attributes.current_position ?? (e.state === 'closed' ? 0 : 100)));
	const windows = c.open ? [c.open] : found.filter((id) => domainOf(id) === 'binary_sensor' && OPENING.includes(String(get(id)?.attributes.device_class ?? '')));
	const sensor = c.temperature || area?.temperature_entity_id || (c.area ? roomSensor('temperature', c.area, registry, get) : undefined);
	const value = Number.parseFloat(get(sensor ?? '')?.state ?? '');
	return {
		name: c.name || area?.name || '',
		ids: [...new Set([...found, ...own])],
		lights,
		on: lit.length > 0,
		// Die hellste Lampe bestimmt die Farbe
		color: lit.length ? tint([...lit].sort((a, b) => (b.attributes.brightness ?? 255) - (a.attributes.brightness ?? 255))[0]) : '',
		level: lit.length ? Math.max(...lit.map((e) => (e.attributes.brightness ?? 255) / 255)) : 0,
		...(positions.length ? { shut: 1 - Math.min(1, Math.max(0, positions.reduce((a, b) => a + b, 0) / positions.length / 100)) } : {}),
		open: windows.some((id) => isOn(get(id))),
		...(Number.isFinite(value) ? { temperature: `${number(value)}°` } : {})
	};
}

export interface Cell {
	/** Nummer in der Liste, −1: die Haustür */
	i: number;
	floor: Floor;
	x: number;
	y: number;
	w: number;
	h: number;
	/** Mitte und Breite des Platzes für die Beschriftung */
	cx: number;
	room: number;
}
export interface Plan {
	x: number;
	w: number;
	/** Oberkante der Mauer und Dachfirst */
	top: number;
	ridge: number;
	cells: Cell[];
}
/** Fenster auf die Stockwerke verteilen. `door`: Haustür unten in der Mitte, `side`: rechts steht die Garage. */
export function plan(floors: Floor[], door: boolean, side: boolean): Plan {
	const of = (f: Floor) => floors.map((x, i) => [x, i] as const).filter(([x]) => x === f).map(([, i]) => i);
	const [down, up, roof] = [of('down'), of('up'), of('roof')];
	const [x, w] = side ? [60, 520] : [130, 540];
	const storeys = up.length ? 2 : 1;
	const top = VIEW.ground - storeys * VIEW.storey;
	const ridge = top - 104;
	const cells: Cell[] = [];
	const lay = (list: number[], floor: Floor, y: number) => {
		const slots = floor === 'down' && door ? [...list.slice(0, Math.ceil(list.length / 2)), -1, ...list.slice(Math.ceil(list.length / 2))] : list;
		const width = (w - 24) / Math.max(1, slots.length);
		slots.forEach((i, n) => {
			const cx = x + 12 + width * (n + 0.5);
			const wide = i < 0 ? Math.min(46, width - 10) : Math.min(104, width - 22);
			const [h, from] = i < 0 ? [82, y + VIEW.storey - 82] : [58, y + 16];
			cells.push({ i, floor, x: cx - wide / 2, y: from, w: wide, h, cx, room: width });
		});
	};
	lay(down, 'down', VIEW.ground - VIEW.storey);
	lay(up, 'up', VIEW.ground - 2 * VIEW.storey);
	roof.slice(0, 3).forEach((i, n) => {
		const cx = x + 120 + n * 92;
		cells.push({ i, floor: 'roof', x: cx - 32, y: top - 66, w: 64, h: 42, cx, room: 88 });
	});
	return { x, w, top, ridge, cells };
}
/** Wie weit ein Tor offen ist, 0 zu bis 1 offen */
export const opened = (e: HassEntity | undefined): number => (isGone(e) || e!.state === 'closed' ? 0 : Math.min(1, Math.max(0, Number(e!.attributes.current_position ?? 100) / 100)));
