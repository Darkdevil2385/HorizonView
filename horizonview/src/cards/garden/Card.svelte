<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { duration, iconOf, isGone, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { nearby } from '../device';
	import { alertOf, bladesOf, can, mowerState, MOWS, ROLES } from './mower';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';

	let { config }: { config: Config } = $props();
	const mower = $derived(ha.get(config.mower));
	const kind = $derived(String(config.mower ?? '').split('.')[0]);
	/** Was der Mähroboter sonst noch meldet, wird an seinem Gerät gefunden */
	const m = $derived(nearby(config.mower, ROLES, config));
	const battery = $derived(config.battery ? ha.num(config.battery) : (mower?.attributes.battery_level ?? ha.num(m.battery)));
	const get = (key: string) => ha.get(m[key]);
	const shows = (part: string) => ((config.show as string[] | undefined) ?? ['alert', 'next', 'progress', 'blades']).includes(part);
	const active = $derived(MOWS.includes(mower?.state ?? ''));
	const alert = $derived(shows('alert') && !isGone(mower) ? (alertOf(get('error'), active ? undefined : get('reason')) ?? (mower?.state === 'error' ? { text: 'Störung', waits: false } : undefined)) : undefined);
	const next = $derived(shows('next') && !active && !isGone(get('next')) ? stateText(get('next')) : '');
	const done = $derived(shows('progress') && active ? ha.num(m.progress) : undefined);
	const worn = $derived(shows('blades') ? bladesOf(get('blades'), get('bladeLimit'), Number(config.bladeLife) || undefined) : undefined);
	const call = (mow: string, vac: string) => app.call(kind === 'vacuum' ? `vacuum.${vac}` : `lawn_mower.${mow}`, {}, { entity_id: config.mower });
	const water = $derived(((config.water ?? []) as string[]).filter(Boolean));
	const soil = $derived(((config.soil ?? []) as string[]).filter(Boolean));
	const dry = $derived(Number(config.dry) || 25);
	const values = $derived(((config.values ?? []) as string[]).filter(Boolean));
	const short = (id: string) => nameOf(ha.get(id), id).replace(/[\s-]*(Bodenfeuchtigkeit|Bodenfeuchte|Feuchtigkeit|Feuchte|Soil moisture|Moisture)$/i, '') || nameOf(ha.get(id), id);
	function pour(id: string) {
		const on = isOn(ha.get(id));
		if (!on && config.ask && !sure(t('{name} wirklich einschalten?', { name: nameOf(ha.get(id), id) }))) return;
		void (id.startsWith('valve.') ? app.call(`valve.${on ? 'close' : 'open'}_valve`, {}, { entity_id: id }) : app.toggle(id));
	}
</script>

<h3>{config.title || t('Garten')}</h3>
{#if !config.mower && !water.length && !soil.length && !values.length}<div class="empty"><Icon name="mdi:sprout-outline" />{t('Wähle Mähroboter, Bewässerung oder Bodenfeuchte')}</div>{/if}
{#if config.mower}
	<div class={['robot', { active }]}>
	<div class="mower">
		<button class="flex grow" onclick={() => app.more('garden', config)}><span class="round"><Icon name="mdi:robot-mower" /></span><span class="grow"><b class="cut">{nameOf(mower, config.mower)}</b><small>{[mowerState(mower?.state ?? '') ? t(mowerState(mower!.state)) : stateText(mower), battery === undefined ? '' : `${number(battery, 0)} %`, next && t('Start {time}', { time: next })].filter(Boolean).join(' · ')}</small></span></button>
		{#if !isGone(mower)}
			{#if active && can(mower, 2)}<button class="round s" aria-label={t('Pause')} title={t('Pause')} onclick={() => call('pause', 'pause')}><Icon name="mdi:pause" /></button>
			{:else if !active}<button class="round s" aria-label={t('Mähen')} title={t('Mähen')} onclick={() => call('start_mowing', 'start')}><Icon name="mdi:play" /></button>{/if}
			{#if mower?.state !== 'docked' && can(mower, 4)}<button class="round s" aria-label={t('Zur Station')} title={t('Zur Station')} onclick={() => call('dock', 'return_to_base')}><Icon name="mdi:home-import-outline" /></button>{/if}
		{/if}
	</div>
	{#if alert}<button class={['note', { waits: alert.waits }]} onclick={() => app.more('garden', config)}><Icon name={alert.waits ? 'mdi:clock-outline' : 'mdi:alert-outline'} size={18} />{t(alert.text)}</button>{/if}
	{#if done !== undefined}<div class="done"><i><u style:width="{Math.min(100, Math.max(0, done))}%"></u></i><small>{number(done, 0)} %</small></div>{/if}
	{#if worn && (worn.percent ?? 100) <= 15}<button class="note waits" onclick={() => app.more('garden', config)}><Icon name="mdi:saw-blade" size={18} />{worn.percent ? t('Messer bald wechseln') : t('Messer wechseln')}</button>{/if}
	</div>
{/if}
{#each water as id (id)}
	{const e = $derived(ha.get(id))}
	<div class={['tap', { flows: isOn(e) }]}>
		<button class="flex grow" onclick={() => app.details(id)}><span class="round s"><Icon name={isOn(e) ? 'mdi:sprinkler-variant' : 'mdi:water-outline'} /></span><span class="grow"><b class="cut">{nameOf(e, id)}</b><small>{isOn(e) ? t('Läuft seit {time}', { time: duration(Math.max(0, (app.now.getTime() - Date.parse(e!.last_changed)) / 60_000)) }) : stateText(e)}</small></span></button>
		<Switch on={isOn(e)} label={nameOf(e, id)} disabled={isGone(e)} onchange={() => pour(id)} />
	</div>
{/each}
{#if soil.length}
	<div class="soil">
		{#each soil as id (id)}
			{const n = $derived(ha.num(id))}
			<button class={{ dry: n !== undefined && n < dry }} onclick={() => app.details(id)}><span class="cut">{short(id)}</span><b>{n === undefined ? '–' : `${number(n, 0)} %`}</b><i><u style:width="{Math.min(100, Math.max(0, n ?? 0))}%"></u></i>{#if n !== undefined && n < dry}<small>{t('Zu trocken')}</small>{/if}</button>
		{/each}
	</div>
{/if}
{#if values.length}<div class="values">{#each values as id (id)}<button class="chip" onclick={() => app.details(id)}><Icon name={iconOf(ha.get(id), id)} size={16} />{nameOf(ha.get(id), id)} <b>{stateText(ha.get(id))}</b></button>{/each}</div>{/if}

<style>
	.mower {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.robot {
		display: grid;
		gap: 8px;
	}
	.note {
		display: flex;
		align-items: center;
		gap: 8px;
		text-align: left;
		font-size: 13px;
		color: var(--bad);
	}
	.note.waits {
		color: var(--warn);
	}
	.done {
		display: flex;
		align-items: center;
		gap: 9px;
	}
	.done i {
		flex: 1;
		height: 6px;
		border-radius: 3px;
		background: var(--hover);
		overflow: hidden;
	}
	.done u {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--good);
		transition: width 1s;
	}
	.tap {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.robot,
	.tap {
		margin-top: 9px;
		padding: 9px 11px;
		border-radius: 18px;
		background: var(--box);
	}
	span.grow > * {
		display: block;
	}
	.active .flex .round {
		background: var(--good);
		color: #10231a;
	}
	.flows .flex .round {
		background: #4fa8e8;
		color: #06213a;
	}
	.soil {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
		gap: 9px;
		margin-top: 9px;
	}
	.soil button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 6px 9px;
		padding: 11px 13px;
		border-radius: 16px;
		background: var(--box);
		text-align: left;
		font-size: 13px;
	}
	.soil i {
		grid-column: 1 / -1;
		height: 6px;
		border-radius: 3px;
		background: var(--hover);
		overflow: hidden;
	}
	.soil u {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: #4fa8e8;
	}
	.dry u {
		background: var(--warn);
	}
	.dry small {
		grid-column: 1 / -1;
		color: var(--warn);
	}
	.values {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 11px;
	}
</style>
