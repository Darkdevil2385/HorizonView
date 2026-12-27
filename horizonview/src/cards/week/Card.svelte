<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, nameOf, number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { describeMoment } from '$lib/timers';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { canWeek, dayOf, kindOf, nextStep, type WeekPlan } from '$lib/week';
	import { weeks, type LoadedWeek } from '$lib/week.svelte';
	import Grid from './Grid.svelte';

	/** `inside`: im Fenster eines Geräts, ohne Name und Überschrift */
	let { config }: { config: Config } = $props();
	$effect(() => weeks.watch());
	const ids = $derived(((config.entities ?? []) as string[]).filter(canWeek));
	const whole = $derived(config.view ? config.view === 'week' : ids.length < 2);
	const open = (id: string) => app.more('week', { entity: id, others: ids, ...(config.back ? { back: config.back } : {}) });
	function status(plan: WeekPlan, entry: LoadedWeek) {
		if (!weeks.active(entry)) return t('Pausiert');
		const next = nextStep(plan, app.now);
		if (!next) return '';
		const when = describeMoment(next.when, app.now);
		const heat = kindOf(plan.entity_id) === 'climate';
		const level = next.on ? next.level : plan.rest === 'off' ? undefined : plan.rest;
		if (level !== undefined) return `${when}: ${number(level)}${heat ? '°' : ' %'}`;
		return next.on ? t('{time} an', { time: when }) : t('{time} aus', { time: when });
	}
</script>

{#if config.head !== false && !config.inside && (config.title || ids.length !== 1)}<h3 class="cut head">{config.title || t('Wochenplan')}</h3>{/if}
<div class="all">
	{#each ids as id (id)}
		{const entry = $derived(weeks.of(id))}
		{const e = $derived(ha.get(id))}
		<div class="one">
			<div class="top">
				<button class="who" onclick={() => open(id)}>
					{#if !config.inside}<Icon name={iconOf(e, id)} size={20} />{/if}
					<span class="names">{#if !config.inside}<b class="cut">{nameOf(e, id)}</b>{/if}<small class="cut">{entry ? status(entry.plan, entry) : weeks.loading ? t('Lädt …') : t('Noch kein Wochenplan')}</small></span>
				</button>
				{#if entry && config.switch !== false}<Switch on={weeks.active(entry)} label={t('Wochenplan aktiv')} onchange={(on) => weeks.setActive(entry, on)} />{/if}
				{#if ha.isAdmin}<button class="round s" aria-label={t('Wochenplan von {name} bearbeiten', { name: nameOf(e, id) })} title={t('Bearbeiten')} onclick={() => open(id)}><Icon name={entry ? 'mdi:pencil-outline' : 'mdi:plus'} /></button>{/if}
			</div>
			{#if entry}
				<!-- Der Knopf darüber tut dasselbe, hier ist es nur die größere Fläche -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div class="plan" onclick={() => open(id)}><Grid blocks={entry.plan.blocks} kind={kindOf(id)} color={config.color} days={whole ? undefined : [dayOf(app.now)]} muted={!weeks.active(entry)} /></div>
			{/if}
		</div>
	{:else}<div class="empty"><Icon name="mdi:calendar-week" />{t('Wähle in den Einstellungen der Karte ein Gerät')}</div>{/each}
</div>

<style>
	.head {
		flex: none;
		margin-bottom: 10px;
	}
	.all {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 16px;
	}
	.one {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 9px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	.who {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 9px;
		min-width: 0;
		text-align: left;
	}
	.names {
		display: grid;
		min-width: 0;
	}
	.plan {
		display: flex;
		flex: 1;
		cursor: pointer;
	}
	:global([data-fit~='1']) .all {
		gap: 9px;
	}
	:global([data-fit~='1']) .one {
		gap: 5px;
	}
	:global([data-fit~='2']) .head {
		display: none;
	}
	:global([data-fit~='3']) .names small {
		display: none;
	}
</style>
