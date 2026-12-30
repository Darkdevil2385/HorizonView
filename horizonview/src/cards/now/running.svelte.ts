import { app } from '$lib/app.svelte';
import { ha } from '$lib/ha/ha.svelte';
import { house } from '$lib/house.svelte';
import { leftOf } from '$lib/shared/shared';
import { shared } from '$lib/shared/shared.svelte';
import type { Config } from '$lib/types';
import { allCards } from '$lib/layout/tree';
import { findRunning, type Running } from './logic';

/** Was für diese Karte gerade läuft. Rahmen und Inhalt fragen beide danach, gerechnet wird je Momentaufnahme einmal. */
const known = new WeakMap<object, { all: unknown; key: string; list: Running[] }>();
export function runningFor(config: Config): Running[] {
	const all = house.all;
	const key = `${JSON.stringify(config)}${app.now.getTime()}${app.language}${shared.timers.map((x) => x.id + x.end).join()}`;
	const last = known.get(config);
	if (last?.all === all && last.key === key) return last.list;
	const cards = app.dash?.views.flatMap(allCards) ?? [];
	const names = new Map(cards.filter((c) => c.config.name).flatMap((c) => [c.config.entity, c.config.state].filter((id): id is string => typeof id === 'string' && id !== '').map((id) => [id, String(c.config.name)] as [string, string])));
	const list = findRunning({ all, entry: (id) => ha.registry.get(id), now: Date.now(), cars: cards.filter((c) => c.type === 'vehicle').map((c) => c.config), names, timers: shared.timers.filter((x) => !((config.hide ?? []) as string[]).includes(x.id.split('|')[0])).map((x) => ({ id: x.id, name: x.name, icon: x.icon, total: x.total, paused: x.end === undefined, left: leftOf(x, app.now.getTime()) })) }, config);
	known.set(config, { all, key, list });
	return list;
}
