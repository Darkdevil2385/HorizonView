import type { Config } from '$lib/types';
import type { Field } from '../types';
import { POLLEN } from '$lib/outside/outside';
import { isOutside, START, VALUES } from './values';

/**
 * Frei gestaltete Wetterkarte. `x` ist der Halt des Teils (links, Mitte oder rechts, je nach `align`), `y` seine Mitte,
 * beides in Prozent der Karte. Größen gelten für die Fläche `w` × `h` und wachsen mit der Karte mit.
 */
export interface Part {
	kind: Kind;
	x: number;
	y: number;
	/** Schriftgröße, beim Symbol seine Kante */
	size: number;
	/** Breite in Prozent, nur bei breiten Teilen */
	w?: number;
	align?: 'center' | 'right';
	weight?: string;
	color?: string;
	alpha?: number;
	[more: string]: any;
}
export interface Free {
	/** `false`: gerade die feste Anordnung, die eigene bleibt gemerkt */
	on: boolean;
	w: number;
	h: number;
	parts: Part[];
	font?: string;
	shadow?: string;
	/** Den Himmel hat eine Vorlage eingeschaltet, mit „Standard“ geht er wieder */
	tint?: boolean;
	/** Eigene Anordnung, bevor eine Vorlage sie ersetzt hat */
	mine?: Omit<Free, 'mine' | 'on' | 'tint'>;
}
export type Kind = 'temp' | 'icon' | 'state' | 'range' | 'value' | 'time' | 'date' | 'text' | 'sensor' | 'days' | 'hours' | 'facts' | 'pollen' | 'air' | 'warnings' | 'line';

const isText = (p: Config) => p.kind !== 'icon' && p.kind !== 'line';
const of = (...kinds: Kind[]) => (p: Config) => kinds.includes(p.kind);
export const KINDS: Record<Kind, { name: string; icon: string; /** hat eine eigene Breite */ wide?: boolean; make: Partial<Part> }> = {
	temp: { name: 'Temperatur', icon: 'mdi:thermometer', make: { size: 80, weight: 'thin' } },
	icon: { name: 'Wettersymbol', icon: 'mdi:weather-partly-cloudy', make: { size: 100 } },
	state: { name: 'Wetterlage', icon: 'mdi:format-text', make: { size: 22, weight: 'bold' } },
	range: { name: 'Höchst und Tiefst', icon: 'mdi:thermometer-lines', make: { size: 17 } },
	value: { name: 'Einzelner Wert', icon: 'mdi:water-percent', make: { size: 17, key: 'feels', names: true } },
	time: { name: 'Uhrzeit', icon: 'mdi:clock-outline', make: { size: 60, weight: 'thin' } },
	date: { name: 'Datum', icon: 'mdi:calendar', make: { size: 18, weight: 'bold' } },
	text: { name: 'Eigener Text', icon: 'mdi:format-title', make: { size: 20, weight: 'bold', text: 'Zuhause' } },
	sensor: { name: 'Eigener Sensor', icon: 'mdi:eye-outline', make: { size: 17 } },
	days: { name: 'Tage', icon: 'mdi:calendar-week', wide: true, make: { size: 16, w: 92, count: 5 } },
	hours: { name: 'Stunden', icon: 'mdi:clock-time-four-outline', wide: true, make: { size: 16, w: 92, count: 6 } },
	facts: { name: 'Mehrere Werte', icon: 'mdi:view-grid-outline', wide: true, make: { size: 15, w: 92, look: 'grid', values: ['humidity', 'wind', 'pressure', 'uv'], names: true } },
	pollen: { name: 'Pollen', icon: 'mdi:flower-pollen-outline', wide: true, make: { size: 16, w: 80 } },
	air: { name: 'Luftqualität', icon: 'mdi:air-filter', wide: true, make: { size: 16, w: 80 } },
	warnings: { name: 'Wetterwarnungen', icon: 'mdi:alert-outline', wide: true, make: { size: 16, w: 80 } },
	line: { name: 'Trennlinie', icon: 'mdi:minus', wide: true, make: { size: 1, w: 92 } }
};
/** Größte Schriftgröße: Beim Symbol und bei Zahlen darf es die ganze Karte sein */
export const LARGEST: Partial<Record<Kind, number>> = { temp: 320, icon: 360, time: 320, date: 120, days: 48, hours: 48, facts: 48, pollen: 48, air: 48, warnings: 60, line: 12 };
export const largest = (p: Part) => LARGEST[p.kind] ?? 160;
export const smallest = (p: Part) => (p.kind === 'line' ? 1 : 8);

/** Einstellungen des gewählten Teils. Größe, Platz und Breite stellt man direkt auf dem Bild ein. */
export const partFields: Field[] = [
	{ key: 'text', label: 'Text', type: 'text', when: of('text') },
	{ key: 'entity', label: 'Sensor', type: 'entity', when: of('sensor') },
	{ key: 'entity', label: 'Eigener Sensor', hint: 'Ohne Auswahl die Temperatur vom Wetterdienst', type: 'entity', domains: ['sensor', 'input_number', 'climate'], when: of('temp') },
	{ key: 'key', label: 'Welcher Wert', type: 'select', options: VALUES.map((v) => [v.key, v.name]), when: of('value') },
	{ key: 'values', label: 'Welche Werte', hint: 'Antippen wählt aus, die Zahl ist die Reihenfolge.', type: 'chips', start: ['humidity', 'wind', 'pressure', 'uv'], options: VALUES.map((v) => [v.key, v.name]), when: of('facts') },
	{ key: 'form', label: 'Form', type: 'select', options: [['', 'Samstag, 26. Dezember'], ['short', 'Sa., 26. Dez.'], ['numbers', '26.12.2026'], ['weekday', 'Samstag'], ['day', '26. Dezember']], when: of('date') },
	{ key: 'form', label: 'Form', type: 'select', options: [['', '↑ 9° ↓ 3°'], ['slash', '9° / 3°'], ['letters', 'H: 9° · T: 3°'], ['high', 'Nur Höchstwert'], ['low', 'Nur Tiefstwert']], when: of('range') },
	{ key: 'look', label: 'Darstellung', type: 'select', options: [['', 'Nebeneinander'], ['rows', 'Untereinander']], when: of('days', 'hours') },
	{ key: 'look', label: 'Darstellung', type: 'select', options: [['', 'Fortlaufend'], ['grid', 'Raster']], when: of('facts') },
	{ key: 'columns', label: 'Spalten', type: 'number', min: 1, max: 6, start: 4, when: (p) => p.kind === 'facts' && p.look === 'grid' },
	{ key: 'only', label: 'Welche Pollen', hint: 'Ohne Auswahl alle', type: 'chips', options: POLLEN, when: of('pollen') },
	{ key: 'all', label: 'Auch Arten ohne Belastung', type: 'toggle', when: of('pollen') },
	{ key: 'days', label: 'Auch morgen und übermorgen', type: 'toggle', when: of('pollen') },
	{ key: 'long', label: 'Mit Beschreibung', type: 'toggle', when: of('warnings') },
	{ key: 'calm', label: 'Auch „Keine Wetterwarnung“ zeigen', type: 'toggle', when: of('warnings') },
	{ key: 'count', label: 'Anzahl Tage', type: 'number', min: 1, max: 10, start: 5, when: of('days') },
	{ key: 'count', label: 'Anzahl Stunden', type: 'number', min: 1, max: 24, start: 6, when: of('hours') },
	{ key: 'low', label: 'Tiefstwerte', type: 'toggle', on: true, when: of('days') },
	{ key: 'risk', label: 'Regenrisiko', type: 'toggle', on: true, when: of('days', 'hours') },
	{ key: 'unit', label: 'Mit Einheit', type: 'toggle', when: of('temp') },
	{ key: 'comma', label: 'Eine Nachkommastelle', type: 'toggle', when: of('temp') },
	{ key: 'twelve', label: '12 Stunden mit AM und PM', type: 'toggle', when: of('time') },
	{ key: 'icons', label: 'Symbol zeigen', type: 'toggle', on: true, when: of('value', 'facts', 'sensor') },
	{ key: 'names', label: 'Name zeigen', type: 'toggle', when: of('value', 'facts', 'sensor') },
	{ key: 'name', label: 'Eigener Name', type: 'text', when: (p) => p.names && ['value', 'sensor'].includes(p.kind) },
	{ key: 'weight', label: 'Schriftstärke', type: 'select', options: [['', 'Normal'], ['thin', 'Dünn'], ['light', 'Leicht'], ['bold', 'Fett'], ['black', 'Sehr fett']], when: isText },
	{ key: 'color', label: 'Farbe', type: 'color', when: (p) => p.kind !== 'icon' && p.kind !== 'warnings' },
	{ key: 'alpha', label: 'Deckkraft', type: 'number', min: 10, max: 100, start: 100, step: 10, unit: '%' }
];
/** Gilt für die ganze Karte */
export const freeFields: Field[] = [
	{ key: 'font', label: 'Schriftart', type: 'select', options: [['', 'Wie im Dashboard'], ['round', 'Rund'], ['narrow', 'Schmal'], ['serif', 'Mit Serifen'], ['mono', 'Schreibmaschine'], ['hand', 'Handschrift']] },
	{ key: 'shadow', label: 'Schatten hinter der Schrift', type: 'select', options: [['', 'Automatisch'], ['none', 'Keiner'], ['soft', 'Leicht'], ['strong', 'Kräftig']] },
	{ key: 'h', label: 'Höhe der Karte', hint: 'Gilt in Zeilen. Frei angeordnet bestimmst du die Höhe auf dem Dashboard.', type: 'number', min: 60, max: 1200, step: 10 }
];

const p = (kind: Kind, x: number, y: number, size: number, more: Partial<Part> = {}): Part => ({ kind, x, y, size, ...more });
const right = { align: 'right' } as const;
const center = { align: 'center' } as const;
export interface Look {
	id: string;
	name: string;
	/** Hintergrund, der dazu gehört */
	sky?: 'live';
	free: Omit<Free, 'on' | 'mine' | 'tint'>;
}
export const LOOKS: Look[] = [
	{
		id: 'horizon', name: 'Horizon', sky: 'live',
		free: { w: 420, h: 420, parts: [
			p('icon', 3, 25, 112), p('temp', 32, 21, 86, { weight: 'thin' }), p('state', 32.5, 35.5, 22, { weight: 'bold' }), p('range', 32.5, 42, 16),
			p('date', 96, 7, 18, { ...right, weight: 'bold' }), p('time', 96, 17.5, 52, { ...right, weight: 'thin' }),
			p('line', 50, 48, 1, { ...center, w: 92 }), p('days', 50, 63, 19, { ...center, w: 92, count: 5, low: false, risk: false }),
			p('line', 50, 78.5, 1, { ...center, w: 92 }), p('facts', 50, 89, 13, { ...center, w: 92, look: 'grid', columns: 3, names: true, values: ['humidity', 'wind', 'pressure', 'sunrise', 'sunset', 'uv'] })
		] }
	},
	{
		id: 'tile', name: 'Kachel', sky: 'live',
		free: { w: 420, h: 250, parts: [
			p('date', 5, 11, 17, { weight: 'bold' }), p('time', 95, 11, 25, { ...right, weight: 'bold' }),
			p('icon', 4, 60, 132), p('temp', 40, 47, 84, { weight: 'thin' }), p('state', 40.5, 71, 22), p('range', 40.5, 83, 16, { form: 'letters' })
		] }
	},
	{
		id: 'huge', name: 'Riesige Zahl', sky: 'live',
		free: { w: 420, h: 250, parts: [
			p('temp', 5, 40, 170, { weight: 'thin' }), p('icon', 97, 34, 130, right), p('state', 6, 85, 26, { weight: 'bold' }), p('range', 95, 85, 20, right)
		] }
	},
	{
		id: 'clock', name: 'Große Uhr', sky: 'live',
		free: { w: 420, h: 290, parts: [
			p('time', 50, 29, 136, { ...center, weight: 'thin' }), p('date', 50, 57, 22, { ...center, weight: 'bold' }),
			p('icon', 47, 81, 76, right), p('temp', 50, 77, 46, { weight: 'light' }), p('state', 50.5, 90, 16)
		] }
	},
	{
		id: 'week', name: 'Woche',
		free: { w: 360, h: 380, parts: [
			p('icon', 4, 13, 76), p('temp', 27, 13, 60, { weight: 'light' }), p('state', 95, 9, 18, { ...right, weight: 'bold' }), p('value', 95, 17, 14, { ...right, key: 'feels', names: true, icons: false }),
			p('line', 50, 26, 1, { ...center, w: 91 }), p('days', 50, 62.5, 17, { ...center, w: 91, count: 6, look: 'rows' })
		] }
	},
	{
		id: 'strip', name: 'Schmal', sky: 'live',
		free: { w: 420, h: 110, parts: [
			p('icon', 2, 50, 84), p('temp', 22, 50, 56, { weight: 'light' }), p('state', 46, 36, 15, { weight: 'bold' }), p('range', 46, 64, 14), p('time', 96, 50, 34, { ...right, weight: 'thin' })
		] }
	},
	{
		id: 'air', name: 'Luft und Pollen',
		free: { w: 420, h: 400, parts: [
			p('icon', 4, 12, 84), p('temp', 27, 12, 60, { weight: 'light' }), p('state', 95, 9, 18, { ...right, weight: 'bold' }), p('value', 95, 16, 15, { ...right, key: 'uvmax', names: true }),
			p('warnings', 50, 32, 17, { ...center, w: 91, calm: true }), p('air', 50, 50, 17, { ...center, w: 91 }), p('line', 50, 59, 1, { ...center, w: 91 }),
			p('pollen', 50, 79, 17, { ...center, w: 91, all: true })
		] }
	}
];

export const isFree = (c: Config) => Boolean(c.free?.on);
const OUTSIDE: Kind[] = ['pollen', 'air', 'warnings'];
/** Zeigt die Karte etwas, das Wetterdienste im Netz liefern? Nur dann fragt HorizonView dort nach. */
export const needsOutside = (c: Config): boolean =>
	isFree(c)
		? (c.free.parts as Part[]).some((x) => OUTSIDE.includes(x.kind) || (x.kind === 'value' && isOutside(x.key ?? '')) || (x.kind === 'facts' && ((x.values ?? []) as string[]).some(isOutside)))
		: Boolean(c.blocks?.length) || (c.details !== false && ((c.values ?? START) as string[]).some(isOutside));
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const bare = ({ w, h, parts, font, shadow }: Omit<Free, 'on'>) => copy({ w, h, parts, ...(font && { font }), ...(shadow && { shadow }) });
const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
/** Welche Vorlage gerade unverändert gilt */
export const lookOf = (c: Config) => (isFree(c) ? LOOKS.find((l) => same(bare(l.free), bare(c.free)))?.id : undefined);
/** Eigene Anordnung merken, bevor etwas anderes sie ersetzt */
const keep = (c: Config) => (c.free && !LOOKS.some((l) => same(bare(l.free), bare(c.free))) ? bare(c.free) : c.free?.mine);

export function applyLook(c: Config, id: string) {
	const look = LOOKS.find((l) => l.id === id);
	if (!look) return;
	const mine = keep(c);
	const tint = c.free?.tint || (look.sky && !c.sky);
	c.free = { on: true, ...copy(look.free), ...(mine && { mine }), ...(tint && { tint }) };
	if (look.sky && !c.sky) c.sky = look.sky;
}
export function applyMine(c: Config) {
	const mine = c.free?.mine;
	if (mine) c.free = { ...c.free, font: undefined, shadow: undefined, ...copy(mine), on: true };
}
/** Zurück zur festen Anordnung, die eigene bleibt gemerkt */
export function applyStandard(c: Config) {
	if (!c.free) return;
	const mine = keep(c);
	if (c.free.tint && c.sky === 'live') delete c.sky;
	c.free = { ...c.free, on: false, tint: undefined, ...(mine && { mine }) };
}

const round = (n: number) => Math.round(n * 10) / 10;
const between = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
/** Das Teil bleibt mit seinem Halt auf der Karte, sonst fände man es nicht wieder */
export const place = (x: number, y: number) => ({ x: round(between(x, 0, 100)), y: round(between(y, 0, 100)) });
export const resize = (part: Part, size: number) => Math.round(between(size, smallest(part), largest(part)));
export const widen = (w: number) => round(between(w, 10, 100));

/** Nächste Hilfslinie: um wie viel verschieben und wo liegt sie? */
export function snap(edges: number[], lines: number[], reach: number): { by: number; line: number } | undefined {
	let best: { by: number; line: number } | undefined;
	for (const line of lines) for (const edge of edges) if (Math.abs(line - edge) <= reach && (!best || Math.abs(line - edge) < Math.abs(best.by))) best = { by: line - edge, line };
	return best;
}
/** Halt wechseln, ohne dass das Teil springt. `left` und `width` in Prozent. */
export const anchorAt = (align: string | undefined, left: number, width: number) => round(between(align === 'right' ? left + width : align === 'center' ? left + width / 2 : left, 0, 100));
