<script lang="ts">
	import { power } from '$lib/ha/format';
	import { limitOf, ownColor, speed } from './logic';
	import type { FlowNode } from './logic';

	/** Energiefluss als Bild: das Haus im Schnitt. Maße in Bildpunkten der Vorlage (1536 × 1024). */
	let { nodes, config = {}, soc, onopen }: { nodes: FlowNode[]; config?: Record<string, any>; soc?: number; onopen: (n: FlowNode) => void } = $props();
	const LIMIT = $derived(limitOf(config));
	/** `path` läuft immer vom Gerät zum Wechselrichter, `at` ist der Platz des Werts */
	const HOUSE: Record<string, { path: string; at: [number, number]; color: string }> = {
		solar: { path: 'M570 190V665', at: [570, 130], color: '#ff8a3c' },
		home: { path: 'M505 605V678H530', at: [430, 640], color: '#3ddc55' },
		battery: { path: 'M697 733L607 720', at: [741, 580], color: '#ffe14d' },
		heatpump: { path: 'M905 815V847L585 795V748', at: [928, 665], color: '#3fd0ff' },
		wallbox: { path: 'M1118 765V897L565 805V745', at: [1125, 640], color: '#ff4fd8' },
		grid: { path: 'M1445 895V972L542 818V740', at: [1425, 665], color: '#ff5a3c' }
	};
	const shown = $derived(nodes.filter((n) => HOUSE[n.key]));
</script>

<div class="scene" style:background="url(energy/house.webp) center / cover">
	<svg viewBox="0 0 1536 1024" aria-hidden="true">
		{#each shown as n (n.key)}
			{#if Math.abs(n.watts ?? 0) >= LIMIT}<path class={{ back: !n.inward }} d={HOUSE[n.key].path} stroke={ownColor(config, n.key) ?? HOUSE[n.key].color} style:--t="{speed(n.watts!)}s" />{/if}
		{/each}
	</svg>
	{#each shown as n (n.key)}
		{const place = $derived(HOUSE[n.key])}
		<button style:left="{place.at[0] / 15.36}%" style:top="{place.at[1] / 10.24}%" style:--c={ownColor(config, n.key) ?? place.color} aria-label="{n.label}: {power(Math.abs(n.watts ?? 0))}" onclick={() => onopen(n)}>
			<b>{power(Math.abs(n.watts ?? 0))}</b><small>{n.label}{n.key === 'battery' && soc !== undefined ? ` · ${Math.round(soc)} %` : ''}</small>
		</button>
	{/each}
</div>

<style>
	.scene {
		position: relative;
		width: min(100%, 900px);
		aspect-ratio: 1536/1024;
		margin: 12px auto 14px;
		border: 1px solid var(--line);
		border-radius: 18px;
		overflow: hidden;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: none;
	}
	path {
		stroke-width: 11;
		stroke-linecap: round;
		stroke-dasharray: 1 62;
		animation: along var(--t) linear infinite;
		filter: brightness(1.5) drop-shadow(0 0 9px #fff8);
	}
	.back {
		animation-direction: reverse;
	}
	@keyframes along {
		from {
			stroke-dashoffset: 189;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	button {
		position: absolute;
		translate: -50% -50%;
		display: grid;
		justify-items: center;
		text-align: center;
		line-height: 1.25;
		font-size: clamp(9.5px, 2cqw, 15px);
		white-space: nowrap;
		padding: 0.35em 0.75em;
		border-radius: 1em;
		background: #0c122099;
		backdrop-filter: blur(10px);
		border: 1px solid color-mix(in srgb, var(--c) 60%, transparent);
		color: #fff;
		--dim: #dfe5f2;
	}
	small {
		font-size: 0.78em;
	}
	/* Auf dem Handy reicht der Platz im Bild nur für die Zahlen, der Ort sagt, welches Gerät es ist */
	@container (max-width: 520px) {
		small {
			display: none;
		}
	}
</style>
