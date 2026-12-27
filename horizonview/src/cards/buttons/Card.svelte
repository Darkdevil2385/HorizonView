<script lang="ts">
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Tile from './Tile.svelte';
	let { config }: { config: Config } = $props();
	const list = $derived((config.buttons ?? []) as Config[]);
</script>

{#if config.title}<h3 class="title">{config.title}</h3>{/if}
<div class="grid" style:--n={Number(config.columns) || 2}>
	{#each list as b, i (i)}<Tile button={b} card={config} />{/each}
</div>
{#if !list.length}<div class="glass empty"><Icon name="mdi:gesture-tap-button" />{t('Noch keine Knöpfe')}</div>{/if}

<style>
	.title {
		margin: 0 4px 10px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		grid-auto-rows: 1fr;
		gap: calc(var(--gap) * 0.7);
		flex: 1;
	}
	@container (max-width: 560px) {
		.grid {
			grid-template-columns: repeat(min(var(--n), 3), minmax(0, 1fr));
		}
	}
	@container (max-width: 400px) {
		.grid {
			grid-template-columns: repeat(min(var(--n), 2), minmax(0, 1fr));
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .title {
		margin-bottom: 6px;
	}
	:global([data-fit~='2']) .title {
		margin-bottom: 3px;
	}
	:global([data-fit~='3']) .title {
		display: none;
	}
	:global([data-fit~='2']) .grid {
		gap: 7px;
	}
	:global([data-fit~='3']) .grid {
		gap: 5px;
	}
</style>
