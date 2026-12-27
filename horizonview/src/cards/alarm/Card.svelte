<script lang="ts">
	import { app } from '$lib/app.svelte';
	import Alarm from '$lib/entity/Alarm.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import Logbook from '../logbook/Card.svelte';
	import { countdown } from '$lib/entity/alarm';
	import { isOn, nameOf, relative, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let { config }: { config: Config } = $props();
	const e = $derived(ha.get(config.entity));
	const status = $derived(e?.state ?? '');
	const icon = $derived(status === 'triggered' ? 'mdi:bell-ring' : status === 'disarmed' ? 'mdi:shield-check-outline' : /^armed/.test(status) ? 'mdi:shield-lock' : 'mdi:shield-sync-outline');
	/** Offene Fenster und Türen */
	const open = $derived(((config.sensors ?? []) as string[]).filter((id) => isOn(ha.get(id))));
	let now = $state.raw(new Date());
	const left = $derived(countdown(e, now));
	$effect(() => {
		if (!['arming', 'pending'].includes(status)) return;
		now = new Date();
		const timer = setInterval(() => (now = new Date()), 1000);
		return () => clearInterval(timer);
	});
	const detail = $derived([config.since && e ? relative(new Date(e.last_changed), app.now) : '', config.by && e?.attributes.changed_by].filter(Boolean).join(' · '));
</script>

<button class="between" onclick={() => app.details(config.entity)}>
	<div><h2 class="cut">{config.title || nameOf(e, config.entity) || t('Alarmanlage')}</h2><small>{stateText(e)}{#if left !== undefined}{' · '}{t('noch {n} s', { n: left })}{/if}{#if detail}{' · '}{detail}{/if}</small></div>
	<span class={['round', { on: /^armed/.test(status), alarm: status === 'triggered' }]}><Icon name={icon} /></span>
</button>
{#if config.entity}
	{#if config.sensors?.length}
		<div class="open">{#each open as id (id)}<button class="chip warn" onclick={() => app.details(id)}><Icon name="mdi:window-open-variant" size={15} />{nameOf(ha.get(id), id)}</button>{:else}<small><Icon name="mdi:check-circle-outline" size={15} /> {t('Alles geschlossen')}</small>{/each}</div>
	{/if}
	<div class="body"><Alarm id={config.entity} modes={config.modes} later={config.keys === 'later'} open={config.ask === false ? [] : open.map((id) => nameOf(ha.get(id), id))} /></div>
	{#if config.history}<div class="history"><Logbook config={{ title: t('Letzte Ereignisse'), entities: [config.entity], hours: 168, limit: 5 }} /></div>{/if}
{:else}<div class="empty"><Icon name="mdi:shield-home-outline" />{t('Wähle deine Alarmanlage')}</div>{/if}

<style>
	.body {
		margin-top: 16px;
	}
	.open {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 10px;
	}
	.warn {
		color: var(--warn);
	}
	.history {
		margin-top: 16px;
	}
	.alarm {
		background: var(--bad);
		color: #fff;
		animation: blink 1s infinite alternate;
	}
	@keyframes blink {
		to {
			opacity: 0.4;
		}
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .body {
		margin-top: 9px;
	}
	:global([data-fit~='1']) .history,
	:global([data-fit~='2']) .open {
		display: none;
	}
	:global([data-fit~='3']) .body {
		display: none;
	}
</style>
