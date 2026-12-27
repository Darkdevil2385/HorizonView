<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { airNow } from './air.svelte';
	import { SAY, wantsAir, type Air } from './logic';
	import { amount, FACES, levelOf, LEVELS, NAMES, type Shown } from './words';

	let { config }: { config: Config } = $props();
	const all = $derived(airNow(config));
	const list = $derived(config.worst ? [...all].sort((a, b) => Number(wantsAir(b)) - Number(wantsAir(a)) || b.level - a.level) : all);
	const need = $derived(all.filter(wantsAir).length);
	const keys = $derived((config.show?.length ? config.show : ['temperature', 'humidity', 'co2', 'pm']) as Shown[]);
	const facts = (a: Air) => keys.map((key) => ({ key, value: amount(a, key), level: levelOf(a, key) })).filter((f) => f.value !== undefined);
	const view = $derived(config.view || 'tiles');
	/** Was gerade gut ist, muss nicht erklärt werden */
	const quiet = (a: Air) => a.say === 'good';
	const open = (a: Air) => app.more('air', { ...config, name: a.room.name, room: a.room.key }, a.room.key);
</script>

<div class="between"><h3 class="cut">{config.title || t('Raumluft')}</h3>{#if need}<small class="need">{need === 1 ? t('1 Raum lüften') : t('{n} Räume lüften', { n: need })}</small>{/if}</div>
{#if list.length}
	<div class={['rooms', view]}>
		{#each list as a (a.room.key)}
			{const [title, , icon] = $derived(SAY[a.say])}
			<button class={`room l${a.say === 'none' ? 'x' : a.level}`} onclick={() => open(a)}>
				<span class="face" role="img" aria-label={a.say === 'none' ? t('Keine Werte') : t(LEVELS[a.level])}><Icon name={view === 'faces' ? (a.say === 'none' ? 'mdi:emoticon-outline' : FACES[a.level]) : a.open ? 'mdi:window-open-variant' : a.say === 'none' ? 'mdi:help' : a.level ? 'mdi:exclamation-thick' : 'mdi:check-bold'} size={view === 'faces' ? 38 : 15} /></span>
				<b class="cut name">{a.room.name}</b>
				<span class="facts">{#each facts(a) as f (f.key)}<span class={['fact', f.level ? `v${f.level}` : '']} title={t(NAMES[f.key][0])}>{f.value}</span>{/each}</span>
				{#if config.advice !== false && !quiet(a)}<small class="say"><Icon name={icon} size={14} />{t(title)}</small>{/if}
			</button>
		{/each}
	</div>
{:else}<div class="empty"><Icon name="mdi:home-thermometer-outline" />{t('Keine Fühler für Feuchte oder CO₂ gefunden')}</div>{/if}

<style>
	.need {
		color: var(--warn);
		font-weight: 650;
	}
	.rooms {
		display: grid;
		gap: 8px;
		margin-top: 11px;
	}
	.tiles {
		grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
	}
	.faces {
		grid-template-columns: repeat(auto-fit, minmax(min(128px, 100%), 1fr));
	}
	/* Die Ampel: Farbe und Zeichen zusammen, nie die Farbe allein */
	.room {
		--tone: var(--good);
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		align-content: start;
		gap: 5px 9px;
		min-width: 0;
		padding: 11px 13px;
		border-radius: 18px;
		background: var(--box);
		text-align: left;
	}
	.l1 {
		--tone: var(--warn);
	}
	.l2 {
		--tone: var(--bad);
	}
	.lx {
		--tone: var(--dim);
	}
	.face {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--tone) 22%, transparent);
		color: var(--tone);
	}
	.facts {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 12px;
		font-variant-numeric: tabular-nums;
	}
	.fact {
		color: var(--dim);
		font-weight: 600;
		white-space: nowrap;
	}
	.tiles .fact:first-child {
		flex-basis: 100%;
		color: var(--fg);
		font-size: 24px;
		letter-spacing: -0.03em;
		line-height: 1.15;
	}
	.fact.v1 {
		color: var(--warn);
	}
	.fact.v2 {
		color: var(--bad);
	}
	.say {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 5px;
		color: var(--tone);
		font-weight: 600;
	}
	.list {
		gap: 0;
	}
	.list .room {
		grid-template-columns: auto minmax(104px, 1fr) minmax(0, auto);
		padding: 8px 2px;
		border-radius: 0;
		background: none;
		border-bottom: 1px solid var(--line);
	}
	.list .room:last-child {
		border-bottom: 0;
	}
	.list .facts {
		grid-column: auto;
		justify-content: flex-end;
	}
	.list .say {
		grid-column: 2 / -1;
	}
	.faces .room {
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		text-align: center;
	}
	.faces .face {
		width: 52px;
		height: 52px;
	}
	.faces .name {
		max-width: 100%;
	}
	.faces .facts {
		justify-content: center;
		font-size: 13px;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit~='1']) .room {
		padding: 7px 10px;
	}
	:global([data-fit~='1']) .tiles .fact:first-child {
		flex-basis: auto;
		font-size: 17px;
	}
	:global([data-fit~='2']) .say {
		display: none;
	}
	:global([data-fit~='3']) .fact:nth-child(n + 3) {
		display: none;
	}
	:global([data-fit~='4']) .rooms {
		gap: 4px;
		margin-top: 5px;
	}
	:global([data-fit~='4']) .tiles {
		grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr));
	}
	:global([data-fit~='4']) .tiles .room {
		display: flex;
		padding: 3px 9px;
	}
	:global([data-fit~='4']) .tiles .face {
		flex: none;
		width: 18px;
		height: 18px;
	}
	:global([data-fit~='4']) .tiles .name {
		flex: 1;
	}
	:global([data-fit~='4']) .tiles .fact:first-child {
		font-size: 14px;
	}
	:global([data-fit~='4']) .tiles .fact:nth-child(n + 2) {
		display: none;
	}
</style>
