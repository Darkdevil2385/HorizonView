<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, iconOf, isGone, isOn, nameOf, power, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { leadOf, tintOf } from '$lib/entity/light';
	import Slider from '$lib/ui/Slider.svelte';
	import { describeMoment, nextEvent } from '$lib/timers';
	import { timers } from '$lib/timers.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import Control from './Control.svelte';
	let { config }: { config: Config } = $props();

	const groups = $derived(
		((config.groups ?? []) as Config[]).map((g) => {
			const ids = ((g.entities ?? []) as string[]).filter(Boolean);
			// Gruppe aus HA schaltet alle Lampen auf einmal, sonst einzeln
			const targets = g.main ? [g.main as string] : ids;
			const lamps = targets.filter((id) => domainOf(id) === 'light');
			const lit = targets.filter((id) => isOn(ha.get(id)));
			const levels = lamps.map((id) => ha.get(id)).filter((e) => e?.state === 'on').map((e) => (e!.attributes.brightness ?? 255) / 2.55);
			return { name: (g.name as string) || (g.main ? nameOf(ha.get(g.main), g.main) : t('Lampen')), main: g.main as string | undefined, ids, targets, lamps, on: lit.length > 0, count: ids.filter((id) => isOn(ha.get(id))).length, level: levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : 0, buttons: (g.buttons ?? []) as Config[] };
		})
	);
	$effect(() => timers.watch());
	/** Nächste Schaltung eines Geräts nach Zeitplan */
	const next = (id: string) => {
		const event = timers.list.filter((x) => x.timer.entity_id === id && ha.get(x.automation)?.state === 'on').map((x) => nextEvent(x.timer, app.now)).filter((x) => x !== undefined).sort((a, b) => a.at.getTime() - b.at.getTime())[0];
		const time = event && describeMoment(event.at, app.now);
		return time && (event.action === 'on' ? t('{time} an', { time }) : t('{time} aus', { time }));
	};
	const all = $derived([...new Set(groups.flatMap((g) => g.targets))]);
	const total = $derived(groups.reduce((sum, g) => sum + g.count, 0));
	const turn = (ids: string[], on: boolean) => ids.length && app.call(`homeassistant.turn_${on ? 'on' : 'off'}`, {}, { entity_id: ids });
	/** Jede Gruppe als eigene Karte, mit Drehregler und Farbkreis oder als Liste */
	const single = $derived(config.single !== false);
	const dials = $derived(config.view !== 'list');
	const columns = $derived(Number(config.columns) || undefined);
</script>

{#snippet lampList(g: (typeof groups)[number])}
	{#if g.buttons.length}
		<div class="buttons">{#each g.buttons as b, n (n)}<button class="btn" onclick={() => app.run(b.action ?? { type: 'toggle' }, b.entity)}><Icon name={b.icon} size={18} />{b.name}</button>{/each}</div>
	{/if}
	{#if !dials || g.ids.length > 1 || g.ids[0] !== g.targets[0] || !g.lamps.length}
		<div class={['lamps', { small: dials && g.ids.length > 1 }]}>
			{#each g.ids as id (id)}
				{const e = $derived(ha.get(id))}
				{const watt = $derived(ha.watts(id.replace(/^switch\./, 'sensor.') + '_leistung') ?? ha.watts(id.replace(/^switch\./, 'sensor.') + '_power'))}
				{const plan = $derived(next(id))}
				<div class={['lamp', { lit: isOn(e), gone: isGone(e) }]}>
					<button class="flex grow" onclick={() => app.details(id)}>
						<span class="round s" style:background={isOn(e) ? tintOf(e) : undefined}><Icon name={iconOf(e, id)} /></span>
						<span class="grow"><b class="cut">{nameOf(e, id)}</b><small class="cut">{isOn(e) && e?.attributes.brightness ? `${Math.round(e.attributes.brightness / 2.55)} %` : stateText(e)}{domainOf(id) === 'switch' && isOn(e) && watt !== undefined ? ` · ${power(watt)}` : ''}</small>{#if plan}<small class="cut"><Icon name="mdi:clock-outline" size={12} /> {plan}</small>{/if}</span>
					</button>
					<Switch on={isOn(e)} label={nameOf(e, id)} disabled={isGone(e)} onchange={() => app.toggle(id)} />
				</div>
			{/each}
		</div>
	{/if}
{/snippet}

{#if groups.length > 1 || config.title || !single}<div class="between top">
	<div><h2>{config.title || t('Beleuchtung')}</h2><small>{total ? t('{n} an', { n: total }) : t('Alles aus')}</small></div>
	<div class="flex">
		<button class="btn" onclick={() => turn(all, true)}><Icon name="mdi:lightbulb-on-outline" size={18} />{t('Alle an')}</button>
		<button class="btn" onclick={() => turn(all, false)}><Icon name="mdi:lightbulb-off-outline" size={18} />{t('Alle aus')}</button>
	</div>
</div>{/if}
<div class={['groups', { single, dials }]} style:--n={columns}>
	{#each groups as g, i (i)}
		{const lead = $derived(leadOf(g.lamps))}
		{const more = () => app.more('lights', { name: g.name, main: g.main, entities: g.ids.length ? g.ids : g.targets })}
		<section class={{ glass: single, plain: dials && !g.lamps.length }}>
			<div class="flex head">
				{#if dials}<span class={['round', { lit: g.on }]} style:background={g.on ? tintOf(ha.get(lead)) : undefined}><Icon name={lead ? 'mdi:lightbulb-group-outline' : 'mdi:power-socket-de'} /></span>{/if}
				<button class="grow" disabled={!g.targets.length} onclick={more}><h3 class="cut">{g.name}</h3>{#if g.targets.length}<small class="cut">{g.ids.length > 1 ? t('{n} von {all} an', { n: g.count, all: g.ids.length }) : stateText(ha.get(g.targets[0]))}{g.on && g.level ? ` · ${g.level} %` : ''}</small>{/if}</button>
				{#if g.targets.length}<Switch on={g.on} label={g.name} onchange={(on) => turn(g.targets, on)} />{/if}
			</div>
			{#if dials}<Control lamps={g.lamps} name={g.name} level={g.level}>{@render lampList(g)}</Control>
			{:else}
				{#if g.lamps.length}<Slider value={g.level} label={t('Helligkeit von {name}', { name: g.name })} onset={(v) => (v ? app.call('light.turn_on', { brightness_pct: v }, { entity_id: g.lamps }) : turn(g.lamps, false))} />{/if}
				{@render lampList(g)}
			{/if}
		</section>
	{:else}<div class={['empty', { glass: single }]}><Icon name="mdi:lightbulb-group-outline" />{t('Noch keine Lampen gewählt')}</div>{/each}
</div>

<style>
	.top {
		flex-wrap: wrap;
		margin-bottom: 16px;
	}
	.groups {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
		gap: 22px var(--gap);
	}
	.groups[style*='--n'] {
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	.groups.single {
		gap: var(--gap);
	}
	section {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}
	section.glass {
		padding: var(--pad);
	}
	.head .grow > * {
		display: block;
	}
	.lamps {
		display: grid;
		gap: 8px;
	}
	.lamp {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 12px;
		border-radius: 16px;
		border: 1px solid var(--line);
	}
	.lamp:not(.lit) {
		background: var(--box);
	}
	.head > .grow:disabled {
		opacity: 1;
	}
	.lamps.small {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
	}
	.small .lamp {
		padding: 6px 8px;
		font-size: 13px;
	}
	.round.lit {
		color: #2f2410;
	}
	.lamp .grow .grow > * {
		display: block;
	}
	.lamp.lit .round {
		color: #2f2410;
	}
	.gone {
		opacity: 0.55;
	}
	.buttons {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .groups:not(.dials) {
		flex: 1 1 0;
		min-height: 190px;
		overflow-y: auto;
		align-content: start;
	}
	:global([data-fit~='1']) .top {
		margin-bottom: 8px;
		flex-wrap: nowrap;
	}
	:global([data-fit~='1']) .groups:not(.dials) {
		gap: 12px var(--gap);
		min-height: 130px;
	}
	:global([data-fit~='1']) section {
		gap: 6px;
	}
	:global([data-fit~='1']) .lamps {
		gap: 5px;
	}
	:global([data-fit~='1']) .lamp {
		padding: 4px 10px;
	}
	/* Ohne Regler ist die Liste alles, was die Karte zeigt: sie bleibt eine Stufe länger */
	:global([data-fit~='2']) section:not(.plain) .lamps,
	:global([data-fit~='3']) .lamps {
		display: none;
	}
	:global([data-fit~='2']) .groups:not(.dials) {
		flex: 1 0 auto;
		min-height: 0;
		overflow: visible;
	}
	:global([data-fit~='2']) .top {
		margin-bottom: 5px;
	}
	:global([data-fit~='3']) .buttons,
	:global([data-fit~='3']) section > :global(input) {
		display: none;
	}
	:global([data-fit~='3']) .groups:not(.dials) {
		gap: 5px var(--gap);
	}
	:global([data-fit~='2']) .dials section.glass {
		padding-block: 10px;
	}
	:global([data-fit~='4']) .dials section.glass {
		padding-block: 6px;
	}
	:global([data-fit~='4']) .top {
		display: none;
	}
</style>
