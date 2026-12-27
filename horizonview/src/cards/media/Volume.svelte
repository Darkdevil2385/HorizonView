<script lang="ts">
	import { number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import type { Watched } from './player.svelte';

	let { p, slider: wanted }: { p: Watched; slider: boolean } = $props();
	const slider = $derived(wanted && !p.steps);
	const text = $derived(p.steps ? t('Ton') : `${number(p.loud, p.dial ? 1 : 0)} ${p.unit}`);
</script>

{#if p.sound && (p.steps || !Number.isNaN(p.loud))}
	<div class={['volume', { slider }]}>
		{#if p.mutes}<button class="round s" aria-label={t('Stumm')} aria-pressed={p.muted} onclick={p.mute}><Icon name={p.muted ? 'mdi:volume-off' : 'mdi:volume-high'} /></button>
		{:else if slider}<Icon name="mdi:volume-high" size={18} />{/if}
		{#if slider}
			<Slider value={p.loud} min={p.range.min} max={p.range.max} step={p.range.step} label={t('Lautstärke')} onset={p.setVolume} />
			<span class="level">{p.muted ? t('Stumm') : text}</span>
		{:else}
			<button class="round s" aria-label={t('Leiser')} onclick={() => p.turn(-1)}><Icon name="mdi:minus" /></button>
			<span class="level">{p.muted ? t('Stumm') : text}</span>
			<button class="round s" aria-label={t('Lauter')} onclick={() => p.turn(1)}><Icon name="mdi:plus" /></button>
		{/if}
	</div>
{/if}

<style>
	.volume {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}
	.slider {
		flex: 1;
		gap: 10px;
	}
	.volume :global(input) {
		flex: 1 1 0;
		width: 0;
		min-width: 0;
	}
	.level {
		min-width: 66px;
		text-align: center;
		font-size: 13px;
		font-weight: 650;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.slider .level {
		min-width: 44px;
		text-align: right;
	}
</style>
