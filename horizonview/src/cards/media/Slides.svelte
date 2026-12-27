<script lang="ts">
	/**
	 * Hintergrundbilder im Wechsel, langsam größer werdend. Das nächste Bild wird erst gezeigt, wenn es fertig geladen ist.
	 * Die Unschärfe am Rand liegt als kleines, fertig gerechnetes Bild mit in der Ebene. So verschiebt der Browser beim
	 * Zoomen nur noch ein fertiges Bild, statt sie für jeden Schritt neu zu berechnen.
	 */
	import type { Attachment } from 'svelte/attachments';
	import { soften } from './soften';

	/** `blur` 0 bis 1, bei 1 ist das ganze Bild unscharf */
	let { urls, every = 7000, blur = 0, resolve, whole = false }: { urls: string[]; every?: number; blur?: number; /** macht aus dem Eintrag erst beim Zeigen eine Adresse */ resolve?: (url: string) => Promise<string | undefined>; /** ganzes Bild zeigen statt zuschneiden */ whole?: boolean } = $props();
	let layers = $state.raw<{ url: string; id: number; img: HTMLImageElement }[]>([]);
	const clear = $derived(Math.round((1 - blur) * 62));

	const paint = (img: HTMLImageElement, amount: number): Attachment<HTMLCanvasElement> => (canvas) => soften(canvas, img, amount);

	$effect(() => {
		const list = urls;
		let [i, id, stopped, timer] = [0, 0, false, 0];
		async function next() {
			const entry = list[i++ % list.length];
			const url = resolve ? await resolve(entry).catch(() => undefined) : entry;
			if (stopped) return;
			const img = new Image();
			if (url) img.src = url;
			const ok = url && await img.decode().then(() => true, () => false);
			if (stopped) return;
			// Ein kaputtes Bild wird übersprungen, aber nicht endlos schnell
			if (ok) layers = [...layers.slice(-1), { url, id: ++id, img }];
			if (list.length > 1) timer = window.setTimeout(next, ok ? every : resolve ? 3000 : 500);
		}
		layers = [];
		if (list.length) void next();
		return () => ((stopped = true), clearTimeout(timer));
	});
</script>

{#each layers as l (l.id)}
	<div class={['slide', { zoom: urls.length > 1 && !whole }]} style:--time="{Math.round(every * 1.43)}ms">
		{#if whole}<div class="picture behind" style:background-image={`url("${l.url}")`}></div>{/if}
		<div class={['picture', { fit: whole }]} style:background-image={`url("${l.url}")`}></div>
		{#if blur}<canvas class={{ whole: blur === 1 }} style:--clear="{clear}%" style:--full="{Math.min(100, clear + 45)}%" {@attach paint(l.img, blur)}></canvas>{/if}
	</div>
{/each}

<style>
	.slide,
	.picture,
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.picture {
		background: center / cover;
	}
	.fit {
		background-size: contain;
		background-repeat: no-repeat;
	}
	.behind {
		filter: blur(34px) brightness(0.6);
		scale: 1.15;
	}
	:global(.low) .behind {
		display: none;
	}
	canvas {
		object-fit: cover;
		mask-image: radial-gradient(ellipse 72% 72% at 58% 45%, transparent var(--clear), #000 var(--full));
	}
	.whole {
		mask-image: none;
	}
	.slide {
		animation: fade 0.6s ease-out both;
	}
	.zoom {
		will-change: transform, opacity;
		backface-visibility: hidden;
		animation: fade 0.6s ease-out both, grow var(--time) linear both;
	}
	:global(.low) .slide {
		will-change: auto;
		animation: none;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@keyframes grow {
		to {
			transform: scale(1.1);
		}
	}
</style>
