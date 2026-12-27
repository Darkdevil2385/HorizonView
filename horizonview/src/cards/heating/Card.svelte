<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { iconOf, isGone, isOn, nameOf, number, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { barOf, codeOf, DOING, doingOf, isPump } from './logic';

	let { config }: { config: Config } = $props();
	const get = (id: string | undefined) => ha.get(id);
	const doing = $derived(doingOf(config, get));
	const code = $derived(codeOf(config, get));
	const heater = $derived(ha.get(config.heater));
	const degrees = (n: number | undefined) => (n === undefined ? '–' : `${number(n, n < 30 ? 1 : 0)}°`);
	const flow = $derived(ha.num(config.flow));
	const back = $derived(ha.num(config.back));
	const water = $derived(ha.num(config.water) ?? (Number.isFinite(Number(heater?.attributes.current_temperature ?? NaN)) ? Number(heater!.attributes.current_temperature) : undefined));
	const a = $derived(heater?.attributes ?? {});
	const settable = $derived(config.change !== false && !isGone(heater) && typeof a.temperature === 'number' && Boolean(Number(a.supported_features ?? 1) & 1));
	/** Mehrmals tippen, erst danach geht ein Befehl raus */
	let wish = $state<number>();
	let timer = 0;
	function shift(by: number) {
		const step = Number(a.target_temp_step) || 1;
		wish = Math.min(Number(a.max_temp ?? 65), Math.max(Number(a.min_temp ?? 30), (wish ?? Number(a.temperature)) + by * step));
		clearTimeout(timer);
		timer = window.setTimeout(async () => {
			await app.call('water_heater.set_temperature', { temperature: wish }, { entity_id: config.heater });
			timer = window.setTimeout(() => (wish = undefined), 1500);
		}, 700);
	}
	const parts = $derived((config.parts as string[] | undefined) ?? ['outside', 'pressure', 'modulation', 'cop', 'today']);
	const bar = $derived(barOf(ha.get(config.pressure)));
	const low = $derived(bar !== undefined && bar < (Number(config.low) || 1));
	const FACTS: Record<string, [icon: string, label: string]> = { outside: ['mdi:thermometer', 'Außen'], pressure: ['mdi:gauge', 'Druck'], modulation: ['mdi:percent-outline', 'Leistung'], cop: ['mdi:leaf', 'Arbeitszahl'], today: ['mdi:flash', 'Heute'] };
	const facts = $derived(parts.filter((key) => FACTS[key] && !isGone(ha.get(config[key]))));
	const values = $derived(((config.values ?? []) as string[]).filter(Boolean));
	const boosts = $derived(isOn(ha.get(config.boost)) && !String(config.boost).startsWith('button.'));
	const boost = () => (boosts || sure(t('Jetzt einmal Warmwasser machen?'))) && void app.toggle(config.boost);
	const empty = $derived(!['flow', 'back', 'water', 'heater', 'burner', 'compressor', 'phase', 'modulation', 'pressure', 'climate'].some((key) => config[key]));
</script>

<div class="flex">
	<button class="flex grow head" onclick={() => app.more('heating', config)}><span class={['round', doing]}><Icon name={doing === 'ready' ? (isPump(config) ? 'mdi:heat-pump-outline' : 'mdi:water-boiler') : DOING[doing][1]} /></span><span class="grow"><h2 class="cut">{config.title || (isPump(config) ? t('Wärmepumpe') : t('Heizungsanlage'))}</h2><small class={doing}>{empty ? '' : t(DOING[doing][0])}</small></span></button>
	<button class="round s" aria-label={t('Details')} onclick={() => app.more('heating', config)}><Icon name="mdi:dots-horizontal" /></button>
</div>
{#if empty}<div class="empty"><Icon name="mdi:water-boiler" />{t('Öffne die Karte im Bearbeiten und wähle oben dein Gerät')}</div>
{:else}
	{#if code}<button class="note" onclick={() => app.more('heating', config)}><Icon name="mdi:alert-outline" size={18} />{t('Meldung: {code}', { code })}</button>{/if}
	<div class="two">
		{#if flow !== undefined || back !== undefined}
			<button class={['tile heat', { runs: doing === 'heat' }]} onclick={() => app.details(config.flow || config.back)}>
				<small class="flex"><Icon name="mdi:radiator" size={16} />{t('Heizung')}</small>
				<b class="big">{degrees(flow ?? back)}</b>
				<span class="cut">{flow === undefined ? t('Rücklauf') : back === undefined ? t('Vorlauf') : t('Vorlauf, zurück {n}', { n: degrees(back) })}</span>
			</button>
		{/if}
		{#if water !== undefined || heater}
			<div class={['tile water', { runs: doing === 'water' }]} style:--level="{Math.min(100, Math.max(8, (((water ?? 40) - 20) / 45) * 100))}%">
				<button class="fill" aria-label={t('Warmwasser')} onclick={() => app.details(config.heater || config.water)}></button>
				<small class="flex"><Icon name="mdi:water-thermometer" size={16} />{t('Warmwasser')}</small>
				<b class="big">{degrees(water ?? a.temperature)}</b>
				{#if settable}<span class="set"><button class="round s" aria-label={t('Kälter')} onclick={() => shift(-1)}><Icon name="mdi:minus" size={18} /></button><span>{t('Ziel {n}', { n: degrees(wish ?? a.temperature) })}</span><button class="round s" aria-label={t('Wärmer')} onclick={() => shift(1)}><Icon name="mdi:plus" size={18} /></button></span>{/if}
			</div>
		{/if}
	</div>
	{#if facts.length}<div class="facts">{#each facts as key (key)}<button class={{ low: key === 'pressure' && low }} onclick={() => app.details(config[key])}><Icon name={FACTS[key][0]} size={18} /><span><small class="cut">{t(FACTS[key][1])}</small><b>{key === 'pressure' && bar !== undefined ? `${number(bar, 1)} bar` : stateText(ha.get(config[key]))}</b></span></button>{/each}</div>{/if}
	{#if low}<div class="note warn"><Icon name="mdi:gauge-low" size={18} />{t('Der Wasserdruck ist niedrig. Bitte Wasser nachfüllen.')}</div>{/if}
	{#if values.length}<div class="facts">{#each values as id (id)}<button onclick={() => app.details(id)}><Icon name={iconOf(ha.get(id), id)} size={18} /><span><small class="cut">{nameOf(ha.get(id), id)}</small><b>{stateText(ha.get(id))}</b></span></button>{/each}</div>{/if}
	{#if config.boost && ha.get(config.boost)}<button class={['btn boost', { primary: boosts }]} onclick={boost}><Icon name="mdi:shower-head" size={18} />{boosts ? t('Warmwasser läuft, beenden') : t('Einmal Warmwasser')}</button>{/if}
{/if}

<style>
	.head {
		text-align: left;
	}
	.head .grow > * {
		display: block;
	}
	.round.heat,
	.round.water {
		background: #ff9b52;
		color: #33180a;
	}
	.round.fault {
		background: var(--bad);
		color: #2b0d0d;
	}
	small.fault {
		color: var(--bad);
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
		gap: 9px;
		margin-top: 11px;
	}
	.tile {
		position: relative;
		display: grid;
		align-content: start;
		justify-items: start;
		gap: 6px;
		min-height: 128px;
		padding: 13px 15px;
		border-radius: 20px;
		background: var(--box);
		text-align: left;
		overflow: hidden;
		isolation: isolate;
	}
	.tile span.cut {
		max-width: 100%;
		font-size: 13px;
	}
	.big {
		font-size: 34px;
		line-height: 1.05;
		font-variant-numeric: tabular-nums;
	}
	.heat.runs {
		background: linear-gradient(200deg, #ff9b5255, transparent 70%), var(--box);
	}
	/* Der Speicher ist umso voller, je wärmer das Wasser ist */
	.fill {
		position: absolute;
		inset: 0;
		z-index: -1;
	}
	.fill::before {
		content: '';
		position: absolute;
		inset: auto 0 0;
		height: var(--level);
		background: linear-gradient(0deg, #4fa8e84d, #ff9b5247);
		transition: height 1s;
	}
	.water.runs .fill::before {
		background: linear-gradient(0deg, #4fa8e880, #ff9b5280);
	}
	.set {
		display: flex;
		align-items: center;
		gap: 9px;
		font-size: 13px;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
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
	.low b,
	.warn {
		color: var(--warn);
	}
	.note {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 9px;
		font-size: 13px;
		text-align: left;
	}
	button.note {
		color: var(--bad);
	}
	.boost {
		width: 100%;
		margin-top: 11px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .tile {
		min-height: 88px;
		padding: 9px 13px;
	}
	:global([data-fit~='1']) .big {
		font-size: 26px;
	}
	:global([data-fit~='2']) .boost,
	:global([data-fit~='2']) .set {
		display: none;
	}
	:global([data-fit~='2']) .tile {
		min-height: 0;
	}
	:global([data-fit~='3']) .facts {
		display: none;
	}
</style>
