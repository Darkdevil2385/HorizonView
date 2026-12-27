import type { Point } from '$lib/ha/history.svelte';

export type Shape = 'line' | 'smooth' | 'step';
export type Unit = 'minutes' | 'hour' | 'day' | 'month';
export type Calc = 'mean' | 'min' | 'max' | 'change';
/** Balken von `time` bis `to` */
export interface Bar extends Point {
	to: number;
}

/** Steigungen für eine weiche Linie, die nie über die Messwerte hinausschießt (Fritsch-Carlson) */
function slopes(p: Point[]): number[] {
	const d = p.slice(1).map((b, i) => (b.value - p[i].value) / (b.time - p[i].time || 1));
	return p.map((_, i) => {
		const [a, b] = [d[i - 1] ?? d[i] ?? 0, d[i] ?? d[i - 1] ?? 0];
		return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
	});
}

export function pathOf(p: Point[], shape: Shape, x: (time: number) => number, y: (value: number) => number): string {
	const at = (time: number, value: number) => `${x(time).toFixed(1)} ${y(value).toFixed(1)}`;
	const m = shape === 'smooth' ? slopes(p) : [];
	return p
		.map((b, i) => {
			const a = p[i - 1];
			if (!a) return `M${at(b.time, b.value)}`;
			if (shape === 'step') return `L${at(b.time, a.value)}L${at(b.time, b.value)}`;
			if (shape !== 'smooth') return `L${at(b.time, b.value)}`;
			const third = (b.time - a.time) / 3;
			return `C${at(a.time + third, a.value + m[i - 1] * third)} ${at(b.time - third, b.value - m[i] * third)} ${at(b.time, b.value)}`;
		})
		.join('');
}

/** Wert der gezeichneten Linie zu einer Zeit, vor dem ersten Messwert keiner */
export function valueAt(points: Point[], time: number, shape: Shape = 'line'): Point | undefined {
	const i = points.findIndex((p) => p.time >= time);
	if (i < 0) return points.length ? { time, value: points.at(-1)!.value } : undefined;
	if (!i || points[i].time === time) return points[i].time === time ? points[i] : undefined;
	const [a, b] = [points[i - 1], points[i]];
	if (shape === 'step') return { time, value: a.value };
	const width = b.time - a.time;
	const s = (time - a.time) / width;
	if (shape === 'line') return { time, value: a.value + (b.value - a.value) * s };
	const m = slopes(points);
	const value = (2 * s ** 3 - 3 * s ** 2 + 1) * a.value + (s ** 3 - 2 * s ** 2 + s) * width * m[i - 1] + (3 * s ** 2 - 2 * s ** 3) * b.value + (s ** 3 - s ** 2) * width * m[i];
	return { time, value };
}

/** Balkenbreite: gewünscht oder passend zum Zeitraum. Mehr als gut 100 Balken erkennt niemand mehr. */
export function unitFor(hours: number, wanted?: string): Unit {
	const best: Unit = hours <= 3 ? 'minutes' : hours <= 72 ? 'hour' : hours <= 1488 ? 'day' : 'month';
	if (wanted === 'hour') return hours <= 120 ? 'hour' : best;
	if (wanted === 'day') return hours <= 2880 ? 'day' : best;
	return wanted === 'month' ? 'month' : best;
}

const floor = (time: number, unit: Unit) => {
	const d = new Date(time);
	if (unit === 'minutes') d.setMinutes(Math.floor(d.getMinutes() / 10) * 10, 0, 0);
	else d.setMinutes(0, 0, 0);
	if (unit === 'day' || unit === 'month') d.setHours(0);
	if (unit === 'month') d.setDate(1);
	return d;
};
/** Grenzen der Balken, an vollen Stunden, Tagen oder Monaten ausgerichtet. Der letzte reicht über jetzt hinaus. */
export function edges(start: number, end: number, unit: Unit): number[] {
	const d = floor(start, unit);
	const list: number[] = [];
	for (;;) {
		list.push(+d);
		if (+d > end) break;
		if (unit === 'minutes') d.setTime(+d + 600_000);
		else if (unit === 'hour') d.setTime(+d + 3_600_000);
		else if (unit === 'day') d.setDate(d.getDate() + 1);
		else d.setMonth(d.getMonth() + 1);
	}
	// Der erste Abschnitt ist angeschnitten, außer es gibt nur diesen einen
	return list[0] < start && list.length > 2 ? list.slice(1) : list;
}

/** Mittelwert nach Dauer: Ein Wert zählt so lange, bis der nächste kommt */
export function average(points: Point[], from: number, to: number): number | undefined {
	const inside = points.filter((p) => p.time >= from && p.time < to);
	if (inside.some((p) => p.min !== undefined)) {
		const known = inside.filter((p) => p.min !== undefined);
		return known.reduce((sum, p) => sum + p.value, 0) / known.length;
	}
	const before = points.findLast((p) => p.time < from);
	const all = before ? [{ time: from, value: before.value }, ...inside] : inside;
	let [sum, time] = [0, 0];
	all.forEach((p, i) => {
		const span = (all[i + 1]?.time ?? to) - p.time;
		sum += p.value * span;
		time += span;
	});
	return time > 0 ? sum / time : all.at(-1)?.value;
}

/** Zuwachs eines Zählers. Springt er zurück (neuer Tag, neues Gerät), zählt er ab null weiter. */
function growth(points: Point[], from: number, to: number): number | undefined {
	const inside = points.filter((p) => p.time > from && p.time <= to);
	if (inside.some((p) => p.change !== undefined)) return inside.reduce((sum, p) => sum + (p.change ?? 0), 0);
	const before = points.findLast((p) => p.time <= from);
	if (!inside.length) return before ? 0 : undefined;
	let last = before?.value ?? inside[0].value;
	let sum = 0;
	for (const p of inside) {
		sum += p.value >= last ? p.value - last : p.value < last * 0.9 ? p.value : 0;
		last = p.value;
	}
	return sum;
}

export function barsOf(points: Point[], limits: number[], calc: Calc, now: number): Bar[] {
	return limits.slice(1).flatMap((to, i) => {
		const time = limits[i];
		const until = Math.min(to, now);
		if (until <= time) return [];
		let value: number | undefined;
		if (calc === 'change') value = growth(points, time, until);
		else if (calc === 'mean') value = average(points, time, until);
		else {
			const before = points.findLast((p) => p.time < time);
			const inside = points.filter((p) => p.time >= time && p.time <= until);
			const list = [...(before ? [before.value] : []), ...inside.map((p) => p[calc] ?? p.value)];
			value = list.length ? Math[calc](...list) : undefined;
		}
		return value === undefined ? [] : [{ time, to, value }];
	});
}

export function statsOf(points: Point[], now: number) {
	if (!points.length) return undefined;
	let [min, max] = [Infinity, -Infinity];
	for (const p of points) {
		min = Math.min(min, p.min ?? p.value);
		max = Math.max(max, p.max ?? p.value);
	}
	return { min, max, mean: average(points, points[0].time, Math.max(now, points.at(-1)!.time + 1))! };
}

/** Kleine Kurve ohne Achsen in einem Feld von 100 × 100. Links beginnt der Zeitraum, rechts ist jetzt. */
export function sparkOf(points: Point[], from: number, to: number): { line: string; area: string } | undefined {
	const list = points.filter((p) => p.time <= to);
	if (!list.length) return;
	// Ein Wert gilt, bis ein neuer kommt
	if (list.at(-1)!.time < to) list.push({ time: to, value: list.at(-1)!.value });
	if (list.length < 2) return;
	const values = list.map((p) => p.value);
	const [low, high] = [Math.min(...values), Math.max(...values)];
	const x = (time: number) => Math.max(0, ((time - from) / (to - from || 1)) * 100);
	const y = (value: number) => (high === low ? 50 : 94 - ((value - low) / (high - low)) * 88);
	const line = pathOf(list, 'smooth', x, y);
	return { line, area: `${line}L100 100L${x(list[0].time).toFixed(1)} 100Z` };
}
