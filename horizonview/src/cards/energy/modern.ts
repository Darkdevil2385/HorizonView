/** Anordnung der Ansicht „Modern“: Ring in der Mitte, Quellen und Verbraucher außen herum. Maße in Bildpunkten. */
export interface Spot {
	key: string;
	x: number;
	y: number;
	w: number;
	h: number;
	/** Leitung vom Gerät zum Ring */
	path: string;
}
export interface Plan {
	wide: boolean;
	cx: number;
	cy: number;
	r: number;
	spots: Spot[];
}

const WIDE = 470;
const within = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Links Solar und Netz, rechts Akku und Verbraucher. Ist rechts sonst nichts, rückt das Netz dorthin. */
export function sidesOf(keys: string[]): [string[], string[]] {
	const right = keys.filter((k) => k !== 'solar' && k !== 'grid');
	if (!right.length && keys.includes('solar') && keys.includes('grid')) return [['solar'], ['grid']];
	return [keys.filter((k) => k === 'solar' || k === 'grid'), right];
}

/** Höhe, die das Bild ohne feste Vorgabe braucht */
export function heightFor(keys: string[], width: number): number {
	if (width >= WIDE) return Math.max(290, Math.max(...sidesOf(keys).map((s) => s.length)) * 88);
	return 372;
}

export function planOf(keys: string[], width: number, height: number): Plan {
	const [cx, cy] = [width / 2, height / 2];
	const sides = sidesOf(keys);
	if (width >= WIDE) {
		const w = within(width * 0.29, 132, 230);
		const most = Math.max(1, ...sides.map((s) => s.length));
		const h = within(height / most - 10, 34, 70);
		const r = within(Math.min(height / 2 - 14, (width - 2 * w) / 2 - 40), 34, 150);
		const spots = sides.flatMap((side, right) =>
			side.map((key, i): Spot => {
				const y = ((i + 0.5) / side.length) * height;
				const x = right ? width - w / 2 : w / 2;
				const from = right ? width - w : w;
				const ey = cy + within((y - cy) * 0.42, -r * 0.7, r * 0.7);
				const ex = cx + (right ? 1 : -1) * Math.sqrt(r * r - (ey - cy) ** 2);
				const mid = (from + ex) / 2;
				return { key, x, y, w, h, path: `M${n(from)} ${n(y)}C${n(mid)} ${n(y)} ${n(mid)} ${n(ey)} ${n(ex)} ${n(ey)}` };
			})
		);
		return { wide: true, cx, cy, r, spots };
	}
	// Schmal: Solar und Akku oben, der Rest unten
	const top: string[] = keys.filter((k) => k === 'solar' || k === 'battery');
	const rows = [top, keys.filter((k) => !top.includes(k))];
	const h = within(height * 0.17, 34, 62);
	const r = within(Math.min(height / 2 - h - 26, width * 0.29), 26, 120);
	const spots = rows.flatMap((row, low) =>
		row.map((key, i): Spot => {
			const w = Math.min(170, width / row.length - 8);
			const x = ((i + 0.5) / row.length) * width;
			const y = low ? height - h / 2 : h / 2;
			const from = low ? height - h : h;
			const ex = cx + within((x - cx) * 0.42, -r * 0.7, r * 0.7);
			const ey = cy + (low ? 1 : -1) * Math.sqrt(r * r - (ex - cx) ** 2);
			const mid = (from + ey) / 2;
			return { key, x, y, w, h, path: `M${n(x)} ${n(from)}C${n(x)} ${n(mid)} ${n(ex)} ${n(mid)} ${n(ex)} ${n(ey)}` };
		})
	);
	return { wide: false, cx, cy, r, spots };
}
const n = (v: number) => Number(v.toFixed(1));

/** Dicke der Leitung: viel Leistung, breites Band */
export const thickness = (watts: number) => 3 + Math.min(10, Math.sqrt(Math.abs(watts)) / 9);

/** Anteile am Ring in Prozent, mit Lücke dazwischen. Sehr kleine Anteile fallen weg. */
export function arcs(parts: [key: string, value: number][]): { key: string; start: number; length: number }[] {
	const sum = parts.reduce((s, [, v]) => s + v, 0);
	const shown = parts.filter(([, v]) => sum > 0 && v / sum >= 0.015);
	const total = shown.reduce((s, [, v]) => s + v, 0);
	const gap = shown.length > 1 ? 3.2 : 0;
	let at = 0;
	return shown.map(([key, v]) => {
		const share = (v / total) * 100;
		const arc = { key, start: at + gap / 2, length: Math.max(0.5, share - gap) };
		at += share;
		return arc;
	});
}
