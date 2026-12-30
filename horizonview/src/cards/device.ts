import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf } from '$lib/ha/format';
import { ha, type DeviceEntry, type EntityEntry } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';

/**
 * Geräte erkennen, ohne ihren Namen zu kennen. Jede Integration vergibt feste englische Schlüssel (`translation_key`)
 * und Kennungen (`unique_id`). Die bleiben gleich, egal wie jemand sein Gerät nennt oder welche Sprache eingestellt ist.
 */
export interface Home {
	ids: string[];
	entry: (id: string) => EntityEntry | undefined;
	state: (id: string) => HassEntity | undefined;
	device: (id: string) => DeviceEntry | undefined;
}
/** Das eigene Zuhause. Nur beim Anlegen und Auswählen benutzen, sonst zeichnet die Karte bei jeder Änderung neu. */
export const here = (): Home => ({ ids: ha.ids(), entry: (id) => ha.registry.get(id), state: (id) => ha.get(id), device: (id) => ha.devices.get(id) });

/** Wofür eine Karte eine Entität braucht und woran man sie erkennt */
export interface Role {
	in: string[];
	/** Das Beste zuerst. Trifft Schlüssel, Kennung oder Name in Kleinschreibung mit Unterstrichen. */
	is?: RegExp[];
	not?: RegExp;
	unit?: RegExp;
	/** Passt kein Name, genügt die Art des Sensors … */
	class?: string[];
	/** … oder dass es am Gerät nur diese eine Art gibt */
	any?: string[];
	/** Alle passenden statt der besten */
	many?: boolean;
}
export type Roles = Record<string, Role>;

export const plainKey = (s: string) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('ß', 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
/** Alle Bezeichnungen einer Entität, die verlässlichste zuerst */
export function namesOf(id: string, home: Home): string[] {
	const e = home.entry(id);
	return [e?.translation_key, e?.unique_id, id.slice(id.indexOf('.') + 1), e?.original_name].filter((x): x is string => Boolean(x)).map(plainKey);
}

const unitOf = (id: string, home: Home) => String(home.state(id)?.attributes.unit_of_measurement ?? '');
const classOf = (id: string, home: Home) => String(home.state(id)?.attributes.device_class ?? '');

export function findRole(role: Role, ids: string[], home: Home): string[] {
	const fit = ids.filter((id) => role.in.includes(domainOf(id)) && (!role.unit || role.unit.test(unitOf(id, home)))).map((id) => ({ id, names: namesOf(id, home) })).filter((x) => !role.not || !x.names.some((n) => role.not!.test(n)));
	const byName = (role.is ?? []).flatMap((test) =>
		fit
			.map((x) => ({ id: x.id, at: x.names.findIndex((n) => test.test(n)) }))
			.filter((x) => x.at >= 0)
			.sort((a, b) => a.at - b.at)
			.map((x) => x.id)
	);
	const rest = fit.filter((x) => role.class?.includes(classOf(x.id, home)) || role.any?.includes(domainOf(x.id))).map((x) => x.id);
	const all = [...new Set([...byName, ...(role.many || !byName.length ? rest : [])])];
	return role.many ? all : all.slice(0, 1);
}

/** Belegt die Felder einer Karte aus den Entitäten eines Geräts. Nur, was gefunden wurde. */
export function fill(roles: Roles, ids: string[], home: Home): Config {
	return Object.fromEntries(
		Object.entries(roles).flatMap(([key, role]): [string, string | string[]][] => {
			const hits = findRole(role, ids, home);
			return hits.length ? [[key, role.many ? hits : hits[0]]] : [];
		})
	);
}

/** Alle Geräte mit ihren Entitäten. Versteckte und Entitäten ohne Gerät fehlen. */
export function devicesOf(home: Home): Map<string, string[]> {
	const map = new Map<string, string[]>();
	for (const id of home.ids) {
		const e = home.entry(id);
		if (!e?.device_id || e.hidden_by || e.disabled_by) continue;
		const list = map.get(e.device_id);
		if (list) list.push(id);
		else map.set(e.device_id, [id]);
	}
	return map;
}
export const nameOfDevice = (d: DeviceEntry | undefined) => d?.name_by_user || d?.name || '';
/** Worte, an denen man die Art des Geräts erkennt: Name, Modell und Entitäten */
export const wordsOf = (device: string, ids: string[], home: Home): string => {
	const d = home.device(device);
	return [d?.name_by_user, d?.name, d?.model, ...ids.map((id) => id.slice(id.indexOf('.') + 1)), ...ids.map((id) => home.entry(id)?.translation_key)].filter(Boolean).map((s) => plainKey(s!)).join(' ');
};

/** Ein erkanntes Gerät und womit die Karte dafür angelegt wird */
export interface Found {
	device: string;
	name: string;
	config: Config;
}
/** Wie eine Karte ihre Geräte findet. Der Editor bietet damit „Gerät wählen“ an. */
export interface Pick {
	/** Felder, die bei einem anderen Gerät neu belegt werden */
	keys: string[];
	/** Erkannte Geräte */
	find: (home: Home) => Found[];
	/** Was sich aus irgendeinem Gerät machen lässt, auch wenn es nicht erkannt wurde */
	from: (device: string, ids: string[], home: Home) => Config;
}

/** Übernimmt ein anderes Gerät: Die alten Sensoren gehen, eigene Angaben wie Bild oder Überschrift bleiben. */
export function takeDevice(config: Config, found: Config, keys: string[]) {
	for (const key of keys) {
		if (found[key] === undefined) delete config[key];
		else config[key] = found[key];
	}
}

/** Entitäten je Gerät für Karten, die laufend nachsehen. Hängt nur an der Geräteliste, nicht an den Zuständen. */
const index = new WeakMap<Map<string, EntityEntry>, Map<string, EntityEntry[]>>();
export function matesOf(id: string, registry: Map<string, EntityEntry>): EntityEntry[] {
	const own = registry.get(id)?.device_id;
	if (!own) return [];
	let groups = index.get(registry);
	if (!groups) {
		groups = new Map();
		for (const e of registry.values()) if (e.device_id && !e.disabled_by) groups.set(e.device_id, [...(groups.get(e.device_id) ?? []), e]);
		index.set(registry, groups);
	}
	return groups.get(own) ?? [];
}

/** Was am selben Gerät hängt, laufend für eine Karte. Selbst gewählte Felder gehen vor. */
export function nearby(id: string | undefined, roles: Roles, own: Config = {}): Config {
	const home: Home = { ids: [], entry: (x) => ha.registry.get(x), state: (x) => ha.get(x), device: (x) => ha.devices.get(x) };
	const ids = matesOf(id ?? '', ha.registry).filter((e) => !e.hidden_by && ha.get(e.entity_id)).map((e) => e.entity_id);
	return { ...fill(roles, ids, home), ...Object.fromEntries(Object.keys(roles).filter((key) => own[key]?.length).map((key) => [key, own[key]])) };
}
/** `evening_only` → `Evening only`, für Angaben, die keine Übersetzung haben */
export const nice = (word: string) => word.replaceAll('_', ' ').trim().replace(/^./, (c) => c.toUpperCase());
/** Stunden aus einem Zähler, egal in welcher Einheit */
export function hoursOf(e: HassEntity | undefined): number | undefined {
	const by = ({ s: 1 / 3600, min: 1 / 60, h: 1, d: 24 } as Record<string, number>)[String(e?.attributes.unit_of_measurement ?? '')];
	const value = Number.parseFloat(e?.state ?? '');
	return by && Number.isFinite(value) ? value * by : undefined;
}
