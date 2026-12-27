import { t } from '$lib/i18n';
import type { Field } from '../types';

export const lineFields: Field[] = [
	{ key: 'entity', label: 'Sensor', type: 'entity', domains: ['sensor', 'number', 'input_number'] },
	{ key: 'name', label: 'Name', type: 'text' },
	{ key: 'color', label: 'Farbe', type: 'color' }
];

/** Zeiträume zum Umschalten, in Stunden */
export const SPANS = [1, 6, 12, 24, 72, 168, 720, 2160, 8760];
export const spanName = (hours: number) => (hours < 72 ? t('{n} h', { n: hours }) : hours < 8760 ? t('{n} T', { n: Math.round(hours / 24) }) : t('{n} J', { n: Math.round(hours / 8760) }));
