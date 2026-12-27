<script lang="ts">
	/** Sonne und Mond an jedem Tag des Jahres */
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { locale, t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Arc from './Arc.svelte';
	import { moonOf, sunDay } from './astro';
	import Face from './Face.svelte';
	import { FACTS, factsOf } from './facts';
	import { placeOf } from './place';

	// Das Fenster braucht keine Einstellungen, die Karte gibt sie trotzdem mit
	let _: { config: Config } = $props();
	const place = $derived(placeOf(ha.get('zone.home')?.attributes));
	let ahead = $state(0);
	const move = (n: number) => (ahead = Math.min(365, Math.max(0, n)));
	const on = (n: number) => new Date(app.now.getFullYear(), app.now.getMonth(), app.now.getDate() + n, 12);
	const day = $derived(on(ahead));
	const sun = $derived(place && sunDay(day, place));
	const before = $derived(place && sunDay(on(ahead - 1), place));
	const moon = $derived(place && moonOf(ahead ? day : app.now, place));
	const facts = $derived(sun && before && moon ? factsOf(FACTS.map(([key]) => key), sun, before, moon, ahead ? day : app.now) : []);
</script>

{#if place && sun && moon}
	<section class="glass sheet">
		<div class="between">
			<button class="round s" aria-label={t('Ein Tag zurück')} disabled={!ahead} onclick={() => move(ahead - 1)}><Icon name="mdi:chevron-left" /></button>
			<b>{ahead ? day.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : t('Heute')}</b>
			<button class="round s" aria-label={t('Ein Tag weiter')} disabled={ahead === 365} onclick={() => move(ahead + 1)}><Icon name="mdi:chevron-right" /></button>
		</div>
		<Slider value={ahead} max={365} label={t('Tag wählen')} onset={move} oninput={move} />
		<Arc {place} {day} {sun} now={ahead ? undefined : app.now.getTime()} />
	</section>
	<section class="glass sheet">
		<div class="flex"><Face angle={moon.angle} south={place.lat < 0} size={76} label={t(moon.name)} /><span><b>{t(moon.name)}</b><br /><small>{t('{n} % beleuchtet', { n: Math.round(moon.lit * 100) })}</small></span></div>
	</section>
	<section class="glass sheet facts">{#each facts as f (f.key)}<div class="flex"><Icon name={f.icon} size={20} /><span><small>{t(f.name)}</small><br /><b>{f.text}</b></span></div>{/each}</section>
{:else}<div class="empty"><Icon name="mdi:map-marker-question-outline" />{t('Dafür braucht Home Assistant deinen Standort: Einstellungen → System → Allgemein')}</div>{/if}

<style>
	.facts {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
	}
</style>
