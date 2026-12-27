<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { fitter } from '$lib/layout/fit';
	import { titleOf } from '$lib/layout/title';
	import { screen } from '$lib/screen.svelte';
	import type { Card, Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import CardView from '../../shell/CardView.svelte';
	import { cardDef } from '../index';
	import { cardsIn, shownIn } from './shown.svelte';
	let { config }: { config: Config } = $props();

	const cards = $derived(app.editing ? cardsIn(config) : shownIn(config));
	const nav = $derived((config.nav || 'dots') as string);
	const tabs = $derived(nav.startsWith('tabs'));
	const above = $derived(nav === 'top' || nav === 'tabs');
	const name = (c: Card) => c.tab || titleOf(c) || t(cardDef(c.type)?.name ?? c.type);
	let pager = $state<HTMLElement>();
	let scrolled = $state(0);
	const at = $derived(Math.min(scrolled, Math.max(0, cards.length - 1)));
	/** Von einer Karte zur nächsten, in Bildpunkten */
	const step = () => {
		const [a, b] = [...(pager?.children ?? [])] as HTMLElement[];
		return a && b ? b.offsetLeft - a.offsetLeft : 0;
	};
	const read = () => {
		const by = step();
		if (by) scrolled = Math.round(pager!.scrollLeft / by);
	};
	function go(i: number) {
		const calm = prefersReducedMotion.current || app.dash?.look.effects === 'low';
		pager?.scrollTo({ left: ((i + cards.length) % cards.length) * step(), behavior: calm ? 'instant' : 'smooth' });
	}
	/** Zuletzt angefasst: Solange blättert nichts von selbst */
	let touched = $state(0);
	const touch = () => (touched = Date.now());
	$effect(() => {
		const [every, home] = [Number(config.every) || 0, Number(config.home) || 0];
		const last = touched;
		if (app.editing || cards.length < 2 || (!every && !home)) return;
		const wait = every ? Math.max(every * 1000, last + 30_000 - Date.now()) : home * 1000;
		if (!every && !at) return;
		const timer = setTimeout(() => (document.hidden ? touch() : go(every ? at + 1 : 0)), wait);
		return () => clearTimeout(timer);
	});
	/** Kommt oder geht eine Karte, bleibt die gezeigte stehen */
	let current: string | undefined;
	$effect(() => {
		const list = cards.map((c) => c.id);
		const place = current === undefined ? -1 : list.indexOf(current);
		if (place >= 0 && pager && step() && Math.round(pager.scrollLeft / step()) !== place && known !== list.join()) pager.scrollTo({ left: place * step(), behavior: 'instant' });
		known = list.join();
	});
	let known = '';
	$effect(() => {
		current = cards[at]?.id;
	});
	const fitted = $derived(fitter(Boolean(app.view?.free) && (app.dash?.look.complete ?? Boolean(screen.zoom.area))));
</script>

{#snippet bar()}
	{#if cards.length > 1 && nav !== 'none'}
		<div class={['bar', { tabs }]} role="group" aria-label={t('Karten im Stapel')}>
			{#each cards as c, i (c.id)}
				<button class={[tabs ? 'chip' : 'dot', { on: i === at }]} aria-label={name(c)} title={tabs ? undefined : name(c)} aria-current={i === at} onclick={() => (touch(), go(i))}>{#if tabs}<Icon name={cardDef(c.type)?.icon ?? 'mdi:card-outline'} size={17} /><span class="cut">{name(c)}</span>{/if}</button>
			{/each}
		</div>
	{/if}
{/snippet}

{#if cards.length}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="stack" onpointerdown={touch} onwheel={touch} onkeydown={touch}>
		{#if above}{@render bar()}{/if}
		<div class="window">
			<div class={['pager', { peek: config.peek && cards.length > 1 }]} bind:this={pager} onscroll={read}>
				{#each cards as c, i (c.id)}<div class="page" data-id={c.id} inert={i !== at && !config.peek} {@attach fitted}><CardView card={c} /></div>{/each}
			</div>
			{#if config.arrows !== false && cards.length > 1}
				<button class="round arrow" aria-label={t('Vorige Karte')} disabled={!at} onclick={() => (touch(), go(at - 1))}><Icon name="mdi:chevron-left" /></button>
				<button class="round arrow next" aria-label={t('Nächste Karte')} disabled={at === cards.length - 1} onclick={() => (touch(), go(at + 1))}><Icon name="mdi:chevron-right" /></button>
			{/if}
		</div>
		{#if !above}{@render bar()}{/if}
	</div>
{:else}<div class="glass empty"><Icon name="mdi:cards-outline" />{t('Noch keine Karten im Stapel')}</div>{/if}

<style>
	.stack,
	.window {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}
	.stack {
		gap: 9px;
	}
	.window {
		position: relative;
	}
	/* Rundum etwas Luft, sonst schnitte das Rollen den Schatten der Karten ab. Der Rand selbst fängt keine Klicks. */
	.pager {
		--air: 10px;
		flex: 1;
		display: flex;
		gap: calc(var(--air) * 2);
		min-height: 0;
		margin: calc(var(--air) * -1);
		padding: var(--air);
		overflow: auto hidden;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scroll-padding: var(--air);
		scrollbar-width: none;
		pointer-events: none;
	}
	.page {
		position: relative;
		flex: 0 0 100%;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		pointer-events: auto;
		scroll-snap-align: start;
		scroll-snap-stop: always;
		container-type: inline-size;
	}
	.page :global([data-card]) {
		min-height: 0;
	}
	.pager.peek {
		margin-right: 0;
		padding-right: 0;
	}
	.peek .page {
		flex-basis: calc(100% - 46px);
	}
	.bar {
		display: flex;
		justify-content: center;
		flex: none;
	}
	.bar.tabs {
		justify-content: flex-start;
		gap: 6px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.chip {
		flex: none;
		max-width: 190px;
	}
	/* Kleiner Punkt, große Fläche zum Tippen */
	.dot {
		display: grid;
		place-items: center;
		width: 26px;
		height: 20px;
	}
	.dot::after {
		content: '';
		width: 8px;
		height: 8px;
		border-radius: 8px;
		background: currentColor;
		opacity: 0.35;
		transition: 0.2s;
	}
	.dot.on::after {
		width: 20px;
		background: var(--accent);
		opacity: 1;
	}
	.arrow {
		position: absolute;
		top: calc(50% - 19px);
		left: 6px;
		z-index: 2;
		display: none;
		width: 38px;
		height: 38px;
		background: var(--rail);
		box-shadow: 0 2px 10px #0004;
	}
	.arrow.next {
		left: auto;
		right: 6px;
	}
	@media (hover: hover) {
		.window:hover .arrow:not(:disabled),
		.arrow:focus-visible {
			display: grid;
		}
	}
</style>
