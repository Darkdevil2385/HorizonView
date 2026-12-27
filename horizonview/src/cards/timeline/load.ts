import { ha } from '$lib/ha/ha.svelte';
import type { Mark } from './bars';

/** Zustände der Geräte aus dem Verlauf von Home Assistant, auch Texte. `loadHistory` kennt nur Zahlen. */
export async function loadStates(ids: string[], from: number): Promise<Record<string, Mark[]>> {
	const raw = await ha.send<Record<string, { s: string; lu: number; lc?: number }[]>>({
		type: 'history/history_during_period',
		start_time: new Date(from).toISOString(),
		end_time: new Date().toISOString(),
		entity_ids: ids,
		minimal_response: true,
		no_attributes: true,
		significant_changes_only: false
	});
	return Object.fromEntries(ids.map((id) => [id, (raw[id] ?? []).map((p) => ({ time: (p.lc ?? p.lu) * 1000, state: p.s }))]));
}
