<script lang="ts">
	import type { HassEntity } from 'home-assistant-js-websocket';
	import { ha } from '$lib/ha/ha.svelte';
	import { isOn, nameOf, stateText } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { isSet, matches, wanted } from '$lib/rules';
	import { isOpen, kindOf, statesOf, wordFor } from '$lib/states';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import Select from '$lib/ui/Select.svelte';

	/**
	 * Bedingung zum Antippen. Schreibt `is`, `above`, `below` und `not` in `config`.
	 * `own`: Gerät der Karte, wenn die Bedingung keines nennt. `on`: Ohne Auswahl zählt „ist an“.
	 */
	let { config, own, on = false, trigger = false, change }: { config: Config; own?: string; on?: boolean; trigger?: boolean; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	const id = $derived((config.entity || own) as string | undefined);
	const e = $derived<HassEntity | undefined>(ha.get(id));
	const kind = $derived(kindOf(e, id));
	const chosen = $derived(wanted(config));
	const has = (s: string) => chosen.some((c) => c.toLowerCase() === s.toLowerCase());

	/** Sensoren ohne feste Liste: was in den letzten Tagen vorkam */
	let seen = $state.raw<{ id: string; states: string[] }>();
	$effect(() => {
		const sensor = id;
		if (!sensor || seen?.id === sensor || !isOpen(e, sensor)) return;
		let gone = false;
		ha.send<Record<string, { s: string }[]>>({ type: 'history/history_during_period', start_time: new Date(Date.now() - 5 * 86_400_000).toISOString(), entity_ids: [sensor], minimal_response: true, no_attributes: true })
			.then((all) => !gone && (seen = { id: sensor, states: [...new Set((all[sensor] ?? []).map((p) => String(p.s)))].slice(0, 24) }))
			.catch(() => !gone && (seen = { id: sensor, states: [] }));
		return () => (gone = true);
	});
	const zones = $derived(ha.ids().filter((x) => x.startsWith('zone.') && x !== 'zone.home').map((x) => nameOf(ha.get(x), x)));
	const states = $derived.by(() => {
		const list = statesOf(e, id, zones, seen?.id === id ? seen?.states : []);
		return [...list, ...chosen.filter((c) => c.toLowerCase() !== 'unavailable' && !list.some((s) => s.toLowerCase() === c.toLowerCase()))];
	});

	/** Was „an“ bei diesem Gerät heißt, beim Fenster „Offen“ */
	const active = $derived(states.includes('on') ? wordFor('on', e, id) : t('An'));

	const setStates = (next: string[]) => change((c) => {
		if (next.length) c.is = next;
		else delete c.is;
		delete c.above;
		delete c.below;
	});
	const flip = (s: string) => setStates(has(s) ? chosen.filter((c) => c.toLowerCase() !== s.toLowerCase()) : [...chosen, s]);
	const setNot = (not: boolean) => change((c) => {
		if (not) c.not = true;
		else delete c.not;
	});
	let typing = $state(false);
	function add(text: string) {
		typing = false;
		if (text.trim() && !has(text.trim())) setStates([...chosen, text.trim()]);
	}

	type Mode = 'above' | 'below' | 'between' | 'outside' | 'is' | 'gone';
	const MODES: [Mode, string][] = [['above', 'Größer als'], ['below', 'Kleiner als'], ['between', 'Zwischen'], ['outside', 'Außerhalb von'], ['is', 'Genau'], ['gone', 'Nicht erreichbar']];
	const filled = (v: unknown) => v !== undefined && v !== '' && v !== null;
	let picked = $state<{ id?: string; mode: Mode }>();
	const mode = $derived<Mode>(
		picked && picked.id === id ? picked.mode : chosen.length ? (has('unavailable') ? 'gone' : 'is') : filled(config.above) && filled(config.below) ? (config.not ? 'outside' : 'between') : filled(config.below) ? 'below' : 'above'
	);
	function setMode(next: Mode) {
		const value = config.above ?? config.below ?? (mode === 'is' ? chosen[0] : undefined);
		picked = { id, mode: next };
		change((c) => {
			const { above, below } = c;
			for (const key of ['is', 'above', 'below', 'not']) delete c[key];
			if (next === 'gone') c.is = ['unavailable'];
			else if (next === 'is') filled(value) && (c.is = [String(value)]);
			else if (next === 'above' || next === 'below') filled(value) && (c[next] = value);
			else {
				if (filled(above ?? value)) c.above = above ?? value;
				if (filled(below)) c.below = below;
				if (next === 'outside') c.not = true;
			}
		});
	}
	const setNumber = (key: 'above' | 'below' | 'is', text: string) => change((c) => {
		if (text.trim() === '') delete c[key];
		else c[key] = key === 'is' ? [text.trim()] : Number(text);
	}, key);
	const unit = $derived(String(e?.attributes.unit_of_measurement ?? ''));
	const complete = $derived(isSet(config) && (!['between', 'outside'].includes(mode) || kind !== 'number' || (filled(config.above) && filled(config.below))));
	const now = $derived(isSet(config) ? matches(config, (x) => ha.get(x), own) : on && isOn(e) !== Boolean(config.not));
	const reversed = $derived(filled(config.above) && filled(config.below) && Number(config.above) >= Number(config.below));
</script>

{#snippet value(key: 'above' | 'below', label: string)}
	<input class="field" type="number" step="any" inputmode="decimal" aria-label={label} value={String(config[key] ?? '').replace(',', '.')} oninput={(ev) => !ev.currentTarget.validity.badInput && setNumber(key, ev.currentTarget.value)} />
{/snippet}

{#if !id}<small>{t('Wähle zuerst das Gerät')}</small>
{:else if kind === 'press'}<small>{trigger ? t('Löst bei jedem Druck aus.') : t('Dieses Gerät hat keinen Zustand, es löst nur aus. Wähle ein anderes.')}</small>
{:else if kind === 'time' && !chosen.length}<small>{t('Dieses Gerät meldet einen Zeitpunkt. Dafür gibt es keine Bedingung, wähle ein anderes.')}</small>
{:else}
	{#if kind === 'number'}
		<Select label={t('Bedingung')} value={mode} options={MODES.map(([m, label]) => [m, t(label)] as const)} onchange={(m) => setMode(m as Mode)} />
		{#if mode === 'is'}<div class="flex"><input class="field" aria-label={t('Genau')} value={chosen.join(', ')} onchange={(ev) => setNumber('is', ev.currentTarget.value)} />{#if unit}<small>{unit}</small>{/if}</div>
		{:else if mode !== 'gone'}
			<div class="flex">
				{#if mode !== 'below'}{@render value('above', mode === 'above' ? t('Größer als') : t('Von'))}{/if}
				{#if mode === 'between' || mode === 'outside'}<small>{t('bis')}</small>{/if}
				{#if mode !== 'above'}{@render value('below', mode === 'below' ? t('Kleiner als') : t('Bis'))}{/if}
				{#if unit}<small>{unit}</small>{/if}
			</div>
			{#if reversed}<small class="bad">{t('Der erste Wert muss kleiner sein als der zweite.')}</small>{/if}
		{/if}
	{:else}
		<div class="seg" role="group" aria-label={t('Bedingung')}><button type="button" class={{ on: !config.not }} aria-pressed={!config.not} onclick={() => setNot(false)}>{trigger ? t('Wird') : t('Ist')}</button><button type="button" class={{ on: config.not }} aria-pressed={Boolean(config.not)} onclick={() => setNot(true)}>{trigger ? t('Ist nicht mehr') : t('Ist nicht')}</button></div>
		<div class="chips">
			{#each states as s (s)}<button type="button" class={['chip', { on: has(s) }]} aria-pressed={has(s)} title={s} onclick={() => flip(s)}>{wordFor(s, e, id)}</button>{/each}
			{#if !trigger}<button type="button" class={['chip', { on: has('unavailable') }]} aria-pressed={has('unavailable')} onclick={() => flip('unavailable')}>{t('Nicht erreichbar')}</button>{/if}
			{#if !typing}<button type="button" class="chip" onclick={() => (typing = true)}><Icon name="mdi:plus" size={14} />{t('Anderer')}</button>{/if}
		</div>
		{#if typing}<input class="field" aria-label={t('Anderer Zustand')} placeholder={t('So, wie Home Assistant ihn meldet')} {@attach (node) => node.focus({ preventScroll: true })} onchange={(ev) => add(ev.currentTarget.value)} onblur={() => (typing = false)} />{/if}
	{/if}
	<small class="now">{t('Jetzt')}: <b>{stateText(e)}</b>{#if !trigger}{#if complete || (on && !isSet(config) && kind === 'state')}<span class={{ yes: now }}><Icon name={now ? 'mdi:check-circle' : 'mdi:circle-off-outline'} size={14} />{now ? t('trifft zu') : t('trifft nicht zu')}</span>{:else}<span>{kind === 'number' ? t('Trag einen Wert ein') : t('Tippe einen Zustand an')}</span>{/if}{/if}</small>
	{#if !isSet(config) && kind === 'state' && (on || trigger)}<small>{t('Ohne Auswahl zählt: {state}', { state: config.not ? t('nicht {state}', { state: active }) : active })}</small>{/if}
{/if}

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.chip {
		min-height: 32px;
		white-space: normal;
		text-align: left;
	}
	.field {
		min-width: 0;
	}
	.now {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 6px;
	}
	.now span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.now .yes {
		color: var(--good);
	}
	.bad {
		color: var(--bad);
	}
</style>
