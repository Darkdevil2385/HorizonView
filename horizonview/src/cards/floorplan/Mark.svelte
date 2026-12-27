<script lang="ts">
	import { domainOf, iconOf, isGone, isOn, nameOf, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import Camera from '$lib/entity/Camera.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { lookOf, type Thing } from './plan';

	/** Ein Gerät auf dem Plan: Symbol, Bild, Name und Wert. `dot`: Durchmesser des Symbols in Bildpunkten */
	let { thing: x, dot, tint, chosen = false }: { thing: Thing; dot: number; tint?: string; chosen?: boolean } = $props();
	const e = $derived(ha.get(x.entity));
	const domain = $derived(domainOf(x.entity));
	const look = $derived(lookOf(x));
	const name = $derived(x.name || (x.entity ? nameOf(e, x.entity) : ''));
	const size = $derived(dot * ((x.size ?? 100) / 100));
	const picture = $derived(look.picture && domain !== 'camera' ? ha.url(e?.attributes.entity_picture) : undefined);
	let broken = $state('');
</script>

<span class={['mark', { on: isOn(e), gone: x.entity && isGone(e), chosen }]} style:--size="{size}px" style:--s={size / 34} style:--c={x.color || (tint ?? 'var(--accent)')} style:--ink={x.color || tint ? '#1c2330' : 'var(--on-accent)'}>
	{#if look.picture && domain === 'camera'}<span class="wide"><Camera id={x.entity!} every={20} /></span>
	{:else if picture && broken !== picture}<img class={{ round: domain === 'person' }} src={picture} alt="" draggable="false" onerror={() => (broken = picture)} />
	{:else if look.symbol}<span class="disc"><Icon name={x.icon || iconOf(e, x.entity)} size={Math.round(size * 0.58)} /></span>{/if}
	{#if (look.name && name) || look.value}<span class="words">{#if look.name && name}<b>{name}</b>{/if}{#if look.value && x.entity}<span>{stateText(e)}</span>{/if}</span>{/if}
</span>

<style>
	.mark {
		display: grid;
		justify-items: center;
		gap: 2px;
		pointer-events: none;
	}
	.disc {
		display: grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		background: color-mix(in srgb, var(--rail) 88%, transparent);
		color: var(--fg);
		box-shadow: 0 1px 5px #0004;
		transition: background 0.3s;
	}
	.on .disc {
		background: var(--c);
		color: var(--ink);
	}
	.gone {
		opacity: 0.45;
	}
	.words {
		display: grid;
		justify-items: center;
		padding: 1px 7px;
		border-radius: 8px;
		background: color-mix(in srgb, var(--rail) 88%, transparent);
		color: var(--fg);
		font-size: calc(12px * clamp(0.75, var(--s), 3));
		font-weight: 650;
		line-height: 1.3;
		white-space: nowrap;
	}
	.words b + span {
		font-weight: 500;
		font-size: 0.92em;
	}
	.wide,
	img {
		position: relative;
		width: calc(var(--size) * 3.4);
		border-radius: calc(var(--size) * 0.28);
		box-shadow: 0 1px 8px #0006;
		overflow: hidden;
	}
	.wide {
		aspect-ratio: 16 / 9;
	}
	img {
		width: calc(var(--size) * 1.9);
		aspect-ratio: 1;
		object-fit: cover;
	}
	.round {
		width: calc(var(--size) * 1.3);
		border-radius: 50%;
	}
	.chosen > :first-child {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
</style>
