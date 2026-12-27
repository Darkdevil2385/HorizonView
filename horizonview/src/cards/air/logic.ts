import type { HassEntity } from 'home-assistant-js-websocket';
import type { EntityEntry } from '$lib/ha/ha.svelte';
import { domainOf, isGone } from '$lib/ha/format';
import type { Config } from '$lib/types';

/** Raumluft: Räume finden, bewerten und sagen, ob Lüften jetzt hilft */

export type Measure = 'temperature' | 'humidity' | 'co2' | 'pm' | 'voc';
export interface AirRoom extends Partial<Record<Measure, string>> {
	key: string;
	name: string;
	/** Fensterkontakte im selben Raum */
	windows: string[];
}
export interface Home {
	all: HassEntity[];
	entry: (id: string) => EntityEntry | undefined;
	areas: { area_id: string; name: string }[];
	deviceName?: (id: string) => string | undefined;
}
const CLASS: Record<string, Measure> = { temperature: 'temperature', humidity: 'humidity', carbon_dioxide: 'co2', pm25: 'pm', volatile_organic_compounds: 'voc', volatile_organic_compounds_parts: 'voc' };
/** Steht draußen, steckt in einem Gerät oder ist errechnet */
const NOT = /aussen|außen|outdoor|outside|balkon|terrasse|garten|garden|taupunkt|dew_?point|gefuhlt|gefühlt|feels|apparent|wetter|weather|k(ue|ü|u)hl|gefrier|fridge|freezer|cpu|chip|prozessor|processor|vorlauf|r(ue|ü|u)cklauf|boiler|warmwasser|ofen|oven|batter|akku|device_temp|ger(ae|ä|a)tetemp|(^|[^a-zäöü])soll|target|(?<!dach)boden|soil|pool/i;
const WEATHER = /^(met|met_eireann|openweathermap|accuweather|dwd_weather|meteo_france|buienradar|tomorrowio|pirateweather|open_meteo|nws)$/;

/** Räume mit Fühlern für Feuchte oder CO₂. Ein Thermometer allein sagt nichts über die Luft. */
export function findRooms(home: Home): AirRoom[] {
	type Found = { device: Map<string, AirRoom>; windows: string[] };
	const seen = new Map<string, Found>();
	const spot = (e: HassEntity) => {
		const entry = home.entry(e.entity_id);
		return { area: entry?.area_id ?? '', device: entry?.device_id ?? e.entity_id };
	};
	for (const e of [...home.all].sort((a, b) => a.entity_id.localeCompare(b.entity_id))) {
		const entry = home.entry(e.entity_id);
		if (entry?.hidden_by || WEATHER.test(entry?.platform ?? '')) continue;
		const domain = domainOf(e.entity_id);
		const cls = String(e.attributes.device_class ?? '');
		const { area, device } = spot(e);
		const window = area && ((domain === 'binary_sensor' && cls === 'window') || (domain === 'cover' && cls === 'window'));
		const what = domain === 'sensor' ? CLASS[cls] : undefined;
		const climate = domain === 'climate' && typeof e.attributes.current_humidity === 'number';
		if (!window && !what && !climate) continue;
		if (what && NOT.test(`${e.entity_id} ${e.attributes.friendly_name ?? ''}`)) continue;
		// Ohne Raum in Home Assistant steht jedes Gerät für sich
		const key = area || device;
		const room: Found = seen.get(key) ?? { device: new Map(), windows: [] };
		seen.set(key, room);
		if (window) {
			room.windows.push(e.entity_id);
			continue;
		}
		const own: AirRoom = room.device.get(device) ?? { key, name: '', windows: [] };
		room.device.set(device, own);
		if (what) own[what] ??= e.entity_id;
		else if (climate) {
			own.humidity ??= e.entity_id;
			own.temperature ??= e.entity_id;
		}
	}
	const out: AirRoom[] = [];
	for (const [key, { device, windows }] of seen) {
		const all = [...device.entries()];
		// Fühler vor Thermostat: Der sitzt oft am Heizkörper
		const rank = (r: AirRoom) => (r.humidity?.startsWith('sensor.') ? 0 : r.co2 ? 1 : 2);
		const list = all.map(([, r]) => r).sort((a, b) => rank(a) - rank(b));
		const main = list.find((r) => r.humidity || r.co2);
		if (!main) continue;
		const take = (m: Measure) => main[m] ?? list.find((r) => r[m]?.startsWith('sensor.'))?.[m] ?? list.find((r) => r[m])?.[m];
		const area = home.areas.find((a) => a.area_id === key)?.name;
		const id = main.humidity ?? main.co2!;
		const name = area ?? home.deviceName?.(home.entry(id)?.device_id ?? '') ?? shortName(home.all.find((e) => e.entity_id === id));
		const room: AirRoom = { key, name, windows };
		for (const m of ['temperature', 'humidity', 'co2', 'pm', 'voc'] as Measure[]) if (take(m)) room[m] = take(m);
		out.push(room);
	}
	return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
/** „Bad Luftfeuchtigkeit“ → „Bad“ */
export const shortName = (e: HassEntity | undefined) => {
	const full = String(e?.attributes.friendly_name ?? e?.entity_id.split('.')[1] ?? '');
	return full.replace(/[\s_-]*(relative )?(luft)?(feuchtigkeit|feuchte|humidity|co2|co₂|kohlendioxid|carbon dioxide)$/i, '').trim() || full;
};

/** Eigene Räume aus der Karte, sonst die gefundenen */
export function roomsOf(c: Config, home: Home): AirRoom[] {
	const own = ((c.rooms ?? []) as Config[]).filter((r) => r.humidity || r.co2 || r.temperature);
	const found = own.length ? own.map((r, i): AirRoom => ({ key: String(r.humidity || r.co2 || r.temperature || i), name: r.name || shortName(home.all.find((e) => e.entity_id === (r.humidity || r.co2 || r.temperature))), temperature: r.temperature || undefined, humidity: r.humidity || undefined, co2: r.co2 || undefined, pm: r.pm || undefined, windows: ((r.windows ?? []) as string[]).filter(Boolean) })) : findRooms(home);
	const only = (c.only ?? []) as string[];
	// Reihenfolge wie angetippt
	return own.length || !only.length ? found : only.map((key) => found.find((r) => r.key === key)).filter((r) => r !== undefined);
}

const celsius = (value: number, unit: unknown) => (String(unit ?? '').includes('F') ? ((value - 32) * 5) / 9 : value);
export function measured(e: HassEntity | undefined, what: Measure): number | undefined {
	if (!e || isGone(e)) return undefined;
	const raw = domainOf(e.entity_id) === 'climate' ? (what === 'humidity' ? e.attributes.current_humidity : e.attributes.current_temperature) : e.state;
	const value = typeof raw === 'number' ? raw : Number.parseFloat(raw);
	return Number.isFinite(value) ? value : undefined;
}

/** Sättigungsdampfdruck in hPa nach Magnus, für Luft über Wasser */
const full = (t: number) => 6.112 * Math.exp((17.62 * t) / (243.12 + t));
/** Gramm Wasser je Kubikmeter Luft: Nur so lassen sich drinnen und draußen vergleichen */
export const water = (temp: number, humidity: number) => (216.7 * (humidity / 100) * full(temp)) / (273.15 + temp);
/**
 * Feuchte direkt an einer kühlen Stelle der Außenwand. `wall` ist der Anteil, den die Wand von der Wärme hält:
 * 0,7 ist nach DIN 4108-2 das Mindeste an der ungünstigsten Stelle, die meisten Wände sind besser. Bleibt es dort über 80 %, kann Schimmel wachsen.
 */
export function atWall(temp: number, humidity: number, outside: number, wall: number): number {
	const surface = outside >= temp ? temp : outside + wall * (temp - outside);
	return Math.min(100, (humidity * full(temp)) / full(surface));
}
export const WALLS: Record<string, number> = { '': 0.8, good: 0.9, old: 0.65 };

export type Level = 0 | 1 | 2;
export type Say = 'open' | 'close' | 'air' | 'dryer' | 'mould' | 'wetter' | 'damp' | 'dry' | 'dust' | 'good' | 'none';
export interface Air {
	room: AirRoom;
	temperature?: number;
	/** Einheit des Thermometers */
	unit: string;
	humidity?: number;
	co2?: number;
	pm?: number;
	voc?: number;
	vocUnit?: string;
	/** Feuchte an der Außenwand in Prozent, geschätzt */
	wall?: number;
	open: boolean;
	levels: Partial<Record<'humidity' | 'co2' | 'pm' | 'wall', Level>>;
	level: Level;
	say: Say;
}
export interface Outdoor {
	temperature?: number;
	humidity?: number;
}
const num = (v: unknown, start: number) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? start : Number(v));

export function rate(room: AirRoom, get: (id: string | undefined) => HassEntity | undefined, outdoor: Outdoor, c: Config = {}): Air {
	const read = (m: Measure) => measured(get(room[m]), m);
	const [temperature, humidity, co2, pm, voc] = [read('temperature'), read('humidity'), read('co2'), read('pm'), read('voc')];
	const thermo = get(room.temperature);
	const unit = String(thermo?.attributes.unit_of_measurement ?? thermo?.attributes.temperature_unit ?? '°C');
	const warm = temperature === undefined ? undefined : celsius(temperature, unit);
	const [low, high] = [num(c.humFrom, 40), num(c.humTo, 60)];
	const limit = num(c.co2From, 1000);

	const levels: Air['levels'] = {};
	const wall = warm !== undefined && humidity !== undefined && outdoor.temperature !== undefined ? atWall(warm, humidity, outdoor.temperature, WALLS[c.walls ?? ''] ?? WALLS['']) : undefined;
	if (humidity !== undefined) levels.humidity = humidity > high + 10 || humidity < low - 10 ? 2 : humidity > high || humidity < low ? 1 : 0;
	// Hygienische Leitwerte des Umweltbundesamts: ab 1000 auffällig, ab 2000 nicht mehr hinnehmbar
	if (co2 !== undefined) levels.co2 = co2 >= limit * 2 ? 2 : co2 >= limit ? 1 : 0;
	// Tagesrichtwert der Weltgesundheitsorganisation: 15 µg/m³
	if (pm !== undefined) levels.pm = pm > 50 ? 2 : pm > 15 ? 1 : 0;
	if (wall !== undefined) levels.wall = wall >= 80 ? 2 : wall >= 75 ? 1 : 0;
	const level = Math.max(0, ...Object.values(levels)) as Level;

	const open = room.windows.some((id) => ['on', 'open'].includes(get(id)?.state ?? ''));
	const stale = Boolean(levels.co2);
	const damp = (humidity !== undefined && humidity > high) || Boolean(levels.wall);
	const inside = warm !== undefined && humidity !== undefined ? water(warm, humidity) : undefined;
	const outer = outdoor.temperature !== undefined && outdoor.humidity !== undefined ? water(outdoor.temperature, outdoor.humidity) : undefined;
	/** Ein Gramm Unterschied, sonst lüftet man für nichts */
	const helps = inside === undefined || outer === undefined ? undefined : inside - outer >= 1;
	const known = humidity !== undefined || co2 !== undefined || pm !== undefined;
	const say: Say = !known ? 'none'
		: open ? (stale || (damp && helps !== false) ? 'open' : damp ? 'wetter' : outdoor.temperature !== undefined && outdoor.temperature < 16 ? 'close' : 'good')
		: stale ? 'air'
		: levels.wall === 2 && helps !== false ? 'mould'
		: damp ? (helps === undefined ? 'damp' : helps ? 'dryer' : 'wetter')
		: humidity !== undefined && humidity < low ? 'dry'
		: levels.pm ? 'dust' : 'good';
	return { room, temperature, unit, humidity, co2, pm, voc, vocUnit: get(room.voc)?.attributes.unit_of_measurement, wall, open, levels, level, say };
}
/** Hilft es, jetzt ein Fenster aufzumachen? */
export const wantsAir = (a: Air) => ['air', 'dryer', 'mould', 'damp'].includes(a.say);

export const SAY: Record<Say, [title: string, why: string, icon: string]> = {
	open: ['Wird gelüftet', 'Das Fenster ist offen, die Luft wird besser.', 'mdi:window-open-variant'],
	close: ['Fenster kann zu', 'Die Luft ist gut genug.', 'mdi:window-closed-variant'],
	air: ['Jetzt lüften', 'Die Luft ist verbraucht.', 'mdi:window-open-variant'],
	dryer: ['Jetzt lüften', 'Drinnen ist es feucht, draußen trockener.', 'mdi:window-open-variant'],
	mould: ['Jetzt lüften', 'An kühlen Wänden sammelt sich Feuchte. Bleibt das so, droht Schimmel.', 'mdi:wall'],
	wetter: ['Lüften hilft gerade nicht', 'Draußen ist es genauso feucht oder feuchter.', 'mdi:window-closed-variant'],
	damp: ['Bitte lüften', 'Drinnen ist es feucht.', 'mdi:window-open-variant'],
	dry: ['Luft ist trocken', 'Nur kurz lüften, sonst wird es noch trockener.', 'mdi:water-off-outline'],
	dust: ['Feinstaub erhöht', 'Kerzen, Kochen oder Staub in der Luft.', 'mdi:blur'],
	good: ['Gute Luft', 'Hier ist alles in Ordnung.', 'mdi:leaf'],
	none: ['Keine Werte', 'Der Fühler meldet gerade nichts.', 'mdi:help-circle-outline']
};

/** Draußen: eigene Fühler vor dem Wetterdienst */
export function outdoorOf(c: Config, get: (id: string | undefined) => HassEntity | undefined, weather: string | undefined): Outdoor {
	const sky = get(weather);
	const t = get(c.outTemp);
	const own = measured(t, 'temperature');
	const temperature = own !== undefined ? celsius(own, t?.attributes.unit_of_measurement) : typeof sky?.attributes.temperature === 'number' ? celsius(sky.attributes.temperature, sky.attributes.temperature_unit) : undefined;
	return { temperature, humidity: measured(get(c.outHum), 'humidity') ?? (typeof sky?.attributes.humidity === 'number' ? sky.attributes.humidity : undefined) };
}
