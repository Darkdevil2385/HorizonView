<script lang="ts">
	import { landscape, type World } from '$lib/layout/worlds';

	/** So sieht eine Farbwelt aus, in Hell oder Dunkel */
	let { world, light }: { world: World; light: boolean } = $props();
	const view = $derived(landscape(world, light));
</script>

<span class="scape" style:background={view.sky}>
	<svg viewBox="0 0 200 105" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
		{#each view.stars as s, i (i)}<circle cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />{/each}
		{#each [14, 23.4, 32.8, 42.1] as r, i (r)}<circle cx="118" cy="40" {r} fill={view.orb} opacity={i ? 0.07 : 1} />{/each}
		{#each view.hills as h, i (i)}<path d={h.path} fill={view.hill} opacity={h.o} />{/each}
	</svg>
</span>

<style>
	.scape {
		display: block;
		height: 58px;
		overflow: hidden;
		border-radius: inherit;
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
