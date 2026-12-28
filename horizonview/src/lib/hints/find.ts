import type { HassEntity } from 'home-assistant-js-websocket';
import type { EntityEntry } from '$lib/ha/ha.svelte';
import { clock, domainOf, duration, isGone, nameOf, number } from '$lib/ha/format';
import { t } from '$lib/i18n';
import { isSet, matches, type Rule } from '$lib/rules';
import { isOn } from '$lib/ha/format';
import { current, warnIcon, type Warning } from '$lib/outside/outside';
import { when } from '$lib/outside/when';
import type { Action } from '$lib/types';
import { SAY, wantsAir, type Air } from '$cards/air/logic';
import { applianceKind } from '$cards/appliance/logic';
import { SIGHTS, type Sight } from '$cards/cameras/logic';
import { SEES, type Sighting } from './cameras';

/** Eigener Hinweis aus den Einstellungen */
export interface OwnHint extends Rule {
	text?: string;
	icon?: string;
	minutes?: number;
	urgent?: boolean;
	button?: string;
	action?: Action;
}
/** Steht in `dashboard.hints`. Ohne Angabe gilt, was in `fields.ts` als Start steht. */
export interface HintConfig {
	show?: boolean;
	bell?: boolean;
	urgent?: boolean;
	safety?: boolean;
	gate?: boolean;
	gateMinutes?: number;
	door?: boolean;
	doorMinutes?: number;
	lock?: boolean;
	lockMinutes?: number;
	heat?: boolean;
	rain?: boolean;
	storm?: boolean;
	/** ab welcher Stufe, siehe `Warning` */
	stormFrom?: string;
	air?: boolean;
	/** Kameras: was, welche, wie lange und ob kurz eingeblendet */
	camera?: boolean;
	cameraSees?: Sight[];
	cameraOnly?: string[];
	cameraMinutes?: number;
	cameraPop?: boolean;
	appliance?: boolean;
	waste?: boolean;
	wasteFrom?: string;
	battery?: boolean;
	batteryBelow?: number;
	todo?: string;
	trouble?: boolean;
	update?: boolean;
	own?: OwnHint[];
	/** Diese Geräte nie melden */
	hide?: string[];
}
export type HintKind = 'safety' | 'gate' | 'door' | 'lock' | 'heat' | 'rain' | 'storm' | 'air' | 'camera' | 'appliance' | 'waste' | 'battery' | 'trouble' | 'update' | 'own';
export const KINDS: [HintKind, string][] = [
	['safety', 'Rauch, Wasser und Alarm'], ['gate', 'Offene Tore'], ['door', 'Offene Türen'], ['lock', 'Offene Schlösser'], ['heat', 'Fenster und Heizung'], ['rain', 'Fenster bei Regen'], ['storm', 'Unwetter'], ['air', 'Schlechte Raumluft'],
	['camera', 'Kameras'], ['appliance', 'Waschmaschine und Co.'], ['waste', 'Müllabfuhr'], ['battery', 'Schwache Batterien'], ['trouble', 'Störungen'], ['update', 'Updates'], ['own', 'Eigene Hinweise']
];
/** Nur auf Wunsch */
const OFF: HintKind[] = ['lock', 'update', 'storm', 'air', 'camera'];

export interface HintButton {
	label: string;
	icon: string;
	confirm?: string;
	call?: [service: string, data: Record<string, unknown>, target?: Record<string, unknown>][];
	action?: Action;
	/** danach gilt der Hinweis als erledigt */
	done?: boolean;
	/** Klimagerät und seine Betriebsart, damit man es später wieder einschalten kann */
	pause?: [id: string, mode: string];
}
export interface Hint {
	id: string;
	kind: HintKind;
	level: 'bad' | 'warn' | 'info';
	icon: string;
	title: string;
	text: string;
	/** Geräte, um die es geht */
	ids: string[];
	/** Kennzeichnet diesen Vorfall. Ändert er sich, zählt „Erledigt“ nicht mehr. */
	stamp: string;
	button?: HintButton;
}
/** Was erledigt ist, gilt für alle Geräte im Haus */
export interface Done {
	id: string;
	stamp: string;
	at: number;
}
export interface Pickup {
	name: string;
	icon?: string;
	days: number;
}
export interface Home {
	all: HassEntity[];
	entry: (id: string) => EntityEntry | undefined;
	now: Date;
	done: Done[];
	weather?: string;
	pickups?: Pickup[];
	admin?: boolean;
	/** Amtliche Warnungen des Deutschen Wetterdienstes */
	warnings?: Warning[];
	/** Räume mit ihrer Luft, siehe Karte „Raumluft“ */
	air?: Air[];
	/** Was Kameras zuletzt erkannt haben */
	sights?: Sighting[];
	/** Eigene Namen aus den Karten, je Gerät */
	names?: Map<string, string>;
}

/** „Rauchmelder Flur Batterie“ → „Rauchmelder Flur“ */
export const shortName = (name: string) => name.replace(/[\s_-]*(Batterie|Battery|Akku)([\s-]*(level|stand|niedrig|low))?$/i, '') || name;
/** Batterien zum Wechseln, die leerste zuerst. Je Gerät eine, bei `below` über 100 alle. */
export function weakBatteries(home: Pick<Home, 'all' | 'entry'>, below: number, all = home.all.filter((e) => !home.entry(e.entity_id)?.hidden_by), device = (id: string) => home.entry(id)?.device_id ?? id): HassEntity[] {
	/** Speicher, Autos, Handys und Sauger laden sich auf, dort ist nichts zu wechseln */
	const loads = new Set<string>();
	const kind = (e: HassEntity) => String(e.attributes.device_class ?? '');
	for (const e of home.all) {
		const own = home.entry(e.entity_id)?.device_id;
		if (own && (CHARGES.has(domainOf(e.entity_id)) || ['battery_charging', 'power', 'energy', 'energy_storage'].includes(kind(e)))) loads.add(own);
	}
	const weak = new Map<string, HassEntity>();
	for (const e of all) {
		if (kind(e) !== 'battery' || isGone(e)) continue;
		const entry = home.entry(e.entity_id);
		if (entry?.platform === 'mobile_app' || (entry?.device_id && loads.has(entry.device_id))) continue;
		const low = domainOf(e.entity_id) === 'binary_sensor' ? e.state === 'on' : domainOf(e.entity_id) === 'sensor' && e.attributes.unit_of_measurement === '%' && Number(e.state) < below;
		// Manche Geräte melden Prozent und „schwach“: der Wert sagt mehr
		if (low && (!weak.has(device(e.entity_id)) || domainOf(e.entity_id) === 'sensor')) weak.set(device(e.entity_id), e);
	}
	return [...weak.values()].sort((a, b) => (Number(a.state) || 0) - (Number(b.state) || 0));
}

export const SAFETY: Record<string, [string, string]> = {
	smoke: ['Rauch erkannt', 'mdi:smoke-detector-alert'], gas: ['Gas erkannt', 'mdi:gas-cylinder'], carbon_monoxide: ['Kohlenmonoxid erkannt', 'mdi:molecule-co'],
	moisture: ['Wasser erkannt', 'mdi:water-alert'], safety: ['Gefahr erkannt', 'mdi:alert']
};
const FINISHED = /^(finish|finished|end|ended|done|complete|completed|program_ended|running_end|fertig|beendet)$/i;
export const SEEN: Record<Sight, string> = { bell: 'Es klingelt', person: 'Person erkannt', package: 'Paket erkannt', vehicle: 'Fahrzeug erkannt', animal: 'Tier erkannt', motion: 'Bewegung erkannt' };
const RAIN = ['rainy', 'pouring', 'lightning-rainy', 'hail', 'snowy-rainy'];
/** Lädt sich selbst oder ist kein Gerät mit Batterie zum Wechseln */
const CHARGES = new Set(['vacuum', 'lawn_mower', 'device_tracker']);

/** Kurze Prüfsumme: Der Server merkt sich nur kleine Texte */
export function mark(text: string): string {
	let h = 5381;
	for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
	return h.toString(36);
}
const minutesOf = (value: unknown, start: number) => (value === undefined || value === null || value === '' ? start : Math.max(0, Number(value) || 0));

/** Heizt oder kühlt das Klimagerät gerade wirklich? Eine auf 18° gestellte Heizung im Sommer zählt nicht. */
export function works(e: HassEntity | undefined): 'heat' | 'cool' | undefined {
	if (!e || isGone(e) || e.state === 'off') return;
	const { hvac_action: action, temperature: want, current_temperature: now } = e.attributes;
	if (action === 'heating' || action === 'preheating') return 'heat';
	if (action === 'cooling') return 'cool';
	if (action === 'off') return;
	const known = typeof want === 'number' && typeof now === 'number';
	if (e.state === 'heat') return !known || want > now - 0.5 ? 'heat' : undefined;
	if (e.state === 'cool') return !known || want < now + 0.5 ? 'cool' : undefined;
	if (!action && known && (e.state === 'auto' || e.state === 'heat_cool') && want > now) return 'heat';
}

export function findHints(home: Home, c: HintConfig = {}): Hint[] {
	if (c.show === false) return [];
	const on = (kind: HintKind) => (kind === 'own' ? true : (c[kind] ?? !OFF.includes(kind)));
	const now = home.now.getTime();
	const hidden = new Set(c.hide ?? []);
	const all = home.all.filter((e) => !hidden.has(e.entity_id) && !home.entry(e.entity_id)?.hidden_by);
	const byId = new Map(all.map((e) => [e.entity_id, e]));
	const of = (domain: string) => all.filter((e) => domainOf(e.entity_id) === domain);
	const sensors = of('binary_sensor').filter((e) => e.state === 'on');
	const cls = (e: HassEntity) => String(e.attributes.device_class ?? '');
	const age = (e: HassEntity) => (now - Date.parse(e.last_changed)) / 60_000;
	const since = (e: HassEntity) => t('Seit {time}', { time: duration(Math.max(1, age(e))) });
	const name = (e: HassEntity) => home.names?.get(e.entity_id) || nameOf(e, e.entity_id);
	const device = (id: string) => home.entry(id)?.device_id || id;
	const area = (id: string) => home.entry(id)?.area_id || undefined;
	const out: Hint[] = [];
	const add = (kind: HintKind, key: string, level: Hint['level'], icon: string, title: string, text: string, ids: string[], stamp: string, button?: HintButton) => out.push({ id: `${kind}:${key}`, kind, level, icon, title, text, ids, stamp, button });
	const one = (kind: HintKind, level: Hint['level'], icon: string, title: string, e: HassEntity, text = since(e), button?: HintButton) => add(kind, e.entity_id, level, icon, title, text, [e.entity_id], e.last_changed, button);

	if (on('safety')) {
		for (const e of sensors) if (SAFETY[cls(e)]) one('safety', 'bad', SAFETY[cls(e)][1], t(SAFETY[cls(e)][0]), e, `${name(e)} · ${since(e)}`);
		for (const e of of('alarm_control_panel')) if (e.state === 'triggered') one('safety', 'bad', 'mdi:shield-alert', t('Alarm ausgelöst'), e, `${name(e)} · ${since(e)}`);
	}

	const isGate = (e: HassEntity) => ['garage', 'gate'].includes(cls(e));
	if (on('gate')) {
		const wait = minutesOf(c.gateMinutes, 15);
		const gates = of('cover').filter((e) => isGate(e) && e.state === 'open');
		const seen = new Set(gates.map((e) => device(e.entity_id)));
		for (const e of gates)
			if (age(e) >= wait)
				one('gate', 'warn', 'mdi:garage-open-variant', t('{name} ist offen', { name: name(e) }), e, since(e),
					Number(e.attributes.supported_features ?? 2) & 2 ? { label: t('Schließen'), icon: 'mdi:arrow-down', confirm: t('{name} jetzt schließen?', { name: name(e) }), call: [['cover.close_cover', {}, { entity_id: e.entity_id }]] } : undefined);
		for (const e of sensors) if (cls(e) === 'garage_door' && !seen.has(device(e.entity_id)) && age(e) >= wait) one('gate', 'warn', 'mdi:garage-open-variant', t('{name} ist offen', { name: name(e) }), e);
	}
	if (on('door')) for (const e of sensors) if (['door', 'opening'].includes(cls(e)) && age(e) >= minutesOf(c.doorMinutes, 10)) one('door', 'warn', 'mdi:door-open', t('{name} ist offen', { name: name(e) }), e);
	if (on('lock'))
		for (const e of of('lock'))
			if (e.state === 'unlocked' && age(e) >= minutesOf(c.lockMinutes, 10))
				one('lock', 'warn', 'mdi:lock-open-alert-outline', t('{name} ist nicht verriegelt', { name: name(e) }), e, since(e), { label: t('Verriegeln'), icon: 'mdi:lock-outline', call: [['lock.lock', {}, { entity_id: e.entity_id }]] });

	const windows = [...sensors.filter((e) => cls(e) === 'window'), ...of('cover').filter((e) => cls(e) === 'window' && e.state === 'open')];
	const names = (list: HassEntity[]) => list.map(name).join(', ');
	if (on('heat'))
		for (const e of of('climate')) {
			const room = area(e.entity_id);
			const open = room ? windows.filter((w) => area(w.entity_id) === room) : [];
			const mode = works(e);
			const long = open.filter((w) => age(w) >= 5);
			const target = { entity_id: e.entity_id };
			if (mode && long.length)
				add('heat', e.entity_id, 'warn', 'mdi:window-open-variant', mode === 'heat' ? t('Fenster offen, Heizung läuft') : t('Fenster offen, Klima kühlt'), `${names(long)} · ${name(e)}`, [...long.map((w) => w.entity_id), e.entity_id], mark(long.map((w) => w.entity_id + w.last_changed).join()),
					{ label: t('Pausieren'), icon: 'mdi:pause', call: [['climate.set_hvac_mode', { hvac_mode: 'off' }, target]], pause: [e.entity_id, e.state] });
			const paused = home.done.find((d) => d.id === `pause:${e.entity_id}`);
			if (paused && e.state === 'off' && !open.length)
				add('heat', `resume:${e.entity_id}`, 'warn', 'mdi:radiator-off', t('{name} ist noch aus', { name: name(e) }), t('Das Fenster ist wieder zu.'), [e.entity_id], String(paused.at), { label: t('Einschalten'), icon: 'mdi:radiator', call: [['climate.set_hvac_mode', { hvac_mode: paused.stamp }, target]] });
		}
	const sky = all.find((e) => e.entity_id === home.weather) ?? of('weather')[0];
	if (on('rain') && windows.length && sky && RAIN.includes(sky.state))
		add('rain', 'all', 'warn', 'mdi:weather-pouring', windows.length === 1 ? t('Es regnet, ein Fenster ist offen') : t('Es regnet, {n} Fenster sind offen', { n: windows.length }), names(windows), windows.map((w) => w.entity_id), mark(windows.map((w) => w.entity_id).sort().join() + home.now.toDateString()));

	if (on('storm'))
		for (const w of current(home.warnings, now))
			if (w.level >= (Number(c.stormFrom) || 2)) add('storm', mark(w.event), w.level >= 3 ? 'bad' : w.level === 2 ? 'warn' : 'info', warnIcon(w.event), t('Warnung: {name}', { name: t(w.event) }), when(w, home.now), [], `${w.level}-${new Date(w.from ?? w.to ?? now).toDateString().replaceAll(' ', '')}`);

	if (on('air'))
		for (const a of home.air ?? [])
			// Einmal am Tag genügt: „Erledigt“ gilt bis morgen
			if (wantsAir(a) && !hidden.has(a.room.humidity ?? '') && !hidden.has(a.room.co2 ?? ''))
				add('air', a.room.key, a.level === 2 ? 'warn' : 'info', SAY[a.say][2], t('{name}: lüften', { name: a.room.name }), t(SAY[a.say][1]), [a.room.co2, a.room.humidity].filter((id) => id !== undefined), home.now.toDateString().replaceAll(' ', ''));

	if (on('camera')) {
		const wait = minutesOf(c.cameraMinutes, 30) * 60_000;
		const fresh = (home.sights ?? []).filter((s) => (s.on || now - s.last <= wait) && !hidden.has(s.camera));
		for (const [kind, icon] of SIGHTS) {
			if (!(c.cameraSees ?? SEES).includes(kind)) continue;
			const seen = new Set<string>();
			for (const s of fresh.filter((x) => x.kind === kind).sort((a, b) => b.start - a.start)) {
				// Wer vorbeigeht, bewegt sich auch: einmal melden genügt
				if (seen.has(s.camera) || (kind === 'motion' && fresh.some((x) => x.camera === s.camera && x.kind !== 'motion' && (c.cameraSees ?? SEES).includes(x.kind)))) continue;
				seen.add(s.camera);
				add('camera', `${s.camera}.${kind}`, kind === 'bell' || kind === 'person' ? 'warn' : 'info', icon, t(SEEN[kind]), `${s.name} · ${clock(s.start)}`, [s.camera], String(Math.round(s.start / 1000)), { label: t('Ansehen'), icon: 'mdi:cctv', action: { type: 'details', entity: s.camera } });
			}
		}
	}

	if (on('appliance')) {
		const seen = new Set<string>();
		for (const e of of('sensor')) {
			const kind = FINISHED.test(e.state) && applianceKind(e.entity_id);
			if (!kind || age(e) > 24 * 60 || seen.has(kind.stem)) continue;
			seen.add(kind.stem);
			add('appliance', kind.stem, 'info', kind.icon, t('{name} ist fertig', { name: home.names?.get(e.entity_id) || t(kind.name) }), since(e), [e.entity_id], e.last_changed);
		}
	}

	if (on('waste') && home.pickups?.length) {
		const [h, m] = String(c.wasteFrom || '16:00').split(':').map(Number);
		const evening = home.now.getHours() * 60 + home.now.getMinutes() >= (h || 0) * 60 + (m || 0);
		for (const day of [0, 1]) {
			const list = home.pickups.filter((p) => p.days === day);
			if (!list.length || (day === 1 && !evening)) continue;
			const bins = list.map((p) => p.name).join(', ');
			// Heute und am Abend davor ist es dieselbe Abholung: einmal erledigt genügt
			const date = new Date(home.now.getFullYear(), home.now.getMonth(), home.now.getDate() + day).toDateString();
			add('waste', mark(date), day ? 'info' : 'warn', list[0].icon || 'mdi:trash-can-outline', day ? t('Morgen: {name}', { name: bins }) : t('Heute: {name}', { name: bins }), t('Tonne rausstellen'), [], mark(date + bins));
		}
	}

	if (on('battery')) {
		const below = minutesOf(c.batteryBelow, 15);
		const list = weakBatteries(home, below, all, device);
		const short = (e: HassEntity) => shortName(name(e));
		if (list.length)
			add('battery', 'all', 'warn', 'mdi:battery-alert-variant-outline', list.length === 1 ? t('Batterie schwach') : t('{n} Batterien schwach', { n: list.length }), list.map((e) => (Number.isFinite(Number(e.state)) ? `${short(e)} ${number(Number(e.state), 0)}\u00a0%` : short(e))).join(', '), list.map((e) => e.entity_id), mark(list.map((e) => e.entity_id).sort().join()),
				c.todo ? { label: t('Auf die Liste'), icon: 'mdi:clipboard-plus-outline', done: true, call: list.map((e) => ['todo.add_item', { item: t('Batterie wechseln: {name}', { name: short(e) }) }, { entity_id: c.todo }]) } : undefined);
	}

	if (on('trouble')) {
		const broken = new Map<string, HassEntity[]>();
		const put = (e: HassEntity) => broken.set(device(e.entity_id), [...(broken.get(device(e.entity_id)) ?? []), e]);
		for (const e of all) if (['vacuum', 'lawn_mower'].includes(domainOf(e.entity_id)) && e.state === 'error') put(e);
		for (const e of sensors) if (cls(e) === 'problem' && age(e) >= 5) put(e);
		for (const [key, list] of broken) {
			const why = list[0].attributes.error ?? list[0].attributes.status;
			const robot = domainOf(list[0].entity_id) !== 'binary_sensor';
			add('trouble', key, 'warn', robot ? 'mdi:robot-vacuum-alert' : 'mdi:alert-circle-outline', robot ? t('{name} braucht Hilfe', { name: name(list[0]) }) : list.length > 1 ? t('{n} Störungen', { n: list.length }) : t('Störung'), robot && typeof why === 'string' && why ? why : names(robot ? list.slice(0, 1) : list), list.map((e) => e.entity_id), mark(list.map((e) => e.entity_id).join()));
		}
	}
	if (on('update') && home.admin) {
		const list = of('update').filter((e) => e.state === 'on');
		if (list.length) add('update', 'all', 'info', 'mdi:package-up', list.length === 1 ? t('Ein Update ist da') : t('{n} Updates sind da', { n: list.length }), names(list), list.map((e) => e.entity_id), mark(list.map((e) => e.entity_id + e.attributes.latest_version).join()));
	}

	for (const r of c.own ?? []) {
		const e = byId.get(r.entity ?? '');
		if (!e || isGone(e) || age(e) < minutesOf(r.minutes, 0)) continue;
		if (!(isSet(r) ? matches(r, (id) => byId.get(id ?? '')) : isOn(e) !== Boolean(r.not))) continue;
		// Bei Zahlen ändert sich der Zeitpunkt ständig, dort gilt „Erledigt“ für diesen Tag
		const stamp = Number.isFinite(Number.parseFloat(e.state)) ? mark(home.now.toDateString()) : e.last_changed;
		const act = r.action?.type && r.action.type !== 'none' ? r.action : undefined;
		add('own', mark(`${r.entity}|${r.text ?? ''}`), r.urgent ? 'bad' : 'info', r.icon || 'mdi:bell-ring-outline', r.text?.trim() || name(e), r.text?.trim() ? `${name(e)} · ${since(e)}` : since(e), [e.entity_id], stamp, act && { label: r.button?.trim() || t('Ausführen'), icon: 'mdi:gesture-tap', action: act });
	}

	const rank = { bad: 0, warn: 1, info: 2 };
	return out.filter((h) => !home.done.some((d) => d.id === h.id && d.stamp === h.stamp)).sort((a, b) => rank[a.level] - rank[b.level]);
}
