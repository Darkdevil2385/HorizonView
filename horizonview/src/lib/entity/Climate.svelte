<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import { readable } from '$lib/design';
	import { ha } from '$lib/ha/ha.svelte';
	import { isGone, nameOf, number, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Dial from '$lib/ui/Dial.svelte';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { applyQuick, GROUPS, MODES, onToneOf, quickActive, roomSensor, setMode, toneOf } from './climate';

	/** `full`: im Fenster alles zeigen, auch was die Karte weglässt */
	let { id, config = {}, full = false }: { id: string; config?: Config; full?: boolean } = $props();
	const linked = $derived((config.linked ?? []) as string[]);
	const view = $derived(full ? '' : (config.view ?? ''));
	const given = (v: unknown, or: unknown, last: number) => Number(v !== undefined && v !== '' ? v : (or ?? last)) || last;

	const e = $derived(ha.get(id));
	const a = $derived(e?.attributes ?? {});
	const tone = $derived(toneOf(e?.state, a.hvac_action));
	const step = $derived(given(config.step, a.target_temp_step, 0.5));
	const min = $derived(given(config.min, a.min_temp, 7));
	const max = $derived(given(config.max, a.max_temp, 35));
	const target = $derived<number | undefined>(a.temperature ?? undefined);
	const off = $derived(!e || e.state === 'off' || isGone(e));
	const wet = $derived(ha.num(config.humidity) ?? a.current_humidity);
	const outside = $derived(ha.num(config.outdoor));
	const open = $derived(config.window ? ha.get(config.window)?.state === 'on' : a.window_open === true);
	/** Heizen und Kühlen zugleich: zwei Grenzen statt einer Zieltemperatur */
	const range = $derived(!off && a.temperature == null && a.target_temp_low != null && a.target_temp_high != null);
	const setRange = (low: number, high: number) => app.call('climate.set_temperature', { target_temp_low: Math.min(low, high), target_temp_high: Math.max(low, high) }, { entity_id: id });

	let wanted = $state<number>();
	let timer = 0;
	const shown = $derived(wanted ?? target);

	/** Mehrfaches Tippen auf + und − ergibt einen Befehl */
	function set(value: number) {
		wanted = Math.min(max, Math.max(min, Math.round(value / step) * step));
		clearTimeout(timer);
		timer = window.setTimeout(async () => {
			await app.call('climate.set_temperature', { temperature: wanted }, { entity_id: id });
			timer = window.setTimeout(() => (wanted = undefined), 1500);
		}, 500);
	}
	/** Betriebsarten: gewählte in eigener Reihenfolge, sonst alle */
	const modes = $derived.by(() => {
		const all = list(a.hvac_modes);
		return !full && config.modes ? (config.modes as string[]).filter((m) => all.includes(m)) : all;
	});
	const groups = $derived((full || config.extras !== false ? GROUPS : []).filter((g) => full || !config.groups || config.groups.includes(g.key)).map((g) => ({ ...g, options: list(a[g.list]), now: a[g.key] })));
	const quick = $derived(((config.quick ?? []) as Config[]).filter((q) => q.mode || q.temperature !== undefined));
	const values = $derived(((config.values ?? []) as string[]).filter((v) => ha.get(v)));
	const trend = $derived(!full && config.trend ? config.sensor || roomSensor(id) : undefined);
	const list = (value: unknown) => (Array.isArray(value) ? (value as string[]) : []);
	const short = (text: string) => /^auto$/i.test(text) ? 'Auto' : t(({ low: 'Leise', medium: 'Mittel', high: 'Stark', silent: 'Leise', quiet: 'Leise', on: 'An', windnice: 'Komfort', none: 'Normal', eco: 'Eco', boost: 'Boost', away: 'Abwesend', off: 'Aus', vertical: 'Vertikal', horizontal: 'Horizontal', both: 'Beide', comfort: 'Komfort', sleep: 'Schlafen' } as Record<string, string>)[text.toLowerCase()] ?? text);
</script>

<div class="climate" style:--tone={tone} style:--on-tone={onToneOf(tone)}>
	{#if view === ''}<Dial value={shown} {min} {max} {step} {tone} label={t('Zieltemperatur')} onset={off || range ? undefined : set}>
		{#snippet children(value)}
			<span class="tone"><Icon name={MODES[e?.state ?? '']?.[1] ?? 'mdi:thermostat'} size={22} /></span>
			<span class="value">{off || value === undefined ? (a.current_temperature !== undefined ? `${number(a.current_temperature)}°` : '–') : `${number(value)}°`}</span>
			<small>{off ? (isGone(e) ? t('Nicht erreichbar') : t('Ausgeschaltet')) : t('Raum {temp} °C', { temp: a.current_temperature === undefined ? '–' : number(a.current_temperature) })}</small>
		{/snippet}
	</Dial>
	{:else}
		<div class="plain">
			<span class="tone"><Icon name={MODES[e?.state ?? '']?.[1] ?? 'mdi:thermostat'} size={24} /></span>
			<span class="value">{off || shown === undefined ? (a.current_temperature !== undefined ? `${number(a.current_temperature)}°` : '–') : `${number(shown)}°`}</span>
			<small>{off ? (isGone(e) ? t('Nicht erreichbar') : t('Ausgeschaltet')) : t('Raum {temp} °C', { temp: a.current_temperature === undefined ? '–' : number(a.current_temperature) })}</small>
		</div>
		{#if view === 'slider' && !range && !off}<div style:--accent={tone}><Slider value={shown} {min} {max} {step} label={t('Zieltemperatur')} onset={set} /></div>{/if}
	{/if}
	{#if !range && view !== 'slider'}<div class="adjust between">
		<button class="round" aria-label={t('Kälter')} disabled={off} onclick={() => set((shown ?? 21) - step)}><Icon name="mdi:minus" /></button>
		<b><span class="name">{t('Zieltemperatur')}</span><span class="mini">{off || shown === undefined ? t('Aus') : `${number(shown)}°`}{#if a.current_temperature !== undefined}<small> · {t('Raum {temp} °C', { temp: number(a.current_temperature) })}</small>{/if}</span></b>
		<button class="round" aria-label={t('Wärmer')} disabled={off} onclick={() => set((shown ?? 21) + step)}><Icon name="mdi:plus" /></button>
	</div>{/if}
	{#if range}
		<div class="group">
			<div class="between"><span class="label">{t('Heizen unter')}</span><b>{number(a.target_temp_low)}°</b></div>
			<Slider value={a.target_temp_low} {min} {max} {step} label={t('Heizen unter')} onset={(v) => setRange(v, a.target_temp_high)} />
			<div class="between"><span class="label">{t('Kühlen über')}</span><b>{number(a.target_temp_high)}°</b></div>
			<Slider value={a.target_temp_high} {min} {max} {step} label={t('Kühlen über')} onset={(v) => setRange(a.target_temp_low, v)} />
		</div>
	{/if}
	{#if quick.length}
		<div class="quick">{#each quick as q, i (i)}{const on = $derived(quickActive(q, e?.state, a))}<button class={['chip', { on }]} aria-pressed={on} disabled={isGone(e)} style:background={on && q.color ? q.color : undefined} style:color={on && q.color ? readable(q.color) : undefined} onclick={() => applyQuick(id, q, linked)}><Icon name={q.icon || MODES[q.mode]?.[1] || 'mdi:lightning-bolt'} size={16} />{q.name || t(MODES[q.mode]?.[0] ?? 'Schnellwahl')}{#if !q.name && q.temperature !== undefined}{` ${number(Number(q.temperature))}°`}{/if}</button>{/each}</div>
	{/if}
	{#if modes.length}<div class="modes">
		{#each modes as mode (mode)}
			<button aria-label={t(MODES[mode]?.[0] ?? mode)} aria-pressed={e?.state === mode} onclick={() => setMode(id, mode, linked)}>
				<span class={['round', { sel: e?.state === mode }]}><Icon name={MODES[mode]?.[1]} /></span>
				<span class={['name', { hide: !full && config.names === false }]}>{t(MODES[mode]?.[0] ?? mode)}</span>
			</button>
		{/each}
	</div>{/if}
	{#each groups as group (group.key)}
		{#if group.options.length > 1}
			<div class="group">
				<div class="label">{t(group.name)}</div>
				{#if group.options.length <= 7 && group.options.map(short).join('').length < 34}
					<div class="seg">
						{#each group.options as option (option)}
							<button class={['cut', { on: group.now === option }]} aria-pressed={group.now === option} onclick={() => app.call(`climate.set_${group.key}`, { [group.key]: option }, { entity_id: id })}>{short(option)}</button>
						{/each}
					</div>
				{:else}
					<Select label={t(group.name)} value={group.now} options={group.options.map((o) => [o, short(o)] as const)} onchange={(v) => app.call(`climate.set_${group.key}`, { [group.key]: v }, { entity_id: id })} />
				{/if}
			</div>
		{/if}
	{/each}
	{#if trend}<div class="trend"><Graph lines={[{ id: trend, name: t('Raumtemperatur'), color: off ? undefined : tone }]} look={{ shape: 'smooth' }} hours={Number(config.hours) || 24} height={48} axis={false} legend={false} /></div>{/if}
	{#if wet !== undefined || outside !== undefined || open || values.length}
		<div class="flex facts">
			{#if open}<span class="chip open"><Icon name="mdi:window-open-variant" size={16} />{t('Fenster offen')}</span>{/if}
			{#if wet !== undefined}<span class="chip"><Icon name="mdi:water-percent" size={16} />{number(Number(wet), 0)} %</span>{/if}
			{#if outside !== undefined}<span class="chip"><Icon name="mdi:pine-tree" size={16} />{t('Außen')} {number(outside)}°</span>{/if}
			{#each values as v (v)}<button class="chip" onclick={() => app.details(v)}>{nameOf(ha.get(v), v)} <b>{stateText(ha.get(v))}</b></button>{/each}
		</div>
	{/if}
</div>

<style>
	.open {
		background: color-mix(in srgb, var(--bad) 26%, transparent);
	}
	.climate {
		display: grid;
		gap: 14px;
		min-width: 0;
	}
	.tone {
		color: var(--tone);
		display: grid;
	}
	.value {
		font-size: clamp(32px, calc(var(--vw, 1vw) * 3), 46px);
		font-weight: 500;
		letter-spacing: -0.05em;
		line-height: 1.1;
	}
	.plain {
		display: grid;
		justify-items: center;
		gap: 3px;
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 7px;
	}
	.hide {
		display: none;
	}
	.trend {
		min-width: 0;
	}
	.adjust {
		padding: 6px;
		border-radius: 30px;
		background: var(--box);
		font-size: 13px;
	}
	.modes {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-around;
		gap: 10px 6px;
	}
	.modes button {
		display: grid;
		justify-items: center;
		gap: 6px;
		min-width: 44px;
		font-size: 11px;
		font-weight: 650;
	}
	.sel {
		background: var(--tone);
		color: var(--on-tone);
	}
	.group {
		display: grid;
		gap: 8px;
	}
	.facts {
		justify-content: center;
		flex-wrap: wrap;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .climate {
		flex: 1;
		align-content: space-evenly;
	}
	:global([data-fit~='1']) .climate {
		gap: 8px;
	}
	:global([data-fit~='1']) .trend,
	:global([data-fit~='1']) .group {
		display: none;
	}
	:global([data-fit~='1']) .value {
		font-size: 30px;
	}
	:global([data-fit~='1']) .climate :global(.dial) {
		width: 165px;
	}
	:global([data-fit~='1']) .adjust {
		padding: 3px 5px;
	}
	:global([data-fit~='2']) .climate :global(.dial),
	:global([data-fit~='2']) .plain,
	:global([data-fit~='2']) .name,
	:global([data-fit~='2']) .facts {
		display: none;
	}
	:global([data-fit~='2']) .mini {
		display: inline;
	}
	:global([data-fit~='2']) .modes button {
		min-width: 30px;
	}
	:global([data-fit~='3']) .quick,
	:global([data-fit~='3']) .modes {
		display: none;
	}
</style>
