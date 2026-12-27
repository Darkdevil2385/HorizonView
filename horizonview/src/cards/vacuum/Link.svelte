<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { cancel, waiting } from './robot.svelte';
	/** Hinweis bei Aussetzern und Befehle, die noch warten */
	let { id, grace = 5 }: { id: string; grace?: number } = $props();
	const e = $derived(ha.get(id));
	const gone = $derived(e?.state === 'unavailable');
	const since = $derived(Date.parse(e?.last_changed ?? '') || 0);
	const long = $derived(gone && (!ha.before(id) || +app.now - since > grace * 60_000));
	const orders = $derived(waiting[id] ?? []);
</script>

{#if long}<div class="note"><Icon name="mdi:cloud-off-outline" size={17} /><span>{t('Nicht erreichbar seit {time}', { time: clock(since) })}{#if ha.before(id)}{` · ${t('zuletzt {state}', { state: stateText(ha.before(id)!.entity) })}`}{/if}</span></div>{/if}
{#each orders as o (o.key)}
	<div class="note"><Icon name="mdi:clock-outline" size={17} /><span class="grow">{t('„{name}“ wird gesendet, sobald der Sauger wieder da ist', { name: o.label })}</span><button class="round s" aria-label={t('Abbrechen')} title={t('Abbrechen')} onclick={() => cancel(id, o.key)}><Icon name="mdi:close" /></button></div>
{/each}

<style>
	.note {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 9px;
		padding: 7px 11px;
		border-radius: 13px;
		background: var(--box);
		font-size: 12px;
	}
</style>
