import { allCards } from './layout/tree';
import type { Dashboard } from './types';

/** Geräte, die im Dashboard stehen, die Home Assistant aber nicht (mehr) kennt */
export interface Missing {
	id: string;
	uses: { view?: string; card?: string; type?: string }[];
}

const DOMAINS = new Set('alarm_control_panel automation binary_sensor button calendar camera climate cover counter date datetime device_tracker event fan group humidifier image input_boolean input_button input_datetime input_number input_select input_text lawn_mower light lock media_player number person plant remote scene schedule script select sensor siren sun switch text time timer todo update vacuum valve water_heater weather zone'.split(' '));
/** Hier steht nie ein Gerät, auch wenn es so aussieht: `light.turn_on` ist eine Aktion */
const NOT = new Set(['service', 'perform_action', 'action', 'name', 'title', 'text', 'css', 'code', 'url', 'image', 'picture', 'icon', 'type']);
const isId = (s: string) => /^[a-z_]+\.[a-z0-9_]+$/.test(s) && DOMAINS.has(s.split('.')[0]);

/** Steht unter diesem Namen ein Gerät? */
export const isEntity = (name: string, value: unknown): value is string => typeof value === 'string' && !NOT.has(name) && isId(value);

/** Geht alle Texte durch. Gibt `fn` etwas zurück, wird der Text ersetzt. */
function walk(node: unknown, fn: (id: string) => string | undefined | void, key = '') {
	if (!node || typeof node !== 'object') return;
	for (const [k, value] of Object.entries(node)) {
		const name = Array.isArray(node) ? key : k;
		if (typeof value !== 'string') walk(value, fn, name);
		else if (isEntity(name, value)) {
			const next = fn(value);
			if (next) (node as Record<string, unknown>)[k] = next;
		}
	}
}

export function findMissing(d: Dashboard, exists: (id: string) => boolean): Missing[] {
	const found = new Map<string, Missing['uses']>();
	const look = (node: unknown, use: Missing['uses'][number]) =>
		walk(node, (id) => {
			if (exists(id)) return;
			const uses = found.get(id) ?? [];
			if (!uses.some((u) => u.card === use.card)) uses.push(use);
			found.set(id, uses);
		});
	look({ weather: d.weather, climate: d.climate, panel: d.panel, hints: d.hints, header: d.header, quick: d.quick, assist: d.assist }, {});
	for (const v of d.views) for (const card of allCards(v)) look([card.type === 'stack' ? undefined : card.config, card.frame], { view: v.id, card: card.id, type: card.type });
	return [...found].map(([id, uses]) => ({ id, uses })).sort((a, b) => a.id.localeCompare(b.id));
}

/** Ein Gerät überall im Dashboard gegen ein anderes tauschen */
export function replaceEntity(d: Dashboard, from: string, to: string) {
	walk(d, (id) => (id === from ? to : undefined));
}
