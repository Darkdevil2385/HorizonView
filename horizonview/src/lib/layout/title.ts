import { ha } from '$lib/ha/ha.svelte';
import { nameOf } from '$lib/ha/format';
import type { Card } from '$lib/types';
import { entitiesIn, inside } from './tree';

/** Woran man die Karte erkennt: Überschrift, Name oder das erste Gerät */
export function titleOf(c: Card): string {
	if (c.type === 'stack') return inside(c).map(titleOf).filter(Boolean).slice(0, 2).join(', ');
	const first = c.config.title || c.config.name || c.config.buttons?.[0]?.name;
	if (first) return String(first);
	const [id] = entitiesIn(c.config);
	return id ? nameOf(ha.get(id), id) : '';
}
