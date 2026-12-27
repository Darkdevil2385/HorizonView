<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, isGone, number } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { weatherIcon } from '../weather/forecast.svelte';
	import { ahead, half, hourText, minuteText, partsOf, weekOf, wordsOf, ZONES } from './time';
	let { config }: { config: Config } = $props();

	/** Sekunden zählt die Karte selbst, sonst reicht die gemeinsame Uhr im Minutentakt */
	let second = $state.raw(new Date());
	const ticking = $derived(Boolean(config.seconds) && config.look !== 'words');
	$effect(() => {
		if (!ticking) return;
		let timer = 0;
		const tick = () => {
			second = new Date();
			timer = window.setTimeout(tick, 1005 - (Date.now() % 1000));
		};
		tick();
		return () => clearTimeout(timer);
	});
	const now = $derived(ticking ? second : app.now);
	const zone = $derived((config.zone || undefined) as string | undefined);
	const time = $derived(partsOf(now, zone));
	const digits = $derived([hourText(time.h, config.twelve), minuteText(time.m), ...(config.seconds ? [minuteText(time.s)] : [])]);
	const spoken = $derived(`${hourText(time.h, config.twelve)}:${minuteText(time.m)}${config.twelve ? ` ${half(time.h)}` : ''}`);
	const show = $derived((config.show ?? ['date']) as string[]);
	const weather = $derived(ha.get(app.dash?.weather) ?? ha.get(ha.ids().find((id) => id.startsWith('weather.'))));
	const sun = $derived(ha.get('sun.sun'));
	const alarm = $derived.by(() => {
		const e = ha.get(config.alarm);
		const at = e && !isGone(e) ? new Date(e.state.includes('T') || e.state.includes('-') ? e.state.replace(' ', 'T') : NaN) : undefined;
		return at && at.getTime() > app.now.getTime() ? at : undefined;
	});
	const zones = $derived(((config.zones ?? []) as Config[]).filter((z) => z.zone));
	const city = (z: Config) => z.name || t(ZONES.find(([id]) => id === z.zone)?.[1] ?? z.zone);
	const gap = (z: Config) => {
		const h = ahead(app.now, z.zone);
		return h ? `${h > 0 ? '+' : '−'}${number(Math.abs(h), 2)} h` : t('gleiche Zeit');
	};
	const marks = Array.from({ length: 60 }, (_, i) => i);
	const labels = $derived(config.numbers === 'all' ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : config.numbers === 'four' ? [12, 3, 6, 9] : []);
	const spot = (n: number, r: number) => [50 + Math.sin((n / 6) * Math.PI) * r, 50 - Math.cos((n / 6) * Math.PI) * r];
</script>

{#snippet face()}
	{#if config.look === 'analog'}
		<svg class="dial" viewBox="0 0 100 100" role="img" aria-label={spoken}>
			<circle cx="50" cy="50" r="48" class="plate" />
			{#each marks as i (i)}{#if i % 5 === 0 ? !labels.includes(i / 5 || 12) : config.seconds}<line x1="50" y1="5.5" x2="50" y2={i % 5 ? 7.5 : 11} class={{ hour: i % 5 === 0 }} transform="rotate({i * 6} 50 50)" />{/if}{/each}
			{#each labels as n (n)}{const [x, y] = $derived(spot(n, 38.5))}<text {x} {y}>{n}</text>{/each}
			<line x1="50" y1="54" x2="50" y2="27" class="h" transform="rotate({(time.h % 12) * 30 + time.m / 2} 50 50)" />
			<line x1="50" y1="56" x2="50" y2="14" class="m" transform="rotate({time.m * 6 + (config.seconds ? time.s / 10 : 0)} 50 50)" />
			{#if config.seconds}<line x1="50" y1="59" x2="50" y2="11" class="s" transform="rotate({time.s * 6} 50 50)" />{/if}
			<circle cx="50" cy="50" r="2.4" class="pin" />
		</svg>
	{:else if config.look === 'flip'}
		<div class="flip" role="img" aria-label={spoken}>{#each digits as d, i (i)}<span class="leaf">{#key d}<b>{d}</b>{/key}</span>{/each}{#if config.twelve}<small class="half">{half(time.h)}</small>{/if}</div>
	{:else if config.look === 'words'}<p class="words">{wordsOf(time)}</p>
	{:else}<time class="digital" aria-label={spoken}>{digits[0]}<i>:</i>{digits[1]}{#if config.seconds}<small>{digits[2]}</small>{/if}{#if config.twelve}<small class="half">{half(time.h)}</small>{/if}</time>{/if}
{/snippet}

<div class={['clock', config.align || 'center', config.size, config.weight]} style:--ink={config.color || undefined}>
	{#if config.title}<h3>{config.title}</h3>{/if}
	{#if config.tap?.type && config.tap.type !== 'none'}<button class="face" onclick={() => app.run(config.tap)}>{@render face()}</button>{:else}<div class="face">{@render face()}</div>{/if}
	{#if show.length}
		<div class="facts">
			{#each show as key (key)}
				{#if key === 'date'}<span class="date">{now.toLocaleDateString(locale(), { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' })}</span>
				{:else if key === 'week'}<span>{t('KW {n}', { n: weekOf(time.day) })}</span>
				{:else if key === 'weather' && weather}<button onclick={() => app.details(weather.entity_id)}><img src={weatherIcon(weather.state, sun?.state === 'below_horizon')} alt="" />{weather.attributes.temperature === undefined ? '–' : number(weather.attributes.temperature, 0)}°</button>
				{:else if key === 'sun' && sun}<span><Icon name="mdi:weather-sunset-up" size={17} />{clock(new Date(sun.attributes.next_rising))}</span><span><Icon name="mdi:weather-sunset-down" size={17} />{clock(new Date(sun.attributes.next_setting))}</span>
				{:else if key === 'alarm' && alarm}<span><Icon name="mdi:alarm" size={17} />{dayName(alarm, app.now)} {clock(alarm)}</span>{/if}
			{/each}
		</div>
	{/if}
	{#if zones.length}
		<div class="zones">
			{#each zones as z, i (i)}{const p = $derived(partsOf(app.now, z.zone))}
				<span><small class="cut">{city(z)}</small><b>{hourText(p.h, config.twelve)}:{minuteText(p.m)}{config.twelve ? ` ${half(p.h)}` : ''}</b><small>{gap(z)}</small></span>
			{/each}
		</div>
	{/if}
</div>

<style>
	.clock {
		--k: 1;
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 8px;
		min-width: 0;
		text-align: center;
		align-items: center;
	}
	.left {
		text-align: left;
		align-items: flex-start;
	}
	.right {
		text-align: right;
		align-items: flex-end;
	}
	.small {
		--k: 0.7;
	}
	.large {
		--k: 1.35;
	}
	.huge {
		--k: 1.8;
	}
	.face {
		max-width: 100%;
		color: var(--ink, inherit);
		text-align: inherit;
	}
	/* Breite Karten zeigen eine größere Uhr, sie passt aber immer hinein */
	.digital {
		display: block;
		font-size: min(calc(clamp(38px, 15cqi, 68px) * var(--k)), 29cqi);
		line-height: 1;
		font-weight: 650;
		letter-spacing: -0.03em;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.digital:has(small) {
		font-size: min(calc(clamp(34px, 14cqi, 64px) * var(--k)), 20cqi);
	}
	.digital i {
		font-style: normal;
		opacity: 0.55;
	}
	.digital small {
		margin-left: 0.25em;
		font-size: 0.42em;
		font-weight: 600;
		letter-spacing: 0;
		color: inherit;
		opacity: 0.7;
	}
	.thin :is(.digital, .words, b) {
		font-weight: 300;
	}
	.bold :is(.digital, .words, b) {
		font-weight: 800;
	}
	.words {
		font-size: min(calc(clamp(20px, 7.5cqi, 34px) * var(--k)), 13cqi);
		font-weight: 600;
		line-height: 1.2;
		text-wrap: balance;
	}
	.dial {
		display: block;
		width: min(calc(150px * var(--k)), 80cqi);
		aspect-ratio: 1;
	}
	.plate {
		fill: var(--box);
		stroke: var(--line);
	}
	line {
		stroke: currentColor;
		stroke-linecap: round;
		stroke-width: 0.7;
		opacity: 0.45;
	}
	line.hour {
		stroke-width: 1.6;
		opacity: 0.8;
	}
	text {
		fill: currentColor;
		font-size: 9px;
		font-weight: 650;
		text-anchor: middle;
		dominant-baseline: central;
	}
	line.h,
	line.m,
	line.s {
		opacity: 1;
		stroke-width: 4;
	}
	line.m {
		stroke-width: 2.6;
	}
	line.s {
		stroke: var(--accent);
		stroke-width: 1;
	}
	.pin {
		fill: var(--accent);
	}
	.flip {
		display: flex;
		align-items: center;
		gap: 0.12em;
		font-size: min(calc(clamp(36px, 15cqi, 66px) * var(--k)), 19cqi);
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.leaf {
		position: relative;
		display: grid;
		min-width: 1.45em;
		padding: 0.16em 0.12em;
		place-items: center;
		border-radius: 0.16em;
		background: linear-gradient(#2c3140 50%, #232734 50%);
		color: #fff;
		box-shadow: 0 0.06em 0.16em #0005;
		overflow: hidden;
		perspective: 4em;
	}
	.clock[style*='--ink'] .leaf {
		color: var(--ink);
	}
	.leaf::after {
		content: '';
		position: absolute;
		inset: calc(50% - 1px) 0 auto;
		height: 2px;
		background: #0009;
	}
	.leaf b {
		animation: drop 0.35s ease-out;
	}
	@keyframes drop {
		from {
			transform: rotateX(80deg);
			opacity: 0.2;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.leaf b {
			animation: none;
		}
	}
	:global(.low) .leaf b {
		animation: none;
	}
	.flip .half {
		font-size: 0.3em;
		color: inherit;
	}
	.facts,
	.zones {
		display: flex;
		flex-wrap: wrap;
		justify-content: inherit;
		gap: 4px 14px;
		color: var(--dim);
		font-size: 13.5px;
	}
	.center :is(.facts, .zones) {
		justify-content: center;
	}
	.right :is(.facts, .zones) {
		justify-content: flex-end;
	}
	.facts > * {
		display: flex;
		align-items: center;
		gap: 5px;
	}
	.facts img {
		width: 24px;
		height: 24px;
	}
	.date {
		color: var(--fg);
		font-weight: 600;
	}
	.zones {
		align-self: stretch;
		gap: 8px 18px;
		padding-top: 9px;
		border-top: 1px solid var(--line);
	}
	.zones span {
		display: grid;
		min-width: 0;
	}
	.zones b {
		color: var(--fg);
		font-size: 17px;
		font-variant-numeric: tabular-nums;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .clock {
		gap: 4px;
	}
	:global([data-fit~='1']) .dial {
		width: min(calc(110px * var(--k)), 80cqi);
	}
	:global([data-fit~='2']) .zones small:last-child {
		display: none;
	}
	:global([data-fit~='2']) .dial {
		width: min(calc(84px * var(--k)), 80cqi);
	}
	:global([data-fit~='2']) :is(.digital, .flip) {
		font-size: min(calc(34px * var(--k)), 18cqi);
	}
	:global([data-fit~='3']) .zones {
		display: none;
	}
	:global([data-fit~='4']) .facts {
		display: none;
	}
</style>
