<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { powerSensors } from './climate';

	/** Stromverbrauch fürs Heizen und Kühlen, falls die Klimaanlage ihn meldet (z. B. Daikin) */
	let { id }: { id: string } = $props();
	const rows = $derived(powerSensors(id, (e) => Boolean(ha.get(e))));
</script>

{#if rows.length}
	<section class="glass sheet">
		<span class="label">{t('Stromverbrauch')}</span>
		<div class="table">
			<span></span><small>{t('Heizen')}</small><small>{t('Kühlen')}</small>
			{#each rows as r (r.label)}
				<span>{t(r.label)}</span>
				{#each [r.heat, r.cool] as s, i (i)}{#if s}<button onclick={() => app.details(s)}><b>{stateText(ha.get(s))}</b></button>{:else}<span>–</span>{/if}{/each}
			{/each}
		</div>
	</section>
{/if}

<style>
	.table {
		display: grid;
		grid-template-columns: 1.2fr 1fr 1fr;
		gap: 9px 10px;
	}
</style>
