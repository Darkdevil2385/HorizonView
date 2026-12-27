<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, iconOf, isOn, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	let { config }: { config: Config } = $props();
	const SWITCH = ['light', 'switch', 'input_boolean', 'fan', 'automation'];
	const items = $derived(((config.items ?? []) as Config[]).filter((i) => i.entity && (!config.onlyActive || isOn(ha.get(i.entity)))));
	const columns = $derived(Math.min(4, Math.max(1, Number(config.columns) || 1)));
</script>

{#if config.title && !config.single}<h3>{config.title}</h3>{/if}
<div class={['items', { many: columns > 1, single: config.single }]} style:--n={columns}>
{#each items as i (i.entity)}
	{const e = $derived(ha.get(i.entity))}
	<div class={['line', { glass: config.single }]}>
		<button class="flex grow" onclick={() => app.details(i.entity)}><span class="round s"><Icon name={i.icon || iconOf(e, i.entity)} /></span><span class="cut">{i.name || nameOf(e, i.entity)}</span></button>
		{#if SWITCH.includes(domainOf(i.entity))}<Switch on={isOn(e)} label={nameOf(e, i.entity)} onchange={() => app.toggle(i.entity)} />{:else}<b>{stateText(e)}</b>{/if}
	</div>
{:else}<div class={['empty', { glass: config.single }]}><Icon name={config.onlyActive && config.items?.length ? 'mdi:check-circle-outline' : 'mdi:format-list-bulleted'} />{config.onlyActive && config.items?.length ? t('Alles ruhig') : t('Noch keine Geräte')}</div>{/each}
</div>

<style>
	.many {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0 18px;
	}
	.many .line {
		border-top: 0;
	}
	.single {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		grid-auto-rows: 1fr;
		gap: var(--gap);
	}
	.single .line {
		padding: 10px var(--pad);
		border: 1px solid var(--line);
	}
	.many .empty {
		grid-column: 1 / -1;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .items:not(.single) {
		flex: 1 1 0;
		min-height: 96px;
		overflow-y: auto;
		align-content: start;
	}
	:global([data-fit~='1']) .items:not(.single) {
		min-height: 66px;
	}
	:global([data-fit~='2']) .items:not(.single) {
		min-height: 34px;
	}
	:global([data-fit~='1']) .single .line {
		padding: 5px 12px;
	}
	:global([data-fit~='2']) .single {
		gap: 7px;
	}
</style>
