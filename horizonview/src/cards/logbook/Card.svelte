<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, daysUntil, iconOf, nameOf, relative, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { byDay, causeOf, entriesOf, wentOn, type Entry } from './entries';
	/** `onlyOn`: nur, wann etwas anging, z. B. eine erkannte Person */
	let { config }: { config: Config } = $props();
	let raw = $state.raw<Entry[]>();
	const list = $derived(raw && entriesOf(raw, config));
	const people = $derived(ha.ids().filter((id) => id.startsWith('person.')).map((id) => ha.get(id)!));
	const lit = (x: Entry) => x.state !== undefined && wentOn(x.state);
	const time = (x: Entry) => (config.time === 'clock' || config.view === 'timeline' ? clock(x.when * 1000) : relative(new Date(x.when * 1000), app.now));
	/** Mit Uhrzeit muss der Tag dabeistehen */
	const days = $derived(list?.length && (config.view === 'timeline' || (config.time === 'clock' && config.view !== 'last')) ? byDay(list) : [{ day: undefined, entries: list ?? [] }]);
	let failed = $state(false);
	const ids = $derived(((config.entities ?? []) as string[]).filter(Boolean).join());
	const hours = $derived(Number(config.hours) || 24);
	$effect(() => {
		const entity_ids = ids.split(',').filter(Boolean);
		if (!entity_ids.length) return;
		const span = hours;
		let stopped = false;
		const load = () =>
			ha.send<Entry[]>({ type: 'logbook/get_events', entity_ids, start_time: new Date(Date.now() - span * 3_600_000).toISOString(), end_time: new Date().toISOString() })
				.then((r) => !stopped && ((raw = r), (failed = false)))
				.catch(() => !stopped && (failed = true));
		void load();
		const timer = setInterval(() => document.visibilityState === 'visible' && load(), 60_000);
		return () => ((stopped = true), clearInterval(timer));
	});
	const text = (x: Entry) => {
		const e = ha.get(x.entity_id);
		return x.state !== undefined && e ? stateText({ ...e, state: x.state }) : (x.message ?? x.state ?? '');
	};
	const dayPast = (day: Date) => {
		const ago = -daysUntil(day, app.now);
		return ago === 1 ? t('Gestern') : dayName(day, app.now);
	};
</script>

{#if config.head !== false}<h3>{config.title || t('Was ist passiert')}</h3>{/if}
{#if !ids}<div class="empty"><Icon name="mdi:history" />{t('Wähle Geräte, z. B. Türen oder Bewegungsmelder')}</div>
{:else}
	<div class={['list', { timeline: config.view === 'timeline', long: days.reduce((n, d) => n + d.entries.length, 0) > 7 }]}>
		{#each days as d, n (n)}
		{#if d.day}<small class="day">{dayPast(d.day)}</small>{/if}
		{#each d.entries as x, i (i)}
			{const cause = $derived(config.cause === false ? undefined : causeOf(x, people))}
			<button class={['line', { hit: lit(x) }]} onclick={() => app.details(x.entity_id)}><span class="mark"><Icon name={iconOf(ha.get(x.entity_id), x.entity_id)} size={config.view === 'timeline' ? 16 : 20} /></span><span class="grow"><b class="cut">{x.name || nameOf(ha.get(x.entity_id), x.entity_id)}</b><small class="cut">{text(x)}{#if cause}{' · '}{t('durch {name}', { name: cause })}{/if}</small></span><small class="when">{time(x)}</small></button>
		{:else}<div class="empty">{failed ? t('Logbuch nicht erreichbar') : list ? t('Nichts in den letzten {n} Stunden', { n: hours }) : t('Lädt …')}</div>{/each}
		{/each}
	</div>
{/if}

<style>
	.list {
		max-height: 380px;
		overflow-y: auto;
		margin-top: 6px;
	}
	/* Ist die Karte höher als die Liste, wächst sie mit */
	.long {
		flex: 1 0 380px;
		height: 0;
		max-height: none;
	}
	.when {
		white-space: nowrap;
	}
	.day {
		display: block;
		padding: 9px 0 3px;
		font-weight: 700;
	}
	.mark {
		display: grid;
		place-items: center;
		flex: none;
	}
	.hit .mark {
		color: var(--accent);
	}
	/* Zeitstrahl: Punkte an einer durchgehenden Linie */
	.timeline .line {
		position: relative;
		border: 0;
	}
	.timeline .mark {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		background: var(--box);
		border: 1px solid var(--line);
	}
	.timeline .hit .mark {
		background: var(--accent);
		color: var(--on-accent);
	}
	.timeline .line + .line::before {
		content: '';
		position: absolute;
		left: 14px;
		top: -9px;
		width: 2px;
		height: 18px;
		background: var(--dim);
		opacity: 0.35;
	}
	.grow > * {
		display: block;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .list {
		flex: 1 1 0;
		max-height: none;
		min-height: 90px;
	}
	:global([data-fit~='1']) .list {
		min-height: 60px;
		margin-top: 2px;
	}
	:global([data-fit~='2']) .list {
		min-height: 32px;
	}
</style>
