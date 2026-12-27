<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { number } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Icon from '$lib/ui/Icon.svelte';
	import { AIR_WORDS, airLevel, current, POLLEN_WORDS, pollenList, warnIcon, type Outside } from './outside';
	import Dot from './Dot.svelte';
	import { outside } from './outside.svelte';
	import { when } from './when';

	/** Pollen, Luftqualität oder Warnungen. Alles in `em`, damit es mit der Schrift mitwächst. */
	interface Props {
		kind: 'pollen' | 'air' | 'warnings';
		data: Outside | undefined;
		/** nur diese Pollen */
		only?: string[];
		/** auch Arten ohne Belastung */
		all?: boolean;
		/** Pollen: auch morgen und übermorgen */
		days?: boolean;
		/** Warnungen: Text und Rat dazu */
		long?: boolean;
		/** sagen, warum nichts zu sehen ist */
		explain?: boolean;
	}
	let { kind, data, only, all, days, long, explain }: Props = $props();
	const pollen = $derived(kind === 'pollen' ? pollenList(data, only) : []);
	const shown = $derived(all ? pollen : pollen.filter((p) => p.level || (days && p.days.some(Boolean))));
	const warnings = $derived(kind === 'warnings' ? current(data?.warnings, app.now.getTime()) : []);
	const aqi = $derived(kind === 'air' ? data?.air?.aqi : undefined);
	const DAYS = ['Heute', 'Morgen', 'Übermorgen'];
</script>

{#if !data}{#if explain}<span class="soft">{!outside.allowed ? t('Wetterdienste sind ausgeschaltet') : outside.failed ? t('Die Wetterdienste antworten gerade nicht.') : t('Lädt …')}</span>{/if}
{:else if kind === 'pollen'}
	{#if shown.length}
		<div class={['pollen', { days }]}>
			{#if days}<div class="row head"><span></span>{#each shown[0].days as _, i (i)}<small class="soft">{t(DAYS[i])}</small>{/each}</div>{/if}
			{#each shown as p (p.key)}
				<div class="row">
					<span class="name">{t(p.name)}</span>
					{#if days}{#each p.days as level, i (i)}<span class="word"><Dot {level} />{t(POLLEN_WORDS[level])}</span>{/each}
					{:else}<span class="bar" aria-hidden="true">{#each [1, 2, 3, 4] as n (n)}<i class={n <= p.level ? `p${p.level}` : ''}></i>{/each}</span><span class="soft word">{t(POLLEN_WORDS[p.level])}</span>{/if}
				</div>
			{/each}
		</div>
	{:else if pollen.length}<span class="flex"><Icon name="mdi:flower-pollen-outline" size="1.2em" />{t('Keine Pollen unterwegs')}</span>
	{:else if explain}<span class="soft">{t('Keine Pollenwerte')}</span>{/if}
{:else if kind === 'air'}
	{#if aqi !== undefined}
		<div class="air">
			<span class="between"><span class="soft">{t('Luftqualität')}</span><b><Dot level={airLevel(aqi)} />{t(AIR_WORDS[airLevel(aqi)])} · {number(aqi, 0)}</b></span>
			<span class="scale" aria-hidden="true">{#each [0, 1, 2, 3, 4, 5] as n (n)}<i class="a{n}"></i>{/each}<b style:left="{Math.min(99, (aqi / 120) * 100)}%"></b></span>
		</div>
	{:else if explain}<span class="soft">{t('Keine Werte zur Luft')}</span>{/if}
{:else if warnings.length}
	<div class="warnings">
		{#each warnings as w (`${w.event}${w.from}${w.to}`)}
			<div class="warning w{w.level}">
				<Icon name={warnIcon(w.event)} size="1.7em" />
				<span><b>{t(w.event)}</b><small>{when(w, app.now)}</small>{#if long}{#if w.text}<p>{w.text}</p>{/if}{#if w.advice}<p class="soft">{w.advice}</p>{/if}{/if}</span>
			</div>
		{/each}
	</div>
{:else if explain}<span class="soft">{data.warnings ? t('Keine Wetterwarnung') : data.germany === false ? t('Warnungen gibt es nur in Deutschland') : t('Der Deutsche Wetterdienst antwortet gerade nicht')}</span>{/if}

<style>
	i {
		font-style: normal;
	}
	.soft {
		color: var(--dim);
	}
	/* Stufen: Das Wort steht immer daneben, die Farbe trägt es nie allein */
	.p0, .a0 { background: #46b978; }
	.p1, .a1 { background: #b5c93a; }
	.p2, .a2 { background: #f2b32c; }
	.p3, .a3 { background: #f0743a; }
	.p4, .a4 { background: #d83a52; }
	.a5 { background: #8c3fa8; }
	.pollen {
		display: grid;
		gap: 0.4em;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(4.2em, 1fr) 6em 5em;
		align-items: center;
		gap: 0.6em;
		text-align: left;
	}
	.days .row {
		grid-template-columns: minmax(5.2em, 1fr) repeat(3, minmax(0, 6em));
		gap: 0.4em;
	}
	.row > * {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.word {
		font-size: 0.9em;
		line-height: 1.35;
	}
	.bar {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.2em;
	}
	.bar i {
		height: 0.45em;
		border-radius: 1em;
	}
	.bar i:not([class^='p']) {
		background: var(--line);
	}
	.air {
		display: grid;
		gap: 0.5em;
	}
	.air b {
		white-space: nowrap;
	}
	.scale {
		position: relative;
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 0.15em;
	}
	.scale i {
		height: 0.4em;
		border-radius: 1em;
	}
	.scale b {
		position: absolute;
		top: 50%;
		width: 0.95em;
		height: 0.95em;
		translate: -50% -50%;
		border-radius: 50%;
		border: 0.2em solid #fff;
		background: #1c2434;
		box-shadow: 0 0 0.3em #0008;
	}
	.warnings {
		display: grid;
		gap: 0.5em;
	}
	/* Die amtlichen Farben: gelb, orange, rot, violett */
	.warning {
		--tone: #ffd21f;
		--ink: #221a00;
		display: flex;
		align-items: center;
		gap: 0.6em;
		padding: 0.5em 0.7em;
		border-radius: 0.8em;
		background: var(--tone);
		color: var(--ink);
		text-align: left;
		text-shadow: none;
		white-space: normal;
	}
	.w2 {
		--tone: #ff9d2e;
		--ink: #241200;
	}
	.w3 {
		--tone: #d4213d;
		--ink: #fff;
	}
	.w4 {
		--tone: #7d1f8f;
		--ink: #fff;
	}
	.warning > span {
		display: grid;
		min-width: 0;
		line-height: 1.25;
	}
	.warning small {
		color: inherit;
		font-size: 0.85em;
	}
	.warning p {
		margin: 0.4em 0 0;
		font-size: 0.9em;
		color: inherit;
		white-space: pre-line;
	}
</style>
