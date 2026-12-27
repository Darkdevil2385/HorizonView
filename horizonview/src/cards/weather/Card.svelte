<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, number } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import Block from '$lib/outside/Block.svelte';
	import Dot from '$lib/outside/Dot.svelte';
	import { outside } from '$lib/outside/outside.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import FreeCard from './FreeCard.svelte';
	import { isFree, needsOutside } from './parts';
	import Sky from './Sky.svelte';
	import { phaseOf } from './sky';
	import { readValues, START } from './values';
	import { watchForecast, weatherIcon, weatherName, type Forecast } from './forecast.svelte';

	let { config }: { config: Config } = $props();
	const e = $derived(ha.get(config.entity));
	const a = $derived(e?.attributes ?? {});
	const kind = $derived<'daily' | 'hourly' | 'both' | 'none'>(config.forecast ?? 'daily');
	const values = $derived((config.values ?? START) as string[]);
	let daily = $state.raw<Forecast[]>([]);
	let hourly = $state.raw<Forecast[]>([]);
	/** Regen und Höchstwerte von heute stehen nur in der Vorhersage */
	const free = $derived(isFree(config));
	const needDaily = $derived(!free && (kind === 'daily' || kind === 'both' || Boolean(config.range) || (config.details !== false && values.some((v) => v === 'rain' || v === 'risk'))));
	const needHourly = $derived(!free && (kind === 'hourly' || kind === 'both'));
	$effect(() => (config.entity && needDaily ? watchForecast(config.entity, 'daily', (next) => (daily = next)) : undefined));
	$effect(() => (config.entity && needHourly ? watchForecast(config.entity, 'hourly', (next) => (hourly = next)) : undefined));
	/** Die frei gestaltete Karte fragt selbst */
	const far = $derived(!free && needsOutside(config));
	$effect(() => (far ? outside.watch() : undefined));
	const blocks = $derived((config.blocks ?? []) as ('warnings' | 'air' | 'pollen')[]);
	const lists = $derived(
		[
			...(needHourly ? [{ hours: true, list: hourly.slice(0, Number(config.hours) || (kind === 'hourly' && Number(config.days)) || 6) }] : []),
			...(kind === 'daily' || kind === 'both' ? [{ hours: false, list: daily.slice(0, Number(config.days) || 5) }] : [])
		].filter((l) => l.list.length)
	);
	const sun = $derived(ha.get('sun.sun'));
	const phase = $derived(phaseOf(sun, app.now, e?.state));
	const night = $derived(sun ? sun.state === 'below_horizon' : phase === 'night');
	const facts = $derived(config.details === false ? [] : readValues(values, a, daily[0], sun?.attributes ?? {}, night, outside.data));
	const dim = $derived(config.dim === undefined ? 10 : Number(config.dim));
	const deg = (n?: number | null) => (n === undefined || n === null ? '–' : `${number(n, 0)}°`);
</script>

{#if !e}
	<div class="empty"><Icon name="mdi:weather-cloudy-alert" />{config.entity ? t('Wetter nicht gefunden: {id}', { id: config.entity }) : t('Wähle einen Wetterdienst')}</div>
{:else}
	{#if config.sky}<Sky condition={e.state} {phase} live={config.sky === 'live'} {dim} />{/if}
	{#if free}<FreeCard {config} />{:else}
	<div class={['weather', { on: config.sky }]}>
		{#if config.title}<h3>{config.title}</h3>{/if}
		<div class="between">
			<button class="flex" onclick={() => app.more('weather', config)}>
				{#if config.symbol !== false}<img src={weatherIcon(e.state, night)} alt="" />{/if}
				<div>
					<div class="temp">{deg(a.temperature)}</div>
					{#if config.state !== false}<span class="dim">{t(weatherName(e.state))}</span>{/if}
					{#if config.range && daily[0]}<small class="extra">↑ {deg(daily[0].temperature)} ↓ {deg(daily[0].templow)}</small>{/if}
				</div>
			</button>
			{#if config.clock !== false || config.date}
				<div class="time">
					{#if config.clock !== false}<time>{clock(app.now)}</time>{/if}
					{#if config.date !== false}<span class="dim">{app.now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>{/if}
				</div>
			{/if}
		</div>
		{#if facts.length}
			<div class="facts">
				{#each facts as f (f.key)}<span class="dim flex" title={t(f.name)}><Icon name={f.icon} size={15} />{#if config.names}<span>{t(f.name)}</span>{/if}<b>{#if f.level !== undefined}<Dot level={f.level} />{/if}{typeof f.value === 'number' ? number(f.value, 0) : f.value}{f.unit}</b></span>{/each}
			</div>
		{/if}
		{#if outside.data}{#each blocks as kind (kind)}<button class="block" aria-label={t('Mehr zum Wetter')} onclick={() => app.more('weather', config)}><Block {kind} data={outside.data} /></button>{/each}{/if}
		{#each lists as l (l.hours)}
			<button class={['days', { second: l.hours && lists.length > 1 }]} aria-label={t('Ganze Vorhersage')} style:--n={l.list.length} onclick={() => app.more('weather', config)}>
				{#each l.list as f (f.datetime)}
					{const date = $derived(new Date(f.datetime))}
					<div>
						<small>{l.hours ? clock(date) : date.toLocaleDateString(locale(), { weekday: 'short' })}</small>
						<img src={weatherIcon(f.condition, l.hours && (date.getHours() < 6 || date.getHours() > 20))} alt={t(weatherName(f.condition))} />
						<b>{deg(f.temperature)}</b>
						{#if config.low !== false && f.templow !== undefined && f.templow !== null}<small>{deg(f.templow)}</small>{/if}
						{#if config.risk !== false && (f.precipitation_probability ?? 0) >= 20}<small class="rain">{f.precipitation_probability} %</small>{/if}
					</div>
				{/each}
			</button>
		{/each}
	</div>
	{/if}
{/if}

<style>
	.weather {
		display: grid;
		gap: 12px;
		height: 100%;
		align-content: space-between;
		/* Die Vorhersage lässt sich seitlich schieben und dürfte sonst in der Höhe schrumpfen */
		grid-auto-rows: max-content;
	}
	/* Auf dem Himmel: helle Schrift, egal ob das Dashboard hell oder dunkel ist */
	.weather.on {
		--fg: var(--own-text, #fff);
		--dim: color-mix(in srgb, var(--fg) 92%, transparent);
		--line: #ffffff3d;
		--cold: #d3e9ff;
		color: var(--fg);
		text-shadow: 0 1px 3px #0007;
	}
	.extra {
		display: block;
	}
	.between > button img {
		width: 62px;
		height: 62px;
		margin: -6px;
	}
	.temp {
		font-size: 32px;
		font-weight: 600;
		letter-spacing: -0.05em;
		line-height: 1.1;
	}
	.time {
		text-align: right;
		display: grid;
	}
	time {
		font-size: 32px;
		font-weight: 600;
		letter-spacing: -0.04em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 5px 14px;
	}
	.facts .flex {
		gap: 5px;
	}
	.facts b {
		font-weight: 550;
	}
	.block {
		width: 100%;
		text-align: left;
	}
	/* Gibt es nichts zu melden, bleibt auch keine Lücke */
	.block:not(:has(*)) {
		display: none;
	}
	.days {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(38px, 1fr));
		overflow-x: auto;
		scrollbar-width: none;
		border-top: 1px solid var(--line);
		padding-top: 10px;
	}
	.days > div {
		display: grid;
		justify-items: center;
		align-content: start;
	}
	.days img {
		width: 40px;
		height: 40px;
	}
	.rain {
		color: var(--cold);
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .weather {
		gap: 6px;
	}
	:global([data-fit~='1']) .temp,
	:global([data-fit~='1']) time {
		font-size: 26px;
	}
	:global([data-fit~='1']) .between > button img {
		width: 48px;
		height: 48px;
	}
	:global([data-fit~='1']) .days {
		padding-top: 5px;
	}
	:global([data-fit~='1']) .days img {
		width: 30px;
		height: 30px;
	}
	:global([data-fit~='1']) .rain {
		display: none;
	}
	:global([data-fit~='2']) .block:not(:has(:global(.warning))),
	:global([data-fit~='3']) .block,
	:global([data-fit~='2']) .second,
	:global([data-fit~='3']) .extra,
	:global([data-fit~='2']) .facts {
		display: none;
	}
	:global([data-fit~='2']) .temp,
	:global([data-fit~='2']) time {
		font-size: 21px;
	}
	:global([data-fit~='2']) .between > button img {
		width: 38px;
		height: 38px;
	}
	:global([data-fit~='2']) .days img {
		width: 24px;
		height: 24px;
	}
	:global([data-fit~='2']) .days {
		padding-top: 3px;
		line-height: 1.2;
	}
	:global([data-fit~='3']) .days {
		display: none;
	}
	:global([data-fit~='3']) .weather {
		align-content: center;
	}
	:global([data-fit~='4']) .time .dim,
	:global([data-fit~='4']) .between > button .dim {
		display: none;
	}
</style>
