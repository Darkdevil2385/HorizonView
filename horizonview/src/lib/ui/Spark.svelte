<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { loadHistory, thin, type Point } from '$lib/ha/history.svelte';
	import { sparkOf } from './curve';

	/** Verlauf als Hintergrund: ohne Achsen und Zahlen, füllt sein Feld */
	let { id, hours = 24, fill = true, color = 'var(--accent)' }: { id: string; hours?: number; fill?: boolean; color?: string } = $props();
	let points = $state.raw<Point[]>([]);
	let to = $state(Date.now());

	$effect(() => {
		const [sensor, span] = [id, hours];
		let alive = true;
		const load = () =>
			loadHistory([sensor], span).then(
				(d) => alive && ((points = d[sensor] ?? []), (to = Date.now())),
				() => {}
			);
		void load();
		const timer = setInterval(load, 5 * 60_000);
		return () => ((alive = false), clearInterval(timer));
	});
	const now = $derived(ha.num(id));
	const spark = $derived(sparkOf([...thin(points, 48), ...(now === undefined || !points.length ? [] : [{ time: to, value: now }])], to - hours * 3_600_000, to));
</script>

{#if spark}
	<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style:color>
		{#if fill}<path d={spark.area} fill="currentColor" opacity=".2" />{/if}
		<path d={spark.line} fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
	</svg>
{/if}

<style>
	svg {
		position: absolute;
		inset: auto 0 0;
		width: 100%;
		height: 50%;
		opacity: 0.75;
		pointer-events: none;
	}
</style>
