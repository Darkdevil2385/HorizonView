<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { dayName, daysUntil } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { dueDate, type Item } from './items';

	/** Ganze Liste mit Umbenennen, Datum, Reihenfolge und Löschen */
	let { config }: { config: Config } = $props();
	const id = $derived(String(config.entity ?? ''));
	const features = $derived(Number(ha.get(id)?.attributes.supported_features ?? 0));
	const target = $derived({ entity_id: id });
	let items = $state.raw<Item[]>();
	$effect(() => (id ? ha.subscribe<{ items: Item[] }>({ type: 'todo/item/subscribe', entity_id: id }, (d) => (items = d.items ?? [])) : undefined));
	const open = $derived((items ?? []).filter((i) => i.status !== 'completed'));
	const done = $derived((items ?? []).filter((i) => i.status === 'completed'));
	let picked = $state('');
	let text = $state('');

	const update = (i: Item, data: Record<string, unknown>) => app.call('todo.update_item', { item: i.uid, ...data }, target);
	async function add(e: SubmitEvent) {
		e.preventDefault();
		const item = text.trim();
		if (item && (await app.call('todo.add_item', { item }, target))) text = '';
	}
	async function move(n: number, by: number) {
		const order = open.filter((_, i) => i !== n);
		const before = order[n + by - 1];
		try {
			await ha.send({ type: 'todo/item/move', entity_id: id, uid: open[n].uid, ...(before ? { previous_uid: before.uid } : {}) });
		} catch (error) {
			app.say((error as Error)?.message || t('Das hat nicht geklappt'), true);
		}
	}
</script>

<form class="flex" onsubmit={add}><input class="field" placeholder={t('Neuer Eintrag')} aria-label={t('Neuer Eintrag')} bind:value={text} /><button class="round" aria-label={t('Hinzufügen')} disabled={!text.trim()}><Icon name="mdi:plus" /></button></form>
<section class="glass sheet">
	{#each [...open, ...done] as i, n (i.uid)}
		{const checked = $derived(i.status === 'completed')}
		{const date = $derived(dueDate(i))}
		<div class="line">
			<button role="checkbox" aria-checked={checked} aria-label={i.summary} onclick={() => update(i, { status: checked ? 'needs_action' : 'completed' })}><Icon name={checked ? 'mdi:checkbox-marked-circle' : 'mdi:checkbox-blank-circle-outline'} size={22} /></button>
			<button class={['grow text', { checked }]} aria-expanded={picked === i.uid} onclick={() => (picked = picked === i.uid ? '' : i.uid)}>{i.summary}{#if i.description}<br /><small>{i.description}</small>{/if}{#if date}<br /><small class={{ late: !checked && daysUntil(date, app.now) < 0 }}>{dayName(date, app.now)}</small>{/if}</button>
			<Icon name={picked === i.uid ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} />
		</div>
		{#if picked === i.uid}
			<div class="edit">
				<input class="field" aria-label={t('Name')} value={i.summary} onchange={(e) => e.currentTarget.value.trim() && update(i, { rename: e.currentTarget.value.trim() })} />
				{#if features & 16}<label class="flex"><span class="grow">{t('Bis wann')}</span><input class="field" type="date" value={i.due?.slice(0, 10) ?? ''} onchange={(e) => update(i, { due_date: e.currentTarget.value || null })} /></label>{/if}
				{#if features & 64}<textarea class="field" aria-label={t('Notiz')} placeholder={t('Notiz')} value={i.description ?? ''} onchange={(e) => update(i, { description: e.currentTarget.value.trim() || null })}></textarea>{/if}
				<div class="flex">
					{#if !checked && features & 8}
						<button class="round s" aria-label={t('Nach oben')} disabled={!n} onclick={() => move(n, -1)}><Icon name="mdi:arrow-up" /></button>
						<button class="round s" aria-label={t('Nach unten')} disabled={n >= open.length - 1} onclick={() => move(n, 1)}><Icon name="mdi:arrow-down" /></button>
					{/if}
					<span class="grow"></span>
					<button class="btn bad" onclick={() => app.call('todo.remove_item', { item: i.uid }, target)}><Icon name="mdi:trash-can-outline" size={18} />{t('Löschen')}</button>
				</div>
			</div>
		{/if}
	{:else}<div class="empty">{items ? t('Alles erledigt') : t('Lädt …')}</div>{/each}
</section>
{#if done.length}<button class="btn" onclick={() => app.call('todo.remove_completed_items', {}, target)}><Icon name="mdi:broom" size={18} />{t('Erledigte entfernen')}</button>{/if}

<style>
	.sheet {
		gap: 0;
	}
	.text {
		overflow-wrap: anywhere;
	}
	.checked {
		color: var(--dim);
		text-decoration: line-through;
	}
	.late {
		color: var(--bad);
	}
	.edit {
		display: grid;
		gap: 9px;
		padding: 4px 0 14px;
	}
	.edit label .field {
		width: 60%;
	}
</style>
