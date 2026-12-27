import { innerHeight, innerWidth } from 'svelte/reactivity/window';
import { app } from './app.svelte';
import { zoomFor } from './layout/zoom';

/** Kennung dieses Geräts, nur um seinen Bildschirm wiederzuerkennen */
export const deviceId = (() => {
	const KEY = 'horizonview-device';
	let id = localStorage.getItem(KEY) ?? '';
	if (!/^[a-z0-9]{12}$/.test(id)) {
		id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => (n % 36).toString(36)).join('');
		localStorage.setItem(KEY, id);
	}
	return id;
})();

/** Dieser Bildschirm und wie stark das Dashboard darauf gezoomt ist */
class Screen {
	width = $derived(innerWidth.current ?? 0);
	height = $derived(innerHeight.current ?? 0);
	zoom = $derived(zoomFor(app.dash?.look, this.width, this.height));
}
export const screen = new Screen();
