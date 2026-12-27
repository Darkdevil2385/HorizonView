<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { fromHa } from '$lib/import/action';
	import { loadLovelace, lovelace, type LovelaceElement, type LovelaceRuntime } from '$lib/lovelace/runtime.svelte';
	import '$lib/lovelace/theme.css';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { untrack } from 'svelte';

	let { config }: { config: Config } = $props();
	let host = $state<HTMLDivElement>();
	let runtime = $state.raw<LovelaceRuntime>();
	let element = $state.raw<LovelaceElement>();
	let failed = $state('');
	let round = $state(0);
	const text = $derived(config.card?.type ? JSON.stringify(config.card) : '');

	$effect(() => {
		if (!text || runtime) return;
		let stopped = false;
		let retry = 0;
		let tries = 0;
		const load = () =>
			loadLovelace().then(
				(ready) => !stopped && ((runtime = ready), (failed = '')),
				(e) => {
					if (stopped) return;
					failed = (e as Error)?.message ?? String(e);
					// z. B. während Home Assistant neu startet: nach 5, 10, 20 … höchstens 60 Sekunden
					retry = window.setTimeout(load, Math.min(60, 5 * 2 ** tries++) * 1000);
				}
			);
		void load();
		return () => ((stopped = true), clearTimeout(retry));
	});
	$effect(() => {
		if (!runtime || !host || !text) return;
		void round;
		let card: LovelaceElement | undefined;
		try {
			card = runtime.createCard(JSON.parse(text));
			card.addEventListener('ll-rebuild', (e) => (e.stopPropagation(), round++));
			card.hass = untrack(() => lovelace.hass);
			host.appendChild(card);
			element = card;
			failed = '';
		} catch (e) {
			failed = (e as Error)?.message ?? String(e);
		}
		return () => {
			card?.remove();
			element = undefined;
		};
	});
	$effect(() => {
		const { hass } = lovelace;
		if (element) element.hass = hass;
	});

	/** Ereignisse, die sonst die Oberfläche von HA beantwortet */
	const events: Record<string, (detail: any, e: Event) => void> = {
		'hass-more-info': (d) => app.details(d?.entityId),
		'hass-action': (d) => {
			const card = d?.config ?? {};
			// Wie in HA: ohne Angabe öffnet Tippen die Details
			const own = card[`${d?.action}_action`] ?? (d?.action === 'tap' ? { action: 'more-info' } : undefined);
			if (own) void app.run(fromHa(own, app.dash?.views ?? []), own.entity ?? own.entity_id ?? card.entity ?? card.camera_image);
		},
		'hass-notification': (d) => d?.message && app.say(String(d.message)),
		'show-dialog': () => app.say(t('Dieses Fenster der Karte gibt es nur in Home Assistant.')),
		'context-request': (_, e) => runtime?.provideContext(e)
	};
	$effect(() => {
		const el = host;
		if (!el) return;
		const handle = (e: Event) => {
			if (e.type === 'context-request' && !runtime) return;
			e.stopPropagation();
			events[e.type]((e as CustomEvent).detail, e);
		};
		for (const type in events) el.addEventListener(type, handle);
		return () => {
			for (const type in events) el.removeEventListener(type, handle);
		};
	});
</script>

{#if !text || failed || !runtime}
	<div class="glass note empty"><Icon name="mdi:home-assistant" />{#if !text}{t('Wähle eine Karte aus Home Assistant')}{:else if failed}<b>{config.card.type}</b>{failed}{:else}{t('Karte lädt …')}{/if}</div>
{/if}
<div class="hv-lovelace" bind:this={host}></div>

<style>
	.hv-lovelace {
		min-width: 0;
		flex: 1;
	}
	.hv-lovelace:empty {
		display: none;
	}
	.note {
		flex: 1;
		align-content: center;
		overflow-wrap: anywhere;
	}
</style>
