<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { number } from '$lib/ha/format';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { ringsOf, share } from './values';

	interface Ring {
		id: string;
		value: number | undefined;
		min: number;
		max: number;
		tone: string;
		text: string;
		name: string;
		icon: string;
		stage?: { name?: string };
	}
	/** Mehrere Werte als Ringe ineinander, der erste liegt außen */
	let { list, config }: { list: Ring[]; config: Config } = $props();
	const legend = $derived(config.legend !== false);
	/** Unter dem Zeiger: die anderen Ringe treten zurück */
	let near = $state<number>();
	const parts = $derived(list.map((r) => (r.value === undefined ? 0 : share(r.value, r.min, r.max))));
	const middle = $derived.by(() => {
		if (config.center === 'none' || config.center === 'icon') return '';
		if (near !== undefined && list[near]) return list[near].text;
		if (config.center !== 'mean') return list[0].text;
		// Verschiedene Einheiten lassen sich nicht mitteln, der gefüllte Anteil schon
		const known = list.flatMap((r, i) => (r.value === undefined ? [] : [parts[i]]));
		return known.length ? `${number((known.reduce((a, b) => a + b, 0) / known.length) * 100, 0)} %` : '–';
	});
	const sizes = $derived(ringsOf(list.length, Number(config.width) || 16, config.center !== 'none'));
	const icon = $derived(config.center === 'icon' ? config.icon || list[0].icon || 'mdi:gauge' : '');
	/** So groß, wie es in die Mitte passt */
	const font = $derived(Math.min(36, (sizes.hole * 0.84) / (0.58 * Math.max(3, middle.length))));
</script>

<div class={['rings', { alone: !legend }]}>
	<svg viewBox="0 0 200 200" role="img" aria-label={list.map((r) => `${r.name}: ${r.text}`).join(', ')}>
		<g fill="none" stroke-width={sizes.width} stroke-linecap="round" transform="rotate(-90 100 100)">
			{#each list as r, i (i)}
				{const length = $derived(2 * Math.PI * sizes.radii[i])}
				<!-- Dasselbe geht über die Liste daneben, auch mit der Tastatur -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<g class={{ back: near !== undefined && near !== i }} onpointerenter={() => (near = i)} onpointerleave={() => (near = undefined)} onclick={() => app.details(r.id)}>
					<circle cx="100" cy="100" r={sizes.radii[i]} stroke={r.tone} opacity=".2" />
					{#if parts[i] > 0}<circle class="fill" cx="100" cy="100" r={sizes.radii[i]} stroke={r.tone} stroke-dasharray="{length * parts[i]} {length + 9}" />{/if}
				</g>
			{/each}
		</g>
		{#if middle && font >= 9}<text x="100" y="100" font-size={font}>{middle}</text>{/if}
		{#if icon}<foreignObject x={100 - sizes.hole / 4} y={100 - sizes.hole / 4} width={sizes.hole / 2} height={sizes.hole / 2}><span class="icon"><Icon name={icon} size={sizes.hole / 2} /></span></foreignObject>{/if}
	</svg>
	{#if legend}
		<div class="list">
			{#each list as r, i (i)}
				<button class={{ back: near !== undefined && near !== i }} onclick={() => app.details(r.id)} onpointerenter={() => (near = i)} onpointerleave={() => (near = undefined)}>
					{#if r.icon}<span class="icon" style:color={r.tone}><Icon name={r.icon} size={17} /></span>{:else}<i style:background={r.tone}></i>{/if}
					{#if config.names !== false}<span class="cut grow">{r.name}</span>{/if}
					<b>{r.text}</b>{#if r.stage?.name}<small class="stage cut">{r.stage.name}</small>{/if}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.rings {
		display: flex;
		flex: 1;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 14px 20px;
	}
	svg {
		display: block;
		width: min(100%, var(--ring, 176px));
	}
	.alone svg {
		--ring: 230px;
	}
	.fill {
		transition: stroke-dasharray 0.5s;
	}
	g,
	button {
		transition: opacity 0.18s;
	}
	g > g {
		cursor: pointer;
	}
	.back {
		opacity: 0.35;
	}
	text {
		fill: var(--fg);
		font-weight: 700;
		letter-spacing: -0.03em;
		text-anchor: middle;
		dominant-baseline: central;
		pointer-events: none;
	}
	.list {
		display: grid;
		flex: 1 1 130px;
		min-width: 0;
		gap: 2px;
	}
	button {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
		min-height: 32px;
		font-size: 13px;
	}
	b {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		margin-left: auto;
	}
	.stage {
		flex: 0 1 auto;
	}
	i {
		flex: none;
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}
	.icon {
		display: grid;
		flex: none;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .rings {
		gap: 8px 14px;
	}
	:global([data-fit~='1']) svg {
		--ring: 132px;
	}
	:global([data-fit~='1']) button {
		min-height: 26px;
	}
	:global([data-fit~='2']) svg {
		--ring: 96px;
	}
	:global([data-fit~='2']) button {
		min-height: 20px;
		font-size: 12px;
	}
	:global([data-fit~='3']) .stage {
		display: none;
	}
	:global([data-fit~='3']) svg {
		--ring: 72px;
	}
	/* Wer Ringe wählt, will Ringe sehen: Die Werte stehen beim Antippen da */
	:global([data-fit~='4']) .list {
		display: none;
	}
</style>
