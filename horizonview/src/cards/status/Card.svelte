<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Chips from '../../shell/Chips.svelte';
	let { config }: { config: Config } = $props();
	const show = $derived((config.show ?? []) as string[]);
</script>

{#if show.length}
	<div class={['chips', config.look, config.align, config.size, { glass: config.look === 'bar' }]}>
		<Chips {config} {show} calm={config.calm !== false} act={(_, fn) => () => !app.editing && fn()} />
	</div>
{:else}<div class="glass empty"><Icon name="mdi:label-multiple-outline" />{t('Wähle aus, was hier stehen soll')}</div>{/if}

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		align-content: center;
		gap: 9px;
		flex: 1;
	}
	.center {
		justify-content: center;
	}
	.right {
		justify-content: flex-end;
	}
	.spread {
		justify-content: space-between;
	}
	/* Einzeln schweben die Marken auf dem Hintergrund, wie die Karten daneben */
	.chips:not(.bar, .plain) > :global(.chip) {
		border: var(--rim-width, 1px) solid var(--rim, var(--line));
		box-shadow: var(--shadow);
	}
	.chips:not(.bar, .plain) > :global(.chip:not(.on, .amber, .tinted, :hover)) {
		background: var(--chip, var(--box));
	}
	.bar {
		padding: 7px 10px;
		border-radius: 28px;
		gap: 4px;
		flex: none;
	}
	.bar > :global(.chip:not(.amber, .tinted)),
	.plain > :global(.chip:not(.amber, .tinted)) {
		background: none;
	}
	.bar > :global(.chip:not(.amber, .tinted):hover),
	.plain > :global(.chip:not(.amber, .tinted):hover) {
		background: var(--hover);
	}
	.small {
		zoom: 0.84;
	}
	.large {
		zoom: 1.25;
	}
	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .chips {
		gap: 5px;
	}
	:global([data-fit~='2']) .chips {
		zoom: 0.8;
	}
</style>
