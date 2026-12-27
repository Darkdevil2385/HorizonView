<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { snapshot } from './camera';

	/** `every`: Abstand der Standbilder in Sekunden, `rest`: gerade keine neuen holen */
	let { id, every = 15, fit = 'cover', rest = false }: { id: string; every?: number; fit?: 'cover' | 'contain'; rest?: boolean } = $props();
	let tick = $state(Date.now());
	let shown = $state<string>();
	let paused = false;
	$effect(() => {
		if (rest) return void (paused = true);
		if (paused) tick = Date.now();
		paused = false;
		const timer = setInterval(() => document.visibilityState === 'visible' && (tick = Date.now()), Math.max(1, every) * 1000);
		return () => clearInterval(timer);
	});
	const next = $derived(snapshot(id, tick));
</script>

<div class="camera">
	{#if shown}<img src={shown} alt={nameOf(ha.get(id), id)} style:object-fit={fit} />{:else}<div class="empty"><Icon name="mdi:cctv" />{next ? t('Bild wird geladen') : t('Kein Bild')}</div>{/if}
	<!-- Das nächste Bild lädt unsichtbar und ersetzt das alte erst, wenn es da ist -->
	{#if next}{#key next}<img class="next" src={next} alt="" onload={() => (shown = next)} />{/key}{/if}
</div>

<style>
	.camera {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: linear-gradient(160deg, #26334a, #10151f);
		--dim: #ccd3e0;
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.next {
		opacity: 0;
		pointer-events: none;
	}
</style>
