<script lang="ts">
	import { clock } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Slider from '$lib/ui/Slider.svelte';
	import { runtime } from './apps';
	import type { Watched } from './player.svelte';

	/** `ends`: Uhrzeit zeigen, zu der Film oder Folge vorbei ist */
	let { p, ends = false, above = false }: { p: Watched; ends?: boolean; /** Zeiten über der Leiste */ above?: boolean } = $props();
	/** Beim Ziehen steht dort, wohin gesprungen wird */
	let aim = $state<number>();
	const at = $derived(aim ?? p.position ?? 0);
</script>

{#if p.position !== undefined}
	<div class={['progress', { above }]}>
		<small>{runtime(at)}</small>
		{#if p.can('seek')}<Slider value={Math.round(p.position)} max={Math.round(p.length)} label={t('Stelle')} oninput={(v) => (aim = v)} onset={(v) => (p.seek(v), setTimeout(() => (aim = undefined), 1500))} />
		{:else}<div class="bar" role="progressbar" aria-label={t('Stelle')} aria-valuenow={Math.round(at)} aria-valuemin={0} aria-valuemax={Math.round(p.length)}><i style:width="{(at / p.length) * 100}%"></i></div>{/if}
		<small>{#if ends && p.ends}<span class="until">{t('Ende {time}', { time: clock(p.ends) })}</span>{:else}{runtime(p.length)}{/if}</small>
	</div>
{/if}

<style>
	.progress {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}
	/* Zeiten in die erste Zeile, die Leiste darunter über die ganze Breite */
	.above {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0 10px;
	}
	.above > :global(:nth-child(2)) {
		grid-area: 2 / 1 / 3 / -1;
		width: 100%;
	}
	small {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.bar {
		flex: 1;
		height: 5px;
		border-radius: 5px;
		background: var(--box);
		overflow: hidden;
	}
	i {
		display: block;
		height: 100%;
		border-radius: 5px;
		background: var(--accent);
		transition: width 1s linear;
	}
	:global(.low) i {
		transition: none;
	}
	.progress :global(input) {
		flex: 1;
		min-width: 0;
		height: 22px;
	}
	.progress :global(input::-webkit-slider-runnable-track) {
		height: 5px;
	}
	.progress :global(input::-webkit-slider-thumb) {
		width: 14px;
		height: 14px;
		margin-top: -4.5px;
	}
	.progress :global(input::-moz-range-track) {
		height: 5px;
	}
	.progress :global(input::-moz-range-thumb) {
		width: 14px;
		height: 14px;
	}
</style>
