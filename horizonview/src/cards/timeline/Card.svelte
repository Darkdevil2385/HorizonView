<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, dayName, daysUntil, duration, iconOf, nameOf, stateText } from '$lib/ha/format';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import Tip, { pointAt, type Spot } from '$lib/ui/Tip.svelte';
	import { asState, changes, daysBack, partsOf, phaseOf, sumOf, ticksOf, toneOf, type Mark, type Part, type Span } from './bars';
	import { loadStates } from './load';

	let { config }: { config: Config } = $props();
	const ids = $derived([...new Set(((config.entities ?? []) as string[]).filter(Boolean))].slice(0, 24));
	const perDay = $derived(config.view === 'days');
	const count = $derived(Math.min(14, Math.max(2, Number(config.days) || 7)));
	const hours = $derived(Number(config.hours) || 24);
	const colors = $derived((config.colors ?? []) as Config[]);
	const own = (id: string) => ((config.items ?? []) as Config[]).find((x) => x.entity === id);

	let data = $state.raw<Record<string, Mark[]>>();
	let failed = $state(false);
	const key = $derived(ids.join());
	$effect(() => {
		const list = key.split(',').filter(Boolean);
		if (!list.length) return;
		const [span, back, daily] = [hours, count, perDay];
		let alive = true;
		const load = () =>
			loadStates(list, daily ? daysBack(back, Date.now()).at(-1)!.from : Date.now() - span * 3_600_000).then(
				(d) => alive && ((data = d), (failed = false)),
				() => alive && (failed = true)
			);
		void load();
		const timer = setInterval(() => document.visibilityState === 'visible' && load(), (daily ? back * 24 : span) > 24 ? 600_000 : 120_000);
		return () => ((alive = false), clearInterval(timer));
	});

	const now = $derived(+app.now);
	/** Je Gerät: ab welchem Wert es an ist. Leer heißt, der Zustand ist kein Messwert. */
	const limits = $derived(
		ids.map((id) => {
			const a = ha.get(id)?.attributes;
			return !a?.unit_of_measurement || a.device_class === 'timestamp' ? '' : String(own(id)?.over ?? 'null');
		}).join('|')
	);
	const asMark = (m: Mark, limit: string): Mark => (limit ? { time: m.time, state: asState(m.state, limit === 'null' ? undefined : Number(limit), true) } : m);
	const loaded = $derived.by(() => {
		const limit = limits.split('|');
		return Object.fromEntries(ids.map((id, i) => [id, changes((data?.[id] ?? []).map((m) => asMark(m, limit[i])))]));
	});
	/** Was sich seit dem Laden getan hat, damit der Balken nicht bis zum nächsten Mal wartet */
	let fresh = $state.raw<Record<string, Mark[]>>({});
	$effect(() => {
		const limit = limits.split('|');
		ids.forEach((id, i) => {
			const e = ha.get(id);
			if (!e) return;
			const mark = asMark({ time: Date.parse(e.last_changed), state: e.state }, limit[i]);
			untrack(() => {
				const list = fresh[id] ?? [];
				if (Number.isFinite(mark.time) && list.at(-1)?.state !== mark.state) fresh = { ...fresh, [id]: [...list.slice(-300), mark] };
			});
		});
	});
	function marksOf(id: string): Mark[] {
		const old = loaded[id] ?? [];
		const end = old.at(-1)?.time ?? 0;
		return [...old, ...(fresh[id] ?? []).filter((m) => m.time > end)];
	}
	const word = (id: string, state: string) => {
		const e = ha.get(id);
		if (state === 'on' && e?.attributes.unit_of_measurement) return t('An');
		if (state === 'off' && e?.attributes.unit_of_measurement) return t('Aus');
		return e ? stateText({ ...e, state }) : state;
	};
	const dayPast = (time: number) => (daysUntil(new Date(time), app.now) === -1 ? t('Gestern') : dayName(new Date(time), app.now));

	interface Row {
		id: string;
		label: string;
		span: Span;
		parts: Part[];
		seen: string[];
		color?: string;
	}
	interface Group {
		id: string;
		name: string;
		rows: Row[];
	}
	const groups = $derived.by((): Group[] => {
		const rows = (id: string, spans: Span[], label: (s: Span) => string): Row[] => {
			const marks = marksOf(id);
			const seen = [...new Set(marks.map((m) => m.state).filter((s) => phaseOf(s) === 'other'))].sort();
			return spans.map((span) => ({ id, label: label(span), span, parts: partsOf(marks, span.from, Math.min(span.to, now)), seen, color: own(id)?.color || config.color }));
		};
		const name = (id: string) => own(id)?.name || nameOf(ha.get(id), id);
		if (perDay) return ids.map((id) => ({ id, name: name(id), rows: rows(id, daysBack(count, now), (s) => dayPast(s.from)) }));
		const span = { from: now - hours * 3_600_000, to: now };
		return [{ id: '', name: '', rows: ids.flatMap((id) => rows(id, [span], () => name(id))) }];
	});
	/** Rechts am Balken: Dauer, Anzahl oder was gerade ist */
	function infoOf(r: Row): string {
		if (config.info === 'none') return '';
		const today = r.span.to >= now;
		const state = () => (today ? word(r.id, r.parts.at(-1)?.state ?? ha.get(r.id)?.state ?? '') : '');
		if (config.info === 'state' && !perDay) return state();
		if (!r.parts.length) return '–';
		const sum = sumOf(r.parts);
		if (!sum.count) return perDay || r.seen.length === 0 ? '–' : state();
		const often = t('{n}-mal', { n: sum.count });
		return config.info === 'count' ? often : config.info === 'both' ? `${often} · ${duration(sum.time / 60_000)}` : duration(sum.time / 60_000);
	}
	const place = (time: number, s: Span) => ((time - s.from) / (s.to - s.from || 1)) * 100;
	const axis = $derived.by(() => {
		const span = groups[0]?.rows[0]?.span;
		if (!span || config.axis === false) return [];
		const long = span.to - span.from > 50 * 3_600_000;
		const text = (time: number) => (long ? new Date(time).toLocaleDateString(locale(), { weekday: 'short' }) : perDay ? String(new Date(time).getHours()) : clock(time));
		// An den Enden stünde die Schrift halb neben dem Balken
		return ticksOf(span.from, span.to).filter((time) => !long || !new Date(time).getHours()).map((time) => ({ at: place(time, span), text: text(time) })).filter((x) => perDay || (x.at > 5 && x.at < (long ? 97 : 93)));
	});

	let tip = $state.raw<{ row: Row; part: Part; spot: Spot }>();
	function show(e: PointerEvent, row: Row) {
		const { share, spot } = pointAt(e);
		const at = row.span.from + share * (row.span.to - row.span.from);
		// Kurze Abschnitte sind schmaler als ein Finger: der nächste zählt, solange er nah ist
		const reach = (row.span.to - row.span.from) * 0.008;
		const part = row.parts.find((p) => phaseOf(p.state) !== 'off' && at >= p.from - reach && at <= p.to + reach) ?? row.parts.find((p) => at >= p.from && at < p.to);
		tip = part && { row, part, spot };
	}
	const ends = (p: Part) => {
		const day = (time: number) => (daysUntil(new Date(time), app.now) || perDay ? `${dayPast(time)}, ` : '');
		const sameDay = daysUntil(new Date(p.from), new Date(p.to)) === 0;
		return `${day(p.from)}${clock(p.from)} – ${p.to >= now - 1000 ? t('jetzt') : `${sameDay ? '' : day(p.to)}${clock(p.to)}`}`;
	};
	const height = $derived(Number(config.height) || 16);
</script>

<svelte:window onscrollcapture={() => (tip = undefined)} />
{#if config.head !== false}<h3>{config.title || t('Zeitbalken')}</h3>{/if}
{#if !ids.length}<div class="empty"><Icon name="mdi:chart-timeline" />{t('Wähle Geräte, z. B. Türen oder Schalter')}</div>
{:else if !data}<div class="empty">{failed ? t('Verlauf nicht verfügbar') : t('Lädt …')}</div>
{:else}
	<div class={['all', { side: config.names === 'side', perDay, bare: config.info === 'none' }]} style:--h="{height}px">
		{#each groups as g (g.id)}
			{#if perDay && (ids.length > 1 || config.head === false)}<button class="group cut" onclick={() => app.details(g.id)}><b>{g.name}</b></button>{/if}
			{#each g.rows as r (r.id + r.span.from * Number(perDay))}
				{const info = $derived(infoOf(r))}
				<div class="row">
					<button class="name" onclick={() => app.details(r.id)} aria-label="{r.label}: {info || word(r.id, r.parts.at(-1)?.state ?? '')}">
						{#if !perDay && config.icons !== false}<span class="icon"><Icon name={own(r.id)?.icon || iconOf(ha.get(r.id), r.id)} size={17} /></span>{/if}<span class="cut grow">{r.label}</span>
					</button>
					<!-- Zeigt nur Einzelheiten. Alles Wichtige steht daneben und im Fenster des Geräts. -->
					<div class="track" role="img" aria-label={r.parts.filter((p) => phaseOf(p.state) !== 'off').slice(-6).map((p) => `${word(r.id, p.state)} ${ends(p)}`).join(', ') || t('Nichts')} onpointermove={(e) => show(e, r)} onpointerdown={(e) => show(e, r)} onpointerleave={() => (tip = undefined)} onpointercancel={() => (tip = undefined)}>
						{#each axis as a (a.at)}<s style:left="{a.at}%"></s>{/each}
						{#each r.parts as p (p.from)}
							{const tone = $derived(toneOf(p.state, colors, r.color, r.seen, word(r.id, p.state)))}
							{#if tone || phaseOf(p.state) === 'gone'}<i class={{ gone: !tone, first: place(p.from, r.span) < 0.5, last: place(p.to, r.span) > 99.5 }} style:left="{place(p.from, r.span)}%" style:width="{place(p.to, r.span) - place(p.from, r.span)}%" style:background={tone}></i>{/if}
						{/each}
					</div>
					{#if config.info !== 'none'}<small class="info">{info}</small>{/if}
				</div>
			{/each}
		{/each}
		{#if axis.length}<div class="row axis" aria-hidden="true"><span class="name"></span><div class="marks">{#each axis as a (a.at)}<small class={{ start: a.at < 2, end: a.at > 98 }} style:left="{a.at}%">{a.text}</small>{/each}</div><small class="info"></small></div>{/if}
	</div>
	{#if tip}<Tip spot={tip.spot}><small>{ends(tip.part)}</small><b>{word(tip.row.id, tip.part.state)} · {duration((tip.part.to - tip.part.from) / 60_000)}</b></Tip>{/if}
{/if}

<style>
	.all {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 5px 12px;
		align-content: start;
		margin-top: 10px;
	}
	.row {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
	}
	.name {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		font-size: 13px;
		font-weight: 650;
	}
	.icon {
		display: grid;
		flex: none;
		color: var(--dim);
	}
	.info {
		text-align: right;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.track,
	.marks {
		position: relative;
		grid-column: 1 / -1;
		grid-row: 2;
	}
	.row + .row:not(.axis) {
		margin-top: 7px;
	}
	.group {
		grid-column: 1 / -1;
		font-size: 13px;
	}
	.row + .group {
		margin-top: 12px;
	}
	.track {
		height: var(--h);
		border-radius: min(8px, calc(var(--h) / 2));
		background: color-mix(in srgb, var(--fg) 9%, transparent);
		overflow: hidden;
		touch-action: pan-y;
	}
	.track i {
		position: absolute;
		inset-block: 0;
		min-width: 2px;
		border-radius: min(3px, calc(var(--h) / 4));
	}
	.first {
		border-start-start-radius: 0;
		border-end-start-radius: 0;
	}
	.last {
		border-start-end-radius: 0;
		border-end-end-radius: 0;
	}
	.gone {
		background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--fg) 22%, transparent) 0 3px, transparent 3px 7px);
	}
	.track s {
		position: absolute;
		inset-block: 0;
		width: 1px;
		background: color-mix(in srgb, var(--fg) 13%, transparent);
	}
	.marks {
		height: 15px;
		container-type: inline-size;
	}
	/* Zu schmal für alle Zeiten: jede zweite */
	@container (max-width: 150px) {
		.marks small:nth-child(even) {
			display: none;
		}
	}
	.marks small {
		position: absolute;
		font-size: 11px;
		translate: -50%;
	}
	.marks .start {
		translate: 0;
	}
	.marks .end {
		translate: -100%;
	}

	/* Namen links daneben, bei einem Balken je Tag immer: „Heute“ und „Mo“ sind kurz */
	.side,
	.perDay {
		grid-template-columns: fit-content(34%) minmax(36%, 1fr) auto;
	}
	.side .track,
	.side .marks,
	.perDay .track,
	.perDay .marks {
		grid-column: 2;
		grid-row: 1;
	}
	.side.bare .track,
	.side.bare .marks,
	.perDay.bare .track,
	.perDay.bare .marks {
		grid-column: 2 / -1;
	}
	.side .row + .row:not(.axis),
	.perDay .row + .row:not(.axis) {
		margin-top: 2px;
	}
	.perDay .name {
		font-weight: 550;
		font-size: 12px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .all {
		margin-top: 4px;
		gap: 3px 10px;
		--h: 12px !important;
	}
	:global([data-fit~='1']) .row + .row:not(.axis) {
		margin-top: 2px;
	}
	:global([data-fit~='2']) .name,
	:global([data-fit~='2']) .group {
		font-size: 11px;
	}
	:global([data-fit~='2']) .icon,
	:global([data-fit~='2']) .axis {
		display: none;
	}
	:global([data-fit~='2']) .all {
		gap: 1px 8px;
		--h: 9px !important;
	}
</style>
