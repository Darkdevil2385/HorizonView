<script lang="ts">
	import { cssPx } from '$lib/layout/cssPx';
	import { menuKey } from '$lib/menu/tree';
	import { cardDef } from '$cards/index';
	import { app } from '$lib/app.svelte';
	import { isVisible } from '$lib/frame';
	import { house } from '$lib/house.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { arrange, cardsOf, clamp, closeGaps, COLS, exact, fitWidth, rowHeight, settle, snap, UNIT, type Item } from '$lib/layout/free';
	import { fitter, smallest } from '$lib/layout/fit';
	import { screen } from '$lib/screen.svelte';
	import { column, duplicateCard, findCard, removeCard, row } from '$lib/layout/tree';
	import type { Card, Place, View } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { tick } from 'svelte';
	import CardView from './CardView.svelte';

	let { view, phone }: { view: View; phone: boolean } = $props();
	/** So nah rastet eine Kante ein, in Bildpunkten */
	const REACH = 5;
	type Mode = 'move' | 'e' | 's' | 'se';

	const small = (c: Card) => c.type === 'buttons' ? (c.config.buttons ?? []).length < 2 : Boolean(cardDef(c.type)?.compact);
	const cards = $derived(cardsOf(view));
	const byId = $derived(new Map(cards.map((c) => [c.id, c])));
	const fill = $derived(view.fill ?? true);
	/** Beim Bearbeiten gilt dieselbe Rechnung wie in der Ansicht: Was man sieht, bekommt man */
	const base = $derived(fill && !view.placed ? fitWidth(arrange(cards, small)) : arrange(cards, small));
	const list = $derived(base.filter((i) => app.editing || (isVisible(byId.get(i.id)!, (id) => ha.get(id), phone, house.moment) && !cardDef(byId.get(i.id)!.type)?.hidden?.(byId.get(i.id)!.config))));
	/** Höhe für die Karten: Fenster ohne Kopfzeile, Menü und Ränder. Die Werkzeuge zum Bearbeiten zählen nicht mit. */
	let space = $state(0);
	function measure(el: HTMLElement) {
		void [menuKey(app.dash?.look), app.dash?.look.scale];
		const height = screen.zoom.area?.height;
		const main = el.closest('main')!;
		const content = el.closest<HTMLElement>('.content')!;
		const header = content.firstElementChild as HTMLElement;
		const watch = new ResizeObserver(() => {
			const top = parseFloat(getComputedStyle(content).paddingTop);
			const head = (header.nextElementSibling as HTMLElement).offsetTop - header.offsetTop;
			const gap = grid ? -2 * parseFloat(getComputedStyle(grid).marginTop) : 0;
			space = (height ?? main.clientHeight) - head - top - (top - cssPx('--top') + cssPx('--bottom')) + gap - 1;
		});
		watch.observe(main);
		watch.observe(header);
		return () => watch.disconnect();
	}
	const rows = $derived(Math.max(0, ...base.map((i) => i.pos.y + i.pos.h)));
	/** Mit Zoom steht die Höhe der Karten fest, auch wenn unten welche dazukommen */
	const height = $derived(screen.zoom.area && view.placed && rows > view.placed * 1.02 ? view.placed : Math.max(rows, view.placed ?? 0));
	const wanted = $derived(fill ? rowHeight(height, space, view.fill) : UNIT);
	const fitted = $derived(fitter(app.dash?.look.complete ?? Boolean(screen.zoom.area)));
	/** Solange gezogen wird, bleibt die Zeilenhöhe stehen, sonst rutscht alles unter dem Finger weg */
	let held = $state<number>();
	const unit = $derived(held ?? wanted);
	let drag = $state.raw<Item>();
	const places = $derived(new Map((drag ? settle(base.map((i) => (i.id === drag!.id ? drag! : i)), drag.id) : base).map((i) => [i.id, i.pos])));

	let width = $state(0);
	/** Schmale Bildschirme zeigen die Karten untereinander, in derselben Reihenfolge */
	const stacked = $derived(width > 0 && width < (phone ? 700 : 420));
	const selected = $derived(app.panel?.kind === 'card' ? app.panel.id : undefined);
	/** Liegt die Karte in einem Stapel, ist er umrandet */
	const chosen = $derived((selected && app.dash && findCard(app.dash, selected)?.stack?.id) || selected);
	let grid = $state<HTMLElement>();
	let dragged = false;

	/** Von Hand gesetzt heißt: Breiten und Zeilenhöhe der Seite bleiben stehen, sonst wüchse eine verkleinerte Karte gleich wieder */
	function store(items: Item[], key = '', placed: number | undefined = height) {
		app.change(() => {
			items.forEach((i) => (byId.get(i.id)!.pos = i.pos));
			if (placed) view.placed = exact(placed);
			else delete view.placed;
		}, key);
	}
	const bottom = $derived(Math.max(0, ...list.map((i) => { const p = places.get(i.id)!; return p.y + p.h; })));
	const percent = (cols: number) => `${(cols / COLS) * 100}%`;
	const slotOf = (id: string) => grid?.querySelector<HTMLElement>(`[data-id="${id}"]`);
	/** So hoch muss die Karte mindestens sein, damit nichts abgeschnitten wird */
	function needed(id: string): number {
		const el = slotOf(id);
		return el ? Math.max(2, (smallest(el) + parseFloat(getComputedStyle(el).marginTop) * 2 + 1) / unit) : 2;
	}

	function start(e: PointerEvent, id: string, mode: Mode) {
		if (e.button || stacked || !grid) return;
		// Mit dem Finger verschieben die Griffe, sonst ließe sich die Seite nicht rollen
		if (mode === 'move' && e.pointerType === 'touch' && (e.currentTarget as HTMLElement).classList.contains('cover')) return;
		const from = places.get(id)!;
		const others = base.filter((i) => i.id !== id).map((i) => i.pos);
		const box = grid.getBoundingClientRect();
		const [colW, scale] = [box.width / COLS, box.width / grid.offsetWidth];
		const main = grid.closest('main')!;
		const scroll = main.scrollTop;
		const minH = mode === 'move' ? 2 : needed(id);
		const stop = new AbortController();
		dragged = false;
		let [fromX, fromY] = [e.clientX, e.clientY];
		if (mode !== 'move' || e.pointerType !== 'mouse') e.preventDefault();
		const on = (type: string, fn: (e: PointerEvent) => void) => window.addEventListener(type, fn as EventListener, { signal: stop.signal });
		on('pointermove', (m) => {
			const [dx, dy] = [m.clientX - fromX, m.clientY - fromY];
			if (!dragged) {
				if (Math.hypot(dx, dy) < (mode === 'move' ? 6 : 2)) return;
				// Ab hier zählt jeder Bildpunkt, ohne den Anlauf mitzurechnen
				[fromX, fromY] = [m.clientX, m.clientY];
			}
			dragged = true;
			held = unit;
			// Am Rand rollt die Seite mit, aber nur in die Richtung, in die gezogen wird
			if (m.clientY > window.innerHeight - 70 && m.clientY > fromY) main.scrollBy(0, 18);
			else if (m.clientY < 70 && m.clientY < fromY) main.scrollBy(0, -18);
			const [mx, my] = [m.clientX - fromX, m.clientY - fromY];
			const cols = mx / colW;
			const down = (my / scale + main.scrollTop - scroll) / unit;
			const next: Place =
				mode === 'move'
					? clamp({ ...from, x: from.x + cols, y: from.y + down })
					: clamp({ ...from, w: Math.min(COLS - from.x, from.w + (mode === 's' ? 0 : cols)), h: from.h + (mode === 'e' ? 0 : down) }, minH);
			const pos = app.snap === m.altKey ? next : snap(next, others, { move: mode === 'move', e: mode.includes('e') && mode !== 'move', s: mode.startsWith('s') }, [REACH / colW, REACH / unit]);
			drag = { id, pos: mode === 'move' ? pos : { ...pos, h: Math.max(minH, pos.h) } };
		});
		const end = async (cancel: boolean) => {
			stop.abort();
			if (!drag) return;
			if (!cancel) {
				await tick();
				// Schmaler heißt oft höher
				if (mode !== 'move') drag = { id, pos: { ...drag.pos, h: Math.max(drag.pos.h, needed(id)) } };
				store(settle(base.map((i) => (i.id === id ? drag! : i)), id));
			}
			drag = undefined;
			held = undefined;
		};
		on('pointerup', () => end(false));
		on('pointercancel', () => end(true));
	}
	function key(e: KeyboardEvent, id: string) {
		const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		if (!by || stacked || !grid) return;
		e.preventDefault();
		const p = places.get(id)!;
		// ein Bildpunkt je Druck
		const [cols, down] = [(by[0] * COLS) / grid.offsetWidth, by[1] / unit];
		const pos = e.shiftKey ? clamp({ ...p, w: Math.min(COLS - p.x, p.w + cols), h: p.h + down }, needed(id)) : clamp({ ...p, x: p.x + cols, y: p.y + down });
		store(settle(base.map((i) => (i.id === id ? { id, pos } : i)), id), `pos-${id}`);
	}
	const open = (id: string) => !dragged && (app.panel = { kind: 'card', id });
	function add() {
		if (!view.rows[0]?.columns[0]) app.change(() => view.rows.push(row([column()])));
		app.panel = { kind: 'add', columnId: view.rows.at(-1)!.columns[0].id };
	}
	$effect(() => {
		if (selected) slotOf(selected)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
	});
</script>

<div class="wrap" bind:clientWidth={width} {@attach measure}>
	<div class={['free', { stacked, editing: app.editing, dragging: drag }]} style:height={stacked || !list.length ? undefined : `${bottom * unit}px`} bind:this={grid}>
		{#each list as { id } (id)}
			{const c = $derived(byId.get(id))}
			{const p = $derived(places.get(id))}
			{#if c && p}
				<div class={['slot', { selected: chosen === id, moving: drag?.id === id, small: small(c) }]} data-id={id} style:left={stacked ? undefined : percent(p.x)} style:top={stacked ? undefined : `${p.y * unit}px`} style:width={stacked ? undefined : `calc(${percent(p.w)} - var(--gap))`} style:height={stacked ? undefined : `calc(${p.h * unit}px - var(--gap))`} {@attach stacked ? undefined : fitted}>
					{#if app.editing}
						<!-- `inert`: beim Bearbeiten schaltet kein Tippen ein Gerät -->
						<div class="inner" inert><CardView card={c} /></div>
						<button class="cover" aria-label={t('{name} bearbeiten', { name: t(cardDef(c.type)?.name ?? c.type) })} onpointerdown={(e) => start(e, id, 'move')} onkeydown={(e) => key(e, id)} onclick={() => open(id)}></button>
						<div class="handle">
							{#if !stacked}<button class="round s move" aria-label={t('Verschieben')} onpointerdown={(e) => start(e, id, 'move')} onkeydown={(e) => key(e, id)}><Icon name="mdi:cursor-move" /></button>{/if}
							<button class="round s" aria-label={t('Kopieren')} onclick={() => app.change((d) => duplicateCard(d, id))}><Icon name="mdi:content-copy" /></button>
							<button class="round s" aria-label={t('Löschen')} onclick={() => (app.change((d) => removeCard(d, id)), chosen === id && (app.panel = undefined))}><Icon name="mdi:trash-can-outline" /></button>
						</div>
						{#if drag?.id === id && grid}<span class="px">{Math.round((p.w / COLS) * grid.offsetWidth - parseFloat(getComputedStyle(grid).marginTop) * -2)} × {Math.round(p.h * unit - parseFloat(getComputedStyle(grid).marginTop) * -2)}</span>{/if}
						{#if !stacked}
							{#each ['e', 's', 'se'] as const as m (m)}<span class={['size', m]} role="presentation" onpointerdown={(e) => start(e, id, m)}></span>{/each}
						{/if}
					{:else}<CardView card={c} />{/if}
				</div>
			{/if}
		{:else}
			{#if !app.editing}<div class="glass empty">{t('Diese Seite ist noch leer.')} {t('Mit dem Stift oben rechts kannst du sie füllen.')}</div>{/if}
		{/each}
	</div>
</div>
{#if app.editing}
	<div class="foot">
		<button class="add" onclick={add}><Icon name="mdi:plus" />{t('Karte hinzufügen')}</button>
		{#if list.length}<button class="btn" title={t('Rückt alles zusammen und verteilt die Karten neu auf die ganze Breite')} onclick={() => store(closeGaps(fill ? fitWidth(base) : base), '', 0)}><Icon name="mdi:arrow-collapse-up" size={18} />{t('Lücken schließen')}</button>{/if}
	</div>
{/if}

<style>
	.wrap {
		flex: 1 0 auto;
		display: flex;
		flex-direction: column;
	}
	.free {
		position: relative;
		/* Fester Platz: Die Karte richtet sich nach ihm, nicht umgekehrt */
		margin: calc(var(--gap) / -2);
	}
	.free > .empty {
		margin: calc(var(--gap) / 2);
	}
	.slot {
		position: absolute;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		margin: calc(var(--gap) / 2);
		container-type: inline-size;
	}
	.slot :global([data-card]) {
		min-height: 0;
	}
	.stacked {
		display: flex;
		flex-wrap: wrap;
	}
	.stacked .slot {
		position: relative;
		flex: 1 0 calc(100% - var(--gap));
	}
	.stacked .small {
		flex-basis: calc(50% - var(--gap));
	}
	.dragging {
		user-select: none;
		cursor: grabbing;
	}
	.px {
		position: absolute;
		z-index: 5;
		inset: auto auto 8px 8px;
		padding: 3px 9px;
		border-radius: 9px;
		background: var(--rail);
		font-size: 12px;
		font-weight: 650;
		pointer-events: none;
	}
	.moving {
		z-index: 5;
		opacity: 0.85;
	}
	.inner {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.cover {
		position: absolute;
		inset: 0;
		z-index: 2;
		border-radius: var(--round);
		border: 2px dashed #8886;
		cursor: grab;
	}
	.stacked .cover {
		cursor: pointer;
	}
	.dragging .cover {
		cursor: grabbing;
	}
	.cover:hover,
	.moving .cover {
		border-color: var(--accent);
	}
	.selected .cover {
		border: 2px solid var(--accent);
	}
	.handle {
		position: absolute;
		z-index: 3;
		top: 6px;
		right: 6px;
		display: flex;
		gap: 4px;
	}
	.handle .round {
		background: var(--rail);
		color: var(--fg);
		box-shadow: 0 2px 10px #0004;
	}
	.move {
		cursor: grab;
		touch-action: none;
	}
	/* Mit der Maus reicht es, die Knöpfe beim Zeigen zu sehen. Kleine Karten bleiben so lesbar. */
	@media (hover: hover) {
		.handle {
			opacity: 0;
		}
		.slot:hover .handle,
		.slot:focus-within .handle,
		.selected .handle {
			opacity: 1;
		}
		.dragging .handle {
			opacity: 0;
		}
	}
	.size {
		position: absolute;
		z-index: 4;
		touch-action: none;
	}
	.size.e {
		top: 40px;
		bottom: 18px;
		right: -8px;
		width: 16px;
		cursor: ew-resize;
	}
	.size.s {
		left: 18px;
		right: 18px;
		bottom: -8px;
		height: 16px;
		cursor: ns-resize;
	}
	.size.se {
		right: -6px;
		bottom: -6px;
		width: 26px;
		height: 26px;
		cursor: nwse-resize;
	}
	.size.se::after {
		content: '';
		position: absolute;
		inset: 6px;
		border-radius: 50%;
		background: var(--accent);
		border: 2px solid var(--rail);
	}
	.foot {
		display: flex;
		gap: 10px;
		margin-top: 24px;
	}
	.add {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		min-height: 46px;
		border-radius: 16px;
		border: 2px dashed #8886;
		font-weight: 650;
		font-size: 13px;
	}
	.add:hover {
		border-color: var(--accent);
	}
</style>
