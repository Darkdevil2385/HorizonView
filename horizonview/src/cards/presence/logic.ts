import type { HassEntity } from 'home-assistant-js-websocket';
import type { EntityEntry } from '$lib/ha/ha.svelte';

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Luftlinie zur Zone in Kilometern. 0 innerhalb der Zone, undefined ohne Position. */
export function distanceKm(zone: HassEntity | undefined, who: HassEntity | undefined): number | undefined {
	const [lat1, lon1, lat2, lon2] = [zone?.attributes.latitude, zone?.attributes.longitude, who?.attributes.latitude, who?.attributes.longitude];
	if ([lat1, lon1, lat2, lon2].some((v) => typeof v !== 'number')) return undefined;
	const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
	const km = 6371 * 2 * Math.asin(Math.sqrt(h));
	return km * 1000 <= (Number(zone?.attributes.radius) || 0) ? 0 : km;
}

/** Akkustand des Handys: am selben Gerät wie der Tracker, der gerade zählt */
export function batteryOf(who: HassEntity | undefined, registry: Map<string, EntityEntry>, get: (id: string) => HassEntity | undefined): string | undefined {
	if (!who) return undefined;
	const trackers = [who.attributes.source, ...(Array.isArray(who.attributes.device_trackers) ? who.attributes.device_trackers : []), who.entity_id];
	for (const id of trackers) {
		const device = registry.get(id)?.device_id;
		if (!device) continue;
		for (const e of registry.values()) if (e.device_id === device && e.entity_id.startsWith('sensor.') && get(e.entity_id)?.attributes.device_class === 'battery') return e.entity_id;
	}
}

export const atHome = (zone: HassEntity | undefined, who: HassEntity | undefined) =>
	who?.state === 'home' || distanceKm(zone, who) === 0;

/** Fahrzeit nach Hause: Routensensor (Waze, HERE …) vor Schätzung aus der Entfernung */
export function travelMinutes(route: HassEntity | undefined, km: number | undefined, speed = 50): number | undefined {
	const value = Number.parseFloat(route?.state ?? '');
	if (Number.isFinite(value) && value >= 0) return /^h/.test(route?.attributes.unit_of_measurement ?? '') ? value * 60 : value;
	return km ? Math.max(1, Math.round((km / speed) * 60)) : undefined;
}
