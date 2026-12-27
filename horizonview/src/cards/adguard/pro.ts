import type { HassEntity } from 'home-assistant-js-websocket';

export interface Service {
	id: string;
	name: string;
	category?: string;
}
export interface Pro {
	/** Sensoren der Integration „AdGuard Pro“, erkannt an ihren Attributen, nicht am übersetzten Namen */
	blocked?: HassEntity;
	services?: HassEntity;
	rules?: HassEntity;
	top?: HassEntity;
	lists: HassEntity[];
}

export function findPro(entities: (HassEntity | undefined)[]): Pro {
	const ours = entities.filter((e): e is HassEntity => Boolean(e && e.entity_id.includes('adguard')));
	const by = (key: string) => ours.find((e) => e.attributes[key] !== undefined);
	return { blocked: by('blocked_ids'), services: by('services'), rules: ours.find((e) => typeof e.attributes.rules === 'string'), top: by('top_blocked_domains'), lists: ours.filter((e) => e.attributes.rules_count !== undefined).sort((a, b) => listName(a).localeCompare(listName(b))) };
}

export const listName = (e: HassEntity) => String(e.attributes.friendly_name ?? e.entity_id).replace(/^adguard home pro\s*/i, '');

export function byCategory(services: Service[], other: string): [string, Service[]][] {
	const groups = new Map<string, Service[]>();
	for (const s of services) groups.set(s.category || other, [...(groups.get(s.category || other) ?? []), s]);
	return [...groups].map(([name, list]): [string, Service[]] => [name, list.sort((a, b) => a.name.localeCompare(b.name))]).sort((a, b) => Number(a[0] === other) - Number(b[0] === other) || a[0].localeCompare(b[0]));
}

/** `[{ 'x.de': 12 }]` oder `{ 'x.de': 12 }` */
export function topList(raw: unknown, limit = 15): [string, number][] {
	const pairs = Array.isArray(raw) ? raw.flatMap((x) => (x && typeof x === 'object' ? Object.entries(x) : [])) : raw && typeof raw === 'object' ? Object.entries(raw) : [];
	return pairs.map(([name, n]): [string, number] => [name, Number(n) || 0]).sort((a, b) => b[1] - a[1]).slice(0, limit);
}
