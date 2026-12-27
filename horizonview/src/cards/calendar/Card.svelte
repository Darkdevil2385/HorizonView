<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { clock, dayName, nameOf, startOfDay } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import { cardWidth } from '$lib/layout/width';
	import Icon from '$lib/ui/Icon.svelte';
	import { calendarsOf, iso, monthDays, onDay, ownerOf, watchEvents, weekPlan, weekStart, type CalEvent } from './events';

	let { config }: { config: Config } = $props();
	const calendars = $derived(calendarsOf(config));
	const colors = $derived(new Map(calendars.map((c) => [c.entity, c.color])));
	const colorOf = (e: CalEvent) => colors.get(ownerOf(e, calendars, (id) => nameOf(ha.get(id), id)));
	const month = $derived(config.view === 'month');
	const week = $derived(config.view === 'week');
	let width = $state(0);
	/** Ganz schmal stehen die Tage untereinander */
	const narrow = $derived(width > 0 && width < 430);
	const plan = $derived(weekPlan(config.week, width, narrow));
	const count = $derived(plan.count);
	const span = $derived(config.view === 'today' ? 3 : Number(config.days) || 7);

	let offset = $state(0);
	let picked = $state<Date>();
	let events = $state.raw<CalEvent[]>();
	let failed = $state(false);
	const today = $derived(startOfDay(app.now).getTime());
	const shownMonth = $derived(new Date(new Date(today).getFullYear(), new Date(today).getMonth() + offset, 1));
	const grid = $derived(monthDays(shownMonth.getFullYear(), shownMonth.getMonth()));
	/** Erster gezeigter Tag: Montag, oder heute und dann immer gleich viele Tage weiter */
	const monday = $derived(plan.rolling ? startOfDay(today, offset * count) : weekStart(today, count, offset));
	const weekDays = $derived(Array.from({ length: count }, (_, i) => startOfDay(monday, i)));
	const ids = $derived(calendars.map((c) => c.entity).join());

	$effect(() => {
		const list = ids.split(',').filter(Boolean);
		if (!list.length) return;
		void app.calendarChanged;
		const from = month ? grid[0] : week ? monday : new Date(today);
		return watchEvents(list, from, month ? grid.length : week ? 7 : span, (e) => ((events = e), (failed = false)), () => (failed = true));
	});
	const days = $derived(month ? [picked ?? new Date(today)] : Array.from({ length: span }, (_, i) => startOfDay(today, i)));
	const groups = $derived(
		days
			.map((day) => ({ day, list: (events ?? []).filter((e) => onDay(e, day) && (month || e.allDay || e.end > app.now)) }))
			.filter((g, i) => g.list.length || (i === 0 && config.view === 'today') || month)
	);
	const when = (e: CalEvent, day: Date) =>
		e.allDay ? t('Ganztägig') : e.start < day ? t('bis {time}', { time: clock(e.end) }) : `${clock(e.start)} – ${clock(e.end)}`;
</script>

<div class="between head">
	{#if month || week}
		<h3 class="cut">{month ? shownMonth.toLocaleDateString(locale(), { month: 'long', year: 'numeric' }) : `${monday.toLocaleDateString(locale(), { day: 'numeric', month: monday.getMonth() === weekDays.at(-1)!.getMonth() ? undefined : 'short' })} – ${weekDays.at(-1)!.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}`}</h3>
		<div class="flex">
			{#if week && calendars.length && width > 270}<button class="round s" aria-label={t('Neuer Termin')} onclick={() => app.more('calendar', config, iso(offset ? monday : app.now))}><Icon name="mdi:calendar-plus" /></button>{/if}
			{#if offset}<button class="chip" onclick={() => ((offset = 0), (picked = undefined))}>{t('Heute')}</button>{/if}
			<button class="round s" aria-label={month ? t('Voriger Monat') : plan.rolling ? t('Zurück') : t('Vorige Woche')} onclick={() => (offset -= 1)}><Icon name="mdi:chevron-left" /></button>
			<button class="round s" aria-label={month ? t('Nächster Monat') : plan.rolling ? t('Weiter') : t('Nächste Woche')} onclick={() => (offset += 1)}><Icon name="mdi:chevron-right" /></button>
		</div>
	{:else}<h3>{config.title || t('Termine')}</h3>{#if calendars.length}<button class="round s" aria-label={t('Neuer Termin')} onclick={() => app.more('calendar', config, iso(app.now))}><Icon name="mdi:calendar-plus" /></button>{/if}{/if}
</div>
{#if !calendars.length}
	<div class="empty"><Icon name="mdi:calendar-plus" />{t('Wähle einen Kalender')}</div>
{:else if failed && !events}
	<div class="empty"><Icon name="mdi:calendar-alert" />{t('Kalender nicht erreichbar')}</div>
{:else}
	{#if month}
		<div class="month" style:--weeks={grid.length / 7}>
			{#each grid.slice(0, 7) as d (d.getTime())}<span class="dim name">{d.toLocaleDateString(locale(), { weekday: 'short' })}</span>{/each}
			{#each grid as d (d.getTime())}
				{const list = $derived((events ?? []).filter((e) => onDay(e, d)))}
				<button class={{ other: d.getMonth() !== shownMonth.getMonth(), today: d.getTime() === today, picked: picked?.getTime() === d.getTime() }} aria-label="{d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}, {t('{n} Termine', { n: list.length })}" onclick={() => ((picked = d), app.more('calendar', config, iso(d)))}>
					<span>{d.getDate()}</span>
					{#each list.slice(0, 3) as e (e.id)}<i style:--c={colorOf(e)}><em class="cut">{e.summary}</em></i>{/each}
				</button>
			{/each}
		</div>
	{/if}
	{#if week}
		<div class={['week', { narrow, tight: !narrow && width / count < 95, now: !offset }]} style:--days={count} {@attach cardWidth((w) => (width = w))}>
			{#each weekDays as d (d.getTime())}
				{const list = $derived((events ?? []).filter((e) => onDay(e, d)))}
				<section class={{ today: d.getTime() === today, past: d.getTime() < today }}>
					<button class="day" aria-label="{d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}, {t('{n} Termine', { n: list.length })}" onclick={() => app.more('calendar', config, iso(d))}><small>{d.toLocaleDateString(locale(), { weekday: 'short' })}</small><b>{d.getDate()}</b></button>
					<div class="plan">
						{#each list as e (e.id)}<button class="event" style:--c={colorOf(e)} onclick={() => app.more('calendar', config, `${iso(d)}|${e.id}`)}><small class="cut">{!e.allDay && e.start >= d && width / count < 125 && !narrow ? clock(e.start) : when(e, d)}</small><b>{e.summary}</b></button>{/each}
					</div>
				</section>
			{/each}
		</div>
	{:else}<div class={['list', { below: month }]}>
		{#each groups as g (g.day.getTime())}
			<button class="label" onclick={() => app.more('calendar', config, iso(g.day))}>{dayName(g.day, app.now)}</button>
			{#each g.list as e (e.id)}
				<button class="event" style:--c={colorOf(e)} onclick={() => app.more('calendar', config, `${iso(g.day)}|${e.id}`)}><b class="cut">{e.summary}</b><small class="cut">{when(e, g.day)}{e.location ? ` · ${e.location}` : ''}</small></button>
			{:else}<div class="dim none">{events ? t('Keine Termine') : t('Lädt …')}</div>{/each}
		{:else}<div class="dim none">{events ? t('Keine Termine in den nächsten {n} Tagen', { n: span }) : t('Lädt …')}</div>{/each}
	</div>{/if}
{/if}

<style>
	.head {
		margin-bottom: 12px;
	}
	.list {
		display: grid;
		gap: 7px;
		align-content: start;
	}
	.event > * {
		display: block;
	}
	.label:not(:first-child) {
		margin-top: 6px;
	}
	.event {
		display: grid;
		padding: 8px 12px;
		border-radius: 12px;
		background: color-mix(in srgb, var(--c) 17%, transparent);
		border-left: 3px solid var(--c);
	}
	.none {
		font-size: 13px;
	}
	.month {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 6px;
		margin-bottom: 14px;
	}
	.name {
		text-align: center;
	}
	.month button {
		display: grid;
		gap: 3px;
		align-content: start;
		height: clamp(54px, calc(var(--vw, 1vw) * 6.4), 104px);
		padding: 7px;
		border-radius: 13px;
		background: var(--box);
		overflow: hidden;
		font-weight: 650;
	}
	.month button:hover {
		background: var(--hover);
	}
	.month .other {
		opacity: 0.42;
	}
	.month .today > span {
		color: var(--accent);
		font-weight: 800;
	}
	.month .picked,
	.month .today {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	i {
		font-style: normal;
		border-radius: 6px;
		padding: 2px 6px;
		background: color-mix(in srgb, var(--c) 26%, transparent);
		min-width: 0;
		overflow: hidden;
	}
	em {
		display: block;
		font-style: normal;
		font-size: 11px;
	}
	.week {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(var(--days), minmax(0, 1fr));
		gap: 6px;
	}
	.week section {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		min-height: 130px;
		padding: 7px;
		border-radius: 14px;
		background: var(--box);
	}
	.week .today {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.week .past {
		opacity: 0.6;
	}
	.day {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 6px;
		border-radius: 8px;
	}
	.today .day b {
		color: var(--accent);
	}
	.plan {
		display: grid;
		gap: 5px;
		align-content: start;
		flex: 1 1 0;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.week .event {
		padding: 5px 8px;
		font-size: 12px;
	}
	.week .event b {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		overflow-wrap: anywhere;
		hyphens: auto;
		line-height: 1.25;
	}
	.week .event small {
		font-size: 11px;
	}
	/* Handy: Tage untereinander, das Datum links */
	.tight section {
		padding: 6px 3px;
	}
	.week.tight .event {
		padding: 4px 3px 4px 5px;
		font-size: 11px;
		border-radius: 8px;
	}
	.narrow {
		grid-template-columns: minmax(0, 1fr);
		grid-auto-rows: max-content;
	}
	.week.narrow section {
		flex-direction: row;
		min-height: 0;
	}
	.narrow .plan {
		flex: 1;
		overflow: visible;
	}
	.narrow .day {
		width: 52px;
		flex: none;
		justify-content: flex-start;
		align-self: center;
	}
	@media (max-width: 820px) {
		i {
			width: 7px;
			height: 7px;
			padding: 0;
			background: var(--c);
		}
		em {
			display: none;
		}
		.month {
			gap: 3px;
		}
		.month button {
			padding: 5px;
			height: 48px;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .list {
		flex: 1 1 0;
		min-height: 74px;
		overflow-y: auto;
	}
	:global([data-fit]) .month {
		flex: 6 1 0;
		grid-template-rows: auto repeat(var(--weeks), minmax(44px, 1fr));
	}
	:global([data-fit]) .month button {
		height: auto;
		min-height: 0;
	}
	:global([data-fit]) .below {
		flex: 1 1 auto;
		max-height: 130px;
	}
	:global([data-fit~='1']) .week section {
		min-height: 88px;
		gap: 3px;
		padding: 4px 5px;
	}
	:global([data-fit~='1']) .week .event small {
		display: none;
	}
	:global([data-fit~='1']) .week .event {
		padding: 3px 7px;
	}
	:global([data-fit~='2']) .week section {
		min-height: 56px;
	}
	:global([data-fit~='2']) .week .event b {
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}
	:global([data-fit~='3']) .week section {
		min-height: 44px;
	}
	:global([data-fit]) .week.narrow {
		align-content: start;
	}
	:global([data-fit~='1']) .week.narrow {
		flex: 1 1 0;
		min-height: 100px;
		overflow-y: auto;
	}
	/* Viel zu wenig Platz für die ganze Woche: Vergangenes fällt weg */
	:global([data-fit~='4']) .narrow.now .past {
		display: none;
	}
	:global([data-fit~='3']) .week.narrow {
		min-height: 48px;
	}
	:global([data-fit]) .week.narrow section {
		min-height: 26px;
	}
	:global([data-fit~='4']) .week.narrow section {
		min-height: 20px;
		padding: 0 5px;
	}
	:global([data-fit~='1']) .head {
		margin-bottom: 6px;
	}
	:global([data-fit~='1']) .list {
		gap: 4px;
		min-height: 58px;
	}
	:global([data-fit~='1']) .event {
		padding: 4px 10px;
	}
	:global([data-fit~='1']) .below {
		display: none;
	}
	:global([data-fit~='1']) .month {
		gap: 4px;
		margin: 0;
		grid-template-rows: auto repeat(var(--weeks), minmax(30px, 1fr));
	}
	:global([data-fit~='1']) .month button {
		padding: 3px 5px;
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		border-radius: 9px;
	}
	:global([data-fit~='1']) i {
		width: 6px;
		height: 6px;
		padding: 0;
		background: var(--c);
	}
	:global([data-fit~='1']) em {
		display: none;
	}
	:global([data-fit~='2']) .list {
		min-height: 38px;
	}
	:global([data-fit~='2']) .label:first-child {
		display: none;
	}
	:global([data-fit~='2']) .event {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 2px 9px;
	}
	:global([data-fit~='2']) .month {
		gap: 2px;
		grid-template-rows: auto repeat(var(--weeks), minmax(19px, 1fr));
	}
	:global([data-fit~='2']) .month button {
		padding: 0 4px;
		font-size: 11px;
	}
	:global([data-fit~='3']) .head {
		margin-bottom: 1px;
	}
	:global([data-fit~='3']) .list {
		min-height: 22px;
	}
</style>
