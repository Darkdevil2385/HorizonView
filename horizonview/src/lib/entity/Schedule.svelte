<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { checkTimer, describeMoment, describeTimer, isoDate, nextEvent, WEEKDAY_LABEL, WEEKDAYS, type Timer, type Weekday } from '$lib/timers';
	import { timers, type LoadedTimer } from '$lib/timers.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	let { id }: { id: string } = $props();
	$effect(() => timers.watch());
	const list = $derived(timers.list.filter((x) => x.timer.entity_id === id));

	type Form = Required<Omit<Timer, 'entity_id'>> & { id?: string };
	let form = $state<Form>();
	let error = $state('');
	let busy = $state(false);

	function edit(entry?: LoadedTimer) {
		const today = isoDate(new Date());
		error = '';
		form = { mode: 'repeat', on: '', off: '', on_date: today, off_date: today, weekdays: [], from: '', to: '', ...entry?.timer, id: entry?.id };
	}
	const toggleDay = (day: Weekday) => (form!.weekdays = form!.weekdays.includes(day) ? form!.weekdays.filter((d) => d !== day) : [...form!.weekdays, day]);

	async function attempt(job: () => Promise<unknown>) {
		busy = true;
		error = '';
		try {
			await job();
			form = undefined;
		} catch (e) {
			error = t((e as Error).message);
		} finally {
			busy = false;
		}
	}
	function save() {
		const { id: known, ...fields } = $state.snapshot(form!);
		const checked = checkTimer({ ...fields, entity_id: id });
		if ('error' in checked) return void (error = t(checked.error));
		if (!nextEvent(checked.timer, new Date())) return void (error = t('Der Zeitplan liegt komplett in der Vergangenheit'));
		void attempt(() => timers.save(checked.timer, nameOf(ha.get(id), id), known));
	}
	function status(entry: LoadedTimer) {
		if (entry.edited) return t('In Home Assistant geändert, die Anzeige kann abweichen');
		const next = nextEvent(entry.timer, app.now);
		if (!next) return t('Abgelaufen');
		if (ha.get(entry.automation)?.state !== 'on') return t('Pausiert');
		const moment = describeMoment(next.at, app.now);
		return next.action === 'on' ? t('Nächstes: {time} an', { time: moment }) : t('Nächstes: {time} aus', { time: moment });
	}
</script>

{#if form}
	<div class="seg">
		{#each [['repeat', 'Wiederholen'], ['once', 'Einmalig']] as const as [mode, label] (mode)}<button class={{ on: form.mode === mode }} aria-pressed={form.mode === mode} onclick={() => (form!.mode = mode)}>{t(label)}</button>{/each}
	</div>
	{#each [['on', 'Einschalten'], ['off', 'Ausschalten']] as const as [key, label] (key)}
		<div class="time"><b>{t(label)}</b>
			{#if form.mode === 'once'}<input class="field" type="date" aria-label={`${t(label)}: ${t('Datum')}`} bind:value={form[`${key}_date`]} />{/if}
			<input class="field" type="time" aria-label={`${t(label)}: ${t('Uhrzeit')}`} bind:value={form[key]} />
		</div>
	{/each}
	<small>{t('Lass eine Uhrzeit leer, wenn nur ein- oder nur ausgeschaltet werden soll.')}{#if form.mode === 'repeat' && form.on && form.off && form.off < form.on}{' '}{t('Ausgeschaltet wird hier erst am nächsten Tag.')}{/if}</small>
	{#if form.mode === 'repeat'}
		<div class="days">{#each WEEKDAYS as day (day)}<button class={['round s', { on: form.weekdays.includes(day) }]} aria-pressed={form.weekdays.includes(day)} onclick={() => toggleDay(day)}>{t(WEEKDAY_LABEL[day])}</button>{/each}</div>
		<small>{t('Ohne Auswahl gilt der Zeitplan jeden Tag.')}</small>
		<div class="time"><b>{t('Nur von')}</b><input class="field" type="date" aria-label={t('Nur von')} bind:value={form.from} /></div>
		<div class="time"><b>{t('bis')}</b><input class="field" type="date" aria-label={t('bis')} bind:value={form.to} /></div>
		<small>{t('Optional, z. B. für die Weihnachtsbeleuchtung.')}</small>
	{/if}
	{#if error}<p class="bad" role="alert">{error}</p>{/if}
	<div class="flex"><button class="btn grow" disabled={busy} onclick={() => (form = undefined)}>{t('Abbrechen')}</button><button class="btn primary grow" disabled={busy} onclick={save}>{busy ? t('Speichert …') : t('Speichern')}</button></div>
{:else}
	{#each list as entry (entry.id)}
		<div class="line">
			<span class="grow"><b>{describeTimer(entry.timer)}</b><small>{status(entry)}</small></span>
			<Switch on={ha.get(entry.automation)?.state === 'on'} label={t('Zeitplan aktiv')} onchange={(on) => app.call(`automation.turn_${on ? 'on' : 'off'}`, {}, { entity_id: entry.automation })} />
			{#if ha.isAdmin}
				<button class="round s" aria-label={t('Zeitplan bearbeiten')} onclick={() => edit(entry)}><Icon name="mdi:pencil-outline" /></button>
				<button class="round s" aria-label={t('Zeitplan löschen')} disabled={busy} onclick={() => confirm(t('Diesen Zeitplan löschen?')) && attempt(() => timers.remove(entry.id))}><Icon name="mdi:trash-can-outline" /></button>
			{/if}
		</div>
	{:else}<small>{timers.loading ? t('Lädt …') : t('Noch kein Zeitplan')}</small>{/each}
	{#if error}<p class="bad" role="alert">{error}</p>{/if}
	{#if ha.isAdmin}<button class="btn" onclick={() => edit()}><Icon name="mdi:plus" size={18} />{t('Neuer Zeitplan')}</button>{/if}
{/if}

<style>
	.time {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		font-size: 13px;
	}
	.time b {
		flex: 1 1 90px;
	}
	.time .field {
		width: auto;
		flex: 0 1 140px;
		min-width: 0;
	}
	.days {
		display: flex;
		justify-content: space-between;
	}
	.days .round {
		font-size: 12px;
		font-weight: 700;
	}
	.grow > * {
		display: block;
	}
	.line {
		gap: 8px;
	}
	.bad {
		color: var(--bad);
		font-size: 13px;
	}
</style>
