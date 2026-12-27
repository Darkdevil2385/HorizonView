<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { number } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { house } from '$lib/house.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { findJobs, type Job } from './logic';

	let { config }: { config: Config } = $props();
	const all = $derived(findJobs({ all: house.all, entry: (id) => ha.registry.get(id) }, config));
	const list = $derived([...all.filter((j) => j.due), ...all.filter((j) => !j.due)]);
	const max = $derived(Number(config.max) || 12);
	const ICONS = { battery: 'mdi:battery-alert-variant-outline', wear: 'mdi:air-filter', update: 'mdi:package-up', gone: 'mdi:lan-disconnect' };
	const due = $derived(list.filter((j) => j.due).length);
	let noted = $state<string[]>([]);
	const text = (j: Job) => (j.kind === 'battery' ? t('Batterie wechseln: {name}', { name: j.name }) : j.kind === 'wear' ? t('Erneuern: {name}', { name: j.name }) : j.kind === 'update' ? t('Update installieren: {name}', { name: j.name }) : t('Prüfen: {name}', { name: j.name }));
	async function note(j: Job) {
		if (await app.call('todo.add_item', { item: text(j) }, { entity_id: config.todo })) {
			noted.push(j.id);
			app.say(t('Steht auf der Liste'));
		}
	}
</script>

<div class="between"><h3>{config.title || t('Wartung')}</h3>{#if due}<small>{t('{n} fällig', { n: due })}</small>{/if}</div>
{#if list.length}
	<div class="jobs">
		{#each list.slice(0, max) as j (j.id)}
			<div class={['job', { due: j.due }]}>
				<button class="flex grow" onclick={() => app.details(j.id)}><span class="round s"><Icon name={j.kind === 'battery' && !j.due ? 'mdi:battery-high' : ICONS[j.kind]} /></span><span class="grow"><b class="cut">{j.name}</b>{#if j.left !== undefined}<i><u style:width="{Math.min(100, Math.max(2, j.left))}%"></u></i>{:else}<small class="cut">{j.kind === 'update' ? t('Version {v}', { v: j.version ?? '' }) : j.kind === 'gone' ? t('Nicht erreichbar') : t('Schwach')}</small>{/if}</span>{#if j.left !== undefined}<b>{number(j.left, 0)} %</b>{/if}</button>
				{#if config.todo && j.due}<button class="round s" disabled={noted.includes(j.id)} aria-label={`${t('Auf die Liste')}: ${j.name}`} title={t('Auf die Liste')} onclick={() => note(j)}><Icon name={noted.includes(j.id) ? 'mdi:check' : 'mdi:clipboard-plus-outline'} /></button>{/if}
			</div>
		{/each}
	</div>
	{#if list.length > max}<small>{t('und {n} weitere', { n: list.length - max })}</small>{/if}
{:else}<div class="empty"><Icon name="mdi:check-circle-outline" />{t('Alles in Ordnung')}</div>{/if}

<style>
	.jobs {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
		gap: 8px;
		margin-top: 11px;
	}
	.job {
		display: flex;
		align-items: center;
		gap: 7px;
		min-width: 0;
		padding: 8px 10px;
		border-radius: 16px;
		background: var(--box);
	}
	span.grow > * {
		display: block;
	}
	.due .flex .round {
		color: var(--warn);
	}
	i {
		height: 6px;
		margin-top: 5px;
		border-radius: 3px;
		background: var(--hover);
		overflow: hidden;
	}
	u {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--good);
	}
	.due u {
		background: var(--warn);
	}
</style>
