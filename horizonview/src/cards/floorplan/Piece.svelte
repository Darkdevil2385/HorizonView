<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { box, oval, SHAPES } from './furniture';
	import { textOf, wideOf, type Item } from './plan';

	/** Ein Element auf dem Plan, Mitte bei 0/0 und noch nicht gedreht. `on`: Farbe, wenn sein Gerät an ist */
	let { item, on, value = '' }: { item: Item; on?: string; value?: string } = $props();
	const shape = $derived(SHAPES[item.shape ?? '']);
	const color = $derived(item.color || shape?.color || (item.kind === 'area' ? '#6aa8ff' : 'currentColor'));
	const base = $derived(on ? `color-mix(in srgb, ${on} 72%, ${color})` : color);
	const tones = $derived<Record<string, string>>({ base, dark: `color-mix(in srgb, ${base} 72%, #10131a)`, light: `color-mix(in srgb, ${base} 72%, #fff)` });
	const src = $derived(ha.url((on && item.onSrc) || item.src));
	const text = $derived(textOf(item, value));
	const [w, h] = $derived([item.w, item.h]);
	const outline = $derived(item.shape === 'round' ? oval(0, 0, w / 2, h / 2) : box(-w / 2, -h / 2, w, h, item.r ?? 0));
</script>

<g opacity={item.kind === 'area' ? 1 : (item.fade ?? 100) / 100}>
	{#if item.kind === 'furniture' && shape}
		{#if on}<path d={shape.round ? oval(0, 0, w / 2 + 7, h / 2 + 7) : box(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 14)} fill={on} opacity="0.35" />{/if}
		{#each shape.draw(w, h) as p, i (i)}<path d={p.d} fill={p.tone === 'line' ? 'none' : (tones[p.tone] ?? p.tone)} stroke={p.tone === 'line' ? tones.dark : p.tone === 'base' ? tones.dark : 'none'} stroke-width={p.tone === 'line' ? 1.8 : 1.4} />{/each}
	{:else if item.kind === 'area'}
		<path d={outline} fill={on ?? color} fill-opacity={on ? Math.max(0.55, (item.fade ?? 35) / 100) : (item.fade ?? 35) / 100} stroke={on ?? color} stroke-width={item.line === false ? 0 : 4} />
		{#if text}<text style:font-size="{Math.min(36, h * 0.3)}px" fill="var(--fg)">{text}</text>{/if}
	{:else if item.kind === 'image'}
		{#if src}<image href={src} x={-w / 2} y={-h / 2} width={w} height={h} preserveAspectRatio="none" />{:else}<path d={box(-w / 2, -h / 2, w, h, 10)} fill="var(--box)" stroke="currentColor" stroke-width="3" stroke-dasharray="12 9" /><path d="M{-h * 0.2} {h * 0.16}l{h * 0.14} {-h * 0.2}l{h * 0.1} {h * 0.12}l{h * 0.06} {-h * 0.08}l{h * 0.1} {h * 0.16}z" fill="currentColor" opacity="0.6" />{/if}
	{:else if item.kind === 'text'}
		{#if item.back}<path d={box(-wideOf(text, h) / 2 - h * 0.35, -h * 0.72, wideOf(text, h) + h * 0.7, h * 1.44, h * 0.45)} fill="var(--rail)" fill-opacity="0.88" />{/if}
		<text style:font-size="{h}px" style:font-weight={item.bold === false ? 500 : 750} fill={on || item.color || 'var(--fg)'}>{text}</text>
	{/if}
</g>

<style>
	text {
		font-family: var(--font);
		font-weight: 650;
		text-anchor: middle;
		dominant-baseline: central;
	}
</style>
