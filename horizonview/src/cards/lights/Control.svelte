<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { isWhite, kelvinIn, leadOf, lightOf, SWATCHES, tintOf, WHITES } from '$lib/entity/light';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Snippet } from 'svelte';
	import Dial from '$lib/ui/Dial.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Wheel from '$lib/ui/Wheel.svelte';

	/** Regler einer Gruppe: außen die Helligkeit, innen der Farbkreis. `children`: Lampen und Knöpfe darunter */
	let { lamps, name, level, children }: { lamps: string[]; name: string; level: number; children?: Snippet } = $props();
	const lead = $derived(leadOf(lamps));
	const e = $derived(ha.get(lead));
	const l = $derived(lightOf(e));
	const gone = $derived(isGone(e));
	const reach = $derived(lamps.filter((id) => !isGone(ha.get(id))));

	let wanted = $state<number>();
	let timer = 0;
	const shown = $derived(wanted ?? level);
	const set = (data: Record<string, unknown>) => app.call('light.turn_on', data, { entity_id: reach });
	/** Mehrfaches Tippen auf + und − ergibt einen Befehl */
	function dim(value: number) {
		wanted = Math.min(100, Math.max(0, Math.round(value)));
		clearTimeout(timer);
		timer = window.setTimeout(async () => {
			await (wanted ? set({ brightness_pct: wanted }) : app.call('light.turn_off', {}, { entity_id: reach }));
			timer = window.setTimeout(() => (wanted = undefined), 1500);
		}, 350);
	}
</script>

<div class={['control', { gone }]}>
	{#if l.dims}
		<div class="knob">
			<Dial value={shown} min={0} max={100} step={1} tone={tintOf(e)} label={t('Helligkeit von {name}', { name })} onset={gone ? undefined : dim}>
				{#snippet children(value)}
					{#if l.color}<div class={['inner', { dark: !shown }]}><Wheel hue={l.hue} saturation={l.saturation} label={t('Farbton')} onset={(h, s) => gone || set({ hs_color: [h, s] })} /></div>
					{:else}<span class="value">{value} %</span><small>{t('Helligkeit')}</small>{/if}
				{/snippet}
			</Dial>
		</div>
	{/if}
	<div class="side">
		{#if l.dims}
			<div class="adjust between">
				<button class="round" aria-label={t('Dunkler')} disabled={gone} onclick={() => dim(Math.max(1, shown - 10))}><Icon name="mdi:minus" /></button>
				<b>{gone ? t('Nicht erreichbar') : shown ? `${shown} %` : t('Aus')}</b>
				<button class="round" aria-label={t('Heller')} disabled={gone} onclick={() => dim(shown + 10)}><Icon name="mdi:plus" /></button>
			</div>
		{/if}
		{#if l.white || l.color}
			<div class="tones">
				{#if l.white}{#each WHITES as [title, k, tint] (title)}<button aria-label={t(title)} title={t(title)} aria-pressed={isWhite(l, k)} disabled={gone} style:background={tint} onclick={() => set({ color_temp_kelvin: kelvinIn(l, k) })}></button>{/each}{/if}
				{#if l.color}{#each SWATCHES.slice(l.white ? 1 : 0, l.white ? 7 : 8) as [h, s, title] (title)}<button aria-label={t(title)} title={t(title)} aria-pressed={l.colored && Math.abs(l.hue - h) < 6 && Math.abs(l.saturation - s) < 12} disabled={gone} style:background="hsl({h} {s}% 60%)" onclick={() => set({ hs_color: [h, s] })}></button>{/each}{/if}
			</div>
		{/if}
		{#if l.white}
			<div class="warmth"><Slider value={l.kelvin} min={l.warm} max={l.cold} step={50} disabled={gone} label={t('Weißton')} track="linear-gradient(90deg,#ffb35c,#fff1dc,#bcd8ff)" onset={(k) => set({ color_temp_kelvin: k })} /></div>
		{/if}
		{@render children?.()}
	</div>
</div>

<style>
	.control {
		flex: 1;
		display: grid;
		gap: 14px;
		align-content: space-evenly;
		min-width: 0;
	}
	.side {
		display: grid;
		gap: 12px;
		align-content: center;
		min-width: 0;
	}
	.inner {
		position: absolute;
		inset: 19%;
		pointer-events: auto;
		transition: opacity 0.3s;
	}
	.inner.dark,
	.gone .knob {
		opacity: 0.45;
	}
	.value {
		font-size: clamp(30px, calc(var(--vw, 1vw) * 3), 42px);
		font-weight: 500;
		letter-spacing: -0.04em;
	}
	.adjust {
		padding: 6px;
		border-radius: 30px;
		background: var(--box);
		font-size: 14px;
	}
	.tones {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.tones button {
		width: 26px;
		height: 26px;
		border-radius: 50%;
		border: 1px solid #0002;
		box-shadow: inset 0 0 0 1px #fff6;
	}
	.tones [aria-pressed='true'] {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
	}
	.gone .tones,
	.gone .warmth {
		opacity: 0.45;
	}
	/* Breit und flach: Regler links, der Rest daneben */
	@container (min-width: 440px) {
		.control:has(.knob) {
			grid-template-columns: minmax(120px, 230px) minmax(0, 1fr);
			gap: 24px;
			align-items: center;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .control,
	:global([data-fit~='1']) .side {
		gap: 8px;
	}
	:global([data-fit~='1']) .knob :global(.dial) {
		width: 170px;
	}
	:global([data-fit~='1']) .warmth {
		display: none;
	}
	:global([data-fit~='1']) .adjust {
		padding: 3px 5px;
	}
	:global([data-fit~='2']) .knob :global(.dial) {
		width: 135px;
	}
	:global([data-fit~='3']) .control {
		grid-template-columns: minmax(0, 1fr);
	}
	:global([data-fit~='3']) .knob {
		display: none;
	}
	:global([data-fit~='3']) .tones {
		gap: 5px;
	}
	:global([data-fit~='3']) .tones button {
		width: 20px;
		height: 20px;
	}
	:global([data-fit~='4']) .tones {
		display: none;
	}
</style>
