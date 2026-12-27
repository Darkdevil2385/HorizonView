<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { dayName, startOfDay } from '$lib/ha/format';
	import { glow } from '$lib/frame';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { watchEvents, type CalEvent } from '../calendar/events';
	import { DEFAULT_TYPES, nextPickups } from './logic';

	let { config }: { config: Config } = $props();
	let events = $state.raw<CalEvent[]>();
	let failed = $state(false);
	const ids = $derived((config.calendars ?? []).filter(Boolean).join());
	const today = $derived(startOfDay(app.now).getTime());
	$effect(() => {
		const list = ids.split(',').filter(Boolean);
		if (list.length) return watchEvents(list, new Date(today), 120, (e) => ((events = e), (failed = false)), () => (failed = true));
	});
	const next = $derived(nextPickups(events ?? [], config.types?.length ? config.types : DEFAULT_TYPES, config.until || '10:00', app.now));
	const columns = $derived(Math.min(4, Math.max(1, Number(config.columns) || 1)));
	const WARN = ['#f87171', '#fb923c', '#fbbf24'];
	const halo = (days?: number) => glow(days !== undefined && days <= 2 ? config.effect : '', WARN[days ?? 0]);
	const text = (days: number | undefined, date?: Date) => (days === undefined ? (failed ? t('Nicht erreichbar') : events ? t('Kein Termin') : t('Lädt …')) : days < 2 ? dayName(date!, app.now) : days < 7 ? `${dayName(date!, app.now)}` : t('in {n} Tagen', { n: days }));
</script>

{#if !config.single}<div class="between head"><h3>{config.title || t('Abfall')}</h3><Icon name="mdi:trash-can-outline" size={18} /></div>{/if}
{#if !ids}
	<div class={['empty', { glass: config.single }]}><Icon name="mdi:calendar-plus" />{t('Wähle den Kalender deiner Müllabfuhr')}</div>
{:else}
	<div class={['bins', { tiles: columns > 1 || config.single, single: config.single }]} style:--n={columns}>
		{#each next as p (p.type.name)}
			{const h = $derived(halo(p.days))}
			<div class={['bin', h.class, { glass: config.single, soon: p.days !== undefined && p.days < 2 }]} style="--c:{p.type.color || 'var(--accent)'};{h.style}">
				<span class="round s"><Icon name={p.type.icon || 'mdi:trash-can-outline'} /></span>
				<span class="text"><span class="name">{p.type.name}</span><b>{text(p.days, p.date)}</b></span>
			</div>
		{/each}
	</div>
{/if}

<style>
	.head {
		margin-bottom: 6px;
	}
	.bins {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 2px;
	}
	.bin {
		display: flex;
		align-items: center;
		gap: 11px;
		min-width: 0;
		padding: 4px 0;
		font-size: 13px;
	}
	.bin:not(.glow) + .bin {
		border-top: 1px solid var(--line);
	}
	.bin.glow {
		padding: 5px 10px;
		margin: 3px 0;
		border-radius: 14px;
	}
	.text {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
		line-height: 1.2;
	}
	/* Mehrere nebeneinander: jede Tonne als Kachel, das Datum unter dem Namen */
	.tiles {
		flex: 1;
		gap: 8px;
		grid-auto-rows: 1fr;
	}
	.tiles .bin,
	.tiles .bin.glow {
		flex-wrap: wrap;
		gap: 5px 10px;
		margin: 0;
		padding: 9px 11px;
		border: 1px solid var(--line);
		border-radius: 15px;
		background: var(--box);
	}
	.bins.single {
		gap: var(--gap);
	}
	.single .bin,
	.single .bin.glow {
		padding: 12px var(--pad);
		border-radius: var(--round);
		background: var(--panel);
	}
	/* Zu schmal für beides: der Text rutscht unter das Symbol, statt mitten im Wort umzubrechen */
	.tiles .text {
		flex: 1 1 70px;
		display: grid;
		gap: 1px;
	}
	.tiles .name {
		font-weight: 650;
	}
	.round {
		background: color-mix(in srgb, var(--c) 24%, transparent);
	}
	b {
		font-size: 12px;
	}
	.soon .round {
		background: var(--c);
		color: #1c2330;
		animation: soon 2.4s ease-in-out infinite;
	}
	.soon b {
		color: var(--warn);
	}
	@keyframes soon {
		50% {
			box-shadow: 0 0 0 6px color-mix(in srgb, var(--c) 25%, transparent);
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .bins {
		flex: 1;
		align-content: stretch;
	}
	:global([data-fit~='1']) .head {
		margin-bottom: 4px;
	}
	:global([data-fit~='1']) .bins .bin,
	:global([data-fit~='1']) .bins .bin.glow {
		padding-block: 4px;
		margin-block: 0;
	}
	:global([data-fit~='1']) .tiles {
		gap: 6px;
	}
	:global([data-fit~='2']) .head {
		margin-bottom: 3px;
	}
	:global([data-fit~='3']) .head {
		display: none;
	}
	:global([data-fit~='2']) .bin {
		gap: 8px;
		font-size: 12px;
	}
	:global([data-fit~='2']) .tiles {
		gap: 4px;
	}
	:global([data-fit~='2']) .tiles .bin {
		flex-wrap: nowrap;
		padding-block: 2px;
	}
	:global([data-fit~='2']) .single {
		gap: 7px;
	}
	:global([data-fit~='3']) .bins {
		gap: 3px;
	}
	:global([data-fit~='3']) .bins .bin,
	:global([data-fit~='3']) .bins .bin.glow {
		padding-block: 1px;
	}
	:global([data-fit~='4']) .tiles .text {
		display: flex;
		justify-content: space-between;
	}
	:global([data-fit~='3']) .name {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* Schmal und flach: Name und Tag sind wichtiger als das Symbol */
	@container (max-width: 300px) {
		:global([data-fit~='3']) .tiles .round {
			display: none;
		}
	}
</style>
