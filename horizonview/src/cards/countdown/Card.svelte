<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { clock, startOfDay } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { loadEvents, type CalEvent } from '../calendar/events';
	import { feast, fromEvents, inOrder, nextOf, untilParts, type Day, type DayItem } from './dates';
	let { config }: { config: Config } = $props();

	const keep = $derived(Number(config.keep) || 0);
	const within = $derived(Number(config.within) || 366);
	const today = $derived(startOfDay(app.now).getTime());
	let events = $state.raw<CalEvent[]>([]);
	const calendars = $derived(((config.calendars ?? []) as string[]).join());
	$effect(() => {
		void app.calendarChanged;
		const list = calendars.split(',').filter(Boolean);
		if (!list.length) return void (events = []);
		const [from, days] = [new Date(today), within];
		let alive = true;
		// Ein ganzes Jahr ist viel und ändert sich selten
		const load = () => loadEvents(list, from, days).then((e) => alive && (events = e)).catch(() => {});
		void load();
		const every = setInterval(load, 60 * 60_000);
		return () => ((alive = false), clearInterval(every));
	});
	const all = $derived(
		inOrder([
			...((config.days ?? []) as DayItem[]).flatMap((d, i) => nextOf(d, `own:${i}`, app.now, keep) ?? []),
			...((config.feasts ?? []) as string[]).flatMap((id) => feast(id, app.now, keep) ?? []).map((d) => ({ ...d, name: t(d.name) })),
			...fromEvents(events, String(config.match ?? ''), app.now)
		])
			.filter((d) => d.kind === 'since' || d.days <= within)
	);
	const list = $derived(all.slice(0, Number(config.limit) || 6));
	const big = $derived(config.view === 'big' ? list[0] : undefined);
	const rest = $derived(big ? list.slice(1) : list);

	/** Sekunden zählt die Karte selbst, sonst reicht die gemeinsame Uhr */
	let second = $state.raw(new Date());
	const ticking = $derived(Boolean(big) && config.clock === 'seconds' && big?.kind !== 'since' && big!.days >= 0);
	$effect(() => {
		if (!ticking) return;
		second = new Date();
		const every = setInterval(() => (second = new Date()), 1000);
		return () => clearInterval(every);
	});
	const now = $derived(ticking ? second : app.now);
	const parts = $derived(big && big.kind !== 'since' && big.date > now && (config.clock === 'always' || config.clock === 'seconds' || (!config.clock && big.exact)) ? untilParts(big.date, now) : undefined);

	const tone = (d: Day) => d.color || config.color || 'var(--accent)';
	const face = (d: Day) => (d.person ? ha.url(ha.get(d.person)?.attributes.entity_picture) : undefined);
	/** Große Zahl und was darunter steht */
	function count(d: Day): [string, string] {
		const n = Math.abs(d.days);
		if (d.kind !== 'since' && !n) return ['', t('Heute')];
		if (d.days === 1 && d.kind !== 'since') return ['', t('Morgen')];
		if (config.weeks && n >= 28) return [String(Math.floor(n / 7)), n % 7 ? t('Wochen, {n} Tage', { n: n % 7 }) : t('Wochen')];
		return [n.toLocaleString(locale()), d.days < 0 ? (n === 1 ? t('Tag vorbei') : t('Tage vorbei')) : n === 1 ? t('Tag') : t('Tage')];
	}
	function about(d: Day): string {
		const years = d.age === undefined ? '' : d.kind === 'birthday' ? (d.days < 0 ? t('wurde {n}', { n: d.age }) : t('wird {n}', { n: d.age })) : d.age === 1 ? t('1 Jahr') : t('{n} Jahre', { n: d.age });
		const date = config.dates === false ? '' : `${d.kind === 'since' ? `${t('seit')} ` : ''}${d.date.toLocaleDateString(locale(), d.kind === 'since' ? { day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'long' })}${d.exact ? `, ${clock(d.date)}` : ''}`;
		return [years, date].filter(Boolean).join(' · ');
	}
	const LABELS = $derived([t('Tage'), t('Std'), t('Min'), t('Sek')]);
	const picture = (d: Day) => (d.image ? `url("${(ha.url(d.image) ?? d.image).replace(/["\\\n]/g, encodeURIComponent)}")` : undefined);
</script>

{#snippet badge(d: Day, size: number)}
	{const src = $derived(face(d))}
	{#if src}<img class="badge" {src} alt="" />{:else}<span class="badge"><Icon name={d.icon} {size} /></span>{/if}
{/snippet}

{#if config.head !== false}<h3 class="cut head">{config.title || t('Countdown')}</h3>{/if}
{#if big}
	{const [n, unit] = $derived(count(big))}
	<div class={['hero', { today: !big.days && big.kind !== 'since', photo: big.image }]} style:--tone={tone(big)} style:background-image={picture(big)}>
		{@render badge(big, 30)}
		<b class="cut name">{big.name}</b>
		{#if parts}
			<div class="clock">{#each parts.slice(0, config.clock === 'seconds' ? 4 : 3) as v, i (i)}<span><b>{v}</b><small>{LABELS[i]}</small></span>{/each}</div>
		{:else}<div class="count">{#if n}<b>{n}</b>{/if}<span class={{ word: !n }}>{unit}</span></div>{/if}
		<small class="cut about">{about(big)}</small>
		{#if big.part !== undefined}<i class="bar" role="progressbar" aria-valuenow={Math.round(big.part * 100)} aria-label={t('Vorfreude')}><i style:width="{big.part * 100}%"></i></i>{/if}
	</div>
{/if}
{#if config.view === 'tiles'}
	<div class="tiles">
		{#each rest as d (d.id)}
			{const [n, unit] = $derived(count(d))}
			<div class={['tile', { today: !d.days && d.kind !== 'since', photo: d.image }]} style:--tone={tone(d)} style:background-image={picture(d)}>
				<span class="between">{@render badge(d, 19)}<span class="n">{#if n}<b>{n}</b>{/if}<small class={{ word: !n }}>{unit}</small></span></span>
				<b class="cut">{d.name}</b><small class="cut about">{about(d)}</small>
			</div>
		{/each}
	</div>
{:else if rest.length}
	<div class="list">
		{#each rest as d (d.id)}
			{const [n, unit] = $derived(count(d))}
			<div class={['line', { today: !d.days && d.kind !== 'since' }]} style:--tone={tone(d)}>
				{@render badge(d, 19)}
				<span class="grow words"><b class="cut">{d.name}</b><small class="cut about">{about(d)}</small></span>
				<span class="n">{#if n}<b>{n}</b>{/if}<small class={{ word: !n }}>{unit}</small></span>
			</div>
		{/each}
	</div>
{/if}
{#if !list.length}<div class="empty"><Icon name="mdi:calendar-star" />{t('Trage einen Tag ein oder wähle ein Fest')}</div>{/if}

<style>
	.head {
		flex: none;
		margin-bottom: 10px;
	}
	.badge {
		display: grid;
		place-items: center;
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		object-fit: cover;
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 20%, transparent);
	}
	.words {
		display: grid;
	}
	.n {
		display: grid;
		flex: none;
		justify-items: end;
		line-height: 1.15;
	}
	.n b {
		font-size: 21px;
		letter-spacing: -0.03em;
		font-variant-numeric: tabular-nums;
	}
	.word {
		font-size: 14px;
		font-weight: 700;
		color: var(--fg);
	}
	.today .badge {
		background: var(--tone);
		color: var(--rail);
	}
	.line.today {
		border-radius: 14px;
		border-color: transparent;
		padding-inline: 9px;
		background: color-mix(in srgb, var(--tone) 18%, transparent);
	}
	.hero {
		display: grid;
		flex: 1;
		justify-items: center;
		align-content: center;
		gap: 7px;
		min-width: 0;
		padding: 16px 12px;
		border-radius: var(--round-s);
		text-align: center;
		background: center / cover no-repeat;
	}
	.hero.today:not(.photo) {
		background: color-mix(in srgb, var(--tone) 18%, transparent);
	}
	.hero .badge {
		width: 56px;
		height: 56px;
	}
	.hero .name {
		max-width: 100%;
		font-size: 17px;
	}
	.count {
		display: grid;
		line-height: 1;
	}
	.count b {
		font-size: 58px;
		letter-spacing: -0.05em;
		font-variant-numeric: tabular-nums;
	}
	.count span {
		font-weight: 650;
	}
	.count .word {
		font-size: 34px;
		letter-spacing: -0.03em;
	}
	.clock {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px 16px;
	}
	.clock span {
		display: grid;
		min-width: 1.6em;
	}
	.clock b {
		font-size: 36px;
		line-height: 1.1;
		letter-spacing: -0.04em;
		font-variant-numeric: tabular-nums;
	}
	.about {
		max-width: 100%;
	}
	.bar {
		width: min(100%, 220px);
		height: 7px;
		margin-top: 3px;
		border-radius: 7px;
		overflow: hidden;
		background: color-mix(in srgb, var(--tone) 24%, transparent);
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--tone);
	}
	/* Auf einem Bild bleibt die Schrift weiß und wird dunkel hinterlegt */
	.photo {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		--fg: #fff;
		--dim: #ffffffd9;
		color: #fff;
		background-position: center;
		background-size: cover;
	}
	.photo::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: linear-gradient(#0000004d, #000000a6);
	}
	.photo .badge {
		color: #fff;
		background: color-mix(in srgb, var(--tone) 55%, #0006);
	}
	.hero + .list {
		flex: none;
		margin-top: 8px;
	}
	.tiles {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 142px), 1fr));
		grid-auto-rows: minmax(min-content, 1fr);
		gap: 9px;
	}
	.tile {
		display: grid;
		align-content: space-between;
		gap: 3px;
		min-width: 0;
		padding: 12px;
		border-radius: 17px;
		background-color: var(--box);
	}
	.tile.today:not(.photo) {
		background-color: color-mix(in srgb, var(--tone) 24%, transparent);
	}
	.tile .between {
		margin-bottom: 5px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .head {
		margin-bottom: 4px;
	}
	:global([data-fit~='1']) .line {
		padding-block: 5px;
	}
	:global([data-fit~='1']) .hero {
		padding: 8px;
		gap: 4px;
	}
	:global([data-fit~='1']) .hero .badge {
		width: 42px;
		height: 42px;
	}
	:global([data-fit~='1']) .count b {
		font-size: 42px;
	}
	:global([data-fit~='1']) .count .word {
		font-size: 26px;
	}
	:global([data-fit~='1']) .clock b {
		font-size: 27px;
	}
	:global([data-fit~='1']) .tile {
		padding: 8px 10px;
	}
	:global([data-fit~='2']) .badge {
		width: 28px;
		height: 28px;
	}
	:global([data-fit~='2']) .list .about,
	:global([data-fit~='2']) .tile .about {
		display: none;
	}
	:global([data-fit~='2']) .hero .badge {
		display: none;
	}
	:global([data-fit~='2']) .n b {
		font-size: 17px;
	}
	:global([data-fit~='3']) .head,
	:global([data-fit~='3']) .hero + .list {
		display: none;
	}
	:global([data-fit~='3']) .count b {
		font-size: 30px;
	}
	:global([data-fit~='4']) .hero .about {
		display: none;
	}
</style>
