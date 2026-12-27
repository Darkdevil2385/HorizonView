import { nameOfDevice } from '$cards/device';
import { nameOf } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';

/** „Mäher Schnitthöhe“ → „Schnitthöhe“ */
export function shortName(id: string): string {
	const name = nameOf(ha.get(id), id);
	const device = nameOfDevice(ha.devices.get(ha.registry.get(id)?.device_id ?? ''));
	return (device && name.startsWith(`${device} `) ? name.slice(device.length + 1) : name).replace(/^./, (c) => c.toUpperCase());
}
/** Kurz nur, solange alles vom selben Gerät stammt. Sonst wüsste niemand, welcher „Prozessor“ gemeint ist. */
export function namesFor(ids: string[]): (id: string) => string {
	const devices = new Set(ids.map((id) => ha.registry.get(id)?.device_id));
	return devices.size === 1 && !devices.has(undefined) && !devices.has(null) ? shortName : (id) => nameOf(ha.get(id), id);
}
