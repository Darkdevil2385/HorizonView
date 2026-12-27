<script lang="ts">
	import { ha } from '$lib/ha/ha.svelte';
	import { nameOf } from '$lib/ha/format';
	import { t } from '$lib/i18n';
	import { theme } from '$lib/theme.svelte';
	import type { Map as MapView, Marker } from 'maplibre-gl';
	import { mapStyle, openMap } from './openMap';
	import { untrack } from 'svelte';

	let { ids, zoom = 14 }: { ids: string[]; zoom?: number } = $props();
	const COLORS = ['#e874b4', '#6aa8ff', '#5fc7a0', '#e8a33d', '#a58bff'];
	/** Wer keine eigene Position hat, aber zuhause ist, steht am Zuhause */
	const points = $derived(
		ids.flatMap((id, i) => {
			const e = ha.get(id);
			const a = e?.attributes.latitude !== undefined ? e.attributes : e?.state === 'home' ? ha.get('zone.home')?.attributes : undefined;
			return e && a ? [{ id, lng: Number(a.longitude), lat: Number(a.latitude), name: nameOf(e, id), picture: ha.url(e.attributes.entity_picture), color: COLORS[i % 5] }] : [];
		})
	);
	const place = $derived(points.map((p) => `${p.id}:${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join());
	const any = $derived(points.length > 0);
	let host = $state<HTMLDivElement>();
	let map = $state.raw<MapView>();
	let failed = $state(false);
	let MarkerClass: typeof Marker;

	const style = mapStyle;

	$effect(() => {
		const el = host;
		if (!el || !any) return;
		return openMap(el, untrack(() => ({ center: points[0], zoom, light: theme.light })), (lib, view) => {
			MarkerClass = lib.Marker;
			map = view;
			return () => (map = undefined);
		}, () => (failed = true));
	});
	$effect(() => {
		const next = style(theme.light);
		untrack(() => map)?.setStyle(next);
	});
	$effect(() => {
		if (!map || !place) return;
		const list = untrack(() => points);
		const marks = list.map((p) => {
			const el = document.createElement('div');
			el.className = 'hv-pin';
			el.title = p.name;
			el.style.setProperty('--c', p.color);
			if (p.picture) el.style.backgroundImage = `url("${p.picture}")`;
			else el.textContent = p.name.slice(0, 1).toUpperCase();
			return new MarkerClass({ element: el }).setLngLat([p.lng, p.lat]).addTo(map!);
		});
		if (list.length === 1) map.jumpTo({ center: [list[0].lng, list[0].lat], zoom: untrack(() => zoom) });
		else {
			const lng = list.map((p) => p.lng);
			const lat = list.map((p) => p.lat);
			map.fitBounds([[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]], { padding: 52, maxZoom: untrack(() => zoom), duration: 0 });
		}
		return () => marks.forEach((m) => m.remove());
	});
</script>

<div class="map" bind:this={host}></div>
{#if !any || failed}<div class="empty none">{failed ? t('Die Landkarte lässt sich nicht laden') : t('Kein Standort bekannt')}</div>{/if}

<style>
	.map {
		position: absolute;
		inset: 0;
		background: var(--box);
		color: #222;
	}
	.none {
		position: absolute;
		inset: 0;
		place-content: center;
	}
	.map :global(.hv-pin) {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		border: 3px solid var(--c);
		background: #252b3a center / cover;
		color: #fff;
		font: 750 15px var(--font);
		box-shadow: 0 3px 12px #0006;
	}
</style>
