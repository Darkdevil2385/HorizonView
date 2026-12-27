<script lang="ts">
	import { theme } from '$lib/theme.svelte';
	import { untrack } from 'svelte';
	import { resolved } from './live.svelte';
	import type { Model } from './model';
	import { painterFor } from './painter';
	import { Stage } from './stage';
	import type { Fx } from './types';

	/** Bilder aus Lichtpunkten. Ruht, solange man sie nicht sieht, und steht bei „wenig Effekte“ still. */
	let { fx, stage = $bindable(), onproblem, onnow }: { fx: Fx | undefined; stage?: Stage; onproblem?: (message: string) => void; onnow?: (index: number) => void } = $props();
	const key = $derived.by(() => {
		const now = resolved(fx);
		// Ohne eigene Farben die der Farbwelt
		return JSON.stringify(now?.colors || !theme.world ? now : { ...now, colors: theme.world.dots });
	});
	let image = $state<HTMLImageElement>();
	let photo = $state.raw<Model['photo']>();
	/** Grafikkarte weg, z. B. nach dem Aufwecken: neu mit einfachem Zeichnen */
	let simple = $state(false);
	const still = document.documentElement.classList.contains('low') || matchMedia('(prefers-reduced-motion: reduce)').matches;
	const show = new Stage({
		photo: (next, opacity, scale) => {
			if (wide) k = scale / dots;
			if (opacity > 0 && photo !== next) photo = next;
			if (image) image.style.opacity = photo === next ? String(opacity) : '0';
		},
		error: (message) => onproblem?.(message),
		now: (index) => onnow?.(index)
	});
	stage = untrack(() => show);
	let redraw = () => {};
	$effect(() => {
		void show.set(JSON.parse(key) as Fx, still).then(() => redraw());
	});
	$effect(() => {
		if (image && still) redraw();
	});
	let [wide, high] = $state([0, 0]);
	/** Maßstab der Bühne auf der Seite, `dots`: Bildpunkte je CSS-Pixel */
	let k = $state(0);
	let dots = 1;

	function run(canvas: HTMLCanvasElement) {
		const painter = painterFor(canvas, simple);
		let [visible, last, raf] = [false, 0, 0];
		const draw = (now = performance.now()) => show.draw(painter, canvas.width, canvas.height, now, still);
		redraw = draw;
		const size = new ResizeObserver(() => {
			[wide, high] = [canvas.clientWidth, canvas.clientHeight];
			const ratio = Math.min(devicePixelRatio, 2, 1800 / (wide || 1));
			dots = ratio;
			canvas.width = Math.round(wide * ratio);
			canvas.height = Math.round(high * ratio);
			draw();
		});
		const frame = (now: number) => {
			raf = visible ? requestAnimationFrame(frame) : 0;
			if (now - last < 31) return;
			last = now;
			draw(now);
		};
		const seen = new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
			if (visible && !still && !raf) raf = requestAnimationFrame(frame);
		});
		const lost = () => (simple = true);
		canvas.addEventListener('webglcontextlost', lost);
		size.observe(canvas);
		seen.observe(canvas);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			cancelAnimationFrame(raf);
			size.disconnect();
			seen.disconnect();
			painter.free();
		};
	}
</script>

<div class="stage" aria-hidden="true">
	{#if photo}<img bind:this={image} src={photo.src} alt="" style="left:{wide / 2 + photo.x * k}px;top:{high / 2 + photo.y * k}px;width:{photo.w * k}px;height:{photo.h * k}px;opacity:0" />{/if}
	{#key simple}<canvas {@attach run}></canvas>{/key}
</div>

<style>
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	img {
		position: absolute;
		max-width: none;
	}
</style>
