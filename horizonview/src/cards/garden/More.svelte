<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import DeviceRows from '$lib/entity/DeviceRows.svelte';
	import Row from '$lib/entity/Row.svelte';
	import { isGone, nameOf, number, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { nearby, nice } from '../device';
	import { alertOf, bladesOf, can, mowerState, MOWS, ROLES } from './mower';
	import { MOWER_OPTIONS } from './words';

	let { config }: { config: Config } = $props();
	const id = $derived(String(config.mower ?? ''));
	const mower = $derived(ha.get(id));
	const m = $derived(nearby(id, ROLES, config));
	const get = (key: string) => ha.get(m[key]);
	const active = $derived(MOWS.includes(mower?.state ?? ''));
	const alert = $derived(alertOf(get('error'), active ? undefined : get('reason')));
	const battery = $derived(ha.num(config.battery) ?? mower?.attributes.battery_level ?? ha.num(m.battery));
	const worn = $derived(bladesOf(get('blades'), get('bladeLimit'), Number(config.bladeLife) || undefined));
	const run = (service: string) => app.call(id.startsWith('vacuum.') ? `vacuum.${({ start_mowing: 'start', dock: 'return_to_base' } as Record<string, string>)[service] ?? service}` : `lawn_mower.${service}`, {}, { entity_id: id });
	const word = (option: string) => (MOWER_OPTIONS[option] ? t(MOWER_OPTIONS[option]) : nice(option));
	const rows = $derived(([['next', 'Nächster Start'], ['progress', 'Fortschritt'], ['area', 'Gemähte Fläche'], ['left', 'Noch zu mähen'], ['rain', 'Pause nach Regen'], ['place', 'Arbeitsbereich']] as const).filter(([key]) => !isGone(get(key))));
	const plan = $derived(([['schedule', 'Zeitplan'], ['zone', 'Zone'], ['height', 'Schnitthöhe'], ['edge', 'Kante mähen']] as const).filter(([key]) => get(key) && get(key)!.state !== 'unavailable'));
	/** Husqvarna kann für einige Stunden am Zeitplan vorbei mähen oder parken */
	const override = $derived(ha.registry.get(id)?.platform === 'husqvarna_automower');
	let hours = $state(3);
	const over = (override_mode: 'mow' | 'park') => app.call('husqvarna_automower.override_schedule', { override_mode, duration: { hours } }, { entity_id: id });
	const press = (key: string, ask: string) => sure(ask) && void app.toggle(m[key]);
</script>

{#if !mower}<div class="empty"><Icon name="mdi:robot-mower" />{t('Kein Mähroboter gewählt')}</div>
{:else}
	<div class="cols"><div class="stack">
		<section class="glass sheet">
			<div class="line"><span class={['round', { on: active }]}><Icon name="mdi:robot-mower" /></span><span class="grow"><b>{nameOf(mower, id)}</b><small>{mowerState(mower.state) ? t(mowerState(mower.state)) : stateText(mower)}</small></span>{#if battery !== undefined}<b class={{ bad: battery < 15 }}>{number(battery, 0)} %</b>{/if}</div>
			{#if alert}<div class={['note', { waits: alert.waits }]}><Icon name={alert.waits ? 'mdi:clock-outline' : 'mdi:alert-outline'} size={20} /><span class="grow">{t(alert.text)}</span>{#if !alert.waits && m.confirm}<button class="btn" onclick={() => app.toggle(m.confirm)}>{t('Störung bestätigen')}</button>{/if}</div>{/if}
			{#if !isGone(mower)}
				<div class="does">
					{#if active && can(mower, 2)}<button class="btn" onclick={() => run('pause')}><Icon name="mdi:pause" />{t('Pause')}</button>{:else if !active}<button class="btn primary" onclick={() => run('start_mowing')}><Icon name="mdi:play" />{t('Mähen')}</button>{/if}
					{#if mower.state !== 'docked' && can(mower, 4)}<button class="btn" onclick={() => run('dock')}><Icon name="mdi:home-import-outline" />{t('Zur Station')}</button>{/if}
				</div>
			{/if}
		</section>
		{#if override}
			<section class="glass sheet">
				<div class="between"><span class="label">{t('Am Zeitplan vorbei')}</span><b>{t('{n} Std', { n: hours })}</b></div>
				<Slider value={hours} min={1} max={24} label={t('Stunden')} oninput={(v) => (hours = v)} onset={(v) => (hours = v)} />
				<div class="does"><button class="btn" onclick={() => over('mow')}><Icon name="mdi:play" />{t('So lange mähen')}</button><button class="btn" onclick={() => over('park')}><Icon name="mdi:parking" />{t('So lange parken')}</button></div>
			</section>
		{/if}
		{#if rows.length}<section class="glass sheet">{#each rows as [key, label] (key)}<Row id={m[key]} name={t(label)} />{/each}</section>{/if}
		{#if worn}
			<section class="glass sheet">
				<div class="between"><span class="label">{t('Messer')}</span><b class={{ bad: (worn.percent ?? 100) <= 15 }}>{worn.percent === undefined ? t('{n} Std gelaufen', { n: number(worn.hours, 0) }) : `${number(worn.percent, 0)} %`}</b></div>
				{#if worn.percent !== undefined}<i class="life"><u class={{ low: worn.percent <= 15 }} style:width="{worn.percent}%"></u></i><small>{t('{n} Std gelaufen', { n: number(worn.hours, 0) })}</small>{/if}
				{#if m.bladeReset}<button class="btn" onclick={() => press('bladeReset', t('Sind neue Messer drin? Der Zähler beginnt dann von vorn.'))}><Icon name="mdi:restart" size={18} />{t('Messer gewechselt')}</button>{/if}
			</section>
		{/if}
		{#if plan.length}<section class="glass sheet"><span class="label">{t('Mähen einstellen')}</span>{#each plan as [key, label] (key)}<Row id={m[key]} name={t(label)} {word} />{/each}</section>{/if}
	</div><div class="stack">
		<DeviceRows ids={[id]} skip={Object.values(m)} {word} />
	</div></div>
{/if}

<style>
	.line .grow > * {
		display: block;
	}
	.does {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.does .btn {
		flex: 1;
	}
	.note {
		display: flex;
		align-items: center;
		gap: 9px;
		color: var(--bad);
	}
	.note.waits {
		color: var(--warn);
	}
	.bad {
		color: var(--bad);
	}
	.life {
		display: block;
		height: 8px;
		border-radius: 4px;
		background: var(--box);
		overflow: hidden;
	}
	.life u {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--good);
	}
	.life .low {
		background: var(--bad);
	}
</style>
