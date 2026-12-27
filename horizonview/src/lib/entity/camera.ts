import { ha } from '$lib/ha/ha.svelte';

/** Standbild einer Kamera. Ohne Zugriffsschlüssel keine Adresse: HA zählt sonst falsche Anmeldungen. */
export function snapshot(id: string | undefined, tick: number): string | undefined {
	const e = ha.get(id);
	if (ha.demo && e?.attributes.picture) return e.attributes.picture;
	const token = e?.attributes.access_token;
	if (!token || e?.state === 'unavailable') return undefined;
	return ha.url(`/api/camera_proxy/${id}?token=${encodeURIComponent(token)}&t=${tick}`);
}
