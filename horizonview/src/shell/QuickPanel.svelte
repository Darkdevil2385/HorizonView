<script lang="ts">
	import { announce } from '$lib/announce/announce.svelte';
	import { app } from '$lib/app.svelte';
	import { iconOf, nameOf } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { move } from '$lib/layout/tree';
	import { quick } from '$lib/quick.svelte';
	import type { QuickItem } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import EntityPicker from '../editor/EntityPicker.svelte';
	import QuickTile from './QuickTile.svelte';

	$effect(() => void quick.load());
	/** `mine`: nur für mich, `all`: für alle auf diesem Dashboard */
	let edit = $state<'mine' | 'all'>();
	let draft = $state<QuickItem[]>([]);
	function begin(who: 'mine' | 'all') {
		edit = who;
		const from = who === 'all' ? (quick.config.items?.length ? quick.config.items : quick.items) : quick.items;
		draft = JSON.parse(JSON.stringify(from));
	}
	async function done() {
		const items = $state.snapshot(draft) as QuickItem[];
		if (edit === 'all') await quick.saveAll(items);
		else await quick.saveMine(items);
		edit = undefined;
	}
	const choose = (ids: string[]) => (draft = ids.map((id) => draft.find((x) => x.entity === id) ?? { entity: id }));
	/** Was man hier sinnvoll bedient */
	const DOMAINS = ['light', 'switch', 'cover', 'climate', 'media_player', 'lock', 'alarm_control_panel', 'fan', 'scene', 'script', 'button', 'input_button', 'input_boolean', 'vacuum', 'lawn_mower', 'humidifier', 'siren', 'valve', 'automation', 'camera'];
	const editable = $derived(quick.allowed || ha.isAdmin);
</script>

{#if edit}
	{#if ha.isAdmin && quick.allowed}<div class="seg"><button class={{ on: edit === 'mine' }} aria-pressed={edit === 'mine'} onclick={() => begin('mine')}>{t('Nur für mich')}</button><button class={{ on: edit === 'all' }} aria-pressed={edit === 'all'} onclick={() => begin('all')}>{t('Für alle')}</button></div>{/if}
	<small>{edit === 'mine' ? t('Gilt für deine Anmeldung, auf jedem Gerät.') : t('Gilt auf diesem Dashboard für alle, die nichts Eigenes ausgesucht haben.')}</small>
	{#each draft as x, i (x.entity)}
		<div class="row">
			<div class="flex">
				<Icon name={x.icon || iconOf(ha.get(x.entity), x.entity)} size={19} />
				<input class="field" aria-label={t('Name')} placeholder={nameOf(ha.get(x.entity), x.entity)} value={x.name ?? ''} oninput={(e) => (e.currentTarget.value.trim() ? (x.name = e.currentTarget.value) : delete x.name)} />
				<button class="round s" aria-label={t('Nach oben')} disabled={!i} onclick={() => move(draft, i, i - 1)}><Icon name="mdi:arrow-up" /></button>
				<button class="round s" aria-label={t('Nach unten')} disabled={i === draft.length - 1} onclick={() => move(draft, i, i + 1)}><Icon name="mdi:arrow-down" /></button>
				<button class="round s" aria-label={t('Entfernen')} onclick={() => draft.splice(i, 1)}><Icon name="mdi:close" /></button>
			</div>
		</div>
	{/each}
	<div class="add"><EntityPicker many quiet label={t('Gerät hinzufügen')} value={draft.map((x) => x.entity)} domains={DOMAINS} onset={choose} /></div>
	<div class="two"><button class="btn" onclick={() => (edit = undefined)}>{t('Abbrechen')}</button><button class="btn primary" onclick={done}>{t('Speichern')}</button></div>
	{#if (edit === 'mine' && quick.mine) || (edit === 'all' && quick.config.items?.length)}<button class="btn" onclick={() => ((draft = []), void done())}><Icon name="mdi:restore" size={18} />{edit === 'mine' ? t('Wieder die gemeinsame Auswahl') : t('Wieder automatisch')}</button>{/if}
{:else}
	<div class="tiles">{#each quick.items as x (x.entity)}<QuickTile item={x} />{:else}<div class="empty"><Icon name="mdi:lightning-bolt-outline" />{t('Noch nichts ausgesucht')}</div>{/each}</div>
	{#if announce.on}<button class="btn" onclick={() => (app.panel = { kind: 'announce' })}><Icon name="mdi:bullhorn-outline" size={18} />{t('Durchsage')}</button>{/if}
	{#if editable}<button class="btn" onclick={() => begin(quick.allowed ? 'mine' : 'all')}><Icon name="mdi:tune-variant" size={18} />{t('Anpassen')}</button>{/if}
{/if}

<style>
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(168px, 100%), 1fr));
		gap: 10px;
	}
	.tiles .empty {
		grid-column: 1 / -1;
	}
	.row {
		padding: 7px 8px 7px 13px;
		border-radius: 14px;
		background: var(--box);
	}
	.field {
		min-height: 36px;
		padding: 5px 11px;
	}
	.add {
		display: grid;
		gap: 8px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
</style>
