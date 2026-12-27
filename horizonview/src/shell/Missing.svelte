<script lang="ts">
	import { cardDef } from '$cards/index';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { findMissing, replaceEntity, type Missing } from '$lib/missing';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import EntityPicker from '../editor/EntityPicker.svelte';

	// Neu rechnen, wenn sich das Dashboard ändert, nicht bei jedem neuen Messwert im Haus
	const missing = $derived(app.dash && ha.loaded ? findMissing(app.dash, (id) => untrack(() => Boolean(ha.get(id)))) : []);
	let open = $state('');
	const viewName = (id?: string) => app.dash?.views.find((v) => v.id === id)?.name ?? '';
	function show(use: Missing['uses'][number]) {
		if (!use.view || !use.card) return;
		app.go(use.view);
		app.panel = { kind: 'card', id: use.card };
	}
	function swap(from: string, to: string) {
		if (!to) return;
		app.change((d) => replaceEntity(d, from, to));
		app.say(t('Überall ersetzt. „Fertig“ speichert es.'));
	}
</script>

{#if missing.length}
	<section>
		<small>{t('Diese Geräte stehen in deinem Dashboard, Home Assistant kennt sie gerade nicht. Sie sind umbenannt, entfernt oder nicht im Netz.')}</small>
		{#each missing as m (m.id)}
			<div class="entry">
				<button class="flex" aria-expanded={open === m.id} onclick={() => (open = open === m.id ? '' : m.id)}><Icon name="mdi:help-network-outline" size={19} /><b class="grow cut">{m.id}</b><Icon name={open === m.id ? 'mdi:chevron-up' : 'mdi:chevron-down'} /></button>
				{#if open === m.id}
					{#each m.uses as use, i (i)}
						{#if use.card}<button class="btn use" onclick={() => show(use)}><Icon name="mdi:pencil-outline" size={17} />{t(cardDef(use.type!)?.name ?? use.type!)} · {viewName(use.view)}</button>
						{:else}<small>{t('Steht hier in den Einstellungen')}</small>{/if}
					{/each}
					<small>{t('Überall ersetzen durch')}</small>
					<EntityPicker label={t('Überall ersetzen durch')} domains={[m.id.split('.')[0]]} onset={(to) => swap(m.id, to)} />
				{/if}
			</div>
		{/each}
	</section>
{:else}<div class="empty"><Icon name="mdi:check-circle-outline" />{t('Alle Geräte sind da')}</div>{/if}

<style>
	section,
	.entry {
		display: grid;
		gap: 9px;
	}
	.entry {
		padding: 10px 13px;
		border-radius: 14px;
		background: var(--box);
	}
	.use {
		justify-content: flex-start;
	}
</style>
