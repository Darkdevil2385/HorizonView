import type { Field } from '$cards/types';
import type { Config } from '$lib/types';

/** Geräte, Namen und Texte gehören zur Karte. Nur was ohne Angabe schon einen Wert hat, gilt als „geändert“. */
const TYPES = ['select', 'toggle', 'number', 'color', 'chips', 'icon', 'time'];

/** Was ohne Angabe gilt */
function normal(f: Field, config: Config): unknown {
	if (f.type === 'select') return f.options[0]?.[0];
	if (f.type === 'toggle') return Boolean(f.on);
	if (f.type === 'number') return f.start;
	if (f.type === 'chips') return typeof f.start === 'function' ? f.start(config) : f.start;
	return undefined;
}
const same = (a: unknown, b: unknown) => (Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a ?? []) === JSON.stringify(b ?? []) : String(a ?? '') === String(b ?? ''));

/** Weicht das Feld vom Üblichen ab? `base`: Startwerte einer neuen Karte, sie zählen auch als üblich. */
export function isChanged(f: Field, config: Config, base: Config): boolean {
	const now = config[f.key];
	if (!TYPES.includes(f.type) || now === undefined || now === '') return false;
	return !same(now, normal(f, config)) && !(f.key in base && same(now, base[f.key]));
}
/** Ein einzelnes Feld auf das Übliche zurück */
export function resetField(key: string, config: Config, base: Config) {
	if (base[key] === undefined || base[key] === '') delete config[key];
	else config[key] = JSON.parse(JSON.stringify(base[key]));
}
