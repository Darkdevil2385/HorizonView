<script lang="ts">
	import { cardDef } from '$cards/index';
	import { app, type Panel } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { guard } from '$lib/guard/guard.svelte';
	import { t } from '$lib/i18n';
	import { findCard } from '$lib/layout/tree';
	import Icon from '$lib/ui/Icon.svelte';
	import { CARD_TIPS, findTopics, FOR, TOPICS, type Topic } from './help';

	/** `from`: Bereich, aus dem die Hilfe geöffnet wurde. Seine Themen stehen vorn. */
	let { from }: { from?: Panel } = $props();
	let query = $state('');
	let open = $state('');
	const place = $derived(from?.kind === 'card' && app.dash ? findCard(app.dash, from.id) : undefined);
	const def = $derived(cardDef(place?.column.cards[place.index].type ?? ''));
	const near = $derived(((from?.kind === 'settings' && from.page ? TOPICS.filter((x) => x.page === from.page).map((x) => x.id) : FOR[from?.kind === 'card' && from.tab && from.tab !== 'content' ? `card ${from.tab}` : (from?.kind ?? '')]) ?? []).flatMap((id) => TOPICS.find((x) => x.id === id) ?? []));
	const hits = $derived(query.trim() ? findTopics(query, t) : []);
	const LABELS = { add: 'Karte hinzufügen', views: 'Seiten öffnen', settings: 'Einstellungen öffnen', report: 'Gerät melden' };
	async function go(x: Topic) {
		const to = x.go!;
		if (to === 'report') return void (app.panel = { kind: 'report', card: def?.type, from: { kind: 'help', from } });
		const columnId = app.view?.rows.at(-1)?.columns[0]?.id;
		await guard.edit(app.panel);
		if (!app.editing) return;
		if (to === 'settings') app.panel = { kind: 'settings', page: x.page, find: x.find, from: { kind: 'help', from } };
		else if (to !== 'add') app.panel = { kind: to };
		else app.panel = columnId ? { kind: 'add', columnId } : undefined;
	}
</script>

{#snippet list(topics: Topic[])}
	{#each topics as x (x.id)}
		<div class={['topic', { open: open === x.id }]}>
			<button type="button" class="flex" aria-expanded={open === x.id} onclick={() => (open = open === x.id ? '' : x.id)}><Icon name={x.icon} size={20} /><b class="grow">{t(x.title)}</b><Icon name={open === x.id ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} /></button>
			{#if open === x.id}
				<div class="text">
					{#each x.text as line (line)}<p>{t(line)}</p>{/each}
					{#if x.go && ha.isAdmin}<button type="button" class="btn" onclick={() => go(x)}>{t(LABELS[x.go])}<Icon name="mdi:arrow-right" size={17} /></button>{/if}
				</div>
			{/if}
		</div>
	{/each}
{/snippet}

<input class="field" type="search" placeholder={t('Wobei brauchst du Hilfe?')} aria-label={t('Hilfe durchsuchen')} bind:value={query} />
{#if query.trim()}
	{@render list(hits)}
	{#if !hits.length}<div class="empty"><Icon name="mdi:magnify" />{t('Dazu gibt es keine Hilfe. Versuche ein anderes Wort.')}</div>{/if}
{:else}
	{#if def}
		<section class="topic open tips">
			<div class="flex"><Icon name={def.icon} size={20} /><b class="grow">{t(def.name)}</b></div>
			<div class="text"><p>{t(def.help)}</p>{#each CARD_TIPS[def.type] ?? [] as tip (tip)}<p>{t(tip)}</p>{/each}</div>
		</section>
	{/if}
	{#if near.length}
		<h3>{t('Passt hierzu')}</h3>
		{@render list(near)}
		<h3>{t('Weitere Themen')}</h3>
	{/if}
	{@render list(TOPICS.filter((x) => !near.includes(x)))}
{/if}

<style>
	h3 {
		margin-top: 8px;
	}
	.topic {
		border-radius: 16px;
		background: var(--box);
	}
	.topic > .flex {
		width: 100%;
		min-height: 48px;
		gap: 11px;
		padding: 10px 14px;
		text-align: left;
		font-size: 13.5px;
	}
	.text {
		display: grid;
		justify-items: start;
		gap: 9px;
		padding: 0 14px 14px 45px;
		font-size: 13px;
		line-height: 1.5;
	}
	.text p {
		margin: 0;
	}
	.tips {
		border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
	}
</style>
