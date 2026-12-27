import { ha } from '$lib/ha/ha.svelte';
import { guarded } from '$lib/safe';
import { shutters } from '$lib/shutters.svelte';
import type { Config } from '$lib/types';
import { planSensor } from './plans';

/** Rollos der Karte, die nach Uhrzeit fahren dürfen. Tore gehören nicht dazu. */
export const timed = (config: Config) => ((config.covers ?? []) as Config[]).filter((c) => c.entity && !guarded(ha.get(c.entity), c.entity));
/** Zeiten aus der Integration „Horizon Shutters“, solange für diese Rollos keine eigenen angelegt sind */
export const external = (config: Config) => ha.get(planSensor(config))?.attributes.cover_schedules !== undefined && !timed(config).some((c) => shutters.of(c.entity));
