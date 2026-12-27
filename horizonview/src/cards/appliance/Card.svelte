<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, duration, isGone, isOn, nameOf, power as powerText, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Row from '$lib/entity/Row.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import { applianceState, minutesLeft, optionName, running, RUNS_FROM, wattsOf } from './logic';
	let { config }: { config: Config } = $props();

	const e = $derived(ha.get(config.state));
	const power = $derived(ha.get(config.power));
	/** Nur eine Steckdose mit Strommessung: Dann sagt der Verbrauch, ob es läuft */
	const watts = $derived(wattsOf(e));
	const runs = $derived(watts === undefined ? running(e?.state) : watts >= Number(config.runFrom || RUNS_FROM));
	const word = $derived(watts === undefined ? t(applianceState(e?.state)) : `${runs ? t('Läuft') : t('Bereit')} · ${powerText(watts)}`);
	const left = $derived(runs || e?.state === 'pause' ? (minutesLeft(ha.get(config.end), app.now.getTime()) ?? minutesLeft(ha.get(config.endAlt), app.now.getTime())) : undefined);
	const selects = $derived([config.program, ...(config.options ?? [])].filter((id: string) => ha.get(id)) as string[]);
	/** Füllstand niedrig, Kindersicherung an …: nur zeigen, was gerade zutrifft */
	const hints = $derived(((config.hints ?? []) as string[]).filter((id) => !id.startsWith('switch.') && /^(on|present|low|confirmed|vorhanden)$/i.test(ha.get(id)?.state ?? '')));
	/** Kindersicherung und Ähnliches lässt sich gleich hier schalten */
	const locks = $derived(((config.hints ?? []) as string[]).filter((id) => id.startsWith('switch.') && ha.get(id)));
	let broken = $state('');
	const C = 2 * Math.PI * 52;
</script>

<div class="between">
	<div class="flex"><span class={['round', { on: runs }]}><Icon name={config.icon || 'mdi:washing-machine'} /></span><div><h2>{config.name || t('Waschmaschine')}</h2><small>{!config.state ? t('Wähle den Status-Sensor') : isGone(e) && power?.state !== 'on' ? t('Ausgeschaltet') : word}{#if left !== undefined}<span class="mini"> · {duration(left)}</span>{/if}</small></div></div>
	{#if power}<Switch on={isOn(power)} label={t('Gerät einschalten')} onchange={() => app.toggle(config.power)} />{/if}
</div>
<div class="body">
	{#if config.image && broken !== config.image}<img src={ha.url(config.image)} alt="" onerror={() => (broken = config.image)} />{/if}
	<div class={['ring', { runs }]}>
		<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" stroke="var(--box)" /><circle cx="60" cy="60" r="52" class="arc" stroke-dasharray="{C * (left === undefined ? (runs ? 0.3 : 0) : Math.max(0.03, 1 - Math.min(1, left / 180)))} 999" /></svg>
		<div><b class="big">{left === undefined ? (watts !== undefined ? powerText(watts) : runs ? '…' : '–') : duration(left)}</b><small>{left === undefined ? (watts !== undefined ? t('Verbrauch') : t('Restzeit')) : t('fertig um {time}', { time: clock(app.now.getTime() + left * 60_000) })}</small></div>
	</div>
</div>
{#each selects as id (id)}
	{const s = $derived(ha.get(id)!)}
	<label class="line extra"><span class="grow dim">{nameOf(s, id).replace(config.name || /^$/, '').trim() || t('Programm')}</span>
		{#if s.attributes.options?.length && !isGone(s)}
			<Select label={nameOf(s, id)} value={s.state} options={s.attributes.options.map((o: string) => [o, t(optionName(o))] as const)} onchange={(option) => app.call(`${id.split('.')[0]}.select_option`, { option }, { entity_id: id })} />
		{:else}<b>{isGone(s) ? '–' : t(optionName(s.state))}</b>{/if}
	</label>
{/each}
{#if locks.length}<div class="extra">{#each locks as id (id)}<Row {id} name={nameOf(ha.get(id), id).replace(config.name || /^$/, '').trim()} />{/each}</div>{/if}
{#if hints.length}<div class="flex hints">{#each hints as id (id)}<span class="chip"><Icon name="mdi:alert-circle-outline" size={15} />{nameOf(ha.get(id), id)}</span>{/each}</div>{/if}
{#if (config.pause || config.stop) && runs}
	<div class="flex actions">
		{#if config.pause}<button class="btn grow" onclick={() => app.toggle(config.pause)}><Icon name="mdi:pause" />{t('Pause')}</button>{/if}
		{#if config.stop}<button class="btn grow" onclick={() => sure(t('Programm wirklich abbrechen?')) && app.toggle(config.stop)}><Icon name="mdi:stop" />{t('Abbrechen')}</button>{/if}
	</div>
{/if}
{#if config.state && isGone(e) && !power}<small>{stateText(e)}</small>{/if}

<style>
	.body {
		display: flex;
		align-items: center;
		justify-content: space-evenly;
		gap: 14px;
		padding: 18px 0;
	}
	img {
		max-width: 44%;
		max-height: 170px;
		object-fit: contain;
	}
	.ring {
		position: relative;
		width: min(170px, 52%);
	}
	circle {
		fill: none;
		stroke-width: 8;
	}
	svg {
		display: block;
		transform: rotate(-90deg);
	}
	.arc {
		stroke: var(--accent);
		stroke-linecap: round;
		stroke-dashoffset: 0;
	}
	.ring > div {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		text-align: center;
	}
	.big {
		font-size: 20px;
	}
	.runs svg {
		animation: turn 9s linear infinite;
	}
	@keyframes turn {
		to {
			transform: rotate(270deg);
		}
	}
	.line :global(.select) {
		width: 58%;
	}
	.hints,
	.actions {
		flex-wrap: wrap;
		padding-top: 10px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .body {
		padding: 8px 0;
	}
	:global([data-fit~='1']) .ring {
		width: 120px;
	}
	:global([data-fit~='1']) img {
		max-height: 110px;
	}
	:global([data-fit~='2']) .extra {
		display: none;
	}
	:global([data-fit~='2']) .body {
		padding: 4px 0;
	}
	:global([data-fit~='2']) .ring {
		width: 92px;
	}
	:global([data-fit~='2']) .ring small {
		display: none;
	}
	:global([data-fit~='2']) .ring .big {
		font-size: 15px;
	}
	:global([data-fit~='2']) img {
		max-height: 80px;
	}
	:global([data-fit~='3']) .body,
	:global([data-fit~='3']) .hints {
		display: none;
	}
	:global([data-fit~='3']) .mini {
		display: inline;
	}
	:global([data-fit~='4']) .actions {
		display: none;
	}
</style>
