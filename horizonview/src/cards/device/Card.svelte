<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { canSetPosition, position } from '$lib/entity/cover';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Tile from '../buttons/Tile.svelte';
	let { config }: { config: Config } = $props();
	const e = $derived(ha.get(config.entity));
	const domain = $derived(domainOf(config.entity));
	const dims = $derived(domain === 'light' && (e?.attributes.supported_color_modes ?? []).some((m: string) => m !== 'onoff'));
</script>

{#if !config.entity}
	<div class="glass empty"><Icon name="mdi:gesture-tap" />{t('Wähle ein Gerät')}</div>
{:else if !config.view && config.slider !== false && (dims || (domain === 'cover' && canSetPosition(e)))}
	<div class="glass box">
		<Tile button={config} />
		{#if dims}
			<Slider value={e?.state === 'on' ? Math.round((e.attributes.brightness ?? 255) / 2.55) : 0} label={t('Helligkeit')} onset={(v) => (v ? app.call('light.turn_on', { brightness_pct: v }, { entity_id: config.entity }) : app.call('light.turn_off', {}, { entity_id: config.entity }))} />
		{:else}
			<Slider value={position(e)} step={5} label={t('Öffnung in Prozent')} onset={(v) => app.call('cover.set_cover_position', { position: v }, { entity_id: config.entity })} />
		{/if}
	</div>
{:else}<Tile button={config} />{/if}

<style>
	.box {
		padding: 8px 14px 10px 8px;
		display: grid;
		gap: 6px;
	}
	.box :global(.tile) {
		border-color: transparent;
		box-shadow: none;
	}
	.box :global(input) {
		margin-left: 6px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .box {
		flex: 1;
		align-content: center;
	}
	:global([data-fit~='1']) .box {
		padding: 3px 12px 4px 4px;
		gap: 0;
	}
	:global([data-fit~='3']) .box :global(input) {
		height: 18px;
	}
</style>
