import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { outside } from '$lib/outside/outside.svelte';
import type { Config } from '$lib/types';
import { watchForecast, type Forecast } from './forecast.svelte';
import { needsOutside } from './parts';
import { phaseOf } from './sky';

/** Alles, was eine frei gestaltete Wetterkarte zeigen kann. Beim Aufbau einer Komponente anlegen. */
export class Weather {
	private config: () => Config;
	daily = $state.raw<Forecast[]>([]);
	hourly = $state.raw<Forecast[]>([]);
	entity = $derived.by(() => ha.get(this.config().entity));
	a = $derived((this.entity?.attributes ?? {}) as Record<string, any>);
	sun = $derived(ha.get('sun.sun'));
	phase = $derived(phaseOf(this.sun, app.now, this.entity?.state));
	night = $derived(this.sun ? this.sun.state === 'below_horizon' : this.phase === 'night');

	out = $derived(outside.data);

	/** `hours`: wird die Vorhersage nach Stunden gebraucht? */
	constructor(config: () => Config, hours: () => boolean) {
		this.config = config;
		const id = $derived(config().entity as string | undefined);
		const wanted = $derived(hours());
		const far = $derived(needsOutside(config()));
		$effect(() => (far ? outside.watch() : undefined));
		$effect(() => (id ? watchForecast(id, 'daily', (next) => (this.daily = next)) : undefined));
		$effect(() => (id && wanted ? watchForecast(id, 'hourly', (next) => (this.hourly = next)) : undefined));
	}
}
