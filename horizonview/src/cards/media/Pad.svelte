<script lang="ts">
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import type { Watched } from './player.svelte';
	import { crossOf, groupsOf, KEY_LOOK, type Key } from './remotes';

	/** `full`: im Fenster mit eigenen Tasten und allem, was das Gerät sonst noch hat */
	let { p, full = false, shown = [] }: { p: Watched; full?: boolean; /** Gruppen, die immer zu sehen sind */ shown?: string[] } = $props();
	let all = $state(false);
	const cross = $derived(crossOf(p.has));
	const groups = $derived(full ? groupsOf(p.has) : []);
	const open = $derived(groups.filter((g) => all || shown.includes(g.id)));
	const DYES: Record<string, string> = { red: '#e0403f', green: '#3fae5a', yellow: '#e8b923', blue: '#3a7be0' };
	const lookOf = (key: Key): [string, string] => (KEY_LOOK as Record<string, [string, string]>)[key] ?? ['', key];
	const nameFor = (key: Key) => p.ownFor(key)?.name || t(lookOf(key)[1]);
</script>

{#snippet button(key: Key)}
	{const label = $derived(nameFor(key))}
	{const icon = $derived(p.ownFor(key)?.icon || lookOf(key)[0])}
	<button class={['round', { on: key === 'ok' }]} aria-label={label} title={label} style:color={DYES[key]} onclick={() => p.press(key)}>{#if icon}<Icon name={icon} />{:else}{key}{/if}</button>
{/snippet}

<div class="pad" role="group" aria-label={t('Fernbedienung')}>
	{#if cross.some(Boolean)}<div class="keys">{#each cross as key, i (i)}{#if key}{@render button(key)}{:else}<span></span>{/if}{/each}</div>{/if}
	{#each open as g (g.id)}<div class={['group', { numbers: g.id === 'numbers' }]}>{#each g.keys as key (key)}{@render button(key)}{/each}</div>{/each}
	{#if full && p.extras.length}<div class="group">{#each p.extras as o, i (i)}<button class="chip" onclick={() => p.pressOwn(o)}>{#if o.icon}<Icon name={o.icon} size={17} />{/if}{o.name || o.command || t('Taste {n}', { n: i + 1 })}</button>{/each}</div>{/if}
	{#if groups.some((g) => !shown.includes(g.id))}<button class="btn" aria-expanded={all} onclick={() => (all = !all)}><Icon name={all ? 'mdi:chevron-up' : 'mdi:chevron-down'} size={18} />{all ? t('Weniger Tasten') : t('Mehr Tasten')}</button>{/if}
</div>

<style>
	.pad {
		display: grid;
		justify-items: center;
		gap: 14px;
	}
	.keys,
	.numbers {
		display: grid;
		grid-template-columns: repeat(3, 50px);
		justify-content: center;
		gap: 8px;
	}
	.group:not(.numbers) {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.numbers > :global(:last-child:nth-child(10)) {
		grid-column: 2;
	}
	.round {
		width: 50px;
		height: 50px;
		font-size: 17px;
		font-weight: 650;
	}
	.chip {
		min-height: 38px;
	}
</style>
