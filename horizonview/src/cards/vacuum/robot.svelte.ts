import type { HassEntity } from 'home-assistant-js-websocket';
import { app } from '$lib/app.svelte';
import { ha, type EntityEntry } from '$lib/ha/ha.svelte';
import { t } from '$lib/i18n';
import { matesOf, plainKey } from '../device';
import { number } from '$lib/ha/format';
import { brandOf, wearOf, type Wear } from './brands';

/**
 * Viele Sauger hängen an der Cloud des Herstellers und sind dort immer wieder kurz weg, bei Dreame z. B. mit Fehler 80001.
 * Home Assistant verwirft Befehle an ein nicht erreichbares Gerät ohne Meldung. Deshalb zeigt die Karte solange den letzten
 * Stand und schickt Befehle erst, wenn der Sauger wieder da ist.
 */
export const away = (id: string) => ha.get(id)?.state === 'unavailable';

/** Entität des Saugers. Während eines Aussetzers der letzte Stand, sonst nur, was es gerade wirklich gibt. */
export function read(robot: string, id: string | undefined): HassEntity | undefined {
	const e = ha.get(id);
	if (e && e.state !== 'unavailable') return e;
	const [own, main] = [ha.before(id), ha.before(robot)];
	// Was schon vorher fehlte, war nicht wegen des Aussetzers weg
	return away(robot) && own && main && Math.abs(own.at - main.at) < 10_000 ? own.entity : undefined;
}

interface Order {
	key: string;
	label: string;
	run: () => Promise<unknown>;
	until: number;
}
/** Länger soll kein Befehl liegen bleiben, sonst fährt der Sauger los, wenn niemand mehr damit rechnet */
export const PATIENCE = 3 * 60_000;
export const waiting = $state<Record<string, Order[]>>({});
const timers = new Map<string, ReturnType<typeof setInterval>>();

export const cancel = (robot: string, key: string) => (waiting[robot] = (waiting[robot] ?? []).filter((o) => o.key !== key));

/** Sofort schicken oder vormerken. Gleicher `key` ersetzt: Von „Start“ und „Zur Station“ gilt nur das Letzte. */
export async function order(robot: string, key: string, label: string, run: () => Promise<unknown>) {
	if (!away(robot)) return void (await run());
	waiting[robot] = [...(waiting[robot] ?? []).filter((o) => o.key !== key), { key, label, run, until: Date.now() + PATIENCE }];
	if (timers.has(robot)) return;
	let seen = 0;
	timers.set(
		robot,
		setInterval(async () => {
			const list = waiting[robot] ?? [];
			seen = away(robot) ? 0 : seen + 1;
			// Einen Moment warten, bis auch die Einstellungen wieder da sind
			if (list.length && seen === 0) {
				const late = list.filter((o) => o.until < Date.now());
				if (late.length) {
					waiting[robot] = list.filter((o) => !late.includes(o));
					app.say(t('Der Sauger war zu lange nicht erreichbar. Nicht gesendet: {names}', { names: late.map((o) => o.label).join(', ') }), true);
				}
				return;
			}
			if (list.length && seen < 2) return;
			clearInterval(timers.get(robot));
			timers.delete(robot);
			waiting[robot] = [];
			// Einstellungen vor dem Losfahren
			for (const o of [...list].sort((a, b) => Number(a.key === 'move') - Number(b.key === 'move'))) await o.run();
		}, 1000)
	);
}

/** Aussetzer aus dem Verlauf: wie oft und zusammen wie viele Minuten */
export function outages(rows: { s: string; lu: number }[], end: number): { count: number; minutes: number } {
	let [count, seconds] = [0, 0];
	rows.forEach((r, i) => {
		if (r.s !== 'unavailable') return;
		if (rows[i - 1]?.s !== 'unavailable') count++;
		seconds += (rows[i + 1]?.lu ?? end / 1000) - r.lu;
	});
	return { count, minutes: Math.round(seconds / 60) };
}

export interface Room {
	/** Nummer beim Sauger oder Kennung des Raums in Home Assistant */
	id: number | string;
	name: string;
	icon?: string;
}
/** Räume der gewählten Karte: aus der Kartenkamera oder vom Sauger selbst (Dreame) */
export function roomsOf(camera: HassEntity | undefined, robot: HassEntity | undefined): Room[] {
	const all = (camera?.attributes.rooms ?? {}) as Record<string, any>;
	const own = (robot?.attributes.rooms ?? {}) as Record<string, any>;
	const list: any[] = Object.values(all).some((r: any) => r?.room_id != null) ? Object.values(all) : Array.isArray(own[robot?.attributes.selected_map]) ? own[robot!.attributes.selected_map] : [];
	return list
		.filter((r) => (r?.room_id ?? r?.id) != null && r.name)
		.map((r) => ({ id: Number(r.room_id ?? r.id), name: String(r.name), icon: r.icon as string | undefined }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

export const baseOf = (id: unknown) => String(id ?? '').replace(/^vacuum\./, '');

/** Wie andere Integrationen dasselbe nennen, z. B. Roborock und Ecovacs. Links steht der Name bei Dreame. */
const ALIASES: Record<string, string[]> = {
	// Einstellungen
	cleaning_mode: ['work_mode', 'robot_cleaner_cleaning_type', 'vacuum_mode'], mop_pad_humidity: ['water_level', 'mop_intensity', 'water_flow', 'water_amount', 'robot_cleaner_water_spray_level', 'vacuum_cistern'],
	cleaning_route: ['mop_mode', 'cleaning_intensity', 'cleaning_pattern', 'robot_cleaner_driving_mode'], selected_map: ['active_map', 'map_select'], auto_empty_mode: ['dust_collection_mode', 'auto_empty', 'vacuum_collection'], drying_time: ['drying_mode', 'dry_duration'], self_clean_frequency: ['wash_frequency_mode'],
	// Werte
	cleaned_area: ['cleaning_area', 'stats_area', 'current_clean_area', 'clean_area'], cleaning_time: ['stats_time', 'current_clean_time', 'clean_time'], cleaning_progress: ['clean_percent', 'clean_progress'], cleaning_history: ['last_clean_end', 'last_clean_timestamp', 'last_mission'],
	total_cleaned_area: ['total_cleaning_area', 'total_stats_area', 'total_clean_area'], total_cleaning_time: ['total_stats_time', 'total_clean_time'], cleaning_count: ['total_cleaning_count', 'total_stats_cleanings', 'total_clean_count', 'total_cleaning_times', 'total_missions'], drying_left: ['mop_drying_remaining_time'],
	// Knöpfe und Schalter der Station
	start_auto_empty: ['empty_dustbin', 'station_action_empty_dustbin', 'empty_dust_bin', 'dust_emptying'], self_clean: ['station_action_wash_mop', 'wash_mop', 'mop_washing'], manual_drying: ['station_action_dry_mop', 'dry_mop', 'mop_drying'], base_station_cleaning: ['station_action_clean_base'],
	// Verschleiß
	main_brush_left: ['lifespan_brush', 'lifespan_main_brush', 'main_brush_time_left', 'main_brush_remaining', 'rolling_brush_remaining', 'main_brush_life', 'rolling_brush_life'], side_brush_left: ['lifespan_side_brush', 'side_brush_time_left', 'side_brush_remaining', 'side_brush_life'], filter_left: ['lifespan_filter', 'filter_time_left', 'filter_remaining', 'filter_life'],
	sensor_dirty_left: ['sensor_time_left', 'sensor_remaining', 'sensors_remaining', 'sensor_life'], mop_pad_left: ['lifespan_round_mop', 'mop_life_time_left', 'mop_remaining', 'duster_cloth_life'], strainer_left: ['strainer_time_left', 'lifespan_strainer'], dock_brush_left: ['cleaning_brush_time_left'], dust_bag_left: ['lifespan_dust_bag', 'dust_bag_remaining'], contacts_left: ['charging_contacts_remaining'],
	reset_main_brush: ['reset_main_brush_consumable', 'reset_lifespan_brush', 'reset_vacuum_main_brush', 'main_brush_reset', 'reset_roll_brush', 'reset_rolling_brush'], reset_side_brush: ['reset_side_brush_consumable', 'reset_lifespan_side_brush', 'reset_vacuum_side_brush', 'side_brush_reset', 'reset_edge_brush'], reset_filter: ['reset_air_filter_consumable', 'reset_lifespan_filter', 'reset_vacuum_filter', 'filter_reset'],
	reset_sensor: ['reset_sensor_consumable', 'reset_vacuum_sensor_dirty', 'sensor_reset', 'reset_sensors'], reset_mop_pad: ['reset_lifespan_round_mop', 'reset_mop', 'reset_duster_cloth'], reset_strainer: ['reset_dock_strainer_consumable', 'reset_lifespan_strainer'], reset_dock_brush: ['reset_dock_cleaning_brush_consumable'], reset_dust_bag: ['reset_lifespan_dust_bag'], reset_contacts: ['charging_contacts_reset'],
	error: ['vacuum_error'], battery_level: ['battery'], dnd: ['dnd_switch']
};
/** Entität des Saugers für einen Zweck: erst über den Namen, sonst über das Gerät. So darf der Sauger umbenannt sein. */
export function partOf(robot: string, domain: string, key: string): string {
	const direct = `${domain}.${baseOf(robot)}_${key}`;
	if (ha.registry.has(direct) || ha.get(direct)) return direct;
	const mates = matesOf(robot, ha.registry).filter((e) => e.entity_id.startsWith(`${domain}.`));
	const names = [key, ...(ALIASES[key] ?? [])];
	const search = (test: (e: EntityEntry, name: string) => boolean) => names.flatMap((name) => mates.find((e) => test(e, name)) ?? [])[0]?.entity_id;
	return search((e, name) => e.translation_key === name) ?? search((e, name) => [e.unique_id, e.entity_id].some((x) => plainKey(x ?? '').endsWith(`_${name}`) && !/(^|_)(total|last|reset)_$/.test(plainKey(x ?? '').slice(0, -name.length)))) ?? direct;
}
export function mapOf(id: string, own?: string): string {
	if (own) return own;
	const direct = `camera.${baseOf(id)}_map`;
	if (ha.get(direct)) return direct;
	// Roborock und andere legen je Stockwerk ein Bild an, das erste genügt
	const pictures = matesOf(id, ha.registry).filter((e) => /^(image|camera)\./.test(e.entity_id) && ha.get(e.entity_id));
	return (pictures.find((e) => /(^|_)(map|karte)(_|$)/.test(`${e.translation_key ?? ''}_${plainKey(e.entity_id)}`)) ?? pictures[0])?.entity_id ?? '';
}

/** Was der Sauger laut Home Assistant kann. Sagt er nichts dazu, gilt alles. */
export const CAN = { pause: 4, stop: 8, home: 16, locate: 512 };
export const can = (e: HassEntity | undefined, what: keyof typeof CAN) => !Number(e?.attributes.supported_features) || Boolean(Number(e!.attributes.supported_features) & CAN[what]);
const platformOf = (robot: string) => ha.registry.get(robot)?.platform;
/** Was eine Taste der Station auslöst: meist ein Knopf, bei Roborock ein Schalter */
export function stationOf(robot: string, key: string): string {
	const button = partOf(robot, 'button', key);
	if (read(robot, button) || !brandOf(platformOf(robot)).switches) return button;
	const toggle = partOf(robot, 'switch', key);
	return read(robot, toggle) ? toggle : button;
}
/** Rest eines Teils in Worten: Prozent oder Stunden */
export const wearText = (w: Wear) => (w.percent !== undefined ? `${number(w.percent, 0)} %` : t('noch {n} h', { n: number(w.hours!, 0) }));
/** Roomba hat für die Dauer keinen Sensor, sie steht in ihm selbst. Die Fläche käme ohne Einheit und fehlt deshalb. */
export const ownTime = (e: HassEntity | undefined) => (typeof e?.attributes.cleaning_time === 'number' ? `${number(e.attributes.cleaning_time, 0)} min` : undefined);
export const pressStation = (id: string) => app.call(id.startsWith('switch.') ? 'switch.toggle' : 'button.press', {}, { entity_id: id });
/** Verschleiß aller Teile, die dieser Sauger kennt. `own`: eigene Lebensdauer in Stunden je Teil. */
export function wornOf(robot: string, own: { part?: string; hours?: number }[] = []) {
	const model = ha.devices.get(ha.registry.get(robot)?.device_id ?? '')?.model;
	return PARTS.flatMap(([key, name, reset]) => {
		const id = partOf(robot, 'sensor', key);
		const wear = wearOf(key, read(robot, id), { platform: platformOf(robot), model, key: ha.registry.get(id)?.translation_key }, Number(own.find((x) => x.part === key)?.hours) || undefined);
		return wear ? [{ key, id, name, wear, reset: partOf(robot, 'button', reset) }] : [];
	});
}
const CLEAN_AREA = 16384;
/** Räume aus Home Assistant selbst: gibt es, wenn dort jedem Raum sein Teil der Saugerkarte zugeordnet ist */
export function areaRooms(robot: string): Room[] {
	if (!(Number(ha.get(robot)?.attributes.supported_features ?? 0) & CLEAN_AREA)) return [];
	const known = (ha.registry.get(robot)?.options?.vacuum?.area_mapping ?? {}) as Record<string, unknown[]>;
	return ha.areas.filter((a) => known[a.area_id]?.length).map((a) => ({ id: a.area_id, name: a.name, icon: a.icon || undefined })).sort((a, b) => a.name.localeCompare(b.name));
}
/** Räume des Saugers, die sich auch wirklich starten lassen */
export function roomsFor(robot: string, camera: HassEntity | undefined, own: HassEntity | undefined): Room[] {
	const platform = platformOf(robot);
	const brand = brandOf(platform);
	if (brand.rooms) {
		// Zugeordnete Bereiche haben die schöneren Namen
		const areas = areaRooms(robot);
		return areas.length ? areas : brand.rooms(own?.attributes ?? {}).sort((a, b) => a.name.localeCompare(b.name));
	}
	const direct = !platform || brand.clean ? roomsOf(camera, own) : [];
	return direct.length ? direct : areaRooms(robot);
}
/** Befehl für die gewählten Räume, je nach Marke */
export function cleanCall(robot: string, picked: (number | string)[], repeats: number): [service: string, data: Record<string, unknown>] {
	const platform = platformOf(robot);
	if (picked.some((r) => typeof r === 'string') && platform !== 'sharkiq') return ['vacuum.clean_area', { cleaning_area_id: picked }];
	return (brandOf(platform).clean ?? brandOf('dreame_vacuum').clean!)(picked, repeats);
}

export const SETTINGS: [string, string][] = [
	['cleaning_mode', 'Art'], ['suction_level', 'Saugkraft'], ['mop_pad_humidity', 'Wasser'], ['cleaning_route', 'Weg'], ['cleangenius', 'CleanGenius'], ['selected_map', 'Karte'],
	['self_clean_frequency', 'Mopp waschen'], ['washing_mode', 'Waschgang'], ['water_temperature', 'Wassertemperatur'], ['drying_time', 'Trockenzeit'], ['auto_empty_mode', 'Staub absaugen'], ['carpet_cleaning', 'Teppich']
];
export const VALUES: [string, string][] = [
	['current_room', 'Raum'], ['cleaned_area', 'Fläche'], ['cleaning_time', 'Dauer'], ['cleaning_progress', 'Fortschritt'], ['cleaning_history', 'Zuletzt gereinigt'],
	['total_cleaned_area', 'Fläche gesamt'], ['total_cleaning_time', 'Dauer gesamt'], ['cleaning_count', 'Reinigungen'], ['drying_left', 'Trocknet noch']
];
export const BUTTONS: [string, string, string][] = [
	['locate', 'Suchen', 'mdi:map-marker-question'], ['start_auto_empty', 'Staub absaugen', 'mdi:delete-empty-outline'], ['self_clean', 'Mopp waschen', 'mdi:washing-machine'],
	['manual_drying', 'Mopp trocknen', 'mdi:hair-dryer-outline'], ['base_station_cleaning', 'Station reinigen', 'mdi:home-heart'], ['empty_water_tank', 'Wassertank leeren', 'mdi:water-off-outline']
];
export const PARTS: [string, string, string][] = [
	['main_brush_left', 'Hauptbürste', 'reset_main_brush'], ['side_brush_left', 'Seitenbürste', 'reset_side_brush'], ['filter_left', 'Filter', 'reset_filter'], ['sensor_dirty_left', 'Sensoren', 'reset_sensor'], ['mop_pad_left', 'Mopp', 'reset_mop_pad'],
	['dust_bag_left', 'Staubbeutel', 'reset_dust_bag'], ['strainer_left', 'Sieb der Station', 'reset_strainer'], ['dock_brush_left', 'Bürste der Station', 'reset_dock_brush'], ['contacts_left', 'Ladekontakte', 'reset_contacts']
];

const FINE = /^(installed|active|disabled|enabled|no_warning|no_error|none|ok|0|null|idle|unknown|unavailable)$/;
const CHECKS: [string, string][] = [
	['clean_water_tank_status', 'Frischwasser prüfen'], ['dirty_water_tank_status', 'Schmutzwasser prüfen'], ['dust_bag_status', 'Staubbeutel prüfen'], ['detergent_status', 'Reinigungsmittel prüfen'], ['low_water_warning', 'Wasser nachfüllen']
];
/** Melder, die bei „an“ etwas brauchen */
const FLAGS: [string, string][] = [['clean_box_empty', 'Frischwasser prüfen'], ['dirty_box_full', 'Schmutzwasser prüfen'], ['clean_fluid_empty', 'Reinigungsmittel prüfen'], ['water_shortage', 'Wasser nachfüllen'], ['bin_full', 'Staubbehälter leeren']];
/** Was gerade Aufmerksamkeit braucht. `text` ist der Fehler in den Worten des Saugers. */
export function alertsOf(get: (key: string) => string | undefined, on: (key: string) => boolean = () => false): { key: string; name: string; text?: string; flag?: boolean }[] {
	const bad = (key: string) => {
		const s = get(key)?.toLowerCase().replace(/\s+/g, '_');
		return s !== undefined && s !== '' && !FINE.test(s) ? s : undefined;
	};
	const [error, dock] = [bad('error'), bad('dock_error')];
	return [...(error ? [{ key: 'error', name: 'Störung', text: error }] : []), ...(dock ? [{ key: 'dock_error', name: 'Station', text: dock }] : []), ...CHECKS.filter(([key]) => bad(key)).map(([key, name]) => ({ key, name })), ...FLAGS.filter(([key]) => on(key)).map(([key, name]) => ({ key, name, flag: true }))];
}
