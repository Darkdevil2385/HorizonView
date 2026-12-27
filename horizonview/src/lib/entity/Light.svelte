<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Wheel from '$lib/ui/Wheel.svelte';
	import { untrack } from 'svelte';
	import { isWhite, kelvinIn, lightOf, SWATCHES, WHITES } from './light';

	/** `ids`: mehrere Lampen auf einmal. Gezeigt wird die Lampe `id`. */
	let { id, ids }: { id: string; ids?: string[] } = $props();
	const targets = $derived(ids?.length ? ids : [id]);
	const e = $derived(ha.get(id));
	const a = $derived(e?.attributes ?? {});
	const light = $derived(lightOf(e));
	const { dims, white, color, level, warm, cold, kelvin } = $derived(light);

	const set = (data: Record<string, unknown>) => app.call('light.turn_on', data, { entity_id: targets });
	const dim = (v: number) => (v > 0 ? set({ brightness_pct: Math.min(100, v) }) : app.call('light.turn_off', {}, { entity_id: targets }));
	const tint = (k: number) => set({ color_temp_kelvin: kelvinIn(light, k) });

	/** So war das Licht, als das Fenster aufging */
	const look = (lamp: string) => {
		const s = ha.get(lamp);
		if (!s || s.state !== 'on') return { lamp, on: false, data: {} };
		const { brightness, color_mode, color_temp_kelvin, hs_color } = s.attributes;
		const tone = color_mode === 'color_temp' && color_temp_kelvin ? { color_temp_kelvin } : hs_color && color_mode !== 'white' && color_mode !== 'brightness' ? { hs_color } : {};
		return { lamp, on: true, data: { ...(brightness ? { brightness } : {}), ...tone } };
	};
	const before = untrack(() => targets.map(look));
	const changed = $derived(JSON.stringify(targets.map(look)) !== JSON.stringify(before));
	async function restore() {
		for (const { lamp, on, data } of before) await app.call(on ? 'light.turn_on' : 'light.turn_off', on ? data : {}, { entity_id: lamp });
	}
</script>

<div class="stack">
	{#if dims}
		<div>
			<div class="between"><span class="label">{t('Helligkeit')}</span><small>{level} %</small></div>
			<div class="flex">
				<button class="round s" aria-label={t('Dunkler')} onclick={() => dim(Math.max(1, level - 10))}><Icon name="mdi:minus" /></button>
				<Slider value={level} min={0} label={t('Helligkeit')} onset={dim} />
				<button class="round s" aria-label={t('Heller')} onclick={() => dim(level + 10)}><Icon name="mdi:plus" /></button>
			</div>
		</div>
	{/if}
	{#if white}
		<div>
			<div class="between"><span class="label">{t('Weißton')}</span><small>{a.color_temp_kelvin ? `${a.color_temp_kelvin} K` : ''}</small></div>
			<div class="flex">
				<button class="round s" aria-label={t('Wärmer')} onclick={() => tint(kelvin - 300)}><Icon name="mdi:minus" /></button>
				<Slider value={kelvin} min={warm} max={cold} step={50} label={t('Weißton')} track="linear-gradient(90deg,#ffb35c,#fff1dc,#bcd8ff)" onset={tint} />
				<button class="round s" aria-label={t('Kälter')} onclick={() => tint(kelvin + 300)}><Icon name="mdi:plus" /></button>
			</div>
			<div class="seg whites">{#each WHITES as [name, k] (name)}<button class={{ on: isWhite(light, k) }} onclick={() => tint(k)}>{t(name)}</button>{/each}</div>
		</div>
	{/if}
	{#if color}
		<div class="stack">
			<span class="label">{t('Farbe')}</span>
			<Wheel hue={light.hue} saturation={light.saturation} label={t('Farbton')} onset={(h, s) => set({ hs_color: [h, s] })} />
			<div class="swatches">
				{#each SWATCHES as [h, s, name] (name)}
					<button aria-label={t(name)} title={t(name)} style:background="hsl({h} {s}% 62%)" onclick={() => set({ hs_color: [h, s] })}></button>
				{/each}
			</div>
		</div>
	{/if}
	{#if changed}<button class="btn" onclick={restore}><Icon name="mdi:restore" size={18} />{t('Wie vorher')}</button>{/if}
</div>

<style>
	.whites {
		margin-top: 8px;
	}
	.swatches {
		display: flex;
		justify-content: space-between;
	}
	.swatches button {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		border: 2px solid #ffffff55;
	}
</style>
