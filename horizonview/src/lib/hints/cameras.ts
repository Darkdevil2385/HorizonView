import type { HassEntity } from 'home-assistant-js-websocket';
import { companions, sightOf, SIGHTS, type Sight } from '$cards/cameras/logic';
import { domainOf, isGone, nameOf } from '$lib/ha/format';
import type { DeviceEntry, EntityEntry } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';

/** Eine Kamera und die Sensoren, die etwas erkennen */
export interface Watched {
	camera: string;
	name: string;
	parts: [key: Sight, sensor: string][];
}
/** Was ein Sensor zuletzt gemeldet hat, Zeiten in Millisekunden */
export interface Sighted {
	kind: Sight;
	start: number;
	last: number;
	on: boolean;
}
export interface Sighting extends Sighted {
	camera: string;
	name: string;
}
/** Geht der Melder so schnell wieder an, ist es noch dieselbe Person */
const SAME = 60_000;
export const SEES: Sight[] = ['bell', 'person', 'package'];

/** Alle Kameras mit Erkennung. Aus den Kamera-Karten gelten Name und selbst gewählte Sensoren. Je Gerät zählt eine, viele melden dasselbe Bild in mehreren Auflösungen. */
export function watchedCameras(cards: Config[], ids: string[], get: (id: string) => HassEntity | undefined, registry: Map<string, EntityEntry>, devices: Map<string, DeviceEntry>, only: string[] = []): Watched[] {
	const device = (id: string) => registry.get(id)?.device_id ?? id;
	const wanted = new Set(only.map(device));
	const seen = new Set<string>();
	const out: Watched[] = [];
	const own = cards.flatMap((c) => (c.cameras ?? []) as Config[]).filter((c) => c.entity);
	for (const c of [...own, ...ids.map((entity): Config => ({ entity }))]) {
		const key = device(c.entity);
		if (seen.has(key) || (wanted.size && !wanted.has(key))) continue;
		seen.add(key);
		const found: Config = { ...companions(c.entity, registry), ...Object.fromEntries(Object.entries(c).filter(([, v]) => v)) };
		const parts = SIGHTS.flatMap(([k]): Watched['parts'] => (found[k] ? [[k, found[k]]] : []));
		const d = devices.get(registry.get(c.entity)?.device_id ?? '');
		if (parts.length) out.push({ camera: c.entity, name: c.name || d?.name_by_user || d?.name || nameOf(get(c.entity), c.entity), parts });
	}
	return out;
}

/** Nächster Stand nach einer Meldung des Sensors */
export function step(before: Sighted | undefined, on: boolean, time: number, kind: Sight): Sighted | undefined {
	if (!on) return before?.on ? { ...before, on: false, last: Math.max(before.last, time) } : before;
	if (before && (before.on || time - before.last < SAME)) return { ...before, kind, on: true, last: time };
	return { kind, start: time, last: time, on: true };
}
/** Klingel und Ereignisse melden nur einen Zeitpunkt, Sensoren an und aus */
export function take(before: Sighted | undefined, key: Sight, e: HassEntity): Sighted | undefined {
	if (domainOf(e.entity_id) === 'binary_sensor') return step(before, e.state === 'on', Date.parse(e.last_changed), key);
	const time = isGone(e) ? NaN : Date.parse(e.state);
	if (!time || time <= (before?.last ?? 0)) return before;
	const next = step(before, true, time, sightOf(key, e));
	return next && { ...next, on: false };
}
