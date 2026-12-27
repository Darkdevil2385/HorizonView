<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, isOn, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { press } from '$lib/ui/press';
	import { tapAction } from '../buttons/logic';
	let { config }: { config: Config } = $props();
	const src = $derived(ha.url(config.entity ? ha.get(config.entity)?.attributes.entity_picture : config.image));
	const points = $derived((config.points ?? []) as Config[]);
	const fixed = $derived(points.length ? undefined : `${Number(config.height) || 220}px`);
</script>

<!-- Mit Punkten bestimmt das Bild die Höhe, sonst säßen sie an der falschen Stelle -->
<div class={['glass box', { map: points.length }]} style:height={fixed}>
	{#if src}<img {src} alt={config.title ?? ''} style:object-fit={config.fit === 'contain' ? 'contain' : 'cover'} />{:else}<div class="empty"><Icon name="mdi:image-outline" />{t('Wähle ein Bild')}</div>{/if}
	{#if config.action?.type}<button class="tap" aria-label={config.title || t('Bild')} onclick={() => app.run(config.action)}></button>{/if}
	{#if config.title}<b class="title">{config.title}</b>{/if}
	{#if src}
		{#each points as p, i (i)}
			{const e = $derived(ha.get(p.entity))}
			<button class={['point', { on: isOn(e) }]} style:left="{p.x ?? 50}%" style:top="{p.y ?? 50}%" style:--c={p.color || 'var(--amber)'} aria-label={p.name || nameOf(e, p.entity)} {@attach press(() => app.run(tapAction(p), p.entity), p.entity ? () => app.details(p.entity) : undefined)}>
				{#if p.show !== 'text'}<span class="round s"><Icon name={p.icon || iconOf(e, p.entity)} /></span>{/if}
				{#if p.show && p.show !== 'icon'}<span class="text">{p.entity ? stateText(e) : p.name}</span>{/if}
			</button>
		{/each}
	{/if}
</div>

<style>
	.box {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		overflow: hidden;
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.map img {
		position: static;
		height: auto;
	}
	.tap {
		position: absolute;
		inset: 0;
	}
	.title {
		position: absolute;
		inset: auto 0 0;
		padding: 26px 15px 13px;
		color: #fff;
		background: linear-gradient(0deg, #000a, transparent);
		pointer-events: none;
	}
	.point {
		position: absolute;
		translate: -50% -50%;
		display: grid;
		justify-items: center;
		gap: 3px;
		color: #fff;
		user-select: none;
		-webkit-touch-callout: none;
	}
	.point .round {
		width: clamp(30px, 6cqw, 44px);
		height: clamp(30px, 6cqw, 44px);
		background: #1b2233cc;
	}
	.on .round {
		background: var(--c);
		color: #1c2330;
		box-shadow: 0 0 18px var(--c);
	}
	.text {
		padding: 2px 8px;
		border-radius: 10px;
		background: #1b2233cc;
		font-size: 12px;
		font-weight: 700;
		white-space: nowrap;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .box:not(.map) {
		flex: 1;
		height: auto !important;
		min-height: 40px;
	}
	:global([data-fit]) .map {
		flex: 1;
		min-height: 60px;
		container-type: size;
	}
</style>
