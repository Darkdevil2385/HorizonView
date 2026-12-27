import type { Place } from './astro';
/** Standort aus der Zone „Zuhause“. 0/0 heißt: nie eingestellt. */
export function placeOf(a: Record<string, any> | undefined): Place | undefined {
	const [lat, lon] = [Number(a?.latitude ?? NaN), Number(a?.longitude ?? NaN)];
	return Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) ? { lat, lon } : undefined;
}
