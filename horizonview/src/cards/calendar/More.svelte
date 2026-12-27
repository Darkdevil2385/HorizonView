<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, nameOf, startOfDay } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { untrack } from 'svelte';
	import { calendarsOf, createEvent, deleteEvent, findUid, iso, loadEvents, onDay, ownerOf, type CalEvent, type Found } from './events';

	/** `tab` ist der Tag als `2026-12-24`, dahinter mit `|` die Kennung eines Termins */
	let { config, tab }: { config: Config; tab?: string } = $props();
	const calendars = $derived(calendarsOf(config));
	const [start, wanted] = untrack(() => { const at = (tab ?? '').indexOf('|'); return at < 0 ? [tab ?? '', ''] : [tab!.slice(0, at), tab!.slice(at + 1)]; });
	let day = $state.raw(startOfDay(start ? new Date(`${start}T12:00`) : new Date()));
	let events = $state.raw<CalEvent[]>();
	let failed = $state(false);
	let round = $state(0);
	const ids = $derived(calendars.map((c) => c.entity).join());
	$effect(() => {
		void round;
		let alive = true;
		loadEvents(ids.split(',').filter(Boolean), day, 1).then((list) => alive && ((events = list), (failed = false))).catch(() => alive && (failed = true));
		return () => (alive = false);
	});
	const list = $derived((events ?? []).filter((e) => onDay(e, day)));
	const go = (days: number) => ((day = startOfDay(day, days)), (events = undefined), (open = ''));

	let open = $state(wanted);
	const shown = $derived(list.find((e) => e.id === open));
	const owner = (e: CalEvent) => ownerOf(e, calendars, (id) => nameOf(ha.get(id), id));
	/** Hier lässt sich der Termin löschen: am besten bei der Person, sonst in einem anderen Kalender, in dem er steht */
	const source = $derived(shown && [owner(shown), ...shown.calendars].find((id) => Number(ha.get(id)?.attributes.supported_features ?? 0) & 2));
	/** Löschen geht nur mit der Kennung aus Home Assistant, ältere Versionen nennen sie nicht */
	let found = $state.raw<Found>();
	$effect(() => {
		found = undefined;
		const from = source;
		if (shown && from) return findUid(shown, from, (f) => (found = f));
	});
	async function remove() {
		if (!shown || !source || !found || !confirm(t('„{name}“ wirklich löschen?', { name: shown.summary }))) return;
		try {
			await deleteEvent(source, found);
			app.say(t('Termin gelöscht'));
			open = '';
			round++;
			app.calendarChanged++;
		} catch (error) {
			app.say((error as Error)?.message || t('Das hat nicht geklappt'), true);
		}
	}

	const writable = $derived(calendars.filter((c) => Number(ha.get(c.entity)?.attributes.supported_features ?? 0) & 1));
	const EMPTY = { summary: '', from: '18:00', to: '19:00', allDay: false, location: '', description: '', calendar: '' };
	let form = $state<typeof EMPTY>();
	let busy = $state(false);
	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (!form || busy || !form.summary.trim()) return;
		busy = true;
		try {
			await createEvent({ ...form, calendar: form.calendar || writable[0].entity, day });
			app.say(t('Termin eingetragen'));
			form = undefined;
			round++;
			app.calendarChanged++;
		} catch (error) {
			app.say((error as Error)?.message || t('Das hat nicht geklappt'), true);
		} finally {
			busy = false;
		}
	}
	const when = (e: CalEvent) => (e.allDay ? t('Ganztägig') : `${e.start < day ? '…' : clock(e.start)} – ${e.end > startOfDay(day, 1) ? '…' : clock(e.end)}`);
	const colorOf = (id: string) => calendars.find((c) => c.entity === id)?.color ?? 'var(--accent)';
</script>

<div class="between">
	<button class="round s" aria-label={t('Voriger Tag')} onclick={() => go(-1)}><Icon name="mdi:chevron-left" /></button>
	<div class="day"><b>{dayName(day, app.now)}</b><small>{day.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}</small></div>
	<button class="round s" aria-label={t('Nächster Tag')} onclick={() => go(1)}><Icon name="mdi:chevron-right" /></button>
</div>
{#each list as e (e.id)}
	<section class="glass sheet event" style:--c={colorOf(owner(e))}>
		<button onclick={() => (open = open === e.id ? '' : e.id)} aria-expanded={open === e.id}><b>{e.summary}</b><br /><small>{when(e)}{e.location ? ` · ${e.location}` : ''}</small></button>
		{#if open === e.id}
			<div class="flex"><Icon name="mdi:calendar-blank-outline" size={18} />{nameOf(ha.get(owner(e)), owner(e))}</div>
			{#if e.end.getTime() - e.start.getTime() > 86_400_000}<div class="flex"><Icon name="mdi:clock-outline" size={18} />{e.start.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })} – {new Date(e.end.getTime() - (e.allDay ? 1 : 0)).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}</div>{/if}
			{#if e.location}<div class="flex"><Icon name="mdi:map-marker-outline" size={18} />{e.location}</div>{/if}
			{#if e.description}<p>{e.description}</p>{/if}
			{#if found}<button class="btn bad" onclick={remove}><Icon name="mdi:trash-can-outline" size={18} />{t('Termin löschen')}</button>{/if}
		{/if}
	</section>
{:else}<div class="empty"><Icon name="mdi:calendar-blank-outline" />{failed ? t('Kalender nicht erreichbar') : events ? t('Keine Termine') : t('Lädt …')}</div>{/each}

{#if form}
	<form class="glass sheet" onsubmit={save}>
		<!-- svelte-ignore a11y_autofocus -->
		<input class="field" placeholder={t('Titel')} aria-label={t('Titel')} required autofocus bind:value={form.summary} />
		<div class="line"><span class="grow">{t('Ganztägig')}</span><Switch on={form.allDay} label={t('Ganztägig')} onchange={(on) => (form!.allDay = on)} /></div>
		{#if !form.allDay}
			<div class="times"><label><small>{t('Von')}</small><input class="field" type="time" required bind:value={form.from} /></label><label><small>{t('Bis')}</small><input class="field" type="time" required bind:value={form.to} /></label></div>
		{/if}
		{#if writable.length > 1}<Select label={t('Kalender')} value={form.calendar || writable[0].entity} options={writable.map((c) => [String(c.entity), nameOf(ha.get(c.entity), c.entity)] as const)} onchange={(v) => (form!.calendar = v)} />{/if}
		<input class="field" placeholder={t('Ort')} aria-label={t('Ort')} bind:value={form.location} />
		<textarea class="field" placeholder={t('Notiz')} aria-label={t('Notiz')} rows="2" bind:value={form.description}></textarea>
		<div class="times"><button type="button" class="btn" onclick={() => (form = undefined)}>{t('Abbrechen')}</button><button class="btn primary" disabled={busy}>{t('Speichern')}</button></div>
	</form>
{:else if writable.length}
	<button class="btn primary" onclick={() => (form = { ...EMPTY })}><Icon name="mdi:plus" />{t('Neuer Termin')}</button>
{/if}

<style>
	.day {
		display: grid;
		text-align: center;
	}
	.event {
		border-left: 4px solid var(--c);
	}
	p {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.times {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
</style>
