import type { Field } from '$cards/types';
import { nameOf } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';
import type { Config } from '$lib/types';

export const KID_COLORS = ['#6aa8ff', '#e874b4', '#5fc7a0', '#e8a33d', '#a58bff', '#ef7f6a'];
export interface Kid {
	/** Kennung für Haken und Punkte: die Person aus Home Assistant, sonst der Name. So passen mehrere Karten zusammen. */
	key: string;
	name: string;
	color: string;
	picture?: string;
	/** Ausschnitt des Bildes, siehe `lib/crop.ts` */
	crop?: unknown;
}
export const keyOf = (k: Config): string => String(k.person || k.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
/** Steht jedes Kind auf einer eigenen Karte, liegen alle in `siblings`. Die Farben richten sich nach der ganzen Liste. */
export function kidsOf(config: Config): Kid[] {
	if (config.siblings) {
		const own = ((config.kids ?? []) as Config[]).map(keyOf);
		return kidsOf({ kids: config.siblings }).filter((k) => own.includes(k.key));
	}
	const seen = new Set<string>();
	return ((config.kids ?? []) as Config[]).flatMap((k, i) => {
		const key = keyOf(k);
		if (!key || seen.has(key)) return [];
		seen.add(key);
		const e = k.person ? ha.get(k.person) : undefined;
		return { key, name: k.name || (k.person ? nameOf(e, k.person) : key), color: k.color || KID_COLORS[i % KID_COLORS.length], picture: ha.url(k.image || e?.attributes.entity_picture), crop: k.crop };
	});
}
export const kidFields: Field[] = [
	{ key: 'name', label: 'Name', type: 'text', placeholder: 'Mia' },
	{ key: 'person', label: 'Person in Home Assistant', hint: 'Nicht nötig. Bringt das Bild mit.', type: 'entity', domains: ['person'], advanced: true },
	{ key: 'color', label: 'Farbe', type: 'color' },
	{ key: 'image', label: 'Bild', type: 'image', crop: 'crop', from: (c) => (c.person ? ha.get(c.person)?.attributes.entity_picture : undefined) }
];
/** Auswahl der Kinder dieser Karte. `parent` ist die Karte. */
export const kidOptions = (_: Config, parent?: Config): [string, string][] => ((parent?.kids ?? []) as Config[]).filter(keyOf).map((k) => [keyOf(k), String(k.name || nameOf(ha.get(k.person), k.person))]);
