import type { Live } from './live';

/** Was die Lichtpunkte zeigen. Mehrere Einträge laufen nacheinander. */
export interface Item {
	/** mitgeliefertes Motiv oder `clock` */
	motif?: string;
	text?: string;
	icon?: string;
	/** Adresse des eigenen Bilds */
	image?: string;
	/** dasselbe Bild, freigestellt: Durchsichtiges zählt nicht zum Motiv */
	cut?: string;
	mode?: Mode;
	/** Schwelle 0 bis 90, schwächere Stellen fallen weg */
	level?: number;
	count?: number;
	/** Am Ende das echte Foto einblenden */
	photo?: boolean;
}
export type Mode = 'auto' | 'edge' | 'contrast' | 'color' | 'bright' | 'dark';
export type Enter = 'sphere' | 'swirl' | 'rain' | 'scan' | 'galaxy' | 'wave' | 'burst';
export type Leave = 'scatter' | 'fall' | 'wind' | 'hole' | 'fade' | 'stay';
export type Direction = 'horizontal' | 'vertical' | 'diagonal' | 'radial';

/** Bereiche der Einstellungen. Gezeigt wird nur der gewählte, `mix` spielt mehrere nacheinander. */
export const AREAS = ['motif', 'image', 'text', 'icon', 'clock'] as const;
export type Area = (typeof AREAS)[number];

export interface Fx {
	/** `live`: passend zur Lage im Haus, siehe `live.ts` */
	show?: Area | 'mix' | 'live';
	live?: Live;
	/** Inhalt je Bereich. Beim Umschalten geht nichts verloren. */
	one?: Partial<Record<Area, Item>>;
	/** Reihenfolge für `mix` */
	items?: Item[];
	/** ohne Angabe die Lichtkugel, `mix`: jedes Mal eine andere */
	enter?: Enter | 'mix';
	leave?: Leave | 'mix';
	/** So viele Sekunden bleibt ein Motiv stehen */
	hold?: number;
	colors?: string[];
	direction?: Direction;
	/** Eigene Bilder in ihren echten Farben */
	real?: boolean;
	/** Größe der Punkte in Prozent */
	size?: number;
}

export const ENTER: [Enter | 'mix', string][] = [['sphere', 'Lichtkugel'], ['swirl', 'Wirbel'], ['rain', 'Lichtregen'], ['scan', 'Lichtstrahl zeichnet'], ['galaxy', 'Galaxie'], ['wave', 'Aus den Wellen'], ['burst', 'Urknall'], ['mix', 'Jedes Mal anders']];
export const LEAVE: [Leave | 'mix', string][] = [['scatter', 'Zerstreuen'], ['fall', 'Wie Sand zerfallen'], ['wind', 'Vom Wind verweht'], ['hole', 'Schwarzes Loch'], ['fade', 'Verglimmen'], ['stay', 'Stehen bleiben oder verwandeln'], ['mix', 'Jedes Mal anders']];
export const MODES: [Mode, string][] = [['auto', 'Automatisch'], ['edge', 'Konturen'], ['contrast', 'Kontrast zum Rand'], ['color', 'Kräftige Farben'], ['bright', 'Helle Flächen'], ['dark', 'Dunkle Flächen']];
export const COLORS = ['#06f6dc', '#15d9ff', '#1262ff'];
export const THEMES: [string, string[]][] = [['Horizon', COLORS], ['Aurora', ['#12ff96', '#36baff', '#ac36ff']], ['Neon', ['#ff1988', '#ac32ff', '#265cff']], ['Sonnenuntergang', ['#ffe257', '#ff6711', '#fa125b']], ['Gold', ['#f68517', '#fff298', '#ffab26']], ['Eis', ['#668dfc', '#ffffff', '#76fdff']]];
export const HOLD = 6;
export const COUNT = 8000;
export const LEVEL = 15;

export const kindOf = (i: Item) => (i.motif ? 'motif' : i.text !== undefined ? 'text' : i.icon !== undefined ? 'icon' : 'image');
export const areaOf = (i: Item): Area => (i.motif === 'clock' ? 'clock' : kindOf(i));
const usable = (i: Item | undefined): i is Item => Boolean(i && (i.motif || i.text?.trim() || i.icon || i.image));

/** Welcher Bereich gilt. Aus 0.9.29 gibt es nur eine gemischte Liste: Wer ein eigenes Bild hat, will dieses sehen. */
export function showOf(fx: Fx | undefined): Area | 'mix' {
	if (fx?.show === 'live') return 'motif';
	if (fx?.show) return fx.show;
	const items = (fx?.items ?? []).filter(usable);
	if (!items.length) return 'motif';
	if (items.length === 1) return areaOf(items[0]);
	return items.some((i) => i.image) ? 'image' : 'mix';
}
const stored = (fx: Fx | undefined, area: Area) => fx?.one?.[area] ?? fx?.items?.find((i) => areaOf(i) === area);
export const singleOf = (fx: Fx | undefined, area: Area): Item | undefined => (area === 'clock' ? { motif: 'clock' } : (stored(fx, area) ?? (area === 'motif' ? { motif: 'eye' } : area === 'icon' ? { icon: 'mdi:heart' } : undefined)));
/** Was schon ausgesucht ist, als Anfang für den Wechsel */
export const chosen = (fx: Fx | undefined): Item[] => AREAS.map((a) => stored(fx, a)).filter(usable);
/** Einträge, die es zu zeigen gibt. Fehlt im gewählten Bereich noch etwas, bleibt es leer statt etwas anderes zu zeigen. */
export function itemsOf(fx: Fx | undefined): Item[] {
	const show = showOf(fx);
	return (show === 'mix' ? (fx?.items ?? []) : [singleOf(fx, show)]).filter(usable);
}
