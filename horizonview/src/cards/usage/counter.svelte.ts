import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';
import { dayStart } from '../price/logic';
import { periodOf, unitFor, viewOf, type Span, type Sums, type View } from './logic';

type Row = { start: number; change?: number | null };
const cache = new Map<string, { at: number; data: Promise<Sums> }>();

/** Zuwachs je Abschnitt aus der Langzeitstatistik. Karten mit demselben Zähler teilen sich den Abruf. */
function load(id: string, period: 'day' | 'hour' | '5minute', from: number, to: number | undefined, keep: number): Promise<Sums> {
	const key = `${id}|${period}|${from}|${to ?? ''}`;
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < keep) return hit.data;
	const unit = unitFor(String(ha.get(id)?.attributes.unit_of_measurement ?? ''));
	const data = ha
		.send<Record<string, Row[]>>({ type: 'recorder/statistics_during_period', start_time: new Date(from).toISOString(), ...(to && { end_time: new Date(to).toISOString() }), statistic_ids: [id], period, types: ['change'], ...(unit === 'kWh' ? { units: { energy: 'kWh' } } : unit === 'm³' ? { units: { volume: 'm³' } } : {}) })
		.then((raw) => {
			const sums: Sums = new Map();
			for (const r of raw[id] ?? []) {
				if (typeof r.change !== 'number') continue;
				const d = new Date(r.start);
				const at = period === 'day' ? dayStart(r.start + 12 * 3_600_000) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).getTime();
				// Ein getauschter Zähler springt zurück, das ist kein Verbrauch
				sums.set(at, (sums.get(at) ?? 0) + Math.max(0, r.change));
			}
			return sums;
		});
	data.catch(() => cache.delete(key));
	// Alte Abfragen anderer Tage nicht ewig behalten
	if (cache.size > 60) cache.clear();
	cache.set(key, { at: Date.now(), data });
	return data;
}

/** Ein Zähler mit allem, was die Karte zeigt. Beim Aufbau einer Komponente anlegen. */
export class Counter {
	private days = $state.raw<Sums>(new Map());
	private hours = $state.raw<Sums>(new Map());
	private today = $state.raw<Sums>(new Map());
	state = $state<'loading' | 'ready' | 'empty' | 'failed'>('loading');
	private get: () => { meter: Config; span: Span; back: number; versus?: string };
	id = $derived.by(() => String(this.get().meter.entity ?? ''));
	unit = $derived.by(() => unitFor(String(ha.get(this.id)?.attributes.unit_of_measurement ?? '')));
	view = $derived.by((): View => {
		const { span, back, versus } = this.get();
		const now = app.now.getTime();
		// Die Tageswerte hinken bis zu einer Stunde hinterher, heute zählen die fünf Minuten
		const live = [...this.today.values()].reduce((a, b) => a + b, 0);
		const days = this.today.size ? new Map(this.days).set(dayStart(now), live) : this.days;
		const hours = this.today.size ? new Map([...this.hours, ...this.today]) : this.hours;
		return viewOf(days, hours, span, now, back, versus);
	});

	constructor(get: () => { meter: Config; span: Span; back: number; versus?: string }) {
		this.get = get;
		const midnight = $derived(dayStart(app.now.getTime()));
		const day = $derived(get().span === 'day' ? periodOf('day', midnight, get().back)[0] : undefined);
		const versus = $derived(get().versus);
		$effect(() => {
			const [id, today] = [this.id, midnight];
			if (!id) return void (this.state = 'empty');
			let alive = true;
			this.state = 'loading';
			const from = new Date(new Date(today).getFullYear() - 3, 0, 1).getTime();
			const all = () => load(id, 'day', from, undefined, 30 * 60_000).then((sums) => alive && ((this.days = sums), (this.state = sums.size ? 'ready' : 'empty')), () => alive && (this.state = 'failed'));
			const now = () => load(id, '5minute', today, undefined, 4 * 60_000).then((sums) => alive && (this.today = sums), () => {});
			void all();
			void now();
			const timers = [setInterval(all, 30 * 60_000), setInterval(now, 5 * 60_000)];
			return () => ((alive = false), timers.forEach(clearInterval), (this.days = new Map()), (this.today = new Map()));
		});
		$effect(() => {
			const id = this.id;
			if (!id || day === undefined) return;
			let alive = true;
			// Der gezeigte Tag und der, mit dem er verglichen wird
			const old = versus === 'year' ? dayStart(day, -364) : dayStart(day, -1);
			void Promise.all([load(id, 'hour', day, dayStart(day, 1), 30 * 60_000), load(id, 'hour', old, dayStart(old, 1), 6 * 3_600_000)]).then((parts) => alive && (this.hours = new Map(parts.flatMap((p) => [...p]))), () => {});
			return () => (alive = false);
		});
	}
}
