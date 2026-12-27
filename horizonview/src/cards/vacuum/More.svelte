<script lang="ts">
	import { sure } from '$lib/guard/sure';
	import { app } from '$lib/app.svelte';
	import Row from '$lib/entity/Row.svelte';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Switch from '$lib/ui/Switch.svelte';
	import Link from './Link.svelte';
	import { can, order, outages, partOf, read, stationOf, wearText, wornOf } from './robot.svelte';
	import { word } from './words';

	let { config }: { config: Config } = $props();
	const id = $derived(String(config.entity ?? ''));
	const e = $derived(read(id, id) ?? ha.get(id));
	/** Nur zeigen, was dieser Sauger kann und gerade zulässt */
	const has = $derived((entity: string) => read(id, entity) !== undefined);
	const own = $derived((domain: string, key: string) => partOf(id, domain, key));
	const pick = $derived((rows: [string, string, string][]) => rows.map(([d, key, name]) => ({ id: own(d, key), name })).filter((r) => has(r.id)));

	const genius = $derived(own('select', 'cleangenius'));
	const smart = $derived(has(genius) && read(id, genius)!.state.toLowerCase() !== 'off');
	const levels = $derived(((read(id, genius)?.attributes.options ?? []) as string[]).filter((o) => o.toLowerCase() !== 'off'));
	const setGenius = (option: string) => order(id, genius, `CleanGenius: ${word(option)}`, () => app.call('select.select_option', { option }, { entity_id: genius }));
	const custom = $derived(read(id, own('switch', 'customized_cleaning'))?.state === 'on');
	const clean = $derived(
		smart
			? pick([['select', 'cleangenius_mode', 'Art']])
			: pick([['switch', 'customized_cleaning', 'Je Raum anders'], ...((custom ? [] : [['select', 'cleaning_mode', 'Art'], ['select', 'suction_level', 'Saugkraft'], ['switch', 'max_suction_power', 'Max+ (volle Kraft)'], ['select', 'mop_pad_humidity', 'Wasser'], ['number', 'wetness_level', 'Wassermenge'], ['select', 'cleaning_route', 'Weg']]) as [string, string, string][])])
	);
	const wash = $derived(read(id, own('select', 'self_clean_frequency'))?.state.toLowerCase() ?? '');
	const mop = $derived(pick([['select', 'self_clean_frequency', 'Mopp waschen'], ...((/time/.test(wash) ? [['number', 'self_clean_time', 'Alle … Minuten']] : /area/.test(wash) ? [['number', 'self_clean_area', 'Alle … m²']] : []) as [string, string, string][])]));
	const station = $derived([['start_auto_empty', 'Staub absaugen'], ['self_clean', 'Mopp jetzt waschen'], ['manual_drying', 'Mopp trocknen']].map(([key, name]) => ({ id: stationOf(id, key), name })).filter((r) => has(r.id)));
	const extra = $derived(pick([['switch', 'carpet_boost', 'Mehr Kraft auf Teppich'], ['switch', 'resume_cleaning', 'Nach dem Laden weitermachen'], ['switch', 'dnd', 'Nicht stören'], ['switch', 'child_lock', 'Kindersicherung'], ['number', 'volume', 'Lautstärke']]));
	const worn = $derived(wornOf(id, config.life));
	const call = (name: string, label: string, data = {}, key = 'move') => order(id, key, label, () => app.call(`vacuum.${name}`, data, { entity_id: id }));
	/** Nach dem Wechsel zählt der Sauger wieder von vorn */
	function reset(part: { name: string; reset: string }) {
		if (sure(t('„{name}“ gewechselt oder gereinigt? Der Zähler beginnt dann von vorn.', { name: t(part.name) }))) void order(id, part.reset, t(part.name), () => app.call('button.press', {}, { entity_id: part.reset }));
	}
	let lost = $state.raw<{ count: number; minutes: number }>();
	$effect(() => {
		const robot = id;
		let alive = true;
		const end = Date.now();
		if (robot) ha.send<Record<string, { s: string; lu: number }[]>>({ type: 'history/history_during_period', start_time: new Date(end - 86_400_000).toISOString(), entity_ids: [robot], minimal_response: true, no_attributes: true }).then((r) => alive && (lost = outages(r[robot] ?? [], end))).catch(() => {});
		return () => (alive = false);
	});
</script>

<Link {id} grace={Number(config.grace ?? 5)} />
<div class="cols"><div class="stack">
<section class="glass sheet two">
	<button class="btn" onclick={() => call('start', t('Start'))}><Icon name="mdi:play" />{t('Start')}</button>
	{#if can(e, 'pause')}<button class="btn" onclick={() => call('pause', t('Pause'))}><Icon name="mdi:pause" />{t('Pause')}</button>{/if}
	{#if can(e, 'stop')}<button class="btn" onclick={() => call('stop', t('Anhalten'))}><Icon name="mdi:stop" />{t('Anhalten')}</button>{/if}
	{#if can(e, 'home')}<button class="btn" onclick={() => call('return_to_base', t('Zur Station'))}><Icon name="mdi:home-import-outline" />{t('Zur Station')}</button>{/if}
	{#if can(e, 'locate')}<button class="btn" onclick={() => call('locate', t('Suchen'), {}, 'locate')}><Icon name="mdi:map-marker-question" />{t('Suchen')}</button>{/if}
</section>
{#if has(genius)}
	<section class="glass sheet">
		<div class="line"><span class="grow"><b>CleanGenius</b><br /><small>{t('Der Sauger entscheidet selbst')}</small></span><Switch on={smart} label="CleanGenius" onchange={(on) => setGenius(on ? (levels[0] ?? 'routine_cleaning') : 'off')} /></div>
		{#if smart && levels.length > 1}<div class="seg">{#each levels as o (o)}<button class={{ on: read(id, genius)?.state === o }} onclick={() => setGenius(o)}>{word(o)}</button>{/each}</div>{/if}
	</section>
{/if}
{#if clean.length}<section class="glass sheet"><span class="label">{t('Reinigung')}</span><div>{#each clean as r (r.id)}<Row id={r.id} name={t(r.name)} last={read(id, r.id)} send={(label, run) => order(id, r.id, label, run)} {word} />{/each}</div></section>
{/if}
{#if !smart && !has(own('select', 'suction_level')) && e?.attributes.fan_speed_list?.length}
	<section class="glass sheet"><span class="label">{t('Saugkraft')}</span><div class="speeds">{#each e.attributes.fan_speed_list as s (s)}<button class={['chip', { on: e.attributes.fan_speed === s }]} onclick={() => call('set_fan_speed', word(s), { fan_speed: s }, 'speed')}>{word(s)}</button>{/each}</div></section>
{/if}
</div><div class="stack">
{#if mop.length}<section class="glass sheet"><span class="label">{t('Mopp')}</span><div>{#each mop as r (r.id)}<Row id={r.id} name={t(r.name)} last={read(id, r.id)} send={(label, run) => order(id, r.id, label, run)} {word} />{/each}</div></section>{/if}
{#if station.length}<section class="glass sheet"><span class="label">{t('Station')}</span><div>{#each station as r (r.id)}<Row id={r.id} name={t(r.name)} last={read(id, r.id)} send={(label, run) => order(id, r.id, label, run)} />{/each}</div></section>{/if}
{#if extra.length}<section class="glass sheet"><span class="label">{t('Sonstiges')}</span><div>{#each extra as r (r.id)}<Row id={r.id} name={t(r.name)} last={read(id, r.id)} send={(label, run) => order(id, r.id, label, run)} />{/each}</div></section>{/if}
{#if worn.length}
	<section class="glass sheet"><span class="label">{t('Verschleiß')}</span>
		{#each worn as w (w.id)}<div class="part"><button class="grow" onclick={() => app.details(w.id)}><div class="between"><span>{t(w.name)}</span><b>{wearText(w.wear)}</b></div>{#if w.wear.percent !== undefined}<div class="bar"><i style:width="{w.wear.percent}%" style:background={w.wear.percent <= 10 ? 'var(--bad)' : w.wear.percent <= 20 ? 'var(--warn)' : undefined}></i></div>{#if w.wear.hours !== undefined}<small>{t('noch {n} h', { n: Math.round(w.wear.hours) })}</small>{/if}{/if}</button>{#if has(w.reset)}<button class="btn" onclick={() => reset(w)}>{t('Gewechselt')}</button>{/if}</div>{/each}
	</section>
{/if}
{#if lost?.count}
	<section class="glass sheet"><span class="label">{t('Verbindung')}</span><p><b>{lost.count === 1 ? t('Einmal kurz weg') : t('{n}-mal kurz weg', { n: lost.count })}</b> · {t('zusammen {n} min in den letzten 24 Stunden', { n: Math.max(1, lost.minutes) })}</p><small>{t('Solche Ausfälle kommen meist aus der Cloud des Herstellers. Die Karte zeigt solange den letzten Stand und schickt Befehle nach.')}</small></section>
{/if}
</div></div>

<style>
	.two {
		grid-template-columns: 1fr 1fr;
	}
	/* Fehlt ein Knopf, füllt der letzte die Zeile */
	.two > :last-child:nth-child(odd) {
		grid-column: 1 / -1;
	}
	.speeds {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.part {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	p {
		margin: 0;
	}
	.bar {
		height: 6px;
		margin-top: 5px;
		border-radius: 6px;
		background: var(--box);
	}
	.bar i {
		display: block;
		height: 100%;
		border-radius: 6px;
		background: var(--accent);
	}
</style>
