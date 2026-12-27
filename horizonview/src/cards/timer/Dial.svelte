<script lang="ts">
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	/** Stunden, Minuten und Sekunden einstellen */
	let { time = $bindable() }: { time: { h: number; m: number; s: number } } = $props();
	const PARTS = [['h', 'Stunden', 23, 1], ['m', 'Minuten', 59, 1], ['s', 'Sekunden', 59, 5]] as const;
	const two = (n: number) => String(n).padStart(2, '0');
	const step = (key: 'h' | 'm' | 's', max: number, by: number) => (time = { ...time, [key]: (time[key] + by + max + 1) % (max + 1) });
	const type = (key: 'h' | 'm' | 's', max: number, value: string) => (time = { ...time, [key]: Math.min(max, Math.max(0, Math.round(Number(value) || 0))) });
</script>

<div class="dial">
	{#each PARTS as [key, label, max, by] (key)}
		<div>
			<button type="button" class="round" aria-label="{t(label)}: {t('Mehr')}" onclick={() => step(key, max, by)}><Icon name="mdi:chevron-up" /></button>
			<input inputmode="numeric" aria-label={t(label)} value={two(time[key])} onfocus={(e) => e.currentTarget.select()} onchange={(e) => ((type(key, max, e.currentTarget.value)), (e.currentTarget.value = two(time[key])))} />
			<button type="button" class="round" aria-label="{t(label)}: {t('Weniger')}" onclick={() => step(key, max, -by)}><Icon name="mdi:chevron-down" /></button>
			<small>{t(label)}</small>
		</div>
	{/each}
</div>

<style>
	.dial {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
		max-width: 340px;
		width: 100%;
		margin: 0 auto;
	}
	.dial > div {
		display: grid;
		justify-items: center;
		gap: 5px;
	}
	.dial input {
		width: 100%;
		padding: 6px 0;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--box);
		text-align: center;
		font-size: 34px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
</style>
