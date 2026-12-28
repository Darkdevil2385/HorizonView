<script lang="ts">
	/** Günstig laden: Plan ansehen, anlegen und von Hand übergehen */
	import { app } from '$lib/app.svelte';
	import { checkCharge, chargeId, type ChargePlan } from '$lib/charge/charge';
	import { charges } from '$lib/charge/charge.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, nameOf, number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { WEEKDAY_LABEL, WEEKDAYS } from '$lib/timers';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { centFactor, isPriceUnit, sensorSlots, slotAt } from '../price/logic';
	import { sayCharge, sayPlan } from './cheap';
	import { controlOf, modeName } from './logic';

	let { config, any }: { config: Config; any: string } = $props();
	$effect(() => charges.watch());
	const id = $derived(chargeId(any));
	const status = $derived(charges.of(id));
	const direct = $derived(controlOf(config, (x) => ha.get(x), ha.registry.get(any)?.platform));
	const modes = $derived(((direct ? undefined : ha.get(config.mode)?.attributes.options) ?? []) as string[]);
	/** Kann die Wallbox es nur über den Lademodus, wählt man zwei davon aus */
	const able = $derived(Boolean(direct) || modes.length > 1);

	/** Woher der Preis kommen kann. Preislisten zuerst, für die günstigsten Stunden braucht es eine. */
	const lists = $derived<[string, string][]>([
		...(ha.ids().some((x) => ha.registry.get(x)?.platform === 'tibber') ? [['tibber', 'Tibber'] as [string, string]] : []),
		...ha.ids().filter((x) => x.startsWith('sensor.') && sensorSlots(ha.get(x)).length > 3).map((x): [string, string] => [x, nameOf(ha.get(x), x)])
	]);
	const plain = $derived(ha.ids().filter((x) => x.startsWith('sensor.') && isPriceUnit(ha.get(x)?.attributes.unit_of_measurement) && !lists.some(([y]) => y === x) && Number.isFinite(Number(ha.get(x)?.state))).map((x): [string, string] => [x, nameOf(ha.get(x), x)]));

	type Draft = { kind: ChargePlan['kind']; source: string; below: string; from: string; to: string; days: number[]; hours: number; until: string; split: boolean; on: string; off: string };
	const saved = $derived.by<Draft>(() => {
		const p = status?.plan;
		const c = p?.control;
		return {
			kind: p?.kind ?? (lists.length || plain.length ? 'price' : 'time'), source: (p?.source === 'tibber' ? 'tibber' : p?.entity) ?? lists[0]?.[0] ?? plain[0]?.[0] ?? '',
			below: p?.below === undefined ? '' : String(p.below), from: p?.from ?? '22:00', to: p?.to ?? '06:00', days: p?.days ?? [], hours: p?.hours ?? 4, until: p?.until ?? '07:00', split: p?.split ?? false,
			on: (c?.kind === 'select' ? c.on : modes.find((m) => /now|fast|max|full|instant/i.test(m))) ?? modes.at(-1) ?? '', off: (c?.kind === 'select' ? c.off : modes.find((m) => /^(pv|solar)|off|stop/i.test(m))) ?? modes[0] ?? ''
		};
	});
	let changes = $state<Partial<Draft>>({});
	let open = $state(false);
	const draft = $derived<Draft>({ ...saved, ...changes });
	const set = (part: Partial<Draft>) => (changes = { ...changes, ...part });
	const sources = $derived(draft.kind === 'cheap' ? lists : [...lists, ...plain]);
	const source = $derived(sources.some(([x]) => x === draft.source) ? draft.source : (sources[0]?.[0] ?? ''));
	/** Bei Tibber weiß es der Server erst mit einem Plan, meist gibt es aber auch einen Sensor */
	const price = $derived.by(() => {
		if (status?.price !== undefined && !changes.source) return status.price;
		const e = ha.get(source === 'tibber' ? plain.find(([x]) => ha.registry.get(x)?.platform === 'tibber')?.[0] : source);
		const value = slotAt(sensorSlots(e), app.now.getTime())?.price ?? Number(e?.state) * centFactor(e?.attributes.unit_of_measurement);
		return e && Number.isFinite(value) ? value : undefined;
	});
	const dayLabel = (d: number) => t(WEEKDAY_LABEL[WEEKDAYS[d]]);
	const KINDS = [['price', 'Preisgrenze'], ['cheap', 'Günstigste Stunden'], ['time', 'Feste Zeit']] as const;

	let busy = $state(false);
	let error = $state('');
	async function attempt(job: () => Promise<boolean>, text?: string) {
		busy = true;
		error = '';
		if (await job()) {
			if (text) app.say(text);
			changes = {};
			open = false;
		}
		busy = false;
	}
	function save() {
		const control = direct ?? { kind: 'select', entity: config.mode, on: draft.on, off: draft.off };
		const { status: s, charging, plug, power } = config;
		const checked = checkCharge({ ...draft, id, control, status: s, charging, plug, power, source: source === 'tibber' ? 'tibber' : 'sensor', entity: source, below: String(draft.below).replace(',', '.') });
		if ('error' in checked) return void (error = t(checked.error));
		void attempt(() => charges.save(checked.plan), t('Ladeplan gespeichert'));
	}
</script>

{#if status || (ha.isAdmin && !charges.off)}
	<section class="glass sheet cheap">
		<div class="flex">
			<span class={['round', { on: status?.on && status.why === 'in' }]}><Icon name="mdi:cash-clock" /></span>
			<span class="grow"><b>{t('Günstig laden')}</b><small>{status ? sayCharge(status, app.now) : t('Lädt von selbst, wenn der Strom wenig kostet oder zu einer festen Zeit')}</small></span>
			{#if status && ha.isAdmin}<Switch on={status.on} disabled={busy} label={t('Günstig laden')} onchange={(on) => attempt(() => charges.save(status.plan, on))} />{/if}
		</div>
		{#if !able && !status}<small>{t('Diese Wallbox lässt sich nicht starten und stoppen')}</small>
		{:else}
			{#if status?.on}
				<div class="facts">
					<span><small>{t('Plan')}</small><b>{sayPlan(status.plan, dayLabel)}</b></span>
					{#if status.price !== undefined}<span><small>{t('Preis jetzt')}</small><b>{number(status.price, 1)} ct</b></span>{/if}
					{#if status.average !== undefined}<span><small>{t('Beim Laden im Schnitt')}</small><b>{number(status.average, 1)} ct</b></span>{/if}
					{#if status.plan.kind === 'cheap' && status.got > 60_000}<span><small>{t('Schon geladen')}</small><b>{number(status.got / 3_600_000, 1)} / {number(status.plan.hours!)} h</b></span>{/if}
				</div>
				{#if status.parts.length > 1 && status.plan.kind !== 'time'}<div class="chips">{#each status.parts.slice(0, 6) as [from, to] (from)}<span class="chip">{dayName(new Date(from), app.now)} {clock(from)} – {clock(to)}</span>{/each}</div>{/if}
				{#if status.error}<small class="bad">{status.error}</small>{/if}
				{#if status.hold}<button class="btn" disabled={busy} onclick={() => attempt(() => charges.hold(id))}><Icon name="mdi:calendar-clock" size={18} />{t('Zurück zum Plan')}</button>
				{:else if !direct && !['free', 'gone', 'charge'].includes(status.phase)}<button class="btn" disabled={busy} onclick={() => attempt(() => charges.hold(id, 'charge'))}><Icon name="mdi:lightning-bolt" size={18} />{t('Jetzt trotzdem laden')}</button>{/if}
			{/if}
			{#if ha.isAdmin}
				<details bind:open>
					<summary>{status ? t('Plan ändern') : t('Einrichten')}</summary>
					<div class="form">
						<div class="seg" role="group" aria-label={t('Wann laden?')}>{#each KINDS as [kind, label] (kind)}<button class={{ on: draft.kind === kind }} aria-pressed={draft.kind === kind} onclick={() => set({ kind })}>{t(label)}</button>{/each}</div>
						{#if draft.kind === 'time'}
							<small>{t('Lädt jeden Tag in dieser Zeit, auch über Mitternacht.')}</small>
							<div class="two">
								<label>{t('Von')}<input class="field" type="time" value={draft.from} onchange={(e) => set({ from: e.currentTarget.value })} /></label>
								<label>{t('Bis')}<input class="field" type="time" value={draft.to} onchange={(e) => set({ to: e.currentTarget.value })} /></label>
							</div>
							<span class="label">{t('Nur an diesen Tagen')}</span>
							<div class="chips">{#each [0, 1, 2, 3, 4, 5, 6] as d (d)}<button class={['chip', { on: draft.days.includes(d) }]} aria-pressed={draft.days.includes(d)} onclick={() => set({ days: draft.days.includes(d) ? draft.days.filter((x) => x !== d) : [...draft.days, d] })}>{dayLabel(d)}</button>{/each}</div>
						{:else if !sources.length}
							<small>{draft.kind === 'cheap' ? t('Dafür braucht es die Preise der nächsten Stunden, zum Beispiel von Tibber oder Nordpool.') : t('In Home Assistant gibt es noch keinen Strompreis. Richte zuerst deinen Anbieter ein, zum Beispiel Tibber.')}</small>
						{:else}
							{#if draft.kind === 'price'}
								<small>{t('Lädt, solange der Strom höchstens so viel kostet.')}</small>
								<label>{t('Laden bis zu diesem Preis')}<span class="unit"><input class="field" type="text" inputmode="decimal" placeholder="20" value={draft.below} oninput={(e) => set({ below: e.currentTarget.value })} /><b>ct/kWh</b></span></label>
								{#if price !== undefined}<small>{t('Gerade kostet er {n} ct.', { n: number(price, 1) })}</small>{/if}
							{:else}
								<small>{t('Sucht die günstigsten Stunden, bis das Auto fertig sein soll.')}</small>
								<div class="two">
									<label>{t('So lange laden')}<Select label={t('So lange laden')} value={String(draft.hours)} options={Array.from({ length: 24 }, (_, i) => [String((i + 1) / 2), `${number((i + 1) / 2)} h`] as const)} onchange={(h) => set({ hours: Number(h) })} /></label>
									<label>{t('Fertig bis')}<input class="field" type="time" value={draft.until} onchange={(e) => set({ until: e.currentTarget.value })} /></label>
								</div>
								<div class="between"><span>{t('Pausen erlauben')}<small>{t('Oft noch günstiger, die Wallbox schaltet dann öfter.')}</small></span><Switch on={draft.split} label={t('Pausen erlauben')} onchange={(split) => set({ split })} /></div>
							{/if}
							{#if sources.length > 1}<label>{t('Strompreis von')}<Select label={t('Strompreis von')} value={source} options={sources} onchange={(x) => set({ source: x })} /></label>{/if}
						{/if}
						{#if !direct && modes.length}
							<div class="two">
								<label>{t('Lademodus beim Laden')}<Select label={t('Lademodus beim Laden')} value={draft.on} options={modes.map((m) => [m, t(modeName(m, modes))] as const)} onchange={(on) => set({ on })} /></label>
								<label>{t('Sonst')}<Select label={t('Sonst')} value={draft.off} options={modes.map((m) => [m, t(modeName(m, modes))] as const)} onchange={(off) => set({ off })} /></label>
							</div>
						{/if}
						<small>{t('Der Plan hält auch Ladungen an, die von selbst oder in einer anderen App starten. „Laden starten“ geht trotzdem jederzeit und gilt bis zum Abstecken, höchstens einen Tag. Schaltest du den Plan aus, darf die Wallbox wieder laden.')}</small>
						{#if config.mode && direct}<small>{t('Steht die Wallbox auf Solarladen, entscheidet sie selbst mit. Stelle sie für diesen Plan auf schnelles Laden.')}</small>{/if}
						{#if error}<p class="bad" role="alert">{error}</p>{/if}
						<div class="flex">
							{#if status}<button class="btn" disabled={busy} onclick={() => confirm(t('Diesen Ladeplan löschen?')) && attempt(() => charges.remove(id), t('Gelöscht'))}><Icon name="mdi:trash-can-outline" size={18} />{t('Löschen')}</button>{/if}
							<button class="btn primary grow" disabled={busy || (draft.kind !== 'time' && !sources.length)} onclick={save}>{busy ? t('Speichert …') : t('Speichern')}</button>
						</div>
					</div>
				</details>
			{/if}
		{/if}
	</section>
{/if}

<style>
	.cheap,
	.form,
	label {
		display: grid;
		gap: 12px;
	}
	label {
		gap: 5px;
		font-size: 13px;
	}
	span > small,
	.grow > b,
	.facts b {
		display: block;
	}
	.form {
		padding-top: 12px;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
		gap: 8px;
	}
	.facts > span {
		padding: 9px 12px;
		border-radius: 14px;
		background: var(--box);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: end;
		gap: 10px;
	}
	.unit {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	summary {
		cursor: pointer;
		font-weight: 650;
	}
	.bad {
		color: var(--bad);
		font-size: 13px;
	}
</style>
