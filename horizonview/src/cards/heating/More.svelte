<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import Climate from '$lib/entity/Climate.svelte';
	import Controls from '$lib/entity/Controls.svelte';
	import DeviceRows from '$lib/entity/DeviceRows.svelte';
	import Row from '$lib/entity/Row.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone, isOn } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { ROLES } from './find';
	import { codeOf, DOING, doingOf, heatMode } from './logic';

	let { config }: { config: Config } = $props();
	const get = (id: string | undefined) => ha.get(id);
	const doing = $derived(doingOf(config, get));
	const code = $derived(codeOf(config, get));
	const ROWS = [['flow', 'Vorlauf'], ['back', 'Rücklauf'], ['water', 'Warmwasser'], ['outside', 'Außentemperatur'], ['pressure', 'Wasserdruck'], ['modulation', 'Leistung in Prozent'], ['burner', 'Brenner'], ['compressor', 'Verdichter der Wärmepumpe'], ['pump', 'Heizkreispumpe'], ['cop', 'Arbeitszahl'], ['today', 'Verbrauch heute']] as const;
	const rows = $derived(ROWS.filter(([key]) => !isGone(ha.get(config[key]))));
	const lines = $derived(([['flow', 'Vorlauf'], ['back', 'Rücklauf'], ['water', 'Warmwasser']] as const).filter(([key]) => ha.num(config[key]) !== undefined).map(([key, label]) => ({ id: String(config[key]), name: t(label) })));
	const all = $derived(Object.keys(ROLES).map((key) => config[key]).filter(Boolean) as string[]);
</script>

{#if !all.length}<div class="empty"><Icon name="mdi:water-boiler" />{t('Keine Heizung gewählt')}</div>
{:else}
	<div class="cols"><div class="stack">
		<section class="glass sheet">
			<div class="line"><span class={['round', { on: doing === 'heat' || doing === 'water' }]}><Icon name={DOING[doing][1]} /></span><b class={['grow', { bad: doing === 'fault' }]}>{t(DOING[doing][0])}</b></div>
			{#if code}<div class="flex bad"><Icon name="mdi:alert-outline" size={18} />{t('Meldung: {code}', { code })}</div>{/if}
			{#if config.mode && ha.get(config.mode)}<Row id={config.mode} name={t('Betriebsart')} word={(o) => t(heatMode(o))} />{/if}
			{#if config.boost && ha.get(config.boost)}<Row id={config.boost} name={t('Einmal Warmwasser')} send={(_, run) => (isOn(ha.get(config.boost)) || sure(t('Jetzt einmal Warmwasser machen?'))) && run()} />{/if}
		</section>
		{#if ha.get(config.heater)}<div class="stack"><span class="label">{t('Warmwasser')}</span><Controls id={config.heater} /></div>{/if}
		{#if ha.get(config.climate)}<section class="glass sheet"><span class="label">{t('Heizkreis')}</span><Climate id={config.climate} config={{ entity: config.climate }} /></section>{/if}
		{#if rows.length}<section class="glass sheet">{#each rows as [key, label] (key)}<Row id={config[key]} name={t(label)} />{/each}</section>{/if}
	</div><div class="stack">
		{#if lines.length}<section class="glass sheet"><span class="label">{t('Temperaturen')} · {t('Letzte 24 Stunden')}</span><Graph {lines} /></section>{/if}
		<DeviceRows ids={all} skip={all} word={(o) => t(heatMode(o))} />
	</div></div>
{/if}

<style>
	.bad {
		color: var(--bad);
	}
</style>
