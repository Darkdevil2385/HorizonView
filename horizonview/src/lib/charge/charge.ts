/**
 * Günstig laden: wann die Wallbox laden darf. Der Server rechnet damit alle halbe Minute, der Browser
 * nur für die Anzeige und in der Vorschau. Zeiten in ms, Preise in Cent je kWh.
 */
import { cheapestParts, cheapestWindow, centFactor, dayStart, joined, nextTime, sensorSlots, slotAt, type PriceSlot } from '../../cards/price/logic.ts';
import { phaseOf, type Phase } from '../../cards/wallbox/phase.ts';

/** Wie die Wallbox startet und stoppt */
export type Control =
	| { kind: 'press'; start: string; stop: string }
	/** `flip`: An heißt Pause */
	| { kind: 'switch'; entity: string; flip?: boolean }
	| { kind: 'select'; entity: string; on: string; off: string }
	| { kind: 'easee'; device: string }
	| { kind: 'keba' };
export interface ChargePlan {
	/** Aus der Wallbox abgeleitet, so gibt es je Wallbox höchstens einen Plan */
	id: string;
	control: Control;
	status?: string;
	charging?: string;
	plug?: string;
	power?: string;
	kind: 'price' | 'time' | 'cheap';
	/** Woher die Preise kommen, bei `time` ohne Bedeutung */
	source?: 'tibber' | 'sensor';
	entity?: string;
	home?: string;
	/** Bis zu diesem Preis wird geladen */
	below?: number;
	from?: string;
	to?: string;
	/** 0 ist Montag, leer: jeden Tag */
	days?: number[];
	hours?: number;
	until?: string;
	/** Darf zwischendurch pausieren, wenn es dadurch günstiger wird */
	split?: boolean;
}
export type Hold = 'charge' | 'stop';
/** Plan mit allem, was einen Neustart überleben muss */
export interface Saved {
	plan: ChargePlan;
	on: boolean;
	/** Von Hand gestartet oder angehalten, gilt bis zum Abstecken */
	hold?: { what: Hold; at: number };
	/** Bis dahin sollen die Stunden geladen sein, dazu gehört `got` */
	due?: number;
	got: number;
	/** Läuft am Stück, dann nicht mehr verschieben */
	running?: boolean;
	last?: number;
	want?: boolean;
	/** Versuche, seit sich der Wunsch geändert hat */
	tries: number;
	sent?: number;
	/** Die Wallbox hat seitdem schon geladen */
	seen?: boolean;
	/** Letzter Befehl von hier */
	did?: 'start' | 'stop';
}
export interface Look {
	phase: Phase;
	slots: PriceSlot[];
	/** Preis von jetzt */
	price?: number;
}
export type Why = 'gone' | 'free' | 'charge' | 'stop' | 'in' | 'out' | 'done' | 'later' | 'none';
export interface Outcome {
	saved: Saved;
	send?: 'start' | 'stop';
	why: Why;
	/** Wann geladen wird, soweit bekannt */
	parts: [from: number, to: number][];
}
/** Was der Browser über einen Plan erfährt */
export interface ChargeStatus {
	plan: ChargePlan;
	on: boolean;
	hold?: Hold;
	phase: Phase;
	why: Why;
	parts: [from: number, to: number][];
	/** Durchschnitt über `parts` */
	average?: number;
	price?: number;
	got: number;
	/** Mehrere Versuche ohne Wirkung */
	stuck?: boolean;
	error?: string;
}
export interface ChargeAnswer {
	plans: ChargeStatus[];
	/** Der Server hat keine eigene Anmeldung bei Home Assistant */
	off?: boolean;
}

export const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const chargeId = (entity: string) => entity.replace('.', '_');
export const isChargeId = (id: unknown): id is string => typeof id === 'string' && /^[a-z_]+_[a-z0-9_]{1,200}$/.test(id);

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const entity = (v: unknown, domains: string) => (typeof v === 'string' && new RegExp(`^(${domains})\\.[a-z0-9_]{1,200}$`).test(v) ? v : undefined);
const option = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 100 ? v : undefined);

function checkControl(raw: any): Control | undefined {
	switch (raw?.kind) {
		case 'press': {
			const [start, stop] = [entity(raw.start, 'button|input_button|script'), entity(raw.stop, 'button|input_button|script')];
			return start && stop && start !== stop ? { kind: 'press', start, stop } : undefined;
		}
		case 'switch': {
			const id = entity(raw.entity, 'switch|input_boolean');
			return id ? { kind: 'switch', entity: id, ...(raw.flip === true ? { flip: true } : {}) } : undefined;
		}
		case 'select': {
			const [id, on, off] = [entity(raw.entity, 'select|input_select'), option(raw.on), option(raw.off)];
			return id && on && off && on !== off ? { kind: 'select', entity: id, on, off } : undefined;
		}
		case 'easee':
			return typeof raw.device === 'string' && /^[a-z0-9]{8,64}$/i.test(raw.device) ? { kind: 'easee', device: raw.device } : undefined;
		case 'keba':
			return { kind: 'keba' };
	}
	return undefined;
}

/** Prüft fremde Eingaben. Das Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
export function checkCharge(raw: unknown): { plan: ChargePlan } | { error: string } {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	if (!isChargeId(r.id)) return { error: 'Keine Wallbox gewählt' };
	const control = checkControl(r.control);
	if (!control) return { error: 'Diese Wallbox lässt sich nicht starten und stoppen' };
	const kind = r.kind === 'time' || r.kind === 'cheap' ? r.kind : 'price';
	const plan: ChargePlan = { id: r.id, control, kind };
	for (const [key, domains] of [['status', 'sensor|binary_sensor'], ['charging', 'binary_sensor'], ['plug', 'binary_sensor'], ['power', 'sensor']] as const) {
		const id = entity(r[key], domains);
		if (id) plan[key] = id;
	}
	if (kind === 'time') {
		if (!TIME.test(String(r.from)) || !TIME.test(String(r.to))) return { error: 'Ungültige Uhrzeit' };
		if (r.from === r.to) return { error: 'Anfang und Ende sind gleich' };
		plan.from = r.from as string;
		plan.to = r.to as string;
		const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => Array.isArray(r.days) && r.days.includes(d));
		if (days.length && days.length < 7) plan.days = days;
		return { plan };
	}
	plan.source = r.source === 'tibber' ? 'tibber' : 'sensor';
	if (plan.source === 'sensor') {
		plan.entity = entity(r.entity, 'sensor|input_number|number');
		if (!plan.entity) return { error: 'Wähle, woher der Strompreis kommt' };
	} else if (option(r.home)) plan.home = r.home as string;
	if (kind === 'price') {
		const below = Number(r.below);
		if (r.below === undefined || r.below === null || r.below === '' || !Number.isFinite(below) || below < -100 || below > 500) return { error: 'Trage eine Preisgrenze ein' };
		plan.below = Math.round(below * 100) / 100;
		return { plan };
	}
	const hours = Number(r.hours);
	if (!(hours >= 0.5 && hours <= 12)) return { error: 'Zwischen einer halben und 12 Stunden' };
	if (!TIME.test(String(r.until))) return { error: 'Ungültige Uhrzeit' };
	plan.hours = Math.round(hours * 2) / 2;
	plan.until = r.until as string;
	if (r.split === true) plan.split = true;
	return { plan };
}

export type Command = [service: string, data: Record<string, unknown>];
export function commandOf(c: Control, what: 'start' | 'stop'): Command {
	const on = what === 'start';
	switch (c.kind) {
		case 'press': {
			const id = c[what];
			const domain = id.split('.')[0];
			return [`${domain}.${domain === 'script' ? 'turn_on' : 'press'}`, { entity_id: id }];
		}
		case 'switch':
			return [`${c.entity.split('.')[0]}.turn_${on !== Boolean(c.flip) ? 'on' : 'off'}`, { entity_id: c.entity }];
		case 'select':
			return [`${c.entity.split('.')[0]}.select_option`, { entity_id: c.entity, option: on ? c.on : c.off }];
		case 'easee':
			return ['easee.action_command', { device_id: c.device, action_command: on ? 'resume' : 'pause' }];
		case 'keba':
			return [`keba.${on ? 'enable' : 'disable'}`, {}];
	}
}

type Entity = { state: string; attributes?: Record<string, unknown> } | undefined;
/** Diese Entitäten braucht ein Plan */
export const needs = (p: ChargePlan): string[] => [...new Set([p.status, p.charging, p.plug, p.power, p.kind !== 'time' ? p.entity : undefined, p.control.kind === 'switch' ? p.control.entity : undefined].filter((id): id is string => Boolean(id)))];

/** `tibber`: Preisliste von Tibber, falls der Plan sie nutzt */
export function lookOf(p: ChargePlan, get: (id: string | undefined) => Entity, now: number, tibber: PriceSlot[] = []): Look {
	const power = get(p.power);
	const watts = Number.parseFloat(power?.state ?? '') * (power?.attributes?.unit_of_measurement === 'kW' ? 1000 : 1);
	const box = p.control.kind === 'switch' ? get(p.control.entity) : undefined;
	let phase = phaseOf({ status: p.status, charging: p.charging, plug: p.plug, power: p.power, switch: p.control.kind === 'switch' ? p.control.entity : undefined }, get as never, Number.isFinite(watts) ? watts : undefined);
	// Meldet die Wallbox selbst nichts, zählt der Schalter
	if (!p.status && !p.charging && !p.power && box && phase !== 'free' && phase !== 'gone') phase = (box.state === 'on') !== Boolean(p.control.kind === 'switch' && p.control.flip) ? 'charge' : 'wait';
	// Ohne jeden Sensor lässt sich nur auf gut Glück schalten
	if (![p.status, p.charging, p.plug, p.power, box && 'x'].some(Boolean)) phase = 'ready';
	if (p.kind === 'time') return { phase, slots: [] };
	const from = p.source === 'sensor' ? get(p.entity) : undefined;
	const slots = p.source === 'tibber' ? tibber : sensorSlots(from as { attributes?: Record<string, unknown> } | undefined);
	const direct = Number.parseFloat(from?.state ?? '') * centFactor(from?.attributes?.unit_of_measurement);
	return { phase, slots, price: slotAt(slots, now)?.price ?? (Number.isFinite(direct) ? direct : undefined) };
}

/** Nächste Zeiten eines festen Plans, die laufende zuerst */
export function windows(p: ChargePlan, now: number): [from: number, to: number][] {
	const at = (day: number, time: string) => new Date(dayStart(now, day)).setHours(Number(time.slice(0, 2)), Number(time.slice(3)));
	const out: [number, number][] = [];
	for (let day = -1; day <= 7; day++) {
		if (p.days && !p.days.includes((new Date(dayStart(now, day)).getDay() + 6) % 7)) continue;
		const span: [number, number] = [at(day, p.from!), at(p.to! <= p.from! ? day + 1 : day, p.to!)];
		if (span[1] > now) out.push(span);
	}
	return out;
}
/** Bis wann es ab `now` ohne Lücke Preise gibt */
function known(slots: PriceSlot[], now: number): number {
	return joined(slots.map((s) => [s.start, s.end] as [number, number])).find(([a, b]) => a <= now && b > now)?.[1] ?? now;
}

/** Was der Plan gerade will. `undefined`: nicht zu entscheiden, dann bleibt alles, wie es ist. */
function wish(s: Saved, look: Look, now: number): { want?: boolean; why: Why; parts: [number, number][] } {
	const p = s.plan;
	const inside = (parts: [number, number][]) => parts.some(([a, b]) => a <= now && now < b);
	if (p.kind === 'time') {
		const parts = windows(p, now);
		const want = inside(parts);
		return { want, why: want ? 'in' : 'out', parts: parts.slice(0, 3) };
	}
	if (p.kind === 'price') {
		const parts = joined(look.slots.filter((x) => x.end > now && x.price <= p.below!).map((x) => [x.start, x.end] as [number, number]));
		if (look.price === undefined) return { why: 'none', parts };
		const want = look.price <= p.below!;
		return { want, why: want ? 'in' : 'out', parts };
	}
	const left = p.hours! * HOUR - s.got;
	if (left < 60_000) return { want: false, why: 'done', parts: [] };
	const due = s.due!;
	// Ab jetzt reicht es nur noch, wenn durchgeladen wird
	if (due - now <= left) return { want: true, why: 'in', parts: [[now, due]] };
	if (!p.split && s.running) return { want: true, why: 'in', parts: [[now, now + left]] };
	// Die Preise für morgen kommen erst am Nachmittag
	if (known(look.slots, now) < due) return { want: false, why: look.slots.some((x) => x.end > now) ? 'later' : 'none', parts: [] };
	const best = p.split ? undefined : cheapestWindow(look.slots, left / HOUR, now, due);
	const parts = p.split ? cheapestParts(look.slots, left, now, due) : best ? [[best.start, best.end] as [number, number]] : [];
	const want = inside(parts);
	return { want, why: want ? 'in' : 'out', parts };
}

/** So oft wird ein Start versucht. Danach will das Auto wohl nicht, zum Beispiel weil es voll ist. */
const TRIES = 3;
const GAP = 3 * 60_000;
/** Ein Schritt: neuer Stand und was die Wallbox jetzt tun soll */
export function step(old: Saved, look: Look, now: number): Outcome {
	const s: Saved = { ...old, last: now };
	const passed = old.last === undefined ? 0 : Math.min(5 * 60_000, Math.max(0, now - old.last));
	const { phase } = look;
	const charging = phase === 'charge';
	if (s.plan.kind === 'cheap') {
		const due = nextTime(s.plan.until, now)!;
		if (s.due !== due) Object.assign(s, { due, got: 0, running: false });
		else if (charging) s.got = Math.min(s.plan.hours! * HOUR, s.got + passed);
	}
	if (s.hold && now - s.hold.at > DAY) s.hold = undefined;
	if (phase === 'free') Object.assign(s, { hold: undefined, got: 0, running: false, want: undefined, tries: 0, sent: undefined, seen: false });
	const plan = wish(s, look, now);
	if (phase === 'free' || phase === 'gone') return { saved: s, why: phase, parts: plan.parts };
	const want = s.hold ? s.hold.what === 'charge' : plan.want;
	const why = s.hold?.what ?? plan.why;
	s.running = !s.hold && plan.want === true;
	const out: Outcome = { saved: s, why, parts: plan.parts };
	if (want === undefined) return out;
	if (want !== old.want) Object.assign(s, { want, tries: 0, sent: undefined, seen: false });
	const ready = s.sent === undefined || now - s.sent >= (s.tries < TRIES ? GAP : 5 * GAP);
	if (want) {
		if (charging) s.seen = true;
		// Wer danach selbst stoppt, wird nicht überstimmt
		else if (!s.seen && s.tries < TRIES && ready) out.send = 'start';
	} else if (!charging) s.tries = 0;
	else if (ready) out.send = 'stop';
	if (out.send) Object.assign(s, { sent: now, tries: s.tries + 1, did: out.send });
	return out;
}

/** Vor dem ersten Schritt, nach dem Ändern und nach einem Eingriff von Hand */
export const fresh = (plan: ChargePlan, on: boolean, old?: Saved): Saved => ({ plan, on, got: old?.plan.kind === 'cheap' && plan.kind === 'cheap' ? old.got : 0, due: old?.due, hold: old?.hold, did: old?.did, tries: 0 });
export const held = (s: Saved, what: Hold | undefined, now: number): Saved => ({ ...s, hold: what && { what, at: now }, want: undefined, running: false, tries: 0, sent: undefined, seen: false });

export function statusOf(o: Outcome, look: Look, error?: string): ChargeStatus {
	const { plan, on, hold, got, tries } = o.saved;
	const inside = look.slots.flatMap((x) => o.parts.map(([a, b]) => ({ ms: Math.min(x.end, b) - Math.max(x.start, a), price: x.price }))).filter((x) => x.ms > 0);
	const ms = inside.reduce((sum, x) => sum + x.ms, 0);
	return { plan, on, hold: hold?.what, phase: look.phase, why: o.why, parts: o.parts, average: ms ? inside.reduce((sum, x) => sum + x.ms * x.price, 0) / ms : undefined, price: look.price, got, stuck: tries >= TRIES && !o.saved.seen, error };
}
