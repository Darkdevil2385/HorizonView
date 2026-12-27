<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, iconOf, isGone, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { INFO_START, roomEntities, roomInfo, roomSensor } from './logic';
	let { config }: { config: Config } = $props();

	const area = $derived(ha.areas.find((a) => a.area_id === config.area));
	const name = $derived(String(config.name || area?.name || ''));
	const ids = $derived<string[]>(config.entities?.length ? config.entities : roomEntities(config.area, ha.registry));
	const lights = $derived<string[]>(config.lights?.length ? config.lights : ids.filter((id) => domainOf(id) === 'light'));
	const lit = $derived(lights.filter((id) => isOn(ha.get(id))));
	const temp = $derived(config.temperature || area?.temperature_entity_id || (config.area && roomSensor('temperature', config.area, ha.registry, (id) => ha.get(id))));
	const wet = $derived(config.humidity || area?.humidity_entity_id || (config.area && roomSensor('humidity', config.area, ha.registry, (id) => ha.get(id))));
	const info = $derived(roomInfo(config.info ?? INFO_START, ids, lights, (id) => ha.get(id), ha.watts(config.power)));
	const all = () => app.call(`light.turn_${lit.length ? 'off' : 'on'}`, {}, { entity_id: lights });

	const list = $derived(config.view === 'list');
	const photo = $derived(config.view === 'photo' ? ha.url(config.image || area?.picture) : undefined);
	const quick = $derived(((config.quick ?? []) as string[]).filter(Boolean));
	const level = $derived(lit.length ? Math.round(lit.reduce((sum, id) => sum + (ha.get(id)!.attributes.brightness ?? 255) / 2.55, 0) / lit.length) : 0);
	const SWITCH = ['light', 'switch', 'fan', 'input_boolean', 'humidifier'];

	function open() {
		if (config.tap === 'view') return app.go(config.target || app.dash!.views[0].id);
		app.panel = { kind: 'room', name: name || t('Raum'), ids: [...new Set<string>([...ids, temp, wet].filter(Boolean))] };
	}
</script>

<div class={['room glass', { lit: lit.length && !photo, photo, tall: list || config.slider || quick.length, list }]} style:background-image={photo && `linear-gradient(#0a0e1a40, #0a0e1acc), url("${CSS.escape(photo)}")`}>
	<button class="open" aria-label={t('{name} öffnen', { name })} disabled={app.editing || config.tap === 'none'} onclick={open}></button>
	<div class="between"><span class={['round', { amber: lit.length }]}><Icon name={config.icon || area?.icon || 'mdi:door'} /></span>{#if lights.length && config.switch !== false}<Switch on={lit.length > 0} label={t('Licht in {name}', { name })} onchange={all} />{/if}</div>
	<div class="text">
		<b class="cut">{name || t('Raum wählen')}</b>
		<div class="between"><small class={['info', { icons: config.icons }]}>{#each info as x (x.key)}<span class={{ warn: x.warn }}>{#if config.icons}<Icon name={x.icon} size={14} />{/if}{x.text}</span>{/each}</small>{#if config.sensors !== false && ha.num(temp) !== undefined}<b class="nowrap">{number(ha.num(temp)!)}°{#if ha.num(wet) !== undefined}<small>{' · '}{number(ha.num(wet)!, 0)} %</small>{/if}</b>{/if}</div>
	</div>
	{#if config.slider && lights.length}<div class="use slide"><Slider value={level} label={t('Helligkeit von {name}', { name })} onset={(v) => (v ? app.call('light.turn_on', { brightness_pct: v }, { entity_id: lit.length ? lit : lights }) : app.call('light.turn_off', {}, { entity_id: lights }))} /></div>{/if}
	{#if quick.length}
		<div class="quick">{#each quick as id (id)}{const e = $derived(ha.get(id))}<button class={['round', { on: isOn(e) }]} disabled={isGone(e) && !['scene', 'script', 'button'].includes(domainOf(id))} aria-pressed={isOn(e)} aria-label={nameOf(e, id)} title={nameOf(e, id)} onclick={() => app.toggle(id)}><Icon name={iconOf(e, id)} /></button>{/each}</div>
	{/if}
	{#if list}
		<div class="use devices">
			{#each ids as id (id)}
				{const e = $derived(ha.get(id))}
				<div class="line"><button class="flex grow" onclick={() => app.details(id)}><Icon name={iconOf(e, id)} size={18} /><span class="grow cut">{nameOf(e, id)}</span>{#if !SWITCH.includes(domainOf(id))}<small class="nowrap">{stateText(e)}</small>{/if}</button>{#if SWITCH.includes(domainOf(id))}<Switch on={isOn(e)} label={nameOf(e, id)} disabled={isGone(e)} onchange={() => app.toggle(id)} />{/if}</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.room {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 18px;
		height: 100%;
		min-height: 124px;
		padding: 15px;
	}
	.tall {
		gap: 13px;
	}
	.photo {
		--fg: #fff;
		--dim: #ffffffd0;
		--box: #ffffff30;
		--line: #ffffff30;
		min-height: 170px;
		background-size: cover;
		background-position: center;
		color: #fff;
		text-shadow: 0 1px 6px #0008;
	}
	.open {
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}
	.open:disabled {
		opacity: 0;
	}
	.room > :not(.open) {
		pointer-events: none;
	}
	.room :global([role='switch']),
	.room > .use,
	.quick > button {
		pointer-events: auto;
		position: relative;
	}
	.photo .text,
	.tall:not(.list) .text {
		margin-top: auto;
	}
	.amber {
		background: var(--amber);
		color: #453514;
	}
	.text > .cut {
		display: block;
		font-size: 15px;
	}
	/* Wird es schmal, rutscht die Temperatur darunter, statt den Text zu quetschen */
	.text > .between {
		flex-wrap: wrap;
		gap: 2px 8px;
	}
	.info {
		flex: 1 1 105px;
		min-width: 0;
		line-height: 1.35;
	}
	.info span {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		max-width: 100%;
	}
	.info:not(.icons) span:not(:last-child)::after {
		content: '·';
		margin: 0 5px 0 2px;
	}
	.info.icons {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 9px;
	}
	.info .warn {
		color: var(--warn);
		font-weight: 700;
	}
	.lit .info .warn {
		color: #8a5a00;
	}
	.nowrap {
		white-space: nowrap;
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.devices .line {
		padding-block: 7px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .room {
		min-height: 0;
	}
	:global([data-fit]) .devices {
		flex: 1 1 0;
		min-height: 84px;
		overflow-y: auto;
	}
	:global([data-fit~='1']) .room {
		padding: 10px 13px;
		gap: 6px;
	}
	:global([data-fit~='1']) .devices,
	:global([data-fit~='2']) .slide,
	:global([data-fit~='2']) .quick {
		display: none;
	}
	:global([data-fit~='2']) .room {
		flex-direction: row;
		align-items: center;
		padding: 6px 12px;
		gap: 10px;
	}
	:global([data-fit~='2']) .room > .between {
		display: contents;
	}
	:global([data-fit~='2']) .text {
		order: 1;
		flex: 1;
		min-width: 0;
		margin: 0;
	}
	:global([data-fit~='2']) .room > .between :global([role='switch']) {
		order: 2;
	}
	:global([data-fit~='3']) .room {
		padding: 3px 11px;
	}
	:global([data-fit~='3']) .text small {
		display: none;
	}
	:global([data-fit~='2']) .text > .between {
		flex-wrap: nowrap;
	}
	:global([data-fit~='2']) .nowrap > small {
		display: none;
	}
	:global([data-fit~='2']) .photo .text {
		margin: 0;
	}
	:global([data-fit~='2']) .info {
		display: block;
		flex: 1 1 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global([data-fit~='3']) .text {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
</style>
