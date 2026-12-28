<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, money, number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Tip, { pointAt, type Spot } from '$lib/ui/Tip.svelte';
	import { pathOf } from '$lib/ui/curve';
	import { averagePrice, cheapestWindow, dayStart, nextTime, onDay, priceFrom, priceLevel, priceRange, sensorSlots, slotAt, tibberSlots, windowHours, withExtra, type PriceLevel, type PriceSlot } from './logic';
	let { config }: { config: Config } = $props();

	let tibber = $state.raw<PriceSlot[]>([]);
	let failed = $state(false);
	const today = $derived(dayStart(app.now.getTime()));
	$effect(() => {
		if (config.source !== 'tibber') return;
		const [start, home] = [today, config.home as string | undefined];
		let alive = true;
		const load = () =>
			ha
				.call('tibber.get_prices', { start: new Date(start).toISOString(), end: new Date(dayStart(start, 2)).toISOString() }, undefined, true)
				.then((r) => alive && ((tibber = tibberSlots(r?.response, home || undefined)), (failed = !tibber.length)))
				.catch(() => alive && (failed = true));
		load();
		const timer = setInterval(load, 30 * 60_000);
		return () => {
			alive = false;
			clearInterval(timer);
		};
	});
	const slots = $derived(withExtra(config.source === 'tibber' ? tibber : sensorSlots(ha.get(config.entity)), Number(config.vat) || 0, Number(config.extra) || 0));
	const time = $derived(app.now.getTime());
	const now = $derived(slotAt(slots, time));
	const todays = $derived(onDay(slots, time));
	const tomorrow = $derived(onDay(slots, dayStart(time, 1)));
	let day = $state<'today' | 'tomorrow'>('today');
	const spread = $derived(config.span === 'both' || config.span === 'next');
	const shown = $derived(config.span === 'next' ? slots.filter((s) => s.end > time && s.start < time + 24 * 3_600_000) : config.span === 'both' ? [...todays, ...tomorrow] : day === 'tomorrow' && tomorrow.length ? tomorrow : todays);
	/** Auf der Karte gewählte Dauer */
	let length = $state<number>();
	const hours = $derived(windowHours(length ?? config.hours));
	const best = $derived(config.showBest === false ? undefined : cheapestWindow(slots, hours, time));
	/** Eigene Vorhaben, z. B. die Spülmaschine bis 7 Uhr */
	const plans = $derived(
		((config.plans ?? []) as Config[]).filter((p) => p.hours).map((p) => {
			const until = nextTime(p.until, time);
			const window = cheapestWindow(slots, Number(p.hours), time, until);
			const cost = (price?: number) => (p.kwh && price !== undefined ? (price * Number(p.kwh)) / 100 : undefined);
			return { ...p, window, cost: cost(window?.average), direct: cost(priceFrom(slots, Number(p.hours), time)) } as Config;
		})
	);
	const range = $derived(priceRange(shown));
	const low = $derived(Math.min(0, range.min));
	const optional = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v));
	const limits = $derived(config.scale === 'own' ? { low: optional(config.cheap) ?? 20, high: optional(config.dear) ?? 35 } : undefined);
	const level = $derived(now ? priceLevel(now.price, todays, limits) : 'mid');
	const COLOR = $derived<Record<PriceLevel, string>>({ low: config.colorLow || 'var(--good)', mid: config.colorMid || 'var(--warn)', high: config.colorHigh || 'var(--bad)' });
	const digits = $derived(Number(config.digits ?? 1));
	const average = $derived(averagePrice(shown));
	const high = $derived((price: number) => ((price - low) / (range.max - low || 1)) * 100);
	const id = $props.id();
	/** Bei der Linie liegt jeder Preis in der Mitte seines Abschnitts */
	const line = $derived.by(() => {
		if (config.view !== 'line' || !shown.length) return undefined;
		const width = 100 / shown.length;
		const points = shown.map((s, i) => ({ time: (i + 0.5) * width, value: s.price }));
		const ends = [{ time: 0, value: points[0].value }, ...points, { time: 100, value: points.at(-1)!.value }];
		return { path: pathOf(ends, 'smooth', (x) => x, (v) => 98 - high(v) * 0.94), stops: points.map((p) => ({ at: p.time, color: COLOR[priceLevel(p.value, shown, limits)] })) };
	});
	/** Nächster Abschnitt, der als günstig gilt */
	const next = $derived(level === 'low' ? undefined : slots.find((s) => s.start > time && priceLevel(s.price, onDay(slots, s.start), limits) === 'low'));
	const values = $derived(((config.values ?? []) as string[]).flatMap((key): [string, string][] => {
		if (key === 'min') return [[t('Tiefster'), `${number(range.min, digits)} ct`]];
		if (key === 'max') return [[t('Höchster'), `${number(range.max, digits)} ct`]];
		if (key === 'average' && average !== undefined) return [[t('Durchschnitt'), `${number(average, digits)} ct`]];
		if (key === 'next') return [[t('Wieder günstig'), level === 'low' ? t('Jetzt') : next ? `${dayName(new Date(next.start), app.now)} ${clock(next.start)}` : '–']];
		return [];
	}));
	const WORD = { low: 'Günstig', mid: 'Normal', high: 'Teuer' };
	/** Höhe eines Preises im Diagramm, die Linie lässt oben und unten etwas Luft */
	const rise = $derived((price: number) => (line ? high(price) * 0.94 + 2 : Math.max(4, high(price))));
	/** Die günstigsten Stunden als ein Streifen, auch über Mitternacht hinweg */
	const band = $derived.by(() => {
		if (!best) return undefined;
		const hit = shown.map((s) => s.start < best.end && s.end > best.start);
		const from = hit.indexOf(true);
		return from < 0 ? undefined : { left: (from / shown.length) * 100, width: ((hit.lastIndexOf(true) + 1 - from) / shown.length) * 100 };
	});
	/** Maus oder Finger, von 0 bis 1 über das ganze Diagramm. Einzelne Viertelstunden wären dafür zu schmal. */
	let point = $state.raw<ReturnType<typeof pointAt>>();
	const index = $derived(point ? Math.min(shown.length - 1, Math.floor(point.share * shown.length)) : -1);
	const picked = $derived(index < 0 ? undefined : shown[index]);
	const spot = $derived.by((): Spot | undefined => {
		if (!point || !picked) return undefined;
		const { x, top, bottom, right } = point.spot;
		const y = bottom - ((bottom - top) * rise(picked.price)) / 100;
		return { x, top: y - 4, bottom: y + 4, right };
	});
	const move = (e: PointerEvent) => (point = pointAt(e));
	const leave = () => (point = undefined);
</script>

<svelte:window onscrollcapture={leave} />
<div class="between">
	<div><h3>{config.title || t('Strompreis')}</h3>{#if now}<div class="big">{number(now.price, digits)} <small>ct/kWh</small></div>{/if}</div>
	{#if now}<span class="chip" style:color={COLOR[level]}><Icon name={level === 'low' ? 'mdi:arrow-down-bold' : level === 'high' ? 'mdi:arrow-up-bold' : 'mdi:minus-thick'} size={15} />{t(WORD[level])}</span>{/if}
</div>
{#if shown.length}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class={['bars', { curve: line, dense: shown.length > 48 }]} style:height={config.height ? `${Number(config.height)}px` : undefined} onpointermove={move} onpointerdown={move} onpointerleave={leave} onpointercancel={leave}>
		{#if band}<span class="best" style:left="{band.left}%" style:width="{band.width}%"></span>{/if}
		{#if line}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="{id}-c" gradientUnits="userSpaceOnUse" x1="0" x2="100" y1="0" y2="0">{#each line.stops as s, i (i)}<stop offset="{s.at}%" style:stop-color={s.color} />{/each}</linearGradient></defs><path class="area" d="{line.path}L100 100L0 100Z" fill="url(#{id}-c)" /><path d={line.path} stroke="url(#{id}-c)" /></svg>{/if}
		{#if config.mean && average !== undefined}<span class="mean" style:bottom="{line ? rise(average) : high(average)}%"></span>{/if}
		{#each shown as s (s.start)}
			<div class={{ now: s === now, past: s.end <= time, picked: s === picked }}>{#if !line}<i style:height="{rise(s.price)}%" style:background={COLOR[priceLevel(s.price, shown, limits)]}></i>{/if}</div>
		{/each}
		{#if line && picked}<span class="guide" style:left="{((index + 0.5) / shown.length) * 100}%"></span><span class="dot" style:left="{((index + 0.5) / shown.length) * 100}%" style:bottom="{rise(picked.price)}%" style:background={COLOR[priceLevel(picked.price, shown, limits)]}></span>{/if}
	</div>
	{#if picked && spot}<Tip {spot}><small>{dayName(new Date(picked.start), app.now)}, {clock(picked.start)} – {clock(picked.end)}</small><b>{number(picked.price, digits)} ct/kWh</b></Tip>{/if}
	<div class="between axis"><small>{clock(shown[0].start)}</small><small>{number(range.min, digits)} – {number(range.max, digits)} ct</small><small>{clock(shown.at(-1)!.end)}</small></div>
	{#if values.length}<div class="values">{#each values as [name, text] (name)}<div><small>{name}</small><b class="cut">{text}</b></div>{/each}</div>{/if}
	{#if tomorrow.length && !spread}<div class="seg"><button class={{ on: day === 'today' }} onclick={() => (day = 'today')}>{t('Heute')}</button><button class={{ on: day === 'tomorrow' }} onclick={() => (day = 'tomorrow')}>{t('Morgen')}</button></div>{/if}
	{#if config.choose}<div class="seg" role="group" aria-label={t('Dauer')}>{#each [1, 2, 3, 4, 6] as h (h)}<button class={{ on: hours === h }} aria-pressed={hours === h} onclick={() => (length = h)}>{h} h</button>{/each}</div>{/if}
	{#if best}<div class="flex hint"><Icon name="mdi:clock-check-outline" /><span><b>{t('Günstigste {n} Stunden', { n: number(hours) })}</b><br /><small>{dayName(new Date(best.start), app.now)} {clock(best.start)} – {clock(best.end)} · Ø {number(best.average, digits)} ct</small></span></div>{/if}
	{#each plans as p, i (i)}
		<div class="flex hint plan"><Icon name={p.icon || 'mdi:washing-machine'} /><span class="grow"><b>{p.name || t('{n} Stunden', { n: number(Number(p.hours)) })}</b><br /><small>{#if p.window}{p.window.start - time < 60_000 ? t('Am besten jetzt') : t('Am besten {time}', { time: `${dayName(new Date(p.window.start), app.now)} ${clock(p.window.start)}` })} · Ø {number(p.window.average, digits)} ct{:else}{t('Dafür fehlen noch Preise')}{/if}</small></span>{#if p.cost !== undefined}<span class="cost"><b>{money(p.cost)}</b>{#if p.direct > p.cost + 0.005}<br /><small>{t('jetzt {cost}', { cost: money(p.direct) })}</small>{/if}</span>{/if}</div>
	{/each}
{:else}
	<div class="empty"><Icon name="mdi:cash-clock" />{failed ? t('Keine Preise von Tibber erhalten') : config.source === 'tibber' ? t('Lädt …') : t('Wähle einen Sensor mit Stundenpreisen oder Tibber')}</div>
{/if}

<style>
	.bars {
		display: flex;
		align-items: stretch;
		height: 110px;
		margin-top: 14px;
	}
	/* Bei Viertelstunden nur wenige Pixel breit, ein Abstand dazwischen würde das Diagramm sprengen */
	.bars > div {
		position: relative;
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: flex-end;
		padding: 0 1px;
	}
	.bars i {
		display: block;
		width: 100%;
		border-radius: 4px 4px 0 0;
		opacity: 0.75;
	}
	/* Sonst bliebe bei zwei Tagen in Viertelstunden vom Balken nichts übrig */
	.bars.dense > div {
		padding: 0;
	}
	.bars.dense i {
		border-radius: 1px 1px 0 0;
	}
	.bars {
		position: relative;
		touch-action: pan-y;
	}
	.guide,
	.dot {
		position: absolute;
		pointer-events: none;
	}
	.guide {
		inset-block: 0;
		border-left: 1px solid var(--dim);
		opacity: 0.6;
	}
	.dot {
		width: 11px;
		height: 11px;
		border: 2px solid var(--rail);
		border-radius: 50%;
		translate: -50% 50%;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	path:not(.area) {
		fill: none;
		stroke-width: 2.5;
		vector-effect: non-scaling-stroke;
	}
	.area {
		opacity: 0.22;
		stroke: none;
	}
	.mean {
		position: absolute;
		inset-inline: 0;
		border-top: 1.5px dashed var(--dim);
		pointer-events: none;
		z-index: 1;
	}
	.curve .now {
		background: linear-gradient(90deg, transparent calc(50% - 1px), var(--fg) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px));
	}
	.values {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 6px 16px;
		margin-bottom: 10px;
	}
	.values b {
		display: block;
	}
	.seg + .seg {
		margin-top: 8px;
	}
	.cost {
		text-align: right;
		white-space: nowrap;
	}
	.past i {
		opacity: 0.3;
	}
	.picked i,
	.now i {
		opacity: 1;
	}
	.now i {
		outline: 2px solid var(--fg);
	}
	.best {
		position: absolute;
		inset-block: 0;
		pointer-events: none;
		background: linear-gradient(0deg, color-mix(in srgb, var(--accent) 26%, transparent), transparent);
		border-bottom: 3px solid var(--accent);
	}
	.axis {
		margin: 6px 0 10px;
	}
	.hint {
		margin-top: 12px;
		padding: 11px 13px;
		border-radius: 15px;
		background: var(--box);
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .bars {
		flex: 1 1 0;
		min-height: 90px;
		height: auto;
	}
	:global([data-fit~='1']) .bars {
		min-height: 52px;
		margin-top: 8px;
	}
	:global([data-fit~='1']) .values,
	:global([data-fit~='1']) .seg {
		display: none;
	}
	:global([data-fit~='1']) .hint + .hint + .hint {
		display: none;
	}
	:global([data-fit~='1']) .hint {
		margin-top: 5px;
		padding: 5px 11px;
	}
	:global([data-fit~='1']) .axis {
		margin: 3px 0 4px;
	}
	:global([data-fit~='2']) .hint,
	:global([data-fit~='2']) .axis {
		display: none;
	}
	:global([data-fit~='2']) .bars {
		min-height: 26px;
		margin-top: 5px;
	}
	:global([data-fit~='3']) .bars {
		display: none;
	}
</style>
