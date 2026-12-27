<script lang="ts">
	import { cardDef, cards } from '$cards/index';
	import type { Group } from '$cards/types';
	import { app } from '$lib/app.svelte';
	import { customDefs } from '$lib/custom.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
		import { allCards, card as makeCard, listOf } from '$lib/layout/tree';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import OfferTile from './Offer.svelte';
	import { offer, offersFor, unusedFirst, type Fit, type Offer } from './offers';
	import { searchEntities } from './search';
	let { columnId }: { columnId: string } = $props();

	let query = $state('');
	let device = $state('');
	const GROUPS = ['Übersicht', 'Steuern', 'Medien', 'Haushalt', 'Energie', 'Sicherheit', 'Freies'] as const;
	/** Die neue Karte kommt in einen Stapel */
	const stacked = $derived(Boolean(app.dash?.views.flatMap(allCards).some((c) => c.id === columnId)));
	const offered = $derived([...cards.filter((c) => c.type !== 'legacy' && c.type !== 'custom' && !(stacked && c.type === 'stack')), ...customDefs(cardDef('custom')!)]);
	const found = $derived(offered.filter((c) => `${t(c.name)} ${t(c.help)} ${c.words ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())));
	const devices = $derived.by(() => {
		const q = query.trim();
		return q.length > 1 ? untrack(() => searchEntities(q, undefined, undefined, 25)) : [];
	});
	const matches = $derived(device ? untrack(() => offersFor(device, offered)) : []);
	const offers = $derived.by(() => {
		const all = offered;
		return untrack(() => all.map(offer));
	});
	const used = untrack(() => new Set(app.dash?.views.flatMap(allCards).map((c) => c.type)));
	/** Eine Art von Karten, leer heißt alle */
	let group = $state<Group | ''>('');
	const shown = $derived(unusedFirst(offers.filter((o) => !group || o.def.group === group), used));
	const part = (fit: Fit) => shown.filter((o) => o.fit === fit);
	const hits = $derived(offers.filter((o) => found.includes(o.def)));
	function add({ def, config }: Offer) {
		const card = makeCard(def.type, JSON.parse(JSON.stringify(config)));
		app.change((d) => listOf(d, columnId)?.push(card));
		app.panel = { kind: 'card', id: card.id };
	}
</script>

{#snippet tiles(list: Offer[], fresh = false)}<div class="tiles">{#each list as o (o.def.type + o.def.name)}<OfferTile offer={o} used={!fresh && o.fit === 'ready' && used.has(o.def.type)} onpick={() => add(o)} />{/each}</div>{/snippet}
{#snippet cardHits()}<span class="label">{t('Karten')}</span>{@render tiles(hits)}{/snippet}

{#if device}
	<button class="flex" onclick={() => (device = '')}><Icon name="mdi:arrow-left" /><b class="cut">{nameOf(ha.get(device), device)}</b></button>
	<small>{t('So kannst du es zeigen:')}</small>
	{@render tiles(matches, true)}
{:else}
	<input class="field" type="search" placeholder={t('Gerät oder Karte suchen, z. B. Stehlampe')} aria-label={t('Suche')} bind:value={query} />
	{#if query.trim()}
		<!-- Eine Reihe Karten darf vorn stehen, mehr verdrängten die Geräte -->
		{#if hits.length && hits.length < 3}{@render cardHits()}{/if}
		{#if devices.length}
			<span class="label">{t('Geräte')}</span>
			<div>{#each devices as h (h.id)}<button class="line" onclick={() => (device = h.id)}><Icon name={iconOf(h.entity, h.id)} size={20} /><span class="grow"><b class="cut">{h.name}</b><small class="cut">{h.area || h.id}</small></span><small class="cut">{stateText(h.entity)}</small></button>{/each}</div>
		{/if}
		{#if hits.length > 2}{@render cardHits()}{/if}
		{#if !devices.length && !hits.length}<div class="empty">{t('Nichts gefunden')}</div>{/if}
	{:else}
		<div class="groups">{#each ['', ...GROUPS] as const as g (g)}<button class={['chip', { on: group === g }]} aria-pressed={group === g} onclick={() => (group = g)}>{g ? t(g) : t('Alle')}</button>{/each}</div>
		{#if part('ready').length}<span class="label">{t('Passt zu deinen Geräten')}</span>{@render tiles(part('ready'))}{/if}
		{#if part('free').length}<span class="label">{t('Frei gestaltbar')}</span>{@render tiles(part('free'))}{/if}
		{#if part('missing').length}
			<details>
				<summary><b>{t('Noch kein passendes Gerät')}</b> <small>{part('missing').length}</small></summary>
				{#each part('missing') as o (o.def.type + o.def.name)}<button class="line" onclick={() => add(o)}><Icon name={o.def.icon} size={20} /><span class="grow"><b class="cut">{t(o.def.name)}</b><small>{t(o.def.help)}</small></span></button>{/each}
			</details>
		{/if}
	{/if}
{/if}

<style>
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
		gap: 10px;
	}
	.groups {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.grow > * {
		display: block;
	}
	.label {
		margin-top: 8px;
	}
	summary {
		padding: 8px 0;
		cursor: pointer;
	}
</style>
