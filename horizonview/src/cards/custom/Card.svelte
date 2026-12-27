<script lang="ts">
	import { customCards, hass, onStates, states } from '$lib/custom.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import { untrack } from 'svelte';
	import Icon from '$lib/ui/Icon.svelte';
	let { config }: { config: Config } = $props();
	const def = $derived(customCards.get(config.kind));
	let host = $state<HTMLDivElement>();
	let element = $state.raw<any>();
	$effect(() => {
		if (!def || !host) return;
		const el: any = document.createElement(def.element);
		// Erst die Einstellung, dann die Zustände: so sieht die Karte beim ersten Zeichnen alles
		el.config = untrack(() => $state.snapshot(config));
		el.hass = hass();
		host.appendChild(el);
		element = el;
		const update = () => {
			el.hass = hass();
			el.states = states();
		};
		update();
		const stop = onStates(update);
		return () => (stop(), el.remove());
	});
	$effect(() => {
		if (element) element.config = $state.snapshot(config);
	});
</script>

{#if !def}<div class="glass empty"><Icon name="mdi:code-tags" /><b>{config.kind}</b>{t('Diese Karte kommt aus deinem eigenen Code. Der ist gerade nicht geladen.')}</div>{/if}
<div class="host" bind:this={host}></div>

<style>
	.host {
		flex: 1;
	}
	.host:empty {
		display: none;
	}
	.host > :global(*) {
		display: block;
		height: 100%;
	}
</style>
