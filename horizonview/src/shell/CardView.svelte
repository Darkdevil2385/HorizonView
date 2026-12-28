<script lang="ts">
	import { cardDef } from '$cards/index';
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import type { Card } from '$lib/types';
	import { trouble } from '$lib/trouble/trouble.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { cssText, designVars, mergeDesign } from '$lib/design';
	import { glowOf } from '$lib/frame';
	import { ha } from '$lib/ha/ha.svelte';
	import { getContext, setContext } from 'svelte';
	import type { Design } from '$lib/design';
	let { card }: { card: Card } = $props();
	/** Das Aussehen eines Stapels gilt für alle Karten darin */
	const outer = getContext<(() => Design | undefined) | undefined>('stack');
	setContext('stack', () => (card.type === 'stack' ? card.style : undefined));
	const def = $derived(cardDef(card.type));
	const halo = $derived(glowOf(card.frame, (id) => ha.get(id)));
	const own = $derived(cssText(designVars(mergeDesign(app.dash?.look.card, outer?.(), card.style), (path) => ha.url(path) ?? path)));
	const whole = $derived(own + halo.style);
	/** `?safe=1` lässt eigenes CSS weg, falls es die Seite unbrauchbar macht */
	const css = $derived(card.style?.css?.trim() && new URLSearchParams(location.search).get('safe') !== '1' ? `[data-cid="${CSS.escape(card.id)}"]{${card.style.css}}` : '');
	/** Jeder Eintrag als eigene Karte: dieselbe Karte je Eintrag einmal, ohne Überschrift */
	const parts = $derived.by(() => {
		const e = def?.entries;
		const list = e && card.config.single && !e.own ? ((card.config[e.key] ?? []) as unknown[]) : [];
		return list.map((x) => ({ ...card.config, [e!.key]: [x], title: undefined, columns: undefined, one: true, /** Wer noch dazugehört, z. B. alle Kinder */ siblings: list, board: card.config.board ?? card.config.title }));
	});
	const bare = $derived(def?.frame === false || card.config.plain || (def?.entries?.own && (card.config.single ?? def.entries.on)));
	const View = $derived(def?.component);
	/** Karten aus Home Assistant und eigene Karten sind nicht unser Fehler */
	const strange = $derived(card.type === 'lovelace' || card.type.startsWith('custom') ? String(card.config.kind ?? card.config.type ?? card.config.card?.type ?? card.type) : undefined);
	function caught(e: unknown) {
		console.error(`Karte ${card.type}:`, e);
		trouble.note(e, `Karte ${card.type}`, strange);
	}
</script>

<!-- Ein Fehler in einer Karte darf nicht das ganze Dashboard leeren -->
<svelte:boundary onerror={caught}>
	{#if !View}<div class="glass frame empty"><Icon name="mdi:puzzle-remove-outline" />{t('Unbekannte Karte „{type}“', { type: card.type })}</div>
	{:else if parts.length}
		<div class="parts" style:--n={Number(card.config.columns) || undefined} style:--min="{def!.entries!.min}px" data-card={card.type} data-cid={card.id} data-look={whole} style={own}>{#each parts as config, i (i)}<div class={[def?.frame === false ? 'bare' : 'glass frame', halo.class]} style={halo.style}><View {config} /></div>{/each}</div>
	{:else if bare}<div class={['bare', halo.class]} style={whole} data-card={card.type} data-cid={card.id} data-look={whole}><View config={card.config} /></div>
	{:else}<div class={['glass frame', halo.class]} style={whole} data-card={card.type} data-cid={card.id} data-look={whole}><View config={card.config} /></div>{/if}
	{#if css}<svelte:element this={'style'}>{css}</svelte:element>{/if}
	{#snippet failed(error, reset)}
		<div class="glass frame empty"><Icon name="mdi:alert-outline" />{t('Diese Karte hat einen Fehler')}<span class="flex both"><button class="btn" onclick={reset}>{t('Erneut versuchen')}</button><button class="btn" onclick={() => trouble.from(String((error as Error)?.message ?? error))}>{t('Fehler ansehen')}</button></span></div>
	{/snippet}
</svelte:boundary>

<style>
	[data-card] {
		zoom: var(--size, 1);
	}
	/* Größe und Farben eines Stapels gehen an die Karten darin, sonst zählten sie doppelt */
	[data-card='stack'] {
		zoom: 1;
	}
	.frame,
	.bare {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
		height: 100%;
	}
	.parts {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--min)), 1fr));
		grid-auto-rows: 1fr;
		gap: var(--gap);
	}
	.parts[style*='--n'] {
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
	}
	.parts > * {
		container-type: inline-size;
	}
	/* Karten können einen eigenen Hintergrund unter ihren Inhalt legen */
	.frame {
		position: relative;
		isolation: isolate;
		padding: var(--pad-own, var(--pad));
	}
	:global([data-fit~='2']) .frame {
		padding: var(--pad);
	}
	.both {
		flex-wrap: wrap;
		justify-content: center;
	}
	.frame.empty {
		display: grid;
		place-content: center;
	}
</style>
