<script lang="ts">
	import type { Snippet } from 'svelte';
	interface Props {
		value: number | undefined;
		min: number;
		max: number;
		step?: number;
		tone?: string;
		label: string;
		onset?: (value: number) => void;
		children?: Snippet<[number | undefined]>;
	}
	let { value, min, max, step = 0.5, tone = 'var(--hot)', label, onset, children }: Props = $props();

	/** Bogen über 270°, unten offen */
	const R = 84;
	const LENGTH = 2 * Math.PI * R * 0.75;
	let dragged = $state<number>();
	let svg: SVGSVGElement;
	const shown = $derived(dragged ?? value);
	const part = $derived(shown === undefined ? 0 : Math.min(1, Math.max(0, (shown - min) / (max - min || 1))));

	function at(e: PointerEvent) {
		const box = svg.getBoundingClientRect();
		const angle = (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI;
		const turned = (angle - 135 + 720) % 360;
		const share = turned > 270 ? (turned > 315 ? 0 : 1) : turned / 270;
		dragged = Math.round((min + share * (max - min)) / step) * step;
	}
	function key(e: KeyboardEvent) {
		const by = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step }[e.key];
		if (!by || !onset || shown === undefined) return;
		e.preventDefault();
		onset(Math.min(max, Math.max(min, shown + by)));
	}
</script>

<div class="dial">
	<svg class={{ active: onset }}
		bind:this={svg}
		viewBox="0 0 200 200"
		role="slider"
		tabindex={onset ? 0 : -1}
		aria-label={label}
		aria-valuemin={min}
		aria-valuemax={max}
		aria-valuenow={shown ?? min}
	
		onkeydown={key}
		onpointerdown={(e) => {
			if (!onset) return;
			svg.setPointerCapture(e.pointerId);
			at(e);
		}}
		onpointermove={(e) => dragged !== undefined && at(e)}
		onpointerup={() => {
			if (dragged !== undefined) onset?.(dragged);
			setTimeout(() => (dragged = undefined), 1200);
		}}
		onpointercancel={() => (dragged = undefined)}
	>
		<g fill="none" stroke-width="15" stroke-linecap="round" transform="rotate(135 100 100)">
			<circle cx="100" cy="100" r={R} stroke="var(--box)" stroke-dasharray="{LENGTH} 999" />
			{#if part > 0}
				<circle cx="100" cy="100" r={R} stroke={tone} stroke-dasharray="{LENGTH * part} 999" class="fill" style:--tone={tone} />
			{/if}
		</g>
		<circle cx="100" cy="100" r="67" fill="none" stroke="var(--line)" stroke-width="3" stroke-dasharray="1 6" />
	</svg>
	<div class="reading">{@render children?.(shown)}</div>
</div>

<style>
	.dial {
		position: relative;
		width: min(100%, 230px);
		margin: 0 auto -14px;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
		border-radius: 50%;
	}
	.active {
		cursor: pointer;
		touch-action: none;
	}
	.fill {
		filter: drop-shadow(0 0 7px color-mix(in srgb, var(--tone) 55%, transparent));
	}
	:global(.low) .fill {
		filter: none;
	}
	.reading {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 3px;
		text-align: center;
		pointer-events: none;
	}
</style>
