<script lang="ts">
	import { cropOf, cropStyle } from '$lib/crop';

	/** Bild einer Person in einem runden Rahmen. Hoch- und Querformat füllen ihn, ohne ihn zu verziehen. Der Rahmen braucht `position: relative`. */
	let { src, crop, onerror }: { src: string; crop?: unknown; onerror?: () => void } = $props();
	const own = $derived(crop ? cropOf(crop) : undefined);
	/** Für einen eigenen Ausschnitt muss das Seitenverhältnis bekannt sein */
	let wide = $state(0);
	let high = $state(0);
</script>

<span class="portrait" style:background={own?.color}><img {src} alt="" draggable="false" bind:naturalWidth={wide} bind:naturalHeight={high} class={{ own }} style={own && cropStyle(own, wide / high || 1)} {onerror} /></span>

<style>
	.portrait {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		overflow: hidden;
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.own {
		position: absolute;
		max-width: none;
	}
</style>
