<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { relative } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { notesOf, type Note } from '$lib/shared/shared';
	import { shared } from '$lib/shared/shared.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { ink, paperOf, tiltOf } from './paper';
	let { config }: { config: Config } = $props();
	$effect(shared.watch);
	const all = $derived(notesOf(shared.notes, String(config.board ?? '')));
	const list = $derived(all.slice(0, Number(config.limit) || 20));
	const write = $derived(config.add !== false);
	const sticky = $derived(!config.look);
	const open = (id = 'new') => app.more('notes', config, id);
	const foot = (n: Note) => [config.by !== false && n.by, config.when !== false && relative(new Date(n.at), app.now)].filter(Boolean).join(' · ');
</script>

{#if config.head !== false}
	<div class="between head"><h3 class="cut">{config.title || config.board || t('Pinnwand')}</h3>{#if write}<button class="round s" aria-label={t('Neuer Zettel')} title={t('Neuer Zettel')} onclick={() => open()}><Icon name="mdi:plus" /></button>{/if}</div>
{/if}
{#if list.length}
	<div class={['board', config.look || 'sticky', { hand: config.font === 'hand', bent: sticky && config.tilt !== false }]} style:--n={Number(config.columns) || undefined} style:--text="{Number(config.size) || (config.font === 'hand' ? 16 : 14)}px">
		{#each list as n (n.id)}
			{const paper = $derived(paperOf(n, config))}
			<!-- Ohne Schreiben ist der Zettel nur Text -->
			<svelte:element this={write ? 'button' : 'div'} class="note" style:--paper={paper} style:--ink={ink(paper)} style:--tilt="{tiltOf(n.id)}deg" onclick={write ? () => open(n.id) : undefined} role={write ? undefined : 'note'}>
				{#if n.pin}<span class="pin"><Icon name="mdi:pin" size={16} /></span>{/if}
				<span class="text">{n.text}</span>
				{#if foot(n)}<small class="cut foot">{foot(n)}</small>{/if}
			</svelte:element>
		{/each}
	</div>
	{#if all.length > list.length}<small class="more">{t('{n} weitere', { n: all.length - list.length })}</small>{/if}
{:else if write}<button class="empty" onclick={() => open()}><Icon name="mdi:note-plus-outline" />{shared.ready ? t('Noch kein Zettel. Tippe, um den ersten zu schreiben.') : t('Lädt …')}</button>
{:else}<div class="empty"><Icon name="mdi:note-outline" />{t('Kein Zettel')}</div>{/if}

<style>
	.head {
		margin-bottom: 12px;
	}
	.board {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 150px), 1fr));
		grid-auto-rows: max-content;
		align-content: start;
		gap: 12px;
		max-height: 480px;
		padding: 3px;
		overflow-y: auto;
	}
	.board[style*='--n'] {
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	.note {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
		font-size: var(--text);
		line-height: 1.35;
	}
	.text {
		flex: 1 0 auto;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	.hand .text {
		font-family: 'Segoe Print', 'Bradley Hand', 'Marker Felt', 'Comic Neue', 'Comic Sans MS', cursive;
	}
	.foot {
		font-size: 11px;
	}
	.pin {
		position: absolute;
		top: 7px;
		right: 8px;
	}
	.note:has(.pin) .text {
		padding-right: 16px;
	}
	.sticky .note {
		min-height: 92px;
		padding: 13px 13px 10px;
		border-radius: 4px 4px 16px 4px;
		background: linear-gradient(#ffffff2e, #0000000d), var(--paper);
		color: var(--ink);
		box-shadow: 0 5px 12px #00000038;
		transition: rotate 0.18s, translate 0.18s;
	}
	.sticky .foot {
		color: inherit;
		opacity: 0.72;
	}
	.bent .note {
		rotate: var(--tilt);
	}
	.sticky button.note:hover {
		rotate: 0deg;
		translate: 0 -2px;
	}
	.plain .note {
		padding: 12px 14px;
		border-radius: 16px;
		border-left: 4px solid var(--paper);
		background: var(--box);
	}
	.plain .pin,
	.list .pin {
		color: var(--accent);
	}
	.list {
		grid-template-columns: minmax(0, 1fr);
		gap: 0;
	}
	.list .note {
		gap: 2px;
		padding: 9px 4px 9px 14px;
	}
	.list .note::before {
		content: '';
		position: absolute;
		inset: 11px auto 11px 0;
		width: 4px;
		border-radius: 4px;
		background: var(--paper);
	}
	.list .note + .note {
		border-top: 1px solid var(--line);
	}
	.more {
		margin-top: 8px;
	}
	button.empty {
		width: 100%;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .board {
		flex: 1 1 0;
		min-height: 70px;
		max-height: none;
	}
	:global([data-fit~='1']) .head {
		margin-bottom: 6px;
	}
	:global([data-fit~='1']) .board {
		gap: 8px;
		min-height: 54px;
	}
	:global([data-fit~='1']) .list {
		gap: 0;
	}
	:global([data-fit~='1']) .sticky .note {
		min-height: 0;
		padding: 9px 10px 7px;
	}
	:global([data-fit~='2']) .foot,
	:global([data-fit~='2']) .more {
		display: none;
	}
	:global([data-fit~='2']) .head {
		margin-bottom: 3px;
	}
	:global([data-fit~='2']) .board {
		min-height: 30px;
	}
</style>
