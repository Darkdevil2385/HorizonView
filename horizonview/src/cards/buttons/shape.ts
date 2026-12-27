import type { HassEntity } from 'home-assistant-js-websocket';
import { domainOf, isGone } from '$lib/ha/format';
import type { Config } from '$lib/types';

/** Formen einer Kachel. `''` ist die gewohnte. */
export type Shape = '' | 'pill' | 'fill' | 'fillpill' | 'value';
export const SHAPES: [Shape, string][] = [['', 'Kachel'], ['fill', 'Schieber-Knopf'], ['pill', 'Pille'], ['fillpill', 'Schieber-Pille'], ['value', 'Großer Wert']];
const known = (x: unknown): x is Shape => SHAPES.some(([id]) => id === x);

/** Der Knopf geht vor, sonst gilt die Karte. `tile` heißt: ausdrücklich die gewohnte Kachel. */
export const shapeOf = (button: Config, card?: Config): Shape => {
	const wish = button.view || card?.view;
	return known(wish) ? wish : '';
};
export const isPill = (s: Shape) => s === 'pill' || s === 'fillpill';
export const slides = (s: Shape) => s === 'fill' || s === 'fillpill';

/** Kurve gibt es nur, wo Zahlen herkommen */
export const hasCurve = (c: Config) => ['sensor', 'number', 'input_number', 'counter'].includes(domainOf(c.entity));

/** Welche Knöpfe eine Pille rechts bekommt */
export function quickOf(e: HassEntity | undefined): 'climate' | 'cover' | 'media' | undefined {
	if (!e || isGone(e)) return;
	const domain = domainOf(e.entity_id);
	if (domain === 'cover') return 'cover';
	if (domain === 'climate') return e.state !== 'off' && Number.isFinite(e.attributes.temperature) ? 'climate' : undefined;
	if (domain === 'media_player') return ['off', 'standby'].includes(e.state) ? undefined : 'media';
}
/** Nächste Wunschtemperatur in den Grenzen des Geräts */
export function warmer(e: HassEntity, from: number, by: 1 | -1): number {
	const a = e.attributes;
	const step = Number(a.target_temp_step) || 0.5;
	return Math.min(Number(a.max_temp ?? 35), Math.max(Number(a.min_temp ?? 5), Number((from + by * step).toFixed(2))));
}
