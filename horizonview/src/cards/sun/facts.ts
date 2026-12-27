import { clock } from '$lib/ha/format';
import { locale, t } from '$lib/i18n';
import type { Moon, SunDay } from './astro';

export const FACTS: [string, string][] = [
	['length', 'Tageslänge'], ['change', 'Zum Vortag'], ['noon', 'Höchststand'], ['golden', 'Goldene Stunde'], ['dawn', 'Morgendämmerung'], ['dusk', 'Abenddämmerung'],
	['moonrise', 'Mondaufgang'], ['moonset', 'Monduntergang'], ['full', 'Vollmond'], ['new', 'Neumond']
];
export const FACTS_START = ['length', 'change', 'golden', 'full'];
const ICONS: Record<string, string> = { length: 'mdi:timer-sand', change: 'mdi:swap-vertical', noon: 'mdi:white-balance-sunny', golden: 'mdi:camera-outline', dawn: 'mdi:weather-sunset-up', dusk: 'mdi:weather-sunset-down', moonrise: 'mdi:arrow-up', moonset: 'mdi:arrow-down', full: 'mdi:moon-full', new: 'mdi:moon-new' };

export const span = (ms: number) => {
	const n = Math.round(ms / 60_000);
	return n >= 60 ? t('{h} Std {m} Min', { h: Math.floor(n / 60), m: n % 60 }) : t('{n} Min', { n });
};
const date = (time: number) => new Date(time).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });

export interface Fact {
	key: string;
	icon: string;
	name: string;
	text: string;
}
/** Werte in der gewählten Reihenfolge. Was es an dem Tag nicht gibt, fehlt. */
export function factsOf(keys: string[], sun: SunDay, before: SunDay, moon: Moon, now: Date): Fact[] {
	const time = (x: number | undefined) => (x === undefined ? undefined : clock(x));
	const diff = Math.round((sun.light - before.light) / 1000);
	const gold = [sun.rise !== undefined && sun.goldEnd !== undefined && now.getTime() < sun.goldEnd ? [sun.rise, sun.goldEnd] : undefined, sun.goldStart !== undefined && sun.set !== undefined ? [sun.goldStart, sun.set] : undefined].find(Boolean);
	const read: Record<string, () => string | undefined> = {
		length: () => span(sun.light),
		change: () => {
			const [m, s] = [Math.floor(Math.abs(diff) / 60), Math.abs(diff) % 60];
			return `${diff < 0 ? '−' : '+'}${t('{time} Min', { time: `${m}:${String(s).padStart(2, '0')}` })}`;
		},
		noon: () => `${time(sun.noon)} · ${Math.round(sun.top)}°`,
		golden: () => gold && `${time(gold[0])} – ${time(gold[1])}`,
		dawn: () => time(sun.dawn),
		dusk: () => time(sun.dusk),
		moonrise: () => time(moon.rise),
		moonset: () => time(moon.set),
		full: () => date(moon.full),
		new: () => date(moon.fresh)
	};
	return keys.flatMap((key) => {
		const text = read[key]?.();
		return text ? [{ key, icon: ICONS[key], name: FACTS.find(([k]) => k === key)![1], text }] : [];
	});
}
