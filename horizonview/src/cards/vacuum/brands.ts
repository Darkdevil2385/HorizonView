import type { HassEntity } from 'home-assistant-js-websocket';

/** Was sich je Marke unterscheidet. Der Schlüssel ist der Name der Integration in Home Assistant. */
type Id = number | string;
interface Brand {
	/** Räume, die der Sauger selbst nennt */
	rooms?: (attributes: Record<string, any>) => { id: Id; name: string }[];
	/** Befehl für einzelne Räume */
	clean?: (rooms: Id[], repeats: number) => [service: string, data: Record<string, unknown>];
	/** Lebensdauer der Teile in Stunden, wie sie der Hersteller nennt. Nur für Sauger, die Stunden statt Prozent melden. */
	life?: Record<string, number>;
	models?: [RegExp, Record<string, number>][];
	/** Zähler, die mitzählen statt herunter */
	used?: RegExp;
	/** Die Station wird über Schalter statt Knöpfe bedient */
	switches?: boolean;
}
const nice = (slug: string) => slug.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
const named = (list: unknown) => (Array.isArray(list) ? list.filter((r) => r?.id != null && r.name).map((r) => ({ id: Number(r.id), name: String(r.name) })) : []);
const segments = (rooms: Id[], repeat: number): [string, Record<string, unknown>] => ['vacuum.send_command', { command: 'app_segment_clean', params: [{ segments: rooms, repeat }] }];
const ROBOROCK = { main_brush_left: 300, side_brush_left: 200, filter_left: 150, sensor_dirty_left: 30 };

const BRANDS: Record<string, Brand> = {
	dreame_vacuum: { clean: (rooms, repeats) => ['dreame_vacuum.vacuum_clean_segment', { segments: rooms, repeats }] },
	roborock: { clean: segments, life: { ...ROBOROCK, strainer_left: 150, dock_brush_left: 300 }, used: /^(main_brush|side_brush|filter|sensor)_life$/, switches: true },
	xiaomi_miio: { clean: segments, life: ROBOROCK },
	ecovacs: {
		// Name → Nummer. Heißen zwei Räume gleich, steht dort eine Liste.
		rooms: (a) => (Array.isArray(a.rooms) ? [] : Object.entries((a.rooms ?? {}) as Record<string, unknown>).flatMap(([slug, id]) => [id].flat().map((x, i) => ({ id: Number(x), name: nice(slug) + (i ? ` ${i + 1}` : '') })))),
		clean: (rooms, cleanings) => ['vacuum.send_command', { command: 'spot_area', params: { rooms, cleanings } }]
	},
	// Hier zählt der Name, Nummern gibt es nicht
	sharkiq: { rooms: (a) => (Array.isArray(a.rooms) ? a.rooms : []).filter((x) => typeof x === 'string' && x).map((x) => ({ id: x, name: x })), clean: (rooms) => ['sharkiq.clean_room', { rooms }] },
	robovac_mqtt: {
		rooms: (a) => named(a.rooms),
		// Mit Durchgängen gelten eigene Einstellungen je Raum, darum nur auf Wunsch
		clean: (rooms, times) => ['vacuum.send_command', { command: 'room_clean', params: { room_ids: rooms, ...(times > 1 ? { clean_times: times } : {}) } }],
		life: { main_brush_left: 360, side_brush_left: 180, filter_left: 360, sensor_dirty_left: 60, mop_pad_left: 180 },
		models: [
			[/T2277/i, { main_brush_left: 360, side_brush_left: 250, filter_left: 200, dust_bag_left: 1440 }],
			[/T210M/i, { main_brush_left: 180, side_brush_left: 180, filter_left: 360, sensor_dirty_left: 120, mop_pad_left: 60 }],
			[/T2080/i, { main_brush_left: 180, side_brush_left: 180, filter_left: 60, sensor_dirty_left: 360, mop_pad_left: 60 }]
		]
	}
};
export const brandOf = (platform: string | undefined): Brand => BRANDS[platform ?? ''] ?? {};

const HOURS: Record<string, number> = { s: 1 / 3600, min: 1 / 60, h: 1, d: 24 };
export interface Wear {
	/** Was noch übrig ist, 0 bis 100. Fehlt, wenn die ganze Lebensdauer nicht bekannt ist. */
	percent?: number;
	/** Stunden, die noch bleiben. Fehlt bei Saugern, die Prozent melden. */
	hours?: number;
}
/** Verschleiß eines Teils. `own`: Lebensdauer aus den Einstellungen in Stunden. */
export function wearOf(part: string, entity: HassEntity | undefined, from: { platform?: string; model?: string | null; key?: string | null } = {}, own?: number): Wear | undefined {
	const value = Number.parseFloat(entity?.state ?? '');
	const unit = String(entity?.attributes.unit_of_measurement ?? '');
	if (!Number.isFinite(value)) return undefined;
	const share = (x: number) => Math.min(100, Math.max(0, x));
	if (unit === '%') return { percent: share(value) };
	if (!HOURS[unit]) return undefined;
	const brand = brandOf(from.platform);
	const full = own || brand.models?.find(([model]) => model.test(from.model ?? ''))?.[1][part] || brand.life?.[part];
	const counted = value * HOURS[unit];
	const used = Boolean(from.key && brand.used?.test(from.key));
	if (!full) return used ? undefined : { hours: Math.max(0, counted) };
	const hours = Math.max(0, used ? full - counted : counted);
	return { hours, percent: share((hours / full) * 100) };
}
/** Bald fällig: unter der Grenze in Prozent, ohne bekannte Lebensdauer die letzten zehn Stunden */
export const soon = (w: Wear, limit: number) => (w.percent !== undefined ? w.percent <= limit : limit >= 100 || (limit >= 0 && w.hours! <= 10));
