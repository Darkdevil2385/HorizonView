import { ha } from './ha.svelte';

export interface Point {
	time: number;
	value: number;
	/** nur aus der Statistik: Grenzen und Zuwachs in diesem Abschnitt */
	min?: number;
	max?: number;
	change?: number;
}

const cache = new Map<string, { at: number; data: Promise<Record<string, Point[]>> }>();

/** Zahlenverlauf mehrerer Sensoren. Fünf Minuten gemerkt, damit Ansichtswechsel HA nicht belasten. */
export function loadHistory(ids: string[], hours: number): Promise<Record<string, Point[]>> {
	const key = `${hours}:${ids.join()}`;
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < 5 * 60_000) return hit.data;
	const end = Date.now();
	const data = hours > 168 ? statistics(ids, hours, end) : states(ids, hours, end);
	data.catch(() => cache.delete(key));
	cache.set(key, { at: Date.now(), data });
	return data;
}

/**
 * Einzelne Messwerte hebt Home Assistant nur einige Tage auf, die Langzeitstatistik für immer.
 * Sensoren ohne Statistik zeigen, was von den Messwerten noch da ist.
 */
async function statistics(ids: string[], hours: number, end: number): Promise<Record<string, Point[]>> {
	type Row = { start: number; end: number; mean?: number | null; state?: number | null; min?: number | null; max?: number | null; change?: number | null };
	const raw: Record<string, Row[]> = await ha.send<Record<string, Row[]>>({
		type: 'recorder/statistics_during_period',
		start_time: new Date(end - hours * 3_600_000).toISOString(),
		statistic_ids: ids,
		period: hours > 1488 ? 'day' : 'hour',
		types: ['mean', 'min', 'max', 'state', 'change']
	}).catch(() => ({}));
	const without = ids.filter((id) => !raw[id]?.length);
	const found: Record<string, Point[]> = without.length ? await states(without, hours, end) : {};
	for (const id of ids) {
		if (!raw[id]?.length) continue;
		found[id] = raw[id].flatMap((r) => {
			const value = r.mean ?? r.state;
			return value == null ? [] : [{ time: (r.start + r.end) / 2, value, min: r.min ?? undefined, max: r.max ?? undefined, change: r.change ?? undefined }];
		});
		const now = ha.num(id);
		if (now !== undefined) found[id].push({ time: end, value: now });
	}
	return found;
}

function states(ids: string[], hours: number, end: number): Promise<Record<string, Point[]>> {
	return ha
		.send<Record<string, { s: string; lu: number }[]>>({
			type: 'history/history_during_period',
			start_time: new Date(end - hours * 3_600_000).toISOString(),
			end_time: new Date(end).toISOString(),
			entity_ids: ids,
			minimal_response: true,
			no_attributes: true,
			significant_changes_only: false
		})
		.then((raw) =>
			Object.fromEntries(
				ids.map((id) => [
					id,
					(raw[id] ?? [])
						.map((p) => ({ time: p.lu * 1000, value: Number.parseFloat(p.s) }))
						.filter((p) => Number.isFinite(p.value))
				])
			)
		);
}

/** Auf höchstens `count` Stützstellen mitteln, sonst werden Tagesverläufe zu Tausenden Punkten */
export function thin(points: Point[], count: number): Point[] {
	if (points.length <= count) return points;
	const start = points[0].time;
	const width = (points.at(-1)!.time - start) / count || 1;
	const sums = new Map<number, { time: number; value: number; n: number }>();
	for (const p of points) {
		const i = Math.min(count - 1, Math.floor((p.time - start) / width));
		const s = sums.get(i) ?? { time: 0, value: 0, n: 0 };
		sums.set(i, { time: s.time + p.time, value: s.value + p.value, n: s.n + 1 });
	}
	return [...sums.values()].map((s) => ({ time: s.time / s.n, value: s.value / s.n }));
}
