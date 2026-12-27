import type { HassEntity } from 'home-assistant-js-websocket';
import { isGone } from '$lib/ha/format';
import { devicesOf, fill, hoursOf, nameOfDevice, nice, type Pick, type Roles } from '../device';

/** Was ein Mähroboter außer Status und Knöpfen meldet, egal ob Husqvarna, Gardena, Worx, Mammotion oder Navimow */
export const ROLES: Roles = {
	battery: { in: ['sensor'], unit: /^%$/, is: [/(^|_)(battery|battery_percent|battery_level|akku|akkustand|batterie)$/], class: ['battery'], not: /cycle|temperature|health/ },
	error: { in: ['sensor'], is: [/(^|_)(error|error_code|last_error|fehler|storung|stoerung)$/, /(^|_)self_check$/], not: /time|count/ },
	reason: { in: ['sensor'], is: [/(^|_)restricted_reason$/, /(^|_)inactive_reason$/] },
	next: { in: ['sensor'], is: [/(^|_)next_(start|schedule)(_timestamp|_time)?$|nachster_(start|zeitplan)/] },
	progress: { in: ['sensor'], unit: /^%$/, is: [/(^|_)(daily_progress|progress|mowing_progress|fortschritt)$/], not: /firmware|update|battery/ },
	area: { in: ['sensor'], unit: /^(m²|ha|ft²)$/, is: [/(mowed|covered|completed|finished|current|daily|gemaht\w*)_?(area|flache)|(area|flache)_(mowed|today|gemaht|heute)/], not: /total|gesamt|lawn/ },
	left: { in: ['sensor'], is: [/(^|_)(left_time|remaining_time|time_left|restzeit)$/] },
	rain: { in: ['sensor'], is: [/rain_delay_remaining/] },
	place: { in: ['sensor'], is: [/(^|_)work_area$/, /(^|_)current_zone$/] },
	blades: { in: ['sensor'], unit: /^(s|min|h|d)$/, is: [/cutting_blade_usage_time|blade_runtime_current|blade_used_time|messer\w*(zeit|nutzung|dauer)/] },
	bladeLimit: { in: ['sensor', 'number'], unit: /^(s|min|h|d)$/, is: [/blade_used_warn_time/] },
	bladeReset: { in: ['button'], is: [/reset_(cutting_)?blade\w*time|messer\w*zuruck/] },
	confirm: { in: ['button'], is: [/confirm_error/] },
	edge: { in: ['button'], is: [/edge_?cut|kantenschnitt/] },
	zone: { in: ['select'], is: [/(^|_)zone$/] },
	height: { in: ['number'], is: [/(^|_)(cutting_height|blade_height|schnitthohe)$/], not: /zone|area/ },
	schedule: { in: ['switch'], is: [/(^|_)(enable_schedule|auto_schedule|schedule|zeitplan)$/] }
};
export const MOWER_KEYS = Object.keys(ROLES);

export const pick: Pick = {
	keys: ['mower', ...MOWER_KEYS],
	from: (_, ids, home) => {
		const mower = ids.find((id) => id.startsWith('lawn_mower.')) ?? ids.find((id) => id.startsWith('vacuum.'));
		return mower ? { mower, ...fill(ROLES, ids, home) } : {};
	},
	find: (home) =>
		[...devicesOf(home)].flatMap(([device, ids]) => (ids.some((id) => id.startsWith('lawn_mower.')) ? [{ device, name: nameOfDevice(home.device(device)), config: pick.from(device, ids, home) }] : []))
};

const STATE: Record<string, string> = {
	mowing: 'Mäht', docked: 'In der Station', paused: 'Pausiert', returning: 'Fährt zurück', error: 'Störung', idle: 'Bereit',
	edgecut: 'Mäht die Kante', zoning: 'Fährt zur Zone', searching_zone: 'Sucht die Zone', starting: 'Fährt los', rain_delayed: 'Wartet nach Regen', escaped_digital_fence: 'Hat den Bereich verlassen'
};
export const mowerState = (state: string) => STATE[state] ?? '';
export const MOWS = ['mowing', 'cleaning', 'edgecut', 'zoning', 'searching_zone', 'starting'];

/** Die häufigsten Meldungen der Hersteller in Worten. Alles andere steht so da, wie es kommt. */
const ALERTS: Record<string, string> = {
	trapped: 'Steckt fest', trapped_timeout: 'Steckt fest', lifted: 'Wurde hochgehoben', tilted: 'Steht schräg', upside_down: 'Liegt auf dem Rücken',
	outside_working_area: 'Außerhalb des Bereichs', outside_wire: 'Außerhalb des Bereichs', wire_missing: 'Kein Signal vom Begrenzungskabel', no_loop_signal: 'Kein Signal vom Begrenzungskabel', reverse_wire: 'Begrenzungskabel falsch angeschlossen',
	blade_motor_blocked: 'Messer blockiert', cutting_system_blocked: 'Messer blockiert', wheel_motor_blocked: 'Rad blockiert', battery_low: 'Akku leer', low_battery: 'Akku leer', battery_problem: 'Problem mit dem Akku',
	charge_error: 'Lädt nicht', timeout_finding_home: 'Findet die Station nicht', missing_charging_station: 'Findet die Station nicht', unreachable_charging_station: 'Findet die Station nicht', charging_station_docking_error: 'Kommt nicht in die Station',
	excessive_slope: 'Hang zu steil', unreachable_zone: 'Zone nicht erreichbar', close_door_to_mow: 'Klappe schließen', close_door_to_go_home: 'Klappe schließen', locked: 'Gesperrt', rtk_not_ready: 'Kein genaues GPS-Signal', fatal_error: 'Schwere Störung'
};
/** Kein Fehler, nur ein Grund zu warten */
const WAITS: Record<string, string> = {
	rain_delay: 'Wartet nach Regen', rain: 'Wartet nach Regen', week_schedule: 'Wartet auf den Zeitplan', daily_limit: 'Tagesziel erreicht', all_work_areas_completed: 'Alle Bereiche fertig', frost: 'Pause wegen Frost', park_override: 'Geparkt', sensor: 'Der Rasen wächst kaum',
	fota: 'Update läuft', external: 'Von außen angehalten', planning: 'Plant den Weg', searching_for_satellites: 'Sucht GPS-Signal'
};
export const MOWER_WORDS = [...Object.values(STATE), ...Object.values(ALERTS), ...Object.values(WAITS)];
const FINE = /^(no_?error|no_message|none|normal|ok|off|on|idle|0|unknown|unavailable|not_applicable|)$/;

export interface Alert {
	text: string;
	/** Wartet nur, es ist nichts kaputt */
	waits?: boolean;
}
/** Meldung für die Karte: erst Störungen, dann warum er gerade nicht mäht */
export function alertOf(error: HassEntity | undefined, reason?: HassEntity): Alert | undefined {
	for (const e of [error, reason]) {
		const key = (e?.state ?? '').toLowerCase().replace(/[\s-]+/g, '_');
		if (!e || FINE.test(key)) continue;
		if (WAITS[key]) return { text: WAITS[key], waits: true };
		return e === error ? { text: ALERTS[key] ?? nice(e.state) } : { text: nice(e.state), waits: true };
	}
}

export interface Blades {
	hours: number;
	/** Was noch übrig ist. Fehlt, wenn niemand weiß, wie lange die Messer halten. */
	percent?: number;
}
/** Verschleiß der Messer. `life`: Stunden aus den Einstellungen, sonst was der Mäher selbst vorgibt */
export function bladesOf(used: HassEntity | undefined, limit?: HassEntity, life?: number): Blades | undefined {
	const hours = isGone(used) ? undefined : hoursOf(used);
	if (hours === undefined) return undefined;
	const full = life || hoursOf(limit);
	return { hours, ...(full ? { percent: Math.min(100, Math.max(0, (1 - hours / full) * 100)) } : {}) };
}
/** Knöpfe, die der Mäher kennt. Ohne Angabe alle. */
export const can = (e: HassEntity | undefined, feature: 1 | 2 | 4) => e?.attributes.supported_features === undefined || Boolean(Number(e.attributes.supported_features) & feature);
