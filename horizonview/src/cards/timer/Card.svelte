<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { timeText } from '$lib/shared/shared';
	import { shared } from '$lib/shared/shared.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { duration } from '$lib/ha/format';
	import { presetMs, presetsOf, type Row } from './rows';
	import { begin, extend, flip, rowsOf, stop } from './timers.svelte';
	let { config }: { config: Config } = $props();
	$effect(shared.watch);

	/** Timer aus Home Assistant zählen nach der Uhr des Geräts */
	let tick = $state(Date.now());
	const rows = $derived(rowsOf(config, tick));
	const counting = $derived(rows.some((r) => !r.own && r.state === 'run'));
	$effect(() => {
		if (!counting) return;
		tick = Date.now();
		const every = setInterval(() => (tick = Date.now()), 500);
		return () => clearInterval(every);
	});
	const presets = $derived(config.own === false ? [] : presetsOf(config));
	const plus = $derived(Number(config.plus) || 1);
	const tone = (r: Row) => r.color || config.color || 'var(--accent)';
	const share = (r: Row) => (r.state === 'idle' ? 1 : r.total ? Math.min(1, r.left / r.total) : 0);
	const LENGTH = 2 * Math.PI * 44;
	const doing = (r: Row) => (r.state === 'done' ? t('Fertig') : r.state === 'run' ? t('Pausieren') : t('Starten'));
	const wait = (ms: number) => (ms < 60_000 ? `${ms / 1000} s` : ms % 60_000 ? timeText(ms) : duration(ms / 60_000));
</script>

{#snippet keys(r: Row)}
	<span class="keys">
		{#if r.state !== 'idle'}
			<button class="round s" aria-label={t('{name} um {n} Minuten verlängern', { name: r.name, n: plus })} title={t('+{n} Min', { n: plus })} onclick={() => extend(r, plus)}><Icon name="mdi:plus" /></button>
			<button class="round s" aria-label={t('{name} beenden', { name: r.name })} title={t('Beenden')} onclick={() => stop(r)}><Icon name={r.state === 'done' ? 'mdi:check' : 'mdi:close'} /></button>
		{/if}
	</span>
{/snippet}

<div class="between head"><h3 class="cut">{config.title || t('Timer')}</h3>{#if config.own !== false && config.custom !== false}<button class="round s" aria-label={t('Neuer Timer')} title={t('Neuer Timer')} onclick={() => app.more('timer', config)}><Icon name="mdi:plus" /></button>{/if}</div>
{#if rows.length}
	<div class={['rows', config.view || 'rings', { one: rows.length === 1 }]}>
		{#each rows as r (r.id)}
			<div class={['row', r.state]} style:--tone={tone(r)}>
				{#if config.view}
					<button class="round" aria-label="{r.name}: {doing(r)}" onclick={() => flip(r)}><Icon name={r.state === 'done' ? r.icon : r.state === 'run' ? 'mdi:pause' : 'mdi:play'} /></button>
					<span class="grow name"><span class="cut">{r.name}</span>{#if config.view === 'bars'}<i class="bar"><i style:width="{share(r) * 100}%"></i></i>{/if}</span>
					<b class="time">{r.state === 'done' ? t('Fertig') : timeText(r.left)}</b>
				{:else}
					<button class="ring" aria-label="{r.name}, {timeText(r.left)}: {doing(r)}" onclick={() => flip(r)}>
						<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="var(--tone)" stroke-width="7" stroke-linecap="round" transform="rotate(-90 50 50)"><circle cx="50" cy="50" r="44" opacity=".2" />{#if share(r) > 0}<circle class="left" cx="50" cy="50" r="44" stroke-dasharray="{LENGTH * share(r)} {LENGTH + 9}" />{/if}</g></svg>
						<span class="mid"><span class="what"><Icon name={r.state === 'pause' ? 'mdi:pause' : r.state === 'idle' ? 'mdi:play' : r.icon} size={20} /></span><b class={['time', { long: r.left >= 3_600_000 }]}>{r.state === 'done' ? t('Fertig') : timeText(r.left)}</b></span>
					</button>
					<span class="cut name">{r.name}</span>
				{/if}
				{@render keys(r)}
			</div>
		{/each}
	</div>
{/if}
{#if presets.length}
	<div class="presets">
		{#each presets as p, i (i)}<button class="preset" style:--tone={p.color || config.color || 'var(--accent)'} aria-label={t('{name} starten, {time}', { name: p.name || t('Timer'), time: wait(presetMs(p)) })} onclick={() => begin(config, p)}><span class="what"><Icon name={p.icon || 'mdi:timer-outline'} size={20} /></span><span class="words"><b class="cut">{p.name || t('Timer')}</b><small>{wait(presetMs(p))}</small></span></button>{/each}
	</div>
{:else if !rows.length}
	<div class="empty"><Icon name="mdi:timer-outline" />{t('Kein Timer läuft')}</div>
{/if}

<style>
	.head {
		margin-bottom: 12px;
	}
	.rows {
		display: grid;
		gap: 8px;
		margin-bottom: 12px;
	}
	.rows:last-child {
		margin-bottom: 0;
	}
	.rings {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 118px), 1fr));
		gap: 14px 10px;
		flex: 1;
		align-content: center;
	}
	.rings .row {
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 6px;
		min-width: 0;
	}
	.ring {
		position: relative;
		width: min(100%, var(--ring, 118px));
		aspect-ratio: 1;
		border-radius: 50%;
		container-type: inline-size;
	}
	.one .ring {
		--ring: 168px;
	}
	.ring svg {
		display: block;
		width: 100%;
	}
	.left {
		transition: stroke-dasharray 0.5s linear;
	}
	.mid {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 1px;
	}
	.what {
		display: grid;
		color: var(--tone);
	}
	.time {
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.ring .time {
		font-size: 21cqw;
		line-height: 1.15;
	}
	.ring .time.long {
		font-size: 17cqw;
	}
	.name {
		max-width: 100%;
		font-size: 13px;
		font-weight: 650;
	}
	.keys {
		display: flex;
		flex: none;
		gap: 6px;
	}
	.list .row,
	.bars .row {
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 8px 10px;
		border-radius: 16px;
		background: var(--box);
	}
	.list .time,
	.bars .time {
		font-size: 17px;
	}
	.list .name,
	.bars .name {
		display: grid;
		gap: 6px;
	}
	.list .row > .round,
	.bars .row > .round {
		color: var(--tone);
	}
	.list,
	.bars {
		container-type: inline-size;
	}
	/* Schmal: Der Name bekommt eine eigene Zeile */
	@container (max-width: 270px) {
		.list .row,
		.bars .row {
			flex-wrap: wrap;
			gap: 6px;
		}
		.list .name,
		.bars .name {
			flex: 1 1 100%;
			order: -1;
		}
		.list .time,
		.bars .time {
			margin-right: auto;
		}
	}
	.bar {
		display: block;
		height: 6px;
		border-radius: 6px;
		overflow: hidden;
		background: color-mix(in srgb, var(--tone) 22%, transparent);
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--tone);
		transition: width 0.5s linear;
	}
	.pause .time,
	.idle .time {
		opacity: 0.65;
	}
	.done .time {
		color: var(--tone);
	}
	.done .ring {
		animation: call 1s ease-in-out infinite alternate;
	}
	@keyframes call {
		to {
			opacity: 0.45;
		}
	}
	:global(.low) .done .ring {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.done .ring {
			animation: none;
		}
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 118px), 1fr));
		gap: 8px;
	}
	.preset {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		min-height: 50px;
		padding: 7px 12px;
		border-radius: 16px;
		background: var(--box);
		transition: background 0.18s;
	}
	.preset:hover {
		background: var(--hover);
	}
	.words {
		display: grid;
		min-width: 0;
		font-size: 13px;
		line-height: 1.25;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .head {
		margin-bottom: 6px;
	}
	:global([data-fit~='1']) .rows {
		margin-bottom: 7px;
	}
	:global([data-fit~='1']) .ring {
		--ring: 100px;
	}
	:global([data-fit~='1']) .one .ring {
		--ring: 124px;
	}
	:global([data-fit~='1']) .preset {
		min-height: 40px;
		padding: 4px 10px;
	}
	:global([data-fit~='2']) .ring,
	:global([data-fit~='2']) .one .ring {
		--ring: 88px;
	}
	:global([data-fit~='2']) .rings .row {
		gap: 3px;
	}
	:global([data-fit~='2']) .words small {
		display: none;
	}
	:global([data-fit~='2']) .preset {
		min-height: 32px;
		gap: 6px;
	}
	:global([data-fit~='3']) .rows:not(:last-child) {
		margin-bottom: 0;
	}
	/* Läuft etwas, ist das wichtiger als die Schnellwahl */
	:global([data-fit~='3']) .rows + .presets {
		display: none;
	}
	:global([data-fit~='4']) .head {
		display: none;
	}
</style>
