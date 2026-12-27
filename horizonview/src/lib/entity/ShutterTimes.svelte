<script lang="ts">
	import EntityPicker from '../../editor/EntityPicker.svelte';
	import { app } from '$lib/app.svelte';
	import { canSetPosition } from '$lib/entity/cover';
	import { nameOf } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { checkPlan, clockOf, nextMove, timeOn, WHATS, type Move, type Plan, type What } from '$lib/shutters';
	import { shutters } from '$lib/shutters.svelte';
	import { describeMoment } from '$lib/timers';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	/** Zeiten eines Rollos. `others`: Rollos, die dieselben Zeiten bekommen können. */
	let { id, name = nameOf(ha.get(id), id), window: contact, others = [] }: { id: string; name?: string; window?: string; others?: { id: string; name: string; window?: string }[] } = $props();
	$effect(() => shutters.watch());
	const entry = $derived(shutters.of(id));
	const active = $derived(shutters.active(entry));
	const next = $derived(entry && active ? nextMove(entry.plan, app.now, shutters.sun) : undefined);

	const LABEL: Record<What, string> = { open: 'Öffnen', close: 'Schließen' };
	const SUN: Record<What, string> = { open: 'Sonnenaufgang', close: 'Sonnenuntergang' };
	let form = $state<Plan>();
	let more = $state(false);
	let also = $state<string[]>([]);
	let error = $state('');
	let busy = $state(false);

	function edit() {
		error = '';
		also = [];
		form = entry ? ($state.snapshot(entry.plan) as Plan) : { entity_id: id, open: { by: 'time', at: '07:00' }, close: { by: 'sun', shift: 15 }, ...(contact ? { window: contact } : {}) };
		more = Boolean(entry && (form.window || WHATS.some((w) => form?.[w]?.position !== undefined)));
	}
	const kindOf = (move: Move | undefined) => move?.by ?? '';
	function setKind(what: What, kind: string) {
		if (!form) return;
		if (!kind) delete form[what];
		else form[what] = { by: kind as Move['by'], ...(kind === 'time' ? { at: form[what]?.at ?? (what === 'open' ? '07:00' : '21:00') } : {}), ...(form[what]?.position !== undefined ? { position: form[what]!.position } : {}) };
	}
	const SHIFTS = [-120, -90, -60, -45, -30, -15, 0, 15, 30, 45, 60, 90, 120];
	const shiftText = (what: What, n: number) => (n ? t(n < 0 ? '{n} min vor {sun}' : '{n} min nach {sun}', { n: Math.abs(n), sun: t(SUN[what]) }) : t('Bei {sun}', { sun: t(SUN[what]) }));
	const shifts = (what: What, now = 0) => [...new Set([...SHIFTS, now])].sort((a, b) => a - b).map((n) => [String(n), shiftText(what, n)] as const);
	const positions = (what: What) => [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => [String(n), n === 100 ? t('Ganz offen') : n === 0 ? t('Ganz zu') : t('{p} % offen', { p: n })] as const).filter(([n]) => n !== (what === 'open' ? '0' : '100'));
	const weekendKind = (move: Move) => (!move.weekend ? '' : move.weekend === 'off' ? 'off' : 'own');
	const setWeekend = (move: Move, kind: string) => (kind ? (move.weekend = kind === 'off' ? 'off' : move.by === 'time' ? (move.at ?? '08:00') : (move.from ?? '08:00')) : delete move.weekend);
	const setTime = (move: Move, key: 'at' | 'from' | 'to' | 'weekend', value: string) => (value ? (move[key] = value) : delete move[key]);

	/** „07:00“, am Wochenende eigene Zeit dahinter */
	function say(move: Move, what: What): string {
		const main = move.by === 'time' ? move.at! : [shiftText(what, move.shift ?? 0), move.from && t('nicht vor {time}', { time: move.from }), move.to && t('spätestens {time}', { time: move.to })].filter(Boolean).join(', ');
		const weekend = !move.weekend ? '' : move.weekend === 'off' ? t('nicht am Wochenende') : move.by === 'time' ? t('Wochenende {time}', { time: move.weekend }) : t('Wochenende nicht vor {time}', { time: move.weekend });
		return [main + (move.position === undefined ? '' : ` (${move.position} %)`), weekend].filter(Boolean).join(' · ');
	}
	const today = (what: What) => {
		const move = form?.[what];
		const at = move?.by === 'sun' ? timeOn(move, what, app.now, shutters.sun) : undefined;
		return at ? t('Heute etwa {time}', { time: clockOf(at) }) : '';
	};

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
		const plan = $state.snapshot(form!) as Plan;
		const checked = checkPlan(plan);
		if ('error' in checked) return void (error = t(checked.error));
		const { window: _, ...rest } = checked.plan;
		void attempt(async () => {
			await shutters.save(checked.plan);
			// Der Fensterkontakt gehört zu seinem Fenster, die anderen behalten ihren eigenen
			for (const other of also) {
				const plan: Plan = { ...rest, entity_id: other };
				const sensor = shutters.of(other)?.plan.window ?? others.find((o) => o.id === other)?.window;
				if (sensor) plan.window = sensor;
				// Nicht jedes Rollo kennt eine Position
				if (!canSetPosition(ha.get(other))) for (const what of WHATS) if (plan[what]) plan[what] = { ...plan[what], position: undefined };
				await shutters.save(plan);
			}
			app.say(also.length ? t('Zeiten für {n} Rollos gespeichert', { n: also.length + 1 }) : t('Zeiten gespeichert'));
		});
	}
	const remove = () => confirm(t('Die Zeiten für {name} löschen?', { name })) && attempt(() => shutters.remove(entry!.id));
</script>

{#if form}
	{#each WHATS as what (what)}
		{const move = $derived(form[what])}
		<div class="move">
			<b>{t(LABEL[what])}</b>
			<div class="seg">{#each [['time', 'Uhrzeit'], ['sun', 'Sonne'], ['', 'Gar nicht']] as [kind, label] (kind)}<button type="button" class={{ on: kindOf(move) === kind }} aria-pressed={kindOf(move) === kind} onclick={() => setKind(what, kind)}>{t(label)}</button>{/each}</div>
			{#if move}
				{#if move.by === 'time'}<label class="time"><span>{t('Um')}</span><input class="field" type="time" aria-label={`${t(LABEL[what])}: ${t('Uhrzeit')}`} value={move.at ?? ''} onchange={(e) => setTime(move, 'at', e.currentTarget.value)} /></label>
				{:else}
					<Select label={`${t(LABEL[what])}: ${t('Sonne')}`} value={String(move.shift ?? 0)} options={shifts(what, move.shift)} onchange={(n) => (move.shift = Number(n))} />
					<label class="time"><span>{t('Nicht vor')}</span><input class="field" type="time" aria-label={`${t(LABEL[what])}: ${t('Nicht vor')}`} value={move.from ?? ''} onchange={(e) => setTime(move, 'from', e.currentTarget.value)} /></label>
					<label class="time"><span>{t('Spätestens')}</span><input class="field" type="time" aria-label={`${t(LABEL[what])}: ${t('Spätestens')}`} value={move.to ?? ''} onchange={(e) => setTime(move, 'to', e.currentTarget.value)} /></label>
				{/if}
				<div class="time"><span>{t('Am Wochenende')}</span><Select label={`${t(LABEL[what])}: ${t('Am Wochenende')}`} value={weekendKind(move)} options={[['', t('Wie sonst')], ['own', t(move.by === 'time' ? 'Eigene Uhrzeit' : 'Nicht vor')], ['off', t('Gar nicht')]]} onchange={(kind) => setWeekend(move, kind)} /></div>
				{#if weekendKind(move) === 'own'}<label class="time"><span></span><input class="field" type="time" aria-label={`${t(LABEL[what])}: ${t('Am Wochenende')} ${t('Uhrzeit')}`} value={move.weekend} onchange={(e) => e.currentTarget.value && setTime(move, 'weekend', e.currentTarget.value)} /></label>{/if}
				{#if more && canSetPosition(ha.get(id))}<div class="time"><span>{t('Wie weit')}</span><Select label={`${t(LABEL[what])}: ${t('Wie weit')}`} value={String(move.position ?? (what === 'open' ? 100 : 0))} options={positions(what)} onchange={(n) => (move.position = Number(n))} /></div>{/if}
				{#if today(what)}<small>{today(what)}</small>{/if}
			{/if}
		</div>
	{/each}
	<button type="button" class="btn" aria-expanded={more} onclick={() => (more = !more)}><Icon name={more ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} />{t('Weitere Einstellungen')}</button>
	{#if more}
		<div class="move"><b>{t('Fensterkontakt')}</b><small>{t('Ist das Fenster oder die Terrassentür offen, wartet das Schließen, bis zu ist. So sperrt dich niemand aus.')}</small><EntityPicker label={t('Fensterkontakt')} value={form.window} domains={['binary_sensor']} onset={(v) => (v ? (form!.window = v) : delete form!.window)} /></div>
	{/if}
	{#if others.length}
		<div class="move"><b>{t('Auch für diese Rollos')}</b><div class="chips">{#each others as o (o.id)}<button type="button" class={['chip', { on: also.includes(o.id) }]} aria-pressed={also.includes(o.id)} onclick={() => (also = also.includes(o.id) ? also.filter((x) => x !== o.id) : [...also, o.id])}>{o.name}</button>{/each}</div>{#if also.some((x) => shutters.of(x))}<small>{t('Ihre jetzigen Zeiten werden ersetzt.')}</small>{/if}</div>
	{/if}
	{#if error}<p class="bad" role="alert">{error}</p>{/if}
	<div class="flex"><button class="btn grow" disabled={busy} onclick={() => (form = undefined)}>{t('Abbrechen')}</button><button class="btn primary grow" disabled={busy} onclick={save}>{busy ? t('Speichert …') : t('Speichern')}</button></div>
{:else}
	{#if entry}
		<div class="between"><span class="grow">{#each WHATS as what (what)}{#if entry.plan[what]}<span class="said"><Icon name={what === 'open' ? 'mdi:arrow-up' : 'mdi:arrow-down'} size={16} />{say(entry.plan[what]!, what)}</span>{/if}{/each}
			<small>{entry.edited ? t('In Home Assistant geändert, die Anzeige kann abweichen') : !active ? t('Pausiert') : next ? t(next.what === 'open' ? 'Als Nächstes: {time} öffnen' : 'Als Nächstes: {time} schließen', { time: describeMoment(next.at, app.now) }) : ''}</small></span>
			<Switch on={active} label={t('Zeiten aktiv')} onchange={(on) => shutters.setActive([entry], on)} /></div>
	{:else}<small>{t('Noch keine Zeiten')}</small>{/if}
	{#if error}<p class="bad" role="alert">{error}</p>{/if}
	{#if ha.isAdmin}<div class="flex"><button class="btn" onclick={edit}><Icon name={entry ? 'mdi:pencil-outline' : 'mdi:plus'} size={18} />{entry ? t('Zeiten ändern') : t('Zeiten einstellen')}</button>{#if entry}<button class="round s" aria-label={t('Zeiten löschen')} title={t('Zeiten löschen')} disabled={busy} onclick={remove}><Icon name="mdi:trash-can-outline" /></button>{/if}</div>{/if}
{/if}

<style>
	.move {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
		font-size: 13px;
	}
	.move + .move {
		padding-top: 13px;
		border-top: 1px solid var(--line);
	}
	.time {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 170px);
		align-items: center;
		gap: 10px;
	}
	.grow > * {
		display: block;
	}
	.grow > .said {
		display: flex;
		align-items: flex-start;
		gap: 6px;
		margin-bottom: 4px;
		font-size: 14px;
		font-weight: 600;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.bad {
		color: var(--bad);
		font-size: 13px;
	}
</style>
