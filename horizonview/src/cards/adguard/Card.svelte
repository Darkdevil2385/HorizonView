<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf, number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	let { config }: { config: Config } = $props();
	const on = $derived(ha.get(config.switch)?.state === 'on');
	const percent = $derived(ha.num(config.percent));
	const share = $derived(Math.min(100, Math.max(0, percent ?? 0)));
	const facts = $derived([['Abfragen', config.queries, '', 'mdi:dns-outline'], ['Blockiert', config.blocked, '', 'mdi:shield-off-outline'], ['Antwortzeit', config.speed, ' ms', 'mdi:speedometer']].map(([name, id, unit, icon]) => ({ name, id, value: ha.num(id), unit, icon })).filter((f) => f.value !== undefined && !(config.view === 'graph' && curves.some((c) => c.id === f.id))));
	/** Kurven: zwei vom Start weg, weitere nach Wunsch. Verschiedene Einheiten passen nicht auf eine Achse und bekommen je ein Diagramm. */
	const curves = $derived(
		[
			...(config.curveQueries !== false ? [{ id: config.queries, name: t('Abfragen'), color: config.colorQueries || 'var(--accent)' }] : []),
			...(config.curveBlocked !== false ? [{ id: config.blocked, name: t('Blockiert'), color: config.colorBlocked || '#e8833d' }] : []),
			...(config.curvePercent ? [{ id: config.percent, name: t('Anteil'), color: config.colorPercent || '#6a8dff' }] : []),
			...((config.curves ?? []) as Config[]).map((c, i) => ({ id: c.entity, name: c.name || nameOf(ha.get(c.entity), c.entity), color: c.color || ['#e874b4', '#a58bff', '#d9a514', '#5fae7c'][i % 4] }))
		].filter((c, i, all) => c.id && ha.get(c.id) && all.findIndex((x) => x.id === c.id) === i)
	);
	const unitOf = (id: string) => String(ha.get(id)?.attributes.unit_of_measurement ?? '');
	/** Jede Kurve für sich zeigt ihre echte Form, gemeinsam den Größenvergleich */
	const split = $derived(config.scale !== 'shared');
	const charts = $derived(split ? (curves.length ? [curves] : []) : [...new Set(curves.map((c) => unitOf(c.id)))].map((unit) => curves.filter((c) => unitOf(c.id) === unit)));
	const RING = 2 * Math.PI * 42;
</script>

{#snippet big()}<span class="big">{number(percent!, 0)} %</span><small>{t('blockiert')}</small>{/snippet}
{#snippet values()}
	{#if config.values !== false && facts.length}<div class="facts">
		{#each facts as f (f.name)}<button onclick={() => app.details(f.id)}><b>{number(f.value!, 0)}{f.unit}</b><small>{t(f.name)}</small></button>{/each}
	</div>{/if}
{/snippet}

<div class="between">
	<button class="flex" onclick={() => app.more('adguard', config)}><span class={['round s', { on }]}><Icon name={on ? 'mdi:shield-check' : 'mdi:shield-off-outline'} /></span><div><h3>{config.title || 'AdGuard'}</h3><small><span class={{ status: percent !== undefined }}>{on ? t('Schutz aktiv') : t('Schutz aus')}</span>{#if percent !== undefined}<b class="mini">{number(percent, 0)} % {t('blockiert')}</b>{/if}</small></div></button>
	{#if config.switch}<Switch {on} label={config.title ? t('Schutz') : t('AdGuard-Schutz')} onchange={() => app.toggle(config.switch)} />{/if}
</div>
{#if config.view === 'ring' && percent !== undefined}
	<div class="round-view">
		<button class="ring" aria-label={t('Anteil blockiert')} onclick={() => app.details(config.percent)}>
			<svg viewBox="0 0 100 100" fill="none" stroke-width="9" stroke-linecap="round"><circle cx="50" cy="50" r="42" stroke="var(--box)" />{#if share}<circle cx="50" cy="50" r="42" stroke="var(--accent)" stroke-dasharray="{(RING * share) / 100} 999" transform="rotate(-90 50 50)" />{/if}</svg>
			<span>{@render big()}</span>
		</button>
		{@render values()}
	</div>
{:else if config.view === 'tiles'}
	<div class="tiles">
		{#if percent !== undefined}<button class="tile first" onclick={() => app.details(config.percent)}><Icon name="mdi:shield-half-full" size={18} /><b>{number(percent, 0)} %</b><small>{t('blockiert')}</small></button>{/if}
		{#each config.values === false ? [] : facts as f (f.name)}<button class="tile" onclick={() => app.details(f.id)}><Icon name={f.icon} size={18} /><b>{number(f.value!, 0)}{f.unit}</b><small>{t(f.name)}</small></button>{/each}
	</div>
{:else if config.view === 'graph'}
	<div class={['body', { left: config.side === 'left' }]}>
		<div class="charts">
			{#each charts as lines (lines[0].id)}<div class="curve"><Graph {lines} hours={Number(config.hours) || 24} height={split ? Math.max(84, 36 * lines.length) : 84} axis={false} legend={false} {split} grow /></div>
			{:else}<div class="empty">{t('Schalte in den Einstellungen eine Kurve ein')}</div>{/each}
		</div>
		<div class="side">
			{#if percent !== undefined && config.share !== false}<button class="share" onclick={() => app.details(config.percent)}>{@render big()}</button>{/if}
			{#each curves as c (c.id)}<button class="entry" onclick={() => app.details(c.id)}><i style:background={c.color}></i><span>{c.name}</span><b>{number(ha.num(c.id) ?? 0, 0)}{['%', 'ms'].includes(unitOf(c.id)) ? ` ${unitOf(c.id)}` : ''}</b></button>{/each}
			{#each config.values === false ? [] : facts as f (f.name)}<button class="entry extra" onclick={() => app.details(f.id)}><i></i><span>{t(f.name)}</span><b>{number(f.value!, 0)}{f.unit}</b></button>{/each}
		</div>
	</div>
{:else}
	{#if percent !== undefined && config.share !== false}<div class="share">{@render big()}</div>{/if}
	{#if percent !== undefined}<div class="bar"><i style:width="{share}%"></i></div>{/if}
	{@render values()}
{/if}
{#if config.link !== false}<button class="more dim" onclick={() => app.more('adguard', config)}>{t('Filter und Dienste')}<Icon name="mdi:chevron-right" /></button>{/if}

<style>
	.share {
		display: flex;
		align-items: baseline;
		gap: 7px;
		margin-top: 12px;
	}
	.big {
		white-space: nowrap;
	}
	.bar {
		height: 6px;
		border-radius: 6px;
		background: var(--box);
		margin: 8px 0 12px;
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 6px;
		background: var(--accent);
	}
	/* Verlauf: Werte untereinander, die Kurve daneben auf gleicher Höhe */
	.body {
		display: flex;
		flex: 1 0 auto;
		gap: 16px;
		margin-top: 10px;
	}
	.body.left {
		flex-direction: row-reverse;
	}
	.charts {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 6px;
		flex: 1;
		min-width: 0;
	}
	.curve {
		display: flex;
		flex-direction: column;
		flex: 1 0 auto;
	}
	:global([data-card]:not([data-fit] *)) .curve {
		flex: none;
	}
	.side {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 4px;
		flex: 0 1 auto;
		max-width: 60%;
		min-width: 0;
		font-size: 12px;
	}
	.side .share {
		margin-top: 0;
	}
	.entry {
		display: flex;
		align-items: center;
		gap: 7px;
		min-width: 0;
	}
	.entry span {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.entry b {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.entry i {
		flex: none;
		width: 9px;
		height: 9px;
		border-radius: 3px;
	}
	.facts {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.facts button {
		display: grid;
		min-width: 0;
	}
	.round-view {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px 24px;
		margin-top: 12px;
	}
	.round-view .facts {
		flex: 0 1 auto;
		flex-direction: column;
	}
	.ring {
		--size: 132px;
		position: relative;
		flex: none;
		width: var(--size);
		height: var(--size);
	}
	.ring svg {
		display: block;
		width: 100%;
	}
	.ring > span {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		text-align: center;
	}
	.tiles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 12px;
	}
	.tile {
		display: grid;
		justify-items: start;
		gap: 2px;
		min-width: 0;
		padding: 10px 12px;
		border-radius: 14px;
		background: var(--box);
	}
	.tile b {
		font-size: 17px;
	}
	.first {
		background: color-mix(in srgb, var(--accent) 24%, transparent);
	}
	.more {
		display: flex;
		align-items: center;
		gap: 4px;
		margin-top: 9px;
	}
	.mini {
		display: none;
	}

	/* Schmal: Der Anteil bleibt, die Zahlen darunter stehen im Fenster */
	@container (max-width: 230px) {
		.facts,
		.more {
			display: none;
		}
		.body,
		.body.left {
			flex-direction: column-reverse;
			gap: 6px;
		}
		.side {
			max-width: none;
		}
		.tiles {
			grid-template-columns: 1fr;
		}
		.tile:not(.first) {
			display: none;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts. Der Anteil steht in jeder. */
	:global([data-fit~='1']) .more {
		display: none;
	}
	:global([data-fit~='1']) .share {
		margin-top: 7px;
	}
	:global([data-fit~='1']) .bar {
		margin: 5px 0 7px;
	}
	:global([data-fit~='1']) .round-view,
	:global([data-fit~='1']) .tiles {
		margin-top: 8px;
	}
	:global([data-fit~='1']) .ring {
		--size: 112px;
	}
	:global([data-fit~='1']) .tile {
		padding: 6px 10px;
	}
	:global([data-fit~='1']) .tile :global(svg) {
		display: none;
	}
	:global([data-fit~='2']) .facts,
	:global([data-fit~='2']) .tile:not(.first) {
		display: none;
	}
	:global([data-fit~='2']) .tiles {
		grid-template-columns: 1fr;
	}
	:global([data-fit~='2']) .extra {
		display: none;
	}
	:global([data-fit~='1']) .body {
		margin-top: 6px;
	}
	:global([data-fit~='2']) .side {
		gap: 1px;
	}
	:global([data-fit~='3']) .body {
		margin-top: 2px;
	}
	/* Neben den Werten kostet die Kurve keine Höhe und bleibt deshalb länger stehen */
	:global([data-fit~='3']) .curve :global(.grow) {
		display: flex;
	}
	:global([data-fit~='3']) .curve :global(.plot) {
		min-height: 10px;
	}
	:global([data-fit~='2']) .bar {
		margin-bottom: 0;
	}
	:global([data-fit~='2']) .ring {
		--size: 92px;
	}
	:global([data-fit~='4']) .body {
		display: none;
	}
	:global([data-fit~='3']) .share {
		margin-top: 3px;
	}
	:global([data-fit~='3']) .big {
		font-size: 20px;
	}
	:global([data-fit~='3']) .ring {
		--size: 56px;
	}
	:global([data-fit~='3']) .ring small {
		display: none;
	}
	:global([data-fit~='3']) .ring .big {
		font-size: 14px;
	}
	:global([data-fit~='3']) .first {
		display: flex;
		align-items: baseline;
		gap: 6px;
	}
	:global([data-fit~='4']) .share,
	:global([data-fit~='4']) .bar,
	:global([data-fit~='4']) .round-view,
	:global([data-fit~='4']) .tiles,
	:global([data-fit~='4']) .status {
		display: none;
	}
	:global([data-fit~='4']) .mini {
		display: inline;
	}
</style>
