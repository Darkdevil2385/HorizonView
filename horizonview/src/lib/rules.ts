import type { HassEntity } from 'home-assistant-js-websocket';

export interface Rule {
	entity?: string;
	above?: number | string;
	below?: number | string;
	/** Ein Zustand, mehrere als Liste oder (von Hand geschrieben) mit Komma */
	is?: string | string[];
	/** Bedingung umkehren */
	not?: boolean;
	color?: string;
}
type Get = (id?: string) => HassEntity | undefined;
const given = (v: unknown) => v !== undefined && v !== null && v !== '';
/** Auch „0,5“ mit Komma */
const num = (v: unknown) => (typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v));

/** Gewünschte Zustände als Liste */
export const wanted = (r: Rule): string[] => (Array.isArray(r.is) ? r.is : String(r.is ?? '').split(',')).map((s) => String(s).trim()).filter(Boolean);
/** Steht überhaupt etwas drin? */
export const isSet = (r: Rule) => wanted(r).length > 0 || given(r.above) || given(r.below);

/** Trifft die Regel zu? `own` ist das Gerät, wenn die Regel keines nennt. */
export function matches(r: Rule, get: Get, own?: string): boolean {
	const state = get(r.entity || own)?.state;
	if (state === undefined) return false;
	const test = () => {
		const states = wanted(r);
		if (states.length) return states.some((s) => s.toLowerCase() === state.toLowerCase() || (state !== '' && Number.isFinite(num(s)) && num(s) === Number(state)));
		if (!given(r.above) && !given(r.below)) return false;
		const value = Number.parseFloat(state);
		return Number.isFinite(value) && (!given(r.above) || value > num(r.above)) && (!given(r.below) || value < num(r.below));
	};
	return test() !== Boolean(r.not);
}

/** Farbe der ersten zutreffenden Regel */
export const ruleColor = (rules: Rule[] | undefined, get: Get, own?: string): string | undefined => rules?.find((r) => matches(r, get, own))?.color;
