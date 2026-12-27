<script lang="ts">
	/** Bildschirmschoner: Uhr, Wetter und Werte, auf Wunsch vor wechselnden Fotos. Nachts nur eine dunkle Uhr. */
	import Slides from '$cards/media/Slides.svelte';
	import { weatherIcon, weatherName } from '$cards/weather/forecast.svelte';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, iconOf, nameOf, number, stateText } from '$lib/ha/format';
	import { hints } from '$lib/hints/hints.svelte';
	import { locale, t } from '$lib/i18n';
	import Particles from '$lib/particles/Particles.svelte';
	import { photosOf, photoUrl } from '$lib/photos';
	import { SAVER_SHOW } from '$lib/panel';
	import type { Panel } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	let { panel, night }: { panel: Panel; night: boolean } = $props();

	const show = $derived(panel.saverShow ?? SAVER_SHOW);
	let photos = $state.raw<string[]>([]);
	$effect(() => {
		if (night || panel.light) return void (photos = []);
		let gone = false;
		photosOf(panel).then((list) => !gone && (photos = list)).catch(() => {});
		return () => (gone = true);
	});
	const weather = $derived(ha.get(app.dash?.weather) ?? ha.get(ha.ids().find((id) => id.startsWith('weather.'))));
	const dark = $derived(ha.get('sun.sun')?.state === 'below_horizon');
	const playing = $derived(show.includes('music') ? ha.all().find((e) => e.entity_id.startsWith('media_player.') && e.state === 'playing' && e.attributes.media_title) : undefined);
	const values = $derived((panel.saverValues ?? []).map((id) => [id, ha.get(id)] as const));
	/** Jede Minute ein Stück weiter, damit sich nichts einbrennt */
	const minute = $derived(Math.floor(app.now.getTime() / 60_000));
	const shift = $derived([Math.sin(minute * 1.3), Math.cos(minute * 0.9)]);
</script>

<div class={['saver', night ? 'night center' : (panel.saverPlace ?? 'left'), { photo: photos.length }]}>
	{#if panel.light && !night}<Particles fx={panel.fx} />
	{:else if photos.length}
		<Slides urls={photos} every={(Number(panel.photoSeconds) || 30) * 1000} resolve={photoUrl} whole={panel.photoFit === 'whole'} />
		<div class="shade" style:--shade="{panel.saverDim ?? 25}%"></div>
	{/if}
	<div class="info" style:translate="{shift[0] * (night ? 14 : 1.2)}vw {shift[1] * (night ? 14 : 1.2)}vh">
		{#each night ? ['time'] : show as part (part)}
			{#if part === 'time'}<time>{clock(app.now)}</time>
			{:else if part === 'date'}<span class="date">{app.now.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
			{:else if part === 'weather' && weather}<span class="part"><img src={weatherIcon(weather.state, dark)} alt="" />{#if weather.attributes.temperature !== undefined}<b>{number(weather.attributes.temperature, 0)}°</b>{/if}{t(weatherName(weather.state))}</span>
			{:else if part === 'music' && playing}<span class="part"><Icon name="mdi:music" size={20} /><b>{playing.attributes.media_title}</b>{playing.attributes.media_artist ?? ''}</span>{/if}
			{#if part === 'hints'}{#each hints.list.slice(0, 3) as h (h.id)}<span class="part"><Icon name={h.icon} size={20} /><b>{h.title}</b></span>{/each}{/if}
		{/each}
		{#if !night && values.length}<span class="values">{#each values as [id, e] (id)}<span class="part"><Icon name={iconOf(e, id)} size={20} />{nameOf(e, id)} <b>{stateText(e)}</b></span>{/each}</span>{/if}
	</div>
</div>

<style>
	.saver {
		position: absolute;
		inset: 0;
		display: flex;
		overflow: hidden;
		padding: clamp(28px, calc(var(--vw, 1vw) * 5), 80px);
		background: #000;
		color: #fff;
	}
	.left {
		align-items: end;
	}
	.right {
		align-items: end;
		justify-content: end;
		text-align: right;
	}
	.center {
		align-items: center;
		justify-content: center;
		text-align: center;
	}
	.shade {
		position: absolute;
		inset: 0;
		background: linear-gradient(transparent 45%, #0009), rgb(0 0 0 / var(--shade));
	}
	.info {
		position: relative;
		display: grid;
		gap: 8px;
		max-width: 100%;
		font-size: clamp(16px, calc(var(--vw, 1vw) * 2), 26px);
		transition: translate 2s;
	}
	.photo .info {
		text-shadow: 0 1px 14px #000a;
	}
	.right .info {
		justify-items: end;
	}
	.center .info {
		justify-items: center;
	}
	time {
		font-size: clamp(72px, calc(var(--vw, 1vw) * 15), 210px);
		font-weight: 300;
		line-height: 1;
		letter-spacing: -0.04em;
		font-variant-numeric: tabular-nums;
	}
	.date {
		font-size: 1.25em;
		font-weight: 600;
	}
	.part {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 9px;
	}
	.part img {
		width: 1.9em;
		height: 1.9em;
	}
	.values {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 26px;
		justify-content: inherit;
	}
	.center .values {
		justify-content: center;
	}
	.right .values {
		justify-content: end;
	}
	.night time {
		color: #6b3a30;
	}
</style>
