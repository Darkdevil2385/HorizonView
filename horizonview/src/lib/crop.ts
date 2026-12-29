/**
 * Ausschnitt eines Bildes in einem runden Rahmen. Das Bild selbst bleibt, wie es ist, gemerkt wird nur der Ausschnitt.
 * `x` und `y`: diese Stelle des Bildes (0 bis 100) liegt in der Mitte des Rahmens. `zoom`: 1 füllt den Rahmen gerade aus.
 */
export interface Crop {
	x: number;
	y: number;
	zoom: number;
	/** Farbe hinter dem Bild, wo es den Rahmen nicht füllt */
	color?: string;
}
export const MIN = 0.3;
export const MAX = 6;
export const MIDDLE: Crop = { x: 50, y: 50, zoom: 1 };
const between = (v: unknown, min: number, max: number, start: number) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : start);

/** Aus dem Dashboard, auch von Hand geschrieben */
const HEX = /^#[0-9a-f]{6}$/i;
export function cropOf(raw: unknown): Crop {
	const c = (raw && typeof raw === 'object' ? raw : {}) as Partial<Crop>;
	return { x: between(c.x, 0, 100, 50), y: between(c.y, 0, 100, 50), zoom: between(c.zoom, MIN, MAX, 1), ...(typeof c.color === 'string' && HEX.test(c.color) && { color: c.color }) };
}
/** Zum Speichern. Der übliche Ausschnitt braucht keine Angabe. */
export function tidy(c: Crop): Crop | undefined {
	const out = { x: Math.round(c.x * 10) / 10, y: Math.round(c.y * 10) / 10, zoom: Math.round(c.zoom * 100) / 100, ...(c.color && { color: c.color }) };
	return out.x === 50 && out.y === 50 && out.zoom === 1 && !out.color ? undefined : out;
}

/** Größe des Bildes im Verhältnis zum Rahmen, `ratio`: Breite durch Höhe */
export const sizeOf = (ratio: number, zoom: number): [number, number] => [Math.max(1, ratio) * zoom, Math.max(1, 1 / ratio) * zoom];
/** Platz des Bildes im Rahmen */
export function cropStyle(c: Crop, ratio: number): string {
	const [w, h] = sizeOf(ratio, c.zoom);
	return `width:${w * 100}%;height:${h * 100}%;left:${50 - c.x * w}%;top:${50 - c.y * h}%`;
}
/** Bleibt im Rahmen etwas frei? */
export const hasGap = (c: Crop, ratio: number) => sizeOf(ratio, c.zoom).some((size, i) => [c.x, c.y][i] * size < 49.9 || (100 - [c.x, c.y][i]) * size < 49.9);
/** Bild verschieben, gemessen in Rahmenbreiten. Die Mitte des Rahmens bleibt immer auf dem Bild, so geht es nicht verloren. */
export function moved(c: Crop, ratio: number, dx: number, dy: number): Crop {
	const [w, h] = sizeOf(ratio, c.zoom);
	return { ...c, x: between(c.x - (dx / w) * 100, 0, 100, 50), y: between(c.y - (dy / h) * 100, 0, 100, 50) };
}
/** Vergrößern, die Stelle `at` im Rahmen (0 bis 1) bleibt dabei stehen */
export function zoomed(c: Crop, ratio: number, zoom: number, at: [number, number] = [0.5, 0.5]): Crop {
	const next = between(zoom, MIN, MAX, c.zoom);
	const [was, now] = [sizeOf(ratio, c.zoom), sizeOf(ratio, next)];
	const [x, y] = [c.x, c.y].map((p, i) => between(p + (at[i] - 0.5) * (1 / was[i] - 1 / now[i]) * 100, 0, 100, 50));
	return { ...c, x, y, zoom: next };
}
/** Beim Ziehen: dicht am Rand des Rahmens oder an der Mitte springt das Bild dorthin, sonst bliebe leicht ein schmaler Spalt */
export function snapped(c: Crop, ratio: number, near = 0.025): Crop {
	const size = sizeOf(ratio, c.zoom);
	const [x, y] = [c.x, c.y].map((p, i) => [50, 50 / size[i], 100 - 50 / size[i]].find((to) => to >= 0 && to <= 100 && (Math.abs(p - to) / 100) * size[i] < near) ?? p);
	return { ...c, x, y };
}
