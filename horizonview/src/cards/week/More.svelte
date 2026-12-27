<script lang="ts">
	/** Wochenplan eines Geräts zeichnen */
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf, number } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import { timers } from '$lib/timers.svelte';
	import { describeMoment, WEEKDAY_LABEL, WEEKDAYS } from '$lib/timers';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { MODES } from '$lib/entity/climate';
	import { checkWeek, clockText, copyDay, ideas, inOrder, kindOf, minuteOf, nextStep, type Block, type WeekPlan } from '$lib/week';
	import { weeks } from '$lib/week.svelte';
	import Grid from './Grid.svelte';

	let { config }: { config: Config } = $props();
	const id = $derived(String(config.entity));
	$effect(() => weeks.watch());
	$effect(() => timers.watch());
	const kind = $derived(kindOf(id));
	const e = $derived(ha.get(id));
	const a = $derived(e?.attributes ?? {});
	const entry = $derived(weeks.of(id));
	const active = $derived(weeks.active(entry));
	const next = $derived(entry && active ? nextStep(entry.plan, app.now) : undefined);
	const clash = $derived(timers.list.some((x) => x.timer.entity_id === id));
	const [min, max, step] = $derived([Number(a.min_temp) || 7, Number(a.max_temp) || 30, Number(a.target_temp_step) || 0.5]);
	const modes = $derived(((a.hvac_modes ?? []) as string[]).filter((m) => m !== 'off'));
	const dims = $derived(kind === 'light' && ((a.supported_color_modes ?? []) as string[]).some((m) => m !== 'onoff'));

	/** Was gerade gezeichnet ist. Ohne Änderung gilt der gespeicherte Plan. */
	type Draft = { blocks: Block[]; rest: number | 'off'; mode: string };
	const saved = $derived<Draft>({ blocks: entry?.plan.blocks ?? [], rest: entry?.plan.rest ?? Math.max(min, 17), mode: entry?.plan.mode ?? (modes.includes('heat') ? 'heat' : (modes[0] ?? 'heat')) });
	let steps = $state.raw<Draft[]>([]);
	const draft = $derived(steps.at(-1) ?? saved);
	const change = (part: Partial<Draft>) => (steps = [...steps, { ...draft, ...part }].slice(-40));
	let selected = $state.raw<Block>();
	const chosen = $derived(selected && draft.blocks.find((b) => b.day === selected!.day && b.from === selected!.from));
	let used = $state<number>();
	const level = $derived(kind === 'climate' ? (used ?? draft.blocks[0]?.level ?? 21) : kind === 'light' ? used : undefined);
	const DAYS = [0, 1, 2, 3, 4, 5, 6];
	const dayName = (day: number) => t(WEEKDAY_LABEL[WEEKDAYS[day]]);
	/** „Mittwoch“, der 1. Januar 2024 war ein Montag */
	const longDay = (day: number) => new Date(2024, 0, 1 + day).toLocaleDateString(locale(), { weekday: 'long' });
	const limit = (n: number) => Math.min(max, Math.max(min, Math.round(n / step) * step));

	function put(b: Block, part: Partial<Block>) {
		const next = { ...b, ...part };
		if (next.level === undefined) delete next.level;
		change({ blocks: inOrder(draft.blocks.map((x) => (x === b ? next : x))) });
		selected = next;
		if ('level' in part) used = part.level;
	}
	/** Von Hand eingetippt: nur, wenn es mit den Nachbarn passt */
	function setTime(b: Block, edge: 'from' | 'to', text: string) {
		const minute = minuteOf(text, edge === 'to');
		if (minute === undefined) return;
		const wanted = { ...b, [edge]: minute };
		if (wanted.to <= wanted.from) return app.say(t('Das Ende muss nach dem Anfang liegen'), true);
		if (draft.blocks.some((x) => x !== b && x.day === b.day && x.from < wanted.to && x.to > wanted.from)) return app.say(t('Zwei Zeiten überschneiden sich'), true);
		put(b, { [edge]: minute });
	}
	const remove = (b: Block) => (change({ blocks: draft.blocks.filter((x) => x !== b) }), (selected = undefined));
	function copy(from: number, to: number[]) {
		change({ blocks: copyDay(draft.blocks, from, to) });
		app.say(t('{day} übernommen', { day: longDay(from) }));
	}

	/** Weitere Geräte derselben Art, die denselben Plan bekommen können */
	const others = $derived((kind === 'climate' ? ha.ids().filter((x) => x.startsWith('climate.') && !ha.registry.get(x)?.hidden_by) : ((config.others ?? []) as string[]).filter((x) => kindOf(x) === kind)).filter((x) => x !== id && ha.get(x)));
	let also = $state<string[]>([]);
	let busy = $state(false);
	let error = $state('');
	async function attempt(job: () => Promise<unknown>, text: string) {
		busy = true;
		error = '';
		try {
			await job();
			steps = [];
			selected = undefined;
			also = [];
			app.say(text);
		} catch (x) {
			error = t((x as Error).message);
		} finally {
			busy = false;
		}
	}
	function save() {
		const plan: WeekPlan = { entity_id: id, blocks: draft.blocks, ...(kind === 'climate' ? { rest: draft.rest, mode: draft.mode } : {}) };
		const checked = checkWeek(plan);
		if ('error' in checked) return void (error = t(checked.error));
		void attempt(async () => {
			for (const x of [id, ...also]) await weeks.save({ ...checked.plan, entity_id: x });
		}, also.length ? t('Wochenplan für {n} Geräte gespeichert', { n: also.length + 1 }) : t('Wochenplan gespeichert'));
	}
</script>

{#if entry}
	<section class="glass sheet">
		<div class="flex">
			<span class="grow"><b>{active ? t('Wochenplan läuft') : t('Wochenplan pausiert')}</b><br /><small>{entry.edited ? t('In Home Assistant geändert, die Anzeige kann abweichen') : next ? t('Nächste Änderung: {time}', { time: describeMoment(next.when, app.now) }) : t('Es ändert sich nichts von selbst')}</small></span>
			<Switch on={active} label={t('Wochenplan aktiv')} onchange={(on) => weeks.setActive(entry, on)} />
		</div>
	</section>
{/if}
{#if ha.isAdmin || entry}
	<section class="glass sheet">
		{#if ha.isAdmin}
			<small>{draft.blocks.length ? t('Auf eine freie Stelle tippen oder ziehen legt eine Zeit an. Balken verschieben oder am Rand länger und kürzer ziehen.') : t('Zeichne ein, wann das Gerät laufen soll, oder fang mit einem fertigen Plan an.')}</small>
			{#if !draft.blocks.length}<div class="chips">{#each ideas(kind) as idea (idea.id)}<button class="chip" onclick={() => change({ blocks: idea.blocks.map((b) => (b.level === undefined ? b : { ...b, level: limit(b.level) })) })}><Icon name="mdi:auto-fix" size={16} />{t(idea.name)}</button>{/each}</div>{/if}
		{/if}
		<Grid blocks={draft.blocks} {kind} {level} bind:selected muted={Boolean(entry) && !active} onchange={ha.isAdmin ? (blocks) => change({ blocks }) : undefined} />
	</section>
{/if}
{#if ha.isAdmin}
	{#if chosen}
		{const b = $derived(chosen)}
		<section class="glass sheet chosen">
			<div class="between"><h3>{longDay(b.day)}</h3><button class="btn" onclick={() => remove(b)}><Icon name="mdi:trash-can-outline" size={18} />{t('Zeit löschen')}</button></div>
			<div class="times">
				<label>{t('Von')}<input class="field" type="time" value={clockText(b.from)} onchange={(x) => setTime(b, 'from', x.currentTarget.value)} /></label>
				<label>{t('Bis')}<input class="field" type="time" value={clockText(b.to === 1440 ? 0 : b.to)} onchange={(x) => setTime(b, 'to', x.currentTarget.value)} /></label>
			</div>
			{#if kind === 'climate'}
				<div class="level">
					<button class="round" aria-label={t('Kälter')} onclick={() => put(b, { level: limit(b.level! - step) })}><Icon name="mdi:minus" /></button>
					<b>{number(b.level!)}°</b>
					<button class="round" aria-label={t('Wärmer')} onclick={() => put(b, { level: limit(b.level! + step) })}><Icon name="mdi:plus" /></button>
				</div>
			{:else if dims}
				<div class="between"><span>{t('Mit eigener Helligkeit')}</span><Switch on={b.level !== undefined} label={t('Mit eigener Helligkeit')} onchange={(on) => put(b, { level: on ? 60 : undefined })} /></div>
				{#if b.level !== undefined}<div class="between"><span class="label">{t('Helligkeit')}</span><b>{b.level} %</b></div><Slider value={b.level} min={1} label={t('Helligkeit')} onset={(level) => put(b, { level })} />{/if}
			{/if}
			<span class="label">{t('{day} übernehmen für', { day: longDay(b.day) })}</span>
			<div class="chips">
				<button class="chip" onclick={() => copy(b.day, [0, 1, 2, 3, 4])}>{t('Mo–Fr')}</button>
				<button class="chip" onclick={() => copy(b.day, [5, 6])}>{t('Sa + So')}</button>
				<button class="chip" onclick={() => copy(b.day, DAYS)}>{t('Alle Tage')}</button>
				{#each DAYS.filter((d) => d !== b.day) as d (d)}<button class="chip" onclick={() => copy(b.day, [d])}>{dayName(d)}</button>{/each}
			</div>
		</section>
	{:else if draft.blocks.length}
		<!-- Gleich hoch, sonst rutschen die Balken beim Antippen unter dem Finger weg -->
		<section class="glass sheet chosen"><div class="empty"><Icon name="mdi:gesture-tap" />{t('Tippe eine Zeit an, um sie genau einzustellen oder auf andere Tage zu übertragen.')}</div></section>
	{/if}
	{#if kind === 'climate' && draft.blocks.length}
		<section class="glass sheet">
			<span class="label">{t('Dazwischen')}</span>
			<div class="seg">
				<button class={{ on: draft.rest !== 'off' }} aria-pressed={draft.rest !== 'off'} onclick={() => draft.rest === 'off' && change({ rest: limit(17) })}>{t('Absenken')}</button>
				<button class={{ on: draft.rest === 'off' }} aria-pressed={draft.rest === 'off'} onclick={() => change({ rest: 'off' })}>{t('Ausschalten')}</button>
			</div>
			{#if draft.rest !== 'off'}
				{const rest = $derived(draft.rest)}
				<div class="level">
					<button class="round" aria-label={t('Kälter')} onclick={() => change({ rest: limit(rest - step) })}><Icon name="mdi:minus" /></button>
					<b>{number(rest)}°</b>
					<button class="round" aria-label={t('Wärmer')} onclick={() => change({ rest: limit(rest + step) })}><Icon name="mdi:plus" /></button>
				</div>
				<small>{t('Schaltest du die Heizung selbst aus, zum Beispiel im Sommer, lässt der Plan sie aus.')}</small>
			{:else}
				{#if modes.length > 1}<Select label={t('Einschalten mit')} value={draft.mode} options={modes.map((m) => [m, t(MODES[m]?.[0] ?? m)] as const)} onchange={(mode) => change({ mode })} />{/if}
				<small>{t('Der Plan schaltet das Gerät zu jeder Zeit wieder ein, auch wenn du es vorher ausgeschaltet hast.')}</small>
			{/if}
		</section>
	{/if}
	{#if others.length && draft.blocks.length}
		<details class="glass sheet">
			<summary>{t('Auch für andere Geräte')}{#if also.length}{' '}({also.length}){/if}</summary>
			<div class="chips">{#each others as x (x)}<button class={['chip', { on: also.includes(x) }]} aria-pressed={also.includes(x)} onclick={() => (also = also.includes(x) ? also.filter((y) => y !== x) : [...also, x])}>{nameOf(ha.get(x), x)}{#if weeks.of(x)}<small>{t('hat schon einen Plan')}</small>{/if}</button>{/each}</div>
			<small>{t('Beim Speichern bekommen sie denselben Plan. Ein vorhandener wird ersetzt.')}</small>
		</details>
	{/if}
	{#if clash}<p class="flex note"><Icon name="mdi:information-outline" size={20} />{t('Für dieses Gerät gibt es auch einen Zeitplan. Beide schalten, also lass besser nur einen laufen.')}</p>{/if}
	{#if error}<p class="bad" role="alert">{error}</p>{/if}
	{#if steps.length || also.length}
		<div class="flex save">
			<button class="btn" disabled={busy || !steps.length} onclick={() => ((steps = steps.slice(0, -1)), (selected = undefined))}><Icon name="mdi:undo" size={18} />{t('Rückgängig')}</button>
			<button class="btn primary grow" disabled={busy} onclick={save}>{busy ? t('Speichert …') : t('Speichern')}</button>
		</div>
	{:else if entry}
		<button class="btn gone" disabled={busy} onclick={() => confirm(t('Diesen Wochenplan löschen?')) && attempt(() => weeks.remove(entry.id), t('Gelöscht'))}><Icon name="mdi:trash-can-outline" size={18} />{t('Wochenplan löschen')}</button>
	{/if}
{:else if !entry}<div class="empty"><Icon name="mdi:calendar-week" />{t('Noch kein Wochenplan. Anlegen kann ihn ein Admin.')}</div>{/if}

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.times {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.times label {
		display: grid;
		gap: 5px;
		font-size: 13px;
	}
	.level {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 18px;
	}
	.level b {
		min-width: 4ch;
		font-size: 28px;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.chosen {
		align-content: start;
		min-height: 246px;
	}
	.chosen:has(> .empty) {
		align-content: center;
	}
	summary {
		cursor: pointer;
		font-weight: 650;
	}
	.note {
		font-size: 13px;
	}
	.bad {
		color: var(--bad);
		font-size: 13px;
	}
	.gone {
		min-height: 58px;
	}
	/* Speichern bleibt in Reichweite */
	.save {
		position: sticky;
		bottom: 0;
		z-index: 3;
		padding: 9px;
		border-radius: 18px;
		background: var(--rail);
		box-shadow: 0 6px 24px #0005;
	}
</style>
