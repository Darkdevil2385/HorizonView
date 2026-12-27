<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import Select from '$lib/ui/Select.svelte';
	import { app } from '$lib/app.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { domainOf, iconOf, isOn, nameOf, relative, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import Graph from '$lib/ui/Graph.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import Slider from '$lib/ui/Slider.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import Alarm from './Alarm.svelte';
	import { companions } from '$cards/cameras/logic';
	import Logbook from '$cards/logbook/Card.svelte';
		import type { Config } from '$lib/types';
	import CalendarMore from '$cards/calendar/More.svelte';
	import MediaMore from '$cards/media/More.svelte';
	import TodoMore from '$cards/todo/More.svelte';
	import VacuumMore from '$cards/vacuum/More.svelte';
	import WeatherMore from '$cards/weather/More.svelte';
	import Climate from './Climate.svelte';
	import ClimatePower from './ClimatePower.svelte';
	import Controls from './Controls.svelte';
	import Cover from './Cover.svelte';
	import Live from './Live.svelte';
	import Light from './Light.svelte';
	import Schedule from './Schedule.svelte';
	import ShutterTimes from './ShutterTimes.svelte';
	import { guarded } from '$lib/safe';
	import { external } from '$cards/covers/own';
	import { shutters } from '$lib/shutters.svelte';
	import { canSchedule } from '$lib/timers';
	import Week from '$cards/week/Section.svelte';
	import { allCards } from '$lib/layout/tree';

	let { id }: { id: string } = $props();
	const e = $derived(ha.get(id));
	const domain = $derived(domainOf(id));
	const a = $derived(e?.attributes ?? {});
	const target = $derived({ entity_id: id });
	const switchable = $derived(['light', 'switch', 'input_boolean', 'fan', 'humidifier', 'automation', 'media_player', 'siren'].includes(domain));
	const numeric = $derived(e && a.unit_of_measurement && Number.isFinite(Number(e.state)));
	const runs = $derived(['scene', 'script', 'button', 'input_button'].includes(domain));
	/** Melder einer Kamera: aus UniFi Protect oder aus den Einstellungen ihrer Karte */
	const own = $derived(domain !== 'camera' ? undefined : (app.dash?.views ?? []).flatMap(allCards).flatMap((c) => (c.type === 'cameras' ? ((c.config.cameras ?? []) as Config[]) : [])).find((c) => c.entity === id));
	const seen = $derived.by(() => {
		if (domain !== 'camera') return [];
		const all: Config = { ...companions(id, ha.registry), ...Object.fromEntries(Object.entries(own ?? {}).filter(([, v]) => v)) };
		return ['bell', 'person', 'package', 'vehicle', 'animal', 'motion'].map((key) => all[key] as string).filter((x) => x && ha.get(x));
	});
	// Ob es für dieses Rollo schon eigene Zeiten gibt
	$effect(() => void (domain === 'cover' && shutters.watch()));
	const members = $derived((Array.isArray(a.entity_id) ? a.entity_id : []) as string[]);
</script>

<section class="glass box">
	<div class="line">
		<span class={['round', { on: isOn(e) }]}><Icon name={iconOf(e, id)} /></span>
		<div class="grow">
			<b>{stateText(e)}</b>
			{#if e}<br /><small>{relative(new Date(e.last_changed), app.now)}</small>{/if}
		</div>
		{#if switchable}<Switch on={isOn(e)} label={nameOf(e, id)} onchange={() => app.toggle(id)} />{/if}
	</div>
	{#if runs}<button class="btn primary wide" onclick={() => app.toggle(id)}><Icon name="mdi:play" />{t('Ausführen')}</button>{/if}
</section>

{#if domain === 'climate'}
	<section class="glass box"><Climate {id} full /></section>
	<ClimatePower {id} />
{:else if domain === 'light'}
	<section class="glass box"><Light {id} /></section>
{:else if domain === 'cover'}
	<section class="glass box"><Cover {id} /></section>
{:else if domain === 'media_player'}
	<MediaMore config={{ sources: [{ entity: id }] }} />
{:else if domain === 'camera'}
	<section class="glass picture"><Live id={own?.sharp && ha.get(own.sharp) ? own.sharp : id} controls /></section>
	{#if seen.length}<section class="glass box events"><Logbook config={{ title: t('Letzte Ereignisse'), entities: seen, onlyOn: true }} /></section>{/if}
{:else if domain === 'lock'}
	<section class="glass box two">
		<button class="btn" onclick={() => app.call('lock.lock', {}, target)}><Icon name="mdi:lock" />{t('Verriegeln')}</button>
		<button class="btn" onclick={() => app.call('lock.unlock', {}, target)}><Icon name="mdi:lock-open-variant" />{t('Entriegeln')}</button>
		{#if (a.supported_features ?? 0) & 1}<button class="btn" onclick={() => sure(t('Tür wirklich öffnen?')) && app.call('lock.open', {}, target)}><Icon name="mdi:door-open" />{t('Tür öffnen')}</button>{/if}
	</section>
{:else if domain === 'vacuum'}<VacuumMore config={{ entity: id }} />
{:else if domain === 'weather'}<WeatherMore config={{ entity: id }} />
{:else if domain === 'calendar'}<CalendarMore config={{ calendars: [{ entity: id }] }} />
{:else if domain === 'todo'}<TodoMore config={{ entity: id }} />
{:else if domain === 'humidifier'}
	<section class="glass box"><span class="label">{t('Zielfeuchte')}</span><Slider value={a.humidity} min={a.min_humidity ?? 0} max={a.max_humidity ?? 100} label={t('Zielfeuchte')} onset={(v) => app.call('humidifier.set_humidity', { humidity: v }, target)} /></section>
{:else if domain === 'number' || domain === 'input_number'}
	<section class="glass box"><Slider value={Number(e?.state)} min={a.min} max={a.max} step={a.step} label={nameOf(e, id)} onset={(v) => app.call(`${domain}.set_value`, { value: v }, target)} /></section>
{:else if domain === 'select' || domain === 'input_select'}
	<section class="glass box">
		<Select label={nameOf(e, id)} value={e?.state} options={(a.options ?? []).map((o: string) => [o, o] as const)} onchange={(option) => app.call(`${domain}.select_option`, { option }, target)} />
	</section>
{:else if domain === 'alarm_control_panel'}
	<section class="glass box"><Alarm {id} /></section>
{:else if domain === 'update' && e?.state === 'on'}
	<section class="glass box"><p>{a.installed_version} → <b>{a.latest_version}</b></p><button class="btn primary wide" onclick={() => app.call('update.install', {}, target)}>{t('Installieren')}</button><button class="btn wide" onclick={() => app.call('update.skip', {}, target)}>{t('Diese Version überspringen')}</button>{#if /^https?:/.test(a.release_url ?? '')}<a href={a.release_url} target="_blank" rel="noreferrer">{t('Was ist neu?')}</a>{/if}</section>
{:else}<Controls {id} />{/if}

{#if domain === 'cover' && !guarded(e, id) && !external({ covers: [{ entity: id }] })}
	<section class="glass box"><span class="label">{t('Zeiten')}</span><ShutterTimes {id} /></section>
{/if}
{#if canSchedule(id)}
	<section class="glass box"><span class="label">{t('Zeitpläne')}</span><Schedule {id} /></section>
{/if}
<Week {id} />
{#if numeric}
	<section class="glass box"><span class="label">{t('Letzte 24 Stunden')}</span><Graph lines={[{ id, name: nameOf(e, id) }]} /></section>
{/if}
{#if members.length}
	<section class="glass box">
		<span class="label">{t('Enthält')}</span>
		{#each members as m (m)}
			<button class="line" onclick={() => app.details(m)}><Icon name={iconOf(ha.get(m), m)} size={20} /><span class="grow cut">{nameOf(ha.get(m), m)}</span><small>{stateText(ha.get(m))}</small></button>
		{/each}
	</section>
{/if}

<style>
	.box {
		padding: 15px;
		border-radius: 18px;
		display: grid;
		gap: 10px;
	}
	.box > .line:first-child {
		padding: 0;
	}
	.two {
		grid-template-columns: 1fr 1fr;
	}
	.wide {
		width: 100%;
	}
	.picture {
		position: relative;
		aspect-ratio: 16/9;
		max-height: 64vh;
		overflow: hidden;
		border-radius: 18px;
	}
</style>
