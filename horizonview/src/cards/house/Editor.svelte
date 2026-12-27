<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import { movePart, sizePart } from './logic';

	/** Teile auf dem eigenen Bild verschieben und an der Ecke größer ziehen */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const src = $derived(config.view === 'picture' ? ha.url(config.image) : undefined);
	const parts = $derived((config.parts ?? []) as Config[]);
	let area = $state<HTMLDivElement>();
	let held = $state.raw<{ i: number; size: boolean; dx: number; dy: number }>();
	const at = (e: PointerEvent) => {
		const box = area!.getBoundingClientRect();
		return [((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100];
	};
	function grab(e: PointerEvent, i: number, size = false) {
		e.preventDefault();
		e.stopPropagation();
		if (!size) (e.currentTarget as HTMLElement).focus({ preventScroll: true });
		const [x, y] = at(e);
		held = { i, size, dx: x - (parts[i].x ?? 40), dy: y - (parts[i].y ?? 40) };
		area!.setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!held) return;
		const { i, size, dx, dy } = held;
		const [x, y] = at(e);
		change((c) => {
			const p = c.parts[i];
			Object.assign(p, size ? sizePart(p, x - (p.x ?? 40), y - (p.y ?? 40)) : movePart(p, x - dx, y - dy));
		}, `part-${i}`);
	}
	/** Pfeiltasten verschieben genau, mit Umschalt ändern sie die Größe */
	function nudge(e: KeyboardEvent, i: number) {
		const [x, y] = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key] ?? [0, 0];
		if (!x && !y) return;
		e.preventDefault();
		change((c) => {
			const p = c.parts[i];
			if (!e.shiftKey) Object.assign(p, movePart(p, (p.x ?? 40) + x, (p.y ?? 40) + y));
			else if (p.kind !== 'icon') Object.assign(p, sizePart(p, (p.w ?? 14) + x, (p.h ?? 12) + y));
		}, `part-${i}`);
	}
	const label = (p: Config, i: number) => p.name || ha.areas.find((a) => a.area_id === p.area)?.name || ((p.gate || p.entity) && nameOf(ha.get(p.gate || p.entity), p.gate || p.entity)) || `${t('Teil')} ${i + 1}`;
</script>

{#if src && parts.length}
	<small>{t('Zieh die Teile an ihre Stelle, an der Ecke werden sie größer. Genau geht es mit den Pfeiltasten.')}</small>
	<div class="area" bind:this={area} role="presentation" onpointermove={move} onpointerup={() => (held = undefined)} onpointercancel={() => (held = undefined)}>
		<img {src} alt="" draggable="false" />
		{#each parts as p, i (i)}
			<button type="button" class={['part', { on: held?.i === i, small: p.kind === 'icon' }]} style:left="{p.x ?? 40}%" style:top="{p.y ?? 40}%" style:width={p.kind === 'icon' ? undefined : `${p.w ?? 14}%`} style:height={p.kind === 'icon' ? undefined : `${p.h ?? 12}%`} aria-label={label(p, i)} onpointerdown={(e) => grab(e, i)} onkeydown={(e) => nudge(e, i)}><span class="cut">{label(p, i)}</span></button>
			{#if p.kind !== 'icon'}<button type="button" class="corner" tabindex="-1" aria-label={t('Größe ändern')} style:left="{(p.x ?? 40) + (p.w ?? 14)}%" style:top="{(p.y ?? 40) + (p.h ?? 12)}%" onpointerdown={(e) => grab(e, i, true)}></button>{/if}
		{/each}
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
	.part {
		position: absolute;
		border: 2px dashed #fff;
		border-radius: 5px;
		background: #0b142a66;
		color: #fff;
		font-size: 11px;
		padding: 0 3px;
		cursor: grab;
		overflow: hidden;
	}
	.part.on {
		border-color: var(--accent);
	}
	.small {
		translate: -50% -50%;
		padding: 4px 7px;
	}
	.corner {
		position: absolute;
		translate: -50% -50%;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		border: 2px solid #fff;
		background: var(--accent);
		cursor: nwse-resize;
	}
	/* Für Finger größer, als er aussieht */
	.corner::after {
		content: '';
		position: absolute;
		inset: -3px -14px -14px -3px;
	}
</style>
