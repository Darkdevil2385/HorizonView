<script lang="ts">
	import { snapshot } from '$lib/entity/camera';
	import { nameOf } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { place, type Plan } from './plan';
	import type { Room } from './robot.svelte';

	/** Freigestellte Raumkarte. Räume lassen sich direkt darauf antippen. */
	let { id, plan, rooms, picked, moving, ontoggle }: { id: string; plan?: Plan; rooms: Room[]; picked: Room['id'][]; moving: boolean; ontoggle: (id: Room['id']) => void } = $props();
	let tick = $state(Date.now());
	let [width, height] = $state([0, 0]);
	/** Bleibt stehen, wenn das nächste Bild ausfällt */
	let shown = $state<string>();
	$effect(() => {
		const timer = setInterval(() => document.visibilityState === 'visible' && (tick = Date.now()), moving ? 5000 : 30_000);
		return () => clearInterval(timer);
	});
	const next = $derived(snapshot(id, tick));
	const at = $derived(plan && width && height ? place(plan, rooms, width, height) : undefined);
	let size = $state(0);
</script>

<div class={['map', { moving }]} bind:clientWidth={width} bind:clientHeight={height}>
	{#if shown}<img class={{ whole: !at }} src={shown} alt={nameOf(ha.get(id), id)} style:left={at && `${at.left}px`} style:top={at && `${at.top}px`} style:width={at && `${size * at.scale}px`} />
	{:else}<div class="empty"><Icon name="mdi:floor-plan" />{next ? t('Karte wird geladen') : t('Gerade keine Karte')}</div>{/if}
	{#if next}{#key next}<img class="next" src={next} alt="" onload={(e) => { size = (e.currentTarget as HTMLImageElement).naturalWidth; shown = next; }} />{/key}{/if}
	{#if at && shown}
		{#if moving && at.robot}<span class="here" style:left="{at.robot.x}px" style:top="{at.robot.y}px"></span>{/if}
		{#each at.tags as r (r.id)}
			{const on = $derived(picked.includes(r.id))}
			<button class={['tag', { on, tight: at.look === 'icons', bare: at.look === 'bare' }]} aria-pressed={on} aria-label={r.name} title={r.name} style:left="{r.x}px" style:top="{r.y}px" style:min-width={at.look === 'bare' ? undefined : `${r.w}px`} style:height="{r.h}px" onclick={() => ontoggle(r.id)}>
				{#if on}<Icon name="mdi:check-bold" size={15} />{:else if r.icon && at.look !== 'bare'}<Icon name={r.icon} size={15} />{/if}{#if at.look === 'names'}{r.name}{/if}
			</button>
		{/each}
	{/if}
</div>

<style>
	.map {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		/* Beim Einpassen darf ein noch zu großes Bild nicht als Platzbedarf zählen */
		overflow: clip;
		overflow-clip-margin: 14px;
	}
	.map::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(closest-side, color-mix(in srgb, var(--fg) 9%, transparent), transparent);
	}
	.moving::before {
		background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 24%, transparent), transparent);
	}
	img {
		position: absolute;
		max-width: none;
		filter: drop-shadow(0 8px 14px #0c10203d);
	}
	:global(.low) img {
		filter: none;
	}
	.whole {
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.next {
		width: 1px;
		opacity: 0;
		pointer-events: none;
	}
	.tag {
		position: absolute;
		translate: -50% -50%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 0 12px;
		border-radius: 30px;
		border: 1px solid #ffffff2e;
		background: #1d2436;
		color: #fff;
		font-size: 12.5px;
		font-weight: 700;
		white-space: nowrap;
		box-shadow: 0 4px 14px #0c102045;
		transition:
			background 0.2s,
			box-shadow 0.2s;
	}
	:global(.light) .tag:not(.on, .bare) {
		border-color: #fff;
		background: #fff;
		color: #172137;
	}
	.tag.on {
		border-color: transparent;
		background: var(--accent);
		color: var(--on-accent);
		box-shadow:
			0 0 0 5px color-mix(in srgb, var(--accent) 32%, transparent),
			0 6px 22px color-mix(in srgb, var(--accent) 55%, transparent);
	}
	.tight {
		padding: 0;
	}
	/* Kein Platz für Namen: nur die Fläche antippen */
	.bare {
		min-width: 40px;
		padding: 0;
	}
	.bare:not(.on) {
		border-color: transparent;
		background: none;
		box-shadow: none;
	}
	.here {
		position: absolute;
		width: 16px;
		height: 16px;
		margin: -8px;
		border-radius: 50%;
		border: 3px solid #fff;
		background: var(--accent);
	}
	.here::after {
		content: '';
		position: absolute;
		inset: -4px;
		border-radius: 50%;
		background: var(--accent);
		animation: ping 1.8s ease-out infinite;
	}
	@keyframes ping {
		from {
			scale: 1;
			opacity: 0.5;
		}
		to {
			scale: 3.4;
			opacity: 0;
		}
	}
</style>
