<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import ShutterTimes from '$lib/entity/ShutterTimes.svelte';
	import { guarded } from '$lib/safe';
	import { fromTimes } from '$lib/shutters';
	import { shutters } from '$lib/shutters.svelte';
	import { external, timed } from './own';
	import { planSensor, plans, type Plan } from './plans';

	/** Zeiten der Rollos: eigene als Automationen, sonst die der Integration „Horizon Shutters“ */
	let { config }: { config: Config } = $props();
	const sensor = $derived(ha.get(planSensor(config)));
	const a = $derived(sensor?.attributes ?? {});
	const list = $derived(((config.covers ?? []) as Config[]).filter((c) => c.entity));
	const saved = $derived(plans(a, list.map((c) => c.entity)));
	/** Zwei schnelle Änderungen: die zweite baut auf der ersten auf, nicht auf dem alten Sensorwert */
	let pending = $state.raw<Record<string, Plan>>();
	$effect(() => {
		void sensor;
		pending = undefined;
	});
	const all = $derived(pending ?? saved);
	const save = (data: Record<string, unknown>) => app.call('horizon_shutters.set_schedule', data);
	$effect(() => shutters.watch());
	const old = $derived(external(config));
	const mine = $derived(timed(config).map((c) => ({ id: c.entity as string, name: (c.name as string) || nameOf(ha.get(c.entity), c.entity), window: c.window as string | undefined })));
	const own = $derived(mine.flatMap((c) => shutters.of(c.id) ?? []));
	const running = $derived(own.some(shutters.active));
	let busy = $state(false);
	/** Zeiten der Integration als eigene anlegen, danach fährt nur noch HorizonView */
	async function takeOver() {
		// Auch Rollos, die nicht auf dieser Karte stehen: Die Automatik geht für alle aus
		const list = Object.entries(saved).filter(([id, p]) => p.enabled && p.open_time !== p.close_time && ha.get(id) && !guarded(ha.get(id), id)).map(([id, p]) => fromTimes(id, p.open_time, p.close_time, mine.find((c) => c.id === id)?.window));
		if (!list.length) return app.say(t('Es gibt keine Zeiten zum Übernehmen'), true);
		if (!confirm(t('Zeiten von {n} Rollos übernehmen und die Automatik von „Horizon Shutters“ ausschalten? „Bei Kino schließen“ geht dabei nicht mit.', { n: list.length }))) return;
		busy = true;
		try {
			for (const plan of list) await shutters.save(plan);
			if (await save({ automatik: false })) app.say(t('Zeiten übernommen'));
		} catch (error) {
			app.say(t((error as Error).message), true);
		}
		busy = false;
	}
	async function change(id: string, patch: Partial<Plan>) {
		// Auch Rollos behalten, die nicht auf dieser Karte stehen
		pending = { ...all, [id]: { ...all[id], ...patch } };
		if (!(await save({ cover_schedules: pending }))) pending = undefined;
	}
</script>

{#if !old}
	{#if own.length > 1}<section class="glass sheet"><div class="line"><span class="grow"><b>{t('Automatik')}</b><br /><small>{t('Alle Zeiten auf einmal pausieren')}</small></span><Switch on={running} label={t('Automatik')} onchange={(on) => shutters.setActive(own, on)} /></div></section>{/if}
	{#if own.length && a.automatik}<section class="glass sheet"><small class="warn"><Icon name="mdi:alert-outline" size={16} /> {t('„Horizon Shutters“ fährt auch noch nach Zeit. Schalte eines von beiden aus.')}</small><button class="btn" onclick={() => save({ automatik: false })}>{t('Horizon Shutters ausschalten')}</button></section>{/if}
	<div class="cols">
		{#each mine as c (c.id)}<section class="glass sheet"><b>{c.name}</b><ShutterTimes id={c.id} name={c.name} window={c.window} others={mine.filter((o) => o.id !== c.id)} /></section>
		{:else}<div class="empty"><Icon name="mdi:window-shutter" />{t('Hier ist kein Rollo, das nach Uhrzeit fahren darf. Tore bewegt HorizonView nicht von selbst.')}</div>{/each}
	</div>
	<small>{t('Die Zeiten liegen als Automationen in Home Assistant und laufen auch ohne offenes Dashboard.')}</small>
{:else if !sensor}<div class="empty"><Icon name="mdi:clock-alert-outline" />{t('Nicht erreichbar')}</div>
{:else}
	<section class="glass sheet">
		<div class="line"><span class="grow"><b>{t('Automatik')}</b><br /><small>{t('Öffnet und schließt nach Uhrzeit')}</small></span><Switch on={Boolean(a.automatik)} label={t('Automatik')} onchange={(on) => save({ automatik: on })} /></div>
		{#if a.next_action && a.automatik}<small><Icon name="mdi:clock-outline" size={14} /> {t('Als Nächstes: {what}', { what: a.next_action })}</small>{/if}
	</section>
	<div class="cols">
	{#each list as c (c.entity)}
		{const p = $derived(all[c.entity])}
		<section class={['glass sheet', { dim: !a.automatik || !p.enabled }]}>
			<div class="between"><b>{c.name || nameOf(ha.get(c.entity), c.entity)}</b><Switch on={p.enabled} label={c.name || nameOf(ha.get(c.entity), c.entity)} onchange={(on) => change(c.entity, { enabled: on })} /></div>
			<div class="times">
				<label><small>{t('Öffnen')}</small><input class="field" type="time" value={p.open_time} disabled={!p.enabled} onchange={(e) => e.currentTarget.value && change(c.entity, { open_time: e.currentTarget.value })} /></label>
				<label><small>{t('Schließen')}</small><input class="field" type="time" value={p.close_time} disabled={!p.enabled} onchange={(e) => e.currentTarget.value && change(c.entity, { close_time: e.currentTarget.value })} /></label>
			</div>
		</section>
	{/each}
	</div>
	<section class="glass sheet">
		<div class="line"><span class="grow"><b>{t('Bei Kino schließen')}</b><br /><small>{t('Wenn eine Kinoszene startet')}</small></span><Switch on={Boolean(a.kino_enabled)} label={t('Bei Kino schließen')} onchange={(on) => save({ kino_enabled: on })} /></div>
		<label class="line"><span class="grow">{t('Nur vor')}</span><input class="field short" type="time" value={String(a.kino_before ?? '').slice(0, 5)} disabled={!a.kino_enabled} onchange={(e) => e.currentTarget.value && save({ kino_before: e.currentTarget.value })} /></label>
	</section>
	{#if ha.isAdmin}<section class="glass sheet"><b>{t('Mehr Möglichkeiten')}</b><small>{t('HorizonView kann die Zeiten auch selbst verwalten: nach Sonne, mit eigenem Wochenende und mit Rücksicht auf offene Fenster.')}</small><button class="btn" disabled={busy} onclick={takeOver}><Icon name="mdi:swap-horizontal" size={18} />{t('Zeiten in HorizonView übernehmen')}</button></section>{/if}
{/if}

<style>
	.times {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.short {
		width: 130px;
	}
	.warn {
		color: var(--warn);
	}
	.dim {
		font-size: inherit;
	}
</style>
