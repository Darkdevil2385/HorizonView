<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { here } from '../device';
	import { fromPrefs, takePrefs } from './prefs';

	/** Holt die Angaben aus dem Energie-Dashboard von Home Assistant */
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	let state = $state<'' | 'busy' | 'none' | 'done'>('');
	const LIVE = [['solar', 'Solar'], ['gridIn', 'Netz'], ['battery', 'Akku'], ['soc', 'Akkustand']] as const;
	const found = $derived(LIVE.filter(([key]) => config[key]).map(([key, name]) => `${t(name)}: ${nameOf(ha.get(config[key]), config[key])}`));
	/** Zähler ist da, aber kein Sensor für die Leistung gerade jetzt */
	const missing = $derived(([['solar', 'Solar'], ['gridIn', 'Netz'], ['batteryOut', 'Akku']] as const).filter(([meter]) => config.meters?.[meter]?.length && !config[meter === 'batteryOut' ? 'battery' : meter]).map(([, name]) => t(name)));
	async function load() {
		state = 'busy';
		const next = fromPrefs(await ha.loadEnergy(), here());
		if (next) change((c) => takePrefs(c, next));
		state = next ? 'done' : 'none';
	}
</script>

<section>
	<button class="btn" disabled={state === 'busy'} onclick={load}><Icon name="mdi:import" size={18} />{t('Aus dem Energie-Dashboard übernehmen')}</button>
	{#if state === 'none'}<small>{t('In Home Assistant ist noch kein Energie-Dashboard eingerichtet. Du findest es dort unter „Energie“. Oder wähle deine Sensoren hier selbst.')}</small>
	{:else if state === 'done'}
		<small role="status">{found.length ? t('Übernommen: {names}', { names: found.join(', ') }) : t('Übernommen')}</small>
		{#if missing.length}<small class="warn">{t('Es fehlt ein Sensor für die Leistung gerade jetzt: {names}. Bitte unten wählen.', { names: missing.join(', ') })}</small>{/if}
	{:else}<small>{t('Holt Solar, Netz, Akku, Geräte und Preise so, wie sie in Home Assistant stehen. Deine Ansicht und Farben bleiben.')}</small>{/if}
</section>

<style>
	section {
		display: grid;
		gap: 8px;
		justify-items: start;
	}
	.warn {
		color: var(--warn);
	}
</style>
