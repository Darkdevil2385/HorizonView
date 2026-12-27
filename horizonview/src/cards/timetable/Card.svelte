<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Face from '$lib/family/Face.svelte';
	import { kidsOf, keyOf } from '$lib/family/kids';
	import { dayName, daysUntil, startOfDay } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { WEEKDAY_LABEL, WEEKDAYS } from '$lib/timers';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { loadEvents, onDay, type CalEvent } from '../calendar/events';
	import { bringOf, hoursOf, joined, lessonsOf, minutes, schoolDay, subjectLook, subjects, turnOf, type Pupil } from './lessons';
	let { config }: { config: Config } = $props();

	const pupils = $derived(((config.kids ?? []) as Pupil[]));
	const kids = $derived(kidsOf(config).map((k) => ({ ...k, plan: pupils.find((p) => keyOf(p) === k.key)! })));
	const minute = $derived(app.now.getHours() * 60 + app.now.getMinutes());
	const today = $derived(startOfDay(app.now).getTime());
	const calendars = $derived(((config.free ?? []) as string[]).join());
	let events = $state.raw<CalEvent[]>([]);
	$effect(() => {
		void app.calendarChanged;
		const list = calendars.split(',').filter(Boolean);
		if (!list.length) return void (events = []);
		const from = new Date(today);
		let alive = true;
		const load = () => loadEvents(list, from, 70).then((e) => alive && (events = e)).catch(() => {});
		void load();
		const every = setInterval(load, 60 * 60_000);
		return () => ((alive = false), clearInterval(every));
	});
	const holidays = $derived.by(() => {
		const words = String(config.match ?? '').toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
		return events.filter((e) => e.allDay && (!words.length || words.some((w) => e.summary.toLowerCase().includes(w))));
	});
	const holiday = (d: Date) => holidays.find((e) => onDay(e, d));
	const colors = $derived(config.colors !== false);

	/** Wochenansicht: ein Kind auf einmal */
	let picked = $state<string>();
	const shown = $derived(kids.find((k) => k.key === picked) ?? kids[0]);
	/** Am Wochenende steht schon die nächste Woche da */
	const monday = $derived.by(() => {
		const wd = (app.now.getDay() + 6) % 7;
		return startOfDay(app.now, (wd > (config.saturday ? 5 : 4) ? 7 : 0) - wd);
	});
	const week = $derived(shown ? WEEKDAYS.slice(0, config.saturday ? 6 : 5).map((w, i) => {
		const date = startOfDay(monday, i);
		return { w, date, off: holiday(date), lessons: lessonsOf(config, shown.plan, date) };
	}) : []);
	const rows = $derived(hoursOf(config).slice(0, Math.max(0, ...week.flatMap((d) => d.lessons.map((l) => l.n)))));
	const running = (from: string, to: string, d: Date) => !daysUntil(d, app.now) && minute >= minutes(from) && minute < minutes(to);
</script>

{#if config.head !== false}<div class="between head"><h3 class="cut">{config.title || t('Stundenplan')}</h3>{#if config.ab}<span class="chip">{turnOf(config, config.view === 'week' ? monday : app.now) === 'a' ? t('Woche A') : t('Woche B')}</span>{/if}</div>{/if}
{#if !kids.length || !subjects(config).length}
	<div class="empty"><Icon name="mdi:school-outline" />{t('Trage in den Einstellungen der Karte ein Kind und seine Fächer ein')}</div>
{:else if config.view === 'week'}
	{#if kids.length > 1}<div class="seg kids">{#each kids as k (k.key)}<button class={{ on: k.key === shown?.key }} aria-pressed={k.key === shown?.key} onclick={() => (picked = k.key)}>{k.name}</button>{/each}</div>{/if}
	<div class="weekly"><div class="table" style:--n={week.length} style:--rows={rows.length}>
		<span></span>
		{#each week as d (d.w)}<b class={['dayname', { now: !daysUntil(d.date, app.now) }]}>{t(WEEKDAY_LABEL[d.w])}</b>{/each}
		{#each rows as h, i (i)}
			<span class="hour"><b>{i + 1}</b><small>{h.from}</small></span>
			{#each week as d (d.w)}
				{const l = $derived(d.off ? undefined : d.lessons.find((x) => x.n === i + 1))}
				<span class={['cell', { filled: l, live: l && running(l.from, l.to, d.date) }]} style:--sub={l && colors ? subjectLook(l.subject).color : undefined} title={l?.subject ?? d.off?.summary}>{l?.subject ?? (d.off && !i ? t('Frei') : '')}</span>
			{/each}
		{/each}
	</div></div>
{:else}
	<div class="pupils">
		{#each kids as k (k.key)}
			{const day = $derived(schoolDay(config, k.plan, app.now, (d) => Boolean(holiday(d))))}
			{const off = $derived(holiday(app.now))}
			<div class="pupil" style:--kid={k.color}>
				<div class="flex">
					<Face kid={k} size={36} />
					<span class="grow names"><b class="cut">{k.name}</b><small class="cut">{#if day}{dayName(day.date, app.now)} · {t('{from} bis {to}', { from: day.lessons[0].from, to: day.lessons.at(-1)!.to })}{:else}{t('Keine Schule')}{/if}</small></span>
				</div>
				{#if off && day && daysUntil(day.date, app.now) > 0}<small class="off"><Icon name="mdi:beach" size={15} />{off.summary}</small>{/if}
				{#if day}
					<div class="lessons">
						{#each joined(day.lessons) as l (l.n)}
							{const look = $derived(subjectLook(l.subject))}
							{const live = $derived(running(l.from, l.to, day.date))}
							<div class={['lesson', { live, past: !daysUntil(day.date, app.now) && minute >= minutes(l.to) }]} style:--sub={colors ? look.color : 'var(--kid)'}>
								<small class="when">{l.from}</small>
								{#if colors}<span class="pic"><Icon name={look.icon} size={16} /></span>{/if}
								<b class="cut grow">{l.subject}</b>
								{#if live}<small>{t('noch {n} Min', { n: minutes(l.to) - minute })}</small><i class="bar" style:width="{((minute - minutes(l.from)) / Math.max(1, minutes(l.to) - minutes(l.from))) * 100}%"></i>{:else if l.last > l.n}<small>{l.n}.–{l.last}.</small>{/if}
							</div>
						{/each}
					</div>
					{const things = $derived(bringOf(config, day.lessons))}
					{#if things.length}<div class="bring"><Icon name="mdi:bag-personal" size={18} /><span class="grow">{things.join(', ')}</span></div>{/if}
				{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.head,
	.kids {
		margin-bottom: 11px;
	}
	.pupils {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
		align-content: start;
		gap: 16px;
	}
	.pupil {
		display: grid;
		align-content: start;
		gap: 9px;
		min-width: 0;
	}
	.names {
		display: grid;
		line-height: 1.25;
	}
	.off {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.lessons {
		display: grid;
		gap: 4px;
	}
	.lesson {
		position: relative;
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
		padding: 5px 9px 5px 7px;
		border-radius: 11px;
		background: var(--box);
		overflow: hidden;
		font-size: 13px;
	}
	.lesson small {
		flex: none;
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.when {
		width: 32px;
	}
	.pic {
		display: grid;
		place-items: center;
		flex: none;
		width: 26px;
		height: 26px;
		border-radius: 8px;
		background: var(--sub);
		color: #14202e;
	}
	.past {
		opacity: 0.45;
	}
	.live {
		background: color-mix(in srgb, var(--sub) 30%, transparent);
	}
	.bar {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 3px;
		background: var(--sub);
	}
	.bring {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 8px 10px;
		border-radius: 12px;
		background: color-mix(in srgb, var(--kid) 20%, transparent);
		font-size: 13px;
		font-weight: 650;
	}
	.weekly {
		display: grid;
		flex: 1;
		container-type: inline-size;
	}
	/* Am Handy zählt jeder Buchstabe */
	@container (max-width: 400px) {
		.table .cell {
			padding-inline: 2px;
			font-size: 9.5px;
			letter-spacing: -0.02em;
		}
		.table .cell.filled {
			border-left-width: 2px;
		}
	}
	.table {
		display: grid;
		flex: 1;
		grid-template-columns: 34px repeat(var(--n), minmax(0, 1fr));
		grid-template-rows: auto repeat(var(--rows), minmax(30px, 1fr));
		gap: 4px;
	}
	.dayname {
		padding-bottom: 3px;
		text-align: center;
		font-size: 12px;
		color: var(--dim);
	}
	.dayname.now {
		color: var(--accent);
	}
	.hour {
		display: grid;
		align-content: center;
		font-size: 12px;
		line-height: 1.15;
	}
	.hour small {
		font-size: 9.5px;
	}
	.cell {
		display: grid;
		align-items: center;
		min-width: 0;
		padding: 3px 5px;
		border-radius: 8px;
		overflow: hidden;
		text-align: center;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 11.5px;
		font-weight: 650;
		background: color-mix(in srgb, var(--box) 45%, transparent);
	}
	.cell.filled {
		display: block;
		align-content: center;
		background: color-mix(in srgb, var(--sub, var(--fg)) 26%, transparent);
		border-left: 3px solid var(--sub, var(--dim));
	}
	.cell.live {
		box-shadow: inset 0 0 0 2px var(--sub, var(--accent));
	}
	:global([data-fit~='1']) .lesson {
		padding-block: 2px;
	}
	:global([data-fit~='1']) .pupils {
		gap: 10px;
	}
	:global([data-fit~='1']) .table {
		grid-template-rows: auto repeat(var(--rows), minmax(20px, 1fr));
		gap: 3px;
	}
	:global([data-fit~='2']) .hour small,
	:global([data-fit~='2']) .past {
		display: none;
	}
</style>
