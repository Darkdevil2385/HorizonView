<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { duration, iconOf, isGone, nameOf, number, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import { charges } from '$lib/charge/charge.svelte';
	import { boxOf } from './box.svelte';
	import { sayCharge } from './cheap';
	import { kwh, modeIcon, modeName, PHASES } from './logic';

	let { config }: { config: Config } = $props();
	const box = boxOf(() => config);
	$effect(() => charges.watch());
	let broken = $state('');
	let amps = $state<number>();
	const parts = $derived((config.parts as string[] | undefined) ?? ['session', 'soc', 'left', 'total']);
	const limit = $derived(ha.get(config.limit));
	const mode = $derived(ha.get(config.mode));
	const options = $derived((mode?.attributes.options ?? []) as string[]);
	const modes = $derived(((config.modes as string[] | undefined) ?? options).filter((o) => options.includes(o)));
	const soc = $derived(ha.num(config.soc));
	const energy = (value: number | undefined) => (value === undefined ? undefined : `${number(value, value >= 100 ? 0 : 1)} kWh`);
	const facts = $derived(
		([['session', 'mdi:lightning-bolt', 'Diese Ladung', energy(kwh(ha.get(config.session)))], ['soc', 'mdi:car-battery', 'Auto-Akku', soc === undefined ? undefined : `${number(soc, 0)} %`], ['left', 'mdi:timer-outline', 'Restzeit', box.left ? duration(box.left) : undefined], ['total', 'mdi:counter', 'Gesamt', energy(kwh(ha.get(config.total)))]] as [string, string, string, string | undefined][])
			.filter(([key, , , value]) => parts.includes(key) && value !== undefined)
			.sort((a, b) => parts.indexOf(a[0]) - parts.indexOf(b[0]))
	);
	const values = $derived(((config.values ?? []) as string[]).filter(Boolean));
	const watts = $derived(box.watts ?? 0);
	const linked = $derived(!['free', 'gone', 'ready'].includes(box.phase));
</script>

<div class="flex head">
	<button class="flex grow" onclick={() => app.more('wallbox', config)}><span class={['round', box.phase]}><Icon name={PHASES[box.phase][1]} /></span><span class="grow"><h2 class="cut">{config.name || t('Wallbox')}</h2><small class={box.phase}>{box.any ? box.text : t('Wähle deine Wallbox')}</small></span></button>
	<button class="round s" aria-label={t('Details')} onclick={() => app.more('wallbox', config)}><Icon name="mdi:dots-horizontal" /></button>
</div>
{#if box.any}
	<div class={['way', box.phase]}>
		<span class="end"><Icon name="mdi:ev-station" size={34} /></span>
		<span class={['cable', { linked, flows: box.phase === 'charge' }]}><i></i></span>
		<b class="power">{#if box.phase === 'charge' || watts > 100}{number(watts / 1000, 1)}<small>kW</small>{:else if linked}<Icon name={PHASES[box.phase][1]} size={26} />{:else}<Icon name="mdi:power-plug-off-outline" size={26} />{/if}</b>
		<span class={['cable', { linked, flows: box.phase === 'charge' }]}><i></i></span>
		<span class={['end car', { away: !linked }]}>{#if config.image && broken !== config.image}<img src={ha.url(config.image)} alt="" onerror={() => (broken = config.image)} />{:else}<Icon name="mdi:car-electric" size={40} />{/if}</span>
	</div>
	{#if box.trouble}<button class="note" onclick={() => app.more('wallbox', config)}><Icon name="mdi:information-outline" size={18} /><span class="cut">{box.trouble}</span></button>{/if}
	{#if box.plan?.on && config.plan !== false}<button class={['note plan', { good: box.plan.why === 'in' }]} onclick={() => app.more('wallbox', config)}><Icon name="mdi:cash-clock" size={18} /><span class="cut">{sayCharge(box.plan, app.now)}</span></button>{/if}
	{#if facts.length}<div class="facts">{#each facts as [key, icon, label, value] (key)}<button onclick={() => app.details(config[key])}><Icon name={icon} size={18} /><span><small class="cut">{t(label)}</small><b>{value}</b></span></button>{/each}</div>{/if}
	{#if modes.length}<div class="modes" role="group" aria-label={t('Lademodus')}>{#each modes as o (o)}<button class={['chip', { on: mode?.state === o }]} aria-pressed={mode?.state === o} disabled={isGone(mode) && mode?.state !== 'unknown'} onclick={() => box.mode(o)}><Icon name={modeIcon(o)} size={16} />{t(modeName(o, options))}</button>{/each}</div>{/if}
	{#if limit && config.slider !== false && !isGone(limit)}
		<div class="amps"><div class="between"><small>{t('Stromstärke')}</small><b>{number(amps ?? Number(limit.state), 0)} A</b></div><Slider value={Number(limit.state)} min={limit.attributes.min ?? 6} max={limit.attributes.max ?? 16} step={limit.attributes.step ?? 1} label={t('Stromstärke')} oninput={(v) => (amps = v)} onset={(v) => { amps = undefined; void box.amps(v); }} /></div>
	{/if}
	{#if box.action}<button class={['btn go', { primary: box.action === 'start' }]} onclick={() => box.run(box.action!)}><Icon name={box.action === 'start' ? 'mdi:play' : 'mdi:stop'} />{box.action === 'start' ? t('Laden starten') : t('Laden beenden')}</button>{/if}
{:else}<div class="empty"><Icon name="mdi:ev-station" />{t('Öffne die Karte im Bearbeiten und wähle oben dein Gerät')}</div>{/if}
{#if values.length}<div class="facts">{#each values as id (id)}<button onclick={() => app.details(id)}><Icon name={iconOf(ha.get(id), id)} size={18} /><span><small class="cut">{nameOf(ha.get(id), id)}</small><b>{stateText(ha.get(id))}</b></span></button>{/each}</div>{/if}

<style>
	span.grow > * {
		display: block;
	}
	.head > .grow {
		text-align: left;
	}
	.round.charge {
		background: var(--good);
		color: #10231a;
	}
	.round.error {
		background: var(--bad);
		color: #2b0d0d;
	}
	small.charge,
	small.done {
		color: var(--good);
	}
	small.error {
		color: var(--bad);
	}
	.way {
		display: flex;
		align-items: center;
		gap: 9px;
		margin-top: 13px;
		padding: 13px 16px;
		border-radius: 20px;
		background: var(--box);
	}
	.charge.way {
		background: linear-gradient(90deg, color-mix(in srgb, var(--good) 20%, transparent), color-mix(in srgb, var(--good) 7%, transparent)), var(--box);
	}
	.end {
		display: grid;
		place-items: center;
		min-width: 40px;
	}
	.away {
		opacity: 0.32;
	}
	.car img {
		display: block;
		width: 92px;
		max-height: 58px;
		object-fit: contain;
	}
	.cable {
		flex: 1;
		min-width: 14px;
		height: 4px;
		border-radius: 2px;
		background: var(--line);
		overflow: hidden;
	}
	.linked {
		background: color-mix(in srgb, var(--accent) 45%, transparent);
	}
	.flows {
		background: color-mix(in srgb, var(--good) 28%, transparent);
	}
	/* Verschieben statt neu zeichnen, das läuft auch auf dem Wandtablet ruhig */
	.flows i {
		display: block;
		width: calc(100% + 28px);
		height: 100%;
		background: repeating-linear-gradient(90deg, var(--good) 0 14px, transparent 14px 28px);
		animation: flow 0.9s linear infinite;
	}
	@keyframes flow {
		from {
			transform: translateX(-28px);
		}
	}
	.power {
		display: flex;
		align-items: baseline;
		gap: 4px;
		font-size: 30px;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.power small {
		font-size: 14px;
	}
	.note {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		margin-top: 9px;
		font-size: 13px;
		text-align: left;
		color: var(--warn);
	}
	.plan {
		color: var(--dim);
	}
	.good {
		color: var(--good);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
		gap: 8px;
		margin-top: 9px;
	}
	.facts button {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
		padding: 9px 11px;
		border-radius: 14px;
		background: var(--box);
		text-align: left;
	}
	.facts span {
		min-width: 0;
	}
	.facts span > * {
		display: block;
	}
	.modes {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
		margin-top: 11px;
	}
	.modes .chip {
		flex: 1 0 auto;
		justify-content: center;
		min-height: 38px;
	}
	.amps {
		display: grid;
		gap: 6px;
		margin-top: 12px;
	}
	.go {
		width: 100%;
		margin-top: 12px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .way {
		margin-top: 7px;
		padding: 7px 13px;
	}
	:global([data-fit~='1']) .facts,
	:global([data-fit~='1']) .modes,
	:global([data-fit~='1']) .amps,
	:global([data-fit~='1']) .go {
		margin-top: 7px;
	}
	:global([data-fit~='2']) .amps {
		display: none;
	}
	:global([data-fit~='3']) .facts {
		display: none;
	}
	:global([data-fit~='4']) .modes,
	:global([data-fit~='4']) .go {
		display: none;
	}
</style>
