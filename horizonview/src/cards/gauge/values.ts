import type { Config } from '$lib/types';

export interface Stage {
	from: number;
	color: string;
	name?: string;
}
const num = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number(v));

/** Farbstufen: eigene oder die Ampel aus „Gelb ab“ und „Rot ab“ */
export function stagesOf(c: Config, min: number): Stage[] {
	const own = ((c.stages ?? []) as Config[]).filter((s) => num(s.from) !== undefined).map((s) => ({ from: Number(s.from), color: s.color || 'var(--accent)', name: s.name }));
	if (own.length) return own.sort((a, b) => a.from - b.from);
	const [warn, bad] = [num(c.warn), num(c.bad)];
	if (warn === undefined || bad === undefined) return [];
	if (bad >= warn) return [{ from: Math.min(min, warn), color: 'var(--good)' }, { from: warn, color: 'var(--warn)' }, { from: bad, color: 'var(--bad)' }];
	// „Rot“ unter „Gelb“: ein kleiner Wert ist der schlechte, die Grenze selbst zählt noch dazu
	const above = (n: number) => n + Math.max(1e-9, Math.abs(n) * 1e-9);
	return [{ from: Math.min(min, bad), color: 'var(--bad)' }, { from: above(bad), color: 'var(--warn)' }, { from: above(warn), color: 'var(--good)' }];
}
export const stageAt = (stages: Stage[], value: number | undefined) => (value === undefined ? undefined : (stages.findLast((s) => value >= s.from) ?? (stages[0]?.color === 'var(--bad)' || stages[0]?.color === 'var(--good)' ? stages[0] : undefined)));

/** Feste Reihenfolge, damit ein Ring seine Farbe behält */
const RING_COLORS = ['var(--accent)', '#e8a33d', '#6aa8ff', '#e874b4', '#a58bff', '#5fdc9c'];
export const RINGS = 8;
export const ringColor = (i: number) => RING_COLORS[i % RING_COLORS.length];
/** Mittellinie jedes Rings von außen nach innen, im Feld von 200 × 200. `hole`: freier Durchmesser in der Mitte. */
export function ringsOf(count: number, wanted: number, center: boolean): { width: number; radii: number[]; hole: number } {
	const n = Math.max(1, count);
	const gap = n > 5 ? 3 : 5;
	const free = 98 - (center ? 34 : 10);
	const width = Math.max(3, Math.min(wanted, (free - gap * (n - 1)) / n));
	return { width, radii: Array.from({ length: n }, (_, i) => 98 - width / 2 - i * (width + gap)), hole: 2 * (98 - n * width - (n - 1) * gap) };
}

export const share = (value: number, min: number, max: number) => Math.min(1, Math.max(0, (value - min) / (max - min || 1)));
/** Abschnitte der Skala mit Farbe, von 0 bis 1 */
export function bands(stages: Stage[], min: number, max: number) {
	return stages.map((s, i) => ({ color: s.color, a: share(s.from, min, max), b: i + 1 < stages.length ? share(stages[i + 1].from, min, max) : 1 })).filter((s) => s.b > s.a);
}
