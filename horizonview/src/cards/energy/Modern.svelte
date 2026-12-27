<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { power, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { dayText } from './bill.svelte';
	import { origin } from './facts';
	import { limitOf, ownColor, speed, type FlowNode, type Reading } from './logic';
	import { arcs, heightFor, planOf, thickness } from './modern';

	/** Energiefluss als leuchtender Ring: Er zeigt, woraus der Verbrauch gerade gedeckt wird. */
	let { nodes, reading, config, soc, share, onopen }: { nodes: FlowNode[]; reading: Reading; config: Config; soc?: number; share?: number; onopen: (n: FlowNode) => void } = $props();
	const id = $props.id();
	const LOOK: Record<string, [icon: string, color: string]> = {
		solar: ['mdi:white-balance-sunny', '#ffb52e'], grid: ['mdi:transmission-tower', '#6f9bff'], battery: ['mdi:battery-charging-high', '#2fd38b'],
		heatpump: ['mdi:heat-pump-outline', '#2cc6ee'], wallbox: ['mdi:ev-station', '#e06bf2'], home: ['mdi:home-variant', 'var(--accent)']
	};
	const color = $derived((key: string) => ownColor(config, key) ?? LOOK[key][1]);
	const LIMIT = $derived(limitOf(config));
	const outer = $derived(nodes.filter((n) => n.key !== 'home' && LOOK[n.key]));
	const home = $derived(nodes.find((n) => n.key === 'home'));

	let [width, height] = $state([0, 0]);
	const keys = $derived(outer.map((n) => n.key));
	const plan = $derived(planOf(keys, width, height));
	/** Ohne Netz und Solar ist die Herkunft unbekannt, dann bleibt der Ring einfarbig */
	const mix = $derived(reading.grid === undefined || reading.solar === undefined ? undefined : origin(reading));
	const ring = $derived(mix ? arcs([['solar', mix.solar], ['battery', mix.battery], ['grid', mix.grid]]) : []);
	/** Farbe des größten Anteils, für den Schein dahinter */
	const main = $derived(color([...ring].sort((a, b) => b.length - a.length)[0]?.key ?? 'home'));
	const sub = $derived((n: FlowNode) => {
		const today = n.key === 'solar' ? dayText(config, 'solar') : n.key === 'grid' ? dayText(config, 'gridIn') : '';
		if (n.key === 'wallbox' && config.wallboxStatus) return stateText(ha.get(config.wallboxStatus));
		return today ? t('Heute {n}', { n: today }) : '';
	});
</script>

<div class={['modern', { still: config.motion === false }]} style:--h="{heightFor(keys, width)}px" style:--main={main} bind:clientWidth={width} bind:clientHeight={height}>
	{#if width && height}
		<svg viewBox="0 0 {width} {height}" aria-hidden="true">
			<defs>
				{#each plan.spots as s (s.key)}
					{const [from, to] = $derived(plan.wide ? [s.x, plan.cx] : [s.y, plan.cy])}
					<linearGradient id="{id}-{s.key}" gradientUnits="userSpaceOnUse" x1={plan.wide ? from : 0} x2={plan.wide ? to : 0} y1={plan.wide ? 0 : from} y2={plan.wide ? 0 : to}><stop offset="0.3" style:stop-color={color(s.key)} /><stop offset="1" style:stop-color={color(s.key)} stop-opacity="0.35" /></linearGradient>
				{/each}
			</defs>
			{#each plan.spots as s (s.key)}
				{const n = $derived(outer.find((o) => o.key === s.key)!)}
				{const watts = $derived(Math.abs(n.watts ?? 0))}
				{const on = $derived(watts >= LIMIT)}
				{const wide = $derived(on ? thickness(watts) : 2)}
				{#if on}
					<path d={s.path} stroke={color(s.key)} stroke-width={wide + 9} opacity="0.13" />
					<path d={s.path} stroke="url(#{id}-{s.key})" stroke-width={wide} opacity="0.55" />
					<path class={['light', { back: !n.inward }]} d={s.path} pathLength="100" stroke-width={Math.max(2, wide * 0.5)} style:--t="{speed(watts) * 1.3}s" />
				{:else}<path class="idle" d={s.path} />{/if}
			{/each}
			<g transform="rotate(-90 {plan.cx} {plan.cy})">
				<circle class="track" cx={plan.cx} cy={plan.cy} r={plan.r} />
				{#each ring as a (a.key)}
					<circle class="halo" cx={plan.cx} cy={plan.cy} r={plan.r} pathLength="100" stroke={color(a.key)} stroke-dasharray="{a.length} {100 - a.length}" stroke-dashoffset={-a.start} />
					<circle class="arc" cx={plan.cx} cy={plan.cy} r={plan.r} pathLength="100" stroke={color(a.key)} stroke-dasharray="{a.length} {100 - a.length}" stroke-dashoffset={-a.start} />
				{:else}<circle class="arc" cx={plan.cx} cy={plan.cy} r={plan.r} stroke={color('home')} />{/each}
			</g>
		</svg>
		<button class={['core', { tiny: plan.r < 58 }]} style:left="{plan.cx}px" style:top="{plan.cy}px" style:width="{plan.r * 2 - 14}px" style:--r="{plan.r}px" onclick={() => home && onopen(home)}>
			<span class="house" style:color={color('home')}><Icon name="mdi:home-variant" size={Math.max(18, plan.r * 0.3)} /></span>
			<b>{power(reading.home)}</b><small>{share === undefined ? t('Verbrauch') : t('{n} % eigen', { n: share })}</small>
		</button>
		{#each plan.spots as s (s.key)}
			{const n = $derived(outer.find((o) => o.key === s.key)!)}
			{const on = $derived(Math.abs(n.watts ?? 0) >= LIMIT)}
			<button class={['node', { on, slim: s.h < 50, small: s.w < 122 }]} style:left="{s.x}px" style:top="{s.y}px" style:width="{s.w}px" style:height="{s.h}px" style:--c={color(s.key)} onclick={() => onopen(n)}>
				<span class="badge"><Icon name={LOOK[s.key][0]} size={s.h < 50 || s.w < 122 ? 16 : 21} /></span>
				<span class="text"><small class="cut">{n.label}{#if s.key === 'battery' && soc !== undefined}{` · ${Math.round(soc)} %`}{/if}</small><b class="cut">{n.watts === undefined ? '–' : power(Math.abs(n.watts))}</b>{#if s.key === 'battery' && soc !== undefined}<span class="soc"><i style:width="{Math.min(100, Math.max(0, soc))}%"></i></span>{:else if sub(n) && s.h >= 62 && s.w >= 172}<small class="cut more">{sub(n)}</small>{/if}</span>
			</button>
		{/each}
	{/if}
</div>

<style>
	.modern {
		position: relative;
		height: var(--h);
		margin: 12px 0 14px;
		isolation: isolate;
	}
	.modern::before {
		content: '';
		position: absolute;
		inset: 0 4%;
		z-index: -1;
		background: radial-gradient(closest-side, color-mix(in srgb, var(--main) 26%, transparent), transparent);
		transition: background 1s;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: none;
		stroke-linecap: round;
	}
	path {
		transition: stroke-width 0.8s;
	}
	.idle {
		stroke: var(--dim);
		stroke-width: 1.5;
		stroke-dasharray: 1 7;
		opacity: 0.4;
	}
	/* Lichtpunkte, die über das Band ziehen */
	.light {
		stroke: #fff;
		stroke-dasharray: 7 43;
		opacity: 0.85;
		animation: glide var(--t) linear infinite;
	}
	.back {
		animation-direction: reverse;
	}
	.still .light {
		display: none;
	}
	@keyframes glide {
		from {
			stroke-dashoffset: 50;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	.track {
		stroke: var(--box);
		stroke-width: 11;
		fill: color-mix(in srgb, var(--rail) 55%, transparent);
	}
	.arc,
	.halo {
		stroke-width: 11;
		transition:
			stroke-dasharray 0.9s,
			stroke-dashoffset 0.9s;
	}
	.halo {
		stroke-width: 26;
		opacity: 0.16;
	}
	button {
		position: absolute;
		translate: -50% -50%;
	}
	.core {
		display: grid;
		place-content: center;
		justify-items: center;
		aspect-ratio: 1;
		border-radius: 50%;
		text-align: center;
	}
	.core b {
		font-size: clamp(15px, calc(var(--r) * 0.31), 34px);
		font-weight: 700;
		letter-spacing: -0.04em;
		line-height: 1.15;
		white-space: nowrap;
	}
	.core small {
		font-size: clamp(10px, calc(var(--r) * 0.13), 13px);
	}
	.house {
		display: grid;
	}
	.tiny .house,
	.tiny small {
		display: none;
	}
	.node {
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 0 13px 0 10px;
		border-radius: 20px;
		border: 1px solid color-mix(in srgb, var(--c) 22%, var(--line));
		background: linear-gradient(120deg, color-mix(in srgb, var(--c) 13%, transparent), transparent 70%), var(--box);
		text-align: left;
		transition: box-shadow 0.8s;
	}
	.on {
		border-color: color-mix(in srgb, var(--c) 58%, transparent);
		box-shadow: 0 6px 26px -8px color-mix(in srgb, var(--c) 60%, transparent);
	}
	.badge {
		flex: none;
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 14px;
		color: var(--fg);
		background: color-mix(in srgb, var(--c) 20%, transparent);
	}
	.on .badge {
		color: #131a28;
		background: linear-gradient(140deg, color-mix(in srgb, var(--c) 72%, #fff), var(--c));
	}
	.text {
		flex: 1;
		min-width: 0;
		line-height: 1.22;
	}
	.text > * {
		display: block;
	}
	.text b {
		font-size: 17px;
		letter-spacing: -0.02em;
	}
	.text small {
		font-size: 11.5px;
	}
	.text .more {
		font-size: 10.5px;
	}
	.soc {
		height: 5px;
		margin-top: 5px;
		border-radius: 5px;
		background: var(--line);
		overflow: hidden;
	}
	.soc i {
		display: block;
		height: 100%;
		border-radius: 5px;
		background: var(--c);
	}
	.slim {
		border-radius: 14px;
	}
	.slim .badge,
	.small .badge {
		width: 28px;
		height: 28px;
		border-radius: 10px;
	}
	.slim .soc {
		display: none;
	}
	.slim .text b,
	.small .text b {
		font-size: 13.5px;
	}
	.slim .text small,
	.small .text small {
		font-size: 10px;
	}
	.small {
		gap: 7px;
		padding: 0 7px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .modern {
		flex: 1 1 0;
		height: auto;
		min-height: min(var(--h), 270px);
	}
	:global([data-fit~='1']) .modern {
		min-height: 200px;
		margin: 6px 0;
	}
	:global([data-fit~='2']) .modern {
		min-height: 140px;
	}
	:global([data-fit~='3']) .modern {
		display: none;
	}
</style>
