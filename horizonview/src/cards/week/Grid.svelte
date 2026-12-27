<script lang="ts">
	/** Der Plan als Balken über den Tag, je Wochentag eine Zeile. Mit `onchange` lässt er sich zeichnen. */
	import { app } from '$lib/app.svelte';
	import { number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { WEEKDAY_LABEL, WEEKDAYS } from '$lib/timers';
	import { clockText, dayOf, drawn, FULL, gaps, inOrder, moved, resized, type Block, type Kind } from '$lib/week';
	import { toneOf } from './tone';

	interface Props {
		blocks: Block[];
		kind: Kind;
		color?: string;
		/** Nur diese Tage, sonst alle */
		days?: number[];
		/** Womit eine neue Zeit anfängt */
		level?: number;
		selected?: Block;
		muted?: boolean;
		onchange?: (blocks: Block[]) => void;
	}
	let { blocks, kind, color, days = [0, 1, 2, 3, 4, 5, 6], level, selected = $bindable(), muted, onchange }: Props = $props();
	const today = $derived(dayOf(app.now));
	const minute = $derived(app.now.getHours() * 60 + app.now.getMinutes());
	const unit = $derived(kind === 'climate' ? '°' : ' %');
	const says = (b: Block) => (b.level === undefined ? '' : `${number(b.level)}${unit}`);
	const about = (b: Block) => [`${t(WEEKDAY_LABEL[WEEKDAYS[b.day]])} ${clockText(b.from)} – ${clockText(b.to)}`, says(b)].filter(Boolean).join(', ');

	type Drag = { mode: 'new' | 'move' | 'from' | 'to'; day: number; start: number; x: number; block?: Block; live: boolean; step: number };
	let drag = $state.raw<Drag>();
	/** Beim Ziehen zeigt der Balken schon das Ergebnis, gespeichert wird beim Loslassen */
	let ghost = $state.raw<Block>();
	const shown = (day: number) => {
		const list = blocks.filter((b) => b.day === day && b !== drag?.block);
		return ghost?.day === day ? [...list, ghost] : drag?.block?.day === day ? [...list, drag.block] : list;
	};
	const LEAST = 15;
	const at = (e: PointerEvent, track: HTMLElement) => {
		const r = track.getBoundingClientRect();
		return Math.min(FULL, Math.max(0, ((e.clientX - r.left) / r.width) * FULL));
	};
	const snap = (n: number, step: number) => Math.round(n / step) * step;
	const replace = (old: Block | undefined, next: Block) => {
		onchange?.(inOrder([...blocks.filter((b) => b !== old), next]));
		selected = next;
	};

	function down(e: PointerEvent & { currentTarget: HTMLElement }, day: number) {
		if (!onchange || e.button) return;
		const el = (e.target as HTMLElement).closest<HTMLElement>('[data-from]');
		const block = el ? blocks.find((b) => b.day === day && b.from === Number(el.dataset.from)) : undefined;
		const edge = (e.target as HTMLElement).dataset.edge as 'from' | 'to' | undefined;
		// Auf schmalen Balken wären Viertelstunden kaum zu treffen
		const step = e.currentTarget.getBoundingClientRect().width > 560 ? 15 : 30;
		drag = { mode: !block ? 'new' : (edge ?? 'move'), day, start: at(e, e.currentTarget), x: e.clientX, block, live: false, step };
		e.currentTarget.setPointerCapture(e.pointerId);
	}
	function go(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (!drag || (!drag.live && Math.abs(e.clientX - drag.x) < 5)) return;
		if (!drag.live) drag = { ...drag, live: true };
		const now = at(e, e.currentTarget);
		const { block: b, mode, step, day, start } = drag;
		if (!b) {
			const range = drawn(blocks, day, snap(start, step), snap(now, step)) ?? drawn(blocks, day, start, snap(now, step));
			ghost = range && range.to - range.from >= LEAST ? { day, ...range, ...(level === undefined ? {} : { level }) } : undefined;
		} else if (mode === 'move') {
			const from = moved(blocks, b, snap(b.from + now - start, step));
			ghost = { ...b, from, to: from + b.to - b.from };
		} else if (mode === 'from' || mode === 'to') ghost = { ...b, [mode]: resized(blocks, b, mode, snap(now, step), LEAST) };
	}
	function up() {
		if (!drag) return;
		const { block, live, day, start } = drag;
		if (live && ghost) replace(block, ghost);
		else if (block) selected = block;
		else if (!live) {
			// Antippen: zwei Stunden, oder was in die Lücke passt
			const hour = Math.floor(start / 60) * 60;
			const [a, z] = gaps(blocks, day).find(([x, y]) => start >= x && start < y) ?? [0, 0];
			const from = Math.max(a, Math.min(hour, z - 120));
			if (z - a >= LEAST) replace(undefined, { day, from, to: Math.min(z, from + 120), ...(level === undefined ? {} : { level }) });
		}
		cancel();
	}
	const cancel = () => (drag = ghost = undefined);
	function key(e: KeyboardEvent, b: Block) {
		if (!onchange) return;
		const by = { ArrowLeft: -15, ArrowRight: 15 }[e.key];
		if (by) {
			e.preventDefault();
			const next = e.shiftKey ? { ...b, to: resized(blocks, b, 'to', b.to + by, LEAST) } : { ...b, from: moved(blocks, b, b.from + by), to: 0 };
			if (!e.shiftKey) next.to = next.from + b.to - b.from;
			replace(b, next);
		} else if (e.key === 'Delete' || e.key === 'Backspace') {
			e.preventDefault();
			onchange(blocks.filter((x) => x !== b));
			selected = undefined;
		}
	}
	const same = (b: Block) => Boolean(selected && b.day === selected.day && b.from === selected.from);
</script>

<div class={['grid', { muted, edit: onchange, single: days.length === 1 }]} style:--n={days.length}>
	{#each days as day (day)}
		{#if days.length > 1}<span class={['day', { today: day === today }]}>{t(WEEKDAY_LABEL[WEEKDAYS[day]])}</span>{/if}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="track" onpointerdown={(e) => down(e, day)} onpointermove={go} onpointerup={up} onpointercancel={cancel}>
			{#each [6, 12, 18] as h (h)}<i class="hour" style:left="{(h / 24) * 100}%"></i>{/each}
			{#each shown(day) as b, i (i)}
				{const tone = $derived(toneOf(kind, b.level, color))}
				{const wide = $derived(b.to - b.from)}
				<svelte:element this={onchange ? 'button' : 'span'} class={['block', { on: same(b), live: b === ghost }]} data-from={b.from} style:left="{(b.from / FULL) * 100}%" style:width="{(wide / FULL) * 100}%" style:--tone={tone.back} style:--ink={tone.ink} title={about(b)} aria-label={onchange ? about(b) : undefined} role={onchange ? 'button' : 'img'} tabindex={onchange ? 0 : undefined} onkeydown={(e: KeyboardEvent) => key(e, b)} onfocus={() => onchange && !drag && (selected = b)}>
					{#if b === ghost}<b class="time">{clockText(b.from)} – {clockText(b.to)}</b>{/if}
					<span class="says">{says(b)}</span>
					{#if onchange}<i class="edge" data-edge="from"></i><i class="edge end" data-edge="to"></i>{/if}
				</svelte:element>
			{/each}
			{#if day === today}<i class="now" style:left="{(minute / FULL) * 100}%"></i>{/if}
		</div>
	{/each}
	{#if days.length > 1}<span></span>{/if}
	<div class="scale">{#each [0, 6, 12, 18, 24] as h (h)}<small style:left="{(h / 24) * 100}%">{h}</small>{/each}</div>
</div>

<style>
	.grid {
		display: grid;
		flex: 1;
		grid-template-columns: auto minmax(0, 1fr);
		grid-template-rows: repeat(var(--n), minmax(24px, 1fr)) auto;
		gap: 5px 9px;
	}
	.grid.single {
		grid-template-columns: minmax(0, 1fr);
	}
	.edit {
		grid-template-rows: repeat(var(--n), 36px) auto;
		gap: 7px 10px;
	}
	.day {
		align-self: center;
		font-size: 12px;
		font-weight: 650;
		color: var(--dim);
	}
	.today {
		color: var(--fg);
		font-weight: 800;
	}
	.track {
		position: relative;
		border-radius: 9px;
		background: var(--box);
	}
	.edit .track {
		cursor: crosshair;
		/* Hoch und runter rollt weiter das Fenster */
		touch-action: pan-y;
		user-select: none;
	}
	.hour {
		position: absolute;
		inset-block: 4px;
		width: 1px;
		background: var(--line);
	}
	.block {
		position: absolute;
		container-type: inline-size;
		inset-block: 0;
		display: grid;
		place-items: center;
		min-height: 0;
		padding: 0;
		border: 0;
		border-radius: 8px;
		overflow: hidden;
		background: var(--tone);
		color: var(--ink);
		font-size: 11.5px;
		font-weight: 750;
		transition: opacity 0.2s;
	}
	.muted .block {
		opacity: 0.4;
	}
	.edit .block {
		cursor: grab;
		overflow: visible;
	}
	.edit .block:active {
		cursor: grabbing;
	}
	.on,
	.live {
		z-index: 1;
		box-shadow: 0 0 0 2px var(--sheet), 0 0 0 4px var(--fg);
	}
	.says {
		pointer-events: none;
		white-space: nowrap;
	}
	/* Kurze Zeiten auf schmalen Bildschirmen: Die Farbe sagt es auch */
	@container (max-width: 33px) {
		.says {
			display: none;
		}
	}
	.time {
		position: absolute;
		z-index: 2;
		bottom: calc(100% + 7px);
		left: 50%;
		padding: 4px 9px;
		border-radius: 9px;
		background: var(--fg);
		color: var(--rail);
		font-size: 12px;
		white-space: nowrap;
		transform: translateX(-50%);
		pointer-events: none;
	}
	/* Zum Greifen breiter als zu sehen */
	.edge {
		position: absolute;
		inset-block: 0;
		left: -9px;
		width: 20px;
		cursor: ew-resize;
	}
	.edge.end {
		left: auto;
		right: -9px;
	}
	.edge::after {
		content: '';
		position: absolute;
		top: 28%;
		bottom: 28%;
		left: 12px;
		width: 3px;
		border-radius: 3px;
		background: var(--ink);
		opacity: 0;
	}
	.edge.end::after {
		left: 5px;
	}
	.on .edge::after,
	.block:hover .edge::after {
		opacity: 0.6;
	}
	.now {
		position: absolute;
		z-index: 1;
		inset-block: -2px;
		width: 2px;
		margin-left: -1px;
		border-radius: 2px;
		background: var(--fg);
		box-shadow: 0 0 0 1px #0006;
		pointer-events: none;
	}
	.scale {
		position: relative;
		align-self: start;
		height: 13px;
	}
	.scale small {
		position: absolute;
		font-size: 10.5px;
		line-height: 13px;
		transform: translateX(-50%);
	}
	.scale small:first-child {
		transform: none;
	}
	.scale small:last-child {
		transform: translateX(-100%);
	}
	:global([data-fit~='1']) .grid:not(.edit) {
		grid-template-rows: repeat(var(--n), minmax(15px, 1fr)) auto;
		gap: 3px 7px;
	}
	:global([data-fit~='2']) .grid:not(.edit) .says {
		display: none;
	}
	:global([data-fit~='3']) .grid:not(.edit) {
		grid-template-rows: repeat(var(--n), minmax(9px, 1fr));
	}
	:global([data-fit~='3']) .grid:not(.edit) .scale {
		display: none;
	}
</style>
