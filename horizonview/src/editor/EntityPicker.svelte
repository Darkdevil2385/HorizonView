<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';
	import { searchEntities } from './search';

	interface Props {
		value?: string | string[];
		many?: boolean;
		/** Die Auswahl steht schon woanders */
		quiet?: boolean;
		domains?: string[];
		cls?: string;
		label: string;
		onset: (value: any) => void;
	}
	let { value, many = false, quiet = false, domains, cls, label, onset }: Props = $props();
	let open = $state(false);
	let query = $state('');
	const chosen = $derived<string[]>(many ? ((value as string[]) ?? []) : value ? [value as string] : []);
	// Ohne `untrack` würde jede Zustandsänderung im Haus neu suchen
	const hits = $derived.by(() => {
		const q = query;
		return open ? untrack(() => searchEntities(q, domains, cls)) : [];
	});
	function pick(id: string) {
		if (many) onset(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
		else {
			onset(id);
			open = false;
			query = '';
		}
	}
	const focus = (node: HTMLElement) => node.focus({ preventScroll: true });
</script>

{#each quiet ? [] : chosen as id (id)}
	<div class="chosen">
		<Icon name={iconOf(ha.get(id), id)} size={19} />
		<button type="button" class="grow" onclick={() => (open = !open)}><b class="cut">{nameOf(ha.get(id), id)}</b><small class="cut">{ha.get(id) ? id : t('Nicht gefunden: {id}', { id })}</small></button>
		<button type="button" class="round s" aria-label={t('Entfernen')} onclick={() => onset(many ? chosen.filter((x) => x !== id) : '')}><Icon name="mdi:close" /></button>
	</div>
{/each}
{#if !open && (many || !chosen.length)}<button type="button" class="field pick" onclick={() => (open = true)}><Icon name="mdi:magnify" />{many ? t('Gerät hinzufügen') : t('Gerät wählen')}</button>{/if}
{#if open}
	<div class="list">
		<div class="flex"><input class="field" type="search" placeholder={t('Name, Raum oder Art suchen')} aria-label={`${label}: ${t('Suche')}`} bind:value={query} {@attach focus} /><button type="button" class="btn" onclick={() => (open = false)}>{many ? t('Fertig') : t('Schließen')}</button></div>
		<div class="hits">
			{#each hits as h (h.id)}
				<button type="button" class="line" onclick={() => pick(h.id)}>
					<Icon name={many && chosen.includes(h.id) ? 'mdi:check-circle' : iconOf(h.entity, h.id)} size={19} />
					<span class="grow"><b class="cut">{h.name}</b><small class="cut">{[h.area, h.id].filter(Boolean).join(' · ')}</small></span><small class="cut state">{stateText(h.entity)}</small>
				</button>
			{:else}<div class="empty">{t('Nichts gefunden')}</div>{/each}
		</div>
	</div>
{/if}

<style>
	.chosen {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 8px 7px 13px;
		border-radius: 13px;
		background: var(--box);
	}
	.grow > * {
		display: block;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--dim);
	}
	.list {
		display: grid;
		gap: 6px;
		padding: 8px;
		border-radius: 16px;
		border: 1px solid var(--accent);
	}
	.hits {
		max-height: 300px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.line {
		padding: 7px 6px;
	}
	.line:hover {
		background: var(--box);
	}
	.state {
		max-width: 34%;
	}
</style>
