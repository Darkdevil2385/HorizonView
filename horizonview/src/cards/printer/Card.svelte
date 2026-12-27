<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import Camera from '$lib/entity/Camera.svelte';
	import { clock, duration, isGone, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { percent, PRINT_TEXT, printLeft, printState } from './logic';

	let { config }: { config: Config } = $props();
	const get = (key: string) => ha.get(config[key]);
	const phase = $derived(printState(get('status')));
	const busy = $derived(phase === 'print' || phase === 'pause');
	const done = $derived(percent(get('progress')));
	const left = $derived(busy ? printLeft(get('left'), app.now.getTime()) : undefined);
	const file = $derived(isGone(get('file')) ? '' : get('file')!.state.replace(/\.(gcode|3mf|bgcode|ctb|goo|pwmx|pwma|pm3|pm4n?|cbddlp)(\.3mf)?$/i, ''));
	const layers = $derived(!isGone(get('layer')) && busy ? `${number(Number(get('layer')!.state), 0)}${isGone(get('layers')) ? '' : ` / ${number(Number(get('layers')!.state), 0)}`}` : '');
	const show = $derived(config.show === 'off' ? undefined : config.show === 'camera' || (!config.show && busy && config.camera) ? 'camera' : config.picture ? 'picture' : undefined);
	const image = $derived(ha.url(get('picture')?.attributes.entity_picture));
	let broken = $state<string>();
	const press = (key: string, ask?: string) => (!ask || sure(ask)) && void app.call(`${config[key].split('.')[0]}.${config[key].startsWith('button.') ? 'press' : 'turn_on'}`, {}, { entity_id: config[key] });
	const values = $derived([['nozzle', 'mdi:printer-3d-nozzle-outline', t('Düse')], ['bed', 'mdi:radiator', t('Druckbett')], ['chamber', 'mdi:thermometer', t('Innenraum')], ['uv', 'mdi:lightbulb-on-outline', t('UV-Lampe')], ['vat', 'mdi:cup-water', t('Harztank')]].filter(([key]) => !isGone(get(key))).map(([key, icon, label]) => ({ id: config[key] as string, icon, label, text: stateText(get(key)) })).concat(((config.values ?? []) as string[]).map((id) => ({ id, icon: 'mdi:circle-small', label: nameOf(ha.get(id), id), text: stateText(ha.get(id)) }))));
</script>

{#if !config.status}<div class="empty"><Icon name="mdi:printer-3d" />{t('Wähle den Status deines Druckers')}</div>
{:else}
	<div class="between">
		<button class="grow" onclick={() => app.details(config.status)}><b class="cut">{config.name || t('3D-Drucker')}</b><small class={{ bad: phase === 'error', good: phase === 'done' }}>{t(PRINT_TEXT[phase])}</small></button>
		{#if config.light && !isGone(get('light'))}<button class={['round s', { on: isOn(get('light')) }]} aria-label={t('Licht im Drucker')} aria-pressed={isOn(get('light'))} onclick={() => app.toggle(config.light)}><Icon name="mdi:lightbulb-outline" /></button>{/if}
		{#if phase === 'print' && config.pause}<button class="round s" aria-label={t('Pause')} title={t('Pause')} onclick={() => press('pause')}><Icon name="mdi:pause" /></button>{/if}
		{#if phase === 'pause' && config.resume}<button class="round s" aria-label={t('Weiter')} title={t('Weiter')} onclick={() => press('resume')}><Icon name="mdi:play" /></button>{/if}
		{#if busy && config.stop}<button class="round s" aria-label={t('Abbrechen')} title={t('Abbrechen')} onclick={() => press('stop', t('Druck wirklich abbrechen? Er lässt sich nicht fortsetzen.'))}><Icon name="mdi:stop" /></button>{/if}
	</div>
	{#if show === 'camera' && config.camera}<button class="view" aria-label={t('Kamera')} onclick={() => app.details(config.camera)}><Camera id={config.camera} every={8} /></button>
	{:else if show === 'picture' && image && broken !== image}<div class="view model"><img src={image} alt={file} onerror={() => (broken = image)} /></div>{/if}
	{#if busy || (phase === 'done' && file)}
		<div class="now">
			{#if done !== undefined}<strong>{number(done, 0)}<small>%</small></strong>{/if}
			<span class="grow"><b class="cut">{file || t('Druck läuft')}</b><small>{[left === undefined ? '' : t('noch {time}', { time: duration(left) }), left === undefined ? '' : t('fertig um {time}', { time: clock(app.now.getTime() + left * 60_000) }), layers && t('Schicht {n}', { n: layers })].filter(Boolean).join(' · ')}</small></span>
		</div>
		{#if done !== undefined}<div class={['bar', { still: phase !== 'print' }]}><i style:width="{done}%"></i></div>{/if}
	{/if}
	{#if values.length}<div class="values">{#each values as v (v.id)}<button onclick={() => app.details(v.id)}><Icon name={v.icon} size={18} /><span><small>{v.label}</small><b>{v.text}</b></span></button>{/each}</div>{/if}
{/if}

<style>
	.between > .grow {
		text-align: left;
	}
	.between > .grow > * {
		display: block;
	}
	.good {
		color: var(--good);
	}
	.view {
		position: relative;
		width: 100%;
		aspect-ratio: 16 / 9;
		margin-top: 11px;
		border-radius: 16px;
		overflow: hidden;
		background: var(--box);
	}
	.model {
		aspect-ratio: auto;
		height: 150px;
	}
	.model img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
	.now {
		display: flex;
		align-items: center;
		gap: 13px;
		margin-top: 11px;
	}
	.now .grow > * {
		display: block;
	}
	strong {
		font-size: 34px;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	strong small {
		font-size: 16px;
	}
	.bar {
		height: 8px;
		margin-top: 9px;
		border-radius: 4px;
		background: var(--box);
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--accent);
		transition: width 1s;
	}
	.still i {
		opacity: 0.55;
	}
	.values {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
		gap: 8px;
		margin-top: 11px;
	}
	.values button {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 9px 11px;
		border-radius: 14px;
		background: var(--box);
		text-align: left;
	}
	.values span > * {
		display: block;
	}
	:global([data-fit]) .view {
		flex: 1;
		min-height: 60px;
		aspect-ratio: auto;
	}
</style>
