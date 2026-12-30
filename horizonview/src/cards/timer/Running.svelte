<script lang="ts">
	import { t } from '$lib/i18n';
	import { timeText } from '$lib/shared/shared';
	import { shared } from '$lib/shared/shared.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { ownRow } from './rows';
	import { extend, flip, stop } from './timers.svelte';
	import type { Config } from '$lib/types';
	/** Laufende Timer mit Anhalten, Verlängern und Beenden */
	let { config }: { config: Config } = $props();
	const rows = $derived(shared.seen(config).map((x) => ownRow(x, shared.now)));
</script>

{#if rows.length}
	<section class="glass sheet list">
		{#each rows as r (r.id)}
			<div class="line">
				<Icon name={r.icon} size={20} /><span class="grow cut">{r.name}</span><b>{r.state === 'done' ? t('Fertig') : timeText(r.left)}</b>
				{#if r.state !== 'done'}<button class="round s" aria-label={r.state === 'run' ? t('Pausieren') : t('Starten')} onclick={() => flip(r)}><Icon name={r.state === 'run' ? 'mdi:pause' : 'mdi:play'} /></button>{/if}
				<button class="round s" aria-label={t('{name} um {n} Minuten verlängern', { name: r.name, n: 1 })} onclick={() => extend(r, 1)}><Icon name="mdi:plus" /></button>
				<button class="round s" aria-label={t('{name} beenden', { name: r.name })} onclick={() => stop(r)}><Icon name="mdi:close" /></button>
			</div>
		{/each}
	</section>
{/if}

<style>
	.list {
		gap: 0;
		font-size: 13px;
	}
	.list b {
		font-variant-numeric: tabular-nums;
	}
</style>
