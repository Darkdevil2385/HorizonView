<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import { past, show, today } from './bill.svelte';
	import { PARTS, SPANS, type Bill, type Span } from './money';

	/** Kosten und Ersparnis. `full`: im Fenster mit allen Werten und umschaltbarem Zeitraum */
	let { config, full = false }: { config: Config; full?: boolean } = $props();
	let chosen = $state<Span>();
	const span = $derived<Span>(chosen ?? (config.moneySpan as Span) ?? 'today');
	let earlier = $state.raw<Bill>();
	let failed = $state(false);
	const day = $derived(app.now.toDateString());
	$effect(() => {
		const [s, setup] = [span, JSON.stringify(config)];
		void day;
		earlier = undefined;
		failed = false;
		if (s === 'today' || !setup) return;
		let alive = true;
		const load = () => untrack(() => past(config, s, new Date())).then((b) => alive && (earlier = b)).catch(() => alive && (failed = true));
		void load();
		const timer = setInterval(load, 30 * 60_000);
		return () => {
			alive = false;
			clearInterval(timer);
		};
	});
	const bill = $derived(span === 'today' ? today(config) : earlier);
	const parts = $derived(full || !config.moneyParts ? PARTS.filter(([key]) => full || ['cost', 'saving', 'earning', 'autarky'].includes(key)).filter(([key]) => !bill || bill[key] !== undefined) : (config.moneyParts as string[]).flatMap((key) => PARTS.filter((p) => p[0] === key)));
</script>

{#if full}<div class="seg">{#each SPANS as [key, name] (key)}<button class={['cut', { on: span === key }]} aria-pressed={span === key} onclick={() => (chosen = key)}>{t(name)}</button>{/each}</div>
{:else}<div class="label">{t(SPANS.find((s) => s[0] === span)?.[1] ?? 'Heute')}</div>{/if}
{#if failed}<small>{t('Für diesen Zeitraum gibt es keine Daten')}</small>
{:else}
	<div class="money">
		{#each parts as [key, name, icon] (key)}<div><Icon name={icon} size={19} /><span><b>{bill ? show(key, bill[key], config) : '…'}</b><small class="cut">{t(name)}</small></span></div>
		{:else}<small>{t('Es fehlen Tageswerte für Verbrauch, Netzbezug oder Erzeugung')}</small>{/each}
	</div>
{/if}

<style>
	.money {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
		gap: 8px;
		margin: 8px 0;
	}
	.money > div {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 10px 12px;
		border-radius: 15px;
		background: var(--box);
		min-width: 0;
	}
	span {
		min-width: 0;
	}
	b,
	span small {
		display: block;
		white-space: nowrap;
	}
	:global([data-fit~='1']) .money > div {
		padding: 5px 10px;
	}
</style>
