import type { Action, View } from '$lib/types';
import { slug } from '$lib/layout/tree';

type Old = Record<string, any>;
/** Leere Werte weglassen, damit nur echte Einstellungen gespeichert werden */
export const clean = (o: Old): Old => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null && !(Array.isArray(v) && !v.length)));

/** Alte Adressen wie `/dashboard-home/ac` meinen eine Seite, die heute anders heißen kann */
const WORDS: string[][] = [
	['home', 'start', 'uebersicht'], ['lights', 'light', 'licht', 'lichter', 'beleuchtung'], ['cameras', 'camera', 'kamera', 'kameras'],
	['ac', 'climate', 'klima', 'klimaanlage', 'heizung'], ['doors', 'door', 'tueren', 'schloesser'], ['haushalt', 'household', 'washer'],
	['garage', 'cars', 'autos', 'fahrzeuge'], ['rollos', 'shutters', 'covers', 'rolllaeden', 'rolladen'], ['energy', 'energie', 'strom'], ['calendar', 'kalender', 'termine']
];
export function findView(path: string, views: Pick<View, 'name' | 'id'>[]): string | undefined {
	const last = slug(decodeURIComponent(String(path).split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? ''));
	const same = WORDS.find((w) => w.includes(last)) ?? [last];
	return (views.find((v) => slug(v.name) === last) ?? views.find((v) => same.includes(slug(v.name))) ?? views.find((v) => v.id === last))?.id;
}

/** Aktion in der Schreibweise von Home Assistant (`tap_action`) übersetzen */
export function fromHa(a: Old | undefined, views: Pick<View, 'name' | 'id'>[], entity?: string): Action | undefined {
	switch (a?.action) {
		case 'toggle':
			return clean({ type: 'toggle', entity: a.entity_id !== entity ? a.entity_id : undefined }) as Action;
		case 'more-info':
			return { type: 'details' };
		case 'none':
			return { type: 'none' };
		case 'url':
			return a.url_path ? { type: 'url', url: a.url_path } : undefined;
		case 'navigate': {
			const target = findView(a.navigation_path ?? '', views);
			return target ? { type: 'view', view: target } : undefined;
		}
		case 'call-service':
		case 'perform-action': {
			const { entity_id, ...data } = (a.service_data ?? a.data ?? {}) as Old;
			const target = a.target ?? (entity_id ? { entity_id } : undefined);
			return clean({ type: 'service', service: a.service ?? a.perform_action, target, data: Object.keys(data).length ? data : undefined, confirm: a.confirmation ? true : undefined }) as unknown as Action;
		}
	}
}
