<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { cover, coverText } from '$lib/entity/cover';
	import { isMoving } from '$lib/entity/coverLook';
	import Cover from '$lib/entity/Cover.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { isOn, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { clockOf, timeOn } from '$lib/shutters';
	import { shutters } from '$lib/shutters.svelte';
	import { external, timed } from './own';
	import { planSensor, plans, planText } from './plans';
	let { config }: { config: Config } = $props();
	const list = $derived(((config.covers ?? []) as Config[]).filter((c) => c.entity));
	const ids = $derived(list.map((c) => c.entity as string));
	/** Garage und Tor nur nach Rückfrage öffnen */
	const openAll = () => {
		const asked = list.filter((c) => c.ask);
		if (!asked.length || sure(t('{name} wirklich öffnen?', { name: asked.map((c) => c.name || nameOf(ha.get(c.entity), c.entity)).join(', ') }))) cover(ids, 'open');
	};
	const moving = $derived(ids.some((id) => isMoving(ha.get(id))));
	$effect(() => shutters.watch());
	/** Zeiten kommen aus HorizonView oder aus der Integration „Horizon Shutters“ */
	const old = $derived(external(config));
	const planned = $derived(old || timed(config).some((c) => ha.isAdmin || shutters.of(c.entity)));
	const oldTimes = $derived(old && config.times && ha.get(planSensor(config))?.attributes.automatik ? plans(ha.get(planSensor(config))!.attributes, ids) : {});
	/** Was heute gilt, z. B. „auf 07:15 · zu 21:30“ */
	function said(id: string): string {
		if (!config.times) return '';
		if (old) return planText(oldTimes[id]);
		const entry = shutters.of(id);
		if (!shutters.active(entry)) return '';
		const [open, close] = (['open', 'close'] as const).map((what) => timeOn(entry!.plan[what], what, app.now, shutters.sun));
		return [open && t('auf {time}', { time: clockOf(open) }), close && t('zu {time}', { time: clockOf(close) })].filter(Boolean).join(' · ');
	}
</script>

{#if !config.one}<div class="between top">
	<h2>{config.title || t('Rollos')}</h2>
	<div class="flex">
		{#if ids.length > 1 && config.all !== false}
			<button class="btn" onclick={openAll}><Icon name="mdi:arrow-up" />{t('Alle auf')}</button>
			<button class="btn" onclick={() => cover(ids, 'close')}><Icon name="mdi:arrow-down" />{t('Alle zu')}</button>
			{#if moving}<button class="round" aria-label={t('Alle anhalten')} title={t('Alle anhalten')} onclick={() => cover(ids, 'stop')}><Icon name="mdi:stop" /></button>{/if}
		{/if}
		{#if planned}<button class="round" aria-label={t('Automatik und Zeiten')} title={t('Automatik und Zeiten')} onclick={() => app.more('covers', config)}><Icon name="mdi:clock-outline" /></button>{/if}
	</div>
</div>{/if}
<div class={['covers', { one: config.one }]} style:--n={config.one ? undefined : Number(config.columns) || undefined}>
	{#each list as c (c.entity)}
		<section>
			<button class="between" onclick={() => app.details(c.entity)}>
				<span class="grow"><b class="cut">{c.name || nameOf(ha.get(c.entity), c.entity)}</b><small>{coverText(ha.get(c.entity))}</small>{#if said(c.entity)}<small class="plan"><Icon name="mdi:clock-outline" size={12} /> {said(c.entity)}</small>{/if}</span>
				{#if isOn(ha.get(c.window))}<span class="chip warn"><Icon name="mdi:window-open-variant" size={15} />{t('Fenster offen')}</span>{/if}
				{#if c.temperature}<span class="chip"><Icon name="mdi:thermometer" size={15} />{stateText(ha.get(c.temperature))}</span>{/if}
			</button>
			<Cover id={c.entity} view={config.view} look={c.look} stops={config.stops} ask={c.ask} />
		</section>
	{:else}<div class="empty"><Icon name="mdi:window-shutter" />{t('Noch keine Rollos gewählt')}</div>{/each}
</div>

<style>
	.top {
		margin-bottom: 16px;
		flex-wrap: wrap;
	}
	.covers {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
		gap: var(--gap);
	}
	.covers[style*='--n'] {
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	.warn {
		color: var(--warn);
	}
	section > button {
		flex-wrap: wrap;
	}
	section {
		align-content: start;
		display: grid;
		gap: 14px;
		padding: 15px;
		border-radius: 18px;
		border: 1px solid var(--line);
	}
	.one section {
		padding: 0;
		border: 0;
	}
	.grow > * {
		display: block;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .covers {
		flex: 1;
		align-content: start;
	}
	:global([data-fit~='1']) .top {
		margin-bottom: 8px;
		flex-wrap: nowrap;
	}
	:global([data-fit~='1']) section {
		padding: 9px 11px;
		gap: 7px;
	}
	:global([data-fit~='2']) .covers {
		gap: 7px;
	}
	:global([data-fit~='3']) section {
		display: flex;
		align-items: center;
		padding: 5px 9px;
	}
	:global([data-fit~='3']) section > button {
		flex: 1;
	}
	:global([data-fit~='2']) .plan,
	:global([data-fit~='3']) section > button .chip {
		display: none;
	}
	:global([data-fit~='4']) .top {
		display: none;
	}
</style>
