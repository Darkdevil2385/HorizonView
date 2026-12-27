<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { daysUntil } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Arc from './Arc.svelte';
	import { moonOf, sunDay } from './astro';
	import Face from './Face.svelte';
	import { FACTS_START, factsOf, span } from './facts';
	import { placeOf } from './place';

	let { config }: { config: Config } = $props();
	const place = $derived(placeOf(ha.get('zone.home')?.attributes));
	const DAY = 86_400_000;
	const now = $derived(app.now);
	// Der Tag ändert sich einmal, der Stand jede Minute
	const day = $derived(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime());
	const sun = $derived(place && sunDay(new Date(day), place));
	const before = $derived(place && sunDay(new Date(day - DAY / 2), place));
	const hour = $derived(Math.floor(now.getTime() / 3_600_000) * 3_600_000);
	const moon = $derived(place && moonOf(new Date(hour), place));
	const facts = $derived(sun && before && moon ? factsOf((config.facts ?? FACTS_START) as string[], sun, before, moon, now) : []);
	const withSun = $derived(config.view !== 'moon');
	const withMoon = $derived(config.view !== 'sun');
	const say = $derived.by(() => {
		if (!sun) return '';
		const time = now.getTime();
		if (sun.rise !== undefined && time < sun.rise) return t('Sonnenaufgang in {time}', { time: span(sun.rise - time) });
		if (sun.set !== undefined && time < sun.set) return t('Noch {time} Tageslicht', { time: span(sun.set - time) });
		return sun.set !== undefined ? t('Die Sonne ist untergegangen') : '';
	});
	const full = $derived(moon ? daysUntil(new Date(moon.full), now) : 0);
	const about = $derived(moon ? [t('{n} % beleuchtet', { n: Math.round(moon.lit * 100) }), moon.name === 'Vollmond' ? '' : full === 1 ? t('morgen Vollmond') : full > 1 ? t('Vollmond in {n} Tagen', { n: full }) : t('heute Vollmond')].filter(Boolean).join(' · ') : '');
</script>

{#if config.title}<h3 class="cut head">{config.title}</h3>{/if}
{#if place && sun && moon}
	<button class="all" aria-label={t('Sonne und Mond, mehr zeigen')} onclick={() => app.more('sun', {})}>
		{#if withSun}
			<span class="say">{say}</span>
			<Arc {place} {sun} day={new Date(day)} now={now.getTime()} />
		{/if}
		{#if withMoon}
			<span class={['moon', { big: !withSun }]}><Face angle={moon.angle} south={place.lat < 0} size={withSun ? 52 : 128} label={t(moon.name)} /><span class="words"><b>{t(moon.name)}</b><small>{about}</small></span></span>
		{/if}
		{#if facts.length}<span class="facts">{#each facts as f (f.key)}<span><Icon name={f.icon} size={17} /><span class="words"><small>{t(f.name)}</small><b>{f.text}</b></span></span>{/each}</span>{/if}
	</button>
{:else}<div class="empty"><Icon name="mdi:map-marker-question-outline" />{t('Dafür braucht Home Assistant deinen Standort: Einstellungen → System → Allgemein')}</div>{/if}

<style>
	.head {
		flex: none;
		margin-bottom: 8px;
	}
	.all {
		display: flex;
		flex: 1;
		flex-direction: column;
		justify-content: space-evenly;
		gap: 12px;
		width: 100%;
		min-width: 0;
		text-align: left;
	}
	.say {
		font-weight: 700;
	}
	.moon {
		display: flex;
		align-items: center;
		gap: 13px;
	}
	.big {
		flex-direction: column;
		text-align: center;
	}
	.big b {
		font-size: 19px;
	}
	.words {
		display: grid;
		min-width: 0;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 128px), 1fr));
		gap: 10px 12px;
	}
	.facts > span {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
		font-size: 13px;
	}
	:global([data-fit~='1']) .all {
		gap: 6px;
	}
	:global([data-fit~='2']) .facts {
		display: none;
	}
	:global([data-fit~='3']) .say,
	:global([data-fit~='3']) .head {
		display: none;
	}
</style>
