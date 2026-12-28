<script lang="ts">
	import { cardDef } from '$cards/index';
	import { app } from '$lib/app.svelte';
	import { isVisible } from '$lib/frame';
	import { folds } from '$lib/fold.svelte';
	import { house } from '$lib/house.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { COLS, exact, UNIT } from '$lib/layout/free';
	import { card as newCard, column, duplicateCard, findCard, move, removeCard, row } from '$lib/layout/tree';
	import type { Card, Column, Row } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import { slide } from 'svelte/transition';
	import { fromAction } from 'svelte/attachments';
	import { dragHandle, dragHandleZone, TRIGGERS } from 'svelte-dnd-action';
	import { MediaQuery } from 'svelte/reactivity';
	import { flushSync } from 'svelte';
	import Bare from './Bare.svelte';
	import CardView from './CardView.svelte';
	import Free from './Free.svelte';

	const phone = new MediaQuery('max-width: 820px');
	const get = (id?: string) => ha.get(id);
	const shown = (cards: Card[]) => (app.editing ? cards : cards.filter((c) => isVisible(c, get, phone.current, house.moment) && !cardDef(c.type)?.hidden?.(c.config)));
	const view = $derived(app.view);
	/** Spalten, deren Karten gerade alle ausgeblendet sind, machen Platz */
	const columns = (r: Row) => (app.editing ? r.columns : r.columns.filter((c) => !c.cards.length || shown(c.cards).length));
	/** Stand vor dem Ziehen, für „Rückgängig“ */
	let before = '';
	type Drop = CustomEvent<{ items: Card[]; info: { trigger: string } }>;
	function consider(e: Drop, c: Column) {
		if (e.detail.info.trigger === TRIGGERS.DRAG_STARTED) before = JSON.stringify(app.dash);
		c.cards = e.detail.items;
	}
	function finalize(e: Drop, c: Column) {
		c.cards = e.detail.items;
		// Beim Wechsel der Spalte melden sich beide, gezählt wird einmal
		if (before && before !== JSON.stringify(app.dash)) {
			app.remember(before);
			before = '';
		}
	}
	const compact = (c: Column) => c.cards.length > 0 && c.cards.every((x) => cardDef(x.type)?.compact);
	const selected = $derived(app.panel?.kind === 'card' ? app.panel.id : undefined);
	/** Liegt die Karte in einem Stapel, ist er umrandet */
	const chosen = $derived((selected && app.dash && findCard(app.dash, selected)?.stack?.id) || selected);
	const WIDTHS = [0.5, 0.65, 0.8, 1, 1.3, 1.6, 2, 2.5, 3];
	const resize = (c: Column, by: number) => app.change(() => {
		const i = WIDTHS.reduce((best, w, n) => (Math.abs(w - c.width) < Math.abs(WIDTHS[best] - c.width) ? n : best), 0);
		c.width = WIDTHS[Math.min(WIDTHS.length - 1, Math.max(0, i + by))];
	});
	let board = $state<HTMLElement>();
	$effect(() => {
		if (selected) board?.querySelector(`[data-id="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
	});
	/**
	 * Frei anordnen: Jede Karte bekommt den Platz, den sie gerade hat, nichts springt.
	 * Gemessen wird ohne die Werkzeuge zum Bearbeiten, das sieht man nicht.
	 */
	function setFree(free: boolean) {
		if (!view || free === Boolean(view.free)) return;
		app.panel = undefined;
		const known = view.rows.some((r) => r.columns.some((c) => c.cards.some((x) => x.pos)));
		if (!free || known) return app.change(() => (view.free = free || undefined));
		app.editing = false;
		flushSync();
		const box = board!.getBoundingClientRect();
		const scale = box.width / board!.offsetWidth;
		const gap = parseFloat(getComputedStyle(board!).rowGap) * scale;
		const [colW, rowH] = [(box.width + gap) / COLS, UNIT * scale];
		const measured = new Map([...board!.querySelectorAll<HTMLElement>('[data-id]')].map((el) => {
			const r = el.getBoundingClientRect();
			const [x, y] = [exact((r.left - box.left) / colW), exact((r.top - box.top) / rowH)];
			return [el.dataset.id!, { x, y, w: Math.max(1, exact((r.right - box.left + gap) / colW - x)), h: Math.max(1, exact((r.bottom - box.top + gap) / rowH - y)) }];
		}));
		app.editing = true;
		app.change(() => {
			for (const r of view.rows) {
				for (const x of r.columns.flatMap((c) => c.cards)) if (measured.has(x.id)) x.pos = measured.get(x.id);
				const title = measured.get(r.id);
				if (r.title && title && r.columns[0]) {
					r.columns[0].cards.unshift({ ...newCard('text', { title: r.title, plain: true }), pos: title });
					delete r.title;
				}
			}
			view.free = true;
		});
	}
	const fill = $derived(view?.fill ?? Boolean(view?.free));
	const FOLDS = [['', 'Immer offen'], ['open', 'Aufklappbar, anfangs offen'], ['shut', 'Aufklappbar, anfangs zu'], ['phone', 'Aufklappbar, nur am Handy anfangs zu']] as const;
	const isOpen = (r: Row) => app.editing || folds.open(r, phone.current);
	const setFold = (r: Row, fold: string) => (folds.forget(r.id), app.change(() => (r.fold = (fold || undefined) as Row['fold'])));
	/** Zugeklappte Bereiche bekommen beim Ausfüllen keinen Platz ab */
	const tracks = $derived(!fill || app.editing || !view?.rows.some((r) => !isOpen(r)) ? undefined : view.rows.map((r) => (isOpen(r) ? 'auto' : 'max-content')).join(' '));
	const calm = $derived(app.dash?.look.effects === 'low' || matchMedia('(prefers-reduced-motion: reduce)').matches);
	/** Noch keine einzige Karte: auch eine Zeile mit leeren Spalten sieht sonst aus wie kaputt */
	const bare = $derived(!view?.rows.some((r) => r.columns.some((c) => c.cards.length)));
	/** Ein Tipp genügt: Platz für die erste Karte schaffen und die Auswahl öffnen */
	function first() {
		addRow(phone.current ? 1 : 3);
		app.panel = { kind: 'add', columnId: view!.rows[0].columns[0].id };
	}
	const addRow = (n: number) => app.change(() => view!.rows.push(row(Array.from({ length: n }, () => column()))));
</script>

{#if view}
	{#if app.editing}
		<div class="mode">
			<div class="seg">
				<button class={{ on: !view.free }} aria-pressed={!view.free} onclick={() => setFree(false)}>{t('In Zeilen')}</button>
				<button class={{ on: view.free }} aria-pressed={Boolean(view.free)} disabled={phone.current && !view.free} onclick={() => setFree(true)}>{t('Frei anordnen')}</button>
			</div>
			<button class={['chip', { on: fill }]} aria-pressed={fill} title={t('Karten bis an den Rand ziehen, wenn Platz frei ist')} onclick={() => app.change(() => ((view.fill = !fill), delete view.placed))}><Icon name="mdi:arrow-expand-all" size={16} />{t('Bildschirm ausfüllen')}</button>
			<button class="chip" onclick={() => app.tune('look', 'wall')}><Icon name="mdi:image-outline" size={16} />{t('Hintergrund')}</button>
			{#if view.free && !phone.current}<button class={['chip', { on: app.snap }]} aria-pressed={app.snap} title={t('Karten rasten an nahen Kanten ein. Alt-Taste beim Ziehen: einmal umgekehrt.')} onclick={() => app.setSnap(!app.snap)}><Icon name="mdi:magnet" size={16} />{t('Einrasten')}</button>{/if}
			<small>{view.free ? (phone.current ? t('Verschieben geht am größeren Bildschirm.') : t('Karte ziehen zum Verschieben, am Punkt unten rechts die Größe ändern. Pfeiltasten verschieben um einen Bildpunkt, mit Umschalt ändern sie die Größe.')) : t('Karten stehen in Zeilen und Spalten und füllen den Platz von selbst.')}</small>
		</div>
	{/if}
	{#if view.free}{#key view.id}<Free {view} phone={phone.current} />{/key}{:else}
	<div class={['board', { editing: app.editing, fill: fill && !app.editing }]} style:grid-template-rows={tracks} bind:this={board}>
		{#if bare && !(app.editing && view.rows.length)}<Bare onadd={first} />{/if}
		{#each bare && !app.editing ? [] : view.rows as r, i (r.id)}
			<section>
				{#if app.editing}
					<div class="bar">
						<input class="field" placeholder={t('Überschrift der Zeile (optional)')} value={r.title ?? ''} oninput={(e) => app.change(() => (r.title = e.currentTarget.value), `row-${r.id}`)} />
						{#if r.title}<span class="how"><Select label={t('Bereich aufklappen')} value={r.fold ?? ''} options={FOLDS.map(([v, l]) => [v, t(l)] as const)} onchange={(v) => setFold(r, v)} /></span>{/if}
						<button class="round s" aria-label={t('Zeile nach oben')} disabled={!i} onclick={() => app.change(() => move(view.rows, i, i - 1))}><Icon name="mdi:arrow-up" /></button>
						<button class="round s" aria-label={t('Zeile nach unten')} disabled={i === view.rows.length - 1} onclick={() => app.change(() => move(view.rows, i, i + 1))}><Icon name="mdi:arrow-down" /></button>
						<button class="btn" disabled={r.columns.length > 5} onclick={() => app.change(() => r.columns.push(column()))}><Icon name="mdi:table-column-plus-after" size={18} />{t('Spalte')}</button>
						<button class="round s" aria-label={t('Zeile löschen')} onclick={() => (r.columns.every((c) => !c.cards.length) || confirm(t('Zeile mit allen Karten löschen?'))) && app.change(() => view.rows.splice(i, 1))}><Icon name="mdi:trash-can-outline" /></button>
					</div>
				{:else if folds.can(r) && columns(r).length}
					<h2 class={['title', { shut: !isOpen(r) }]} data-id={r.id}><button class="fold" aria-expanded={isOpen(r)} onclick={() => folds.flip(r, phone.current)}>{r.title}<Icon name="mdi:chevron-down" size={24} /></button></h2>
				{:else if r.title && columns(r).length}<h2 class="title" data-id={r.id}>{r.title}</h2>{/if}
				{#if isOpen(r)}<div class="row" transition:slide={{ duration: calm || app.editing ? 0 : 220 }}>
					{#each columns(r) as c, n (c.id)}
						<div class={['column', { compact: compact(c) }]} style:--w={c.width}>
							{#if app.editing}
								<div class="between tools">
									<span class="flex">
										<button class="round s" aria-label={t('Spalte schmaler')} onclick={() => resize(c, -1)}><Icon name="mdi:minus" /></button>
										<small>{t('Breite')}</small>
										<button class="round s" aria-label={t('Spalte breiter')} onclick={() => resize(c, 1)}><Icon name="mdi:plus" /></button>
									</span>
									<span class="flex">
										{#if n}<button class="round s" aria-label={t('Spalte nach links')} onclick={() => app.change(() => move(r.columns, n, n - 1))}><Icon name="mdi:arrow-left" /></button>{/if}
										{#if r.columns.length > 1}<button class="round s" aria-label={t('Spalte löschen')} onclick={() => (!c.cards.length || confirm(t('Spalte mit allen Karten löschen?'))) && app.change(() => r.columns.splice(n, 1))}><Icon name="mdi:close" /></button>{/if}
									</span>
								</div>
								<div class="cards zone" {@attach fromAction(dragHandleZone, () => ({ items: c.cards, flipDurationMs: 160, type: 'card', centreDraggedOnCursor: true, dropTargetStyle: { outline: '2px dashed var(--accent)' } }))} onconsider={(e) => consider(e, c)} onfinalize={(e) => finalize(e, c)}>
									{#each c.cards as card (card.id)}
										<div class={['slot', { selected: chosen === card.id }]} data-id={card.id}>
											<!-- `inert`: beim Bearbeiten schaltet kein Tippen ein Gerät -->
											<div class="inner" inert><CardView {card} /></div>
											<button class="cover" aria-label={t('{name} bearbeiten', { name: t(cardDef(card.type)?.name ?? card.type) })} onclick={() => (app.panel = { kind: 'card', id: card.id })}></button>
											<div class="handle">
												<span class="round s" {@attach fromAction(dragHandle)} aria-label={t('Verschieben')}><Icon name="mdi:cursor-move" /></span>
												<button class="round s" aria-label={t('Kopieren')} onclick={() => app.change((d) => duplicateCard(d, card.id))}><Icon name="mdi:content-copy" /></button>
												<button class="round s" aria-label={t('Löschen')} onclick={() => (app.change((d) => removeCard(d, card.id)), chosen === card.id && (app.panel = undefined))}><Icon name="mdi:trash-can-outline" /></button>
											</div>
										</div>
									{/each}
								</div>
								<button class="add" onclick={() => (app.panel = { kind: 'add', columnId: c.id })}><Icon name="mdi:plus" />{t('Karte hinzufügen')}</button>
							{:else}
								<div class="cards">{#each shown(c.cards) as card (card.id)}<div class="slot" data-id={card.id}><CardView {card} /></div>{/each}</div>
							{/if}
						</div>
					{/each}
				</div>{/if}
			</section>
		{/each}
		{#if app.editing}
			<div class="glass rows"><b>{t('Neue Zeile')}</b>{#each [1, 2, 3, 4] as n (n)}<button class="btn" onclick={() => addRow(n)}><span class="shape">{#each { length: n } as _, x (x)}<i></i>{/each}</span>{n === 1 ? t('1 Spalte') : t('{n} Spalten', { n })}</button>{/each}</div>
		{/if}
	</div>
	{/if}
{/if}

<style>
	.board {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--gap);
	}
	.board.fill {
		flex: 1 0 auto;
	}
	.fill section {
		display: flex;
		flex-direction: column;
	}
	.fill .row {
		flex: 1 0 auto;
	}
	.mode {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
		margin-bottom: 16px;
	}
	.mode .seg {
		width: 260px;
	}
	.title {
		margin: 6px 4px 12px;
	}
	.shut {
		margin-bottom: 0;
	}
	.fold {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: 40px;
		font: inherit;
		letter-spacing: inherit;
		text-align: left;
	}
	.fold > :global(svg) {
		flex: none;
		opacity: 0.7;
		transition: rotate 0.2s;
	}
	.shut .fold > :global(svg) {
		rotate: -90deg;
	}
	.how {
		flex: 0 1 250px;
		min-width: 0;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--gap);
	}
	/* Spalten brechen um, sobald sie zu schmal würden. Extra Regeln fürs Handy braucht es so nicht. */
	.column {
		/* mal 10: unter 1 würde eine einzelne Spalte die Zeile nicht füllen */
		flex: calc(var(--w) * 10) 1 0;
		min-width: min(100%, 270px);
		display: flex;
		flex-direction: column;
	}
	.column.compact {
		min-width: min(calc(50% - var(--gap)), 165px);
	}
	.cards {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--gap);
	}
	.slot {
		position: relative;
		flex: 1 0 auto;
		display: flex;
		flex-direction: column;
		min-width: 0;
		container-type: inline-size;
	}
	.editing {
		gap: 26px;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 7px;
		margin-bottom: 10px;
	}
	.bar .field {
		flex: 1 1 200px;
		min-width: 0;
	}
	.tools {
		padding-bottom: 8px;
	}
	.zone {
		min-height: 60px;
		border-radius: var(--round);
	}
	.inner {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	.cover {
		position: absolute;
		inset: 0;
		z-index: 2;
		border-radius: var(--round);
		border: 2px dashed #8886;
	}
	.cover:hover {
		border-color: var(--accent);
	}
	.selected .cover {
		border: 2px solid var(--accent);
	}
	.handle {
		position: absolute;
		z-index: 3;
		top: 8px;
		right: 8px;
		display: flex;
		gap: 5px;
	}
	.handle .round {
		background: var(--rail);
		color: var(--fg);
		box-shadow: 0 2px 10px #0004;
	}
	/* Mit der Maus reicht es, die Knöpfe beim Zeigen zu sehen: Sonst verdecken sie Uhr und Überschrift */
	@media (hover: hover) {
		.handle {
			opacity: 0;
		}
		.slot:hover .handle,
		.slot:focus-within .handle,
		.selected .handle {
			opacity: 1;
		}
	}
	.add {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		min-height: 46px;
		margin-top: 10px;
		border-radius: 16px;
		border: 2px dashed #8886;
		font-weight: 650;
		font-size: 13px;
	}
	.add:hover {
		border-color: var(--accent);
	}
	.rows {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 9px;
		padding: 14px;
	}
	.shape {
		display: flex;
		gap: 2px;
		width: 26px;
		height: 14px;
	}
	.shape i {
		flex: 1;
		background: currentColor;
		border-radius: 2px;
		opacity: 0.7;
	}
</style>
