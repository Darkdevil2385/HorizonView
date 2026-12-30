<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { dayName, daysUntil, nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { arrange, dueDate, finished, quickAdds, type Item } from './items';
	let { config }: { config: Config } = $props();
	let items = $state.raw<Item[]>();
	let text = $state('');
	const id = $derived(String(config.entity ?? ''));
	$effect(() => {
		items = undefined;
		if (id) return ha.subscribe<{ items: Item[] }>({ type: 'todo/item/subscribe', entity_id: id }, (d) => (items = d.items ?? []));
	});
	const open = $derived((items ?? []).filter((i) => i.status !== 'completed'));
	const done = $derived((items ?? []).filter((i) => i.status === 'completed'));
	const todo = $derived(arrange(items ?? [], config.sort, config.only, app.now));
	const quick = $derived(items ? quickAdds(config.quick, items) : []);
	const shown = $derived([...todo.slice(0, Number(config.limit) || 50), ...(config.done === false ? [] : done.slice(0, 10))]);
	const target = $derived({ entity_id: id });
	function add(e: SubmitEvent) {
		e.preventDefault();
		const item = text.trim();
		if (!item) return;
		text = '';
		void app.call('todo.add_item', { item }, target).then((ok) => !ok && (text = item));
	}
	const put = (item: string) => {
		const old = finished(item, items ?? []);
		return old ? check(old) : app.call('todo.add_item', { item }, target);
	};
	const check = (i: Item) => app.call('todo.update_item', { item: i.uid, status: i.status === 'completed' ? 'needs_action' : 'completed' }, target);
</script>

<div class="between head"><h3 class="cut">{config.title || nameOf(ha.get(id), id) || t('Liste')}</h3><span class="flex"><small>{t('{n} offen', { n: open.length })}</small>{#if id}<button class="round s" aria-label={t('Liste bearbeiten')} title={t('Liste bearbeiten')} onclick={() => app.more('todo', config)}><Icon name="mdi:pencil-outline" /></button>{/if}</span></div>
{#if !id}
	<div class="empty"><Icon name="mdi:clipboard-check-outline" />{t('Wähle eine Liste')}</div>
{:else}
	{#if config.add !== false}<form class="flex" onsubmit={add}><input class="field" placeholder={t('Neuer Eintrag')} aria-label={t('Neuer Eintrag')} bind:value={text} /><button class="round" aria-label={t('Hinzufügen')} disabled={!text.trim()}><Icon name="mdi:plus" /></button></form>{/if}
	{#if quick.length}<div class="quick">{#each quick as q, n (n)}<button class="chip" aria-label={t('{item} hinzufügen', { item: q })} onclick={() => put(q)}><Icon name="mdi:plus" size={14} />{q}</button>{/each}</div>{/if}
	<div class={['list', { tiles: config.view === 'tiles', long: shown.length > 10 && config.view !== 'tiles' && !(Number(config.columns) > 1) }]} style:--n={Number(config.columns) || undefined}>
		{#each shown as i (i.uid)}
			{const date = $derived(dueDate(i))}
			<button class={['line', { done: i.status === 'completed' }]} role="checkbox" aria-checked={i.status === 'completed'} onclick={() => check(i)}>
				<Icon name={i.status === 'completed' ? 'mdi:checkbox-marked-circle' : 'mdi:checkbox-blank-circle-outline'} size={21} /><span class="grow text">{i.summary}{#if config.notes && i.description}<small class="note">{i.description}</small>{/if}</span>{#if date}<small class={{ late: i.status !== 'completed' && daysUntil(date, app.now) < 0 }}>{dayName(date, app.now)}</small>{/if}
			</button>
		{:else}<div class="empty">{items ? (config.only === 'today' && open.length ? t('Heute ist nichts fällig') : t('Alles erledigt')) : t('Lädt …')}</div>{/each}
	</div>
	{#if done.length && config.done !== false && config.clear !== false}<button class="btn" onclick={() => app.call('todo.remove_completed_items', {}, target)}><Icon name="mdi:broom" size={18} />{t('Erledigte entfernen')}</button>{/if}
{/if}

<style>
	.head {
		margin-bottom: 12px;
	}
	.head small {
		white-space: nowrap;
	}
	.list {
		flex: 1;
		margin: 8px 0;
		max-height: 360px;
		overflow-y: auto;
	}
	/* Ist die Karte höher als die Liste, wächst sie mit */
	.long {
		flex: 1 0 360px;
		height: 0;
		max-height: none;
	}
	.text {
		overflow-wrap: anywhere;
	}
	.note {
		display: block;
		white-space: pre-line;
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 9px;
	}
	/* Große Kacheln zum Antippen, z. B. beim Einkaufen */
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 112px), 1fr));
		grid-auto-rows: min-content;
		gap: 8px;
	}
	.list[style*='--n'] {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		grid-auto-rows: min-content;
		column-gap: 12px;
	}
	.tiles .line {
		flex-direction: column;
		justify-content: center;
		gap: 5px;
		min-height: 78px;
		padding: 9px;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--box);
		text-align: center;
	}
	.tiles .grow {
		flex: none;
		max-width: 100%;
	}
	.tiles .empty {
		grid-column: 1 / -1;
	}
	.tiles .done {
		opacity: 0.6;
	}
	.done {
		color: var(--dim);
	}
	.done .text {
		text-decoration: line-through;
	}
	.late {
		color: var(--bad);
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .list {
		flex: 1 1 0;
		max-height: none;
		min-height: 84px;
	}
	:global([data-fit]) .list + .btn {
		flex: none;
	}
	:global([data-fit~='1']) .head {
		margin-bottom: 6px;
	}
	:global([data-fit~='1']) .list {
		min-height: 60px;
		margin: 4px 0 0;
	}
	:global([data-fit~='1']) .list + .btn {
		display: none;
	}
	:global([data-fit~='1']) .quick {
		flex-wrap: nowrap;
		overflow-x: auto;
		scrollbar-width: none;
		margin-top: 5px;
	}
	:global([data-fit~='1']) .tiles .line {
		min-height: 50px;
		padding: 5px;
	}
	:global([data-fit~='2']) .quick,
	:global([data-fit~='2']) form {
		display: none;
	}
	:global([data-fit~='2']) .head {
		margin-bottom: 0;
	}
	:global([data-fit~='2']) .list {
		min-height: 26px;
	}
</style>
