<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { cardsOf } from '$lib/layout/free';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { findAll, findHouse, itemsOf } from './consumers.svelte';

	/** Sucht Geräte mit Strommessung und holt die Angaben fürs ganze Haus */
	let { config, change }: { config: Config; change: (fn: (config: Config) => void, key?: string) => void } = $props();
	let note = $state('');
	const source = $derived(app.dash?.views.flatMap(cardsOf).some((c) => c.type === 'energy') ? t('Aus der Karte „Energiefluss“ übernehmen') : t('Aus dem Energie-Dashboard übernehmen'));
	function search() {
		const known = new Set(itemsOf(config).flatMap((c) => [c.entity, c.power, ...(c.more ?? [])]));
		const { devices } = findAll();
		const fresh = devices.filter((d) => !known.has(d.entity));
		if (fresh.length) change((c) => (c.devices = [...itemsOf(c), ...fresh]));
		note = fresh.length ? t('Neu gefunden: {n}', { n: fresh.length }) : devices.length ? t('Alle gefundenen Geräte sind schon da') : t('Kein Gerät mit Strommessung gefunden. Steckdosen mit Messung melden Watt oder kWh.');
	}
	async function house() {
		await ha.loadEnergy();
		const next = findHouse();
		change((c) => Object.assign(c, next));
		note = Object.keys(next).length ? t('Übernommen') : t('Nichts gefunden. Wähle die Sensoren unter „Weitere Einstellungen“ selbst.');
	}
</script>

<section>
	<div class="flex"><button class="btn" onclick={search}><Icon name="mdi:magnify" size={18} />{t('Geräte suchen')}</button><button class="btn" onclick={house}><Icon name="mdi:import" size={18} />{source}</button></div>
	{#if note}<small role="status">{note}</small>{/if}
</section>

<style>
	section,
	.flex {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	small {
		width: 100%;
	}
</style>
