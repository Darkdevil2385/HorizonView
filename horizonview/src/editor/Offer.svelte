<script lang="ts">
	import { t } from '$lib/i18n';
	import { card } from '$lib/layout/tree';
	import Icon from '$lib/ui/Icon.svelte';
	import CardView from '../shell/CardView.svelte';
	import type { Offer } from './offers';

	/** Eine Karte zur Auswahl, mit echter Vorschau. Gezeichnet wird nur, was gerade zu sehen ist. */
	let { offer, used = false, onpick }: { offer: Offer; used?: boolean; onpick: () => void } = $props();
	let near = $state(false);
	const sample = $derived(offer.preview && card(offer.def.type, JSON.parse(JSON.stringify(offer.preview))));
	function watch(el: HTMLElement) {
		const seen = new IntersectionObserver(([e]) => (near = e.isIntersecting), { rootMargin: '60px' });
		seen.observe(el);
		return () => seen.disconnect();
	}
</script>

<div class="offer">
	<div class="stage" inert aria-hidden="true" {@attach watch}>
		{#if sample}{#if near}<div class="small"><CardView card={sample} /></div>{/if}{:else}<span class="sign"><Icon name={offer.def.icon} size={42} /></span>{/if}
	</div>
	<div class="info">
		<b><Icon name={offer.def.icon} size={17} /> {t(offer.def.name)}</b>
		<small>{t(offer.def.help)}</small>
		{#if used}<small class="mark"><Icon name="mdi:check" size={14} />{t('Schon dabei')}</small>{:else if offer.example}<small class="mark">{t('Beispiel')}</small>{/if}
	</div>
	<button type="button" aria-label={t('{name} hinzufügen', { name: t(offer.def.name) })} onclick={onpick}></button>
</div>

<style>
	.offer {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto 1fr;
		border-radius: 18px;
		overflow: hidden;
		background: var(--box);
		border: 1px solid var(--line);
	}
	.offer:hover,
	.offer:focus-within {
		border-color: var(--accent);
	}
	.stage {
		position: relative;
		height: 132px;
		overflow: hidden;
		mask-image: linear-gradient(#000 78%, transparent);
	}
	/* Die Karte bekommt ihre gewohnte Breite und wird nur verkleinert gezeigt */
	.small {
		position: absolute;
		inset: 8px auto auto 8px;
		display: flex;
		width: calc((100% - 16px) * 2);
		scale: 0.5;
		transform-origin: 0 0;
		container-type: inline-size;
	}
	.sign {
		display: grid;
		place-items: center;
		height: 100%;
		color: var(--dim);
	}
	.info {
		display: grid;
		align-content: start;
		gap: 4px;
		padding: 7px 12px 12px;
	}
	.info b {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.mark {
		display: flex;
		align-items: center;
		gap: 4px;
		font-weight: 700;
	}
	button {
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}
</style>
