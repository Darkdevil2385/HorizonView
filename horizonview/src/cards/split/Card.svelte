<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { number, power } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import { dayNow, daysOf, watchMeters } from '../energy/bill.svelte';
	import { colorFor, parentOf } from '../energy/consumers';
	import { amounts, iconFor, itemsOf, labelOf, wattsNow, type Amount } from '../energy/consumers.svelte';
	import { balance, colorOf, solarOf } from '../energy/logic';
	import { spanOf, type Day } from '../energy/money';
	import { dayStart } from '../price/logic';
	import { BAR, graphOf, place, related, type House, type Part } from './flows';
	import { SPANS, type Span } from './spans';

	let { config }: { config: Config } = $props();
	const id = $props.id();
	const items = $derived(itemsOf(config));
	const spans = $derived(((config.spans ?? ['now', 'today', 'month']) as Span[]).flatMap((key) => SPANS.filter((s) => s[0] === key)));
	let picked = $state<Span>();
	const start = $derived<Span>(config.span || 'today');
	const span = $derived<Span>(picked && spans.some((s) => s[0] === picked) ? picked : start);
	const live = $derived(span === 'now');
	watchMeters(() => config);

	/** Summen des Zeitraums. Beim Wechsel bleibt das alte Bild stehen, bis das neue da ist. */
	let past = $state.raw<{ span: Span; house: House; values: Map<string, number> }>();
	let failed = $state(false);
	const midnight = $derived(dayStart(app.now.getTime()));
	const setup = $derived(JSON.stringify(config));
	const add = (days: Day[]): House => {
		const sum: Record<string, number> = {};
		for (const d of days) for (const key of ['solar', 'home', 'gridIn', 'gridOut', 'batteryIn', 'batteryOut'] as const) if (d[key] !== undefined) sum[key] = (sum[key] ?? 0) + d[key];
		return sum;
	};
	const total = (a: Amount | undefined, from: number, to: number) => [...(a?.days ?? [])].reduce((sum, [at, v]) => (at >= from && at < to ? sum + v : sum), 0);
	$effect(() => {
		const s = span;
		void [midnight, setup];
		failed = false;
		if (s === 'now') return;
		let alive = true;
		const load = () =>
			untrack(async () => {
				const [from, to] = spanOf(s, new Date());
				const today = dayStart(Date.now());
				const [got, days] = await Promise.all([amounts(items, { price: 0 }, from, to, Infinity), s === 'today' ? new Map<number, Day>() : daysOf(config, from, Math.min(to, today))]);
				if (!alive) return;
				past = { span: s, house: add([...days.values()]), values: new Map(items.map((c) => [c.entity, total(got.get(c.entity), from, to)])) };
			}).catch(() => alive && (failed = true));
		void load();
		const timer = setInterval(load, 5 * 60_000);
		return () => ((alive = false), clearInterval(timer));
	});

	const house = $derived.by((): House => {
		if (live) {
			const r = balance({ solar: solarOf(config, (x) => ha.watts(x)), battery: ha.watts(config.battery), gridIn: ha.watts(config.gridIn), gridOut: ha.watts(config.gridOut), home: ha.watts(config.home) }, config.batterySign === 'discharge');
			const split = (v: number | undefined, sign: number) => (v === undefined ? undefined : Math.max(0, v * sign));
			return { solar: r.solar, home: r.home, gridIn: split(r.grid, 1), gridOut: split(r.grid, -1), batteryIn: split(r.battery, 1), batteryOut: split(r.battery, -1) };
		}
		// Heute kommt aus den Sensoren, die sind aktueller als die Statistik
		const shown = past?.span ?? span;
		return add([past?.house ?? {}, ...(['today', 'month', 'year'].includes(shown) ? [dayNow(config)] : [])] as Day[]);
	});
	const parts = $derived(
		items.map((c, i): Part => ({ key: `d:${c.entity}`, label: labelOf(c), value: (live ? wattsNow(c) : past?.values.get(c.entity)) ?? 0, color: colorFor(c, i), icon: iconFor(c), id: live && c.power ? c.power : c.entity, room: ha.area(c.entity), parent: parentOf(c, items) && `d:${parentOf(c, items)!.entity}` }))
	);

	let [width, height] = $state([0, 0]);
	const rooms = $derived(config.rooms && width >= 560 ? new Map(ha.areas.map((a) => [a.area_id, a.name])) : undefined);
	const peak = $derived(Math.max(house.home ?? 0, (house.solar ?? 0) + (house.gridIn ?? 0) + (house.batteryOut ?? 0), ...parts.map((p) => p.value)));
	const graph = $derived(
		graphOf(house, parts, {
			names: { solar: t('Solar'), grid: t('Netz'), battery: t('Akku'), home: t('Haus'), charge: t('Akku laden'), feed: t('Einspeisung'), rest: parts.some((p) => p.value > 0) ? t('Nicht gemessen') : t('Verbrauch'), others: (n) => t('{n} weitere', { n }), unknown: t('Andere Quelle') },
			colors: { solar: colorOf(config, 'solar'), grid: colorOf(config, 'grid'), battery: colorOf(config, 'battery'), home: colorOf(config, 'home') || 'var(--accent)' },
			max: Number(config.max) || 8, rooms, rest: config.rest !== false, least: Math.max(live ? 1 : 0.005, (peak * Number(config.limit ?? 0.5)) / 100)
		})
	);
	/** Am Handy zählt jeder Bildpunkt: kürzere Namen, rechts ohne Symbole */
	const slim = $derived(width > 0 && width < 480);
	const SHORT: Partial<Record<Span, string>> = { month: 'Monat', before: 'Vormonat', year: 'Jahr' };
	const rows = $derived(Math.max(1, ...[0, 1, 2, 3].map((c) => graph.points.filter((p) => p.column === c && !p.pass).length)));
	const side = $derived(Math.round(Math.min(230, Math.max(116, width * (slim ? 0.47 : 0.3)))));
	const plan = $derived(place(graph.points, graph.links, width, height, side));
	let over = $state<string>();
	const lit = $derived(over && plan.points.some((p) => p.key === over) ? related(over, graph.links) : undefined);

	const text = (v: number) => (live ? power(v) : `${number(v, v >= 100 ? 0 : v >= 10 || slim ? 1 : 2)} kWh`);
	const share = (v: number) => (graph.home ? `${number((v / graph.home) * 100, v / graph.home < 0.1 ? 1 : 0)} %` : '');
	const shown = (p: { value: number; column: number }) => (p.column < 2 || !config.values ? text(p.value) : config.values === 'share' ? share(p.value) : `${text(p.value)} · ${share(p.value)}`);
	const last = $derived(Math.max(...graph.points.map((p) => p.column)));
	const missing = $derived(live && items.some((c) => wattsNow(c) === undefined));
</script>

{#if config.head !== false}<div class="between"><h3 class="cut">{config.title || t('Stromverteilung')}</h3>{#if graph.home > 0}<span class="chip"><Icon name="mdi:home-lightning-bolt-outline" size={15} />{text(graph.home)}</span>{/if}</div>{/if}
{#if spans.length > 1}<div class="seg">{#each spans as [key, name] (key)}<button class={['cut', { on: span === key }]} aria-pressed={span === key} onclick={() => (picked = key)}>{t((slim && SHORT[key]) || name)}</button>{/each}</div>{/if}
{#if !items.length && !Object.keys(house).length}<div class="empty"><Icon name="mdi:chart-sankey" />{t('Noch keine Geräte. In den Einstellungen der Karte findet „Geräte suchen“ alles, was Strom misst.')}</div>
{:else if failed && !live}<div class="empty"><Icon name="mdi:chart-sankey" />{t('Für diesen Zeitraum gibt es keine Daten')}</div>
{:else}
	<div class={['split', { still: config.motion === false, wait: !live && past?.span !== span }]} style:--rows={rows} style:--least="{Number(config.height) || 0}px" bind:clientWidth={width} bind:clientHeight={height}>
		{#if !graph.points.length}<div class="empty">{live || past ? t('Gerade fließt kein Strom') : t('Wird geladen')}</div>{/if}
		<svg viewBox="0 0 {width} {height}" aria-hidden="true">
			<defs>{#each plan.bands as b, i (b.key)}<linearGradient id="{id}-{i}" gradientUnits="userSpaceOnUse" x1={b.x[0]} x2={b.x[1]} y1="0" y2="0"><stop offset="0" style:stop-color={b.color[0]} /><stop offset="1" style:stop-color={b.color[1]} /></linearGradient>{/each}</defs>
			{#each plan.bands as b, i (b.key)}
				<g class={{ off: lit && !(lit.has(b.from) && lit.has(b.to)) }}>
					<path d={b.path} stroke="url(#{id}-{i})" stroke-width={b.width} />
					{#if live && b.width > 2}<path class="light" d={b.path} pathLength="100" stroke-width={Math.min(5, b.width * 0.35)} style:--t="{Math.max(2.4, 7 - Math.log10(b.value + 1) * 1.3)}s" />{/if}
				</g>
			{/each}
		</svg>
		{#each plan.points as p (p.key)}
			{#if !p.pass}
				{const end = $derived(p.column === last)}
				<i class={['bar', { off: lit && !lit.has(p.key) }]} style:left="{p.x}px" style:top="{p.y}px" style:height="{p.h}px" style:width="{BAR}px" style:background={p.color}></i>
				<button class={['name', { end, off: lit && !lit.has(p.key), two: !end && p.slot >= 25, bare: slim }]} style:left="{p.x + BAR + 7}px" style:top="{p.mid}px" style:height="{Math.max(18, p.slot)}px" style:max-width="{end ? side - 7 : Math.max(60, (width - side) / Math.max(1, last) - BAR - 14)}px" style:width={end ? `${side - 7}px` : undefined} title="{p.label}: {text(p.value)}{p.column ? ` · ${share(p.value)}` : ''}{p.names ? ` (${p.names})` : ''}" onpointerenter={() => (over = p.key)} onpointerleave={() => (over = undefined)} onfocus={() => (over = p.key)} onblur={() => (over = undefined)} onclick={() => (p.id ? app.details(p.id) : (over = over === p.key ? undefined : p.key))}>
					{#if !slim}<span class="icon" style:color={end ? p.color : undefined}><Icon name={p.icon} size={16} /></span>{/if}<span class="cut">{p.label}</span><b>{shown(p)}</b>
				</button>
			{/if}
		{/each}
	</div>
	{#if missing && live}<small class="note">{t('Geräte ohne Sensor für die Leistung fehlen bei „Jetzt“')}</small>{/if}
{/if}

<style>
	.split {
		position: relative;
		flex: 1;
		min-height: max(var(--least), calc(var(--rows) * var(--row, 34px)), 120px);
		margin-top: 12px;
		transition: opacity 0.25s;
	}
	.seg {
		margin-top: 9px;
	}
	.wait {
		opacity: 0.45;
	}
	.split > .empty {
		position: absolute;
		inset: 0;
		place-content: center;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: none;
	}
	path {
		opacity: 0.38;
	}
	g,
	.bar,
	.name {
		transition: opacity 0.2s;
	}
	g.off {
		opacity: 0.18;
	}
	.bar.off,
	.name.off {
		opacity: 0.35;
	}
	/* Lichtpunkte, die mit dem Strom ziehen */
	.light {
		stroke: #fff;
		stroke-linecap: round;
		stroke-dasharray: 5 45;
		opacity: 0.5;
		animation: glide var(--t) linear infinite;
	}
	.still .light {
		display: none;
	}
	@keyframes glide {
		from {
			stroke-dashoffset: 50;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.light {
			display: none;
		}
	}
	.bar {
		position: absolute;
		border-radius: 4px;
	}
	.name {
		position: absolute;
		display: flex;
		align-items: center;
		gap: 5px;
		transform: translateY(-50%);
		font-size: 12.5px;
		line-height: 1.15;
		text-align: left;
	}
	.name b {
		flex: none;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.end b {
		margin-left: auto;
	}
	.icon {
		display: grid;
		flex: none;
	}
	/* Links und in der Mitte stehen Name und Wert untereinander auf dem Band */
	.two {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-content: center;
		column-gap: 5px;
	}
	.two b {
		grid-column: 2;
	}
	.bare.two {
		grid-template-columns: minmax(0, 1fr);
		font-size: 12px;
	}
	.bare.two b {
		grid-column: 1;
	}
	.name:not(.end, .two) .cut {
		display: none;
	}
	.note {
		margin-top: 6px;
	}
	:global([data-fit~='1']) .split {
		--row: 27px;
	}
	:global([data-fit~='1']) .note,
	:global([data-fit~='3']) .seg {
		display: none;
	}
	:global([data-fit~='2']) .split {
		--row: 22px;
		min-height: calc(var(--rows) * var(--row));
	}
</style>
