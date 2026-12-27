<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Row from '$lib/entity/Row.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf, number, power } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Tabs from '$lib/ui/Tabs.svelte';
	import { untrack } from 'svelte';
	import { factsOf, origin, wear, type Group } from './facts';
	import { dayText, metersOf, watchMeters } from './bill.svelte';
	import { balance, colorOf, limitOf, selfShare, solarOf } from './logic';
	import Money from './Money.svelte';

	let { config, tab: first = 'home' }: { config: Config; tab?: string } = $props();
	const r = $derived(balance({ solar: solarOf(config, (id) => ha.watts(id)), battery: ha.watts(config.battery), gridIn: ha.watts(config.gridIn), gridOut: ha.watts(config.gridOut), home: ha.watts(config.home) }, config.batterySign === 'discharge'));
	watchMeters(() => config);
	const soc = $derived(ha.num(config.soc));
	const share = $derived(selfShare(r));
	const facts = $derived(factsOf(config, ha.registry).filter((f) => ha.get(f.entity) && ha.get(f.entity)!.state !== 'unavailable'));
	const of = $derived((group: Group) => facts.filter((f) => f.group === group));
	const wallbox = $derived(ha.watts(config.wallbox));
	const payable = $derived.by(() => {
		const m = metersOf(config);
		const counted = Boolean(config.meters?.gridIn?.length && (config.price || m.price));
		return Boolean(counted || m.cost || (m.gridIn && (m.home || m.price || config.price)));
	});
	const tabs = $derived(
		(
			[
				['all', 'Überblick', true],
				['solar', 'Solar', r.solar !== undefined],
				['grid', 'Netz', r.grid !== undefined],
				['battery', 'Akku', r.battery !== undefined || soc !== undefined],
				['home', 'Haus', r.home !== undefined],
				['wallbox', 'Wallbox', wallbox !== undefined || of('wallbox').length > 0],
				['cost', 'Kosten', of('cost').length > 0 || payable]
			] as [string, string, boolean][]
		)
			.filter((x) => x[2])
			.map(([key, name]): [string, string] => [key, t(name)])
	);
	let picked = $state(untrack(() => first));
	const tab = $derived(tabs.some(([k]) => k === picked) ? picked : 'all');

	const LIMIT = $derived(limitOf(config));
	const COLOR = $derived({ solar: colorOf(config, 'solar'), battery: colorOf(config, 'battery'), grid: colorOf(config, 'grid') });
	const NAME = { solar: 'Solar', battery: 'Akku', grid: 'Netz' } as const;
	const from = $derived(origin(r));
	const kwh = (name: string) => {
		const id = of('battery').find((f) => f.name === name)?.entity;
		const unit = ha.get(id)?.attributes.unit_of_measurement;
		const value = ha.num(id);
		return value === undefined ? undefined : unit === 'Wh' ? value / 1000 : unit === 'MWh' ? value * 1000 : value;
	};
	const cell = $derived(wear(kwh('Entladen gesamt'), kwh('Kapazität'), Number(config.capacity) || undefined));

	/** Große Zahl, Erklärung und Verlauf je Reiter */
	const head = $derived.by((): { watts?: number; text: string; ids: string[] } => {
		if (tab === 'solar') return { watts: r.solar, text: (r.solar ?? 0) > LIMIT ? t('Erzeugt gerade') : t('Gerade keine Sonne'), ids: [config.solar, ...(config.solarMore ?? [])] };
		if (tab === 'grid') return { watts: Math.abs(r.grid ?? 0), text: (r.grid ?? 0) < -LIMIT ? t('Einspeisung') : (r.grid ?? 0) > LIMIT ? t('Netzbezug') : t('Kein Austausch mit dem Netz'), ids: [config.gridIn, config.gridOut] };
		if (tab === 'battery') return { watts: r.battery === undefined ? undefined : Math.abs(r.battery), text: (r.battery ?? 0) > LIMIT ? t('Lädt') : (r.battery ?? 0) < -LIMIT ? t('Entlädt') : t('Ruht'), ids: [config.battery] };
		if (tab === 'wallbox') return { watts: wallbox, text: (wallbox ?? 0) > LIMIT ? t('Lädt') : t('Lädt gerade nicht'), ids: [config.wallbox] };
		return { watts: r.home, text: t('Verbrauch'), ids: [config.home] };
	});
	const lines = $derived(head.ids.filter((id) => id && ha.num(id) !== undefined).map((id) => ({ id, name: nameOf(ha.get(id), id), color: colorOf(config, tab === 'all' ? 'home' : tab) || undefined })));
	const buttons = $derived(tab === 'wallbox' ? of('wallbox').filter((f) => f.entity.startsWith('button.')) : []);
	const rows = $derived(tab === 'all' ? facts.filter((f) => /heute/i.test(f.name) && f.group !== 'cost') : of(tab as Group).filter((f) => !buttons.includes(f)));
	/** Tageswerte aus den Zählern des Energie-Dashboards */
	const counts = $derived(([['solar', 'solar', 'Erzeugung heute'], ['grid', 'gridIn', 'Bezug heute'], ['grid', 'gridOut', 'Einspeisung heute'], ['home', 'home', 'Verbrauch heute']] as const).filter(([group, , name]) => (tab === 'all' || tab === group) && !rows.some((f) => f.name === name)).map(([, meter, name]) => ({ name, text: dayText(config, meter) })).filter((x) => x.text));
	const wordOf = (o: string) => ({ Fast: t('Voll'), Full: t('Voll') })[o] ?? o;
</script>

<Tabs {tabs} bind:value={() => tab, (v) => (picked = v)} />
<div class="cols"><div class="stack">
{#if tab === 'cost' && payable}<section class="glass sheet"><Money {config} full /><small>{t('Gespart ist, was du nicht aus dem Netz bezogen hast, gerechnet mit dem Preis des Tages. Vergütung für Einspeisung stellst du in der Karte ein.')}</small></section>{/if}
{#if tab !== 'cost'}
	<section class="glass sheet">
		<div class="between"><div><b class="big">{power(head.watts)}</b><br /><small>{head.text}</small></div>
			{#if tab === 'battery' && soc !== undefined}<div class="right"><b class="big">{number(soc, 0)} %</b><br /><small>{t('Akkustand')}</small></div>
			{:else if share !== undefined && (tab === 'all' || tab === 'home')}<div class="right"><b class="big">{share} %</b><br /><small>{t('Eigener Strom')}</small></div>{/if}
		</div>
		{#if tab === 'battery' && soc !== undefined}<div class="bar"><i style:width="{soc}%" style:background={soc < 20 ? 'var(--bad)' : 'var(--good)'}></i></div>{/if}
		{#if from && (tab === 'all' || tab === 'home')}
			<div class="bar parts">{#each ['solar', 'battery', 'grid'] as const as key (key)}{#if from[key] > 0}<i style:flex={from[key]} style:background={COLOR[key]}></i>{/if}{/each}</div>
			{#each ['solar', 'battery', 'grid'] as const as key (key)}{#if from[key] >= 1}<div class="between"><span class="flex"><i class="dot" style:background={COLOR[key]}></i>{t(NAME[key])}</span><b>{power(from[key])} · {Math.round((from[key] / r.home!) * 100)} %</b></div>{/if}{/each}
		{/if}
	</section>
{/if}
{#if buttons.length}
	<section class="glass sheet"><span class="label">{t('Steuerung')}</span>
		<div class="buttons">{#each buttons as f (f.entity)}<button class="btn" onclick={() => app.toggle(f.entity)}>{t(f.name)}</button>{/each}</div>
	</section>
{/if}
{#if rows.length || counts.length || (tab === 'battery' && (cell.cycles || cell.health))}
	<section class="glass sheet rows">
		{#each counts as c (c.name)}<div class="line"><span class="grow">{t(c.name)}</span><b>{c.text}</b></div>{/each}
		{#each rows as f (f.entity)}<Row id={f.entity} name={t(f.name)} word={wordOf} />{/each}
		{#if tab === 'battery'}
			{#if cell.cycles}<div class="line"><span class="grow">{t('Volle Ladungen bisher')}</span><b>{number(cell.cycles, 0)}</b></div>{/if}
			{#if cell.health}<div class="line"><span class="grow">{t('Zustand')}</span><b>{cell.health} %</b></div>{/if}
		{/if}
	</section>
{/if}
</div><div class="stack">
{#if tab !== 'cost' && lines.length}<section class="glass sheet"><span class="label">{t('Letzte 24 Stunden')}</span><Graph {lines} height={130} /></section>{/if}
{#if tab === 'cost'}{#each rows.filter((f) => ha.num(f.entity) !== undefined).slice(0, 1) as f (f.entity)}<section class="glass sheet"><span class="label">{t(f.name)} · {t('Letzte 24 Stunden')}</span><Graph lines={[{ id: f.entity }]} height={130} /></section>{/each}{/if}
</div></div>

<style>
	.right {
		text-align: right;
	}
	.bar {
		height: 9px;
		border-radius: 9px;
		background: var(--box);
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
	}
	.parts {
		display: flex;
		gap: 2px;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}
	.rows {
		gap: 0;
	}
	.buttons {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
</style>
