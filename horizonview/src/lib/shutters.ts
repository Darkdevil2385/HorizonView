/**
 * Zeiten für Rollos. Je Rollo eine normale Automation in Home Assistant, darum fahren sie auch ohne offenes Dashboard
 * und ohne zusätzliche Integration. Die Eingaben stehen zusätzlich in `variables`, damit HorizonView sie wieder lesen kann.
 */
import { WEEKDAYS } from './timers.ts';

export interface Move {
	/** Feste Uhrzeit oder Sonne: Öffnen bei Sonnenaufgang, Schließen bei Sonnenuntergang */
	by: 'time' | 'sun';
	at?: string;
	/** Minuten nach (oder mit Minus vor) der Sonne */
	shift?: number;
	/** Bei Sonne: nicht früher und spätestens */
	from?: string;
	to?: string;
	/** Samstag und Sonntag: eigene Zeit (bei Sonne: nicht früher als) oder gar nicht */
	weekend?: string;
	/** Wie weit offen, ohne Angabe ganz auf oder ganz zu */
	position?: number;
}
export interface Plan {
	entity_id: string;
	open?: Move;
	close?: Move;
	/** Fensterkontakt: Steht das Fenster offen, wartet das Schließen */
	window?: string;
}
export type What = 'open' | 'close';
export const WHATS: What[] = ['open', 'close'];

const PREFIX = 'horizon_shutter_';
const COVER = /^cover\.[a-z0-9_]{1,200}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isShutterId = (id: unknown): id is string => typeof id === 'string' && /^horizon_shutter_[a-z0-9_]{1,200}$/.test(id);
/** Aus dem Rollo abgeleitet, so gibt es je Rollo höchstens eine Automation */
export const shutterId = (entity: string) => PREFIX + entity.slice(entity.indexOf('.') + 1);
/** Tore und Türen fahren nie von selbst */
export const GATES = ['garage', 'gate', 'door'];
/** So lange wartet das Schließen auf ein offenes Fenster */
const PATIENCE = { hours: 8 };

function checkMove(raw: unknown, what: What): Move | string | undefined {
	if (!raw || typeof raw !== 'object') return undefined;
	const r = raw as Record<string, unknown>;
	const time = (key: string) => (typeof r[key] === 'string' && TIME.test(r[key] as string) ? (r[key] as string) : undefined);
	const bad = ['at', 'from', 'to'].some((key) => r[key] && !time(key)) || (r.weekend && r.weekend !== 'off' && !time('weekend'));
	if (bad) return 'Ungültige Uhrzeit';
	const move: Move = { by: r.by === 'sun' ? 'sun' : 'time' };
	if (move.by === 'time') {
		if (!time('at')) return what === 'open' ? 'Beim Öffnen fehlt die Uhrzeit' : 'Beim Schließen fehlt die Uhrzeit';
		move.at = time('at');
	} else {
		const shift = Math.round(Math.min(240, Math.max(-240, Number(r.shift) || 0)));
		if (shift) move.shift = shift;
		if (time('from')) move.from = time('from');
		if (time('to')) move.to = time('to');
	}
	if (r.weekend) move.weekend = r.weekend as string;
	if (move.to && [move.from, move.weekend].some((x) => x && x !== 'off' && x >= move.to!)) return '„Spätestens“ muss nach „Nicht vor“ liegen';
	const position = r.position === undefined || r.position === '' ? NaN : Math.round(Number(r.position));
	if (position >= 0 && position <= 100 && position !== (what === 'open' ? 100 : 0)) move.position = position;
	return move;
}
/** Prüft fremde Eingaben. Das Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
export function checkPlan(raw: unknown): { plan: Plan } | { error: string } {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	if (typeof r.entity_id !== 'string' || !COVER.test(r.entity_id)) return { error: 'Das ist kein Rollo' };
	const plan: Plan = { entity_id: r.entity_id };
	for (const what of WHATS) {
		const move = checkMove(r[what], what);
		if (typeof move === 'string') return { error: move };
		if (move) plan[what] = move;
	}
	if (!plan.open && !plan.close) return { error: 'Wähle, wann das Rollo öffnen oder schließen soll' };
	if (plan.open?.by === 'time' && plan.close?.by === 'time' && plan.open.at === plan.close.at) return { error: 'Öffnen und Schließen haben dieselbe Uhrzeit' };
	if (typeof r.window === 'string' && /^binary_sensor\.[a-z0-9_]{1,200}$/.test(r.window)) plan.window = r.window;
	return { plan };
}

const isWeekend = (day: Date) => [0, 6].includes(day.getDay());
/** Werktage und Wochenende getrennt, wenn sie sich unterscheiden. Fehlt eine Gruppe, fährt das Rollo dort nicht. */
function groups(move: Move): { days?: string[]; at?: string; from?: string }[] {
	const base = { at: move.at, from: move.from };
	if (!move.weekend) return [base];
	const work = { ...base, days: WEEKDAYS.slice(0, 5) as string[] };
	return move.weekend === 'off' ? [work] : [work, { days: WEEKDAYS.slice(5) as string[], ...(move.by === 'time' ? { at: move.weekend } : { from: move.weekend }) }];
}
/** Auslöser mit den Bedingungen, unter denen er zählt */
function moments(move: Move, what: What): { trigger: object; conditions: object[] }[] {
	const clock = (time: string) => ({ trigger: 'time', at: `${time}:00` });
	const event = what === 'open' ? 'sunrise' : 'sunset';
	const offset = (move.shift ?? 0) * 60;
	const passed = { condition: 'sun', after: event, after_offset: offset };
	return groups(move).flatMap(({ days, at, from }) => {
		const day = days ? [{ condition: 'time', weekday: days }] : [];
		if (move.by === 'time') return [{ trigger: clock(at!), conditions: day }];
		const span = from || move.to ? [{ condition: 'time', ...(from ? { after: `${from}:00` } : {}), ...(move.to ? { before: `${move.to}:00` } : {}) }] : [];
		return [
			{ trigger: { trigger: 'sun', event, offset }, conditions: [...day, ...span] },
			// Sonne war schon früher: zur frühesten Zeit nachholen
			...(from ? [{ trigger: clock(from), conditions: [...day, passed] }] : []),
			// Sonne kommt erst später: zur spätesten Zeit vorziehen
			...(move.to ? [{ trigger: clock(move.to), conditions: [...day, { condition: 'not', conditions: [passed] }] }] : [])
		];
	});
}
function drive(plan: Plan, what: What): object[] {
	const target = { entity_id: plan.entity_id };
	const position = plan[what]!.position;
	const go = position === undefined ? { action: `cover.${what}_cover`, target } : { action: 'cover.set_cover_position', target, data: { position } };
	if (what === 'open' || !plan.window) return [go];
	const wait = { wait_for_trigger: [{ trigger: 'state', entity_id: plan.window, to: 'off' }], timeout: PATIENCE, continue_on_timeout: false };
	return [{ if: [{ condition: 'state', entity_id: plan.window, state: 'on' }], then: [wait] }, go];
}
/** Automation für Home Assistant. `plan` muss durch `checkPlan` gelaufen sein. */
export function buildShutter(plan: Plan, name: string) {
	const used = WHATS.filter((what) => plan[what]).map((what) => ({ what, list: moments(plan[what]!, what).map((m, i) => ({ ...m, id: `${what}_${i + 1}` })) }));
	const all = used.flatMap((u) => u.list);
	return {
		alias: `Rollo-Zeiten ${name}`,
		description: 'Von HorizonView angelegt. Änderungen bitte dort machen.',
		variables: { horizon_shutter: plan },
		triggers: all.map((m) => ({ ...m.trigger, id: m.id })),
		// Hier oben, damit ein Auslöser, der heute nicht zählt, kein wartendes Schließen abbricht
		conditions: [{ condition: 'or', conditions: all.map((m) => ({ condition: 'and', conditions: [{ condition: 'trigger', id: m.id }, ...m.conditions] })) }],
		actions: [{ choose: used.map((u) => ({ conditions: [{ condition: 'trigger', id: u.list.map((m) => m.id) }], sequence: drive(plan, u.what) })) }],
		mode: 'restart'
	};
}

const stable = (v: unknown): string => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${k}:${stable((v as any)[k])}`).join()}}` : (JSON.stringify(v) ?? 'null'));
/** `edited`: in Home Assistant von Hand verändert */
export function readShutter(config: any): { plan: Plan; edited: boolean } | undefined {
	const checked = checkPlan(config?.variables?.horizon_shutter);
	if ('error' in checked) return undefined;
	const parts = (c: any) => stable([c.triggers ?? [], c.conditions ?? [], c.actions ?? []]);
	return { plan: checked.plan, edited: parts(config) !== parts(buildShutter(checked.plan, '')) };
}

/** Nächster Auf- und Untergang laut `sun.sun` */
export interface Sun {
	rising?: Date;
	setting?: Date;
}
const pad = (n: number) => String(n).padStart(2, '0');
export const clockOf = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** Wann das Rollo an diesem Tag fährt. Die Sonne ist auf wenige Minuten genau, mit `sun` vom nächsten Tag. */
export function timeOn(move: Move | undefined, what: What, day: Date, sun: Sun): Date | undefined {
	if (!move || (move.weekend === 'off' && isWeekend(day))) return undefined;
	const own = isWeekend(day) ? move.weekend : undefined;
	const set = (time: string) => {
		const [h, m] = time.split(':').map(Number);
		return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
	};
	if (move.by === 'time') return set(own ?? move.at!);
	const ref = what === 'open' ? sun.rising : sun.setting;
	const [from, to] = [own ?? move.from, move.to];
	if (!ref || Number.isNaN(ref.getTime())) return to ? set(to) : undefined;
	let at = new Date(set(clockOf(ref)).getTime() + (move.shift ?? 0) * 60_000);
	if (from && at < set(from)) at = set(from);
	if (to && at > set(to)) at = set(to);
	return at;
}
export function nextMove(plan: Plan, now: Date, sun: Sun): { at: Date; what: What } | undefined {
	const found: { at: Date; what: What }[] = [];
	for (let i = 0; i < 8 && !found.length; i++) {
		const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
		for (const what of WHATS) {
			const at = timeOn(plan[what], what, day, sun);
			if (at && at > now) found.push({ at, what });
		}
	}
	return found.sort((a, b) => a.at.getTime() - b.at.getTime())[0];
}
/** Zeiten aus der Integration „Horizon Shutters“ */
export const fromTimes = (entity_id: string, open: string, close: string, window?: string): Plan => ({ entity_id, open: { by: 'time', at: open }, close: { by: 'time', at: close }, ...(window ? { window } : {}) });
