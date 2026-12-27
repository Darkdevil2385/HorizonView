/** Pollen, Luft, UV und Warnungen. Hier steht nur Rechnen und Sortieren, das brauchen Server und Browser. */

export type PollenKey = 'alder' | 'birch' | 'grass' | 'mugwort' | 'ragweed';
export type AirKey = 'aqi' | 'pm25' | 'pm10' | 'ozone' | 'no2';
export interface Warning {
	event: string;
	/** 1 Wetterwarnung, 2 markantes Wetter, 3 Unwetter, 4 extremes Unwetter */
	level: 1 | 2 | 3 | 4;
	text: string;
	advice: string;
	from?: number;
	to?: number;
}
export interface Outside {
	/** Abgeschaltet in den Einstellungen */
	off?: boolean;
	/** Mittel je Tag in Pollen je m³, ab heute. Fehlt außerhalb Europas. */
	pollen?: Partial<Record<PollenKey, number[]>>;
	air?: Partial<Record<AirKey, number>>;
	/** Höchster UV-Index je Tag, ab heute */
	uv?: number[];
	/** Fehlt, wenn der Deutsche Wetterdienst nicht antwortet: Das ist etwas anderes als „keine Warnung“ */
	warnings?: Warning[];
	/** Warnungen gibt es nur in Deutschland */
	germany?: boolean;
}

export const POLLEN: [PollenKey, string][] = [['alder', 'Erle'], ['birch', 'Birke'], ['grass', 'Gräser'], ['mugwort', 'Beifuß'], ['ragweed', 'Ambrosia']];
/** Ab hier schwach, mäßig, stark, sehr stark: Belastungsklassen von MeteoSchweiz für das Tagesmittel */
const LIMITS: Record<PollenKey, number[]> = { alder: [1, 11, 70, 250], birch: [1, 11, 70, 300], grass: [1, 20, 50, 150], mugwort: [1, 6, 15, 50], ragweed: [1, 6, 11, 40] };
export const POLLEN_WORDS = ['keine', 'schwach', 'mäßig', 'stark', 'sehr stark'];
export const pollenLevel = (key: PollenKey, amount: number) => LIMITS[key].filter((from) => Math.round(amount) >= from).length;
/** Europäischer Luftqualitätsindex, je 20 Punkte eine Stufe */
export const AIR_WORDS = ['Gut', 'Ordentlich', 'Mäßig', 'Schlecht', 'Sehr schlecht', 'Extrem schlecht'];
export const airLevel = (aqi: number) => Math.min(5, Math.max(0, Math.floor(aqi / 20)));
/** Stufen der Weltgesundheitsorganisation: niedrig, mäßig, hoch, sehr hoch, extrem */
export const uvLevel = (uv: number) => [3, 6, 8, 11].filter((from) => Math.round(uv) >= from).length;

/** Die stärksten zuerst. `skip`: Tage ab heute */
export function pollenList(o: Outside | undefined, only?: string[], skip = 0) {
	return POLLEN.filter(([key]) => o?.pollen?.[key]?.[skip] !== undefined && (!only?.length || only.includes(key)))
		.map(([key, name]) => ({ key, name, level: pollenLevel(key, o!.pollen![key]![skip]), days: o!.pollen![key]!.map((n) => pollenLevel(key, n)) }))
		.sort((a, b) => b.level - a.level);
}
/** Was jetzt noch gilt, das Schlimmste zuerst */
export const current = (list: Warning[] | undefined, now: number) => (list ?? []).filter((w) => !w.to || w.to > now).sort((a, b) => b.level - a.level || (a.from ?? 0) - (b.from ?? 0));

const ICONS: [RegExp, string][] = [
	[/gewitter/i, 'mdi:weather-lightning'], [/tauwetter|hochwasser/i, 'mdi:water-alert'], [/regen/i, 'mdi:weather-pouring'], [/schnee/i, 'mdi:weather-snowy-heavy'], [/glätte|glatteis/i, 'mdi:snowflake-alert'],
	[/frost/i, 'mdi:snowflake-thermometer'], [/sturm|wind|böen|orkan/i, 'mdi:weather-windy'], [/nebel/i, 'mdi:weather-fog'], [/hitze|wärme/i, 'mdi:thermometer-high'], [/uv/i, 'mdi:sun-wireless-outline']
];
export const warnIcon = (event: string) => ICONS.find(([test]) => test.test(event))?.[1] ?? 'mdi:alert-outline';

/** Auf fünf Hundertstel Grad gerundet, das sind je nach Richtung bis zu drei Kilometer daneben. Genauer geht der Standort nie hinaus. */
export const rough = (degrees: number) => (Math.round(degrees * 20) / 20).toFixed(2);
/** Grobes Rechteck um Deutschland, falls Home Assistant kein Land kennt */
export const isGermany = (lat: number, lon: number, country?: string | null) => (country ? country === 'DE' : lat > 47.2 && lat < 55.1 && lon > 5.8 && lon < 15.1);

type Json = Record<string, any>;
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function readAir(data: Json): Pick<Outside, 'air' | 'pollen'> {
	const now = data.current ?? {};
	const air = clean({ aqi: num(now.european_aqi), pm25: num(now.pm2_5), pm10: num(now.pm10), ozone: num(now.ozone), no2: num(now.nitrogen_dioxide) });
	const times = (data.hourly?.time ?? []) as string[];
	const days = [...new Set(times.map((time) => time.slice(0, 10)))];
	const pollen: Outside['pollen'] = {};
	for (const [key] of POLLEN) {
		const list = (data.hourly?.[`${key}_pollen`] ?? []) as unknown[];
		const means: number[] = [];
		for (const day of days) {
			const known = list.filter((n, i): n is number => times[i].startsWith(day) && num(n) !== undefined);
			// Lücke: Spätere Tage gehören sonst zum falschen Datum
			if (!known.length) break;
			means.push(Math.round((known.reduce((a, b) => a + b, 0) / known.length) * 10) / 10);
		}
		if (means.length) pollen[key] = means;
	}
	return { ...(Object.keys(air).length && { air }), ...(Object.keys(pollen).length && { pollen }) };
}
export function readUv(data: Json): number[] | undefined {
	const list = ((data.daily?.uv_index_max ?? []) as unknown[]).map(num);
	const end = list.indexOf(undefined);
	const known = (end < 0 ? list : list.slice(0, end)) as number[];
	return known.length ? known : undefined;
}

const LEVEL: Record<string, Warning['level']> = { Minor: 1, Moderate: 2, Severe: 3, Extreme: 4 };
/** Der Wetterdienst schreibt in Großbuchstaben: „SCHWERE STURMBÖEN“ → „Schwere Sturmböen“ */
export const calm = (text: string) => text.replace(/\p{L}{2,}/gu, (w) => (w === w.toUpperCase() && w !== 'UV' ? (['UND', 'MIT', 'IN', 'AB', 'BIS', 'VOR'].includes(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()) : w));
const tidy = (text: unknown, max: number) => String(text ?? '').replace(/[ \t]*\r?\n[ \t]*/g, '\n').trim().slice(0, max);
export function readWarnings(data: Json): Warning[] {
	if (!Array.isArray(data.features)) throw new Error('Unerwartete Antwort');
	const seen = new Map<string, Warning>();
	for (const { properties: p } of data.features as { properties: Json }[]) {
		if (!p?.EVENT || p.MSGTYPE === 'Cancel' || p.RESPONSETYPE === 'AllClear') continue;
		const at = (value: unknown) => Date.parse(String(value)) || undefined;
		const w: Warning = clean({ event: calm(tidy(p.EVENT, 80)), level: LEVEL[p.SEVERITY] ?? 1, text: tidy(p.DESCRIPTION, 900), advice: tidy(p.INSTRUCTION, 900), from: at(p.ONSET), to: at(p.EXPIRES) });
		// Dieselbe Warnung kommt je Höhenlage oder Nachbargemeinde noch einmal
		const key = `${w.event}|${w.from}|${w.to}`;
		if ((seen.get(key)?.level ?? 0) < w.level) seen.set(key, w);
	}
	return [...seen.values()].slice(0, 12);
}
