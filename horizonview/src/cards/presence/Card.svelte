<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { duration, isGone, nameOf, number, relative } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Map from '$lib/ui/Map.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { atHome, batteryOf, distanceKm, travelMinutes } from './logic';

	let { config }: { config: Config } = $props();
	const zone = $derived(ha.get(config.zone || 'zone.home'));
	const show = $derived((config.show ?? ['place', 'km', 'time']) as string[]);
	const everyone = $derived(
		((config.persons ?? []) as Config[])
			.filter((p) => p.entity)
			.map((p) => {
				const e = ha.get(p.entity);
				const home = atHome(zone, e);
				const km = distanceKm(zone, e);
				const minutes = home ? undefined : travelMinutes(ha.get(p.route), km, Number(config.speed) || 50);
				const place = isGone(e) ? t('Unbekannt') : home ? t('Zuhause') : e!.state === 'not_home' ? t('Unterwegs') : e!.state;
				const battery = show.includes('battery') ? ha.num(p.battery || batteryOf(e, ha.registry, (id) => ha.get(id))) : undefined;
				return { battery, since: e && !isGone(e) ? relative(new Date(e.last_changed), app.now) : undefined, color: p.color as string | undefined, entity: p.entity as string, name: p.name || nameOf(e, p.entity), home, place, km, minutes, picture: ha.url(p.image || e?.attributes.entity_picture) };
			})
	);
	const broken = new SvelteSet<string>();
	/** Einzelne Karten bleiben immer stehen, sonst wäre ihr Rahmen leer */
	const people = $derived.by(() => {
		const list = config.one || !config.who ? everyone : everyone.filter((p) => p.home === (config.who === 'home'));
		return config.first ? [...list].sort((a, b) => Number(b.home) - Number(a.home)) : list;
	});
	const count = $derived(everyone.filter((p) => p.home).length);
</script>

{#if !config.one}<div class="between head"><h3>{config.title || t('Personen')}</h3><small>{t('{n} zuhause', { n: count })}</small></div>{/if}
{#if config.view === 'map' && people.length}
	<div class="where"><Map ids={people.map((p) => p.entity)} /></div>
{:else if people.length}
	<div class={['people', { 'big-ones': config.view === 'big', small: config.view === 'small' }]} style:--n={Number(config.columns) || undefined}>
		{#each people as p (p.entity)}
			<button aria-label={config.view === 'small' ? `${p.name}, ${p.place}` : undefined} title={config.view === 'small' ? `${p.name}, ${p.place}` : undefined} onclick={() => app.details(p.entity)}>
				<span class={['avatar', { home: p.home, away: config.dimAway && !p.home, ring: p.color }]} style:--ring={p.color}>
					{#if p.picture && !broken.has(p.picture)}<img src={p.picture} alt="" onerror={() => broken.add(p.picture!)} />{:else}{p.name.slice(0, 1).toUpperCase()}{/if}
				</span>
				<span class="who">
					<b>{p.name}</b>
					{#if show.includes('place')}<small class="place">{p.place}</small>{/if}
					{#if (!p.home && ((p.km && show.includes('km')) || (p.minutes && show.includes('time')))) || p.battery !== undefined || (p.since && show.includes('since'))}
						<span class="way">
							{#if !p.home && p.km && show.includes('km')}<small><Icon name="mdi:map-marker-distance" size={14} />{number(p.km, p.km < 10 ? 1 : 0)} km</small>{/if}
							{#if !p.home && p.minutes && show.includes('time')}<small title={t('Fahrzeit nach Hause')}><Icon name="mdi:car-clock" size={14} />~{duration(p.minutes)}</small>{/if}
							{#if p.since && show.includes('since')}<small title={t('Seit der letzten Änderung')}><Icon name="mdi:clock-outline" size={14} />{p.since}</small>{/if}
							{#if p.battery !== undefined}<small class={{ low: p.battery <= 20 }} title={t('Akku vom Handy')}><Icon name={p.battery <= 20 ? 'mdi:battery-alert-variant-outline' : 'mdi:battery'} size={14} />{number(p.battery, 0)} %</small>{/if}
						</span>
					{/if}
				</span>
			</button>
		{/each}
	</div>
{:else if everyone.length}
	<div class="empty"><Icon name={config.who === 'home' ? 'mdi:home-export-outline' : 'mdi:home-heart'} />{config.who === 'home' ? t('Niemand zuhause') : t('Alle zuhause')}</div>
{:else}
	<div class="empty"><Icon name="mdi:account-plus" />{t('Noch keine Personen gewählt')}</div>
{/if}

<style>
	.head > h3 {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.head > small {
		white-space: nowrap;
	}
	.head {
		margin-bottom: 14px;
	}
	.people {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
		gap: 12px 10px;
		align-content: center;
		flex: 1;
	}
	.people[style] {
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	/* Bild neben dem Namen, solange beides hinpasst. Wird es eng, rutscht der Text darunter, statt abgeschnitten zu werden. */
	.people > button {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 5px 10px;
		min-width: 0;
	}
	.who {
		flex: 1 1 84px;
		display: grid;
		gap: 1px;
		min-width: 0;
		overflow-wrap: anywhere;
		line-height: 1.25;
	}
	.way {
		display: flex;
		flex-wrap: wrap;
		gap: 1px 9px;
	}
	.way small {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		white-space: nowrap;
	}
	.avatar {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--box);
		font-size: 19px;
		font-weight: 700;
	}
	img {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		object-fit: cover;
	}
	.avatar::after {
		content: '';
		position: absolute;
		right: 0;
		bottom: 0;
		width: 13px;
		height: 13px;
		border-radius: 50%;
		background: #9aa0ad;
		border: 2px solid var(--rail);
	}
	.avatar.home::after {
		background: #4bd58c;
	}

	.low {
		color: var(--warn);
	}
	.away {
		filter: grayscale(1);
		opacity: 0.65;
	}
	.ring {
		box-shadow: 0 0 0 3px var(--ring);
	}
	/* Große Bilder: der Text steht mittig darunter */
	.big-ones > button {
		flex-direction: column;
		flex-wrap: nowrap;
		text-align: center;
		gap: 9px;
	}
	.big-ones .avatar {
		width: min(100%, 96px);
		height: auto;
		aspect-ratio: 1;
		font-size: 36px;
	}
	.big-ones .avatar::after {
		right: 6%;
		bottom: 6%;
		width: 17px;
		height: 17px;
	}
	.big-ones .who {
		flex: none;
	}
	.big-ones .way {
		justify-content: center;
	}
	/* Nur Bilder, dicht nebeneinander */
	.people.small {
		display: flex;
		flex-wrap: wrap;
	}
	.small .who {
		display: none;
	}
	.where {
		position: relative;
		flex: 1;
		min-height: 220px;
		border-radius: 16px;
		overflow: hidden;
		isolation: isolate;
	}

	/* Kompakte Stufen, siehe lib/layout/fit.ts */
	:global([data-fit]) .where {
		min-height: 60px;
	}
	:global([data-fit~='1']) .big-ones .avatar {
		width: 60px;
		height: 60px;
		font-size: 24px;
	}
	:global([data-fit~='2']) .big-ones .avatar {
		width: 34px;
		height: 34px;
		font-size: 15px;
	}
	:global([data-fit~='2']) .big-ones .avatar::after {
		width: 11px;
		height: 11px;
	}
	:global([data-fit~='3']) .big-ones .avatar {
		width: 24px;
		height: 24px;
		font-size: 12px;
	}
	:global([data-fit~='2']) .big-ones .way {
		justify-content: start;
	}
	:global([data-fit~='2']) .big-ones > button {
		flex-direction: row;
		text-align: left;
	}
	:global([data-fit~='1']) .head {
		margin-bottom: 7px;
	}
	:global([data-fit~='1']) .people {
		gap: 7px 10px;
	}
	:global([data-fit~='1']) .avatar {
		width: 36px;
		height: 36px;
		font-size: 16px;
	}
	:global([data-fit~='2']) .head {
		display: none;
	}
	:global([data-fit~='2']) .avatar {
		width: 30px;
		height: 30px;
		font-size: 14px;
	}
	:global([data-fit~='2']) .avatar::after {
		width: 10px;
		height: 10px;
	}
	:global([data-fit~='3']) .way {
		display: none;
	}
	:global([data-fit~='3']) .who {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 7px;
	}
	:global([data-fit~='3']) .avatar {
		width: 24px;
		height: 24px;
		font-size: 12px;
	}
</style>
