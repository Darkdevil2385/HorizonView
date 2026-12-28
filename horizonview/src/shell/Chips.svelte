<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { clock, domainOf, iconOf, isOn, nameOf, number, power, stateText } from '$lib/ha/format';
	import { activeOnes, lightsOn, openLocks, openOnes } from '$lib/head';
	import { house } from '$lib/house.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { allCards } from '$lib/layout/tree';
	import Safe from './Safe.svelte';

	/** Kleine Marken mit dem, was im Haus gerade ist. Für die Kopfzeile und die Karte „Status-Leiste“. */
	interface Props {
		config: Config;
		show: string[];
		/** Uhrzeit zeigen */
		time?: boolean;
		/** Auch sagen, wenn nichts offen oder an ist */
		calm?: boolean;
		/** Beim Bearbeiten führt ein Eintrag zu seiner Einstellung (`find`) statt zum Gerät */
		act: (find: string, fn: () => void) => () => void;
	}
	let { config, show, time = true, calm = false, act }: Props = $props();
	const wants = (key: string) => show.includes(key);
	const entry = (id: string) => ha.registry.get(id);
	const weather = $derived(ha.get(config.weather || app.dash?.weather));
	const climate = $derived(ha.get(config.climate || app.dash?.climate));
	const energy = $derived(wants('power') || wants('soc') ? app.dash?.views.flatMap(allCards).find((c) => c.type === 'energy')?.config : undefined);
	const watts = $derived(wants('power') ? ha.watts(config.power || energy?.home) : undefined);
	const soc = $derived(wants('soc') ? ha.num(config.soc || energy?.soc) : undefined);
	const people = $derived(wants('persons') ? (config.persons?.length ? config.persons : house.persons.map((e) => e.entity_id)) : []);
	const open = $derived(wants('open') ? openOnes(house.all, entry, config.hide) : []);
	const active = $derived(wants('active') ? activeOnes(house.all, entry, config.hide) : []);
	const lights = $derived(wants('lights') ? lightsOn(house.all, entry, config.hide) : []);
	const locks = $derived(wants('locks') ? openLocks(house.all, entry, config.hide) : []);
	const alarm = $derived(wants('alarm') ? house.all.find((e) => e.entity_id.startsWith('alarm_control_panel.')) : undefined);
	let broken = $state<string[]>([]);
	const list = (name: string, ids: string[]) => act('header.hide', () => (app.panel = { kind: 'room', name, ids }));
	/** Farbe nur, wenn das Gerät etwas tut. Messwerte haben kein An und Aus. */
	const tint = (v: Config) => (v.color && (isOn(ha.get(v.entity)) || !v.entity || /sensor|number/.test(domainOf(v.entity).replace('binary_sensor', ''))) ? v.color : undefined);
	const values = $derived(wants('values') ? ((config.values ?? []) as Config[]).filter((v) => (v.entity || v.action?.type) && (!v.only || isOn(ha.get(v.entity)))) : []);
</script>

{#snippet info(icon: string, text: string, label: string, click: () => void, look = '', color: string | undefined = undefined)}<button class={['chip info', look]} style:--ink={color} aria-label={text && text !== label ? `${label}: ${text}` : label} title={label} onclick={click}><Icon name={icon} size={17} />{text}</button>{/snippet}
<!-- Einzeln abgesichert: Meldet ein Gerät Unerwartetes, fehlt nur seine Marke -->
{#each show as key (key)}<Safe name="Kopfzeile {key}">
	{#if key === 'weather' && weather}{@render info('mdi:thermometer', `${t('Außen')} ${weather.attributes.temperature === undefined ? '–' : number(weather.attributes.temperature, 0)}°`, t('Temperatur draußen'), act('dash.weather', () => app.details(weather.entity_id)))}
	{:else if key === 'climate' && climate}{@render info('mdi:home-thermometer-outline', `${t('Innen')} ${climate.attributes.current_temperature === undefined ? '–' : number(climate.attributes.current_temperature)}°`, t('Temperatur drinnen'), act('dash.climate', () => app.details(climate.entity_id)))}
	{:else if key === 'persons' && people.length}
		<span class="people">
			{#each people as id (id)}
				{const e = $derived(ha.get(id))}
				{const src = $derived(ha.url(e?.attributes.entity_picture))}
				<button class={{ away: e?.state !== 'home' }} aria-label="{nameOf(e, id)}, {stateText(e)}" title="{nameOf(e, id)}, {stateText(e)}" onclick={act('header.persons', () => app.details(id))}>{#if src && !broken.includes(src)}<img {src} alt="" onerror={() => broken.push(src)} />{:else}{nameOf(e, id).slice(0, 1).toUpperCase()}{/if}</button>
			{/each}
		</span>
	{:else if key === 'open' && open.length}{@render info('mdi:window-open-variant', t('{n} offen', { n: open.length }), t('Offene Fenster und Türen'), list(t('Offene Fenster und Türen'), open), 'warn')}
	{:else if key === 'open' && calm}{@render info('mdi:window-closed-variant', t('Alles zu'), t('Offene Fenster und Türen'), act('header.hide', () => {}))}
	{:else if key === 'lights' && (lights.length || calm)}{@render info(lights.length ? 'mdi:lightbulb-on-outline' : 'mdi:lightbulb-outline', lights.length ? t('{n} an', { n: lights.length }) : t('Alle aus'), t('Eingeschaltete Lichter'), lights.length ? list(t('Eingeschaltete Lichter'), lights) : act('header.hide', () => {}), lights.length ? 'amber' : '')}
	{:else if key === 'locks' && (locks.length || calm)}{@render info(locks.length ? 'mdi:lock-open-variant-outline' : 'mdi:lock-outline', locks.length ? t('{n} offen', { n: locks.length }) : t('Verriegelt'), t('Offene Schlösser'), locks.length ? list(t('Offene Schlösser'), locks) : act('header.hide', () => {}), locks.length ? 'warn' : '')}
	{:else if key === 'active' && active.length}{@render info('mdi:power', t('{n} an', { n: active.length }), t('Eingeschaltete Geräte'), list(t('Eingeschaltete Geräte'), active))}
	{:else if key === 'power' && watts !== undefined}{@render info('mdi:flash-outline', power(watts), t('Stromverbrauch'), act('header.power', () => app.details(config.power || energy?.home)))}
	{:else if key === 'soc' && soc !== undefined}{@render info('mdi:battery-high', `${number(soc, 0)} %`, t('Akkustand'), act('header.soc', () => app.details(config.soc || energy?.soc)))}
	{:else if key === 'alarm' && alarm}{@render info(alarm.state === 'disarmed' ? 'mdi:shield-off-outline' : 'mdi:shield-check', stateText(alarm), t('Alarmanlage'), act('header.show', () => app.details(alarm.entity_id)), alarm.state === 'triggered' ? 'warn' : '')}
	{:else if key === 'values'}
		{#each values as v, i (i)}{@render info(v.icon || (v.entity ? iconOf(ha.get(v.entity), v.entity) : 'mdi:gesture-tap'), [v.name, v.entity && v.state !== false ? stateText(ha.get(v.entity)) : ''].filter(Boolean).join(' '), v.name || (v.entity ? nameOf(ha.get(v.entity), v.entity) : t('Aktion')), act('header.values', () => (v.action?.type ? app.run(v.action, v.entity) : app.details(v.entity))), tint(v) ? 'tinted' : '', tint(v))}{/each}
	{:else if key === 'clock' && time}<time>{clock(app.now)}</time>{/if}
</Safe>{/each}

<style>
	.info {
		min-height: 40px;
		padding: 5px 14px;
	}
	.warn {
		color: var(--warn);
	}
	/* Nur auf der Karte, in der Kopfzeile bleibt es ruhig */
	:global(.chips) .amber {
		background: var(--amber);
		color: #453514;
	}
	.tinted {
		background: color-mix(in srgb, var(--ink) 24%, var(--box));
	}
	.tinted > :global(:first-child) {
		color: var(--ink);
	}
	time {
		font-size: 22px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
		padding: 0 6px;
	}
	.people {
		display: flex;
		gap: 6px;
	}
	.people button {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		overflow: hidden;
		border-radius: 50%;
		border: 2px solid var(--good);
		background: var(--box);
		font-weight: 700;
	}
	.people .away {
		border-color: var(--line);
		opacity: 0.55;
	}
	.people img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
</style>
