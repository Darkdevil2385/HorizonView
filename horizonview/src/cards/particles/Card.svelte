<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import Particles from '$lib/particles/Particles.svelte';
	import type { Stage } from '$lib/particles/stage';
	import { itemsOf } from '$lib/particles/types';
	import type { Config } from '$lib/types';
	let { config }: { config: Config } = $props();
	let stage = $state<Stage>();
	const tap = () => (config.action?.type ? app.run(config.action) : itemsOf(config.fx).length > 1 ? stage?.next() : stage?.again());
</script>

<button class={['box', { clear: config.back === 'none' }]} style:height="{Number(config.height) || 220}px" aria-label={config.title || t('Lichtpunkte')} onclick={tap}>
	<Particles fx={config.fx} bind:stage />
	{#if config.title}<b class="cut">{config.title}</b>{/if}
</button>

<style>
	.box {
		position: relative;
		display: block;
		width: 100%;
		overflow: hidden;
		border-radius: var(--round);
		background: radial-gradient(ellipse, #0e1929, #04070f 77%);
		color: #fff;
	}
	.clear {
		background: none;
	}
	b {
		position: absolute;
		inset: auto 15px 12px;
		text-align: left;
		text-shadow: 0 1px 8px #000;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .box {
		flex: 1;
		height: auto !important;
		min-height: 40px;
	}
</style>
