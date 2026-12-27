import type { Guard } from '$lib/types';

/** Arten von Geräten, für die der Schutz gelten kann */
export const GUARD_KINDS = [
	['gate', 'Garage und Tore'],
	['lock', 'Türschlösser'],
	['alarm', 'Alarmanlage'],
	['cover', 'Rollos und Markisen'],
	['climate', 'Heizung und Klima'],
	['switch', 'Steckdosen und Schalter'],
	['light', 'Lampen'],
	['scene', 'Szenen, Skripte und Tasten'],
	['media', 'Fernseher und Musik'],
	['vacuum', 'Sauger und Mähroboter'],
	['valve', 'Ventile'],
	['value', 'Werte und Auswahlen']
] as [GuardKind, string][];
export type GuardKind = 'gate' | 'lock' | 'alarm' | 'cover' | 'climate' | 'switch' | 'light' | 'scene' | 'media' | 'vacuum' | 'valve' | 'value';
/** Gilt, sobald der Schutz an ist und niemand etwas anderes gewählt hat */
export const GUARD_START: GuardKind[] = ['gate', 'lock', 'alarm'];
/** So lange gilt eine PIN ohne eigene Angabe, in Sekunden */
export const GUARD_KEEP = 120;

const KIND: Record<string, GuardKind> = {
	lock: 'lock', alarm_control_panel: 'alarm', siren: 'alarm', cover: 'cover', valve: 'valve',
	climate: 'climate', water_heater: 'climate', fan: 'climate', humidifier: 'climate',
	switch: 'switch', input_boolean: 'switch', light: 'light',
	scene: 'scene', script: 'scene', automation: 'scene', button: 'scene', input_button: 'scene',
	media_player: 'media', remote: 'media', vacuum: 'vacuum', lawn_mower: 'vacuum',
	number: 'value', input_number: 'value', select: 'value', input_select: 'value', text: 'value', input_text: 'value', date: 'value', time: 'value', datetime: 'value', input_datetime: 'value'
};
const GATES = ['garage', 'gate', 'door'];

/** Was die Regeln über das Haus wissen müssen */
export interface House {
	get(id: string): { state: string; attributes: Record<string, any> } | undefined;
	/** Geräte in Bereichen und an Gerätekennungen */
	members(areas: string[], devices: string[]): string[];
}
export interface Hit {
	level: 'ask' | 'pin';
	ids: string[];
	/** Satz mit `{name}` */
	text: string;
}

const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : value === undefined || value === null || value === '' ? [] : String(value).split(',').map((x) => x.trim()));
const domainOf = (id: string) => id.split('.')[0];

export function kindOf(id: string, house: House): GuardKind | undefined {
	const kind = KIND[domainOf(id)];
	return kind === 'cover' && GATES.includes(String(house.get(id)?.attributes.device_class)) ? 'gate' : kind;
}

/** Liest nur oder fragt nach frischen Werten. Das darf immer durch, auch bei gesperrtem Bildschirm. */
export const reads = (service: string) => /\.(get_|update_entity$|refresh$|reload)/.test(service) || /^(persistent_notification|system_log|logbook|frontend)\./.test(service);

/** Welche Geräte meint der Aufruf? Gruppen zählen mit allem, was darin steckt. */
export function targets(service: string, data: Record<string, unknown> = {}, target: Record<string, unknown> = {}, house: House): string[] {
	const domain = domainOf(service);
	const near = house.members([...list(target.area_id), ...list(data.area_id)], [...list(target.device_id), ...list(data.device_id)]);
	const named = [...list(target.entity_id), ...list(data.entity_id), ...(data.entities && typeof data.entities === 'object' ? Object.keys(data.entities) : [])];
	const out = new Set<string>();
	const add = (id: string, deep: number) => {
		if (out.has(id) || !id.includes('.')) return;
		out.add(id);
		if (deep && domainOf(id) === 'group') for (const x of list(house.get(id)?.attributes.entity_id)) add(x, deep - 1);
	};
	for (const id of named) add(id, 3);
	for (const id of near) if (domain === 'homeassistant' || domainOf(id) === domain) add(id, 0);
	// `script.gute_nacht` ruft das Skript selbst auf
	if (domain === 'script' && !/\.(turn_on|turn_off|toggle|reload)$/.test(service)) add(service, 0);
	return [...out];
}

type What = 'open' | 'close' | 'stop' | 'on' | 'off' | 'arm' | 'run' | 'set';
/** Was der Aufruf mit diesem Gerät macht. Umschalten hängt davon ab, wie es gerade steht. */
export function whatOf(service: string, kind: GuardKind | undefined, state: string | undefined, data: Record<string, unknown> = {}): What {
	const name = service.split('.')[1] ?? '';
	if (/^(stop|pause)/.test(name)) return 'stop';
	if (kind === 'scene') return 'run';
	if (/^(return_to_base|dock)$/.test(name)) return 'off';
	if (kind === 'gate' || kind === 'cover' || kind === 'valve') {
		if (/^close|^turn_off/.test(name) || (/_position$/.test(name) && Number(data.position ?? data.tilt_position) === 0)) return 'close';
		if (/^toggle/.test(name)) return state === 'open' || state === 'opening' ? 'close' : 'open';
		return /^(open|turn_on)|_position$/.test(name) ? 'open' : 'set';
	}
	if (kind === 'lock') return name === 'lock' ? 'close' : 'open';
	if (kind === 'alarm') return /^alarm_arm/.test(name) ? 'arm' : name === 'alarm_disarm' || name === 'turn_off' ? 'off' : 'on';
	if (name === 'toggle') return state === 'on' ? 'off' : 'on';
	if (/^turn_on$|^start/.test(name)) return 'on';
	if (/^turn_off$/.test(name)) return 'off';
	return 'set';
}
const TEXT: Record<What, string> = { open: '{name} öffnen?', close: '{name} schließen?', stop: '{name} anhalten?', on: '{name} einschalten?', off: '{name} ausschalten?', arm: '{name} scharf schalten?', run: '{name} ausführen?', set: '{name} ändern?' };
export const GUARD_TEXTS = Object.values(TEXT);

/** Zuziehen, absperren und anhalten macht nichts auf. Eine Alarmanlage mit eigenem Code ist schon geschützt. */
function harmless(kind: GuardKind | undefined, what: What, data: Record<string, unknown>): boolean {
	if (what === 'stop') return kind !== 'switch' && kind !== 'media';
	if (kind === 'gate' || kind === 'lock' || kind === 'valve') return what === 'close';
	if (kind === 'alarm') return what === 'arm' || Boolean(data.code);
	return kind === 'vacuum' && what === 'off';
}

/** Muss vor diesem Aufruf gefragt werden? Ein einzeln genanntes Gerät geht vor seiner Art. */
export function judge(guard: Guard, service: string, data: Record<string, unknown> = {}, target: Record<string, unknown> = {}, house: House, hasPin: boolean): Hit | undefined {
	if (reads(service)) return;
	const ids = targets(service, data, target, house);
	const found: { id: string; level: Hit['level']; what: What }[] = [];
	for (const id of ids.length ? ids : ['']) {
		if (id && guard.free?.includes(id)) continue;
		const kind = id ? kindOf(id, house) : KIND[domainOf(service)];
		const what = whatOf(service, kind, id ? house.get(id)?.state : undefined, data);
		if (!guard.both && harmless(kind, what, data)) continue;
		const level = guard.pinFor?.includes(id) ? 'pin' : guard.askFor?.includes(id) ? 'ask' : !kind ? undefined : guard.pin?.includes(kind) ? 'pin' : (guard.ask ?? GUARD_START).includes(kind) ? 'ask' : undefined;
		// Ohne PIN bleibt die Nachfrage, sonst käme niemand mehr an sein Gerät
		if (level) found.push({ id, level: hasPin ? level : 'ask', what });
	}
	if (!found.length) return;
	const same = found.every((x) => x.what === found[0].what);
	return { level: found.some((x) => x.level === 'pin') ? 'pin' : 'ask', ids: found.map((x) => x.id).filter(Boolean), text: TEXT[same ? found[0].what : 'set'] };
}
