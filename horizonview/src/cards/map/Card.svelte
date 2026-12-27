<script lang="ts">
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Map from '$lib/ui/Map.svelte';
	let { config }: { config: Config } = $props();
	const ids = $derived(((config.entities ?? []) as string[]).filter(Boolean));
</script>

<div class="glass box" style:min-height="{Number(config.height) || 300}px">
	{#if ids.length}<Map {ids} zoom={Number(config.zoom) || 14} />{:else}<div class="empty"><Icon name="mdi:map-outline" />{t('Wähle Personen oder Geräte mit Standort')}</div>{/if}
	{#if config.title}<b>{config.title}</b>{/if}
</div>

<style>
	.box {
		position: relative;
		flex: 1;
		overflow: hidden;
		isolation: isolate;
	}
	b {
		position: absolute;
		top: 12px;
		left: 12px;
		padding: 5px 12px;
		border-radius: 20px;
		background: var(--sheet);
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .box {
		min-height: 60px !important;
	}
</style>
