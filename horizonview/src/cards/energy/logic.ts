/** Leistung aller Solaranlagen zusammen */
export function solarOf(config: Record<string, any>, watts: (id: string) => number | undefined): number | undefined {
	const all = [config.solar, ...((config.solarMore ?? []) as string[])].filter(Boolean).map(watts).filter((v) => v !== undefined);
	return all.length ? all.reduce((a, b) => a + b, 0) : undefined;
}

export interface Reading {
	solar?: number;
	/** Plus = lädt, Minus = entlädt */
	battery?: number;
	/** Plus = Bezug, Minus = Einspeisung */
	grid?: number;
	home?: number;
}

/**
 * Bringt die Sensoren auf einheitliche Vorzeichen.
 * Netz: entweder zwei Sensoren (Bezug und Einspeisung) oder einer mit Vorzeichen.
 */
export function balance(raw: { solar?: number; battery?: number; gridIn?: number; gridOut?: number; home?: number }, discharge = false): Reading {
	const solar = raw.solar === undefined ? undefined : Math.max(0, raw.solar);
	const battery = raw.battery === undefined ? undefined : discharge ? -raw.battery || 0 : raw.battery;
	const grid = raw.gridIn === undefined && raw.gridOut === undefined ? undefined : (raw.gridIn ?? 0) - (raw.gridOut ?? 0);
	const known = solar !== undefined || battery !== undefined || grid !== undefined;
	// Ohne eigenen Sensor ergibt sich der Verbrauch aus den übrigen
	const home = raw.home ?? (known ? Math.max(0, (solar ?? 0) + (grid ?? 0) - (battery ?? 0)) : undefined);
	return { solar, battery, grid, home };
}

/** Farbe je Quelle. Eigene Farben gelten in allen Ansichten und im Fenster. */
export const SOURCES: [key: string, name: string, color: string][] = [
	['solar', 'Solar', '#ffc45c'], ['grid', 'Netz', '#8fb4ff'], ['battery', 'Akku', '#5fdc9c'], ['home', 'Haus', ''], ['heatpump', 'Wärmepumpe', ''], ['wallbox', 'Wallbox', '']
];
export const colorKey = (key: string) => `color${key[0].toUpperCase()}${key.slice(1)}`;
export const ownColor = (config: Record<string, any>, key: string): string | undefined => config[colorKey(key)] || undefined;
export const colorOf = (config: Record<string, any>, key: string): string => ownColor(config, key) ?? SOURCES.find((s) => s[0] === key)?.[2] ?? '';

/** Darunter ist es Rauschen, in Watt */
export const limitOf = (config: Record<string, any>) => (config.limit === undefined || config.limit === '' ? 15 : Number(config.limit));

export interface FlowNode {
	key: string;
	id?: string;
	watts?: number;
	/** fließt gerade zur Mitte hin */
	inward: boolean;
	label: string;
}

/** Anteil des Verbrauchs, der gerade nicht aus dem Netz kommt */
export function selfShare({ home, grid }: Reading): number | undefined {
	if (!home || grid === undefined) return undefined;
	return Math.round(Math.min(1, Math.max(0, 1 - Math.max(0, grid) / home)) * 100);
}

/** Dauer eines Punktes auf der Linie in Sekunden: viel Leistung fließt schneller */
export const speed = (watts: number) => Math.max(0.9, Math.min(5, 5 - Math.log10(Math.max(10, Math.abs(watts))) * 1.05));
