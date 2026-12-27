<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { START, VALUES } from './values';
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	const night = $derived(ha.get('sun.sun')?.state === 'below_horizon');
	/** `sun` ist die Vorgabe „nächstes Sonnenereignis“, zum Auswählen zählt eines von beiden */
	const chosen = $derived(((config.values ?? START) as string[]).map((k) => (k === 'sun' ? (night ? 'sunrise' : 'sunset') : k)));
	const flip = (key: string) => {
		const next = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key];
		change((c) => (c.values = next));
	};
</script>

<div class="pick">
	{#each VALUES as v (v.key)}
		{const place = $derived(chosen.indexOf(v.key) + 1)}
		<button type="button" class={['chip', { on: place }]} aria-pressed={place > 0} onclick={() => flip(v.key)}><Icon name={v.icon} size={15} />{t(v.name)}{#if place}<b>{place}</b>{/if}</button>
	{/each}
	<small>{t('Ab „Wetterwarnung“ kommen die Werte von Open-Meteo und dem Deutschen Wetterdienst. Dorthin geht dein Standort, auf wenige Kilometer gerundet.')}</small>
</div>

<style>
	.pick {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	b {
		opacity: 0.7;
	}
</style>
