<script lang="ts">
	/** Der Mond, wie er gerade aussieht */
	import { moonPath } from './astro';
	let { angle, south = false, size = 64, label }: { angle: number; south?: boolean; size?: number; label: string } = $props();
	const uid = $props.id();
	const SEAS = [[36, 32, 13], [58, 26, 8], [66, 44, 11], [38, 58, 9], [57, 68, 7], [28, 74, 5], [74, 66, 5]];
</script>

<svg viewBox="-3 -3 106 106" width={size} height={size} role="img" aria-label={label}>
	<defs>
		<radialGradient id="{uid}-lit" cx=".42" cy=".38"><stop offset="0" stop-color="#fffdf3" /><stop offset="1" stop-color="#d9d6c8" /></radialGradient>
		<clipPath id="{uid}-cut"><path d={moonPath(angle, south)} /></clipPath>
	</defs>
	<circle cx="50" cy="50" r="50" fill="#3a4157" />
	<g clip-path="url(#{uid}-cut)">
		<circle cx="50" cy="50" r="50" fill="url(#{uid}-lit)" />
		{#each SEAS as [x, y, r], i (i)}<circle cx={south ? 100 - x : x} cy={south ? 100 - y : y} {r} fill="#b9b6aa" opacity=".5" />{/each}
	</g>
	<circle cx="50" cy="50" r="50" fill="none" stroke="#ffffff30" stroke-width="1.5" />
</svg>

<style>
	svg {
		flex: none;
	}
</style>
