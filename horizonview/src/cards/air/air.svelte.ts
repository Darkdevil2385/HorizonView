import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { house } from '$lib/house.svelte';
import type { Config } from '$lib/types';
import { first } from '../find';
import { outdoorOf, rate, roomsOf, type Air, type Home } from './logic';

export const airHome = (): Home => ({ all: house.all, entry: (id) => ha.registry.get(id), areas: ha.areas, deviceName: (id) => ha.devices.get(id)?.name_by_user || ha.devices.get(id)?.name || undefined });
/** In einem `$derived` benutzen. Räume ändern sich selten, die Werte kommen direkt von den Fühlern. */
export const outdoorNow = (c: Config) => outdoorOf(c, (id) => ha.get(id), app.dash?.weather || first('weather'));
export const airNow = (c: Config): Air[] => {
	const outdoor = outdoorNow(c);
	return roomsOf(c, airHome()).map((room) => rate(room, (id) => ha.get(id), outdoor, c));
};
