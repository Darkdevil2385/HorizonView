import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { house } from '$lib/house.svelte';
import { allCards } from '$lib/layout/tree';
import { findRunning } from '$cards/now/logic';
import { dress, situationOf, type Situation } from './live';
import type { Fx } from './types';

/** Lage im Haus für diese Lichtpunkte. Solar und Auto kommen aus den Karten des Dashboards. */
export function liveNow(fx: Fx): Situation | undefined {
	const cards = app.dash?.views.flatMap(allCards) ?? [];
	const energy = cards.find((c) => c.type === 'energy')?.config;
	const solar = ha.watts(fx.live?.solar || energy?.solar);
	const cars = cards.filter((c) => c.type === 'vehicle').map((c) => c.config);
	const charging = findRunning({ all: house.all, entry: (id) => ha.registry.get(id), now: app.now.getTime(), cars }, { only: ['charging'] }).length > 0;
	return situationOf({ all: house.all, now: app.now, weather: ha.get(app.dash?.weather)?.state, solar, out: fx.live?.solar ? undefined : ha.watts(energy?.gridOut), charging }, fx.live);
}
export const resolved = (fx: Fx | undefined): Fx => (fx?.show === 'live' ? dress(fx, fx.live, liveNow(fx)) : (fx ?? {}));
