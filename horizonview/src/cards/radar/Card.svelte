<script lang="ts">
	import type { Map as MapView, Marker } from 'maplibre-gl';
	import { untrack } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { app } from '$lib/app.svelte';
	import { clock } from '$lib/ha/format';
	import { ha } from '$lib/ha/ha.svelte';
	import { t } from '$lib/i18n';
	import { theme } from '$lib/theme.svelte';
	import type { Config } from '$lib/types';
	import Icon from '$lib/ui/Icon.svelte';
	import { mapStyle, openMap } from '$lib/ui/openMap';
	import { CORNERS, dwdShots, latest, MINUTE, nearest, nextToLoad, rainviewerShots, sourceFor, SOURCES, type Shot, type Source } from './logic';

	let { config }: { config: Config } = $props();
	const at = $derived.by(() => {
		const e = ha.get(config.place || 'zone.home');
		const a = e?.attributes.latitude !== undefined ? e.attributes : ha.get('zone.home')?.attributes;
		return a?.latitude === undefined ? undefined : `${Number(a.latitude).toFixed(3)},${Number(a.longitude).toFixed(3)}`;
	});
	const center = $derived.by(() => {
		const [lat, lng] = (at ?? '0,0').split(',').map(Number);
		return { lat, lng };
	});
	const source = $derived<Source>(config.source === 'dwd' || config.source === 'rainviewer' ? config.source : sourceFor(center.lat, center.lng));
	const zoom = $derived(Number(config.zoom) || 7);
	const alpha = $derived((Number(config.alpha) || 75) / 100);
	const ahead = $derived(config.ahead === undefined ? 90 : Number(config.ahead));

	let host = $state<HTMLDivElement>();
	let map = $state.raw<MapView>();
	let ready = $state(0);
	let failed = $state(false);
	let silent = $state(false);
	let shots = $state.raw<Shot[]>([]);
	let index = $state(0);
	let playing = $state(untrack(() => Boolean(config.play)));
	let seen = $state(true);
	const shot = $derived(shots[index]);

	$effect(() => {
		const el = host;
		if (!el || !at) return;
		const eye = new IntersectionObserver(([x]) => (seen = x.isIntersecting));
		eye.observe(el);
		const close = openMap(el, untrack(() => ({ center, zoom, light: theme.light })), (lib, view) => {
			const dot = document.createElement('div');
			dot.className = 'hv-here';
			const pin: Marker = new lib.Marker({ element: dot }).setLngLat(untrack(() => center)).addTo(view);
			// Nach dem Wechsel von Hell zu Dunkel sind alle Ebenen weg und müssen neu dazu
			view.on('style.load', () => ready++);
			map = view;
			return () => (pin.remove(), (map = undefined), (ready = 0));
		}, () => (failed = true));
		return () => (eye.disconnect(), close());
	});
	$effect(() => {
		const next = mapStyle(theme.light);
		untrack(() => map)?.setStyle(next);
	});
	$effect(() => void map?.setZoom(zoom));

	/** Fertig geladene Bilder je Zeitpunkt */
	const pictures = new SvelteMap<number, { url: string; at: number; ahead: boolean }>();
	const drop = (time: number) => (URL.revokeObjectURL(pictures.get(time)!.url), pictures.delete(time));
	$effect(() => () => untrack(() => [...pictures.keys()].forEach(drop)));
	const got = (s: Shot | undefined) => Boolean(s && (s.tiles || pictures.has(s.time)));
	/** Vorhersagen veralten, und aus einer Vorhersage wird keine Messung. Das alte Bild bleibt, bis das neue da ist. */
	const fresh = (s: Shot) => {
		const p = pictures.get(s.time);
		return Boolean(p && p.ahead === s.ahead && (!s.ahead || Date.now() - p.at < 14 * MINUTE));
	};
	function take(next: Shot[]) {
		silent = !next.length;
		if (!next.length) return;
		const same = next.map((s) => s.time).join() === shots.map((s) => s.time).join();
		// Wer gerade eine andere Zeit ansieht, bleibt dort
		if (!same) index = !shot || index === latest(shots) ? latest(next) : nearest(next, shot.time);
		shots = next;
		tidy();
	}
	const tidy = () => {
		const keep = new Set([...german, ...shots].map((s) => s.time));
		for (const time of [...pictures.keys()]) if (!keep.has(time)) drop(time);
	};

	// Alle fünf Minuten neue Bilder
	$effect(() => {
		const from = source;
		const minutes = ahead;
		if (!seen) return;
		let stopped = false;
		let late = 0;
		const rain = async () => rainviewerShots(await (await fetch('https://api.rainviewer.com/public/weather-maps.json', { signal: AbortSignal.timeout(15_000) })).json());
		const load = async () => {
			if (document.visibilityState !== 'visible') return;
			try {
				if (from === 'rainviewer') {
					const next = await rain();
					return void (stopped || take(next));
				}
				const next = dwdShots(Date.now(), minutes);
				german = next;
				if (untrack(() => !shots.length)) take(next);
				// Der Wetterdienst lässt sich manchmal Zeit. So lange zeigt RainViewer, was gerade ist.
				late = window.setTimeout(async () => {
					const now = shots[latest(shots)];
					if (config.source === 'dwd' || (now?.image && got(now) && Date.now() - now.time < 30 * MINUTE)) return;
					const other = await rain().catch(() => []);
					if (!stopped && other.length && !untrack(() => got(next[latest(next)]))) take(other);
				}, 2500);
			} catch {
				if (!stopped) silent = !untrack(() => shots).length;
			}
		};
		untrack(() => void load());
		const timer = setInterval(load, 300_000);
		return () => ((stopped = true), clearInterval(timer), clearTimeout(late), (german = []));
	});

	/** Bilder des Wetterdienstes der Reihe nach holen, höchstens zwei zugleich */
	let german = $state.raw<Shot[]>([]);
	let loading = $state.raw<number[]>([]);
	let tried = $state.raw<number[]>([]);
	const onGerman = $derived(shots === german);
	const missing = $derived(german.filter((s) => !pictures.has(s.time) && !tried.includes(s.time)));
	// Zum Wetterdienst, sobald sein jüngstes Bild da ist. Ein laufender Film wechselt erst, wenn auch die Vorhersage
	// geladen ist, sonst spränge er nur zwischen zwei Bildern hin und her. Die Stunde davor kommt nach.
	$effect(() => {
		if (onGerman || !german.length || !pictures.has(german[latest(german)].time)) return;
		const now = german[latest(german)].time;
		const needed = missing.filter((s) => s.time > now || !german.at(-1)!.ahead);
		if (shots[0]?.tiles && (playing ? needed.length : index !== latest(shots))) return;
		untrack(() => take(german));
	});
	$effect(() => {
		if (!seen || !german.length || loading.length > 1) return;
		const next = nextToLoad(german, onGerman ? index : latest(german), (s) => fresh(s) || loading.includes(s.time) || tried.includes(s.time), playing);
		if (!next) return;
		untrack(() => void fetchPicture(next));
	});
	async function fetchPicture(s: Shot) {
		loading = [...loading, s.time];
		try {
			const blob = await (await fetch(s.image!, { signal: AbortSignal.timeout(45_000) })).blob();
			if (!blob.type.startsWith('image/')) throw new Error('kein Bild');
			if (closed) return;
			const old = pictures.get(s.time);
			pictures.set(s.time, { url: URL.createObjectURL(blob), at: Date.now(), ahead: s.ahead });
			if (old) URL.revokeObjectURL(old.url);
		} catch {
			// Beim nächsten Auffrischen noch einmal
			tried = [...tried, s.time];
			window.setTimeout(() => (tried = tried.filter((x) => x !== s.time)), 240_000);
		} finally {
			loading = loading.filter((x) => x !== s.time);
		}
	}
	let closed = false;
	$effect(() => () => void (closed = true));

	/** Je Zeitpunkt eine Ebene, sobald sie gebraucht wird: beim Abspielen alle, sonst nur das eine Bild. */
	const wanted = $derived((playing ? shots : shot ? [shot] : []).filter(got));
	const from = $derived<Source>(shot?.tiles ? 'rainviewer' : 'dwd');
	/** Bis das neue Bild da ist, bleibt das letzte stehen */
	let visible = $state<number>();
	$effect(() => {
		if (got(shot)) visible = shot.time;
	});
	const hint = $derived(!playing || !missing.length ? '' : shot?.tiles && german.at(-1)!.ahead ? t('Vorhersage lädt …') : t('{n} von {m} geladen', { n: german.length - missing.length, m: german.length }));
	const layerOf = (s: Shot) => (s.tiles ? `rainv${s.time}` : `raind${s.time}-${pictures.get(s.time)?.at}`);
	$effect(() => {
		const view = map;
		if (!view || !ready) return;
		const names = new Set(shots.filter(got).map(layerOf));
		for (const layer of view.getStyle().layers) if (layer.id.startsWith('rain') && !names.has(layer.id)) (view.removeLayer(layer.id), view.removeSource(layer.id));
		for (const s of wanted) {
			const id = layerOf(s);
			if (view.getLayer(id)) continue;
			if (s.tiles) view.addSource(id, { type: 'raster', tiles: [s.tiles], tileSize: 256, maxzoom: SOURCES.rainviewer.maxzoom });
			else view.addSource(id, { type: 'image', url: pictures.get(s.time)!.url, coordinates: CORNERS });
			view.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': 0, 'raster-opacity-transition': { duration: 0 }, 'raster-fade-duration': 0 } });
		}
		for (const s of shots) if (view.getLayer(layerOf(s))) view.setPaintProperty(layerOf(s), 'raster-opacity', s.time === visible ? alpha : 0);
	});
	$effect(() => {
		if (!playing || !seen || shots.length < 2) return;
		const last = shots.findLastIndex(got);
		// Am Ende kurz stehen bleiben, damit man es sieht. Was noch lädt, wird übersprungen.
		const timer = setTimeout(() => {
			for (let i = 1; i <= shots.length; i++) if (got(shots[(index + i) % shots.length])) return void (index = (index + i) % shots.length);
		}, index >= last ? 1800 : 650);
		return () => clearTimeout(timer);
	});
	const when = $derived.by(() => {
		if (!shot) return '';
		const minutes = Math.round((shot.time - app.now.getTime()) / 60_000);
		return minutes > 2 ? t('in {n} min', { n: minutes }) : minutes < -9 ? t('vor {n} min', { n: -minutes }) : t('Jetzt');
	});
</script>

<div class="glass box" style:min-height="{Number(config.height) || 320}px">
	<div class="map" bind:this={host}></div>
	{#if !at || failed}<div class="empty none"><Icon name="mdi:weather-pouring" />{failed ? t('Die Landkarte lässt sich nicht laden') : t('Kein Standort bekannt')}</div>{/if}
	{#if config.title}<b class="title">{config.title}</b>{/if}
	{#if shot}<a class={['from', { under: config.title }]} href={SOURCES[from].url} target="_blank" rel="noreferrer">{SOURCES[from].name}{hint && ` · ${hint}`}</a>{/if}
	{#if silent}<div class="bar">{t('Das Radar antwortet gerade nicht')}</div>
	{:else if shot}
		<div class="bar">
			<button class="round s" aria-label={playing ? t('Anhalten') : t('Abspielen')} onclick={() => (playing = !playing)}><Icon name={playing ? 'mdi:pause' : 'mdi:play'} /></button>
			<input type="range" min="0" max={shots.length - 1} value={index} aria-label={t('Zeitpunkt')} aria-valuetext={clock(shot.time)} style="--now: {((latest(shots) + 0.5) / shots.length) * 100}%" oninput={(e) => ((playing = false), (index = Number(e.currentTarget.value)))} />
			<span><b>{clock(shot.time)}</b><small class={{ ahead: shot.ahead }}>{!got(shot) ? t('Lädt …') : shot.ahead ? t('Vorhersage') : when}</small></span>
		</div>
	{/if}
</div>

<style>
	.box {
		position: relative;
		flex: 1;
		overflow: hidden;
		isolation: isolate;
	}
	.map {
		position: absolute;
		inset: 0;
		background: var(--box);
		color: #222;
	}
	.none {
		position: absolute;
		inset: 0;
	}
	.title {
		position: absolute;
		top: 12px;
		left: 12px;
		padding: 5px 12px;
		border-radius: 20px;
		background: var(--sheet);
	}
	.bar {
		position: absolute;
		left: 10px;
		right: 10px;
		bottom: 10px;
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 7px 13px 7px 7px;
		border-radius: 24px;
		background: var(--sheet);
		font-size: 13px;
	}
	.bar input {
		flex: 1;
		width: 0;
		min-width: 0;
		height: 6px;
		border-radius: 3px;
		background: linear-gradient(90deg, var(--accent) var(--now), var(--warn) var(--now));
	}
	.bar span {
		min-width: 74px;
		text-align: right;
	}
	.bar span > * {
		display: block;
		line-height: 1.25;
	}
	.ahead {
		color: var(--warn);
	}
	.from {
		position: absolute;
		left: 12px;
		top: 12px;
		padding: 2px 9px;
		border-radius: 12px;
		background: var(--sheet);
		color: var(--dim);
		font-size: 11px;
	}
	.under {
		top: 48px;
	}
	.box :global(.maplibregl-ctrl-bottom-right) {
		bottom: 56px;
	}
	.box :global(.hv-here) {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		border: 3px solid #fff;
		background: #2f7bf0;
		box-shadow: 0 1px 5px #0007;
	}
	:global([data-fit]) .box {
		min-height: 60px !important;
	}
</style>
