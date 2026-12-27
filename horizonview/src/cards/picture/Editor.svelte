<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';

	/** Punkte mit dem Finger auf dem Bild verschieben */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const src = $derived(ha.url(config.entity ? ha.get(config.entity)?.attributes.entity_picture : config.image));
	const points = $derived((config.points ?? []) as Config[]);
	let area = $state<HTMLDivElement>();
	let dragged = $state(-1);
	function move(e: PointerEvent) {
		if (dragged < 0 || !area) return;
		const box = area.getBoundingClientRect();
		const part = (at: number, from: number, size: number) => Math.round(Math.min(100, Math.max(0, ((at - from) / size) * 100)));
		const [x, y, i] = [part(e.clientX, box.left, box.width), part(e.clientY, box.top, box.height), dragged];
		change((c) => Object.assign(c.points[i], { x, y }), `point-${i}`);
	}
</script>

{#if src && points.length}
	<small>{t('Zieh die Punkte an ihre Stelle.')}</small>
	<div class="area" bind:this={area} role="presentation" onpointermove={move} onpointerup={() => (dragged = -1)} onpointercancel={() => (dragged = -1)}>
		<img {src} alt="" draggable="false" />
		{#each points as p, i (i)}<button class={['round s', { on: dragged === i }]} style:left="{p.x ?? 50}%" style:top="{p.y ?? 50}%" aria-label={p.name || nameOf(ha.get(p.entity), p.entity)} onpointerdown={(e) => (e.preventDefault(), (dragged = i), area?.setPointerCapture(e.pointerId))}><Icon name={p.icon || iconOf(ha.get(p.entity), p.entity)} /></button>{/each}
	</div>
{/if}

<style>
	.area {
		flex: none;
		position: relative;
		border-radius: 14px;
		overflow: hidden;
		touch-action: none;
	}
	img {
		display: block;
		width: 100%;
	}
	button {
		position: absolute;
		translate: -50% -50%;
		cursor: grab;
		background: #1b2233e0;
		color: #fff;
	}
</style>
