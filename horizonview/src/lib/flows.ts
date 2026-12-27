/**
 * Szenen und einfache Abläufe. Beide liegen in Home Assistant, darum laufen sie auch ohne offenes Dashboard.
 * Ein Ablauf ist eine normale Automation. Die Eingaben stehen zusätzlich in `variables`, damit HorizonView sie wieder lesen kann.
 * Schlösser, Tore und Alarmanlagen lassen sich damit nicht öffnen oder unscharf schalten.
 */
import type { HassEntity } from 'home-assistant-js-websocket';
import { t } from './i18n.ts';
import { wanted, isSet, type Rule } from './rules.ts';
import { WEEKDAYS, WEEKDAY_LABEL } from './timers.ts';

export const SCENE_ID = 'horizon_scene_';
export const FLOW_ID = 'horizon_flow_';
export const isSceneId = (id: unknown): id is string => typeof id === 'string' && /^horizon_scene_\d{1,20}$/.test(id);
export const isFlowId = (id: unknown): id is string => typeof id === 'string' && /^horizon_flow_\d{1,20}$/.test(id);

export interface Start extends Rule {
	type?: 'time' | 'sunset' | 'sunrise' | 'state' | 'away' | 'home';
	at?: string;
	/** Minuten nach (oder mit Minus vor) der Sonne */
	shift?: number;
	/** Minuten, die es so bleiben muss */
	for?: number;
}
export interface Step {
	type?: 'device' | 'scene' | 'temperature' | 'notify' | 'wait';
	entities?: string[];
	to?: string;
	/** Helligkeit beim Einschalten in Prozent */
	level?: number;
	entity?: string;
	temperature?: number;
	/** `notify.…`, leer: Meldung in Home Assistant und HorizonView */
	service?: string;
	title?: string;
	text?: string;
	minutes?: number;
}
export interface Flow {
	name: string;
	icon?: string;
	starts?: Start[];
	days?: string[];
	from?: string;
	to?: string;
	sun?: 'day' | 'night';
	who?: 'home' | 'away';
	only?: Rule[];
	steps?: Step[];
}
export interface Scene {
	name: string;
	icon?: string;
	entities: Record<string, Record<string, unknown>>;
}

const ENTITY = /^[a-z_]+\.[a-z0-9_]+$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const ICON = /^[a-z0-9-]+:[a-z0-9-]+$/;
const domain = (id: string) => id.split('.')[0];
const GONE = ['unavailable', 'unknown'];
const PRESSED = ['button', 'input_button', 'event', 'scene'];

/** Was ein Schritt mit Geräten tun kann, und mit welchen */
export const DO: Record<string, { name: string; action: string; domains: string[] }> = {
	on: { name: 'Einschalten', action: 'homeassistant.turn_on', domains: ['light', 'switch', 'fan', 'input_boolean', 'humidifier', 'media_player', 'climate', 'siren'] },
	off: { name: 'Ausschalten', action: 'homeassistant.turn_off', domains: ['light', 'switch', 'fan', 'input_boolean', 'humidifier', 'media_player', 'climate', 'siren'] },
	open: { name: 'Rollos öffnen', action: 'cover.open_cover', domains: ['cover'] },
	close: { name: 'Rollos und Tore schließen', action: 'cover.close_cover', domains: ['cover'] },
	lock: { name: 'Abschließen', action: 'lock.lock', domains: ['lock'] },
	pause: { name: 'Wiedergabe anhalten', action: 'media_player.media_pause', domains: ['media_player'] },
	clean: { name: 'Saugroboter losschicken', action: 'vacuum.start', domains: ['vacuum'] },
	dock: { name: 'Saugroboter zur Station', action: 'vacuum.return_to_base', domains: ['vacuum'] }
};
/** Diese Werte merkt sich eine Szene je Gerät */
const KEEP: Record<string, string[]> = {
	light: ['brightness', 'color_temp_kelvin', 'hs_color', 'effect'],
	cover: ['current_position', 'current_tilt_position'],
	climate: ['temperature', 'target_temp_high', 'target_temp_low', 'fan_mode', 'preset_mode', 'swing_mode'],
	fan: ['percentage', 'preset_mode', 'oscillating'],
	media_player: ['volume_level', 'source'],
	humidifier: ['humidity', 'mode'],
	switch: [],
	input_boolean: [],
	input_select: [],
	select: [],
	input_number: [],
	number: []
};
export const SCENE_DOMAINS = Object.keys(KEEP);

type Checked<K extends string, T> = { [P in K]: T } | { error: string };
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
/** Home Assistant würde solche Zeichen als Rechenvorschrift ausführen */
const plainText = (s: string) => !/\{[{%#]/.test(s);
const number = (v: unknown, min: number, max: number) => (v === undefined || v === '' || v === null || !Number.isFinite(Number(v)) ? undefined : Math.min(max, Math.max(min, Number(v))));

export function checkScene(raw: unknown): Checked<'scene', Scene> {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
	const name = text(r.name, 60);
	if (!name) return { error: 'Gib der Szene einen Namen' };
	const entities: Scene['entities'] = {};
	const list = Object.entries(r.entities && typeof r.entities === 'object' ? r.entities : {});
	if (!list.length) return { error: 'Wähle mindestens ein Gerät' };
	if (list.length > 100) return { error: 'Zu viele Geräte' };
	for (const [id, value] of list) {
		const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
		const keep = KEEP[domain(id)];
		if (!ENTITY.test(id) || !keep) return { error: 'Dieses Gerät passt nicht in eine Szene' };
		const state = text(v.state, 120);
		if (!state || GONE.includes(state)) return { error: 'Ein Gerät ist gerade nicht erreichbar' };
		entities[id] = { state };
		for (const key of keep) {
			const x = v[key];
			if (typeof x === 'number' || typeof x === 'boolean' || (typeof x === 'string' && x.length < 120) || (Array.isArray(x) && x.length <= 3 && x.every((n) => typeof n === 'number'))) entities[id][key] = x;
		}
	}
	return { scene: { name, ...(ICON.test(r.icon) ? { icon: r.icon } : {}), entities } };
}

/** Jetziger Zustand eines Geräts für eine Szene, `undefined`: nicht erreichbar oder passt nicht */
export function capture(e: HassEntity | undefined): Record<string, unknown> | undefined {
	if (!e || GONE.includes(e.state) || !KEEP[domain(e.entity_id)]) return;
	const kind = domain(e.entity_id);
	const a = e.attributes;
	const state = kind === 'cover' ? (['open', 'opening'].includes(e.state) ? 'open' : 'closed') : e.state;
	if (kind === 'light' && e.state !== 'on') return { state };
	const out: Record<string, unknown> = { state };
	for (const key of KEEP[kind]) {
		// Eine Lampe leuchtet entweder weiß oder farbig
		if (key === 'hs_color' && a.color_mode === 'color_temp') continue;
		if (key === 'color_temp_kelvin' && a.color_mode && a.color_mode !== 'color_temp') continue;
		if (key === 'effect' && (!a.effect || /^(none|off|solid)$/i.test(a.effect))) continue;
		if (a[key] !== undefined && a[key] !== null) out[key] = a[key];
	}
	return out;
}
export const buildScene = (s: Scene) => ({ name: s.name, ...(s.icon ? { icon: s.icon } : {}), entities: s.entities, metadata: Object.fromEntries(Object.keys(s.entities).map((id) => [id, { entity_only: true }])) });
/** Szene aus Home Assistant lesen. Geräte, die HorizonView nicht kennt, fehlen dann. */
export function readScene(raw: any): Scene | undefined {
	if (!raw?.name || typeof raw.entities !== 'object') return;
	const entities = Object.fromEntries(Object.entries(raw.entities as Record<string, unknown>).map(([id, v]) => [id, v && typeof v === 'object' ? (v as Record<string, unknown>) : { state: String(v) }]));
	return { name: raw.name, ...(raw.icon ? { icon: raw.icon } : {}), entities };
}

function checkRule(r: Rule): Rule | undefined {
	if (!r.entity || !ENTITY.test(r.entity)) return;
	const is = wanted(r).filter((s) => s.length < 120).slice(0, 20);
	const above = number(r.above, -1e9, 1e9);
	const below = number(r.below, -1e9, 1e9);
	return { entity: r.entity, ...(is.length ? { is } : {}), ...(above !== undefined ? { above } : {}), ...(below !== undefined ? { below } : {}), ...(r.not ? { not: true } : {}) };
}

export function checkFlow(raw: unknown): Checked<'flow', Flow> {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
	const list = (v: unknown): Record<string, any>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
	const flow: Flow = { name: text(r.name, 60) };
	if (!flow.name) return { error: 'Gib dem Ablauf einen Namen' };
	if (!plainText(flow.name)) return { error: 'Der Text darf keine doppelten geschweiften Klammern enthalten' };
	if (ICON.test(r.icon)) flow.icon = r.icon;
	const starts: Start[] = [];
	for (const s of list(r.starts).slice(0, 20)) {
		const type = s.type ?? 'time';
		if (type === 'time') {
			if (!TIME.test(s.at ?? '')) return { error: 'Bei „Wann“ fehlt eine Uhrzeit' };
			starts.push({ type, at: s.at });
		} else if (type === 'sunset' || type === 'sunrise') starts.push({ type, ...(number(s.shift, -240, 240) ? { shift: number(s.shift, -240, 240) } : {}) });
		else if (type === 'away' || type === 'home') starts.push({ type });
		else if (type === 'state') {
			const rule = checkRule(s as Rule);
			if (!rule) return { error: 'Bei „Wann“ fehlt ein Gerät' };
			if (rule.above !== undefined && rule.below !== undefined && Number(rule.above) >= Number(rule.below)) return { error: 'Der erste Wert muss kleiner sein als der zweite.' };
			const wait = number(s.for, 0, 1440);
			starts.push({ type, ...rule, ...(wait ? { for: wait } : {}) });
		} else return { error: 'Unbekannter Auslöser' };
	}
	if (starts.length) flow.starts = starts;
	const days = [...WEEKDAYS, 'workday', 'weekend'].filter((d) => Array.isArray(r.days) && r.days.includes(d));
	if (days.length) flow.days = days;
	for (const key of ['from', 'to'] as const) if (TIME.test(r[key] ?? '')) flow[key] = r[key];
	if (r.sun === 'day' || r.sun === 'night') flow.sun = r.sun;
	if (r.who === 'home' || r.who === 'away') flow.who = r.who;
	const only = list(r.only).slice(0, 20).map((x) => checkRule(x as Rule));
	if (only.some((x) => !x)) return { error: 'Bei „Nur wenn“ fehlt ein Gerät' };
	if (only.length) flow.only = only as Rule[];
	const steps: Step[] = [];
	for (const s of list(r.steps).slice(0, 40)) {
		const type = s.type ?? 'device';
		if (type === 'device') {
			const what = DO[s.to ?? 'on'];
			const entities = (Array.isArray(s.entities) ? s.entities : []).filter((id: unknown) => typeof id === 'string' && ENTITY.test(id)).slice(0, 100);
			if (!what || !entities.length) return { error: 'Bei „Dann“ fehlt ein Gerät' };
			if (entities.some((id: string) => !what.domains.includes(domain(id)))) return { error: 'Ein Gerät passt nicht zu dem, was es tun soll' };
			const level = number(s.level, 1, 100);
			steps.push({ type, to: s.to ?? 'on', entities, ...(level && (s.to ?? 'on') === 'on' ? { level } : {}) });
		} else if (type === 'scene') {
			if (!/^(scene|script)\.[a-z0-9_]+$/.test(s.entity ?? '')) return { error: 'Bei „Dann“ fehlt eine Szene' };
			steps.push({ type, entity: s.entity });
		} else if (type === 'temperature') {
			const entities = (Array.isArray(s.entities) ? s.entities : []).filter((id: unknown) => typeof id === 'string' && /^climate\.[a-z0-9_]+$/.test(id));
			if (!entities.length) return { error: 'Bei „Dann“ fehlt ein Gerät' };
			steps.push({ type, entities, temperature: number(s.temperature, 4, 35) ?? 20 });
		} else if (type === 'notify') {
			const [title, message] = [text(s.title, 120), text(s.text, 500)];
			if (!message) return { error: 'Bei der Nachricht fehlt der Text' };
			if (!plainText(title + message)) return { error: 'Der Text darf keine doppelten geschweiften Klammern enthalten' };
			if (s.service && !/^notify\.[a-z0-9_]+$/.test(s.service)) return { error: 'Unbekannter Empfänger' };
			steps.push({ type, ...(s.service ? { service: s.service } : {}), ...(title ? { title } : {}), text: message });
		} else if (type === 'wait') steps.push({ type, minutes: number(s.minutes, 0.1, 1440) ?? 1 });
		else return { error: 'Unbekannter Schritt' };
	}
	if (!steps.length) return { error: 'Es fehlt noch, was passieren soll' };
	flow.steps = steps;
	return { flow };
}

/** Rollos und Tore, die aufgehen würden. Der Server prüft, dass kein Tor und keine Tür dabei ist. */
export const opens = (x: Flow | Scene): string[] =>
	'entities' in x
		? Object.entries(x.entities).filter(([id, v]) => domain(id) === 'cover' && (v.state !== 'closed' || Number(v.current_position) > 0)).map(([id]) => id)
		: (x.steps ?? []).filter((s) => s.type === 'device' && s.to === 'open').flatMap((s) => s.entities ?? []);

const minutes = (n: number) => ({ seconds: Math.round(n * 60) });
function trigger(s: Start): object[] {
	if (s.type === 'sunset' || s.type === 'sunrise') return [{ trigger: 'sun', event: s.type, offset: Math.round((s.shift ?? 0) * 60) }];
	// Die Zahl in `zone.home` ist, wie viele Personen zu Hause sind
	if (s.type === 'away') return [{ trigger: 'state', entity_id: 'zone.home', to: '0', not_from: GONE, for: { minutes: 3 } }];
	if (s.type === 'home') return [{ trigger: 'state', entity_id: 'zone.home', from: '0', not_to: ['0', ...GONE] }];
	if (s.type !== 'state') return [{ trigger: 'time', at: `${s.at}:00` }];
	const wait = s.for ? { for: minutes(s.for) } : {};
	const entity_id = s.entity!;
	if (PRESSED.includes(domain(entity_id))) return [{ trigger: 'state', entity_id, not_from: ['unavailable'], not_to: GONE }];
	const states = wanted(s);
	if (!states.length && (s.above !== undefined || s.below !== undefined)) {
		const base = { trigger: 'numeric_state', entity_id };
		if (s.not) return [...(s.above !== undefined ? [{ ...base, below: s.above, ...wait }] : []), ...(s.below !== undefined ? [{ ...base, above: s.below, ...wait }] : [])];
		return [{ ...base, ...(s.above !== undefined ? { above: s.above } : {}), ...(s.below !== undefined ? { below: s.below } : {}), ...wait }];
	}
	const is = states.length ? states : ['on'];
	return [s.not ? { trigger: 'state', entity_id, from: is, not_to: [...is, ...GONE], ...wait } : { trigger: 'state', entity_id, to: is, not_from: GONE, ...wait }];
}
function condition(r: Rule): object {
	const states = wanted(r);
	const test = !states.length && (r.above !== undefined || r.below !== undefined)
		? { condition: 'numeric_state', entity_id: r.entity, ...(r.above !== undefined ? { above: r.above } : {}), ...(r.below !== undefined ? { below: r.below } : {}) }
		: { condition: 'state', entity_id: r.entity, state: states.length ? states : ['on'] };
	return r.not ? { condition: 'not', conditions: [test] } : test;
}
const weekdays = (days: string[]) => WEEKDAYS.filter((d, i) => days.includes(d) || days.includes(i < 5 ? 'workday' : 'weekend'));
function conditions(f: Flow): object[] {
	const out: object[] = [];
	const days = f.days?.length ? weekdays(f.days) : undefined;
	const span = (from?: string, to?: string, on = days) => ({ condition: 'time', ...(from ? { after: `${from}:00` } : {}), ...(to ? { before: `${to}:00` } : {}), ...(on ? { weekday: on } : {}) });
	// Nach Mitternacht gehört die Zeit noch zum Vortag
	if (days && f.from && f.to && f.from > f.to) out.push({ condition: 'or', conditions: [span(f.from), span(undefined, f.to, WEEKDAYS.filter((_, i) => days.includes(WEEKDAYS[(i + 6) % 7])))] });
	else if (days || f.from || f.to) out.push(span(f.from, f.to));
	if (f.sun) out.push({ condition: 'state', entity_id: 'sun.sun', state: f.sun === 'day' ? 'above_horizon' : 'below_horizon' });
	if (f.who) out.push({ condition: 'numeric_state', entity_id: 'zone.home', ...(f.who === 'home' ? { above: 0 } : { below: 1 }) });
	// Nach einem Neustart melden Sensoren ihren Wert neu, das ist kein echtes Über- oder Unterschreiten
	if (f.starts?.some((s) => trigger(s).some((x: any) => x.trigger === 'numeric_state')))
		out.push({ condition: 'template', value_template: "{{ trigger.platform != 'numeric_state' or (trigger.from_state is not none and is_number(trigger.from_state.state)) }}" });
	return [...out, ...(f.only ?? []).map(condition)];
}
function action(s: Step): object[] {
	// Ein Gerät ohne Strom soll den Rest nicht aufhalten
	const go = { continue_on_error: true };
	switch (s.type) {
		case 'wait':
			return [{ delay: minutes(s.minutes!) }];
		case 'scene':
			return [{ action: `${domain(s.entity!)}.turn_on`, target: { entity_id: s.entity }, ...go }];
		case 'temperature':
			return [{ action: 'climate.set_temperature', target: { entity_id: s.entities }, data: { temperature: s.temperature }, ...go }];
		case 'notify':
			return [{ action: s.service ?? 'persistent_notification.create', data: { ...(s.title ? { title: s.title } : {}), message: s.text }, ...go }];
		default: {
			const lights = s.level ? s.entities!.filter((id) => domain(id) === 'light') : [];
			const rest = s.entities!.filter((id) => !lights.includes(id));
			return [
				...(lights.length ? [{ action: 'light.turn_on', target: { entity_id: lights }, data: { brightness_pct: s.level }, ...go }] : []),
				...(rest.length ? [{ action: DO[s.to!].action, target: { entity_id: rest }, ...go }] : [])
			];
		}
	}
}

/** Automation für Home Assistant. `flow` muss durch `checkFlow` gelaufen sein. */
export const buildFlow = (flow: Flow) => ({
	alias: flow.name,
	description: 'Von HorizonView angelegt. Änderungen bitte dort machen.',
	variables: { horizon_flow: flow },
	triggers: (flow.starts ?? []).flatMap(trigger),
	conditions: conditions(flow),
	actions: flow.steps!.flatMap(action),
	mode: 'restart'
});
const stable = (v: unknown): string => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${k}:${stable((v as any)[k])}`).join()}}` : (JSON.stringify(v) ?? 'null'));
/** `edited`: in Home Assistant von Hand verändert */
export function readFlow(raw: any): { flow: Flow; edited: boolean } | undefined {
	const checked = checkFlow(raw?.variables?.horizon_flow);
	if ('error' in checked) return;
	const own = buildFlow(checked.flow);
	const parts = (c: any) => stable([c.triggers ?? [], c.conditions ?? [], c.actions ?? []]);
	return { flow: checked.flow, edited: parts(raw) !== parts(own) };
}

/** Auslöser und Schritt in Worten, `name`: Name eines Geräts, `rule`: Zustand in Worten */
export function sayStart(s: Start, name: (id: string) => string, rule: (r: Rule) => string): string {
	if (s.type === 'sunset' || s.type === 'sunrise') return t(s.type === 'sunset' ? 'Sonnenuntergang' : 'Sonnenaufgang') + (s.shift ? ` ${s.shift > 0 ? '+' : '−'}${Math.abs(s.shift)} min` : '');
	if (s.type === 'away') return t('Alle gehen');
	if (s.type === 'home') return t('Jemand kommt');
	if (s.type === 'state') return s.entity ? [name(s.entity), isSet(s) ? rule(s) : ''].filter(Boolean).join(': ') : t('Ein Gerät ändert sich');
	return s.at || t('Uhrzeit');
}
export function sayStep(s: Step, name: (id: string) => string): string {
	if (s.type === 'wait') return t('{n} min warten', { n: s.minutes ?? 1 });
	if (s.type === 'notify') return `${t('Nachricht')}: ${s.title || s.text || '…'}`;
	if (s.type === 'scene') return s.entity ? name(s.entity) : t('Szene oder Skript starten');
	const ids = s.entities ?? [];
	const what = s.type === 'temperature' ? `${s.temperature ?? 20} °C` : t(DO[s.to ?? 'on'].name) + (s.level && (s.to ?? 'on') === 'on' ? ` ${s.level} %` : '');
	return `${what}: ${ids.length ? ids.slice(0, 2).map(name).join(', ') + (ids.length > 2 ? ` +${ids.length - 2}` : '') : '…'}`;
}

/** „23:00 · Mo, Di · 3 Schritte“. `name`: Name eines Geräts, `rule`: Zustand in Worten. */
export function describeFlow(f: Flow, name: (id: string) => string, rule: (r: Rule) => string): string {
	const days = f.days?.map((d) => (d === 'workday' ? t('Unter der Woche') : d === 'weekend' ? t('Am Wochenende') : t(WEEKDAY_LABEL[d as keyof typeof WEEKDAY_LABEL]))).join(', ');
	const n = f.steps?.length ?? 0;
	return [f.starts?.length ? f.starts.map((s) => sayStart(s, name, rule)).join(` ${t('oder')} `) : t('Nur von Hand'), days, n === 1 ? t('1 Schritt') : t('{n} Schritte', { n })].filter(Boolean).join(' · ');
}

/** Was es im Haus gibt, für die Vorschläge */
export interface Stock {
	lights: string[];
	/** nur Rollos, keine Tore */
	shutters: string[];
	media: string[];
	climates: string[];
	locks: string[];
}
export interface Idea {
	id: string;
	name: string;
	icon: string;
	help: string;
	make: (home: Stock) => { scene: Scene } | { flow: Flow } | undefined;
}
const device = (to: string, entities: string[], more: Partial<Step> = {}): Step[] => (entities.length ? [{ type: 'device', to, entities, ...more }] : []);
const flowOf = (flow: Flow) => (flow.steps?.length ? { flow } : undefined);
export const IDEAS: Idea[] = [
	{ id: 'night', name: 'Gute Nacht', icon: 'mdi:weather-night', help: 'Um 23 Uhr alle Lichter und Geräte aus, Rollos zu, Türen abschließen', make: (h) => flowOf({ name: 'Gute Nacht', starts: [{ type: 'time', at: '23:00' }], steps: [...device('off', [...h.lights, ...h.media]), ...device('close', h.shutters), ...device('lock', h.locks)] }) },
	{ id: 'wake', name: 'Aufstehen', icon: 'mdi:weather-sunset-up', help: 'Unter der Woche um 6:30 Uhr Rollos hoch und sanftes Licht', make: (h) => flowOf({ name: 'Aufstehen', starts: [{ type: 'time', at: '06:30' }], days: ['workday'], steps: [...device('open', h.shutters), ...device('on', h.lights.slice(0, 1), { level: 30 })] }) },
	{ id: 'leave', name: 'Verlassen', icon: 'mdi:home-export-outline', help: 'Wenn der Letzte geht: Lichter und Fernseher aus, Türen abschließen', make: (h) => flowOf({ name: 'Verlassen', starts: [{ type: 'away' }], steps: [...device('off', [...h.lights, ...h.media]), ...device('lock', h.locks)] }) },
	{ id: 'come', name: 'Heimkommen', icon: 'mdi:home-import-outline', help: 'Wenn der Erste im Dunkeln kommt, geht das Licht an', make: (h) => flowOf({ name: 'Heimkommen', starts: [{ type: 'home' }], sun: 'night', steps: device('on', h.lights.slice(0, 2), { level: 70 }) }) },
	{ id: 'holiday', name: 'Urlaub', icon: 'mdi:palm-tree', help: 'Abends drei Stunden Licht, solange niemand da ist', make: (h) => flowOf({ name: 'Urlaub', starts: [{ type: 'sunset', shift: 20 }], who: 'away', steps: h.lights.length ? [...device('on', h.lights.slice(0, 1), { level: 80 }), { type: 'wait', minutes: 180 }, ...device('off', h.lights.slice(0, 1))] : [] }) },
	{ id: 'guests', name: 'Gäste', icon: 'mdi:account-group-outline', help: 'Eine Szene mit hellem, warmem Licht', make: (h) => (h.lights.length ? { scene: { name: 'Gäste', icon: 'mdi:account-group-outline', entities: Object.fromEntries(h.lights.map((id) => [id, { state: 'on', brightness: 204 }])) } } : undefined) },
	{ id: 'movie', name: 'Kino', icon: 'mdi:movie-open-outline', help: 'Eine Szene: ein Licht gedimmt, der Rest aus, Rollos zu', make: (h) => (h.lights.length ? { scene: { name: 'Kino', icon: 'mdi:movie-open-outline', entities: { ...Object.fromEntries(h.lights.map((id, i) => [id, i ? { state: 'off' } : { state: 'on', brightness: 30 }])), ...Object.fromEntries(h.shutters.map((id) => [id, { state: 'closed', current_position: 0 }])) } } } : undefined) }
];
