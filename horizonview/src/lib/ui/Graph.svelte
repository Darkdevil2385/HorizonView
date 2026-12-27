<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, number } from '$lib/ha/format';
	import { loadHistory, thin, type Point } from '$lib/ha/history.svelte';
	import { locale, t } from '$lib/i18n';
	import Tip, { pointAt, type Spot } from './Tip.svelte';
	import { barsOf, edges, pathOf, statsOf, unitFor, valueAt, type Calc, type Shape } from './curve';

	interface Line {
		id: string;
		name?: string;
		color?: string;
		/** ohne Angabe: gefüllt, wenn die Kurve allein steht */
		style?: 'line' | 'area' | 'bars';
	}
	interface Limit {
		value: number;
		name?: string;
		color?: string;
	}
	interface Look {
		shape?: Shape;
		stroke?: number;
		/** feste Skala statt der passenden */
		min?: number;
		max?: number;
		limits?: Limit[];
		/** Zahlen links an der Skala */
		scale?: boolean;
		/** unter der Kurve: aktueller Wert oder kleinster, mittlerer und größter */
		info?: 'values' | 'stats';
		unit?: string;
		calc?: Calc;
	}
	let { look = {}, lines, hours = 24, height: fixed = 90, axis = true, grow = false, legend = true, split = false }: { lines: Line[]; look?: Look; hours?: number; height?: number; axis?: boolean; legend?: boolean; /** Jede Kurve in eigenem Streifen mit eigener Skala, so wie im Fenster des Sensors */ split?: boolean; /** füllt eine Karte mit fester Höhe */ grow?: boolean } = $props();

	const COLORS = ['var(--accent)', '#e8a33d', '#6aa8ff', '#e874b4'];
	let data = $state.raw<Record<string, Point[]>>();
	let failed = $state(false);
	let width = $state(300);
	/** Nur in Karten mit fester Höhe größer als null, siehe `.plot` */
	let free = $state(0);
	const height = $derived(grow && free > 0 ? free : fixed);
	let hover = $state<number>();
	/** Platz der Anzeige im Fenster */
	let spot = $state.raw<Spot>({ x: 0, top: 0, bottom: 0, right: 0 });
	function move(e: PointerEvent) {
		const at = pointAt(e);
		hover = at.share * width;
		spot = at.spot;
	}

	const key = $derived(lines.map((l) => l.id).join());
	$effect(() => {
		const ids = key.split(',').filter(Boolean);
		const span = hours;
		let alive = true;
		const load = () =>
			loadHistory(ids, span)
				.then((d) => alive && ((data = d), (failed = false)))
				.catch(() => alive && (failed = true));
		if (ids.length) load();
		const timer = setInterval(load, 5 * 60_000);
		return () => {
			alive = false;
			clearInterval(timer);
		};
	});

	/** Alle Kurven enden an derselben Stelle: Ein Wert gilt, bis ein neuer kommt */
	const last = $derived(Math.max(0, ...lines.map((l) => data?.[l.id]?.at(-1)?.time ?? 0)));
	const hold = (points: Point[], newest?: Point) => (newest && points.at(-1)!.time < last ? [...points, { time: last, value: newest.value }] : points);
	const unit = $derived(unitFor(hours, look.unit));
	const limits = $derived(last && lines.some((l) => l.style === 'bars') ? edges(last - hours * 3_600_000, last, unit) : []);
	/** Zähler wie kWh zeigen je Balken, was dazukam */
	const counts = (id: string) => String(ha.get(id)?.attributes.state_class ?? '').startsWith('total');
	/** Selbst gewählte Farben nicht noch einmal vergeben */
	const palette = $derived(COLORS.filter((c) => !lines.some((l) => l.color?.toLowerCase() === c)));
	const series = $derived(lines.map((l, i) => {
		const color = l.color ?? palette[lines.slice(0, i).filter((o) => !o.color).length % palette.length];
		const raw = data?.[l.id] ?? [];
		if (l.style === 'bars') {
			const calc = look.calc ?? (counts(l.id) ? 'change' : 'mean');
			const bars = barsOf(raw, limits, calc, last);
			return { ...l, color, raw, points: bars as Point[], bars, sum: calc === 'change' ? bars.reduce((n, b) => n + b.value, 0) : undefined };
		}
		return { ...l, color, raw, bars: undefined, sum: undefined, points: hold(thin(data?.[l.id] ?? [], split ? Math.max(60, Math.round(width / 3)) : Math.max(24, Math.round(width / 5))), raw.at(-1)) };
	}));
	const values = $derived(series.flatMap((s) => s.points.map((p) => p.value)));
	const end = $derived(limits.at(-1) ?? last);
	const start = $derived(limits[0] ?? end - hours * 3_600_000);
	const rangeOf = (list: number[], bars: boolean) => {
		if (!split) list = [...list, ...(look.limits ?? []).map((l) => l.value)];
		if (bars) list = [...list, 0];
		const low = look.min ?? Math.min(...list);
		const high = look.max ?? Math.max(...list);
		if (look.min !== undefined || bars) return { min: low, span: high - low || 1 };
		// Messwerte wie Leistung beginnen bei null, Temperaturen nicht
		const min = low >= 0 && low < high * 0.6 ? 0 : low;
		return { min, span: high - min || 1 };
	};
	const ranges = $derived(split ? series.map((s) => rangeOf(s.points.map((p) => p.value), Boolean(s.bars))) : [rangeOf(values, limits.length > 0)]);
	/** Höhe eines Streifens, ohne `split` gibt es nur einen */
	const strip = $derived(height / (split ? series.length || 1 : 1));
	const floor = $derived((i: number) => (split ? (i + 1) * strip : height) - 5);
	const fmt = (v: number) => number(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 1 ? 2 : 3);
	/** Platz links für die Zahlen der Skala */
	const pad = $derived(look.scale ? Math.max(...ranges.flatMap((r) => (split ? [0, 1] : [0, 0.5, 1]).map((part) => fmt(r.min + r.span * part).length))) * 6.4 + 8 : 0);
	const x = $derived((time: number) => pad + ((time - start) / (end - start || 1)) * (width - pad));
	const y = $derived((value: number, i: number) => floor(i) - ((value - ranges[split ? i : 0].min) / ranges[split ? i : 0].span) * Math.max(4, strip - 12));
	const shape = $derived(look.shape ?? 'line');
	const path = $derived((points: Point[], line: number) => pathOf(points, shape, x, (v) => y(v, line)));
	const barred = $derived(series.filter((s) => s.bars));
	/** Balken mehrerer Sensoren stehen nebeneinander */
	function box(b: { time: number; to: number; value: number }, i: number, id: string) {
		const wide = x(b.to) - x(b.time);
		const share = split ? 1 : barred.length;
		const own = Math.max(1, (wide * 0.78) / share);
		const zero = Math.min(floor(i), Math.max(floor(i) - strip + 7, y(0, i)));
		const top = y(b.value, i);
		return { x: x(b.time) + wide * 0.11 + (split ? 0 : barred.findIndex((s) => s.id === id)) * own, width: Math.max(1, own - (share > 1 && own > 4 ? 1 : 0)), y: Math.min(top, zero), height: Math.max(b.value ? 1 : 0, Math.abs(zero - top)), rx: Math.min(4, own / 3) };
	}
	const at = $derived(hover === undefined ? 0 : start + Math.max(0, (hover - pad) / (width - pad || 1)) * (end - start));
	const drawn = $derived(values.length > 1 || (values.length > 0 && limits.length > 0));
	const picked = $derived(
		hover === undefined
			? undefined
			: series.map((s) => ({ ...s, point: s.bars ? s.bars.find((b) => at >= b.time && at < b.to) : at > last ? undefined : valueAt(s.points, at, shape) }))
	);
	/** „queries“ von AdGuard sagt nichts, was nicht schon im Namen steht */
	const day = (time: number, o: Intl.DateTimeFormatOptions) => new Date(time).toLocaleDateString(locale(), o);
	/** Beschriftung unten: Uhrzeit, bei langen Zeiträumen das Datum */
	const mark = $derived((time: number) => (hours <= 48 ? clock(time) : hours > 4400 ? day(time, { month: 'short', year: '2-digit' }) : day(time, { day: 'numeric', month: 'numeric' })));
	const when = $derived.by(() => {
		const bar = picked?.find((s) => s.bars)?.point as { time: number; to: number } | undefined;
		if (!bar) return `${dayName(new Date(at))}, ${clock(at)}`;
		if (unit === 'month') return day(bar.time, { month: 'long', year: 'numeric' });
		return unit === 'day' ? day(bar.time, { weekday: 'short', day: 'numeric', month: 'short' }) : `${dayName(new Date(bar.time))}, ${clock(bar.time)} – ${clock(bar.to)}`;
	});
	const clip = $props.id();
	const unitOf = (id: string) => String(ha.get(id)?.attributes.unit_of_measurement ?? '').replace(/^queries$/, '');
</script>

<svelte:window onscrollcapture={() => (hover = undefined)} />
{#snippet chart()}
		<svg
			{width}
			{height}
			role="img"
			aria-label={t('Verlauf von {names}', { names: series.map((s) => s.name ?? s.id).join(', ') })}
			onpointermove={move}
			onpointerdown={move}
			onpointercancel={() => (hover = undefined)}
			onpointerleave={() => (hover = undefined)}
		>
			<clipPath id={clip}><rect x={pad} y={look.min === undefined && look.max === undefined ? -6 : 0} width={Math.max(0, width - pad)} height={height + (look.min === undefined && look.max === undefined ? 12 : -4)} /></clipPath>
			{#each ranges as r, i (i)}
				<line x1={pad} x2={width} y1={floor(i)} y2={floor(i)} stroke="var(--line)" />
				{#if look.scale}{#each [0.5, 1] as part (part)}{const line = $derived(y(r.min + r.span * part, i))}<line x1={pad} x2={width} y1={line} y2={line} stroke="var(--line)" stroke-dasharray="2 5" />{/each}{/if}
			{/each}
			<g clip-path="url(#{clip})">
			{#each series as s, i (s.id)}
				{#if s.bars}
					{#each s.bars as b (b.time)}<rect {...box(b, i, s.id)} fill={s.color} opacity={hover === undefined || (at >= b.time && at < b.to) ? 1 : 0.45} />{/each}
				{/if}
			{/each}
			{#each series as s, i (s.id)}
				{#if !s.bars && s.points.length > 1}
					{#if s.style ? s.style === 'area' : split || series.length === 1}
						<path d="{path(s.points, i)}L{x(s.points.at(-1)!.time)} {floor(i)}L{x(s.points[0].time)} {floor(i)}Z" fill={s.color} opacity=".13" />
					{/if}
					<path d={path(s.points, i)} fill="none" stroke={s.color} stroke-width={look.stroke ?? 2} stroke-linejoin="round" />
				{/if}
			{/each}
			</g>
			{#if !split}{#each look.limits ?? [] as l, i (i)}
				<line x1={pad} x2={width} y1={y(l.value, 0)} y2={y(l.value, 0)} stroke={l.color ?? 'var(--warn)'} stroke-width="1.5" stroke-dasharray="6 4" />
				{#if l.name}<text x={width} y={y(l.value, 0) < 16 ? y(l.value, 0) + 13 : y(l.value, 0) - 4} text-anchor="end">{l.name}</text>{/if}
			{/each}{/if}
			{#if look.scale}{#each ranges as r, i (i)}{#each split ? [0, 1] : [0, 0.5, 1] as part (part)}<text x="0" y={y(r.min + r.span * part, i) + 4}>{fmt(r.min + r.span * part)}</text>{/each}{/each}{/if}
			{#each picked ?? [] as s, i (s.id)}
				{#if s.point && !s.bars}
					<circle cx={x(s.point.time)} cy={Math.min(height - 5, Math.max(0, y(s.point.value, i)))} r="4" fill={s.color} stroke="var(--rail)" stroke-width="2" />
				{/if}
			{/each}
		</svg>
{/snippet}
<div class={['graph', { grow }]} bind:clientWidth={width}>
	{#if grow}<div class="plot" bind:clientHeight={free}>{#if drawn}{@render chart()}{/if}</div>{:else if drawn}{@render chart()}{/if}
	{#if drawn}
		{#if picked?.some((s) => s.point)}
			<Tip {spot}>
				<small>{when}</small>
				{#each picked as s (s.id)}
					{#if s.point}<b>{s.name && (series.length > 1 || !legend) ? `${s.name}: ` : ''}{fmt(s.point.value)} {unitOf(s.id)}</b>{/if}
				{/each}
			</Tip>
		{/if}
		{#if axis}
			<div class="between dim axis" style:padding-left="{pad}px"><span>{mark(start)}</span><span>{mark((start + end) / 2)}</span><span>{t('Jetzt')}</span></div>
		{/if}
		{#if (legend && series.length > 1) || look.info === 'stats'}
			<div class={['legend', { stats: look.info === 'stats' }]}>
				{#each series as s (s.id)}
					{const sum = $derived(look.info === 'stats' && s.sum === undefined ? statsOf(s.raw, last) : undefined)}
					<small class="flex">{#if series.length > 1}<i style:background={s.color}></i><span class="cut">{s.name ?? s.id}</span>{/if}
						{#if look.info === 'values'}<b>{ha.num(s.id) === undefined ? '–' : fmt(ha.num(s.id)!)} {unitOf(s.id)}</b>
						{:else if look.info === 'stats' && s.sum !== undefined}<span>{t('Summe')}</span><b>{fmt(s.sum)} {unitOf(s.id)}</b>
						{:else if sum}<span title={t('Kleinster Wert')}>↓ <b>{fmt(sum.min)}</b></span><span title={t('Mittelwert')}>Ø <b>{fmt(sum.mean)}</b></span><span title={t('Größter Wert')}>↑ <b>{fmt(sum.max)}</b> {unitOf(s.id)}</span>{/if}
					</small>
				{/each}
			</div>
		{/if}
	{:else}
		<div class="empty" style:min-height="{height}px">{failed ? t('Verlauf nicht verfügbar') : data ? t('Noch keine Werte') : t('Lädt …')}</div>
	{/if}
</div>

<style>
	.graph {
		position: relative;
		min-width: 0;
	}
	svg {
		display: block;
		overflow: visible;
		touch-action: pan-y;
	}
	.axis {
		font-size: 11px;
		padding-top: 4px;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		padding-top: 6px;
	}
	.legend .flex {
		gap: 6px;
	}
	.legend.stats {
		justify-content: space-between;
	}
	b {
		color: var(--fg);
	}
	text {
		font-size: 11px;
		fill: var(--dim);
		stroke: var(--rail);
		stroke-width: 3px;
		paint-order: stroke;
		stroke-linejoin: round;
		pointer-events: none;
	}
	i {
		flex: none;
		width: 9px;
		height: 9px;
		border-radius: 3px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	/* Misst die freie Höhe. Die Kurve liegt darin und macht den Platz selbst nie größer. */
	.plot {
		display: contents;
	}
	:global([data-fit]) .grow {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	:global([data-fit]) .grow .plot {
		position: relative;
		display: block;
		flex: 1 1 0;
		min-height: 60px;
	}
	:global([data-fit]) .grow .plot > svg {
		position: absolute;
		inset: 0;
		height: 100%;
	}
	:global([data-fit~='1']) .grow .plot {
		min-height: 34px;
	}
	:global([data-fit~='1']) .grow .axis {
		display: none;
	}
	:global([data-fit~='2']) .grow .legend {
		display: none;
	}
	:global([data-fit~='2']) .grow .plot {
		min-height: 18px;
	}
	:global([data-fit~='3']) .grow {
		display: none;
	}
</style>
