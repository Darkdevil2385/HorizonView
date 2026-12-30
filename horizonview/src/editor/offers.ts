import { find } from '$cards/find';
import { samples } from '$cards/timer/samples';
import type { CardDef } from '$cards/types';
import { domainOf } from '$lib/ha/format';
import { ha } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import type { Config } from '$lib/types';

/** `ready`: Geräte dafür sind da. `free`: braucht keine bestimmten Geräte. `missing`: noch nichts Passendes. */
export type Fit = 'ready' | 'free' | 'missing';
export interface Offer {
	def: CardDef;
	/** womit die Karte angelegt wird */
	config: Config;
	fit: Fit;
	/** womit sie in der Auswahl zu sehen ist, ohne Angabe nur das Symbol */
	preview?: Config;
	/** Vorschau zeigt andere Geräte, als die Karte danach hat */
	example?: boolean;
}

/** Kommt irgendwo ein Gerät oder Raum vor, den es in Home Assistant gibt? */
export function knows(value: unknown): boolean {
	if (typeof value === 'string') return Boolean(ha.get(value)) || ha.areas.some((a) => a.area_id === value);
	return Boolean(value) && typeof value === 'object' && Object.values(value as object).some(knows);
}

const numbers = (unit: RegExp) => find('sensor').filter((id) => unit.test(ha.get(id)?.attributes.unit_of_measurement ?? '') && Number.isFinite(Number(ha.get(id)?.state)));
/** Diese Karten füllt man selbst. Für die Vorschau reicht ein Beispiel aus vorhandenen Geräten. */
const EXAMPLES: Record<string, () => Config | undefined> = {
	text: () => ({ title: t('Überschrift'), text: t('Ein kurzer Text oder eine Notiz.') }),
	device: () => entity([...find('light'), ...find('switch'), ...find('sensor')][0]),
	gauge: () => entity([...numbers(/^%$/), ...numbers(/./)][0], { min: 0, max: 100 }),
	graph: () => {
		const id = [...numbers(/^°[CF]$/), ...numbers(/./)][0];
		return id ? { entities: [id], hours: 24 } : undefined;
	},
	timeline: () => {
		const ids = [...find('binary_sensor'), ...find('person'), ...find('switch')].slice(0, 3);
		return ids.length ? { entities: ids, hours: 24, info: 'none' } : undefined;
	},
	status: () => (find('light').length ? { show: ['lights', 'open', 'persons', 'climate', 'weather'] } : undefined),
	clock: () => ({ show: ['date'] }),
	timer: () => ({ presets: samples() }),
	countdown: () => ({ feasts: ['easter', 'christmas', 'silvester'], limit: 3 }),
	guest: () => ({ ssid: 'Gast', title: t('Gäste-WLAN'), show: 'never' }),
	stack: () => ({ cards: [{ id: 'a', type: 'clock', config: { show: ['date', 'week'] } }, { id: 'b', type: 'text', config: { title: t('Überschrift') } }] }),
	list: () => some([...find('sensor').slice(0, 3), ...find('light').slice(0, 1)], 'items'),
	buttons: () => some([...find('light'), ...find('switch'), ...find('scene')].slice(0, 4), 'buttons', { columns: 2 })
};
const entity = (id: string | undefined, more: Config = {}) => (id ? { entity: id, ...more } : undefined);
const some = (ids: string[], key: string, more: Config = {}) => (ids.length ? { ...more, [key]: ids.map((id) => ({ entity: id })) } : undefined);
/** Laden ganze Seiten oder Landkarten nach, das wäre in einer Liste zu viel */
const HEAVY = ['web', 'lovelace', 'custom', 'map', 'picture', 'particles', 'radar'];
const FREE = [...Object.keys(EXAMPLES), 'web', 'lovelace', 'custom', 'picture', 'particles', 'hints', 'now', 'radar', 'maintenance', 'notes'];

/** Kommt eine Karte mit einem Gerät nicht zurecht, darf das nicht die ganze Auswahl aufhalten */
function safely<T>(def: CardDef, work: () => T): T | undefined {
	try {
		return work();
	} catch (error) {
		console.warn(`Kein Vorschlag für die Karte ${def.type}`, error);
	}
}

export function offer(def: CardDef): Offer {
	const config = safely(def, () => def.create?.()) ?? {};
	const fit: Fit = FREE.includes(def.type) ? 'free' : knows(config) ? 'ready' : 'missing';
	if (fit === 'missing' || HEAVY.includes(def.type)) return { def, config, fit };
	const example = safely(def, () => EXAMPLES[def.type]?.());
	return example ? { def, config, fit, preview: example, example: true } : { def, config, fit, preview: fit === 'ready' ? config : undefined };
}

/** Karten für ein bestimmtes Gerät. Die spezielle steht vor der allgemeinen. */
export const offersFor = (id: string, defs: CardDef[]): Offer[] =>
	defs
		.flatMap((def): Offer[] => {
			const config = safely(def, () => def.suggest?.(id, domainOf(id), ha.get(id)?.attributes ?? {}));
			return config ? [{ def, config, fit: 'ready', preview: HEAVY.includes(def.type) ? undefined : config }] : [];
		})
		.sort((a, b) => Number(a.def.type === 'device') - Number(b.def.type === 'device'));

/** Was noch nicht auf dem Dashboard ist, steht vorn */
export const unusedFirst = (offers: Offer[], used: Set<string>) => [...offers].sort((a, b) => Number(used.has(a.def.type)) - Number(used.has(b.def.type)));
