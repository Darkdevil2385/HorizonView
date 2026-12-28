<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, money, number, power } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import { priceNow } from '../energy/bill.svelte';
	import { baseLoad, colorFor } from '../energy/consumers';
	import { amounts, currencyOf, iconFor, itemsOf, labelOf, stats, wattsNow, type Amount } from '../energy/consumers.svelte';
	import { dayStart } from '../price/logic';
	import { periodOf, SPANS, type Span } from '../usage/logic';
	import { cut, rank, reach, ringOf, yearly, type Entry } from './logic';

	/** Karte und Fenster. `full`: alle Geräte, ein Tipp klappt den Verlauf auf */
	let { config, full }: { config: Config; full?: boolean } = $props();
	const items = $derived(itemsOf(config));
	const spans = $derived(SPANS.filter(([key]) => !config.spans?.length || config.spans.includes(key)));
	const has = (key: unknown): key is Span => spans.some((s) => s[0] === key);
	let picked = $state<Span | undefined>(untrack(() => config.at));
	const span = $derived<Span>(has(picked) ? picked : has(config.span) ? config.span : has('month') ? 'month' : spans[0][0]);
	let back = $state(untrack(() => Number(config.back) || 0));
	const now = $derived(app.now.getTime());
	const oldest = $derived({ day: 60, week: 52, month: 35, year: 5 }[span]);
	const title = $derived.by(() => {
		if (!back) return t({ day: 'Heute', week: 'Diese Woche', month: 'Dieser Monat', year: 'Dieses Jahr' }[span]);
		const [start, end] = periodOf(span, now, back);
		const d = new Date(start);
		if (span === 'year') return String(d.getFullYear());
		if (span === 'month') return d.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
		const day = { day: 'numeric', month: 'short' } as const;
		return span === 'day' ? d.toLocaleDateString(locale(), { weekday: 'short', ...day }) : `${d.toLocaleDateString(locale(), day)} – ${new Date(end - 1).toLocaleDateString(locale(), day)}`;
	});

	let got = $state.raw<{ span: Span; back: number; data: Map<string, Amount> }>();
	let failed = $state(false);
	const setup = $derived(JSON.stringify(config));
	const midnight = $derived(dayStart(now));
	$effect(() => {
		const [s, b, today] = [span, back, midnight];
		void setup;
		failed = false;
		let alive = true;
		const load = () =>
			untrack(async () => {
				const { from, to, fine } = reach(s, today, b);
				const data = await amounts(items, config, from, to, fine);
				if (alive) got = { span: s, back: b, data };
			}).catch(() => alive && (failed = true));
		void load();
		const timer = setInterval(load, 5 * 60_000);
		return () => ((alive = false), clearInterval(timer));
	});
	/** Bis die neuen Zahlen da sind, bleibt das alte Bild stehen */
	const fresh = $derived(got?.span === span && got.back === back);
	const all = $derived(rank(items, got?.data ?? new Map(), got?.span ?? span, now, got?.back ?? back));
	const part = $derived(cut(all.list, full ? 99 : Number(config.max) || 6, config.zero || full));
	const currency = $derived(currencyOf(config));
	const priced = $derived(all.cost !== undefined);
	const top = $derived(Math.max(...part.shown.map((e) => (priced ? e.cost : e.kwh) ?? 0), 0) || 1);
	const kwh = (v: number | undefined) => (v === undefined ? '–' : `${number(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)} kWh`);
	const main = (e: { cost?: number; kwh?: number }) => (priced ? money(e.cost ?? 0, currency) : kwh(e.kwh));
	const show = $derived((config.show ?? ['kwh', 'change']) as string[]);
	const facts = (e: Entry) => show.flatMap((key) => {
		if (key === 'kwh') return priced ? [kwh(e.kwh)] : [];
		if (key === 'share') return e.share === undefined ? [] : [`${number(e.share * 100, e.share < 0.1 ? 1 : 0)} %`];
		const watts = key === 'watts' ? wattsNow(e.item) : undefined;
		return watts === undefined ? [] : [t('gerade {n}', { n: power(watts) })];
	});
	const open = (which?: string) => app.more('costs', { ...config, name: config.title || t('Kosten je Gerät'), at: span, back, which });

	const others = $derived(part.rest.reduce((a, e) => a + ((e.inside ? 0 : priced ? e.cost : e.kwh) ?? 0), 0));
	const ring = $derived(ringOf([...part.shown.filter((e) => !e.inside).map((e) => ({ key: e.item.entity as string, value: (priced ? e.cost : e.kwh) ?? 0, color: colorFor(e.item, e.index) })), { key: '', value: others, color: 'color-mix(in srgb, var(--dim) 60%, transparent)' }]));

	/** Aufgeklapptes Gerät im Fenster */
	let which = $state<string | undefined>(untrack(() => config.which));
	const chosen = $derived(full ? all.list.find((e) => e.item.entity === which) : undefined);
	/** Kosten je Balken: stündlich gerechnet, auf die Balken verteilt */
	const costIn = (e: Entry, from: number, to: number) => [...(got?.data.get(e.item.entity)?.cost ?? [])].reduce((a, [at, v]) => (at >= from && at < to ? a + v : a), 0);
	const named = (at: number) => (span === 'day' ? clock(at) : new Date(at).toLocaleDateString(locale(), span === 'year' ? { month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' }));
	let base = $state.raw<{ id: string; watts: number }>();
	$effect(() => {
		const e = chosen;
		const id = e && (e.item.power || (wattsNow(e.item) !== undefined ? e.item.entity : undefined));
		if (!id || untrack(() => base?.id) === id) return;
		let alive = true;
		base = undefined;
		const today = untrack(() => midnight);
		stats([id], 'hour', dayStart(today, -7), today).then((raw) => {
			const watts = baseLoad(raw[id] ?? []);
			if (alive && watts !== undefined) base = { id, watts };
		}, () => {});
		return () => (alive = false);
	});
	/** Was dieses Gerät zuletzt je kWh gekostet hat. Der Preis gerade eben kann weit daneben liegen. */
	const cent = $derived(chosen?.cost && chosen.kwh ? (chosen.cost / chosen.kwh) * 100 : priceNow(config));
</script>

{#snippet delta(e: Entry)}{#if e.change !== undefined && Math.abs(e.change) < 1000}<span class={['delta', { less: e.change < 0, more: e.change > 0 }]}><Icon name={e.change < 0 ? 'mdi:arrow-down' : e.change > 0 ? 'mdi:arrow-up' : 'mdi:equal'} size={13} />{Math.abs(e.change)} %</span>{/if}{/snippet}

{#if !full && config.head !== false}<div class="between"><h3 class="cut">{config.title || t('Kosten je Gerät')}</h3>{#if items.length}<button class="round s" aria-label={t('Alle Geräte zeigen')} title={t('Alle Geräte zeigen')} onclick={() => open()}><Icon name="mdi:table" /></button>{/if}</div>{/if}
{#if !items.length}<div class="empty"><Icon name="mdi:cash-multiple" />{t('Noch keine Geräte. In den Einstellungen der Karte findet „Geräte suchen“ alles, was Strom misst.')}</div>
{:else}
	{#if spans.length > 1}<div class="seg spans">{#each spans as [key, label] (key)}<button class={{ on: span === key }} aria-pressed={span === key} onclick={() => ((picked = key), (back = 0))}>{t(label)}</button>{/each}</div>{/if}
	<div class="between walk"><button class="round s" aria-label={t('Früher')} disabled={back >= oldest} onclick={() => back++}><Icon name="mdi:chevron-left" /></button><b class="cut">{title}</b><button class="round s" aria-label={t('Später')} disabled={!back} onclick={() => back--}><Icon name="mdi:chevron-right" /></button></div>
	{#if failed && !fresh}<div class="empty"><Icon name="mdi:cash-multiple" />{t('Home Assistant antwortet nicht')}</div>
	{:else}
		<div class={['costs', { wait: !fresh, circle: config.view === 'ring' && !full }]}>
			{#if config.view === 'ring' && !full}
				<div class="ring">
					<svg viewBox="0 0 42 42" aria-hidden="true"><circle class="track" cx="21" cy="21" r="15.9155" />{#each ring as r (r.key)}<circle cx="21" cy="21" r="15.9155" stroke={r.color} stroke-dasharray="{r.length} {100 - r.length}" stroke-dashoffset={-r.from} />{/each}</svg>
					<div><b>{main(all)}</b>{#if priced}<small>{kwh(all.kwh)}</small>{/if}</div>
				</div>
			{:else}<div class="sum"><span class="total">{main(all)}</span>{#if priced}<small>{kwh(all.kwh)}</small>{/if}</div>{/if}
			<div class="list">
				{#each part.shown as e (e.item.entity)}
					{const color = $derived(colorFor(e.item, e.index))}
					<button class={['row', { on: full && which === e.item.entity }]} style:--tone={color} aria-expanded={full ? which === e.item.entity : undefined} onclick={() => (full ? (which = which === e.item.entity ? undefined : e.item.entity) : open(e.item.entity))}>
						<span class="icon"><Icon name={iconFor(e.item)} size={18} /></span>
						<span class="grow">
							<span class="between"><span class="cut name">{labelOf(e.item)}</span><b>{main(e)}</b></span>
							{#if config.view !== 'ring' || full}<span class="track"><i style:width="{Math.max(1, (((priced ? e.cost : e.kwh) ?? 0) / top) * 100)}%"></i></span>{/if}
							{#if facts(e).length || show.includes('change')}<small class="cut facts">{facts(e).join(' · ')}{#if show.includes('change')}{' '}{@render delta(e)}{/if}{#if e.inside}{' '}· {t('hinter {name}', { name: labelOf(items.find((x) => x.entity === e.inside)!) })}{/if}</small>{/if}
						</span>
					</button>
					{#if chosen === e}
						{const bars = $derived(e.view.bars)}
						{const most = $derived(Math.max(...bars.map((b) => b.value ?? 0)) || 1)}
						<div class="detail" style:--tone={color}>
							<div class="bars" role="img" aria-label={t('Verlauf')}>{#each bars as b (b.start)}<span title={b.future ? undefined : `${named(b.start)}: ${kwh(b.value)}${priced ? ` · ${money(costIn(e, b.start, b.end), currency)}` : ''}`}>{#if !b.future}<i style:height="{((b.value ?? 0) / most) * 100}%"></i>{/if}</span>{/each}</div>
							<div class="between ends"><small>{named(bars[0].start)}</small><small>{named(bars.at(-1)!.start)}</small></div>
							{#if e.view.before !== undefined}<div class="line"><span class="grow">{back ? t('Zeitraum davor') : t('Davor bis zum gleichen Zeitpunkt')}</span><b>{kwh(e.view.before)}</b></div>{/if}
							{#if e.view.expected !== undefined}<div class="line"><span class="grow">{t('Voraussichtlich')}</span><b>{kwh(e.view.expected)}{#if priced && e.kwh}{` · ${money(((e.cost ?? 0) * e.view.expected) / e.kwh, currency)}`}{/if}</b></div>{/if}
							{#if base && base.watts >= 0.5}<div class="line"><span class="grow">{t('Läuft immer mit')}<small>{t('Darunter fiel es in den letzten 7 Tagen kaum')}</small></span><b>{number(base.watts, base.watts < 10 ? 1 : 0)} W{#if cent !== undefined}{` · ${t('{amount} im Jahr', { amount: money(yearly(base.watts, cent), currency) })}`}{/if}</b></div>{/if}
							<button class="btn" onclick={() => app.details(e.item.entity)}><Icon name="mdi:chart-line" size={18} />{t('Sensor öffnen')}</button>
						</div>
					{/if}
				{:else}<div class="empty">{got ? t('In diesem Zeitraum lief nichts') : t('Wird geladen')}</div>{/each}
			</div>
			{#if part.rest.length}<button class="rest" onclick={() => open()}><span class="grow">{t('{n} weitere', { n: part.rest.length })}</span><b>{priced ? money(others, currency) : kwh(others)}</b><Icon name="mdi:chevron-right" size={16} /></button>{/if}
			{#if !priced && got}<small class="hint">{t('Für Kosten trägst du beim Bearbeiten der Karte deinen Strompreis ein oder wählst einen Preissensor.')}</small>{/if}
			{#if full && ha.get(items[0].entity)}<small class="hint">{t('Mehr oder weniger: verglichen mit dem Zeitraum davor.')}</small>{/if}
		</div>
	{/if}
{/if}

<style>
	.walk b {
		text-align: center;
	}
	.costs {
		display: grid;
		gap: 9px;
		transition: opacity 0.25s;
	}
	.wait {
		opacity: 0.45;
	}
	.sum {
		display: flex;
		align-items: baseline;
		gap: 9px;
	}
	.total {
		font-size: 30px;
		font-weight: 600;
		letter-spacing: -0.04em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.list {
		display: grid;
		gap: 3px;
	}
	.row,
	.rest {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-width: 0;
		padding: 6px 8px;
		margin-inline: -8px;
		width: calc(100% + 16px);
		border-radius: 12px;
		text-align: left;
	}
	.row:hover,
	.row.on,
	.rest:hover {
		background: var(--box);
	}
	.icon {
		display: grid;
		place-items: center;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 10px;
		background: color-mix(in srgb, var(--tone) 26%, transparent);
	}
	.row .grow {
		display: grid;
		gap: 4px;
	}
	.name {
		font-weight: 600;
	}
	b {
		font-variant-numeric: tabular-nums;
	}
	.track {
		display: block;
		height: 6px;
		border-radius: 4px;
		background: var(--box);
		overflow: hidden;
	}
	.track i {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--tone);
		transition: width 0.4s;
	}
	.delta {
		display: inline-flex;
		align-items: center;
		gap: 1px;
		vertical-align: bottom;
		font-weight: 700;
	}
	.less {
		color: var(--good);
	}
	.more {
		color: var(--warn);
	}
	.rest {
		color: var(--dim);
		font-size: 13px;
	}
	/* Beim Ring ist das Symbol zugleich die Legende */
	.circle .icon {
		background: var(--tone);
		color: #10151f;
	}
	@container (min-width: 470px) {
		.costs.circle {
			grid-template-columns: 200px minmax(0, 1fr);
			align-items: center;
			column-gap: 22px;
		}
		.circle > :not(.ring, .list) {
			grid-column: 2;
		}
	}
	.ring {
		position: relative;
		width: min(100%, 190px);
		margin: 2px auto;
	}
	.ring svg {
		display: block;
		width: 100%;
		transform: rotate(-90deg);
		fill: none;
		stroke-width: 4.2;
	}
	.ring .track {
		stroke: var(--box);
	}
	.ring div {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
	}
	.ring b {
		font-size: 21px;
		letter-spacing: -0.03em;
	}
	.detail {
		display: grid;
		gap: 6px;
		padding: 6px 0 14px;
	}
	.detail .btn {
		justify-self: start;
	}
	.detail .line {
		padding: 7px 0;
	}
	.detail .line small {
		display: block;
	}
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 2px;
		height: 110px;
	}
	.bars span {
		flex: 1;
		display: flex;
		align-items: flex-end;
		height: 100%;
		min-width: 0;
	}
	.bars i {
		width: 100%;
		min-height: 2px;
		border-radius: 4px 4px 0 0;
		background: var(--tone);
	}
	:global([data-fit~='1']) .facts,
	:global([data-fit~='2']) .walk,
	:global([data-fit~='3']) .spans,
	:global([data-fit~='4']) .rest,
	:global([data-fit~='4']) .hint {
		display: none;
	}
	:global([data-fit~='2']) .ring {
		width: 130px;
	}
	:global([data-fit~='3']) .total {
		font-size: 22px;
	}
</style>
