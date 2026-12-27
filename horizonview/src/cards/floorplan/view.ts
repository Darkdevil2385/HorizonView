/** Der Blick auf den Grundriss: gerade von oben oder schräg wie in ein Puppenhaus */
import type { Box, Point } from './plan';

/** `matrix(a b c d e f)` wie in SVG, dazu die Richtung nach oben */
export interface View {
	m: [number, number, number, number];
	/** So viele Einheiten nach oben je Zentimeter Höhe */
	up: number;
}
export const FLAT: View = { m: [1, 0, 0, 1], up: 0 };
const [TURN, TILT] = [(28 * Math.PI) / 180, 0.6];
export const TILTED: View = { m: [Math.cos(TURN), Math.sin(TURN) * TILT, -Math.sin(TURN), Math.cos(TURN) * TILT], up: 0.8 };
/** Wandhöhe in der schrägen Ansicht. Niedriger als echt, sonst verdeckt vorn, was dahinter liegt. */
export const HIGH = 95;

export const show = (v: View, [x, y]: Point, z = 0): Point => [v.m[0] * x + v.m[2] * y, v.m[1] * x + v.m[3] * y - v.up * z];
export const path = (points: Point[]) => `M${points.map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join('L')}Z`;
export const outline = (v: View, points: Point[], z = 0) => path(points.map((p) => show(v, p, z)));
/** Stück Wand als Fläche, `from` und `to` sind Höhen */
export const face = (v: View, a: Point, b: Point, from: number, to: number) => path([show(v, a, from), show(v, b, from), show(v, b, to), show(v, a, to)]);
/** Weiter hinten liegt weiter oben und wird zuerst gezeichnet */
export const depth = (v: View, a: Point, b: Point) => show(v, a)[1] + show(v, b)[1];

/** Ausschnitt mit Rand für die Wände */
export function windowOf(v: View, box: Box, margin = 14): Box {
	const points = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]].map((p) => show(v, p as Point));
	const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
	const [x, y] = [Math.min(...xs) - margin, Math.min(...ys) - margin - v.up * HIGH];
	return { x, y, w: Math.max(...xs) + margin - x, h: Math.max(...ys) + margin - y };
}

/** Farbe für eine Temperatur: blau unter 17°, grün um 21°, rot ab 26° */
export function warmth(value: number): string {
	const t = Math.min(1, Math.max(0, (value - 16) / 11));
	return `hsl(${Math.round(215 - 210 * t)} 75% 55%)`;
}
/** Farbe für die Luftfeuchte: gut zwischen 40 und 60 % */
export const wetness = (value: number) => (value < 30 || value > 70 ? '#ef5a5a' : value < 40 || value > 60 ? '#f0a63c' : '#3fbf86');
