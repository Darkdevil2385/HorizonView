<script lang="ts">
	/** Kurzer Konfettiregen, wenn alles geschafft ist. Bei wenig Bewegung bleibt er weg. */
	import { app } from '$lib/app.svelte';
	let { color }: { color: string } = $props();
	const COLORS = ['#ffcf61', '#e874b4', '#6aa8ff', '#5fdc9c'];
	const bits = Array.from({ length: 26 }, (_, i) => ({ x: (i * 37) % 100, wait: ((i * 53) % 40) / 100, turn: (i * 97) % 360, c: i % 5 }));
</script>

{#if app.dash?.look.effects !== 'low'}<div class="cheer" aria-hidden="true">{#each bits as b, i (i)}<i style:left="{b.x}%" style:background={b.c === 4 ? color : COLORS[b.c]} style:animation-delay="{b.wait}s" style:--turn="{b.turn}deg"></i>{/each}</div>{/if}

<style>
	.cheer {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}
	i {
		position: absolute;
		top: -12px;
		width: 7px;
		height: 11px;
		border-radius: 2px;
		opacity: 0;
		animation: fall 1.7s ease-in both;
	}
	@keyframes fall {
		0% {
			opacity: 1;
			transform: rotate(var(--turn));
		}
		80% {
			opacity: 1;
		}
		100% {
			top: 100%;
			opacity: 0;
			transform: rotate(calc(var(--turn) + 420deg));
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cheer {
			display: none;
		}
	}
</style>
