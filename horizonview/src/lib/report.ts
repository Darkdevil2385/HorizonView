import type { HassEntity } from 'home-assistant-js-websocket';
import { KIND } from '$cards/appliance/logic';
import { namesOf, plainKey, wordsOf, type Home } from '$cards/device';
import { domainOf } from './ha/format';
import type { EntityEntry } from './ha/ha.svelte';
import { WORDS } from './reportWords';
import type { Config } from './types';

/**
 * Beschreibt ein Gerät so, dass sich eine Karte dafür anpassen lässt, ohne zu verraten, wem es gehört.
 * Es gilt: Nur was als harmlos bekannt ist, kommt hinein. Alles Unbekannte wird zu „x“, bis der Benutzer es freigibt.
 */
export interface ReportEntity {
	id: string;
	platform?: string;
	key?: string;
	/** Ende der festen Kennung ohne Seriennummer */
	tail?: string;
	/** Ursprünglicher Name, nur bekannte Worte */
	label?: string;
	class?: string;
	unit?: string;
	stateClass?: string;
	category?: string;
	/** Art des Werts oder ein fest vorgegebenes Wort, nie ein Messwert */
	state: string;
	features?: number;
	options?: string[];
	attributes?: string[];
}
export interface Report {
	format: 'horizonview-device';
	version: 1;
	app: string;
	card: string;
	brand?: string;
	model?: string;
	kind?: string;
	/** Was die Karte von selbst findet */
	found?: Record<string, string | string[]>;
	note?: string;
	entities: ReportEntity[];
}

/** Hier vergibt man Namen und Kennungen selbst, sie gehören also nicht zur Marke */
const SELF_MADE = new Set(['template', 'mqtt', 'esphome', 'group', 'rest', 'modbus', 'knx', 'command_line', 'sql', 'scrape', 'utility_meter', 'derivative', 'integration', 'min_max', 'statistics', 'filter', 'threshold', 'trend', 'history_stats', 'generic', 'generic_camera', 'generic_thermostat', 'switch_as_x', 'input_boolean', 'input_number', 'input_select', 'input_text', 'input_button', 'input_datetime', 'timer', 'counter', 'nodered', 'node_red', 'python_script', 'pyscript', 'var', 'variable']);
/** Ob gerade etwas offen, an oder abgeschlossen ist, geht niemanden etwas an: Hier steht immer der Ruhezustand. */
const CALM: Record<string, string> = { on: 'off', open: 'closed', opening: 'closed', closing: 'closed', unlocked: 'locked', locking: 'locked', unlocking: 'locked', jammed: 'locked' };
/** Zustände, die Home Assistant selbst festlegt */
const PLAIN_STATES = new Set(['on', 'off', 'unknown', 'unavailable', 'open', 'closed', 'opening', 'closing', 'locked', 'unlocked', 'locking', 'unlocking', 'jammed', 'idle', 'playing', 'paused', 'standby', 'buffering', 'cleaning', 'docked', 'returning', 'error', 'heat', 'cool', 'auto', 'dry', 'fan_only', 'heat_cool', 'recording', 'streaming', 'mowing']);
/** Auswahlen mit eigenen Namen: Räume, Karten, Szenen, Quellen … */
const OWN_CHOICE = /map|karte|room|raum|scene|szene|preset|area|zone|source|quelle|profile|profil|user|benutzer|playlist|schedule|zeitplan|vehicle|person|device|home|station|channel|kanal|sender|account|konto|tag|network|netzwerk|wifi|ssid|calendar|kalender|list|favou?rite|favorit|name/;
const ADDRESS = /@|\d+\.\d+\.\d+\.\d+|([0-9a-f]{2}[:-]){3}|https?:/i;
const tokens = (s: string | null | undefined) => plainKey(s ?? '').split('_').filter(Boolean);
const wordy = (x: string) => /^[a-z]+$/.test(x) && x.length <= 20 && !/^[a-f]{6,}$/.test(x);

export interface Secrets {
	/** Namen von Personen: nie, auch nicht als Teil einer Marke */
	people: string[];
	/** Räume und andere Orte */
	places: string[];
}

/** Umlaute gibt es in Kennungen auf zwei Arten: „kuche“ und „kueche“ */
const spelled = (s: string) => [...tokens(s), ...tokens(s.toLowerCase().normalize('NFC').replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue'))];
/** Fachwort oder aus zweien zusammengesetzt, wie „akkustand“ */
export const technical = (x: string) => WORDS.has(x) || [...x].some((_, n) => n >= 4 && x.length - n >= 4 && WORDS.has(x.slice(0, n)) && WORDS.has(x.slice(n)));

function filterFor(home: Home, secrets: Secrets) {
	const people = new Set(secrets.people.flatMap(spelled).filter((x) => x.length > 1));
	// „annas_auto“ verrät denselben Namen wie „anna“
	const person = (x: string) => people.has(x) || (x.length > 3 && x.endsWith('s') && people.has(x.slice(0, -1)));
	/** Fachwörter: alles, was Integrationen selbst als Schlüssel benutzen */
	const known = new Set<string>();
	for (const id of home.ids) {
		const e = home.entry(id);
		if (!e || SELF_MADE.has(e.platform ?? '')) continue;
		for (const x of tokens(e.translation_key)) known.add(x);
		for (const x of tokens(String(home.state(id)?.attributes.device_class ?? ''))) known.add(x);
	}
	const places = new Set(secrets.places.flatMap(spelled).filter((x) => !known.has(x) && !technical(x)));
	return { known, person, secret: (x: string) => person(x) || places.has(x) };
}

/** Gemeinsamer Anfang, meist Gerätename oder Seriennummer */
function prefixOf(lists: string[][]): number {
	if (lists.length < 2) return 0;
	let n = 0;
	while (lists.every((l) => l.length > n + 1 && l[n] === lists[0][n])) n++;
	return n;
}

export interface ReportInput {
	home: Home;
	device: string;
	ids: string[];
	card: string;
	secrets: Secrets;
	app: string;
	/** was die Karte findet, mit den echten Kennungen */
	found?: Config;
	note?: string;
	/** Worte, die der Benutzer selbst freigegeben hat */
	allow?: Set<string>;
}
export interface Made {
	report: Report;
	/** Zeile in der Datei je echter Entität */
	names: Map<string, string>;
	/** Unbekannte Worte. Sie fehlen in der Datei, bis sie freigegeben sind. */
	unsure: string[];
}

export function makeReport({ home, device, ids, card, secrets, app, found, note, allow = new Set() }: ReportInput): Made {
	const f = filterFor(home, secrets);
	const d = home.device(device);
	const own = new Set([d?.name, d?.name_by_user].flatMap((s) => spelled(s ?? '')).filter((x) => !f.known.has(x) && !technical(x)));
	const hidden = (x: string) => f.secret(x) || own.has(x);
	const unsure = new Set<string>();
	const fine = (x: string) => !hidden(x) && (f.known.has(x) || technical(x) || allow.has(x));
	/** Nur bekannte Worte, der Rest wird zu einem „x“ */
	const only = (list: string[]) => {
		for (const x of list) if (!hidden(x) && !f.known.has(x) && !technical(x) && wordy(x) && x.length > 2) unsure.add(x);
		return list.map((x) => (fine(x) ? x : 'x')).filter((x, n, all) => x !== 'x' || all[n - 1] !== 'x').join('_').replace(/^x(_|$)|_x$/g, '');
	};
	const fixedKey = (s: string | null | undefined) => (s && /^[a-z][a-z0-9_.-]{0,59}$/i.test(s) && !/\d{5}/.test(s) ? s : undefined);
	const clean = (s: string | null | undefined) => (s && !ADDRESS.test(s) && !tokens(s).some(f.secret) ? s.slice(0, 60) : undefined);

	const uniques = new Map(ids.map((id) => [id, ADDRESS.test(home.entry(id)?.unique_id ?? '') ? [] : tokens(home.entry(id)?.unique_id)]));
	// Je Integration ein eigener Anfang: Ein Gerät kann zu mehreren gehören
	const starts = new Map<string, number>();
	for (const platform of new Set(ids.map((id) => home.entry(id)?.platform ?? ''))) starts.set(platform, prefixOf(ids.filter((id) => (home.entry(id)?.platform ?? '') === platform).map((id) => uniques.get(id)!).filter((l) => l.length)));

	const names = new Map<string, string>();
	const entities = ids.map((id, i): ReportEntity => {
		const e: EntityEntry | undefined = home.entry(id);
		const s = home.state(id);
		const a = (s?.attributes ?? {}) as Record<string, any>;
		const mine = SELF_MADE.has(e?.platform ?? '') || !e?.platform;
		const domain = domainOf(id);
		// Kennungen darf man selbst ändern, der ursprüngliche Name kommt von der Integration
		const short = only(tokens(id.slice(id.indexOf('.') + 1)).filter((x) => !hidden(x)));
		const label = mine ? '' : only(tokens(e?.original_name).filter((x) => !hidden(x)));
		const parts = mine ? [] : uniques.get(id)!.slice(starts.get(e?.platform ?? '') ?? 0);
		let from = parts.length;
		while (from > 0 && (wordy(parts[from - 1]) || WORDS.has(parts[from - 1])) && !hidden(parts[from - 1])) from--;
		const tail = only(parts.slice(from));
		const key = mine ? undefined : fixedKey(e?.translation_key);
		const list = Array.isArray(a.options) ? (a.options as unknown[]).map(String) : [];
		const fixed = !mine && list.length > 0 && !namesOf(id, home).some((n) => OWN_CHOICE.test(n)) && (Boolean(key) || a.device_class === 'enum') && list.every((o) => /^[a-z][a-z0-9_]*$/.test(o) && !tokens(o).some(hidden));
		const value = String(s?.state ?? 'unknown');
		const state = /^(sensor|number|input_number)$/.test(domain) && value !== '' && Number.isFinite(Number(value)) ? 'number' : PLAIN_STATES.has(value) && domain !== 'device_tracker' ? (CALM[value] ?? value) : fixed && list.includes(value) ? value : /^\d{4}-\d\d-\d\dT/.test(value) ? 'time' : /^\d{1,2}:\d\d(:\d\d)?$/.test(value) ? 'duration' : 'text';
		const row = `${domain}.g${i + 1}${short ? `_${short}` : ''}`;
		names.set(id, row);
		const about: ReportEntity = {
			id: row, platform: clean(e?.platform), key, tail: tail || undefined, label: label && label !== short && label !== tail ? label : undefined, class: clean(a.device_class), unit: mine ? (/^[^a-z]{0,3}[a-z%°²³/]{0,6}$/i.test(String(a.unit_of_measurement ?? '')) ? clean(a.unit_of_measurement) : undefined) : clean(a.unit_of_measurement), stateClass: a.state_class, category: e?.entity_category ?? undefined, state,
			features: typeof a.supported_features === 'number' && a.supported_features ? a.supported_features : undefined,
			options: fixed ? list.slice(0, 80) : undefined,
			attributes: mine ? undefined : Object.keys(a).filter((k) => /^[a-z][a-z_]*$/.test(k) && !SKIP.has(k) && tokens(k).every(fine)).slice(0, 40)
		};
		if (!about.attributes?.length) delete about.attributes;
		return Object.fromEntries(Object.entries(about).filter(([, v]) => v !== undefined)) as unknown as ReportEntity;
	});
	const pointer = (v: unknown): string | string[] | undefined => (typeof v === 'string' ? names.get(v) : Array.isArray(v) ? v.flatMap((x) => (typeof x === 'string' && names.get(x)) || []) : undefined);
	const hits = Object.fromEntries(Object.entries(found ?? {}).map(([k, v]) => [k, pointer(v)] as const).filter((x): x is [string, string | string[]] => Boolean(x[1]?.length)));
	const report: Report = { format: 'horizonview-device', version: 1, app, card, brand: clean(d?.manufacturer), model: clean(d?.model), kind: KIND.exec(wordsOf(device, ids, home))?.[0], ...(found ? { found: hits } : {}), note: note?.trim().slice(0, 1000) || undefined, entities };
	return { report: JSON.parse(JSON.stringify(report)) as Report, names, unsure: [...unsure].sort() };
}
/** Steht schon woanders oder gehört nie zum Gerät */
const SKIP = new Set(['friendly_name', 'icon', 'device_class', 'unit_of_measurement', 'state_class', 'options', 'supported_features', 'entity_picture', 'attribution', 'restored', 'editable']);

/** Einzelne Zeilen weglassen, auch dort, wo auf sie verwiesen wird */
export function without(report: Report, rows: Set<string>): Report {
	if (!rows.size) return report;
	const found = Object.fromEntries(Object.entries(report.found ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v.filter((x) => !rows.has(x)) : rows.has(v) ? '' : v] as const).filter(([, v]) => v.length));
	return { ...report, ...(report.found ? { found } : {}), entities: report.entities.filter((e) => !rows.has(e.id)) };
}
/** Eine Zeile je Entität, damit man die Datei lesen kann */
export function reportText(report: Report): string {
	const { entities, ...head } = report;
	return `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "entities": [\n${entities.map((e) => `    ${JSON.stringify(e)}`).join(',\n')}\n  ]\n}\n`;
}
export const reportName = (r: Report) => `horizonview-${[r.card, plainKey(r.brand ?? r.entities[0]?.platform ?? 'geraet')].join('-')}.json`;

const VALUES: Record<string, string> = { number: '20', time: '2026-01-01T12:00:00+00:00', duration: '1:20', text: 'text' };
/** Stellt das Gerät aus einer Datei nach. Damit lassen sich Karten prüfen, ohne es zu besitzen. */
export function replay(text: string): { report: Report; device: string; ids: string[]; home: Home } {
	const report = JSON.parse(text) as Report;
	if (report?.format !== 'horizonview-device' || !Array.isArray(report.entities)) throw new Error('Das ist keine Gerätedatei von HorizonView.');
	const device = 'gemeldet';
	const rows = new Map(report.entities.map((e) => [e.id, e]));
	const states = new Map(report.entities.map((e): [string, HassEntity] => [e.id, { entity_id: e.id, state: VALUES[e.state] ?? e.state, last_changed: '', last_updated: '', context: { id: '', parent_id: null, user_id: null }, attributes: { ...Object.fromEntries((e.attributes ?? []).map((k) => [k, null])), device_class: e.class, unit_of_measurement: e.unit, state_class: e.stateClass, supported_features: e.features, options: e.options } }]));
	const home: Home = {
		ids: [...rows.keys()],
		entry: (id) => {
			const e = rows.get(id);
			return e && { entity_id: id, device_id: device, platform: e.platform, translation_key: e.key ?? null, unique_id: e.tail ? `x_${e.tail}` : undefined, original_name: e.label, entity_category: e.category ?? null };
		},
		state: (id) => states.get(id),
		device: (id) => (id === device ? { id, name: report.kind ?? '', manufacturer: report.brand, model: report.model } : undefined)
	};
	return { report, device, ids: home.ids, home };
}
