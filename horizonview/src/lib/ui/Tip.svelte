<script module lang="ts">
	export interface Spot {
		x: number;
		top: number;
		bottom: number;
		right: number;
	}
	/** Wo auf dem Element gerade gezeigt wird, von 0 bis 1, und wo die Anzeige dazu hingehört */
	export function pointAt(e: PointerEvent): { share: number; spot: Spot } {
		// Das Dashboard kann verkleinert sein (`zoom`), deshalb über den Anteil statt über Bildpunkte
		const box = (e.currentTarget as Element).getBoundingClientRect();
		const share = Math.min(1, Math.max(0, (e.clientX - box.left) / (box.width || 1)));
		// Neuere Browser melden Bildschirmpunkte, gesetzt wird aber in den Maßen der verkleinerten Seite
		const scale = 'currentCSSZoom' in Element.prototype ? Number(getComputedStyle(document.documentElement).zoom) || 1 : 1;
		return { share, spot: { x: (box.left + share * box.width) / scale, top: box.top / scale, bottom: box.bottom / scale, right: innerWidth / scale } };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	let { spot, children }: { spot: Spot; children: Snippet } = $props();
	let width = $state(0);
	let height = $state(0);
	/** Direkt in die Seite gehängt, sonst liegt die Anzeige unter der Karte daneben */
	const lift = (el: HTMLElement) => {
		document.body.append(el);
		return () => el.remove();
	};
</script>

<div
	class="tip"
	{@attach lift}
	bind:offsetWidth={width}
	bind:offsetHeight={height}
	style:left="{Math.max(8, Math.min(spot.x - width / 2, spot.right - width - 8))}px"
	style:top="{spot.top - height - 8 < 8 ? spot.bottom + 8 : spot.top - height - 8}px"
>
	{@render children()}
</div>

<style>
	.tip {
		position: fixed;
		display: grid;
		padding: 7px 11px;
		border-radius: 12px;
		background: var(--sheet);
		border: 1px solid var(--line);
		box-shadow: 0 5px 24px #0004;
		white-space: nowrap;
		pointer-events: none;
		z-index: 90;
		font-size: 12px;
	}
	.tip > :global(b) {
		color: var(--fg);
	}
</style>
