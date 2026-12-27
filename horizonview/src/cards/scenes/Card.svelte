<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { soft } from '$lib/ui/soft';
	import { inTimeRange } from '$lib/panel';
	import { latest } from './logic';
	import { tapAction } from '../buttons/logic';
	let { config }: { config: Config } = $props();
	const TONES = ['#e74b94', '#398ae6', '#7664ee', '#ef4754', '#f69929', '#0ab592'];
	const all = $derived((config.items ?? []) as Config[]);
	/** Einzelne Karten bleiben immer stehen, sonst wäre ihr Rahmen leer */
	const items = $derived(all.map((item, i) => ({ item, i })).filter(({ item }) => config.one || !item.from || !item.to || inTimeRange(app.now, item.from, item.to)));
	const current = $derived(config.mark ? latest(all.map((x) => ha.get(x.entity))) : undefined);
	let last = $state(-1);
	async function start(item: Config, i: number) {
		if (item.ask && !sure(t('{name} wirklich starten?', { name: item.name || nameOf(ha.get(item.entity), item.entity) }))) return;
		await app.run(tapAction(item), item.entity);
		last = i;
		setTimeout(() => (last = -1), 1600);
	}
</script>

{#if !config.one}<h3>{config.title || t('Szenen')}</h3>{/if}
<div class={['row', config.view, { one: config.one }]} style:--n={config.one ? undefined : Number(config.columns) || undefined}>
	{#each items as { item, i } (i)}
		{const picture = $derived(config.view === 'tiles' && ha.url(item.image))}
		{const now = $derived(current !== undefined && current === item.entity)}
		<button class={{ now, picture }} aria-current={now || undefined} style:--tone={item.color || TONES[i % 6]} style:background-image={picture ? `linear-gradient(#0a0e1a30, #0a0e1ab0), url("${CSS.escape(picture)}")` : undefined} onclick={() => start(item, i)}>
			<span class={['round', { done: last === i }]}><Icon name={last === i ? 'mdi:check' : item.icon || iconOf(ha.get(item.entity), item.entity)} /></span>
			<span class="cut">{soft(item.name || nameOf(ha.get(item.entity), item.entity))}</span>
		</button>
	{:else}<div class="dim">{all.length ? t('Gerade ist nichts dran') : t('Noch keine Szenen')}</div>{/each}
</div>

<style>
	.row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(66px, 1fr));
		gap: 12px 6px;
		margin-top: 12px;
	}
	.one {
		margin: auto 0;
	}
	button {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 7px;
		min-width: 0;
		font-size: 12px;
		font-weight: 600;
	}
	.cut {
		max-width: 100%;
	}
	/* Unter runden Knöpfen darf ein Name in die zweite Zeile */
	.row:not(.tiles, .list) .cut {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		white-space: normal;
		overflow-wrap: anywhere;
		text-align: center;
		line-height: 1.2;
	}
	.round {
		width: 44px;
		height: 44px;
		color: #fff;
		background: linear-gradient(140deg, #ffffff33, transparent), var(--tone);
		box-shadow: 0 4px 14px color-mix(in srgb, var(--tone) 32%, transparent);
	}
	button:hover .round {
		transform: scale(1.08);
	}
	.row[style*='--n'] {
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	/* Kacheln in der Farbe der Szene, auf Wunsch mit Foto */
	.tiles {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 118px), 1fr));
		gap: 10px;
	}
	.tiles button {
		align-content: space-between;
		justify-items: start;
		min-height: 88px;
		padding: 12px;
		border-radius: 18px;
		background: linear-gradient(140deg, #ffffff38, #0000001f), var(--tone);
		background-position: center;
		background-size: cover;
		color: #fff;
		font-size: 13.5px;
		text-shadow: 0 1px 4px #0007;
	}
	.tiles .round {
		width: 34px;
		height: 34px;
		background: #ffffff38;
		box-shadow: none;
	}
	.list {
		grid-template-columns: 1fr;
		gap: 6px;
	}
	.list button {
		grid-template-columns: auto minmax(0, 1fr);
		justify-items: start;
		align-items: center;
		gap: 12px;
		padding: 6px 10px 6px 6px;
		border-radius: 16px;
		font-size: 14px;
	}
	.list button:hover {
		background: var(--hover);
	}
	.list .round {
		width: 36px;
		height: 36px;
	}
	/* Zuletzt gestartet */
	.now .round {
		outline: 2px solid var(--tone);
		outline-offset: 3px;
	}
	.now .cut {
		font-weight: 800;
	}
	.tiles .now {
		outline: 3px solid var(--fg);
		outline-offset: 2px;
	}
	.tiles .now .round {
		outline: 0;
	}
	.done {
		outline: 2px solid var(--fg);
		outline-offset: 3px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .row {
		margin-block: auto;
	}
	:global([data-fit~='1']) .row {
		gap: 6px;
	}
	:global([data-fit~='1']) button {
		gap: 4px;
	}
	:global([data-fit~='1']) .round {
		width: 36px;
		height: 36px;
	}
	:global([data-fit~='1']) .tiles button {
		grid-template-columns: auto minmax(0, 1fr);
		align-content: center;
		align-items: center;
		gap: 9px;
		min-height: 44px;
		padding: 5px 9px;
	}
	:global([data-fit~='1']) .tiles .round {
		width: 28px;
		height: 28px;
	}
	:global([data-fit~='2']) .round {
		width: 30px;
		height: 30px;
	}
	:global([data-fit~='3']) h3 {
		display: none;
	}
	:global([data-fit~='3']) button {
		font-size: 11px;
		gap: 2px;
	}
	:global([data-fit~='1']) .list button {
		padding-block: 2px;
	}
	:global([data-fit~='2']) .list {
		gap: 1px;
	}
	:global([data-fit~='3']) :is(.tiles, .list) button {
		font-size: 12px;
		gap: 8px;
	}
	:global([data-fit~='3']) .tiles button {
		min-height: 32px;
		padding-block: 2px;
	}
	:global([data-fit~='3']) :is(.tiles, .list) .round {
		width: 24px;
		height: 24px;
	}
	:global([data-fit~='4']) .row:not(.tiles, .list) button .cut {
		display: none;
	}
</style>
