<script lang="ts">
	import { bands, share, type Stage } from './values';
	interface Props {
		view: 'round' | 'half' | 'bar';
		value: number | undefined;
		min: number;
		max: number;
		tone: string;
		/** Alle Farben zeigen und den Wert als Punkt */
		stages?: Stage[];
		width?: number;
		scale?: [string, string];
	}
	let { view, value, min, max, tone, stages = [], width = 15, scale }: Props = $props();
	const part = $derived(value === undefined ? 0 : share(value, min, max));
	const parts = $derived(bands(stages, min, max));

	const R = 84;
	const sweep = $derived(view === 'half' ? 180 : 270);
	const length = $derived((2 * Math.PI * R * sweep) / 360);
	const first = $derived(view === 'half' ? 180 : 135);
	const spot = $derived.by(() => {
		const angle = ((first + sweep * part) * Math.PI) / 180;
		return { x: 100 + R * Math.cos(angle), y: 100 + R * Math.sin(angle) };
	});
</script>

{#if view === 'bar'}
	<div class="bar" style:height="{Math.max(4, width * 0.7)}px">
		{#if parts.length}{#each parts as p (p.a)}<i style:left="{p.a * 100}%" style:width="{(p.b - p.a) * 100}%" style:background={p.color}></i>{/each}{#if value !== undefined}<em style:left="{part * 100}%" style:background={tone}></em>{/if}
		{:else}<i style:width="{part * 100}%" style:background={tone}></i>{/if}
	</div>
	{#if scale}<div class="between dim ends"><span>{scale[0]}</span><span>{scale[1]}</span></div>{/if}
{:else}
	<svg viewBox={view === 'half' ? '0 4 200 114' : '0 0 200 200'} aria-hidden="true">
		<g fill="none" stroke-width={width} stroke-linecap={parts.length ? 'butt' : 'round'} transform="rotate({first} 100 100)">
			<circle cx="100" cy="100" r={R} stroke="var(--box)" stroke-dasharray="{length} 999" />
			{#each parts as p (p.a)}<circle cx="100" cy="100" r={R} stroke={p.color} stroke-dasharray="{Math.max(0, length * (p.b - p.a) - (p.b < 1 ? 2 : 0))} 999" stroke-dashoffset={-length * p.a} />
			{:else}{#if part > 0}<circle class="fill" cx="100" cy="100" r={R} stroke={tone} stroke-dasharray="{length * part} 999" style:--tone={tone} />{/if}{/each}
		</g>
		{#if parts.length && value !== undefined}<circle cx={spot.x} cy={spot.y} r={width / 2 + 4} fill={tone} stroke="#fff" stroke-width="4" />{/if}
		{#if scale}<text x={view === 'half' ? 16 : 46} y={view === 'half' ? 118 : 184}>{scale[0]}</text><text x={view === 'half' ? 184 : 154} y={view === 'half' ? 118 : 184}>{scale[1]}</text>{/if}
	</svg>
{/if}

<style>
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.fill {
		filter: drop-shadow(0 0 7px color-mix(in srgb, var(--tone) 55%, transparent));
		transition: stroke-dasharray 0.4s;
	}
	:global(.low) .fill {
		filter: none;
		transition: none;
	}
	text {
		font-size: 11px;
		fill: var(--dim);
		text-anchor: middle;
	}
	.bar {
		position: relative;
		width: 100%;
		border-radius: 99px;
		background: var(--box);
	}
	i {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 99px;
	}
	i:not(:only-child) {
		border-radius: 0;
	}
	i:first-child {
		border-start-start-radius: 99px;
		border-end-start-radius: 99px;
	}
	i:nth-last-child(2) {
		border-start-end-radius: 99px;
		border-end-end-radius: 99px;
	}
	em {
		position: absolute;
		top: 50%;
		width: 16px;
		height: 16px;
		translate: -50% -50%;
		border: 3px solid #fff;
		border-radius: 50%;
	}
	.ends {
		width: 100%;
		font-size: 11px;
	}
	/* In kleinen Bögen wären die Zahlen nicht mehr lesbar */
	:global(.many) text,
	:global([data-fit~='1']) text,
	:global([data-fit~='2']) .ends {
		display: none;
	}
</style>
