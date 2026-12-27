<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { iconOf, isOn, number, stateText } from '$lib/ha/format';
	import { namesFor } from '$lib/entity/short';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { levelOf, plainName, reaches } from './logic';

	let { config }: { config: Config } = $props();
	const load = $derived(((config.load ?? []) as Config[]).filter((x) => x.entity));
	const values = $derived(((config.values ?? []) as string[]).filter(Boolean));
	const reach = $derived(((config.reach ?? []) as string[]).filter(Boolean).map((id) => ({ id, name: plainName(ha.get(id), id), up: reaches(ha.get(id)) })));
	const down = $derived(reach.filter((r) => r.up !== true));
	const buttons = $derived(((config.buttons ?? []) as Config[]).filter((x) => x.entity));
	const short = $derived(namesFor([...load, ...buttons].map((x) => String(x.entity)).concat(values)));
	const press = (b: Config) => sure(t('{name} wirklich ausführen?', { name: b.name || short(b.entity) })) && void app.toggle(b.entity);
</script>

<h3>{config.title || t('Server und Netzwerk')}</h3>
{#if !load.length && !values.length && !reach.length && !buttons.length}<div class="empty"><Icon name="mdi:server-network" />{t('Wähle Sensoren für Auslastung, Tempo oder Erreichbarkeit')}</div>{/if}
{#if load.length}
	<div class="load">
		{#each load as x, i (i)}
			{const n = $derived(ha.num(x.entity))}
			<button class={levelOf(n, Number(x.warn) || 75, Number(x.bad) || 90)} onclick={() => app.details(x.entity)}><span class="cut">{(x.name && t(x.name)) || short(x.entity)}</span><b>{n === undefined ? '–' : `${number(n, 0)} %`}</b><i><u style:width="{Math.min(100, Math.max(0, n ?? 0))}%"></u></i></button>
		{/each}
	</div>
{/if}
{#if values.length}<div class="values">{#each values as id (id)}<button onclick={() => app.details(id)}><Icon name={iconOf(ha.get(id), id)} size={18} /><span><small class="cut">{short(id)}</small><b>{stateText(ha.get(id))}</b></span></button>{/each}</div>{/if}
{#if reach.length}
	<div class="reach">
		{#if config.only && !down.length}<span class="flex good"><Icon name="mdi:check-circle-outline" size={18} />{t('Alle {n} Geräte erreichbar', { n: reach.length })}</span>
		{:else}{#each config.only ? down : reach as r (r.id)}<button class={['chip', { down: r.up === false, lost: r.up === undefined }]} title={r.up ? t('Erreichbar') : t('Nicht erreichbar')} onclick={() => app.details(r.id)}><i></i>{r.name}{#if r.up === false}<small>{t('weg')}</small>{/if}</button>{/each}{/if}
	</div>
{/if}
{#if buttons.length}<div class="reach">{#each buttons as b, i (i)}<button class={['btn', { primary: b.entity.startsWith('switch.') && isOn(ha.get(b.entity)) }]} onclick={() => press(b)}><Icon name={b.icon || iconOf(ha.get(b.entity), b.entity)} size={18} />{b.name || short(b.entity)}</button>{/each}</div>{/if}

<style>
	.load {
		display: grid;
		gap: 11px;
		margin-top: 11px;
	}
	.load button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 6px 11px;
		text-align: left;
		font-size: 13px;
	}
	.load i {
		grid-column: 1 / -1;
		height: 8px;
		border-radius: 4px;
		background: var(--box);
		overflow: hidden;
	}
	.load u {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--accent);
		transition: width 0.6s;
	}
	.warn u {
		background: var(--warn);
	}
	.bad u {
		background: var(--bad);
	}
	.load .bad b,
	.bad b {
		color: var(--bad);
	}
	.values {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
		gap: 8px;
		margin-top: 13px;
	}
	.values button {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
		padding: 9px 11px;
		border-radius: 14px;
		background: var(--box);
		text-align: left;
	}
	.values span {
		min-width: 0;
	}
	.values span > * {
		display: block;
	}
	.reach {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 13px;
	}
	.chip i {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--good);
	}
	.down i {
		background: var(--bad);
	}
	.lost i {
		background: var(--dim);
	}
	.down small {
		color: var(--bad);
	}
	.good {
		color: var(--good);
		font-size: 13px;
	}
</style>
