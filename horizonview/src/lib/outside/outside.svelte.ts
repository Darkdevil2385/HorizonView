import { untrack } from 'svelte';
import { app, server } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import type { Outside } from './outside';

const EVERY = 10 * 60_000;

/** Erfundene Werte für die Vorschau und für Vorlagen, solange nichts geladen ist */
export const sample = (now: number): Outside => ({
	air: { aqi: 33, pm25: 11.6, pm10: 18, ozone: 62, no2: 18.6 },
	pollen: { alder: [0, 0, 0], birch: [84, 120, 30], grass: [23, 31, 58], mugwort: [2, 3, 0], ragweed: [0, 0, 0] },
	uv: [6.4, 5.8, 3.1],
	warnings: [{ event: 'Sturmböen', level: 2, text: 'Es treten Sturmböen mit Geschwindigkeiten zwischen 60 km/h und 75 km/h aus westlicher Richtung auf.', advice: 'Achte auf herabfallende Äste und sichere lose Gegenstände.', from: now - 3_600_000, to: now + 5 * 3_600_000 }],
	germany: true
});

/** Pollen, Luft, UV und Warnungen. Geholt wird nur, solange eine Karte oder ein Hinweis sie braucht. */
class OutsideStore {
	data = $state.raw<Outside>();
	failed = $state(false);
	/** Abschaltbar für das ganze Haus */
	allowed = $derived(app.settings.outside !== false);
	private users = 0;
	private timer = 0;
	private at = 0;

	/** In einem `$effect` benutzen */
	watch = () => {
		if (!this.allowed) return void (this.data = undefined);
		if (!this.users++) {
			untrack(() => void this.load());
			this.timer = window.setInterval(this.seen, 60_000);
			document.addEventListener('visibilitychange', this.seen);
		}
		return () => {
			if (--this.users) return;
			clearInterval(this.timer);
			document.removeEventListener('visibilitychange', this.seen);
		};
	};
	private seen = () => document.visibilityState === 'visible' && void this.load();
	private load = async () => {
		if (ha.demo) return void (this.data ??= sample(Date.now()));
		// Nach einer Störung schon nach zwei Minuten wieder
		if (Date.now() - this.at < (this.failed ? 2 * 60_000 : EVERY)) return;
		this.at = Date.now();
		const next = await server.outside().catch(() => undefined);
		this.failed = !next;
		if (!this.allowed) return;
		if (next && JSON.stringify(next) !== JSON.stringify(this.data)) this.data = next.off ? undefined : next;
	};
}
export const outside = new OutsideStore();
