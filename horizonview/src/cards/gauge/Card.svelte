<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, nameOf, number, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Meter from './Meter.svelte';
	import Rings from './Rings.svelte';
	import { ringColor, RINGS, stageAt, stagesOf } from './values';
	let { config }: { config: Config } = $props();
	const view = $derived((config.view || 'round') as 'round' | 'half' | 'bar' | 'number' | 'rings');
	/** Was ein weiterer Sensor nicht selbst angibt, gilt von der Karte */
	const all = $derived([config, ...((config.items ?? []) as Config[]).filter((i) => i.entity).map((i) => ({ ...config, name: undefined, icon: undefined, ...(config.view === 'rings' ? { color: undefined } : {}), ...i }) as Config)].filter((c, i) => c.entity || !i));
	const given = (v: unknown) => v !== undefined && v !== '';

	function read(c: Config, i = 0) {
		const e = ha.get(c.entity);
		const value = ha.num(c.entity);
		const [min, max] = [Number(c.min ?? 0), Number(c.max ?? 100)];
		const stages = stagesOf(c, min);
		const stage = stageAt(stages, value);
		const unit = given(c.unit) ? c.unit : (e?.attributes.unit_of_measurement ?? '');
		// Ohne eigene Angaben bleibt es bei der Schreibweise, die überall gilt
		const text = !c.entity ? '–' : value !== undefined && (given(c.digits) || given(c.unit)) ? `${number(value, given(c.digits) ? Number(c.digits) : 2)}${unit ? ` ${unit}` : ''}` : stateText(e);
		return { id: c.entity as string, e, value, min, max, stages, stage, text, tone: stage?.color ?? (c.color || (config.view === 'rings' ? ringColor(i) : 'var(--accent)')), name: c.name || (c.entity ? nameOf(e, c.entity) : t('Sensor wählen')), icon: c.icon || (config.icons ? iconOf(e, c.entity) : '') };
	}
</script>

{#if config.title}<h3>{config.title}</h3>{/if}
{#if view === 'rings'}<Rings list={all.slice(0, RINGS).map(read)} {config} />{:else}
<div class={['all', `as-${view}`, { many: all.length > 1 }]} style:--cols={Number(config.columns) || undefined}>
	{#each all as c, i (i)}
		{const m = $derived(read(c))}
		<div class="cell">
			<button class={['box', `as-${view}`]} aria-label="{m.name}: {m.text}" onclick={() => app.details(m.id)}>
				{#if view === 'bar'}
					<span class="between top">{#if m.icon}<span class="icon" style:color={m.tone}><Icon name={m.icon} size={19} /></span>{/if}{#if config.names !== false}<b class="cut grow">{m.name}</b>{/if}<b class="value">{m.text}</b></span>
					<Meter {view} value={m.value} min={m.min} max={m.max} tone={m.tone} stages={config.band ? m.stages : []} width={Number(config.width) || 15} scale={config.scale ? [number(m.min), number(m.max)] : undefined} />
				{:else if view === 'number'}
					{#if m.icon}<span class="icon" style:color={m.tone}><Icon name={m.icon} size={26} /></span>{/if}
					<span class="big" style:color={m.stages.length ? m.tone : undefined}>{m.text}</span>
				{:else}
					<span class="meter">
						<Meter {view} value={m.value} min={m.min} max={m.max} tone={m.tone} stages={config.band ? m.stages : []} width={Number(config.width) || 15} scale={config.scale ? [number(m.min), number(m.max)] : undefined} />
						<span class="reading">{#if m.icon}<span class="icon" style:color={m.tone}><Icon name={m.icon} size={22} /></span>{/if}<span class="big">{m.text}</span></span>
					</span>
				{/if}
				{#if m.stage?.name}<small class="stage"><i style:background={m.tone}></i>{m.stage.name}</small>{/if}
				{#if view !== 'bar' && config.names !== false}<b class="cut">{m.name}</b>{/if}
			</button>
			{#if config.trend && m.id}<div class="trend"><Graph lines={[{ id: m.id, name: m.name, color: m.tone }]} look={{ shape: 'smooth' }} hours={Number(config.hours) || 24} height={38} axis={false} legend={false} /></div>{/if}
		</div>
	{/each}
</div>
{/if}

<style>
	h3 {
		margin-bottom: 10px;
	}
	.all {
		display: grid;
		flex: 1;
		align-content: center;
		gap: 14px;
	}
	.many {
		grid-template-columns: repeat(var(--cols, auto-fit), minmax(var(--least, 104px), 1fr));
	}
	/* Mit fester Spaltenzahl darf eine Spalte beliebig schmal werden */
	.many[style*='--cols'] {
		--least: 0px;
	}
	.many.as-bar:not([style*='--cols']) {
		grid-template-columns: minmax(0, 1fr);
	}
	.cell {
		display: grid;
		align-content: start;
		min-width: 0;
		gap: 6px;
	}
	.box {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 4px;
		min-width: 0;
		text-align: center;
	}
	.box > .cut {
		max-width: 100%;
	}
	.box.as-bar {
		gap: 7px;
		text-align: left;
	}
	.top {
		width: 100%;
		gap: 9px;
	}
	.value {
		white-space: nowrap;
		margin-left: auto;
	}
	.meter {
		position: relative;
		display: block;
		width: min(100%, 230px);
	}
	.as-round .meter {
		margin-bottom: -14px;
	}
	.reading {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 3px;
	}
	.as-half .reading {
		place-content: end center;
		padding-bottom: 5%;
	}
	.many .meter {
		width: min(100%, 170px);
	}
	.many .meter .big {
		font-size: 17px;
	}
	.icon {
		display: grid;
		flex: none;
	}
	.stage {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-inline: auto;
	}
	.stage i {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}
	.as-bar .stage {
		margin-inline: 0;
		justify-self: start;
	}
	.trend {
		width: 100%;
		min-width: 0;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .meter {
		width: min(100%, 140px);
	}
	:global([data-fit~='1']) .as-round .meter {
		margin-bottom: -8px;
	}
	:global([data-fit~='1']) .all {
		gap: 8px;
	}
	:global([data-fit~='1']) .trend {
		display: none;
	}
	:global([data-fit~='2']) .meter {
		width: min(100%, 92px);
	}
	:global([data-fit~='2']) .as-round .meter {
		margin-bottom: -5px;
	}
	:global([data-fit~='2']) .stage,
	:global([data-fit~='2']) .meter :global(.icon) {
		display: none;
	}
	:global([data-fit~='3']) .meter {
		width: auto;
		margin: 0;
	}
	:global([data-fit~='3']) .meter > :global(svg) {
		display: none;
	}
	:global([data-fit~='3']) .reading {
		position: static;
	}
	:global([data-fit~='3']) .box {
		gap: 0;
	}
</style>
