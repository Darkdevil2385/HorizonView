<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { power, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { theme } from '$lib/theme.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { dayText } from './bill.svelte';
	import { limitOf, ownColor, speed, type FlowNode } from './logic';

	/**
	 * Energiefluss mit Gerätebildern. Die Geräte sind Teil einer Bilddatei (1536 × 1024): fehlende werden
	 * ausgeschnitten, Leitungen und Werte liegen darüber. Alle Maße sind Bildpunkte dieser Datei.
	 */
	let { nodes, config, soc, onopen }: { nodes: FlowNode[]; config: Config; soc?: number; onopen: (n: FlowNode) => void } = $props();
	const LIMIT = $derived(limitOf(config));
	const id = $props.id();
	const tint = $derived((key: string) => ownColor(config, key) ?? (light ? PLACES[key].light : PLACES[key].color));
	const [W, H] = [491, 321];
	/** x/y: Ecke der Kachel. `path`: Leitung vom Wechselrichter zum Gerät. `ends`: Pfeil am Wechselrichter und am Gerät als x, y, Winkel */
	const PLACES: Record<string, { x: number; y: number; path: string; ends: [number, number, number][]; color: string; light: string }> = {
		solar: { x: 15, y: 21, path: 'M714 478H255V340', ends: [[714, 478, 0], [255, 340, -90]], color: '#ff9f1c', light: '#b85f00' },
		heatpump: { x: 521, y: 21, path: 'M780 435V340', ends: [[780, 435, 90], [780, 340, -90]], color: '#63d8ff', light: '#0f72b0' },
		battery: { x: 1027, y: 21, path: 'M846 478H1280V340', ends: [[846, 478, 180], [1280, 340, -90]], color: '#ffd60a', light: '#8a6700' },
		grid: { x: 15, y: 681, path: 'M714 548H255V681', ends: [[714, 548, 0], [255, 681, 90]], color: '#ff5d5f', light: '#c9292c' },
		home: { x: 521, y: 681, path: 'M780 582V681', ends: [[780, 582, -90], [780, 681, 90]], color: '#3ddc84', light: '#0f7a37' },
		wallbox: { x: 1027, y: 681, path: 'M846 548H1280V681', ends: [[846, 548, 180], [1280, 681, 90]], color: '#ff4fd8', light: '#b01e94' }
	};
	/** Bei „Klassisch“ sind Rahmen und Namen schon im Bild */
	const baked = $derived(config.view === 'classic');
	/** Kacheln mit Symbol und Name darüber */
	const titled = $derived(config.view === 'panels');
	const HEAD: Record<string, [icon: string, name: string]> = { solar: ['mdi:solar-power-variant', t('Solar')], heatpump: ['mdi:heat-pump-outline', t('Wärmepumpe')], battery: ['mdi:home-battery-outline', t('Akku')], grid: ['mdi:transmission-tower', t('Netz')], home: ['mdi:home-outline', t('Haus')], wallbox: ['mdi:ev-station', t('Wallbox')] };
	const light = $derived(theme.light && config.view !== 'classic');
	const file = $derived(baked ? 'classic' : 'devices');
	const shown = $derived(nodes.filter((n) => PLACES[n.key]));
	const missing = $derived(Object.keys(PLACES).filter((key) => !shown.some((n) => n.key === key)));
	const charge = $derived(soc === undefined ? undefined : Math.max(0, Math.min(100, soc)));
	const chargeColor = $derived(charge === undefined || charge > 50 ? '#4cff64' : charge > 20 ? '#ffd60a' : '#ff4d4f');
	const today = (meter?: 'solar' | 'home') => {
		const text = meter && dayText(config, meter);
		return text ? t('Heute {n}', { n: text }) : '';
	};

	/** Drei Zeilen je Gerät: was, wie viel, und was dazu gehört */
	function lines(n: FlowNode): [string, string, string] {
		const watts = n.watts === undefined ? '–' : power(Math.abs(n.watts));
		const name = baked || titled ? { solar: t('Leistung'), heatpump: t('Leistung'), home: t('Leistung'), wallbox: t('Leistung') }[n.key] ?? n.label : n.label;
		if (n.key === 'battery' && charge !== undefined) return [name, `${Math.round(charge)} %`, watts];
		if (n.key === 'grid') return [name, watts, dayText(config, 'gridIn') ? t('Bezug {n}', { n: dayText(config, 'gridIn') }) : ''];
		if (n.key === 'wallbox') return [name, watts, config.wallboxStatus ? stateText(ha.get(config.wallboxStatus)) : ''];
		return [name, watts, today(n.key === 'solar' || n.key === 'home' ? n.key : undefined)];
	}
</script>

<div class={['stage', { light, baked, titled }]}>
	{#if !baked}{#each shown as n (n.key)}<div class="tile" style:left="{PLACES[n.key].x / 15.36}%" style:top="{PLACES[n.key].y / 10.24}%" style:--c={tint(n.key)}>{#if titled}<span><i><Icon name={HEAD[n.key][0]} /></i>{HEAD[n.key][1]}</span>{/if}</div>{/each}{/if}
	<svg viewBox="0 0 1536 1024" aria-hidden="true">
		<defs>
			<mask id="{id}-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="1536" height="1024">
				<rect width="1536" height="1024" fill="#fff" />
				{#each missing as key (key)}<rect x={PLACES[key].x - 12} y={PLACES[key].y < 512 ? 0 : 666} width={W + 24} height={358} fill="#000" />{/each}
			</mask>
		</defs>
		<image href="energy/{file}.png" width="1536" height="1024" mask="url(#{id}-cut)" />
		{#if charge !== undefined && shown.some((n) => n.key === 'battery')}
			{#each { length: 10 }, i}{#if charge >= 100 - i * 10}<rect x={baked ? 1126 : 1122} y={166 + i * 12} width={baked ? 38 : 48} height="9" rx="2" fill={chargeColor} />{/if}{/each}
		{/if}
		{#each shown as n (n.key)}
			{const place = $derived(PLACES[n.key])}
			{const on = $derived(Math.abs(n.watts ?? 0) >= LIMIT)}
			{const [x, y, turn] = $derived(place.ends[n.inward ? 0 : 1])}
			<g style:color={tint(n.key)}>
				<path class={{ on, back: n.inward }} d={place.path} style:--t="{speed(n.watts ?? 0) / 2.4}s" />
				{#if on}<polygon points="-18,-9 0,0 -18,9" transform="translate({x} {y}) rotate({turn})" />{/if}
			</g>
		{/each}
	</svg>
	{#each shown as n (n.key)}
		{const place = $derived(PLACES[n.key])}
		{const [name, main, more] = $derived(lines(n))}
		<button style:left="{place.x / 15.36}%" style:top="{place.y / 10.24}%" style:--c={!light && !ownColor(config, n.key) && n.key === 'battery' && charge !== undefined ? chargeColor : tint(n.key)} onclick={() => onopen(n)}>
			<small>{name}</small><b>{main}</b>{#if more}<small class="more">{more}</small>{/if}
		</button>
	{/each}
	{#if config.inverter}<button class="inverter" aria-label={t('Wechselrichter')} onclick={() => app.details(config.inverter)}></button>{/if}
</div>

<style>
	.stage {
		position: relative;
		container-type: inline-size;
		width: min(100%, 1100px);
		aspect-ratio: 1536/1024;
		margin: 12px auto 14px;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 6;
		stroke-linejoin: round;
		stroke-dasharray: 16 13;
		opacity: 0.22;
	}
	.on {
		opacity: 1;
		filter: drop-shadow(0 0 5px currentColor);
		animation: flow var(--t) linear infinite;
	}
	.light .on {
		filter: none;
	}
	.back {
		animation-direction: reverse;
	}
	@keyframes flow {
		to {
			stroke-dashoffset: -58;
		}
	}
	polygon {
		fill: currentColor;
	}
	.tile,
	button {
		position: absolute;
		width: 31.97%;
		height: 31.35%;
		border-radius: clamp(8px, 2cqw, 20px);
	}
	image {
		clip-path: inset(0 round 22px);
	}
	.tile {
		background: linear-gradient(140deg, #ffffff1f, transparent 60%), var(--box);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
	}
	.tile span {
		display: flex;
		align-items: center;
		gap: 0.6em;
		padding: 5% 6%;
		font-size: clamp(9px, 1.75cqw, 17px);
		font-weight: 700;
	}
	.tile i {
		display: grid;
		place-items: center;
		width: 2.1em;
		height: 2.1em;
		border-radius: 50%;
		color: var(--c);
		background: color-mix(in srgb, var(--c) 18%, transparent);
		font-size: 1.05em;
	}
	button {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: flex-end;
		padding: 0 clamp(5px, 1.6cqw, 18px) 0 13%;
		text-align: right;
		line-height: 1.25;
		overflow: hidden;
		--dim: #dfe5f2;
	}
	/* Im Bild steht oben schon der Name */
	.baked button,
	.titled button {
		padding-top: 8%;
	}
	.light button {
		--dim: #465066;
	}
	b {
		font-size: clamp(12.5px, 3cqw, 30px);
		color: var(--c);
		white-space: nowrap;
	}
	small {
		font-size: clamp(9px, 1.7cqw, 16px);
		max-width: 100%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.inverter {
		left: 45.2%;
		top: 40.5%;
		width: 11.1%;
		height: 18.5%;
		padding: 0;
	}
	/* Auf dem Handy ist neben dem Gerät nur Platz für Name und Wert */
	@container (max-width: 430px) {
		.more {
			display: none;
		}
	}
</style>
