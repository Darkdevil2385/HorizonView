/** Woher der Strom kommt und wohin er geht: Quellen links, Haus in der Mitte, Geräte rechts. Nur Rechnen und Anordnen. */

export interface Point {
	key: string;
	column: number;
	label: string;
	value: number;
	color: string;
	icon: string;
	/** Sensor zum Antippen */
	id?: string;
	/** Nur Platzhalter, damit ein Band am Haus vorbeiläuft */
	pass?: boolean;
	/** Fasst mehrere zusammen */
	names?: string;
}
export interface Link {
	from: string;
	to: string;
	value: number;
}
export interface House {
	solar?: number;
	gridIn?: number;
	gridOut?: number;
	batteryIn?: number;
	batteryOut?: number;
	home?: number;
}
export interface Part {
	key: string;
	label: string;
	value: number;
	color: string;
	icon: string;
	id?: string;
	room?: string;
	/** Hängt hinter diesem Gerät */
	parent?: string;
}

const pos = (v: number | undefined) => Math.max(0, v ?? 0);
/** Welche Quelle wohin ging. Zuerst lädt die Sonne den Akku und speist ein, was übrig bleibt, geht ins Haus. */
export function sharesOf(h: House) {
	const [solar, grid, out, into, feed] = [pos(h.solar), pos(h.gridIn), pos(h.batteryOut), pos(h.batteryIn), pos(h.gridOut)];
	const solarBattery = Math.min(solar, into);
	const gridBattery = Math.min(grid, into - solarBattery);
	const solarFeed = Math.min(solar - solarBattery, feed);
	const batteryFeed = Math.min(out, feed - solarFeed);
	const home = { solar: solar - solarBattery - solarFeed, battery: out - batteryFeed, grid: grid - gridBattery };
	return { home, solarBattery, gridBattery, solarFeed, batteryFeed };
}

export interface Names {
	solar: string;
	grid: string;
	battery: string;
	home: string;
	charge: string;
	feed: string;
	/** Was kein Gerät misst */
	rest: string;
	/** Kleine Geräte zusammen */
	others: (n: number) => string;
	/** Quelle, die niemand kennt */
	unknown: string;
}
export interface Look {
	names: Names;
	colors: Record<'solar' | 'grid' | 'battery' | 'home', string>;
	/** Höchstens so viele Geräte einzeln */
	max: number;
	/** Räume zwischen Haus und Geräten */
	rooms?: Map<string, string>;
	rest?: boolean;
	/** Kleinere Werte sind Rauschen */
	least: number;
}

export function graphOf(house: House, parts: Part[], look: Look): { points: Point[]; links: Link[]; home: number } {
	const { names, colors, least } = look;
	const s = sharesOf(house);
	const real = parts.filter((p) => p.value > least);
	const has = new Set(real.map((p) => p.key));
	/** Untergeordnete stecken schon im Gerät davor. Fehlt dieses, zählen sie selbst. */
	const inner = (p: Part) => p.parent !== undefined && has.has(p.parent);
	const childs = (key: string) => real.filter((p) => p.parent === key);
	// Ein Gerät, hinter dem andere hängen, zeigt nur noch, was es selbst braucht
	const shown = real.map((p) => {
		const below = childs(p.key).reduce((sum, c) => sum + c.value, 0);
		return below ? { ...p, value: Math.max(0, p.value - below) } : p;
	});
	const measured = Math.max(real.filter((p) => !inner(p)).reduce((sum, p) => sum + p.value, 0), shown.reduce((sum, p) => sum + p.value, 0));
	const supplied = s.home.solar + s.home.battery + s.home.grid;
	const home = Math.max(house.home ?? supplied, measured);

	const points: Point[] = [];
	const links: Link[] = [];
	const link = (from: string, to: string, value: number) => value > least / 10 && links.push({ from, to, value });
	const rooms = look.rooms;
	const last = rooms ? 3 : 2;

	// Die Zähler laufen nie ganz gleich. Kleine Abweichungen verteilen sich, größere sind eine eigene Quelle.
	const gap = home - supplied;
	const scale = supplied > 0 && gap <= home * 0.15 ? home / supplied : 1;
	const known = supplied > least;
	if (known) {
		const sums = { solar: pos(house.solar), battery: pos(house.batteryOut), grid: pos(house.gridIn) };
		for (const [key, icon] of [['solar', 'mdi:white-balance-sunny'], ['battery', 'mdi:battery-high'], ['grid', 'mdi:transmission-tower']] as const) {
			if (sums[key] <= least) continue;
			points.push({ key, column: 0, label: names[key], value: sums[key], color: colors[key], icon });
			link(key, 'home', s.home[key] * scale);
		}
		if (scale === 1 && gap > least) {
			points.push({ key: 'unknown', column: 0, label: names.unknown, value: gap, color: 'var(--dim)', icon: 'mdi:help-circle-outline' });
			link('unknown', 'home', gap);
		}
	}
	if (home > least) points.push({ key: 'home', column: 1, label: names.home, value: home, color: colors.home, icon: 'mdi:home-variant' });

	const sorted = shown.filter((p) => p.value > least).sort((a, b) => b.value - a.value);
	// Zwei zusammenzufassen lohnt erst, wenn es wirklich zwei sind
	const single = sorted.length > look.max ? sorted.slice(0, Math.max(1, look.max - 1)) : sorted;
	const small = sorted.slice(single.length);
	const order = rooms ? [...new Set(single.map((p) => p.room ?? ''))].map((room) => single.filter((p) => (p.room ?? '') === room)).map((list) => ({ list, sum: list.reduce((a, p) => a + p.value, 0) })).sort((a, b) => b.sum - a.sum).flatMap((g) => g.list) : single;
	const sum = (list: Part[]) => list.reduce((a, p) => a + p.value, 0);
	const pass = (from: string, to: string, value: number, columns: number[], color: string) => {
		let at = from;
		for (const column of columns) {
			const key = `${from}>${to}@${column}`;
			points.push({ key, column, label: '', value, color, icon: '', pass: true });
			link(at, key, value);
			at = key;
		}
		link(at, to, value);
	};
	// Dieselbe Reihenfolge wie bei den Geräten, sonst kreuzen sich die Bänder
	if (rooms) for (const room of new Set(order.map((p) => p.room ?? ''))) {
		if (!room) {
			for (const p of order) if (!p.room) pass('home', p.key, p.value, [2], colors.home);
			continue;
		}
		const value = sum(order.filter((p) => p.room === room));
		points.push({ key: `room:${room}`, column: 2, label: rooms.get(room) ?? room, value, color: 'color-mix(in srgb, var(--dim) 75%, transparent)', icon: 'mdi:floor-plan' });
		link('home', `room:${room}`, value);
	}
	for (const p of order) {
		points.push({ key: p.key, column: last, label: p.label, value: p.value, color: p.color, icon: p.icon, id: p.id });
		if (!rooms) link('home', p.key, p.value);
		else if (p.room) link(`room:${p.room}`, p.key, p.value);
	}
	const tail: [string, string, number, string, string | undefined][] = [
		['others', names.others(small.length), sum(small), 'mdi:dots-horizontal-circle-outline', small.map((p) => p.label).join(', ')],
		['rest', names.rest, look.rest === false ? 0 : home - sum(sorted), 'mdi:home-lightning-bolt-outline', undefined]
	];
	for (const [key, label, value, icon, list] of tail) {
		if (value <= least) continue;
		points.push({ key, column: last, label, value, color: 'color-mix(in srgb, var(--dim) 60%, transparent)', icon, names: list });
		if (rooms) pass('home', key, value, [2], colors.home);
		else link('home', key, value);
	}
	// Was nicht im Haus bleibt, läuft unten vorbei
	const past = rooms ? [1, 2] : [1];
	for (const [key, label, icon, color, froms] of [
		['charge', names.charge, 'mdi:battery-charging-high', colors.battery, [['solar', s.solarBattery], ['grid', s.gridBattery]]],
		['feed', names.feed, 'mdi:transmission-tower-export', colors.grid, [['solar', s.solarFeed], ['battery', s.batteryFeed]]]
	] as const) {
		const list = froms.filter(([, v]) => v > least);
		if (!list.length) continue;
		points.push({ key, column: last, label, value: list.reduce((a, [, v]) => a + v, 0), color, icon });
		for (const [from, value] of list) pass(from, key, value, past, colors[from]);
	}
	return { points, links, home };
}

export interface Placed extends Point {
	x: number;
	y: number;
	h: number;
	/** Mitte und Höhe der Beschriftung */
	slot: number;
	mid: number;
}
export interface Band {
	key: string;
	from: string;
	to: string;
	value: number;
	color: [string, string];
	/** Mittellinie und Breite */
	path: string;
	width: number;
	x: [number, number];
}
export const BAR = 9;
const GAP = 7;
const THIN = 3;

/**
 * Verteilt alles auf die Fläche. Alle Bänder haben denselben Maßstab, sonst ließen sie sich nicht vergleichen.
 * Kleine Geräte bekommen trotzdem Platz für ihren Namen. `side`: Breite für die Namen rechts.
 */
export function place(points: Point[], links: Link[], width: number, height: number, side: number, text = 30): { points: Placed[]; bands: Band[] } {
	const used = [...new Set(points.map((p) => p.column))].sort((a, b) => a - b);
	if (!used.length || width <= 0 || height <= 0) return { points: [], bands: [] };
	const columns = used.map((c) => points.filter((p) => p.column === c));
	const most = Math.max(...columns.map((c) => c.length));
	const room = Math.min(text, (height - GAP * (most - 1)) / most);
	const need = (p: Point) => (p.pass ? 0 : room);
	const total = (list: Point[], k: number) => list.reduce((a, p) => a + Math.max(need(p), THIN, p.value * k), 0) + GAP * (list.length - 1);
	// Der größte Maßstab, bei dem auch die vollste Spalte passt
	let [low, high] = [0, height / Math.max(...points.map((p) => p.value), 1e-9)];
	for (let i = 0; i < 40; i++) {
		const k = (low + high) / 2;
		if (columns.every((c) => total(c, k) <= height + 0.01)) low = k;
		else high = k;
	}
	const k = low;
	const step = (width - side - BAR) / Math.max(1, used.length - 1);
	const placed = columns.flatMap((list, i) => {
		// Bleibt Platz, rückt die Spalte auseinander, aber nicht beliebig weit
		const free = height - total(list, k);
		const extra = list.length > 1 ? Math.min(free / (list.length - 1), 34) : 0;
		let y = (free - extra * (list.length - 1)) / 2;
		return list.map((p): Placed => {
			const h = Math.max(THIN, p.value * k);
			const slot = Math.max(need(p), h);
			const at = { ...p, x: i * step, y: y + (slot - h) / 2, h, slot, mid: y + slot / 2 };
			y += slot + GAP + extra;
			return at;
		});
	});
	const by = new Map(placed.map((p) => [p.key, p]));
	const order = (key: string) => by.get(key)!.y;
	const offsets = (side: 'from' | 'to') => {
		const other = side === 'from' ? 'to' : 'from';
		const out = new Map<Link, number>();
		for (const p of placed) {
			const mine = links.filter((l) => l[side] === p.key && by.has(l[other])).sort((a, b) => order(a[other]) - order(b[other]));
			const all = mine.reduce((a, l) => a + l.value * k, 0);
			let y = p.y + (p.h - all) / 2;
			for (const l of mine) {
				out.set(l, y + (l.value * k) / 2);
				y += l.value * k;
			}
		}
		return out;
	};
	const [starts, ends] = [offsets('from'), offsets('to')];
	const round = (n: number) => Math.round(n * 10) / 10;
	const bands = links.filter((l) => by.has(l.from) && by.has(l.to)).map((l): Band => {
		const [a, b] = [by.get(l.from)!, by.get(l.to)!];
		// Platzhalter haben keinen Balken, dort läuft das Band durch
		const [x0, x1] = [a.x + (a.pass ? BAR / 2 : BAR), b.x + (b.pass ? BAR / 2 : 0)];
		const [y0, y1] = [starts.get(l)!, ends.get(l)!];
		const mid = (x0 + x1) / 2;
		return { key: `${l.from}|${l.to}`, from: l.from, to: l.to, value: l.value, color: [a.color, b.color], path: `M${round(x0)} ${round(y0)}C${round(mid)} ${round(y0)} ${round(mid)} ${round(y1)} ${round(x1)} ${round(y1)}`, width: Math.max(1, l.value * k), x: [x0, x1] };
	});
	return { points: placed, bands };
}
/** Alles, was mit einem Punkt zusammenhängt, vor und zurück */
export function related(key: string, links: { from: string; to: string }[]): Set<string> {
	const out = new Set([key]);
	for (const [a, b] of [['from', 'to'], ['to', 'from']] as const) {
		const queue = [key];
		while (queue.length) {
			const at = queue.pop()!;
			for (const l of links) if (l[a] === at && !out.has(l[b])) (out.add(l[b]), queue.push(l[b]));
		}
	}
	return out;
}
