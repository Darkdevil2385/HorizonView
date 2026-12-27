<script lang="ts">
	import { app } from '$lib/app.svelte';
	import { t } from '$lib/i18n';
	import { fitter } from '$lib/layout/fit';
	import { screen } from '$lib/screen.svelte';
	import type { Card } from '$lib/types';
	import CardView from '../shell/CardView.svelte';

	/** Die Karte so, wie sie auf dem Dashboard steht, nur kleiner. Für Bildschirme, auf denen das Fenster sie verdeckt. */
	let { card }: { card: Card } = $props();
	/** Ihr Platz auf dem Dashboard. `fixed`: frei angeordnet, der Inhalt muss hineinpassen */
	let place = $state.raw({ w: 340, h: 0, fixed: false });
	let full = $state(0);
	const room = $derived(Math.max(0, full - 16));
	let own = $state(0);
	let high = $state(window.innerHeight);
	const height = $derived(place.fixed ? place.h : Math.max(own, 1));
	const limit = $derived(Math.min(230, high * 0.25));
	/** Lange Karten werden nicht winzig, sie rollen */
	const SMALLEST = 0.55;
	const scale = $derived(room ? Math.min(1, room / place.w, Math.max(limit / height, SMALLEST)) : 0);
	const shown = $derived(Math.ceil(height * scale));
	const fitted = $derived(fitter(app.dash?.look.complete ?? Boolean(screen.zoom.area)));
	$effect(() => {
		const el = document.querySelector<HTMLElement>(`main [data-id="${CSS.escape(card.id)}"]`);
		if (!el) return;
		const read = () => el.offsetWidth && (place = { w: el.offsetWidth, h: el.offsetHeight, fixed: getComputedStyle(el).position === 'absolute' });
		const size = new ResizeObserver(read);
		size.observe(el);
		return () => size.disconnect();
	});
</script>

<svelte:window bind:innerHeight={high} />
<div class={['stage', { long: shown > limit + 1 }]} role="group" aria-label={t('Vorschau der Karte')} bind:clientWidth={full} style:height="{Math.min(shown, Math.ceil(limit))}px">
	<div class="whole" style:height="{shown}px"><div class="slot" inert style:width="{place.w}px" style:height={place.fixed ? `${place.h}px` : undefined} style:scale={scale} bind:offsetHeight={own} {@attach place.fixed ? fitted : undefined}><CardView {card} /></div></div>
</div>

<style>
	.stage {
		flex: none;
		overflow: hidden;
		/* Schatten und Leuchtrahmen nicht abschneiden */
		margin: -8px;
		padding: 8px;
		box-sizing: content-box;
	}
	.long {
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
		mask-image: linear-gradient(transparent, #000 10px calc(100% - 26px), transparent);
	}
	.whole {
		position: relative;
		display: flex;
		justify-content: center;
	}
	.slot {
		position: absolute;
		top: 0;
		display: flex;
		flex: none;
		flex-direction: column;
		transform-origin: top center;
		container-type: inline-size;
	}
	.slot :global([data-card]) {
		min-height: 0;
	}
</style>
