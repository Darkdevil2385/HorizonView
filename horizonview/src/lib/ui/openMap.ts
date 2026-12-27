import type { Map as MapView } from 'maplibre-gl';
import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';

/** Mit eigenem Schlüssel von MapTiler, sonst die freie Karte von OpenFreeMap */
const MAPTILER = 'https://api.maptiler.com/';
export const mapStyle = (light: boolean) => (app.boot?.keys?.maptiler ? `${MAPTILER}maps/streets-v2${light ? '' : '-dark'}/style.json` : `https://tiles.openfreemap.org/styles/${light ? 'positron' : 'fiord'}`);

type Library = typeof import('maplibre-gl');
/** Landkarte in `el` öffnen. Sie lädt erst jetzt, weil sie groß ist. Rückgabe räumt alles wieder auf. */
export function openMap(el: HTMLElement, at: { center: { lng: number; lat: number }; zoom: number; light: boolean }, ready: (lib: Library, view: MapView) => (() => void) | void, failed: () => void): () => void {
	let view: MapView | undefined;
	let stopped = false;
	let renew = 0;
	let done: (() => void) | void;
	const size = new ResizeObserver(() => view?.resize());
	(async () => {
		const [lib, worker] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'), import('maplibre-gl/dist/maplibre-gl.css')]);
		// Die Kacheln von MapTiler laufen über den eigenen Server und der verlangt die Anmeldung
		let headers = app.boot?.keys?.maptiler ? await ha.headers() : undefined;
		if (stopped) return;
		if (headers) renew = window.setInterval(() => void ha.headers().then((h) => (headers = h)), 300_000);
		lib.setWorkerUrl(new URL(worker.default, document.baseURI).href);
		view = new lib.Map({ container: el, style: mapStyle(at.light), center: at.center, zoom: at.zoom, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, cooperativeGestures: false, transformRequest: (url) => (url.startsWith(MAPTILER) ? { url: new URL(`hv/maptiler/${url.slice(MAPTILER.length)}`, document.baseURI).href, headers } : { url }) });
		// Seite scrollen geht vor: auf der Karte zoomt nur die Geste mit zwei Fingern
		view.scrollZoom.disable();
		view.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
		size.observe(el);
		// Auf schmalen Karten verdeckt der Quellenhinweis sonst alles, das „i“ öffnet ihn
		if (el.clientWidth < 480) view.once('load', () => el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
		done = ready(lib, view);
	})().catch((e) => {
		console.warn('Landkarte:', e?.message ?? e);
		if (!stopped) failed();
	});
	return () => {
		stopped = true;
		clearInterval(renew);
		size.disconnect();
		done?.();
		view?.remove();
	};
}
