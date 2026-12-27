import type { Room } from './robot.svelte';

/** Lage der Räume auf dem Bild der Raumkarte, in Bildpunkten dieses Bildes */
export interface Plan {
	/** Ausschnitt, in dem wirklich etwas liegt. Das Bild selbst hat rundum viel leeren Rand. */
	x: number;
	y: number;
	w: number;
	h: number;
	rooms: { id: number; x: number; y: number }[];
	robot?: { x: number; y: number };
}
type Point = { x: number; y: number };
const real = (p: any): p is Point => Number.isFinite(p?.x) && Number.isFinite(p?.y);

/** Umrechnung von Metern im Raum auf das Bild. Drei Punkte genügen, auch bei gedrehter Karte. */
export function projection(points: unknown): ((p: Point) => Point) | undefined {
	if (!Array.isArray(points) || points.length < 3 || !points.every((p) => real(p?.vacuum) && real(p?.map))) return undefined;
	const [a, b, c] = points as { vacuum: Point; map: Point }[];
	const [bx, by, cx, cy] = [b.vacuum.x - a.vacuum.x, b.vacuum.y - a.vacuum.y, c.vacuum.x - a.vacuum.x, c.vacuum.y - a.vacuum.y];
	const det = bx * cy - by * cx;
	if (!det) return undefined;
	return (p) => {
		const [dx, dy] = [p.x - a.vacuum.x, p.y - a.vacuum.y];
		const [u, v] = [(dx * cy - dy * cx) / det, (bx * dy - by * dx) / det];
		return { x: a.map.x + u * (b.map.x - a.map.x) + v * (c.map.x - a.map.x), y: a.map.y + u * (b.map.y - a.map.y) + v * (c.map.y - a.map.y) };
	};
}

const EDGE = 26;
export function planOf(attributes: Record<string, any> | undefined): Plan | undefined {
	const to = projection(attributes?.calibration_points);
	const areas = Object.values((attributes?.rooms ?? {}) as Record<string, any>).filter((r) => (r?.room_id ?? r?.id) != null && [r.x0, r.y0, r.x1, r.y1].every(Number.isFinite));
	if (!to || !areas.length) return undefined;
	const corners = areas.flatMap((r) => [to({ x: r.x0, y: r.y0 }), to({ x: r.x1, y: r.y1 })]);
	const [xs, ys] = [corners.map((p) => p.x), corners.map((p) => p.y)];
	const [x, y] = [Math.min(...xs) - EDGE, Math.min(...ys) - EDGE];
	return {
		x, y, w: Math.max(...xs) + EDGE - x, h: Math.max(...ys) + EDGE - y,
		rooms: areas.map((r) => ({ id: Number(r.room_id ?? r.id), ...to(real(r) ? { x: r.x, y: r.y } : { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }) })),
		robot: real(attributes?.vacuum_position) ? to(attributes.vacuum_position) : undefined
	};
}

export interface Tag extends Room {
	x: number;
	y: number;
	w: number;
	h: number;
}
/** Bild einpassen und die Raumnamen darauf verteilen. Wird es eng, erst nur Symbole, dann nur noch die Fläche zum Antippen. */
export function place(plan: Plan, rooms: Room[], width: number, height: number) {
	const scale = Math.min(width / plan.w, height / plan.h, 1.3);
	const [left, top] = [(width - plan.w * scale) / 2 - plan.x * scale, (height - plan.h * scale) / 2 - plan.y * scale];
	const spot = (p: Point) => ({ x: left + p.x * scale, y: top + p.y * scale });
	const spread = (named: boolean) => rooms.flatMap((r): Tag[] => {
		const at = plan.rooms.find((p) => p.id === r.id);
		if (!at) return [];
		// Deckt auch den Namen ab, der schon im Bild steht
		const w = Math.max(named ? r.name.length * 7.4 + 44 : 34, (r.name.length * 12 + 74) * scale);
		const p = spot(at);
		return [{ ...r, w, h: Math.max(32, 48 * scale), y: p.y, x: Math.min(Math.max(p.x, w / 2), Math.max(w / 2, width - w / 2)) }];
	});
	const clash = (tags: Tag[]) => tags.some((a, i) => a.w > width || tags.some((b, j) => j > i && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2));
	let [tags, look]: [Tag[], 'names' | 'icons' | 'bare'] = [spread(true), 'names'];
	if (clash(tags)) [tags, look] = [spread(false), 'icons'];
	if (look === 'icons' && (clash(tags) || tags.some((r) => !r.icon))) look = 'bare';
	return { scale, left, top, tags, look, robot: plan.robot && spot(plan.robot) };
}
