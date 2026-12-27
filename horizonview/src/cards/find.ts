import { ha } from '$lib/ha/ha.svelte';
import { domainOf } from '$lib/ha/format';

/** Vorhandene Entitäten für Startwerte. Nur beim Anlegen einer Karte benutzen. */
export const find = (domain: string, test?: RegExp) =>
	ha.ids().filter((id) => domainOf(id) === domain && (!test || test.test(id)));
export const first = (domain: string, test?: RegExp) => find(domain, test)[0];
/** `sensor.waschmaschine_status` → alle Entitäten, die mit `waschmaschine` anfangen */
export const siblings = (stem: string) => ha.ids().filter((id) => id.split('.')[1].startsWith(stem));
