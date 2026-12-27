<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, isGone, number, relative } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Block from '$lib/outside/Block.svelte';
	import Dot from '$lib/outside/Dot.svelte';
	import { outside } from '$lib/outside/outside.svelte';
	import type { Config } from '$lib/types';
	import { POLLEN } from '$lib/outside/outside';
	import Icon from '$lib/ui/Icon.svelte';
	import Tabs from '$lib/ui/Tabs.svelte';
	import { direction, readValues, VALUES } from './values';
	import { needsOutside } from './parts';
	import { watchForecast, weatherIcon, weatherName, type Forecast } from './forecast.svelte';

	let { config }: { config: Config } = $props();
	const id = $derived(String(config.entity ?? ''));
	const e = $derived(ha.get(id));
	const a = $derived(e?.attributes ?? {});
	const sun = $derived(ha.get('sun.sun'));
	const night = $derived(sun?.state === 'below_horizon');
	let daily = $state.raw<Forecast[]>([]);
	let hourly = $state.raw<Forecast[]>([]);
	let tab = $state('daily');
	const features = $derived(Number(a.supported_features ?? 3));
	$effect(() => (id && features & 1 ? watchForecast(id, 'daily', (l) => (daily = l)) : undefined));
	$effect(() => (id && features & 2 ? watchForecast(id, 'hourly', (l) => (hourly = l)) : undefined));
	const tabs = $derived([...(daily.length ? [['daily', t('Täglich')]] : []), ...(hourly.length ? [['hourly', t('Stündlich')]] : [])] as [string, string][]);
	const shown = $derived(tabs.some(([k]) => k === tab) ? tab : (tabs[0]?.[0] ?? ''));
	const list = $derived(shown === 'hourly' ? hourly.slice(0, 36) : daily);
	/** Gemeinsame Skala, damit die Balken der Tage vergleichbar sind */
	const low = $derived(Math.min(...daily.map((d) => d.templow ?? d.temperature ?? 0)));
	const high = $derived(Math.max(...daily.map((d) => d.temperature ?? 0)));
	const facts = $derived(readValues(VALUES.map((v) => v.key).filter((k) => !['sunrise', 'sunset', 'direction', 'warning', 'pollen', 'aqi', ...POLLEN.map(([key]) => key)].includes(k)), a, daily[0], {}, night, outside.data));
	/** Ohne Zutun fragt das Fenster nur, wenn die Karte es auch tut */
	let asked = $state(false);
	const far = $derived(asked || needsOutside(config));
	$effect(() => (far ? outside.watch() : undefined));
	const wind = $derived(direction(a.wind_bearing) ?? '');
	const deg = (n?: number | null) => (n === undefined || n === null ? '–' : `${number(n, 0)}°`);
</script>

{#if isGone(e)}<div class="empty"><Icon name="mdi:weather-cloudy-alert" />{t('Nicht erreichbar')}</div>
{:else}
	<div class="cols"><div class="stack">
	<section class="glass sheet">
		<div class="between">
			<div class="flex"><img class="now" src={weatherIcon(e!.state, night)} alt="" /><div><b class="temp">{deg(a.temperature)}</b><br /><span class="dim">{t(weatherName(e!.state))}</span></div></div>
			{#if daily[0]}<div class="range"><b>↑ {deg(daily[0].temperature)}</b><small>↓ {deg(daily[0].templow)}</small></div>{/if}
		</div>
		{#if sun?.attributes.next_rising && sun.attributes.next_setting}
			<div class="suns">
				<div class="flex"><Icon name="mdi:weather-sunset-up" size={24} /><span><b>{clock(new Date(sun.attributes.next_rising))}</b><small>{t('Aufgang')} {relative(new Date(sun.attributes.next_rising), app.now)}</small></span></div>
				<div class="flex"><Icon name="mdi:weather-sunset-down" size={24} /><span><b>{clock(new Date(sun.attributes.next_setting))}</b><small>{t('Untergang')} {relative(new Date(sun.attributes.next_setting), app.now)}</small></span></div>
			</div>
		{/if}
	</section>
	{#if facts.length}
		<section class="glass sheet facts">
			{#each facts as f (f.key)}<div class="flex"><Icon name={f.icon} size={20} /><span><b>{#if f.level !== undefined}<Dot level={f.level} />{/if}{typeof f.value === 'number' ? number(f.value, 0) : f.value}{f.key.startsWith('uv') ? '' : f.unit}{f.key === 'wind' && wind ? ` ${wind}` : ''}</b><small>{t(f.name)}</small></span></div>{/each}
		</section>
	{/if}
	{#if outside.data}
		<section class="glass sheet">
			{#if outside.data.germany !== false}<Block kind="warnings" data={outside.data} long explain />{/if}
			{#if outside.data.air}<Block kind="air" data={outside.data} />{/if}
			{#if outside.data.pollen}<b>{t('Pollen')}</b><Block kind="pollen" data={outside.data} days all />{/if}
			<small>{t('Daten:')} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>), Copernicus CAMS{#if outside.data.germany !== false}, <a href="https://www.dwd.de/" target="_blank" rel="noreferrer">{t('Deutscher Wetterdienst')}</a>{/if}. {t('Gerundet und in Stufen eingeteilt.')}</small>
		</section>
	{:else if outside.allowed}
		<section class="glass sheet">
			{#if far}<span class="dim">{outside.failed ? t('Die Wetterdienste antworten gerade nicht.') : t('Lädt …')}</span>
			{:else}
				<button class="btn" onclick={() => (asked = true)}><Icon name="mdi:flower-pollen-outline" size={18} />{t('Pollen, Luft und Warnungen holen')}</button>
				<small>{t('Fragt Open-Meteo und den Deutschen Wetterdienst. Dorthin geht dein Standort, auf wenige Kilometer gerundet.')}</small>
			{/if}
		</section>
	{/if}
	</div><div class="stack">
	{#if tabs.length}
		<section class="glass sheet">
			{#if tabs.length > 1}<Tabs {tabs} bind:value={tab} />{/if}
			<div>
				{#each list as f (f.datetime)}
					{const date = $derived(new Date(f.datetime))}
					<div class="line">
						<span class="when">{shown === 'hourly' ? clock(date) : dayName(date, app.now)}{#if shown === 'hourly' && date.getHours() === 0}<small>{dayName(date, app.now)}</small>{/if}</span>
						<img src={weatherIcon(f.condition, shown === 'hourly' && (date.getHours() < 6 || date.getHours() > 20))} alt={t(weatherName(f.condition))} title={t(weatherName(f.condition))} />
						<small class="rain">{(f.precipitation_probability ?? 0) >= 5 ? `${f.precipitation_probability} %` : ''}{f.precipitation ? ` ${number(f.precipitation)} mm` : ''}</small>
						{#if shown === 'daily' && f.templow !== undefined && f.templow !== null}
							<small class="deg">{deg(f.templow)}</small>
							<span class="span"><i style:left="{((f.templow - low) / (high - low || 1)) * 100}%" style:right="{((high - (f.temperature ?? high)) / (high - low || 1)) * 100}%"></i></span>
						{:else}<span class="grow"></span>{/if}
						<b class="deg">{deg(f.temperature)}</b>
					</div>
				{/each}
			</div>
		</section>
	{/if}
	</div></div>
{/if}

<style>
	.now {
		width: 76px;
		height: 76px;
		margin: -8px;
	}
	a {
		color: inherit;
		text-decoration: underline;
	}
	.temp {
		font-size: 34px;
		line-height: 1.1;
	}
	.range,
	.suns span,
	.facts span {
		display: grid;
	}
	.range {
		text-align: right;
	}
	.suns,
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
		gap: 14px 10px;
	}
	.line {
		padding: 3px 0;
		gap: 8px;
	}
	.line img {
		flex: none;
		width: 36px;
		height: 36px;
	}
	.when {
		width: 82px;
		display: grid;
	}
	.rain {
		width: 56px;
		color: var(--cold);
	}
	.deg {
		width: 30px;
		text-align: right;
	}
	.span {
		flex: 1;
		position: relative;
		height: 6px;
		border-radius: 6px;
		background: var(--box);
	}
	.span i {
		position: absolute;
		top: 0;
		bottom: 0;
		min-width: 6px;
		border-radius: 6px;
		background: linear-gradient(90deg, var(--cold), var(--amber));
	}
</style>
