import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isOn, startOfDay } from '$lib/ha/format';
import type { Config } from '$lib/types';

export interface Entry {
	when: number;
	entity_id?: string;
	name?: string;
	state?: string;
	message?: string;
	context_user_id?: string;
	context_entity_id?: string;
	context_entity_id_name?: string;
	context_name?: string;
	context_domain?: string;
}

/** An, offen, entriegelt oder scharf */
export const wentOn = (state: string) => isOn({ state } as HassEntity) || state.startsWith('armed');

/** Neueste zuerst. `onlyOn`: nur wenn etwas an- oder aufging, `view: 'last'`: je Gerät nur das Letzte. */
export function entriesOf(raw: Entry[], config: Config): Entry[] {
	const on = (x: Entry) => x.state === undefined || wentOn(x.state);
	const list = raw.filter((x) => x.state !== 'unavailable' && x.state !== 'unknown' && (!config.onlyOn || on(x))).sort((a, b) => b.when - a.when);
	const seen = new Set<string>();
	const kept = config.view === 'last' ? list.filter((x) => !seen.has(x.entity_id ?? '') && seen.add(x.entity_id ?? '')) : list;
	return kept.slice(0, Number(config.limit) || 60);
}

/** Wer oder was es war: eine Automation, ein Skript oder die Person, die gedrückt hat */
export function causeOf(x: Entry, people: HassEntity[]): string | undefined {
	const by = x.context_entity_id;
	if (by && by !== x.entity_id && ['automation', 'script', 'scene'].includes(domainOf(by))) return x.context_entity_id_name || by;
	if (['automation', 'script'].includes(x.context_domain ?? '') && x.context_name) return x.context_name;
	const who = x.context_user_id && people.find((p) => p.attributes.user_id === x.context_user_id);
	return who ? String(who.attributes.friendly_name ?? '') || undefined : undefined;
}

/** Nach Tagen getrennt, für die Überschriften im Zeitstrahl */
export function byDay(list: Entry[]): { day: Date; entries: Entry[] }[] {
	const days: { day: Date; entries: Entry[] }[] = [];
	for (const x of list) {
		const day = startOfDay(x.when * 1000);
		if (days.at(-1)?.day.getTime() === day.getTime()) days.at(-1)!.entries.push(x);
		else days.push({ day, entries: [x] });
	}
	return days;
}
