<script lang="ts">
	import { getContext } from 'svelte';
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { cardsOf } from '$lib/layout/free';
	import { titleOf } from '$lib/layout/title';
	import { findCard, move, putInside, removeCard } from '$lib/layout/tree';
	import type { Card, Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';
	import { cardDef } from '../index';
	import { cardsIn } from './shown.svelte';
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();

	const stack = getContext<() => Card | undefined>('card');
	const id = $derived(stack?.()?.id ?? '');
	const cards = $derived(cardsIn(config));
	const kind = (c: Card) => t(cardDef(c.type)?.name ?? c.type);
	const view = $derived(app.dash && findCard(app.dash, id)?.view);
	/** Karten derselben Seite, die man hineinlegen kann */
	const others = $derived((view ? cardsOf(view) : []).filter((c) => c.id !== id && c.type !== 'stack'));
</script>

<div class="list">
	{#each cards as c, i (c.id)}
		<div class="item">
			<button class="flex grow open" aria-label={t('{name} bearbeiten', { name: kind(c) })} onclick={() => (app.panel = { kind: 'card', id: c.id })}><Icon name={cardDef(c.type)?.icon ?? 'mdi:card-outline'} size={20} /><span class="grow"><b class="cut">{kind(c)}</b><small class="cut">{titleOf(c)}</small></span><Icon name="mdi:pencil-outline" size={18} /></button>
			<div class="flex tools">
				{#if String(config.nav ?? '').startsWith('tabs')}<input class="field" aria-label={t('Name auf dem Reiter')} placeholder={titleOf(c) || kind(c)} value={c.tab ?? ''} oninput={(e) => { const text = e.currentTarget.value; change((x) => { const to = x.cards[i] as Card; if (text.trim()) to.tab = text; else delete to.tab; }, `tab-${c.id}`); }} />{/if}
				<button class="round s" aria-label={t('Nach oben')} disabled={!i} onclick={() => change((x) => move(x.cards, i, i - 1))}><Icon name="mdi:arrow-up" /></button>
				<button class="round s" aria-label={t('Nach unten')} disabled={i === cards.length - 1} onclick={() => change((x) => move(x.cards, i, i + 1))}><Icon name="mdi:arrow-down" /></button>
				<button class="round s" aria-label={t('Löschen')} onclick={() => app.change((d) => removeCard(d, c.id))}><Icon name="mdi:trash-can-outline" /></button>
			</div>
		</div>
	{/each}
	<button class="btn" onclick={() => (app.panel = { kind: 'add', columnId: id })}><Icon name="mdi:plus" size={18} />{t('Neue Karte in den Stapel')}</button>
	{#if others.length}<Select label={t('Karte von dieser Seite hineinlegen')} placeholder={t('Karte von dieser Seite hineinlegen …')} value="" options={others.map((c) => [c.id, [kind(c), titleOf(c)].filter(Boolean).join(' · ')] as const)} onchange={(card) => app.change((d) => putInside(d, card, id))} />{/if}
</div>

<style>
	.list {
		display: grid;
		gap: 9px;
	}
	.item {
		display: grid;
		gap: 8px;
		padding: 10px 12px;
		border-radius: 16px;
		background: var(--box);
	}
	.tools {
		justify-content: flex-end;
	}
	.open {
		text-align: left;
	}
	.open .grow > * {
		display: block;
	}
	.field {
		flex: 1;
		min-width: 0;
	}
</style>
