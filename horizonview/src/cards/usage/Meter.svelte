<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, money, number } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { costOf, kindOf, KINDS, shown, type Span } from './logic';
	import { Counter } from './counter.svelte';

	interface Props {
		meter: Config;
		config: Config;
		span: Span;
		back?: number;
		/** Eine Zeile je Zähler statt der großen Ansicht */
		small?: boolean;
		/** Im Fenster: höheres Bild und alle Werte als Liste */
		full?: boolean;
	}
	let { meter, config, span, back = 0, small, full }: Props = $props();
	const m = new Counter(() => ({ meter, span, back, versus: config.versus || undefined }));
	const kind = $derived(kindOf(meter));
	const v = $derived(m.view);
	const color = $derived(meter.color || KINDS[kind].color);
	const now = $derived(Math.min(v.end, Date.now()));
	const text = (value: number | undefined) => {
		if (value === undefined) return '–';
		const s = shown(value, m.unit, kind);
		return `${number(s.value, s.digits)} ${s.unit}`;
	};
	const currency = $derived(config.currency || '€');
	const cost = $derived(config.money === false ? undefined : costOf(meter, v.total, m.unit, v.start, now));
	const change = $derived(v.before && v.total !== undefined && config.compare !== false ? Math.round((v.total / v.before - 1) * 100) : undefined);
	const top = $derived(Math.max(...v.bars.flatMap((b) => [b.value ?? 0, config.compare === false ? 0 : (b.before ?? 0)]), 0) || 1);
	/** Angetippter Balken */
	let chosen = $state<number>();
	$effect(() => {
		void [span, back, meter.entity];
		chosen = undefined;
	});
	const picked = $derived(chosen === undefined ? undefined : v.bars[chosen]);
	const named = (at: number, long = false) => span === 'day' ? `${clock(at)}` : new Date(at).toLocaleDateString(locale(), span === 'year' ? { month: long ? 'long' : 'short' } : span === 'week' ? { weekday: long ? 'long' : 'short' } : long ? { day: 'numeric', month: 'long' } : { day: 'numeric' });
	/** Unter schmalen Balken steht nur jeder soundsovielte Name */
	const step = $derived(span === 'day' ? 6 : span === 'month' ? 5 : 1);
	const AGAINST: Record<Span, [before: string, year: string]> = { day: ['Gestern', 'Vor einem Jahr'], week: ['Woche davor', 'Vor einem Jahr'], month: ['Monat davor', 'Vorjahr'], year: ['Vorjahr', 'Vorjahr'] };
	const against = $derived(v.against && t(span === 'day' && back && v.against === 'before' ? 'Tag davor' : AGAINST[span][v.against === 'year' ? 1 : 0]));
</script>

{#snippet delta()}{#if change !== undefined}<span class={['delta', { less: change < 0, more: change > 0 }]}><Icon name={change < 0 ? 'mdi:arrow-down' : change > 0 ? 'mdi:arrow-up' : 'mdi:equal'} size={14} />{Math.abs(change)} %</span>{/if}{/snippet}

{#if small}
	<div class="small" style:--tone={color}>
		<span class="round s"><Icon name={meter.icon || KINDS[kind].icon} /></span>
		<span class="grow"><b class="cut">{meter.name || t(KINDS[kind].name)}</b><small class="cut">{#if m.state === 'empty'}{t('Keine Statistik')}{:else}{@render delta()} {change === undefined ? '' : against}{/if}</small></span>
		<span class="end"><b>{text(v.total)}</b>{#if cost !== undefined}<small>{money(cost, currency)}</small>{/if}</span>
	</div>
{:else if !meter.entity || m.state === 'empty' || m.state === 'failed'}
	<div class="empty"><Icon name="mdi:counter" />{!meter.entity ? t('Wähle einen Zähler') : m.state === 'failed' ? t('Home Assistant antwortet nicht') : t('Für diesen Sensor gibt es keine Langzeitstatistik. Es muss ein Zähler sein, der immer weiter läuft.')}</div>
{:else}
	<div class={['meter', { full, wait: m.state === 'loading' }]} style:--tone={color}>
		<div class="between now">
			<div><span class="total">{picked ? text(picked.value) : text(v.total)}</span>{#if picked}<small>{named(picked.start, true)}{picked.before !== undefined && config.compare !== false ? ` · ${against} ${text(picked.before)}` : ''}</small>{:else if cost !== undefined}<small class="cost">{money(cost, currency)}{Number(meter.base) ? ` ${t('mit Grundgebühr')}` : ''}</small>{/if}</div>
			{#if change !== undefined && !picked}<div class="side">{@render delta()}<small>{against}{#if v.running}{' '}{t('bis jetzt')}{/if}<br />{text(v.before)}</small></div>{/if}
		</div>
		<div class={['bars', span]} role="group" aria-label={t('Verlauf')}>
			{#each v.bars as b, i (b.start)}
				<button class={{ on: chosen === i }} disabled={b.future} aria-label={`${named(b.start, true)}: ${text(b.value)}`} title={`${named(b.start, true)}: ${text(b.value)}`} onclick={() => (chosen = chosen === i ? undefined : i)}>
					{#if b.before !== undefined && config.compare !== false}<i class="old" style:height="{(b.before / top) * 100}%"></i>{/if}
					<i style:height="{((b.value ?? 0) / top) * 100}%"></i>
				</button>
			{/each}
		</div>
		<div class="names" aria-hidden="true">{#each v.bars as b, i (b.start)}<small>{i % step === 0 ? (span === 'day' ? new Date(b.start).getHours() : named(b.start)) : ''}</small>{/each}</div>
		{#if v.expected !== undefined && config.forecast !== false}<small class="guess"><Icon name="mdi:crystal-ball" size={14} />{t('Voraussichtlich {amount}', { amount: text(v.expected) })}{cost === undefined ? '' : ` · ${money(costOf(meter, v.expected, m.unit, v.start, v.end) ?? 0, currency)}`}</small>{/if}
	</div>
	{#if full}
		<div class="rows">
			{#each v.bars.filter((b) => !b.future) as b (b.start)}<div class="line"><span class="grow">{named(b.start, true)}</span>{#if b.before !== undefined}<small>{text(b.before)}</small>{/if}<b>{text(b.value)}</b></div>{/each}
			{#if v.against}<small class="dim">{t('Grau: {what}', { what: against ?? '' })}</small>{/if}
		</div>
	{/if}
{/if}
{#if full && ha.get(meter.entity)}<small class="dim">{t('Zählerstand')}: {number(ha.num(meter.entity) ?? 0, 1)} {ha.get(meter.entity)?.attributes.unit_of_measurement ?? ''}</small>{/if}

<style>
	.meter {
		flex: 1;
		display: grid;
		grid-template-rows: auto minmax(min-content, 1fr) auto auto;
		gap: 8px;
		min-height: 0;
	}
	.wait {
		opacity: 0.5;
	}
	.now {
		align-items: flex-end;
	}
	.now > div {
		display: grid;
	}
	.total {
		font-size: 30px;
		font-weight: 600;
		letter-spacing: -0.04em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.cost {
		font-size: 14px;
	}
	.side {
		text-align: right;
		justify-items: end;
	}
	.delta {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.less {
		color: var(--good);
	}
	.more {
		color: var(--warn);
	}
	.bars {
		display: flex;
		align-items: stretch;
		gap: 3px;
		min-height: 84px;
	}
	.full .bars {
		min-height: 170px;
	}
	.month {
		gap: 2px;
	}
	.bars button {
		position: relative;
		flex: 1;
		min-width: 0;
		border-radius: 4px;
	}
	.bars i {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		min-height: 2px;
		border-radius: 4px 4px 0 0;
		background: var(--tone);
	}
	/* Der Vergleich steht breiter dahinter, der eigene Balken schmaler davor */
	.bars .old {
		background: color-mix(in srgb, var(--dim) 32%, transparent);
	}
	.bars .old + i {
		left: 18%;
		right: 18%;
	}
	.bars button:disabled i:not(.old) {
		display: none;
	}
	.bars:has(.on) button:not(.on) {
		opacity: 0.45;
	}
	.names {
		display: flex;
		gap: 3px;
	}
	.names small {
		flex: 1;
		width: 0;
		overflow: visible;
		text-align: center;
		white-space: nowrap;
		font-size: 11px;
	}
	.guess {
		display: flex;
		align-items: center;
		gap: 5px;
	}
	.small {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 0;
	}
	.small .round {
		color: var(--tone);
	}
	.small .grow,
	.end {
		display: grid;
	}
	.end {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.rows {
		margin-top: 12px;
	}
	.rows .line {
		gap: 14px;
		font-variant-numeric: tabular-nums;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .bars {
		min-height: 36px;
	}
	:global([data-fit~='1']) .guess,
	:global([data-fit~='2']) .names,
	:global([data-fit~='4']) .bars,
	:global([data-fit~='4']) .side small {
		display: none;
	}
	:global([data-fit~='2']) .total {
		font-size: 23px;
	}
</style>
