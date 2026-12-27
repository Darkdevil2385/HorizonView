<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { isOn } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { readRoom } from '../house/logic';
	import { frameOf, turned, type Floor } from './plan';
	import Stage from './Stage.svelte';
	import { FLAT, TILTED, windowOf } from './view';

	let { config }: { config: Config } = $props();
	const floors = $derived(((config.floors ?? []) as Floor[]).filter((f) => f.rooms.length || f.things.length || f.items?.length || f.image?.keep));
	let picked = $state<string>();
	const now = $derived(floors.find((f) => f.id === picked) ?? floors.find((f) => f.id === config.start) ?? floors[0]);
	const shown = $derived((config.all ? floors : now ? [now] : []).map((f) => turned(f, Number(config.turn) || 0)));
	/** Beim Wechsel des Stockwerks soll die Karte nicht springen */
	const ratio = $derived(config.all ? 0 : Math.max(0, ...floors.map((f) => {
		const b = windowOf(config.view === 'tilt' ? TILTED : FLAT, frameOf(turned(f, Number(config.turn) || 0)));
		return b.h / b.w;
	})));
	/** Brennt dort Licht? Dann hat der Reiter einen Punkt */
	const lit = (f: Floor) => [...f.things, ...(f.items ?? [])].some((x) => x.entity?.startsWith('light.') && isOn(ha.get(x.entity))) || f.rooms.some((r) => readRoom(r as unknown as Config, ha.areas, ha.registry, (id) => ha.get(id), () => '').on);
</script>

{#if config.title || (floors.length > 1 && !config.all)}
	<div class="between head">
		{#if config.title}<h3 class="cut">{config.title}</h3>{/if}
		{#if floors.length > 1 && !config.all}
			<div class="seg" role="group" aria-label={t('Stockwerk')}>{#each floors as f (f.id)}<button class={{ on: f.id === now?.id }} aria-pressed={f.id === now?.id} onclick={() => (picked = f.id)}><span class="cut">{f.name}</span>{#if lit(f)}<i title={t('Licht an')}></i>{/if}</button>{/each}</div>
		{/if}
	</div>
{/if}
{#if shown.length}
	<div class={['floors', { all: shown.length > 1 }]}>
		{#each shown as f (f.id)}
			<div class="one">{#if config.all && shown.length > 1}<small>{f.name}</small>{/if}<Stage floor={f} {config} {ratio} /></div>
		{/each}
	</div>
{:else}<div class="empty"><Icon name="mdi:floor-plan" />{t('Noch kein Grundriss. In den Einstellungen der Karte zeichnest du ihn.')}</div>{/if}

<style>
	.head {
		flex-wrap: wrap;
		margin-bottom: 9px;
	}
	.seg {
		flex: 1 1 150px;
		max-width: 420px;
	}
	.seg button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		min-width: 0;
	}
	i {
		flex: none;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--amber, #ffc766);
	}
	.on i {
		background: currentColor;
	}
	.floors {
		flex: 1;
		display: flex;
		gap: 14px;
		min-height: 0;
	}
	.all {
		flex-wrap: wrap;
	}
	.one {
		flex: 1 1 260px;
		display: flex;
		flex-direction: column;
		gap: 5px;
		min-width: 0;
	}
</style>
