<script lang="ts">
	import Select from '$lib/ui/Select.svelte';
	import { t } from '$lib/i18n';
	import { cardClass, listLovelaceCards, loadLovelace, lovelace, stubConfig, type LovelaceCardInfo, type LovelaceConfig, type LovelaceElement, type LovelaceRuntime } from '$lib/lovelace/runtime.svelte';
	import '$lib/lovelace/theme.css';
	import type { Config } from '$lib/types';
	import { dump, load } from 'js-yaml';
	import { untrack } from 'svelte';

	/** Karte wählen, dann das Formular der Karte selbst oder ihr YAML */
	let { config, change }: { config: Config; change: (fn: (c: Config) => void, key?: string) => void } = $props();
	let runtime = $state.raw<LovelaceRuntime>();
	let cards = $state.raw<LovelaceCardInfo[]>([]);
	let problem = $state('');
	let mode = $state<'form' | 'yaml'>('form');
	let host = $state<HTMLDivElement>();
	let form = $state.raw<LovelaceElement>();
	let bad = $state('');
	const type = $derived(String(config.card?.type ?? ''));
	const text = $derived(config.card ? JSON.stringify(config.card) : '');
	const listed = $derived(type && !cards.some((c) => c.type === type) ? [{ type, name: type }, ...cards] : cards);

	$effect(() => {
		let stopped = false;
		loadLovelace().then(
			async (r) => {
				if (stopped) return;
				runtime = r;
				cards = listLovelaceCards();
				// Texte für HAs Formulare
				await lovelace.hass?.loadFragmentTranslation?.('lovelace');
			},
			(e) => !stopped && (problem = (e as Error).message)
		);
		return () => (stopped = true);
	});
	const set = (card: LovelaceConfig, key = 'card') => change((c) => (c.card = card), key);
	async function pick(next: string) {
		if (runtime && next !== type) set(await stubConfig(runtime, next), '');
	}
	/** HAs Formulare lehnen `card_mod` ab: herausnehmen und danach wieder anfügen */
	const forForm = (card: LovelaceConfig) => {
		const { card_mod: _, ...rest } = JSON.parse(JSON.stringify(card));
		return rest;
	};
	$effect(() => {
		if (!runtime || !host || !type) return;
		const [el, r, kind] = [host, runtime, type];
		let next: LovelaceElement | undefined;
		let stopped = false;
		untrack(async () => {
			if (!cardClass(kind)) await stubConfig(r, kind);
			const made: LovelaceElement | undefined = await cardClass(kind)?.getConfigElement?.();
			if (!made || stopped) return;
			made.hass = lovelace.hass;
			made.lovelace = { config: { views: [] }, editMode: true };
			made.setConfig(forForm(config.card));
			made.addEventListener('config-changed', (e) => {
				e.stopPropagation();
				const changed = (e as CustomEvent).detail?.config;
				if (!changed?.type) return;
				const card = { ...JSON.parse(JSON.stringify(changed)), ...(config.card.card_mod ? { card_mod: config.card.card_mod } : {}) };
				if (JSON.stringify(card) !== text) set(card);
			});
			el.appendChild(made);
			next = made;
			form = made;
		})?.catch((e: unknown) => console.warn('Formular der Karte nicht verfügbar:', e));
		return () => {
			stopped = true;
			next?.remove();
			form = undefined;
		};
	});
	$effect(() => {
		const { hass } = lovelace;
		if (form) form.hass = hass;
	});
	$effect(() => {
		if (!text || !form) return;
		try {
			form.setConfig(forForm(JSON.parse(text)));
		} catch {
			// Das Formular versteht nicht jede YAML-Angabe, die Karte schon
		}
	});
	function yaml(value: string) {
		try {
			const card = load(value) as LovelaceConfig | undefined;
			if (!card || typeof card !== 'object' || !card.type) return void (bad = t('„type“ fehlt.'));
			bad = '';
			if (JSON.stringify(card) !== text) set(card);
		} catch (e) {
			bad = (e as Error).message.split('\n')[0];
		}
	}
	const forward = (e: Event) => runtime && (e.stopPropagation(), runtime.provideContext(e));
</script>

{#if problem}<p>{problem}</p>{:else if !runtime}<small>{t('Lädt …')}</small>{/if}
<div class="stack"><b>{t('Karte')}</b>
	<Select label={t('Karte')} placeholder={t('Karte wählen')} value={type} disabled={!runtime} options={listed.map((c) => [c.type, c.name] as const)} onchange={pick} />
</div>
{#if type}
	<div class="seg">{#each [['form', 'Formular'], ['yaml', 'YAML']] as const as [id, label] (id)}<button class={{ on: mode === id }} aria-pressed={mode === id} onclick={() => (mode = id)}>{t(label)}</button>{/each}</div>
	{#if mode === 'form' && runtime && !form}<small>{t('Diese Karte hat kein Formular. Unter „YAML“ lässt sie sich einstellen.')}</small>{/if}
	{#if mode === 'yaml'}
		<textarea class="field" spellcheck="false" rows="14" aria-label="YAML" value={untrack(() => dump($state.snapshot(config.card), { lineWidth: 120, noRefs: true }))} oninput={(e) => yaml(e.currentTarget.value)}></textarea>
		{#if bad}<p>{bad}</p>{/if}
	{/if}
{/if}
<div class="hv-lovelace" hidden={mode !== 'form'} bind:this={host} {@attach (n) => { n.addEventListener('context-request', forward); return () => n.removeEventListener('context-request', forward); }}></div>

<style>
	textarea {
		font: 12px/1.5 ui-monospace, monospace;
	}
	p {
		color: var(--bad);
		font-size: 13px;
	}
</style>
