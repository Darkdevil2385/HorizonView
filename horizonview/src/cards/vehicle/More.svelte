<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Row from '$lib/entity/Row.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { isOn, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Map from '$lib/ui/Map.svelte';
	import Tabs from '$lib/ui/Tabs.svelte';
	import { chargingNow, climateNow, vehicleConfig } from './profiles';

	let { config }: { config: Config } = $props();
	const c = $derived(vehicleConfig(config, ha.ids()));
	const charging = $derived(chargingNow(ha.get(c.charging)?.state));
	const climate = $derived(climateNow(ha.get(c.climate)?.state));
	/** Reiter mit ihren Werten. Leere erscheinen nicht. */
	const PAGES: Record<string, [name: string, rows: [key: string, label: string][]]> = {
		state: ['Status', [['lock', 'Schloss'], ['online', 'Auto erreichbar'], ['fuel', 'Tankfüllung'], ['range', 'Reichweite'], ['odometer', 'Kilometerstand'], ['outside', 'Außentemperatur']]],
		charge: ['Laden', [['charging', 'Ladezustand'], ['soc', 'Akkustand'], ['plug', 'Ladekabel'], ['power', 'Ladeleistung'], ['chargeLeft', 'Restladezeit'], ['maxCurrent', 'Höchster Ladestrom'], ['target', 'Laden bis'], ['chargeSpeed', 'Ladegeschwindigkeit wechseln']]],
		climate: ['Klima', [['climate', 'Klima-Zustand'], ['climateLeft', 'Restzeit'], ['climateTemp', 'Klima auf'], ['heatFront', 'Scheibenheizung vorne'], ['heatRear', 'Scheibenheizung hinten'], ['climateUnlock', 'Klima beim Entriegeln']]]
	};
	const rows = $derived(Object.fromEntries(Object.entries(PAGES).map(([key, [, list]]) => [key, list.filter(([k]) => ha.get(c[k]))])));
	const tabs = $derived(Object.entries(PAGES).filter(([key]) => rows[key].length || (key === 'state' && c.openings?.length)).map(([key, [name]]): [string, string] => [key, t(name)]));
	let picked = $state('state');
	const tab = $derived(tabs.some(([k]) => k === picked) ? picked : (tabs[0]?.[0] ?? ''));
</script>

{#if !tab}<div class="empty"><Icon name="mdi:car-off" />{t('Vom Auto kommen gerade keine Werte')}</div>
{:else}
	{#if tabs.length > 1}<Tabs {tabs} bind:value={() => tab, (v) => (picked = v)} />{/if}
	<div class="cols"><div class="stack">
	{#if tab === 'charge' && c.chargeStart && c.chargeStop}
		<button class="btn primary" onclick={() => app.toggle(charging ? c.chargeStop : c.chargeStart)}><Icon name={charging ? 'mdi:stop' : 'mdi:ev-station'} />{charging ? t('Laden beenden') : t('Laden starten')}</button>
	{:else if tab === 'climate' && c.climateStart && c.climateStop}
		<button class="btn primary" onclick={() => app.toggle(climate ? c.climateStop : c.climateStart)}><Icon name="mdi:fan" />{climate ? t('Klima aus') : t('Klima an')}</button>
	{/if}
	{#if rows[tab].length}<section class="glass sheet">{#each rows[tab] as [key, label] (key)}<Row id={c[key]} name={t(label)} />{/each}</section>{/if}
	</div><div class="stack">
	{#if tab === 'state'}
		{#if c.openings?.length}
			<section class="glass sheet"><span class="label">{t('Türen und Fenster')}</span>
				{#each c.openings as id (id)}{const open = $derived(isOn(ha.get(id)))}<div class="between"><span class="cut">{nameOf(ha.get(id), id).replace(c.name ?? '', '').trim()}</span><b class={{ open }}>{open ? t('Offen') : ha.get(id)?.state === 'off' ? t('Zu') : stateText(ha.get(id))}</b></div>{/each}
			</section>
		{/if}
		{#if c.tracker && ha.get(c.tracker)}<section class="glass map"><Map ids={[c.tracker]} zoom={15} /></section>{/if}
	{/if}
	</div></div>
{/if}

<style>
	.sheet {
		gap: 6px;
	}
	.open {
		color: var(--warn);
	}
	.map {
		position: relative;
		height: 260px;
		overflow: hidden;
		border-radius: 18px;
	}
</style>
