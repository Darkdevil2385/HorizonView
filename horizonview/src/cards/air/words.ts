import { number } from '$lib/ha/format';
import type { Air, Level } from './logic';

export type Shown = 'temperature' | 'humidity' | 'co2' | 'pm' | 'voc' | 'wall';
export const NAMES: Record<Shown, [name: string, icon: string]> = {
	temperature: ['Temperatur', 'mdi:thermometer'], humidity: ['Feuchte', 'mdi:water-percent'], co2: ['CO₂', 'mdi:molecule-co2'], pm: ['Feinstaub', 'mdi:blur'], voc: ['Ausdünstungen', 'mdi:scent'], wall: ['An der Außenwand', 'mdi:wall']
};
export function amount(a: Air, key: Shown): string | undefined {
	const value = a[key];
	if (value === undefined) return undefined;
	if (key === 'temperature') return `${number(value, 1)}${a.unit.startsWith('°') ? '°' : ` ${a.unit}`}`;
	if (key === 'humidity' || key === 'wall') return `${number(value, 0)} %`;
	if (key === 'co2') return `${number(value, 0)} ppm`;
	return key === 'pm' ? `${number(value, 0)} µg/m³` : `${number(value, 1)}${a.vocUnit ? ` ${a.vocUnit}` : ''}`;
}
export const levelOf = (a: Air, key: Shown): Level | undefined => (key === 'temperature' || key === 'voc' ? undefined : a.levels[key]);
export const FACES = ['mdi:emoticon-happy-outline', 'mdi:emoticon-neutral-outline', 'mdi:emoticon-sad-outline'];
export const LEVELS = ['Gut', 'Mäßig', 'Schlecht'];
