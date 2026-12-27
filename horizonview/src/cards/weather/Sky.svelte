<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { paint, skyColors, type Phase } from './sky';

	let { condition, phase, live, dim }: { condition: string; phase: Phase; live: boolean; dim: number } = $props();
	const colors = $derived(skyColors(condition, phase));
	const moving = $derived(live && app.dash?.look.effects !== 'low');

	/** Zeichnet höchstens 30 Bilder je Sekunde und nur, solange die Karte zu sehen ist */
	function draw(canvas: HTMLCanvasElement) {
		const c = canvas.getContext('2d');
		if (!c) return;
		const [state, time, run] = [condition, phase, moving && !matchMedia('(prefers-reduced-motion: reduce)').matches];
		let frame = 0;
		let last = 0;
		let seen = true;
		const once = (t: number) => {
			const [w, h] = [canvas.clientWidth, canvas.clientHeight];
			if (!w || !h) return;
			const sharp = Math.min(devicePixelRatio || 1, 1.5);
			const [pw, ph] = [Math.round(w * sharp), Math.round(h * sharp)];
			if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
			c.setTransform(pw / w, 0, 0, ph / h, 0, 0);
			paint(c, w, h, t, state, time, !run);
		};
		const step = (now: number) => {
			frame = requestAnimationFrame(step);
			if (now - last < 32) return;
			last = now;
			once(now / 1000);
		};
		const go = () => {
			cancelAnimationFrame(frame);
			frame = 0;
			if (run && seen) frame = requestAnimationFrame(step);
		};
		const size = new ResizeObserver(() => once(run ? performance.now() / 1000 : 3));
		size.observe(canvas);
		const view = new IntersectionObserver(([e]) => ((seen = e.isIntersecting), go()));
		view.observe(canvas);
		go();
		return () => {
			cancelAnimationFrame(frame);
			size.disconnect();
			view.disconnect();
		};
	}
</script>

<div class="sky" aria-hidden="true" style:background="linear-gradient(160deg, {colors[0]}, {colors[1]})">
	<canvas {@attach draw}></canvas>
	{#if dim > 0}<i style:opacity={dim / 100}></i>{/if}
</div>

<style>
	.sky {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}
	canvas,
	i {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	i {
		background: #000;
	}
</style>
