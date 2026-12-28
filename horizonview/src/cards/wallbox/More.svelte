<script lang="ts">
	import { app } from '$lib/app.svelte';
	import DeviceRows from '$lib/entity/DeviceRows.svelte';
	import Row from '$lib/entity/Row.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { duration, isGone, power } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { ROLES } from './find';
	import { boxOf } from './box.svelte';
	import Cheap from './Cheap.svelte';
	import { modeName, PHASES } from './logic';

	let { config }: { config: Config } = $props();
	const box = boxOf(() => config);
	const options = $derived((ha.get(config.mode)?.attributes.options ?? []) as string[]);
	const ROWS = [['plug', 'Auto angesteckt'], ['session', 'Geladen seit dem Anstecken'], ['total', 'Gesamt geladen'], ['soc', 'Akku im Auto']] as const;
	const SET = [['mode', 'Lademodus'], ['limit', 'Stromstärke'], ['target', 'Laden bis']] as const;
	const rows = $derived(ROWS.filter(([key]) => !isGone(ha.get(config[key]))));
	const sets = $derived(SET.filter(([key]) => ha.get(config[key]) && ha.get(config[key])!.state !== 'unavailable'));
</script>

{#if !box.any}<div class="empty"><Icon name="mdi:ev-station" />{t('Keine Wallbox gewählt')}</div>
{:else}
	<div class="cols"><div class="stack">
		<section class="glass sheet">
			<div class="line"><span class={['round', { on: box.phase === 'charge' }]}><Icon name={PHASES[box.phase][1]} /></span><span class="grow"><b>{box.text}</b>{#if box.left}<small>{t('noch {time}', { time: duration(box.left) })}</small>{/if}</span>{#if box.watts !== undefined}<b>{power(box.watts)}</b>{/if}</div>
			{#if box.trouble}<div class="flex note"><Icon name="mdi:information-outline" size={18} />{box.trouble}</div>{/if}
			{#if box.action}<button class={['btn', { primary: box.action === 'start' }]} onclick={() => box.run(box.action!)}><Icon name={box.action === 'start' ? 'mdi:play' : 'mdi:stop'} />{box.action === 'start' ? t('Laden starten') : t('Laden beenden')}</button>{/if}
		</section>
		<Cheap {config} any={box.any} />
		{#if sets.length}<section class="glass sheet">{#each sets as [key, label] (key)}<Row id={config[key]} name={t(label)} word={key === 'mode' ? (o) => t(modeName(o, options)) : undefined} />{/each}</section>{/if}
	</div><div class="stack">
		{#if config.power}<section class="glass sheet"><span class="label">{t('Ladeleistung')} · {t('Letzte 24 Stunden')}</span><Graph lines={[{ id: config.power }]} /></section>{/if}
		{#if rows.length}<section class="glass sheet">{#each rows as [key, label] (key)}<Row id={config[key]} name={t(label)} />{/each}</section>{/if}
		<DeviceRows ids={[box.any]} skip={Object.keys(ROLES).map((key) => config[key])} />
	</div></div>
{/if}

<style>
	.line .grow > * {
		display: block;
	}
	.note {
		color: var(--warn);
	}
</style>
