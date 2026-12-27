<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { duration, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Map from '$lib/ui/Map.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { minutesLeft } from '../appliance/logic';
	import { chargingNow, climateNow, vehicleConfig } from './profiles';
	let { config }: { config: Config } = $props();

	const c = $derived(vehicleConfig(config, ha.ids()));
	let broken = $state('');
	const get = (key: string) => ha.get(c[key]);
	const lock = $derived(get('lock'));
	/** Als Sensor heißt „an“ bei einem Schloss offen */
	const locked = $derived(lock ? (lock.entity_id.startsWith('lock.') ? lock.state === 'locked' : lock.state === 'off' || lock.state === 'locked') : undefined);
	const soc = $derived(ha.num(c.soc));
	const fuel = $derived(ha.num(c.fuel));
	const open = $derived(((c.openings ?? []) as string[]).filter((id) => isOn(ha.get(id))));
	const charging = $derived(chargingNow(get('charging')?.state));
	const climate = $derived(climateNow(get('climate')?.state));
	const left = $derived(charging ? minutesLeft(get('chargeLeft'), app.now.getTime()) : undefined);
	const place = $derived(c.tracker ? stateText(ha.get(c.tracker)) : '');
	const target = $derived(ha.get(c.target));
	const temp = $derived(ha.get(c.climateTemp));
	const facts = $derived(
		[
			['mdi:map-marker-distance', 'Reichweite', ha.num(c.range), ha.get(c.range)?.attributes.unit_of_measurement ?? 'km'],
			['mdi:counter', 'Kilometerstand', ha.num(c.odometer), ha.get(c.odometer)?.attributes.unit_of_measurement ?? 'km'],
			['mdi:flash', 'Ladeleistung', charging ? ha.num(c.power) : undefined, ha.get(c.power)?.attributes.unit_of_measurement ?? 'kW'],
			['mdi:thermometer', 'Außen', ha.num(c.outside) ?? ha.get(c.outside)?.attributes.temperature, '°C']
		].filter((f) => f[2] !== undefined) as [string, string, number, string][]
	);
</script>

<div class="between">
	<div><h2>{c.name || t('Auto')}</h2><small>{place}{#if soc ?? fuel}<span class="mini">{place ? ' · ' : ''}{number((soc ?? fuel)!, 0)} %</span>{/if}</small></div>
	<div class="flex">{#if lock}
		<button class={['chip', { open: !locked }]} disabled={!lock.entity_id.startsWith('lock.')} onclick={() => sure(locked ? t('Auto wirklich entriegeln?') : t('Auto verriegeln?')) && app.toggle(lock.entity_id)}><Icon name={locked ? 'mdi:lock' : 'mdi:lock-open-variant'} size={16} />{locked ? t('Verriegelt') : t('Offen')}</button>
	{/if}
		<button class="round s" aria-label={t('Details')} onclick={() => app.more('vehicle', config)}><Icon name="mdi:dots-horizontal" /></button>
	</div>
</div>
{#if c.image && broken !== c.image}<img src={ha.url(c.image)} alt={c.name} onerror={() => (broken = c.image)} />{:else}<div class="car"><Icon name="mdi:car-side" size={110} /></div>{/if}
{#each [{ name: 'Akku', value: soc, icon: charging ? 'mdi:battery-charging' : 'mdi:battery' }, { name: 'Tank', value: fuel, icon: 'mdi:gas-station' }] as b (b.name)}
	{#if b.value !== undefined}
		<div class="between level"><span class="flex"><Icon name={b.icon} size={18} />{t(b.name)}{b.name === 'Akku' && charging ? ` · ${t('Lädt')}` : ''}</span><b>{number(b.value, 0)} %{b.name === 'Akku' && left ? ` · ${duration(left)}` : ''}</b></div>
		<div class="bar"><i style:width="{b.value}%" style:background={b.value < 20 ? 'var(--bad)' : undefined}></i></div>
	{/if}
{/each}
<div class="facts">
	{#each facts as [icon, name, value, unit] (name)}<div><Icon name={icon} size={18} /><b>{number(value, value >= 100 ? 0 : 1)} {unit}</b><small>{t(name)}</small></div>{/each}
	{#if get('plug')}<div><Icon name="mdi:ev-plug-type2" size={18} /><b>{isOn(get('plug')) ? t('Steckt') : t('Getrennt')}</b><small>{t('Ladekabel')}</small></div>{/if}
	{#if c.openings?.length}<div class={{ warn: open.length }}><Icon name={open.length ? 'mdi:car-door' : 'mdi:car-door-lock'} size={18} /><b>{open.length ? t('{n} offen', { n: open.length }) : t('Alles zu')}</b><small class="cut">{open.length ? open.map((id) => nameOf(ha.get(id), id)).join(', ') : t('Türen und Fenster')}</small></div>{/if}
</div>
{#if c.map && c.tracker}<div class="map"><Map ids={[c.tracker]} zoom={14} /></div>{/if}
{#if c.chargeStart || c.climateStart}
	<div class="actions">
		{#if c.chargeStart && c.chargeStop}<button class="btn" onclick={() => app.toggle(charging ? c.chargeStop : c.chargeStart)}><Icon name={charging ? 'mdi:stop' : 'mdi:ev-station'} />{charging ? t('Laden beenden') : t('Laden starten')}</button>{/if}
		{#if c.climateStart && c.climateStop}<button class="btn" onclick={() => app.toggle(climate ? c.climateStop : c.climateStart)}><Icon name="mdi:fan" />{climate ? t('Klima aus') : t('Klima an')}</button>{/if}
	</div>
{/if}
{#each [{ e: target, name: 'Laden bis', unit: '%' }, { e: temp, name: 'Klima auf', unit: '°C' }] as s (s.name)}
	{#if s.e}<div class="slide"><div class="between"><small>{t(s.name)}</small><small>{s.e.state} {s.unit}</small></div><Slider value={Number(s.e.state)} min={s.e.attributes.min ?? 0} max={s.e.attributes.max ?? 100} step={s.e.attributes.step ?? 1} label={t(s.name)} onset={(v) => app.call('number.set_value', { value: v }, { entity_id: s.e!.entity_id })} /></div>{/if}
{/each}

<style>
	img {
		display: block;
		width: 100%;
		max-height: 190px;
		object-fit: contain;
		margin: 14px 0;
	}
	.car {
		display: grid;
		place-items: center;
		padding: 6px;
		color: var(--dim);
	}
	.chip:disabled {
		opacity: 1;
	}
	.open {
		color: var(--warn);
	}
	.level {
		font-size: 13px;
		margin-top: 10px;
	}
	.bar {
		height: 9px;
		border-radius: 9px;
		background: var(--box);
		margin-top: 6px;
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 9px;
		background: var(--accent);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
		gap: 8px;
		margin-top: 16px;
	}
	.facts > div {
		display: grid;
		gap: 2px;
		padding: 11px 13px;
		border-radius: 15px;
		background: var(--box);
		min-width: 0;
	}
	.warn {
		color: var(--warn);
	}
	.map {
		position: relative;
		height: 190px;
		margin-top: 12px;
		border-radius: 15px;
		overflow: hidden;
		isolation: isolate;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 12px;
	}
	.slide {
		margin-top: 12px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) img {
		flex: 1 1 0;
		min-height: 110px;
		max-height: 260px;
	}
	:global([data-fit]) .map {
		flex: 1 1 0;
		height: auto;
		min-height: 110px;
	}
	:global([data-fit~='1']) img {
		min-height: 70px;
		margin: 7px 0;
	}
	:global([data-fit~='1']) .car {
		display: none;
	}
	:global([data-fit~='1']) .map,
	:global([data-fit~='1']) .slide {
		display: none;
	}
	:global([data-fit~='1']) .facts {
		margin-top: 8px;
		gap: 6px;
	}
	:global([data-fit~='1']) .facts > div {
		padding: 5px 10px;
		border-radius: 12px;
		grid-template-columns: auto 1fr;
		column-gap: 7px;
	}
	:global([data-fit~='1']) .facts small {
		display: none;
	}
	:global([data-fit~='1']) .actions {
		margin-top: 7px;
	}
	:global([data-fit~='1']) .level {
		margin-top: 5px;
	}
	:global([data-fit~='1']) .bar {
		height: 6px;
		margin-top: 3px;
	}
	:global([data-fit~='2']) .actions {
		display: none;
	}
	:global([data-fit~='2']) img {
		min-height: 48px;
		margin: 3px 0;
	}
	:global([data-fit~='3']) img,
	:global([data-fit~='3']) .facts {
		display: none;
	}
	:global([data-fit~='4']) .level,
	:global([data-fit~='4']) .bar {
		display: none;
	}
	:global([data-fit~='4']) .mini {
		display: inline;
	}
</style>
